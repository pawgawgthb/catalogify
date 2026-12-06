import { useMemo } from 'react';
import type { Row } from '../../../domain/model';
import { bindPageRecords, type CatalogPage } from '../../../domain/catalog';
import type { ProductTemplate } from '../../../domain/template';
import { requireValue } from '../../../shared/invariant';
import { blockStyle } from '../../../shared/presentation';
import { BlockContent } from '../../../shared/components/BlockContent';
interface BookPageProps {
  page: CatalogPage;
  template: ProductTemplate;
  rows: Row[];
  document: string | undefined;
  width: number;
  height: number;
  scale: number;
  onSelect: () => void;
}
export function BookPage({
  page,
  template,
  rows,
  document,
  width,
  height,
  scale,
  onSelect,
}: BookPageProps) {
  const sheet = requireValue(
    template.pages.find((p) => p.id === page.templatePageId),
    'Catalog page template',
  );
  const bindings = useMemo(
    () => bindPageRecords(page, sheet, rows),
    [page, sheet, rows],
  );
  return (
    <>
      <div
        className="paper catalog-paper"
        data-testid="catalog-page"
        aria-label={`Strona ${page.number}`}
        style={{ width, height, transform: `scale(${scale})` }}
      >
        <iframe
          title={`Szablon strony ${page.number}`}
          sandbox=""
          referrerPolicy="no-referrer"
          srcDoc={document}
        />
        {sheet.blocks.map((block) => {
          const row = block.slotId ? bindings.get(block.slotId) : undefined;
          if (!row) return null;
          return (
            <div
              key={block.id}
              className="canvas-block preview-block"
              style={blockStyle(block)}
            >
              <div className={`block-content content-${block.type}`}>
                <BlockContent block={block} row={row} />
              </div>
            </div>
          );
        })}
      </div>
      <button
        className="book-page-number"
        aria-label={`Wybierz stronę ${page.number}`}
        onClick={onSelect}
      >
        {page.number} · {template.name}
        {template.pages.length > 1 ? ` / ${sheet.name}` : ''} · CSV{' '}
        {page.recordIndices.map((i) => i + 1).join(', ')}
        {page.templateOverride ? ' · indywidualny' : ''}
      </button>
    </>
  );
}
