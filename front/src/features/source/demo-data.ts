import type { Row } from '../../domain/model';
export const DEMO_SOURCE = 'vobis-smartfony-demo-1000.csv';
export const DEMO_URL = '/data/vobis-smartfony-demo-1000.json';
export interface DemoDataset {
  manifest: {
    categoryUrl: string;
    fetchedAt: string;
    recordCount: number;
    uniqueProductCount: number;
    duplicateCount: number;
  };
  rows: Row[];
}
