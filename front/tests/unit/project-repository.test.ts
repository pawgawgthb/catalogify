import { describe, expect, it } from 'vitest';
import {
  createProjectRepository,
  PROJECT_STORAGE_KEY,
} from '../../src/infrastructure/project-repository';
import {
  createWorkspace,
  projectSnapshot,
  currentPage,
} from '../../src/features/editor/model/workspace';
import type { DemoDataset } from '../../src/features/source/demo-data';
const demo: DemoDataset = {
  manifest: {
    categoryUrl: 'https://vobis.pl/',
    fetchedAt: '2026-12-06T00:00:00.000Z',
    recordCount: 1,
    uniqueProductCount: 1,
    duplicateCount: 0,
  },
  rows: [
    {
      naglowek: 'Test',
      opis: 'Opis',
      zdjecia: 'https://example.com/image.jpg',
      ikony: '✓',
    },
  ],
};
function memory() {
  const entries = new Map<string, string>();
  return {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
  };
}
describe('validated project persistence', () => {
  it('round-trips layout state without duplicating the built-in dataset', () => {
    const storage = memory(),
      repository = createProjectRepository(storage),
      state = createWorkspace(demo.rows, 'demo.csv', 'gallery');
    repository.save(projectSnapshot(state), demo);
    const serialized = JSON.parse(storage.getItem(PROJECT_STORAGE_KEY)!);
    expect(serialized.rows).toBeUndefined();
    const restored = repository.load(demo)!;
    expect(restored.rows).toBe(demo.rows);
    expect(restored.activeTemplatePageId).toBe(state.activeTemplatePageId);
  });
  it('migrates a legacy single-page project', () => {
    const storage = memory(),
      state = createWorkspace(demo.rows, 'old.csv', 'gallery'),
      page = currentPage(state);
    storage.setItem(
      PROJECT_STORAGE_KEY,
      JSON.stringify({ ...page, rows: demo.rows, source: 'old.csv' }),
    );
    const restored = createProjectRepository(storage).load(demo)!;
    expect(restored.templates[0]!.pages).toHaveLength(1);
    expect(
      restored.templates[0]!.pages[0]!.blocks.every(
        (b) => b.slotId === restored.templates[0]!.pages[0]!.slots[0]!.id,
      ),
    ).toBe(true);
  });
  it.each([
    '{broken',
    JSON.stringify({ schemaVersion: 999, source: 'x' }),
    JSON.stringify({ templates: [], source: 'x', rows: demo.rows }),
  ])('rejects corrupt or unsupported saves: %s', (raw) => {
    const storage = memory();
    storage.setItem(PROJECT_STORAGE_KEY, raw);
    expect(() => createProjectRepository(storage).load(demo)).toThrow();
  });
  it('rejects a foreign block slot reference', () => {
    const storage = memory(),
      state = createWorkspace(demo.rows, 'csv', 'gallery');
    currentPage(state).blocks[0]!.slotId = 'foreign';
    storage.setItem(
      PROJECT_STORAGE_KEY,
      JSON.stringify(projectSnapshot(state)),
    );
    expect(() => createProjectRepository(storage).load(demo)).toThrow();
  });
});
