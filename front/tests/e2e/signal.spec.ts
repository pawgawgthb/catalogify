import { test, expect } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
test('SIGNAL: gotowy układ dwóch stron z danymi CSV, galerią i oddzielnym opisem', async ({
  page,
}) => {
  await page.goto('/?template=signal-editorial');
  await expect(
    page.getByLabel('Szablon produktu', { exact: true }),
  ).toHaveValue('signal-editorial');
  await expect(
    page.getByLabel('Strona szablonu', { exact: true }).locator('option'),
  ).toHaveCount(2);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 2000');
  const first = dialog.getByLabel('Strona 1', { exact: true }),
    second = dialog.getByLabel('Strona 2', { exact: true });
  await expect(first).toContainText(demo.rows[0].naglowek);
  await expect(
    first.getByRole('img', { name: 'Zdjęcie produktu', exact: true }),
  ).toHaveCount(demo.rows[0].zdjecia.split(' | ').length);
  await expect(first.locator('.content-text')).toHaveCount(0);
  await expect(second).toContainText(demo.rows[0].opis);
  await expect(second).toContainText(demo.rows[0].ikony.split(' | ')[0]);
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 1"]')
      .locator('.wordmark'),
  ).toContainText('SIGNAL');
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 2"]')
      .locator('.description-shell'),
  ).toBeVisible();
  await expect(
    dialog.frameLocator('iframe[title="Szablon strony 1"]').locator('body'),
  ).toHaveCSS('background-color', 'rgb(245, 244, 239)');
  const longestDescription = demo.rows.reduce(
    (longest, row, i) =>
      row.opis.length > demo.rows[longest].opis.length ? i : longest,
    0,
  );
  const longestTitle = demo.rows.reduce(
    (longest, row, i) =>
      row.naglowek.length > demo.rows[longest].naglowek.length ? i : longest,
    0,
  );
  await dialog
    .getByLabel('Przejdź do strony')
    .selectOption(String(longestDescription * 2 + 2));
  const description = dialog
    .getByLabel(`Strona ${longestDescription * 2 + 2}`, { exact: true })
    .locator('.content-text');
  expect(
    await description.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  ).toBe(true);
  await dialog
    .getByLabel('Przejdź do strony')
    .selectOption(String(longestTitle * 2 + 1));
  const heading = dialog
    .getByLabel(`Strona ${longestTitle * 2 + 1}`, { exact: true })
    .locator('.content-heading');
  expect(
    await heading.evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
  ).toBe(true);
});
