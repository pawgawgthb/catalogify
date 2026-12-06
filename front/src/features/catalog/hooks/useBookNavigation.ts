import { useState } from 'react';
import { clamp } from '../../../domain/model';
export function useBookNavigation(catalogId: string, count: number) {
  const [selection, setSelection] = useState({ catalogId, pageNumber: 1 });
  const pageNumber =
    selection.catalogId === catalogId
      ? clamp(selection.pageNumber, 1, count)
      : 1;
  const spread = Math.floor((pageNumber - 1) / 2),
    first = spread * 2;
  const selectPage = (page: number) =>
    setSelection({ catalogId, pageNumber: clamp(page, 1, count) });
  function navigate(direction: number) {
    selectPage(clamp(spread + direction, 0, Math.ceil(count / 2) - 1) * 2 + 1);
  }
  return { pageNumber, first, spread, selectPage, navigate };
}
