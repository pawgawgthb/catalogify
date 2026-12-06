import { test, expect } from '@playwright/test';
import Papa from 'papaparse';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
test('demo udostępnia 1000 rekordów, długie opisy i galerie linków oraz poprawny CSV', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('.source-card')).toContainText('Rekordów: 1000');
  await expect(page.locator('.demo-provenance')).toContainText(
    `${demo.manifest.uniqueProductCount} produktów źródłowych`,
  );
  await page.getByText(/^Linki zdjęć/).click();
  const links = page.locator('.gallery-links a');
  const urls = demo.rows[0].zdjecia.split(' | ');
  await expect(links).toHaveCount(urls.length);
  await expect(links.first()).toHaveAttribute('href', urls[0]);
  const download = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Pobierz CSV · 1000 rekordów' }).click();
  const stream = await (await download).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const csv = Buffer.concat(chunks).toString('utf8');
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    delimiter: ';',
    skipEmptyLines: true,
  });
  expect(parsed.errors).toEqual([]);
  expect(parsed.data).toHaveLength(1000);
  expect(parsed.data[0]).toEqual(demo.rows[0]);
  expect(parsed.data[999]).toEqual(demo.rows[999]);
  expect(new Set(parsed.data.map((row) => row.rekord_id)).size).toBe(1000);
  expect(new Set(parsed.data.map((row) => row.zrodlo_url)).size).toBe(
    demo.manifest.uniqueProductCount,
  );
  expect(
    parsed.data.filter((row) => row.typ_rekordu === 'powtórzenie testowe'),
  ).toHaveLength(demo.manifest.duplicateCount);
  expect(
    Math.min(...parsed.data.map((row) => row.opis.length)),
  ).toBeGreaterThan(650);
  expect(parsed.data.every((row) => row.opis.includes('\n\n'))).toBe(true);
  expect(
    parsed.data.every((row) => /^https:\/\/vobis\.pl\//.test(row.zrodlo_url)),
  ).toBe(true);
  expect(
    parsed.data
      .flatMap((row) => row.zdjecia.split(' | '))
      .every((url) =>
        /^https:\/\/vobis\.pl\/media\/catalog\/product\//.test(url),
      ),
  ).toBe(true);
});
test('1000 stron: galeria w szablonie i książce, skok na koniec i zapis bez duplikacji danych w localStorage', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
  for (const field of ['naglowek', 'opis', 'zdjecia'])
    await page
      .getByRole('button', { name: `Dodaj pole ${field}`, exact: true })
      .click();
  await expect(
    page
      .getByRole('group', { name: 'Blok zdjecia', exact: true })
      .getByRole('img', { name: 'Zdjęcie produktu', exact: true }),
  ).toHaveCount(demo.rows[0].zdjecia.split(' | ').length);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 1000');
  await expect(
    dialog
      .getByLabel('Strona 1', { exact: true })
      .getByRole('img', { name: 'Zdjęcie produktu', exact: true }),
  ).toHaveCount(demo.rows[0].zdjecia.split(' | ').length);
  await dialog.getByLabel('Przejdź do strony').selectOption('1000');
  await expect(dialog.getByRole('status')).toHaveText('Strony 999–1000 z 1000');
  await expect(dialog.getByTestId('catalog-page')).toHaveCount(2);
  await expect(dialog.getByLabel('Strona 1000', { exact: true })).toContainText(
    demo.rows[999].naglowek,
  );
  await expect(
    dialog.getByRole('button', { name: 'Następna rozkładówka' }),
  ).toBeDisabled();
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  const saved = await page.evaluate(() =>
    localStorage.getItem('catalogify-template-poc-v1'),
  );
  expect(saved).toBeTruthy();
  expect(saved!.length).toBeLessThan(100000);
  expect(JSON.parse(saved!).rows).toBeUndefined();
  expect(JSON.parse(saved!).demoDataset).toBe('vobis-smartfony-demo-1000.csv');
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(3);
  await page.getByLabel('Przykładowy rekord').selectOption('999');
  await expect(
    page.getByRole('group', { name: 'Blok naglowek', exact: true }),
  ).toContainText(demo.rows[999].naglowek);
  await expect(page.locator('.record-provenance')).toContainText(
    'powtórzenie testowe',
  );
});
