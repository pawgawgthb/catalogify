import Papa from 'papaparse';
import type { Row } from '../domain/model';
import { rowsSchema } from './validation';
const MAX_CSV_BYTES = 20 * 1024 * 1024;
const RESERVED_COLUMNS = new Set(['__proto__', 'prototype', 'constructor']);
export function readCsv(file: File): Promise<Row[]> {
  if (file.size > MAX_CSV_BYTES)
    return Promise.reject(new Error('Plik CSV przekracza limit 20 MB.'));
  return new Promise((resolve, reject) => {
    Papa.parse<Row>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      transformHeader: (header) => header.trim().replace(/^\uFEFF/, ''),
      complete(result) {
        const columns = result.meta.fields;
        const validated = rowsSchema.safeParse(result.data);
        if (
          result.errors.length ||
          !columns?.length ||
          columns.some((column) => !column || RESERVED_COLUMNS.has(column)) ||
          result.meta.renamedHeaders ||
          !validated.success
        ) {
          reject(
            new Error(
              'Niepoprawny CSV. Sprawdź nagłówki, ich unikalność i liczbę kolumn.',
            ),
          );
          return;
        }
        resolve(validated.data);
      },
      error() {
        reject(new Error('Nie udało się odczytać pliku CSV.'));
      },
    });
  });
}
