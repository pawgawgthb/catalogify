import { z } from 'zod';
const id = z.string().min(1);
const finite = z.number().finite();
const fieldType = z.enum(['heading', 'text', 'images', 'icons']);
const frame = {
  x: finite.min(0).max(210),
  y: finite.min(0).max(297),
  width: finite.min(0.1).max(210),
  height: finite.min(0.1).max(297),
};
export const rowSchema = z.record(z.string(), z.string());
export const rowsSchema = z.array(rowSchema).min(1);
export const blockSchema = z.object({
  id,
  slotId: id.optional(),
  field: id,
  type: fieldType,
  ...frame,
  fontSize: finite.min(8).max(200),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  align: z.enum(['left', 'center', 'right']),
});
const slotSchema = z.object({
  id,
  recordOffset: z.number().int().min(0).max(999),
  ...frame,
});
const pageFields = {
  html: z.string(),
  css: z.string(),
  blocks: z.array(blockSchema),
  mapping: z.record(z.string(), fieldType),
  applied: z.boolean(),
};
const pageSchema = z
  .object({
    id,
    name: z.string(),
    ...pageFields,
    slots: z.array(slotSchema).min(1),
  })
  .superRefine((page, ctx) => {
    const slots = new Set(page.slots.map((slot) => slot.id));
    if (slots.size !== page.slots.length)
      ctx.addIssue({ code: 'custom', message: 'Duplicate slot IDs' });
    if (
      new Set(page.blocks.map((block) => block.id)).size !== page.blocks.length
    )
      ctx.addIssue({ code: 'custom', message: 'Duplicate block IDs' });
    if (page.blocks.some((block) => !block.slotId || !slots.has(block.slotId)))
      ctx.addIssue({ code: 'custom', message: 'Unknown block slot' });
    for (const slot of page.slots)
      if (slot.x + slot.width > 210.01 || slot.y + slot.height > 297.01)
        ctx.addIssue({ code: 'custom', message: 'Slot outside A4' });
    for (const block of page.blocks) {
      const slot = page.slots.find((slot) => slot.id === block.slotId);
      if (
        slot &&
        (block.x < slot.x - 0.01 ||
          block.y < slot.y - 0.01 ||
          block.x + block.width > slot.x + slot.width + 0.01 ||
          block.y + block.height > slot.y + slot.height + 0.01)
      )
        ctx.addIssue({ code: 'custom', message: 'Block outside slot' });
    }
  });
export const templateSchema = z
  .object({ id, name: z.string(), pages: z.array(pageSchema).min(1) })
  .superRefine((template, ctx) => {
    if (
      new Set(template.pages.map((page) => page.id)).size !==
      template.pages.length
    )
      ctx.addIssue({ code: 'custom', message: 'Duplicate page IDs' });
  });
const legacyTemplate = z.object({ id, name: z.string(), ...pageFields });
const assignmentSchema = z.union([
  z.string().min(1),
  z.object({ templateId: id, pageId: id, anchor: z.string().optional() }),
]);
export const storedProjectSchema = z.object({
  schemaVersion: z.number().int().min(1).max(3).optional(),
  templates: z
    .array(z.union([templateSchema, legacyTemplate]))
    .min(1)
    .optional(),
  activeTemplateId: id.optional(),
  activeTemplatePageId: id.optional(),
  pageTemplateAssignments: z
    .record(z.string().regex(/^[1-9]\d*$/), assignmentSchema)
    .default({}),
  rows: rowsSchema.optional(),
  demoDataset: z.literal('vobis-smartfony-demo-1000.csv').optional(),
  source: z.string().min(1),
  html: z.string().optional(),
  css: z.string().optional(),
  blocks: z.array(blockSchema).optional(),
  mapping: z.record(z.string(), fieldType).optional(),
  applied: z.boolean().optional(),
});
export const demoSchema = z
  .object({
    manifest: z.object({
      categoryUrl: z.url(),
      fetchedAt: z.iso.datetime(),
      recordCount: z.number().int().positive(),
      uniqueProductCount: z.number().int().positive(),
      duplicateCount: z.number().int().nonnegative(),
    }),
    rows: rowsSchema,
  })
  .superRefine((data, ctx) => {
    if (data.rows.length !== data.manifest.recordCount)
      ctx.addIssue({ code: 'custom', message: 'Record count mismatch' });
  });
