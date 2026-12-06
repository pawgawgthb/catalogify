import type { Row, Block, FieldType } from '../../../domain/model';
import { clamp } from '../../../domain/model';
import {
  constrainToSlot,
  fitBlock,
  slotBounds,
} from '../../../domain/geometry';
import type {
  ProductTemplate,
  TemplatePage,
  ProductSlot,
} from '../../../domain/template';
import { initialTemplates } from '../../../templates/presets';
import type { ProjectSnapshot } from '../../../domain/project';
import type { PageAssignment } from '../../../domain/catalog';
import { requireValue } from '../../../shared/invariant';
export interface WorkspaceState extends ProjectSnapshot {
  selectedBlockId: string | undefined;
  selectedSlotId: string | undefined;
  rowIndex: number;
}
export function currentTemplate(state: ProjectSnapshot): ProductTemplate {
  return requireValue(
    state.templates.find((t) => t.id === state.activeTemplateId),
    'Active template must exist',
  );
}
export function currentPage(state: ProjectSnapshot): TemplatePage {
  return requireValue(
    currentTemplate(state).pages.find(
      (p) => p.id === state.activeTemplatePageId,
    ),
    'Active page must exist',
  );
}
export function currentSlot(state: WorkspaceState): ProductSlot {
  const page = currentPage(state);
  return requireValue(
    page.slots.find((s) => s.id === state.selectedSlotId) ?? page.slots[0],
    'Page must have a slot',
  );
}
export function createWorkspace(
  rows: Row[],
  source: string,
  requestedTemplate?: string | null,
): WorkspaceState {
  const templates = initialTemplates();
  const template = requireValue(
    templates.find((t) => t.id === requestedTemplate) ?? templates[0],
    'Initial template',
  );
  return {
    templates,
    activeTemplateId: template.id,
    activeTemplatePageId: requireValue(template.pages[0], 'Initial page').id,
    rows,
    source,
    pageTemplateAssignments: {},
    selectedBlockId: undefined,
    selectedSlotId: undefined,
    rowIndex: 0,
  };
}
export type WorkspaceAction =
  | {
      type: 'project/loaded';
      project: ProjectSnapshot;
    }
  | {
      type: 'source/replaced';
      rows: Row[];
      name: string;
    }
  | {
      type: 'template/selected';
      id: string;
    }
  | {
      type: 'template/renamed';
      name: string;
    }
  | {
      type: 'template/added';
      template: ProductTemplate;
    }
  | {
      type: 'page/selected';
      id: string;
    }
  | {
      type: 'page/added';
      page: TemplatePage;
    }
  | {
      type: 'page/removed';
    }
  | {
      type: 'page/renamed';
      name: string;
    }
  | {
      type: 'page/code';
      change: Partial<Pick<TemplatePage, 'html' | 'css' | 'applied'>>;
    }
  | {
      type: 'page/split';
      second: TemplatePage;
    }
  | {
      type: 'page/repeated';
      page: TemplatePage;
    }
  | {
      type: 'slot/selected';
      id: string;
    }
  | {
      type: 'slot/updated';
      change: Partial<Omit<ProductSlot, 'id'>>;
    }
  | {
      type: 'slot/moved';
      id: string;
      x: number;
      y: number;
    }
  | {
      type: 'slot/removed';
    }
  | {
      type: 'block/selected';
      id: string | undefined;
    }
  | {
      type: 'block/added';
      block: Block;
    }
  | {
      type: 'block/updated';
      id: string;
      change: Partial<Omit<Block, 'id'>>;
    }
  | {
      type: 'block/removed';
      id: string;
    }
  | {
      type: 'block/moved-page';
      id: string;
    }
  | {
      type: 'block/moved-slot';
      id: string;
    }
  | {
      type: 'field/type';
      field: string;
      fieldType: FieldType;
    }
  | {
      type: 'row/selected';
      index: number;
    }
  | {
      type: 'catalog/assigned';
      number: number;
      assignment: PageAssignment | null;
    };
