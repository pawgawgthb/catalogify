import { test, expect } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
test('lista szablonów, niezależne edycje, duplikowanie i zapis biblioteki', async ({
  page,
}) => {
  await page.goto('/');
  const picker = page.getByLabel('Szablon produktu', { exact: true });
  await expect(picker.locator('option')).toHaveCount(4);
  await page
    .getByLabel('Nazwa szablonu produktu', { exact: true })
    .fill('Mój pierwszy');
  await page.getByLabel('Kod HTML').fill('<h1>Projekt pierwszy</h1>');
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
  await page
    .getByRole('button', { name: 'Dodaj pole naglowek', exact: true })
    .click();
  await page.getByLabel('x', { exact: true }).fill('30');
  await page
    .getByRole('button', { name: 'Duplikuj szablon', exact: true })
    .click();
  const copiedId = await picker.inputValue();
  expect(copiedId).not.toBe('custom');
  await page
    .getByLabel('Nazwa szablonu produktu', { exact: true })
    .fill('Drugi projekt');
  await page.getByRole('group', { name: 'Blok naglowek', exact: true }).focus();
  await page.getByLabel('x', { exact: true }).fill('45');
  await page.getByRole('button', { name: 'HTML / CSS', exact: true }).click();
  await page.getByLabel('Kod HTML').fill('<h1>Projekt drugi</h1>');
  await picker.selectOption('custom');
  await expect(page.getByTestId('canvas-block')).toHaveCount(1);
  await page.getByRole('group', { name: 'Blok naglowek', exact: true }).focus();
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('30');
  await expect(
    page
      .frameLocator('iframe')
      .getByRole('heading', { name: 'Projekt pierwszy' }),
  ).toBeVisible();
  await picker.selectOption(copiedId);
  await expect(
    page.frameLocator('iframe').getByRole('heading', { name: 'Projekt drugi' }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Nowy szablon', exact: true }).click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel('Kod HTML')).toBeVisible();
  await picker.selectOption(copiedId);
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(picker.locator('option')).toHaveCount(6);
  await expect(picker).toHaveValue(copiedId);
  await expect(
    page.getByLabel('Nazwa szablonu produktu', { exact: true }),
  ).toHaveValue('Drugi projekt');
  await page.getByRole('group', { name: 'Blok naglowek', exact: true }).focus();
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('45');
});
test('wybór szablonu konkretnej strony zachowuje rekord, sąsiednią stronę, paginację i zapisane przypisania', async ({
  page,
}) => {
  await page.goto('/');
  await page
    .getByLabel('Szablon produktu', { exact: true })
    .selectOption('gallery');
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  const jump = dialog.getByLabel('Przejdź do strony');
  await jump.selectOption('2');
  const pageTemplate = dialog.getByLabel('Szablon strony 2', { exact: true });
  await pageTemplate.selectOption('editorial');
  await expect(jump).toHaveValue('2');
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[1].naglowek,
  );
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 2"]')
      .getByText('SPECYFIKACJA / MOBILE'),
  ).toBeVisible();
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 1"]')
      .getByText('MOBILE / STUDIO'),
  ).toBeVisible();
  const secondPage = dialog.getByLabel('Strona 2', { exact: true });
  const photos = (await secondPage
    .locator('.canvas-block:has(.content-images)')
    .boundingBox())!;
  const description = (await secondPage
    .locator('.canvas-block:has(.content-text)')
    .boundingBox())!;
  expect(description.x).toBeGreaterThan(photos.x + photos.width);
  await jump.selectOption('999');
  await dialog
    .getByLabel('Szablon strony 999', { exact: true })
    .selectOption('editorial');
  await jump.selectOption('2');
  await expect(pageTemplate).toHaveValue('editorial');
  await pageTemplate.selectOption('');
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 2"]')
      .getByText('MOBILE / STUDIO'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  await jump.selectOption('999');
  await expect(
    dialog.getByLabel('Szablon strony 999', { exact: true }),
  ).toHaveValue('editorial');
  await expect(dialog.getByLabel('Strona 999', { exact: true })).toContainText(
    demo.rows[998].naglowek,
  );
  await expect(dialog.getByLabel('Strona 1000', { exact: true })).toContainText(
    demo.rows[999].naglowek,
  );
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 1000"]')
      .getByText('MOBILE / STUDIO'),
  ).toBeVisible();
  await jump.selectOption('2');
  await expect(pageTemplate).toHaveValue('');
});
test('ponowne generowanie aktualizuje zmieniony szablon i zachowuje indywidualne przypisania', async ({
  page,
}) => {
  await page.goto('/');
  const picker = page.getByLabel('Szablon produktu', { exact: true });
  await picker.selectOption('gallery');
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Przejdź do strony').selectOption('2');
  await dialog
    .getByLabel('Szablon strony 2', { exact: true })
    .selectOption('editorial');
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await picker.selectOption('editorial');
  await page.getByRole('button', { name: 'HTML / CSS', exact: true }).click();
  await page
    .getByLabel('Kod HTML')
    .fill('<header>ODŚWIEŻONA KARTA TECHNICZNA</header>');
  await picker.selectOption('gallery');
  await page
    .getByRole('button', { name: 'Katalog (1000)', exact: true })
    .click();
  await dialog.getByLabel('Przejdź do strony').selectOption('2');
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 2"]')
      .getByText('SPECYFIKACJA / MOBILE'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Generuj ponownie' }).click();
  await dialog.getByLabel('Przejdź do strony').selectOption('2');
  await expect(
    dialog.getByLabel('Szablon strony 2', { exact: true }),
  ).toHaveValue('editorial');
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 2"]')
      .getByText('ODŚWIEŻONA KARTA TECHNICZNA'),
  ).toBeVisible();
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[1].naglowek,
  );
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 1"]')
      .getByText('MOBILE / STUDIO'),
  ).toBeVisible();
});
