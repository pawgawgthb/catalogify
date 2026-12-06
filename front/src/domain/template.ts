import type { Block, FieldType } from './model';
export interface ProductSlot {
  id: string;
  recordOffset: number;
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface TemplatePage {
  id: string;
  name: string;
  html: string;
  css: string;
  blocks: Block[];
  mapping: Record<string, FieldType>;
  applied: boolean;
  slots: ProductSlot[];
}
export interface ProductTemplate {
  id: string;
  name: string;
  pages: TemplatePage[];
}
