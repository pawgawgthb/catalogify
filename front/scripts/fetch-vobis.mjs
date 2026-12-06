// Read-only snapshot of public product pages. Cache makes an interrupted run resumable.
import { chromium } from 'playwright';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import Papa from 'papaparse';

const category = 'https://vobis.pl/smartfony-i-smartwatche/smartfony.html';
const cache = process.env.VOBIS_CACHE_DIR || '/tmp/catalogify-vobis-cache';
await mkdir(cache, { recursive: true });
async function cached(name, fetcher) {
  const path = resolve(cache, name + '.json');
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch {}
  const result = await fetcher();
  await writeFile(path, JSON.stringify(result, null, 2));
  return result;
}
if (process.argv.includes('--from-cache')) {
  await buildDataset(
    JSON.parse(await readFile(resolve(cache, 'products.json'), 'utf8')),
  );
  process.exit(0);
}
const browser = await chromium.launch();
const context = await browser.newContext();
await context.route('**/*', (route) =>
  ['image', 'media', 'font', 'stylesheet', 'script'].includes(
    route.request().resourceType(),
  )
    ? route.abort()
    : route.continue(),
);
async function visit(page, url) {
  const response = await page.goto(url, {
    waitUntil: 'domcontentloaded',
    timeout: 45000,
  });
  if (!response?.ok() || response.status() === 202)
    throw new Error(`Public page unavailable (${response?.status()}): ${url}`);
  await page.locator('h1').first().waitFor({ timeout: 15000 });
}
const listing = await context.newPage();
const products = new Map();
try {
  // The supplied category reports 37 pages at the time of this snapshot.
  for (let number = 1; number <= 37; number++) {
    const items = await cached(`listing-${number}`, async () => {
      await visit(listing, number === 1 ? category : `${category}?p=${number}`);
      return listing
        .locator('a.product-item-photo[href]')
        .evaluateAll((anchors) =>
          anchors
            .map((a) => {
              const form = a.closest('form');
              if (!form) return null;
              const title = form.querySelector('a.text-secondary-500[href]');
              const specs = Object.fromEntries(
                Array.from(form.querySelectorAll('div.line-clamp-2'))
                  .map((div) => {
                    const spans = div.querySelectorAll('span');
                    return [
                      spans[0]?.textContent.trim().replace(/:$/, ''),
                      spans[1]?.textContent.trim(),
                    ];
                  })
                  .filter(([k, v]) => k && v),
              );
              const images = Array.from(a.querySelectorAll('img'))
                .map((img) => img.src)
                .filter((url) => url.includes('/media/catalog/product/'));
              return {
                name: title?.textContent.trim() || a.querySelector('img')?.alt,
                url: a.href,
                entityId: form.querySelector('input[name=product]')?.value,
                specs,
                images,
              };
            })
            .filter((p) => p?.name && p.url),
        );
    });
    if (!items.length) throw new Error(`No products on listing page ${number}`);
    for (const p of items) products.set(p.url, p);
    console.log(`Listing ${number}/37; unique products ${products.size}`);
  }
  await listing.close();
  const all = [...products.values()];
  let next = 0,
    done = 0;
  const detailCount = Math.min(
    all.length,
    Number(process.env.VOBIS_DETAIL_LIMIT || 120),
  );
  // Two browser tabs, no hidden API calls and no automated image downloads.
  await Promise.all(
    Array.from({ length: 2 }, async () => {
      const page = await context.newPage();
      while (next < detailCount) {
        const index = next++,
          product = all[index];
        try {
          all[index] = await cached(`product-${product.entityId}`, async () => {
            await visit(page, product.url);
            return page.evaluate((base) => {
              const scripts = Array.from(document.scripts).map(
                (s) => s.textContent || '',
              );
              const galleryScript =
                scripts.find((s) => s.includes('"initialImages":')) || '';
              const match = galleryScript.match(
                /"initialImages":\s*(\[[\s\S]*?\]),/,
              );
              let images = [];
              if (match) {
                try {
                  images = JSON.parse(match[1])
                    .filter((x) => x.type === 'image')
                    .map((x) => x.img || x.full);
                } catch {}
              }
              if (!images.length) images = base.images;
              const specs = Object.fromEntries(
                Array.from(
                  document.querySelectorAll('table.additional-attributes tr'),
                )
                  .map((tr) => [
                    tr.querySelector('th')?.textContent.trim(),
                    tr.querySelector('td')?.textContent.trim(),
                  ])
                  .filter(([k, v]) => k && v),
              );
              const ld = scripts.flatMap((s) => {
                try {
                  const json = JSON.parse(s);
                  return json['@type'] === 'Product' ? [json] : [];
                } catch {
                  return [];
                }
              })[0];
              return {
                ...base,
                name:
                  document.querySelector('h1')?.textContent.trim() || base.name,
                sku: ld?.sku || base.entityId,
                specs: { ...base.specs, ...specs },
                images: [...new Set(images)],
              };
            }, product);
          });
        } catch (error) {
          // The public category remains a valid source of factual fallback data.
          all[index] = {
            ...product,
            sku: product.entityId,
            detailError: String(error),
          };
          console.log(`Detail fallback: ${product.url} (${error.message})`);
        }
        done++;
        if (done % 20 === 0 || done === detailCount)
          console.log(`Details ${done}/${detailCount}`);
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      await page.close();
    }),
  );
  await writeFile(
    resolve(cache, 'products.json'),
    JSON.stringify(all, null, 2),
  );
  console.log(`Saved ${all.length} source products. Building dataset.`);
  await buildDataset(all);
} finally {
  await browser.close();
}

async function buildDataset(products) {
  const base = products.filter((p) => p.images.length);
  if (!base.length) throw new Error('No source product images');
  const actual = base.slice(0, 1000);
  function description(p) {
    const s = p.specs;
    const group = (keys) =>
      keys
        .filter((k) => s[k])
        .map((k) => `${k}: ${s[k]}`)
        .join('; ');
    const screen = group([
      'Przekątna ekranu',
      'Rodzaj wyświetlacza',
      'Rozdz. ekranu',
      'Zastosowane szkło',
    ]);
    const memory = group([
      'Procesor',
      'Pamięć RAM',
      'Wbudowana pamięć (GB)',
      'Ilość rdzeni',
      'Częstotliwość taktowania procesora',
      'Obsługa kart pamięci',
    ]);
    const multimedia = group([
      'Pojemność baterii',
      'Aparat fotograficzny',
      'Tylni Aparat',
      'Aparat przedni',
      'Rozdzielczość nagrywania wideo',
    ]);
    const connectivity = group([
      'Standard GSM',
      'Wejścia',
      'Bluetooth',
      'WLAN (Wi-Fi)',
      'NFC',
      'Dual-Sim',
      'System operacyjny',
      'Kolor',
    ]);
    return [
      `${p.name}. Zestawienie dotyczy wariantu widocznego w publicznym katalogu Vobis. Identyfikator produktu: ${p.sku || p.entityId}.${s.Marka ? ` Marka: ${s.Marka}.` : ''}`,
      screen
        ? `Ekran i konstrukcja. ${screen}. Parametry wyświetlacza pozwalają porównać ten wariant z pozostałymi modelami w katalogu.`
        : 'Ekran i konstrukcja. W pobranym zestawie parametrów brak pełnej specyfikacji wyświetlacza; szczegóły należy sprawdzić w karcie źródłowej.',
      memory
        ? `Konfiguracja sprzętowa. ${memory}. Podane wartości odnoszą się do tej konkretnej wersji pamięciowej urządzenia.`
        : 'Konfiguracja sprzętowa. Nazwa produktu identyfikuje wariant oferty; nieuzupełnione parametry nie zostały dopowiedziane w danych demonstracyjnych.',
      multimedia
        ? `Multimedia i zasilanie. ${multimedia}. Są to wartości opublikowane w specyfikacji źródłowej, a nie wyniki własnych testów urządzenia.`
        : 'Multimedia i zasilanie. Źródło nie udostępnia w pobranym zestawieniu pełnych danych aparatów i baterii.',
      connectivity ? `Łączność i wyposażenie. ${connectivity}.` : '',
      `Liczba zdjęć w galerii: ${Math.min(p.images.length, 6)}. Materiały są powiązane z kartą produktu i dostępne jako zdalne adresy URL. Opis przygotowano na podstawie parametrów; aktualne szczegóły oferty są dostępne pod linkiem źródłowym.`,
    ]
      .filter(Boolean)
      .join('\n\n');
  }
  const rows = Array.from({ length: 1000 }, (_, i) => {
    const p = actual[i % actual.length],
      duplicate = i >= actual.length;
    const badges = Object.entries(p.specs)
      .filter(([k]) =>
        [
          'Pamięć RAM',
          'Wbudowana pamięć (GB)',
          'Standard GSM',
          'Przekątna ekranu',
          'Pojemność baterii',
        ].includes(k),
      )
      .slice(0, 4)
      .map(([k, v]) => `${k}: ${v}`);
    return {
      naglowek: p.name,
      opis: description(p),
      zdjecia: p.images.slice(0, 6).join(' | '),
      ikony: badges.map((s) => `◇ ${s}`).join(' | ') || '◇ Dane z Vobis',
      rekord_id: `VOBIS-DEMO-${String(i + 1).padStart(4, '0')}`,
      sku: String(p.sku || ''),
      produkt_id: String(p.entityId),
      zrodlo_url: p.url,
      typ_rekordu: duplicate ? 'powtórzenie testowe' : 'produkt źródłowy',
    };
  });
  const manifest = {
    categoryUrl: category,
    fetchedAt: new Date().toISOString(),
    recordCount: rows.length,
    uniqueProductCount: actual.length,
    duplicateCount: 1000 - actual.length,
    detailFallbackCount: actual.filter((p) => p.detailError).length,
    detailedProductCount: actual.filter((p) => p.sku && !p.detailError).length,
    listingOnlyProductCount: actual.filter((p) => !p.sku || p.detailError)
      .length,
    missingImageCount: products.length - base.length,
    galleryMin: Math.min(...rows.map((r) => r.zdjecia.split(' | ').length)),
    galleryMax: Math.max(...rows.map((r) => r.zdjecia.split(' | ').length)),
    description:
      'Autorskie zestawienia parametrów publicznych, bez kopiowania pełnych opisów marketingowych. Powtórzenia testowe zachowują nazwy, parametry i zdjęcia produktów źródłowych.',
  };
  await mkdir('public/data', { recursive: true });
  await writeFile(
    'public/data/vobis-smartfony-demo-1000.json',
    JSON.stringify({ manifest, rows }),
  );
  await writeFile(
    'public/data/vobis-smartfony-demo-1000.csv',
    '\uFEFF' + Papa.unparse(rows, { delimiter: ';', newline: '\r\n' }),
  );
  await writeFile(
    'public/data/vobis-source-manifest.json',
    JSON.stringify(manifest, null, 2) + '\n',
  );
  console.log(JSON.stringify(manifest, null, 2));
}
