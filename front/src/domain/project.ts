import type { ProductTemplate } from './template';
import type { PageAssignments } from './catalog';
import type { Row } from './model';
export interface ProjectSnapshot {
  templates: ProductTemplate[];
  activeTemplateId: string;
  activeTemplatePageId: string;
  rows: Row[];
  source: string;
  pageTemplateAssignments: PageAssignments;
}
