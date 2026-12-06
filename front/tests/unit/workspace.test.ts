import { describe, expect, it } from 'vitest';
import {
  createWorkspace,
  workspaceReducer,
  currentPage,
  currentSlot,
} from '../../src/features/editor/model/workspace';
import { clonePage } from '../../src/domain/template-operations';
const rows = [
  {
    naglowek: 'Pierwszy',
    opis: 'Opis',
    zdjecia: 'https://example.com/photo.jpg',
    ikony: '✓',
  },
];
function state() {
  return createWorkspace(rows, 'test.csv', 'gallery');
}
describe('workspace commands', () => {
  it('preserves independent template edits when switching selection', () => {
    const initial = state();
    const edited = workspaceReducer(initial, {
      type: 'page/code',
      change: { html: '<h1>Edited</h1>' },
    });
    const other = workspaceReducer(edited, {
      type: 'template/selected',
      id: 'editorial',
    });
    const restored = workspaceReducer(other, {
      type: 'template/selected',
      id: 'gallery',
    });
    expect(currentPage(restored).html).toBe('<h1>Edited</h1>');
    expect(currentPage(initial).html).not.toBe(currentPage(restored).html);
  });
  it('keeps blocks inside the owning slot after moving and resizing', () => {
    let current = state();
    const slot = currentSlot(current),
      block = currentPage(current).blocks[0]!;
    current = workspaceReducer(current, {
      type: 'block/updated',
      id: block.id,
      change: { x: 999, y: 999, width: 1000, height: 1000 },
    });
    const moved = currentPage(current).blocks[0]!;
    expect(moved.x + moved.width).toBeLessThanOrEqual(slot.x + slot.width);
    expect(moved.y + moved.height).toBeLessThanOrEqual(slot.y + slot.height);
  });
  it('does not delete a block when it is moved to its own page', () => {
    let current = state();
    const page = currentPage(current),
      block = page.blocks[0]!;
    current = workspaceReducer(current, {
      type: 'block/selected',
      id: block.id,
    });
    const next = workspaceReducer(current, {
      type: 'block/moved-page',
      id: page.id,
    });
    expect(next).toBe(current);
    expect(currentPage(next).blocks).toHaveLength(4);
  });
  it('moves a field between pages without changing the CSV row or its ID', () => {
    let current = state();
    const original = currentPage(current),
      block = original.blocks[0]!;
    const target = clonePage(original);
    target.blocks = [];
    current = workspaceReducer(current, { type: 'page/added', page: target });
    current = workspaceReducer(current, {
      type: 'page/selected',
      id: original.id,
    });
    current = workspaceReducer(current, {
      type: 'block/selected',
      id: block.id,
    });
    current = workspaceReducer(current, {
      type: 'block/moved-page',
      id: target.id,
    });
    expect(current.rows).toBe(rows);
    expect(currentPage(current).blocks[0]!.id).toBe(block.id);
    expect(currentPage(current).blocks[0]!.slotId).toBe(target.slots[0]!.id);
  });
  it('clears stale bindings and overrides atomically when replacing a CSV source', () => {
    let current = state();
    current = workspaceReducer(current, {
      type: 'catalog/assigned',
      number: 1,
      assignment: { templateId: 'gallery', pageId: currentPage(current).id },
    });
    const next = workspaceReducer(current, {
      type: 'source/replaced',
      rows: [{ different: 'New' }],
      name: 'new.csv',
    });
    expect(next.pageTemplateAssignments).toEqual({});
    expect(
      next.templates.every((t) => t.pages.every((p) => p.blocks.length === 0)),
    ).toBe(true);
    expect(next.rowIndex).toBe(0);
    expect(next.source).toBe('new.csv');
  });
  it('ignores a stale template selection', () => {
    const current = state();
    expect(
      workspaceReducer(current, { type: 'template/selected', id: 'missing' }),
    ).toBe(current);
  });
});
