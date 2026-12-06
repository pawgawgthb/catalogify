import { test, expect, type Page } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
async function prepare(page: Page, count: number) {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
  const csv =
    'naglowek,opis,zdjecia,ikony\n' +
    Array.from(
      { length: count },
      (_, i) =>
        `Produkt ${i + 1},Opis produktu ${i + 1},/chair-sage.svg,✓ Gwarancja | ♧ Drewno`,
    ).join('\n');
  await page.locator('input[type=file]').setInputFiles({
    name: 'katalog.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(csv),
  });
  for (const field of ['naglowek', 'opis', 'zdjecia', 'ikony']) {
    await page
      .getByRole('button', { name: `Dodaj pole ${field}`, exact: true })
      .click();
  }
}
test('Generuj wymaga szablonu i mapowania, następnie generuje wszystkie rekordy w kolejności', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeDisabled();
  await page
    .getByRole('button', { name: 'Dodaj pole naglowek', exact: true })
    .click();
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Podgląd katalogu' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByTestId('catalog-page')).toHaveCount(2);
  await expect(dialog.getByLabel('Strona 1', { exact: true })).toContainText(
    demo.rows[0].naglowek,
  );
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    demo.rows[1].naglowek,
  );
  await expect(
    dialog.getByRole('button', { name: 'Poprzednia rozkładówka' }),
  ).toBeDisabled();
  await expect(
    dialog.getByRole('button', { name: 'Następna rozkładówka' }),
  ).toBeEnabled();
});
test('książka: strzałki, wybór konkretnej strony, nieparzysty koniec i powrót do edytora', async ({
  page,
}) => {
  await prepare(page, 5);
  await page
    .getByRole('button', { name: 'Następny rekord', exact: true })
    .click();
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strony 1–2 z 5');
  const first = dialog.getByLabel('Strona 1', { exact: true });
  await expect(first).toContainText('Produkt 1');
  await expect(first).toContainText('Opis produktu 1');
  await expect(first).toContainText('✓ Gwarancja');
  await expect(first.getByRole('img')).toBeVisible();
  await expect(
    dialog
      .frameLocator('iframe[title="Szablon strony 1"]')
      .getByText('Przestrzeń'),
  ).toBeVisible();
  await expect(dialog.locator('.block-label')).toHaveCount(0);
  await expect(dialog.locator('.resize-handle')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Następna rozkładówka' }).click();
  await expect(dialog.getByLabel('Strona 3', { exact: true })).toContainText(
    'Produkt 3',
  );
  await expect(dialog.getByLabel('Strona 4', { exact: true })).toContainText(
    'Produkt 4',
  );
  await dialog.getByRole('button', { name: 'Następna rozkładówka' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Strona 5 z 5');
  await expect(dialog.getByTestId('catalog-page')).toHaveCount(1);
  await expect(dialog.getByTestId('catalog-blank')).toHaveCount(1);
  await expect(dialog.getByLabel('Strona 5', { exact: true })).toContainText(
    'Produkt 5',
  );
  await expect(
    dialog.getByRole('button', { name: 'Następna rozkładówka' }),
  ).toBeDisabled();
  await dialog.getByRole('button', { name: 'Poprzednia rozkładówka' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Strony 3–4 z 5');
  await dialog.getByLabel('Przejdź do strony').selectOption('2');
  await expect(dialog.getByLabel('Strona 2', { exact: true })).toContainText(
    'Produkt 2',
  );
  await expect(
    dialog.getByLabel('Strona 2', { exact: true }).locator('..'),
  ).toHaveClass(/current-leaf/);
  await dialog.getByLabel('Przejdź do strony').selectOption('4');
  await expect(dialog.getByRole('status')).toHaveText('Strony 3–4 z 5');
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  await page.getByRole('button', { name: 'Katalog (5)', exact: true }).click();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('dialog').getByRole('status')).toHaveText(
    'Strony 3–4 z 5',
  );
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
test('pojedyncza strona, migawka szablonu, ponowne generowanie i nowy CSV', async ({
  page,
}) => {
  await prepare(page, 1);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveText('Strona 1 z 1');
  await expect(dialog.getByTestId('catalog-blank')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await page.getByRole('button', { name: 'HTML / CSS', exact: true }).click();
  await page.getByLabel('Kod HTML').fill('<h1>Nowa kolekcja</h1>');
  await page.getByRole('button', { name: 'Katalog (1)', exact: true }).click();
  await expect(dialog).toContainText(
    'Ten podgląd pokazuje poprzednio wygenerowany katalog',
  );
  await expect(
    dialog.frameLocator('iframe').getByText('Przestrzeń'),
  ).toBeVisible();
  await dialog.getByRole('button', { name: 'Generuj ponownie' }).click();
  await expect(
    dialog
      .frameLocator('iframe')
      .getByRole('heading', { name: 'Nowa kolekcja' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: 'Generuj ponownie' }),
  ).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await page.locator('input[type=file]').setInputFiles({
    name: 'inne.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from('Nazwa,Opis\nNowy,Opis'),
  });
  await expect(
    page.getByRole('button', { name: 'Katalog (1)', exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole('button', { name: 'Generuj', exact: true }),
  ).toBeDisabled();
});
test('książka wykorzystuje całe okno i powiększa strony także ponad 100% na dużym monitorze', async ({
  page,
}) => {
  await prepare(page, 3);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  for (const size of [
    { width: 1440, height: 900 },
    { width: 3840, height: 2160 },
    { width: 900, height: 1400 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(size);
    await expect
      .poll(async () => {
        const box = await dialog.boundingBox();
        return (
          box &&
          Math.abs(box.width - size.width) < 1 &&
          Math.abs(box.height - size.height) < 1 &&
          box.x === 0 &&
          box.y === 0
        );
      })
      .toBe(true);
    await expect
      .poll(async () =>
        page.locator('.book-viewport').evaluate((element) => {
          const style = getComputedStyle(element),
            book = element
              .querySelector('.book-spread')!
              .getBoundingClientRect();
          const availableWidth =
            element.clientWidth -
            parseFloat(style.paddingLeft) -
            parseFloat(style.paddingRight);
          const availableHeight =
            element.clientHeight -
            parseFloat(style.paddingTop) -
            parseFloat(style.paddingBottom);
          return (
            book.width <= availableWidth + 1 &&
            book.height <= availableHeight + 1 &&
            (Math.abs(book.width - availableWidth) < 2 ||
              Math.abs(book.height - availableHeight) < 2)
          );
        }),
      )
      .toBe(true);
    const book = (await page.locator('.book-spread').boundingBox())!;
    expect(book.width / book.height).toBeCloseTo(420 / 297, 2);
    if (size.width === 3840) expect(book.height).toBeGreaterThan(1800);
    const footer = (await dialog.locator('.catalog-pagination').boundingBox())!;
    expect(footer.y + footer.height).toBeLessThanOrEqual(size.height + 1);
    await expect(dialog.getByLabel('Przejdź do strony')).toBeVisible();
  }
});
test('pełny ekran monitora zachowuje paginację i wyłącza się po powrocie do szablonu', async ({
  page,
}) => {
  await prepare(page, 3);
  await page.getByRole('button', { name: 'Generuj', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Przejdź do strony').selectOption('3');
  await dialog
    .getByRole('button', { name: 'Pełny ekran', exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement?.className))
    .toBe('catalog-dialog');
  await expect(
    dialog.getByRole('button', { name: 'Wyłącz pełny ekran', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.getByRole('status')).toHaveText('Strona 3 z 3');
  await dialog
    .getByRole('button', { name: 'Wyłącz pełny ekran', exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel('Przejdź do strony')).toHaveValue('3');
  await dialog
    .getByRole('button', { name: 'Pełny ekran', exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement !== null))
    .toBe(true);
  await dialog.getByRole('button', { name: 'Wróć do szablonu' }).click();
  await expect(dialog).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => document.fullscreenElement === null))
    .toBe(true);
});
