import type { ProjectSnapshot } from '../domain/project';
import { migrateTemplate, createSignalTemplate } from '../templates/presets';
import type { DemoDataset } from '../features/source/demo-data';
import { DEMO_SOURCE } from '../features/source/demo-data';
import { storedProjectSchema, templateSchema } from './validation';
import { requireValue } from '../shared/invariant';
// Keep the old key so existing projects survive both migration and the directory move.
export const PROJECT_STORAGE_KEY = 'catalogify-template-poc-v1';
export function createProjectRepository(
  storage: Pick<Storage, 'getItem' | 'setItem'>,
) {
  return {
    save(project: ProjectSnapshot, demo: DemoDataset) {
      storage.setItem(
        PROJECT_STORAGE_KEY,
        JSON.stringify({
          schemaVersion: 3,
          ...project,
          rows: project.rows === demo.rows ? undefined : project.rows,
          demoDataset: project.rows === demo.rows ? DEMO_SOURCE : undefined,
        }),
      );
    },
    load(demo: DemoDataset): ProjectSnapshot | null {
      const raw = storage.getItem(PROJECT_STORAGE_KEY);
      if (raw === null) return null;
      const decoded: unknown = JSON.parse(raw);
      const project = storedProjectSchema.parse(decoded);
      const legacy = project.templates ?? [
        {
          id: 'custom',
          name: 'Własny szablon',
          html: requireValue(project.html, 'Missing HTML'),
          css: requireValue(project.css, 'Missing CSS'),
          blocks: requireValue(project.blocks, 'Missing blocks'),
          mapping: project.mapping ?? {},
          applied: project.applied ?? false,
        },
      ];
      const templates = legacy.map(migrateTemplate);
      templates.forEach((template) => templateSchema.parse(template));
      if (
        new Set(templates.map((template) => template.id)).size !==
        templates.length
      )
        throw new Error('Duplicate template IDs');
      if (!templates.some((template) => template.id === 'signal-editorial'))
        templates.push(createSignalTemplate());
      const selected = requireValue(
        templates.find(
          (template) => template.id === project.activeTemplateId,
        ) ?? templates[0],
        'Missing template',
      );
      const page = requireValue(
        selected.pages.find(
          (page) => page.id === project.activeTemplatePageId,
        ) ?? selected.pages[0],
        'Missing page',
      );
      return {
        templates,
        activeTemplateId: selected.id,
        activeTemplatePageId: page.id,
        rows:
          project.demoDataset === DEMO_SOURCE
            ? demo.rows
            : requireValue(project.rows, 'Missing source records'),
        source: project.source,
        pageTemplateAssignments: project.pageTemplateAssignments,
      };
    },
  };
}
