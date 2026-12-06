import { test, expect } from '@playwright/test';
import { demo, mockRemotePhotos } from './demo-fixture';
test.beforeEach(async ({ page }) => {
  await mockRemotePhotos(page);
});
async function start(page: import('@playwright/test').Page) {
  await page.goto('/');
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
}
test('HTML i CSS są widoczne na A4 przed aktywacją pól; skrypty są izolowane', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('button', { name: 'Dodaj pole naglowek', exact: true }),
  ).toBeDisabled();
  await page
    .getByLabel('Kod HTML')
    .fill(
      '<h1>Moja kolekcja</h1><script>parent.document.body.innerHTML="ATTACK"</script>',
    );
  await page.getByRole('button', { name: 'CSS', exact: true }).click();
  await page
    .getByLabel('Kod CSS')
    .fill('body { background: rgb(255, 0, 0); } h1 { color: rgb(0, 128, 0); }');
  const frame = page.frameLocator('iframe');
  await expect(frame.getByRole('heading', { name: 'Moja kolekcja' })).toHaveCSS(
    'color',
    'rgb(0, 128, 0)',
  );
  await expect(frame.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 0, 0)',
  );
  await page
    .getByRole('button', { name: 'Zastosuj szablon i dodaj pola' })
    .click();
  await expect(
    page.getByRole('button', { name: 'Dodaj pole naglowek', exact: true }),
  ).toBeEnabled();
  await expect(page.locator('.brand')).toContainText('catalogify');
});
test('mapowanie, próbka kolejnego rekordu, podgląd, zapis i eksport JSON', async ({
  page,
}) => {
  await start(page);
  for (const field of ['naglowek', 'opis', 'zdjecia', 'ikony'])
    await page
      .getByRole('button', { name: `Dodaj pole ${field}`, exact: true })
      .click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  const heading = page.getByRole('group', {
    name: 'Blok naglowek',
    exact: true,
  });
  await expect(heading).toContainText(demo.rows[0].naglowek);
  const before = await heading.getAttribute('style');
  await page
    .getByRole('button', { name: 'Następny rekord', exact: true })
    .click();
  await expect(heading).toContainText(demo.rows[1].naglowek);
  expect(await heading.getAttribute('style')).toBe(before);
  await page.getByRole('button', { name: 'Podgląd', exact: true }).click();
  await expect(page.locator('.block-label')).toHaveCount(0);
  await expect(
    page
      .getByRole('group', { name: 'Blok zdjecia', exact: true })
      .getByRole('img')
      .first(),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Wróć do edycji' }).click();
  await page.getByRole('button', { name: 'Zapisz', exact: true }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Wczytaj zapis' }).click();
  await expect(page.getByTestId('canvas-block')).toHaveCount(4);
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Eksport JSON' }).click();
  const artifact = await download;
  const stream = await artifact.createReadStream();
  let json = '';
  for await (const chunk of stream!) json += chunk;
  const project = JSON.parse(json);
  expect(project.pageSize).toEqual({ width: 210, height: 297, unit: 'mm' });
  expect(project.components).toHaveLength(4);
  expect(project.components[0].binding.modelPath).toBe('naglowek');
});
test('przesuwanie i skalowanie zachowuje mm przy różnych powiększeniach i granice A4', async ({
  page,
}) => {
  await start(page);
  await page
    .getByRole('button', { name: 'Dodaj pole naglowek', exact: true })
    .click();
  await page.getByLabel('x', { exact: true }).fill('20');
  await page.getByLabel('y', { exact: true }).fill('120');
  await page.getByLabel('Powiększenie', { exact: true }).selectOption('100');
  const block = page.getByRole('group', {
    name: 'Blok naglowek',
    exact: true,
  });
  await block.scrollIntoViewIfNeeded();
  const box = (await block.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + 50 + 75.59, box.y + 25 + 37.8, { steps: 10 });
  await page.mouse.up();
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('40');
  await expect(page.getByLabel('y', { exact: true })).toHaveValue('130');
  const handle = page.getByRole('button', { name: 'Zmień rozmiar naglowek' });
  const resize = (await handle.boundingBox())!;
  await page.mouse.move(resize.x + 6, resize.y + 6);
  await page.mouse.down();
  await page.mouse.move(resize.x + 6 - 75.59, resize.y + 6 + 37.8, {
    steps: 10,
  });
  await page.mouse.up();
  await expect(page.getByLabel('width', { exact: true })).toHaveValue('130');
  await expect(page.getByLabel('height', { exact: true })).toHaveValue('28');
  await page.getByLabel('x', { exact: true }).fill('209');
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('80');
  await page.getByLabel('Powiększenie', { exact: true }).selectOption('50');
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('80');
  await block.focus();
  await page.keyboard.press('ArrowLeft');
  await expect(page.getByLabel('x', { exact: true })).toHaveValue('79');
  await page.keyboard.press('Delete');
  await expect(page.getByTestId('canvas-block')).toHaveCount(0);
});
test('własne CSV z separatorem średnikowym i cytowanym opisem mapuje oryginalne nagłówki', async ({
  page,
}) => {
  await start(page);
  await page.locator('input[type=file]').setInputFiles({
    name: 'produkty.csv',
    mimeType: 'text/csv',
    buffer: Buffer.from(
      '\uFEFFNazwa;Opis;Foto;Cechy\r\nLampa;"Opis; z separatorem";https://example.com/a.jpg;LED | Eko\r\nStół;Drugi opis;;Drewno',
    ),
  });
  await expect(
    page.getByRole('button', { name: 'Dodaj pole Nazwa', exact: true }),
  ).toBeVisible();
  await page
    .getByRole('button', { name: 'Dodaj pole Nazwa', exact: true })
    .click();
  await expect(
    page.getByRole('group', { name: 'Blok Nazwa', exact: true }),
  ).toContainText('Lampa');
  await page
    .getByRole('button', { name: 'Dodaj pole Opis', exact: true })
    .click();
  await expect(
    page.getByRole('group', { name: 'Blok Opis', exact: true }),
  ).toContainText('Opis; z separatorem');
  await page.getByLabel('Typ pola Foto').selectOption('images');
  await page.getByRole('button', { name: 'Następny rekord' }).click();
  await expect(
    page.getByRole('group', { name: 'Blok Nazwa', exact: true }),
  ).toContainText('Stół');
});
test('pole można przeciągnąć z panelu źródła na stronę', async ({ page }) => {
  await start(page);
  const field = page.locator('.field-card').filter({
    has: page.getByRole('button', {
      name: 'Dodaj pole opis',
      exact: true,
    }),
  });
  await field.dragTo(page.locator('.paper'), {
    targetPosition: { x: 50, y: 350 },
  });
  await expect(
    page.getByRole('group', { name: 'Blok opis', exact: true }),
  ).toContainText(demo.rows[0].opis.slice(0, 80));
});
