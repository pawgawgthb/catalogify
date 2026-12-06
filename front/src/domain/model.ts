export const PAGE = { width: 210, height: 297 };
export type FieldType = 'heading' | 'text' | 'images' | 'icons';
export const types: Record<FieldType, string> = {
  heading: 'Nagłówek',
  text: 'Opis / tekst',
  images: 'Zdjęcia',
  icons: 'Ikony',
};
export type Row = Record<string, string>;
export interface Block {
  slotId?: string;
  id: string;
  field: string;
  type: FieldType;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right';
}
export function inferType(field: string): FieldType {
  if (/zdj|foto|photo|image|obraz/i.test(field)) return 'images';
  if (/ikon|icon|cech|feature/i.test(field)) return 'icons';
  if (/nag|title|name|nazwa/i.test(field)) return 'heading';
  return 'text';
}
export function clamp(n: number, min: number, max: number) {
  return Math.min(Math.max(n, min), max);
}
export function constrain(block: Block): Block {
  const width = clamp(block.width, 8, PAGE.width),
    height = clamp(block.height, 8, PAGE.height);
  return {
    ...block,
    width,
    height,
    x: clamp(block.x, 0, PAGE.width - width),
    y: clamp(block.y, 0, PAGE.height - height),
  };
}
export function makeBlock(
  field: string,
  type: FieldType,
  x = 20,
  y = 120,
): Block {
  return constrain({
    id: crypto.randomUUID(),
    field,
    type,
    x,
    y,
    width: type === 'images' ? 100 : 150,
    height: type === 'images' ? 90 : type === 'heading' ? 18 : 30,
    fontSize: type === 'heading' ? 26 : 13,
    color: '#233b30',
    align: 'left',
  });
}
export function values(value: string) {
  return value
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);
}
export function safeImage(url: string) {
  return /^(https?:\/\/|data:image\/(png|jpeg|webp|gif);base64,|\/(?!\/))/i.test(
    url,
  )
    ? url
    : '';
}
export function isFieldType(value: string): value is FieldType {
  return (
    value === 'heading' ||
    value === 'text' ||
    value === 'images' ||
    value === 'icons'
  );
}
export function isAlignment(value: string): value is Block['align'] {
  return value === 'left' || value === 'center' || value === 'right';
}
