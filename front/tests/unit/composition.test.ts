import { describe, expect, it } from 'vitest';
import { initialTemplates } from '../../src/templates/presets';
import {
  clonePage,
  repeatSlots,
  templateProblem,
  offsets,
} from '../../src/domain/template-operations';
import {
  composeCatalog,
  rowForBlock,
  assignLayout,
} from '../../src/domain/catalog';
import type { ProductTemplate } from '../../src/domain/template';
const rows = Array.from({ length: 5 }, (_, i) => ({
  naglowek: `Produkt ${i + 1}`,
  opis: `Opis ${i + 1}`,
  zdjecia: 'https://example.com/image.jpg',
  ikony: '✓ Test',
}));
function gallery() {
  return initialTemplates().find((t) => t.id === 'gallery')!;
}
function records(catalog: ReturnType<typeof composeCatalog>) {
  return catalog.pages.map((page) => page.recordIndices);
}
describe('catalog composition contract', () => {
  it('assigns every row once in CSV order, leaving the last half-page empty', () => {
    const template = gallery();
    template.pages[0] = repeatSlots(
      template.pages[0]!,
      2,
      template.pages[0]!.slots[0]!.id,
    );
    const catalog = composeCatalog(template, [template], rows, 'test.csv', {});
    expect(records(catalog)).toEqual([[0, 1], [2, 3], [4]]);
    const last = catalog.pages[2]!;
    const sheet = template.pages[0]!;
    expect(
      sheet.blocks.filter((block) => rowForBlock(last, sheet, block, rows)),
    ).toHaveLength(4);
    expect(rowForBlock(last, sheet, sheet.blocks[0]!, rows)).toEqual(rows[4]);
  });
  it('reuses the same row for the continuation page', () => {
    const template = gallery();
    template.pages.push(clonePage(template.pages[0]!));
    const catalog = composeCatalog(template, [template], rows, 'test.csv', {});
    expect(records(catalog)).toEqual([
      [0],
      [0],
      [1],
      [1],
      [2],
      [2],
      [3],
      [3],
      [4],
      [4],
    ]);
  });
  it('handles a mixed 2-record / 1-record cycle and skips empty final pages', () => {
    const template = gallery(),
      first = template.pages[0]!;
    template.pages[0] = repeatSlots(first, 2, first.slots[0]!.id);
    const second = clonePage(first);
    second.slots[0]!.recordOffset = 2;
    template.pages.push(second);
    expect(templateProblem(template, Object.keys(rows[0]!))).toBe('');
    expect(
      records(composeCatalog(template, [template], rows, 'test.csv', {})),
    ).toEqual([[0, 1], [2], [3, 4]]);
  });
  it('does not silently hide records when choosing a layout with fewer slots', () => {
    const template = gallery();
    template.pages[0] = repeatSlots(
      template.pages[0]!,
      2,
      template.pages[0]!.slots[0]!.id,
    );
    const other = initialTemplates().find((t) => t.id === 'editorial')!;
    const catalog = composeCatalog(
        template,
        [template, other],
        rows,
        'test.csv',
        {},
      ),
      page = catalog.pages[0]!;
    expect(
      assignLayout(page, catalog.templates, template.id, {
        templateId: other.id,
        pageId: other.pages[0]!.id,
      }),
    ).toBe(page);
  });
  it('does not apply an override to another record group after reflow', () => {
    const template = gallery(),
      other = initialTemplates().find((t) => t.id === 'editorial')!;
    const catalog = composeCatalog(
      template,
      [template, other],
      rows,
      'test.csv',
      {
        1: {
          templateId: other.id,
          pageId: other.pages[0]!.id,
          anchor: 'another-group',
        },
      },
    );
    expect(catalog.pages[0]!.templateOverride).toBe(false);
  });
  it('rejects gaps in record offsets and invalid slot counts', () => {
    const template = gallery();
    template.pages[0]!.slots[0]!.recordOffset = 1;
    expect(templateProblem(template, Object.keys(rows[0]!))).toContain(
      'bez luk',
    );
    expect(() =>
      repeatSlots(template.pages[0]!, 0, template.pages[0]!.slots[0]!.id),
    ).toThrow();
  });
  it('fails fast for an empty template rather than entering an invalid composition loop', () => {
    const template: ProductTemplate = { id: 'empty', name: 'Empty', pages: [] };
    expect(() =>
      composeCatalog(template, [template], rows, 'test.csv', {}),
    ).toThrow();
    expect(offsets(gallery().pages[0]!)).toEqual([0]);
  });
});
