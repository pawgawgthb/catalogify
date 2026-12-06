import { test, expect, type Page } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
async function gallery(page: Page) {
  await page.goto('/');
  await page
    .getByLabel('Szablon produktu', { exact: true })
    .selectOption('gallery');
}
test('rekord na dwóch stronach: nagłówek i zdjęcia, potem opis i ikony tego samego rekordu', async ({
  page,
}) => {
  await gallery(page);
  await page
    .getByRole('button', { name: 'Rozdziel na 2 strony', exact: true })
    .click();
  const sheets = page.getByLabel('Strona szablonu', { exact: true });
  await expect(sheets.locator('option')).toHaveCount(2);
  await expect(page.getByTestId('canvas-block')).toHaveCount(2);
  const second = await sheets.locator('option').nth(1).getAttribute('value');
  await sheets.selectOption(second!);
  await expect(
    page.getByRole('group', { name: 'Blok opis', exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Blok naglowek', exact: true }),
  ).toHaveCount(0);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 2000');
  const first = dialog.getByLabel('Strona 1', { exact: true }),
    next = dialog.getByLabel('Strona 2', { exact: true });
  await expect(first).toContainText(demo.rows[0].naglowek);
  await expect(first.locator('.content-text')).toHaveCount(0);
  await expect(next).toContainText(demo.rows[0].opis);
  await expect(next.locator('.content-heading')).toHaveCount(0);
  await expect(next).not.toContainText(demo.rows[1].opis);
  await dialog.getByLabel('Przejdź do strony').selectOption('3');
  await expect(dialog.getByLabel('Strona 3', { exact: true })).toContainText(
    demo.rows[1].naglowek,
  );
  await expect(dialog.getByLabel('Strona 4', { exact: true })).toContainText(
    demo.rows[1].opis,
  );
});
test('dwie połówki i trzy trzecie wiążą kolejne rekordy; niepełna końcówka nie duplikuje danych', async ({
  page,
}) => {
  await gallery(page);
  await page.getByRole('button', { name: '2 × 1/2', exact: true }).click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(8);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 500');
  const first = dialog.getByLabel('Strona 1', { exact: true });
  await expect(first).toContainText(demo.rows[0].naglowek);
  await expect(first).toContainText(demo.rows[1].naglowek);
  await expect(first).toContainText(demo.rows[0].opis);
  await expect(first).toContainText(demo.rows[1].opis);
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[2].naglowek,
  );
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await page.getByRole('button', { name: '3 × 1/3', exact: true }).click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(12);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 334');
  await expect(first.locator('.content-heading')).toHaveCount(3);
  await expect(first).toContainText(demo.rows[2].naglowek);
  await dialog.getByLabel('Przejdź do strony').selectOption('334');
  const last = dialog.getByLabel('Strona 334', { exact: true });
  await expect(last.locator('.content-heading')).toHaveCount(1);
  await expect(last.locator('.canvas-block')).toHaveCount(4);
  await expect(last).toContainText(demo.rows[999].opis);
  await expect(last.locator('.empty-value')).toHaveCount(0);
});
test('wiele rekordów na wielu stronach, zapis układu i bezpieczny wybór szablonu strony', async ({
  page,
}) => {
  await gallery(page);
  await page.getByRole('button', { name: '2 × 1/2', exact: true }).click();
  await page
    .getByRole('button', { name: 'Rozdziel na 2 strony', exact: true })
    .click();
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(
    page.getByLabel('Strona szablonu', { exact: true }).locator('option'),
  ).toHaveCount(2);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 1000');
  await expect(dialog.getByLabel('Strona 1', { exact: true })).toContainText(
    demo.rows[0].naglowek,
  );
  await expect(dialog.getByLabel('Strona 1', { exact: true })).toContainText(
    demo.rows[1].naglowek,
  );
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[0].opis,
  );
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[1].opis,
  );
  await expect(
    dialog
      .getByLabel('Szablon strony 1', { exact: true })
      .locator('option[value="editorial"]'),
  ).toBeDisabled();
  await dialog.getByLabel('Przejdź do strony').selectOption('3');
  await expect(dialog.getByLabel('Strona 3', { exact: true })).toContainText(
    demo.rows[2].naglowek,
  );
  await expect(dialog.getByLabel('Strona 4', { exact: true })).toContainText(
    demo.rows[3].opis,
  );
});
test('dowolne wymiary slotów, przenoszenie pól i walidacja luk w numerach rekordów', async ({
  page,
}) => {
  await gallery(page);
  await page.getByRole('button', { name: '2 × 1/2', exact: true }).click();
  await page.getByText('Wymiary i dane slotów (2)', { exact: true }).click();
  await page.getByLabel('height slotu', { exact: true }).fill('99');
  await page.getByLabel('y slotu', { exact: true }).fill('0');
  await page
    .getByLabel('Edytowany slot', { exact: true })
    .selectOption({ label: 'Slot 2' });
  await page.getByLabel('height slotu', { exact: true }).fill('198');
  await page.getByLabel('y slotu', { exact: true }).fill('99');
  await page.getByLabel('Rekord w grupie', { exact: true }).fill('3');
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeDisabled();
  await expect(page.locator('.composition-panel')).toContainText('bez luk');
  await page.getByLabel('Rekord w grupie', { exact: true }).fill('2');
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeEnabled();
  await page
    .getByRole('group', { name: 'Blok naglowek', exact: true })
    .nth(1)
    .focus();
  const slot = await page
    .getByLabel('Slot bloku', { exact: true })
    .inputValue();
  expect(slot).toBeTruthy();
  const frame = await page.locator('.slot-frame').nth(1).boundingBox();
  const blocks = await page
    .getByTestId('canvas-block')
    .evaluateAll((elements) =>
      elements.slice(4).map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, right: r.right, bottom: r.bottom };
      }),
    );
  for (const block of blocks) {
    expect(block.x).toBeGreaterThanOrEqual(frame!.x - 1);
    expect(block.y).toBeGreaterThanOrEqual(frame!.y - 1);
    expect(block.right).toBeLessThanOrEqual(frame!.x + frame!.width + 1);
    expect(block.bottom).toBeLessThanOrEqual(frame!.y + frame!.height + 1);
  }
});
test('nieparzysty CSV: 5 rekordów daje 3 strony po 2 produkty, bez braków i powtórzeń', async ({
  page,
}) => {
  await gallery(page);
  const csv =
    'naglowek,opis,zdjecia,ikony\n' +
    Array.from(
      { length: 5 },
      (_, i) => `Model ${i + 1},Opis ${i + 1},/chair-sage.svg,Ikona ${i + 1}`,
    ).join('\n');
  await page.locator('input[type=file]').setInputFiles({
    name: 'piec.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  for (const field of ['naglowek', 'opis', 'zdjecia', 'ikony'])
    await page
      .getByRole('button', { name: `Dodaj pole ${field}`, exact: true })
      .click();
  await page.getByRole('button', { name: '2 × 1/2', exact: true }).click();
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 3');
  await expect(
    dialog.getByLabel('Strona 1', { exact: true }).locator('.content-heading'),
  ).toHaveText(['Model 1', 'Model 2']);
  await expect(
    dialog.getByLabel('Strona 2', { exact: true }).locator('.content-heading'),
  ).toHaveText(['Model 3', 'Model 4']);
  await dialog.getByLabel('Przejdź do strony').selectOption('3');
  await expect(
    dialog.getByLabel('Strona 3', { exact: true }).locator('.content-heading'),
  ).toHaveText(['Model 5']);
});
test('dodawanie strony, przeniesienie pola i odtworzenie edytowanej strony po zapisie', async ({
  page,
}) => {
  await gallery(page);
  const sheets = page.getByLabel('Strona szablonu', { exact: true });
  const firstId = await sheets.inputValue();
  await page
    .getByRole('button', { name: 'Dodaj stronę szablonu', exact: true })
    .click();
  const secondId = await sheets.inputValue();
  await page.getByLabel('Nazwa strony szablonu').fill('Szczegóły produktu');
  await page
    .getByRole('button', { name: 'Dodaj pole ikony', exact: true })
    .click();
  await sheets.selectOption(firstId);
  await page.getByRole('group', { name: 'Blok opis', exact: true }).focus();
  await page.getByLabel('Strona bloku', { exact: true }).selectOption(secondId);
  await expect(sheets).toHaveValue(secondId);
  await expect(page.getByTestId('canvas-block')).toHaveCount(2);
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(sheets).toHaveValue(secondId);
  await expect(
    page.getByRole('group', { name: 'Blok opis', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(
    dialog.getByLabel('Strona 1', { exact: true }).locator('.content-text'),
  ).toHaveCount(0);
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[0].opis,
  );
});
