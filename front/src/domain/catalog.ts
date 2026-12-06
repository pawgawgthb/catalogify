import type { Row, Block } from './model';
import type { ProductTemplate, TemplatePage } from './template';
import { offsets } from './template-operations';
export interface PageAssignment {
  templateId: string;
  pageId: string;
  anchor?: string;
}
export type PageAssignments = Record<number, PageAssignment | string>;
export interface CatalogPage {
  number: number;
  anchor: string;
  recordIndices: number[];
  templateId: string;
  templatePageId: string;
  defaultPageId: string;
  templateOverride: boolean;
}
export interface GeneratedCatalog {
  id: string;
  templates: ProductTemplate[];
  defaultTemplateId: string;
  source: {
    name: string;
    rows: Row[];
  };
  pages: CatalogPage[];
}
export function rowForBlock(
  page: CatalogPage,
  sheet: TemplatePage,
  block: Block,
  rows: Row[],
) {
  const slot = sheet.slots.find((s) => s.id === block.slotId);
  if (!slot) return undefined;
  const recordIndex =
    page.recordIndices[offsets(sheet).indexOf(slot.recordOffset)];
  return recordIndex === undefined ? undefined : rows[recordIndex];
}
export function assignLayout(
  page: CatalogPage,
  templates: ProductTemplate[],
  defaultId: string,
  assignment: PageAssignment | string | null,
): CatalogPage {
  const targetId =
    typeof assignment === 'string' ? assignment : assignment?.templateId;
  const template = templates.find((t) => t.id === (targetId ?? defaultId));
  const sheet = template?.pages.find(
    (p) =>
      p.id ===
      (typeof assignment === 'object' && assignment
        ? assignment.pageId
        : !assignment
          ? page.defaultPageId
          : template.pages[0]?.id),
  );
  if (!template || !sheet || offsets(sheet).length < page.recordIndices.length)
    return page;
  return {
    ...page,
    templateId: template.id,
    templatePageId: sheet.id,
    templateOverride: assignment !== null,
  };
}
export function composeCatalog(
  template: ProductTemplate,
  templates: ProductTemplate[],
  rows: Row[],
  source: string,
  assignments: PageAssignments,
): GeneratedCatalog {
  const recordOffsets = template.pages.flatMap(offsets);
  if (!recordOffsets.length)
    throw new Error('Cannot compose a template without record slots');
  const stride = Math.max(...recordOffsets) + 1;
  const pages: CatalogPage[] = [];
  for (let start = 0; start < rows.length; start += stride) {
    for (const sheet of template.pages) {
      const recordIndices = offsets(sheet)
        .map((offset) => start + offset)
        .filter((index) => index < rows.length);
      if (!recordIndices.length) continue;
      const number = pages.length + 1,
        anchor = `${template.id}:${sheet.id}:${start}`;
      let page: CatalogPage = {
        number,
        anchor,
        recordIndices,
        templateId: template.id,
        templatePageId: sheet.id,
        defaultPageId: sheet.id,
        templateOverride: false,
      };
      const assignment = assignments[number];
      if (
        assignment &&
        (typeof assignment === 'string' ||
          !assignment.anchor ||
          assignment.anchor === anchor)
      )
        page = assignLayout(page, templates, template.id, assignment);
      pages.push(page);
    }
  }
  return {
    id: crypto.randomUUID(),
    templates,
    defaultTemplateId: template.id,
    source: { name: source, rows },
    pages,
  };
}
export function bindPageRecords(
  page: CatalogPage,
  sheet: TemplatePage,
  rows: Row[],
): ReadonlyMap<string, Row | undefined> {
  const ordered = offsets(sheet);
  return new Map(
    sheet.slots.map((slot) => {
      const index = page.recordIndices[ordered.indexOf(slot.recordOffset)];
      return [slot.id, index === undefined ? undefined : rows[index]];
    }),
  );
}
