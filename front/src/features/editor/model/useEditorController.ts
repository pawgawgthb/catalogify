import { PX_PER_MM } from '../../../shared/presentation';
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type PointerEvent,
} from 'react';
import {
  PAGE,
  clamp,
  inferType,
  makeBlock,
  isFieldType,
  isAlignment,
  type Block,
} from '../../../domain/model';
import {
  composeCatalog,
  assignLayout,
  type GeneratedCatalog,
  type PageAssignment,
} from '../../../domain/catalog';
import {
  templateProblem,
  offsets,
  repeatSlots,
  clonePage,
} from '../../../domain/template-operations';
import { createTemplate, createPage } from '../../../templates/presets';
import { type ProductSlot } from '../../../domain/template';
import {
  currentTemplate,
  currentPage,
  currentSlot,
  createWorkspace,
  workspaceReducer,
  projectSnapshot,
} from './workspace';
import { DEMO_SOURCE, type DemoDataset } from '../../source/demo-data';
import { readCsv } from '../../../infrastructure/csv-source';
import { createProjectRepository } from '../../../infrastructure/project-repository';
import { downloadJson } from '../../../infrastructure/download';
import { templateDocument } from '../../../infrastructure/template-renderer';
import { usePointerDrag } from '../../../shared/hooks/usePointerDrag';
import { requireValue } from '../../../shared/invariant';
export function useEditorController(demo: DemoDataset) {
  const [workspace, dispatch] = useReducer(workspaceReducer, null, () =>
    createWorkspace(
      demo.rows,
      DEMO_SOURCE,
      new URLSearchParams(location.search).get('template'),
    ),
  );
  const template = currentTemplate(workspace),
    sheet = currentPage(workspace),
    slot = currentSlot(workspace);
  const {
    templates,
    activeTemplateId,
    rows,
    rowIndex,
    source,
    selectedBlockId: selected,
  } = workspace;
  const { html, css, blocks, mapping, applied } = sheet;
  const sheetIndex = template.pages.findIndex((p) => p.id === sheet.id);
  const [tab, setTab] = useState<'html' | 'css'>('html');
  const [zoom, setZoom] = useState(65),
    [preview, setPreview] = useState(false),
    [showCode, setShowCode] = useState(true),
    [showMetadata, setShowMetadata] = useState(false),
    [grid, setGrid] = useState(true);
  const [notice, setNotice] = useState(''),
    [noticeError, setNoticeError] = useState(false);
  const [catalog, setCatalog] = useState<GeneratedCatalog>(),
    [showCatalog, setCatalogVisible] = useState(false);
  const catalogReturnFocus = useRef<HTMLElement | null>(null);
  function setShowCatalog(visible: boolean) {
    if (visible)
      catalogReturnFocus.current =
        window.document.activeElement instanceof HTMLElement
          ? window.document.activeElement
          : null;
    setCatalogVisible(visible);
    if (!visible)
      requestAnimationFrame(() => catalogReturnFocus.current?.focus());
  }
  const stage = useRef<HTMLDivElement>(null),
    csvInput = useRef<HTMLInputElement>(null),
    importRevision = useRef(0);
  const repository = useMemo(
    () =>
      createProjectRepository({
        getItem: (key) => window.localStorage.getItem(key),
        setItem: (key, value) => window.localStorage.setItem(key, value),
      }),
    [],
  );
  const drag = usePointerDrag();
  const fields = useMemo(() => Object.keys(rows[0] ?? {}), [rows]);
  const row = rows[rowIndex + slot.recordOffset] ?? {},
    active = blocks.find((b) => b.id === selected),
    isDemo = rows === demo.rows;
  const pxPerMm = PX_PER_MM,
    scale = zoom / 100,
    factor = pxPerMm * scale;
  const document = useMemo(() => templateDocument(html, css), [html, css]);
  const problem = useMemo(
    () => templateProblem(template, fields),
    [template, fields],
  );
  const readyTemplates = useMemo(
    () => templates.filter((t) => !templateProblem(t, fields)),
    [templates, fields],
  );
  const canGenerate = !problem && rows.length > 0;
  const catalogStale =
    !!catalog &&
    (catalog.source.rows !== rows ||
      catalog.templates.length !== readyTemplates.length ||
      catalog.templates.some((t) => !readyTemplates.includes(t)));
  useEffect(() => {
    if (!notice) return;
    const timeout = window.setTimeout(() => setNotice(''), 4500);
    return () => window.clearTimeout(timeout);
  }, [notice]);
  useEffect(() => drag.cancel, [drag.cancel, activeTemplateId, sheet.id]);
  useEffect(
    () => () => {
      importRevision.current += 1;
    },
    [],
  );
  function notify(message: string, error = false) {
    setNoticeError(error);
    setNotice(message);
  }
  function patchTemplate(change: { name: string }) {
    dispatch({ type: 'template/renamed', name: change.name });
  }
  function setHtml(html: string) {
    dispatch({ type: 'page/code', change: { html } });
  }
  function setCss(css: string) {
    dispatch({ type: 'page/code', change: { css } });
  }
  function setApplied(applied: boolean) {
    dispatch({ type: 'page/code', change: { applied } });
  }
  function renameSheet(name: string) {
    dispatch({ type: 'page/renamed', name });
  }
  function selectTemplate(id: string) {
    const next = templates.find((t) => t.id === id);
    if (!next) return;
    dispatch({ type: 'template/selected', id });
    setShowCode(!requireValue(next.pages[0], 'Template page').applied);
  }
  function selectSheet(index: number) {
    const next = template.pages[index];
    if (!next) return;
    dispatch({ type: 'page/selected', id: next.id });
    setShowCode(!next.applied);
  }
  function addTemplate(copy = false) {
    const next = copy
      ? {
          ...template,
          id: crypto.randomUUID(),
          name: `${template.name} — kopia`,
          pages: template.pages.map(clonePage),
        }
      : createTemplate(`Nowy szablon ${templates.length + 1}`);
    dispatch({ type: 'template/added', template: next });
    setShowCode(!requireValue(next.pages[0], 'New template page').applied);
  }
  function addSheet(copy = false) {
    const next = copy
      ? clonePage(sheet)
      : { ...createPage(), html, css, applied };
    next.name = `Strona ${template.pages.length + 1}`;
    dispatch({ type: 'page/added', page: next });
    setShowCode(!next.applied);
  }
  function removeSheet() {
    dispatch({ type: 'page/removed' });
  }
  function splitSheet() {
    dispatch({ type: 'page/split', second: clonePage(sheet) });
  }
  function setSlotLayout(count: number) {
    dispatch({
      type: 'page/repeated',
      page: repeatSlots(sheet, count, slot.id),
    });
  }
  function updateSlot(change: Partial<Omit<ProductSlot, 'id'>>) {
    dispatch({ type: 'slot/updated', change });
  }
  function removeSlot() {
    dispatch({ type: 'slot/removed' });
  }
  function setSlotId(id: string) {
    dispatch({ type: 'slot/selected', id });
  }
  function setSelected(id: string | undefined) {
    dispatch({ type: 'block/selected', id });
  }
  function setRowIndex(next: number | ((index: number) => number)) {
    dispatch({
      type: 'row/selected',
      index: typeof next === 'function' ? next(rowIndex) : next,
    });
  }
  function setFieldType(field: string, fieldType: string) {
    if (isFieldType(fieldType))
      dispatch({ type: 'field/type', field, fieldType });
  }
  function setBlockType(value: string) {
    if (active && isFieldType(value)) update(active.id, { type: value });
  }
  function setAlignment(value: string) {
    if (active && isAlignment(value)) update(active.id, { align: value });
  }
  function update(id: string, change: Partial<Omit<Block, 'id'>>) {
    dispatch({ type: 'block/updated', id, change });
  }
  function removeBlock(id: string) {
    dispatch({ type: 'block/removed', id });
  }
  function moveBlockToSlot(id: string) {
    dispatch({ type: 'block/moved-slot', id });
  }
  function add(field: string, x?: number, y?: number) {
    if (!applied || !fields.includes(field)) return;
    const block = {
      ...makeBlock(
        field,
        mapping[field] ?? inferType(field),
        x,
        y ?? 120 + blocks.length * 8,
      ),
      slotId: slot.id,
    };
    dispatch({ type: 'block/added', block });
  }
  function moveBlockToPage(id: string) {
    const next = template.pages.find((p) => p.id === id);
    if (!next) return;
    dispatch({ type: 'block/moved-page', id });
    setShowCode(!next.applied);
  }
  function move(
    event: PointerEvent<HTMLElement>,
    block: Block,
    resize = false,
  ) {
    if (preview || event.button !== 0) return;
    setSelected(block.id);
    drag.begin(event, (dx, dy) => {
      const snap = (value: number) =>
        grid ? Math.round(value / 2) * 2 : value;
      update(
        block.id,
        resize
          ? {
              width: clamp(
                snap(block.width + dx / factor),
                8,
                PAGE.width - block.x,
              ),
              height: clamp(
                snap(block.height + dy / factor),
                8,
                PAGE.height - block.y,
              ),
            }
          : { x: snap(block.x + dx / factor), y: snap(block.y + dy / factor) },
      );
    });
  }
  function moveSlot(event: PointerEvent<HTMLElement>, target: ProductSlot) {
    if (preview || event.button !== 0) return;
    setSlotId(target.id);
    drag.begin(event, (dx, dy) =>
      dispatch({
        type: 'slot/moved',
        id: target.id,
        x: target.x + dx / factor,
        y: target.y + dy / factor,
      }),
    );
  }
  async function importCsv(file?: File) {
    if (!file) return;
    const revision = ++importRevision.current;
    try {
      const imported = await readCsv(file);
      if (revision !== importRevision.current) return;
      dispatch({ type: 'source/replaced', rows: imported, name: file.name });
      setCatalog(undefined);
      notify(
        `Wczytano ${imported.length} rekordów. Rozmieść pola nowego źródła.`,
      );
    } catch (error) {
      if (revision === importRevision.current)
        notify(
          error instanceof Error
            ? error.message
            : 'Nie udało się odczytać CSV.',
          true,
        );
    }
  }
  function generateCatalog() {
    if (!canGenerate) return;
    setCatalog(
      composeCatalog(
        template,
        readyTemplates,
        rows,
        source,
        workspace.pageTemplateAssignments,
      ),
    );
    setShowCatalog(true);
  }
  function assignPageTemplate(
    number: number,
    assignment: PageAssignment | null,
  ) {
    const page = catalog?.pages.find((p) => p.number === number);
    if (!catalog || !page) return;
    const next = assignLayout(
      page,
      catalog.templates,
      catalog.defaultTemplateId,
      assignment,
    );
    if (next === page) return;
    dispatch({
      type: 'catalog/assigned',
      number,
      assignment: assignment ? { ...assignment, anchor: page.anchor } : null,
    });
    setCatalog({
      ...catalog,
      pages: catalog.pages.map((p) => (p.number === number ? next : p)),
    });
  }
  function download() {
    downloadJson(
      {
        schemaVersion: 3,
        ...projectSnapshot(workspace),
        pageSize: { ...PAGE, unit: 'mm' },
        template: { html, css },
        components: blocks.map(({ field, ...block }) => ({
          ...block,
          binding: { modelPath: field },
        })),
        previewRows: rows,
        mapping,
      },
      'catalogify-template.json',
    );
    notify('Wyeksportowano szablon i mapowanie JSON.');
  }
  function save() {
    try {
      repository.save(projectSnapshot(workspace), demo);
      notify('Projekt zapisany w tej przeglądarce.');
    } catch {
      notify(
        'Nie udało się zapisać projektu. Sprawdź dostępne miejsce i dostęp do pamięci przeglądarki.',
        true,
      );
    }
  }
  function restore() {
    try {
      const project = repository.load(demo);
      if (!project) {
        notify('Brak zapisanego projektu.');
        return;
      }
      importRevision.current += 1;
      dispatch({ type: 'project/loaded', project });
      setCatalog(undefined);
      const page = requireValue(
        project.templates
          .find((t) => t.id === project.activeTemplateId)
          ?.pages.find((p) => p.id === project.activeTemplatePageId),
        'Restored page',
      );
      setShowCode(!page.applied);
      notify('Wczytano zapisany projekt.');
    } catch {
      notify(
        'Nie udało się wczytać projektu. Zapis jest uszkodzony lub nieobsługiwany; bieżący projekt pozostaje bez zmian.',
        true,
      );
    }
  }
  return {
    demo,
    workspace,
    template,
    sheet,
    slot,
    templates,
    activeTemplateId,
    html,
    css,
    blocks,
    mapping,
    applied,
    tab,
    setTab,
    rows,
    rowIndex,
    setRowIndex,
    source,
    row,
    fields,
    active,
    isDemo,
    selected,
    setSelected,
    showMetadata,
    setShowMetadata,
    zoom,
    setZoom,
    preview,
    setPreview,
    showCode,
    setShowCode,
    grid,
    setGrid,
    notice,
    setNotice,
    noticeError,
    notify,
    catalog,
    showCatalog,
    setShowCatalog,
    stage,
    csvInput,
    pxPerMm,
    scale,
    factor,
    document,
    problem,
    canGenerate,
    catalogStale,
    sheetIndex,
    patchTemplate,
    setHtml,
    setCss,
    setApplied,
    renameSheet,
    selectSheet,
    selectTemplate,
    addTemplate,
    addSheet,
    removeSheet,
    splitSheet,
    setSlotLayout,
    updateSlot,
    removeSlot,
    setSlotId,
    setFieldType,
    setBlockType,
    setAlignment,
    update,
    removeBlock,
    moveBlockToSlot,
    add,
    moveBlockToPage,
    move,
    moveSlot,
    importCsv,
    generateCatalog,
    assignPageTemplate,
    download,
    save,
    restore,
    offsets,
  };
}
export type EditorController = ReturnType<typeof useEditorController>;