function updateTemplate(
  state: WorkspaceState,
  update: (template: ProductTemplate) => ProductTemplate,
): WorkspaceState {
  return {
    ...state,
    templates: state.templates.map((t) =>
      t.id === state.activeTemplateId ? update(t) : t,
    ),
  };
}
function updatePage(
  state: WorkspaceState,
  update: (page: TemplatePage) => TemplatePage,
): WorkspaceState {
  return updateTemplate(state, (t) => ({
    ...t,
    pages: t.pages.map((p) =>
      p.id === state.activeTemplatePageId ? update(p) : p,
    ),
  }));
}
function clearSelection(state: WorkspaceState): WorkspaceState {
  return { ...state, selectedBlockId: undefined, selectedSlotId: undefined };
}
export function workspaceReducer(
  state: WorkspaceState,
  action: WorkspaceAction,
): WorkspaceState {
  switch (action.type) {
    case 'project/loaded':
      return {
        ...action.project,
        selectedBlockId: undefined,
        selectedSlotId: undefined,
        rowIndex: 0,
      };
    case 'source/replaced':
      return clearSelection({
        ...state,
        rows: action.rows,
        source: action.name,
        rowIndex: 0,
        pageTemplateAssignments: {},
        templates: state.templates.map((t) => ({
          ...t,
          pages: t.pages.map((p) => ({ ...p, blocks: [], mapping: {} })),
        })),
      });
    case 'template/selected': {
      const template = state.templates.find((t) => t.id === action.id);
      if (!template) return state;
      return clearSelection({
        ...state,
        activeTemplateId: template.id,
        activeTemplatePageId: requireValue(template.pages[0], 'Template page')
          .id,
      });
    }
    case 'template/renamed':
      return updateTemplate(state, (t) => ({ ...t, name: action.name }));
    case 'template/added':
      return clearSelection({
        ...state,
        templates: [...state.templates, action.template],
        activeTemplateId: action.template.id,
        activeTemplatePageId: requireValue(
          action.template.pages[0],
          'New template page',
        ).id,
      });
    case 'page/selected':
      return currentTemplate(state).pages.some((p) => p.id === action.id)
        ? clearSelection({ ...state, activeTemplatePageId: action.id })
        : state;
    case 'page/added':
      return clearSelection({
        ...updateTemplate(state, (t) => ({
          ...t,
          pages: [...t.pages, action.page],
        })),
        activeTemplatePageId: action.page.id,
      });
    case 'page/removed': {
      const pages = currentTemplate(state).pages;
      if (pages.length === 1) return state;
      const remaining = pages.filter(
        (p) => p.id !== state.activeTemplatePageId,
      );
      return clearSelection({
        ...updateTemplate(state, (t) => ({ ...t, pages: remaining })),
        activeTemplatePageId: requireValue(remaining[0], 'Remaining page').id,
      });
    }
    case 'page/renamed':
      return updatePage(state, (p) => ({ ...p, name: action.name }));
    case 'page/code':
      return updatePage(state, (p) => ({ ...p, ...action.change }));
    case 'page/split':
      return {
        ...updateTemplate(state, (t) => ({
          ...t,
          pages: t.pages.flatMap((p) =>
            p.id === state.activeTemplatePageId
              ? [
                  {
                    ...p,
                    name: 'Nagłówek i zdjęcia',
                    blocks: p.blocks.filter(
                      (b) => b.type === 'heading' || b.type === 'images',
                    ),
                  },
                  {
                    ...action.second,
                    name: 'Opis i ikony',
                    blocks: action.second.blocks.filter(
                      (b) => b.type === 'text' || b.type === 'icons',
                    ),
                  },
                ]
              : [p],
          ),
        })),
        selectedBlockId: undefined,
      };
    case 'page/repeated':
      return clearSelection(
        updatePage(state, (p) => ({ ...action.page, id: p.id })),
      );
    case 'slot/selected':
      return currentPage(state).slots.some((s) => s.id === action.id)
        ? { ...state, selectedSlotId: action.id, selectedBlockId: undefined }
        : state;
    case 'slot/updated': {
      const old = currentSlot(state),
        next = slotBounds({ ...old, ...action.change });
      return updatePage(state, (p) => ({
        ...p,
        slots: p.slots.map((s) => (s.id === old.id ? next : s)),
        blocks: p.blocks.map((b) =>
          b.slotId === old.id
            ? { ...fitBlock(b, old, next), id: b.id, fontSize: b.fontSize }
            : b,
        ),
      }));
    }
    case 'slot/moved': {
      const slot = currentPage(state).slots.find((s) => s.id === action.id);
      if (!slot) return state;
      const next = slotBounds({ ...slot, x: action.x, y: action.y });
      return updatePage(state, (p) => ({
        ...p,
        slots: p.slots.map((s) => (s.id === slot.id ? next : s)),
        blocks: p.blocks.map((b) =>
          b.slotId === slot.id
            ? { ...b, x: b.x + next.x - slot.x, y: b.y + next.y - slot.y }
            : b,
        ),
      }));
    }
    case 'slot/removed': {
      const page = currentPage(state),
        slot = currentSlot(state);
      if (page.slots.length === 1) return state;
      return clearSelection(
        updatePage(state, (p) => ({
          ...p,
          slots: p.slots.filter((s) => s.id !== slot.id),
          blocks: p.blocks.filter((b) => b.slotId !== slot.id),
        })),
      );
    }
    case 'block/selected': {
      const block = currentPage(state).blocks.find((b) => b.id === action.id);
      return {
        ...state,
        selectedBlockId: block?.id,
        selectedSlotId: block?.slotId ?? state.selectedSlotId,
      };
    }
    case 'block/added':
      return {
        ...updatePage(state, (p) => ({
          ...p,
          blocks: [
            ...p.blocks,
            constrainToSlot(action.block, currentSlot(state)),
          ],
        })),
        selectedBlockId: action.block.id,
      };
    case 'block/updated':
      return updatePage(state, (p) => ({
        ...p,
        blocks: p.blocks.map((b) => {
          if (b.id !== action.id) return b;
          const slot = p.slots.find(
            (s) => s.id === (action.change.slotId ?? b.slotId),
          );
          return slot
            ? constrainToSlot({ ...b, ...action.change, id: b.id }, slot)
            : b;
        }),
      }));
    case 'block/removed':
      return {
        ...updatePage(state, (p) => ({
          ...p,
          blocks: p.blocks.filter((b) => b.id !== action.id),
        })),
        selectedBlockId:
          state.selectedBlockId === action.id
            ? undefined
            : state.selectedBlockId,
      };
    case 'block/moved-page': {
      if (action.id === state.activeTemplatePageId) return state;
      const block = currentPage(state).blocks.find(
          (b) => b.id === state.selectedBlockId,
        ),
        target = currentTemplate(state).pages.find((p) => p.id === action.id);
      if (!block || !target) return state;
      const slot = requireValue(
        target.slots.find(
          (s) => s.recordOffset === currentSlot(state).recordOffset,
        ) ?? target.slots[0],
        'Destination slot',
      );
      const moved = constrainToSlot({ ...block, slotId: slot.id }, slot);
      return {
        ...updateTemplate(state, (t) => ({
          ...t,
          pages: t.pages.map((p) =>
            p.id === state.activeTemplatePageId
              ? { ...p, blocks: p.blocks.filter((b) => b.id !== block.id) }
              : p.id === target.id
                ? { ...p, blocks: [...p.blocks, moved] }
                : p,
          ),
        })),
        activeTemplatePageId: target.id,
        selectedSlotId: slot.id,
      };
    }
    case 'block/moved-slot': {
      const page = currentPage(state),
        block = page.blocks.find((b) => b.id === state.selectedBlockId),
        target = page.slots.find((s) => s.id === action.id);
      const from = page.slots.find((s) => s.id === block?.slotId);
      if (!block || !target || !from) return state;
      return {
        ...updatePage(state, (p) => ({
          ...p,
          blocks: p.blocks.map((b) =>
            b.id === block.id ? { ...fitBlock(b, from, target), id: b.id } : b,
          ),
        })),
        selectedSlotId: target.id,
      };
    }
    case 'field/type':
      return updatePage(state, (p) => ({
        ...p,
        mapping: { ...p.mapping, [action.field]: action.fieldType },
        blocks: p.blocks.map((b) =>
          b.field === action.field ? { ...b, type: action.fieldType } : b,
        ),
      }));
    case 'row/selected':
      return {
        ...state,
        rowIndex: clamp(action.index, 0, state.rows.length - 1),
      };
    case 'catalog/assigned': {
      const assignments = { ...state.pageTemplateAssignments };
      if (action.assignment) assignments[action.number] = action.assignment;
      else delete assignments[action.number];
      return { ...state, pageTemplateAssignments: assignments };
    }
  }
}
export function projectSnapshot(state: WorkspaceState): ProjectSnapshot {
  return {
    templates: state.templates,
    activeTemplateId: state.activeTemplateId,
    activeTemplatePageId: state.activeTemplatePageId,
    rows: state.rows,
    source: state.source,
    pageTemplateAssignments: state.pageTemplateAssignments,
  };
}
