import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { DemoDataset } from '../../src/features/source/demo-data';
export const demo: DemoDataset = JSON.parse(
  readFileSync(
    new URL(
      '../../public/data/vobis-smartfony-demo-1000.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
// UI behavior tests keep the real remote src URLs, but do not depend on third-party uptime.
export async function mockRemotePhotos(page: Page) {
  await page.route('https://vobis.pl/media/catalog/product/**', (route) =>
    route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="30"><rect width="20" height="30" fill="#d0d8c8"/></svg>',
    }),
  );
}
