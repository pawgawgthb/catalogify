import type { TemplatePage, ProductTemplate } from '../domain/template';
import { requireValue } from '../shared/invariant';
import signalGallery from '../designs/signal/01-galeria.html?raw';
import signalDetails from '../designs/signal/02-specyfikacja.html?raw';
import signalCss from '../designs/signal/signal.css?raw';
import { initialHtml, initialCss } from './defaults';
import { makeBlock, type Block, type FieldType } from '../domain/model';
export function createPage(name = 'Strona 1'): TemplatePage {
  return {
    id: crypto.randomUUID(),
    name,
    html: initialHtml,
    css: initialCss,
    blocks: [],
    mapping: {},
    applied: false,
    slots: [
      {
        id: crypto.randomUUID(),
        recordOffset: 0,
        x: 0,
        y: 0,
        width: 210,
        height: 297,
      },
    ],
  };
}
export function createTemplate(name: string): ProductTemplate {
  return { id: crypto.randomUUID(), name, pages: [createPage()] };
}
// Migrate the original single-page format on load, retaining block and template IDs.
export function migrateTemplate(
  value:
    | ProductTemplate
    | {
        id: string;
        name: string;
        html: string;
        css: string;
        blocks: Block[];
        mapping: Record<string, FieldType>;
        applied: boolean;
      },
): ProductTemplate {
  if ('pages' in value) return value;
  const page = createPage();
  return {
    id: value.id,
    name: value.name,
    pages: [
      {
        ...page,
        html: value.html,
        css: value.css,
        applied: value.applied,
        mapping: value.mapping,
        blocks: value.blocks.map((b) => ({
          ...b,
          slotId: requireValue(page.slots[0], 'Template page slot').id,
        })),
      },
    ],
  };
}
export function initialTemplates(): ProductTemplate[] {
  const gallery = {
    id: 'gallery',
    name: 'Galeria produktu',
    applied: true,
    mapping: {},
    html: '<header><strong>MOBILE / STUDIO</strong><span>KOLEKCJA SMARTFONÓW</span></header><footer>KATALOG PRODUKTÓW · TECHNOLOGIA NA CO DZIEŃ</footer>',
    css: 'body{margin:0;background:#f8faf6;color:#284a36;font-family:Arial,sans-serif}header{margin:14mm 15mm;display:flex;justify-content:space-between;border-bottom:1px solid #bdcdbb;padding-bottom:7mm;font-size:12px}header span{font-size:9px;letter-spacing:1px}footer{position:absolute;bottom:10mm;left:15mm;font-size:8px;letter-spacing:1px;color:#778d70}',
    blocks: [
      {
        ...makeBlock('naglowek', 'heading', 15, 36),
        width: 180,
        height: 24,
        fontSize: 25,
      },
      {
        ...makeBlock('zdjecia', 'images', 15, 65),
        width: 180,
        height: 98,
      },
      {
        ...makeBlock('opis', 'text', 15, 170),
        width: 180,
        height: 93,
        fontSize: 12,
      },
      {
        ...makeBlock('ikony', 'icons', 15, 268),
        width: 180,
        height: 14,
        fontSize: 10,
      },
    ],
  };
  const editorial = {
    id: 'editorial',
    name: 'Karta techniczna',
    applied: true,
    mapping: {},
    html: '<div class="rail"></div><header>SPECYFIKACJA / MOBILE</header><div class="rule"></div><footer>TECHNOLOGIA · KATALOG PRODUKTÓW</footer>',
    css: 'body{margin:0;background:#fff;color:#24354a;font-family:Arial,sans-serif}.rail{position:absolute;left:0;top:0;bottom:0;width:8mm;background:#24354a}header{margin:15mm 18mm;font-size:11px;letter-spacing:2px;color:#647893}.rule{position:absolute;left:18mm;right:15mm;top:62mm;border-top:1px solid #c9d2dd}footer{position:absolute;bottom:10mm;left:18mm;font-size:8px;letter-spacing:1px;color:#647893}',
    blocks: [
      {
        ...makeBlock('naglowek', 'heading', 18, 32),
        width: 175,
        height: 26,
        fontSize: 26,
        color: '#24354a',
      },
      {
        ...makeBlock('zdjecia', 'images', 18, 69),
        width: 82,
        height: 155,
      },
      {
        ...makeBlock('opis', 'text', 108, 69),
        x: 108,
        width: 85,
        height: 190,
        fontSize: 11,
        color: '#24354a',
      },
      {
        ...makeBlock('ikony', 'icons', 18, 236),
        width: 82,
        height: 38,
        fontSize: 10,
        color: '#647893',
      },
    ],
  };
  return [
    { ...createTemplate('Własny szablon'), id: 'custom' },
    migrateTemplate(gallery),
    migrateTemplate(editorial),
    createSignalTemplate(),
  ];
}
export function createSignalTemplate(): ProductTemplate {
  const gallery = {
    ...createPage('Prezentacja i galeria'),
    id: 'signal-gallery',
    html: signalGallery,
    css: signalCss,
    applied: true,
  };
  const details = {
    ...createPage('Opis i cechy'),
    id: 'signal-details',
    html: signalDetails,
    css: signalCss,
    applied: true,
  };
  function field(
    page: TemplatePage,
    name: string,
    type: FieldType,
    x: number,
    y: number,
    width: number,
    height: number,
    fontSize: number,
  ): Block {
    return {
      ...makeBlock(name, type),
      slotId: requireValue(page.slots[0], 'Template page slot').id,
      x,
      y,
      width,
      height,
      fontSize,
      color: '#18252b',
    };
  }
  gallery.blocks = [
    field(gallery, 'naglowek', 'heading', 17, 50, 176, 34, 27),
    field(gallery, 'zdjecia', 'images', 21, 110, 168, 120, 13),
  ];
  details.blocks = [
    field(details, 'naglowek', 'heading', 17, 50, 176, 27, 22),
    field(details, 'opis', 'text', 22, 109, 166, 119, 12),
    field(details, 'ikony', 'icons', 21, 254, 168, 18, 11),
  ];
  return {
    id: 'signal-editorial',
    name: 'SIGNAL — Mobile Editions',
    pages: [gallery, details],
  };
}
