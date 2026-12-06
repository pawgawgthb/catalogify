import { test, expect } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
test('corrupt storage does not replace the current project', async ({
  page,
}) => {
  await page.goto('/?template=gallery');
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  await page.evaluate(() =>
    localStorage.setItem('catalogify-template-poc-v1', '{"templates":[]}'),
  );
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(page.getByRole('alert')).toContainText(
    'bieżący projekt pozostaje bez zmian',
  );
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  await expect(
    page.getByLabel('Szablon produktu', { exact: true }),
  ).toHaveValue('gallery');
});
test('storage denied by the browser does not prevent editing', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('Denied', 'SecurityError');
      },
    });
  });
  await page.goto('/?template=gallery');
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('Nie udało się zapisać');
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeEnabled();
});
test('a failed or invalid dataset can be retried', async ({ page }) => {
  let ready = false;
  await page.route('**/data/vobis-smartfony-demo-1000.json', (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify(
        ready ? demo : { manifest: demo.manifest, rows: [] },
      ),
    }),
  );
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('Nie udało się wczytać');
  ready = true;
  await page.getByRole('button', { name: 'Spróbuj ponownie' }).click();
  await expect(
    page.getByLabel('Szablon produktu', { exact: true }),
  ).toBeVisible();
});
test('invalid CSV does not discard layouts and a closed book restores keyboard focus', async ({
  page,
}) => {
  await page.goto('/?template=gallery');
  await page.locator('input[type=file]').setInputFiles({
    name: 'invalid.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('name,name\nA,B'),
  });
  await expect(page.getByRole('alert')).toContainText('Niepoprawny CSV');
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByRole('button', { name: 'Wróć do szablonu' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeFocused();
});
