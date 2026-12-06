import type { ProductTemplate, TemplatePage } from './template';
import { fitBlock } from './geometry';
import { requireValue } from '../shared/invariant';
export function offsets(page: TemplatePage) {
  return [...new Set(page.slots.map((s) => s.recordOffset))].sort(
    (a, b) => a - b,
  );
}
export function templateProblem(template: ProductTemplate, fields: string[]) {
  if (!template.pages.length)
    return 'Szablon musi zawierać co najmniej jedną stronę.';
  for (const [i, page] of template.pages.entries()) {
    if (!page.applied) return `Strona ${i + 1}: zastosuj HTML i CSS.`;
    if (!page.blocks.length) return `Strona ${i + 1}: dodaj pola CSV.`;
    if (page.blocks.some((b) => !fields.includes(b.field)))
      return `Strona ${i + 1}: popraw powiązania z CSV.`;
    if (page.slots.some((s) => !page.blocks.some((b) => b.slotId === s.id)))
      return `Strona ${i + 1}: każdy slot musi zawierać co najmniej jedno pole.`;
  }
  const all = [...new Set(template.pages.flatMap(offsets))].sort(
    (a, b) => a - b,
  );
  if (all.some((offset, i) => offset !== i))
    return 'Numery rekordów w slotach muszą tworzyć ciąg od 1, bez luk.';
  return '';
}
export function repeatSlots(
  page: TemplatePage,
  count: number,
  sourceSlotId: string,
): TemplatePage {
  if (!Number.isInteger(count) || count < 1 || count > 30)
    throw new RangeError('Slot count must be between 1 and 30');
  const master = requireValue(
    page.slots.find((s) => s.id === sourceSlotId) ?? page.slots[0],
    'Slot layout requires a source slot',
  );
  const blocks = page.blocks.filter((b) => b.slotId === master.id);
  const bounds = blocks.length
    ? {
        ...master,
        x: Math.min(...blocks.map((b) => b.x)),
        y: Math.min(...blocks.map((b) => b.y)),
        width:
          Math.max(...blocks.map((b) => b.x + b.width)) -
          Math.min(...blocks.map((b) => b.x)),
        height:
          Math.max(...blocks.map((b) => b.y + b.height)) -
          Math.min(...blocks.map((b) => b.y)),
      }
    : master;
  // Leave room for page-level headers and footers in designer HTML.
  const slots = Array.from({ length: count }, (_, i) => ({
    id: crypto.randomUUID(),
    recordOffset: i,
    x: 15,
    y: 35 + (247 * i) / count,
    width: 180,
    height: 247 / count,
  }));
  return {
    ...page,
    slots,
    blocks: slots.flatMap((slot) => {
      const padding = Math.min(2, slot.height / 8);
      const inner = {
        ...slot,
        x: slot.x + padding,
        y: slot.y + padding,
        width: slot.width - 2 * padding,
        height: slot.height - 2 * padding,
      };
      return blocks.map((b) => ({
        ...fitBlock(b, bounds, inner),
        id: crypto.randomUUID(),
      }));
    }),
  };
}
export function clonePage(page: TemplatePage): TemplatePage {
  const slots = page.slots.map((s) => ({ ...s, id: crypto.randomUUID() }));
  return {
    ...page,
    id: crypto.randomUUID(),
    slots,
    blocks: page.blocks.map((b) => ({
      ...b,
      id: crypto.randomUUID(),
      slotId:
        slots[page.slots.findIndex((s) => s.id === b.slotId)]?.id ??
        requireValue(slots[0], 'Cloned page requires a slot').id,
    })),
  };
}
