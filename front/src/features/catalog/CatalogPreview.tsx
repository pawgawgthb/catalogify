import { useMemo, useRef } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Maximize,
  Minimize,
  RefreshCw,
  X,
} from 'lucide-react';
import { PAGE } from '../../domain/model';
import type { GeneratedCatalog, PageAssignment } from '../../domain/catalog';
import { offsets } from '../../domain/template-operations';
import { templateDocument } from '../../infrastructure/template-renderer';
import { requireValue } from '../../shared/invariant';
import { PX_PER_MM } from '../../shared/presentation';
import { useFullscreen } from '../../shared/hooks/useFullscreen';
import { useDialogFocus } from '../../shared/hooks/useDialogFocus';
import { useBookNavigation } from './hooks/useBookNavigation';
import { useSpreadScale } from './hooks/useSpreadScale';
import { BookPage } from './components/BookPage';
interface CatalogPreviewProps {
  catalog: GeneratedCatalog;
  stale: boolean;
  canGenerate: boolean;
  onClose: () => void;
  onGenerate: () => void;
  onAssignTemplate: (number: number, assignment: PageAssignment | null) => void;
}
export function CatalogPreview({
  catalog,
  stale,
  canGenerate,
  onClose,
  onGenerate,
  onAssignTemplate,
}: CatalogPreviewProps) {
  const viewport = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLElement>(null),
    closeButton = useRef<HTMLButtonElement>(null);
  const count = catalog.pages.length;
  const { pageNumber, first, spread, selectPage, navigate } = useBookNavigation(
    catalog.id,
    count,
  );
  const width = PAGE.width * PX_PER_MM,
    height = PAGE.height * PX_PER_MM;
  const documents = useMemo(
    () =>
      new Map(
        catalog.templates.flatMap((t) =>
          t.pages.map((p) => [
            `${t.id}:${p.id}`,
            templateDocument(p.html, p.css),
          ]),
        ),
      ),
    [catalog.templates],
  );
  const defaultTemplate = requireValue(
    catalog.templates.find((t) => t.id === catalog.defaultTemplateId),
    'Default catalog template',
  );
  const selectedPage = requireValue(
    catalog.pages[pageNumber - 1] ?? catalog.pages[0],
    'Selected catalog page',
  );
  const layoutChoices = useMemo(
    () =>
      catalog.templates.flatMap((t) =>
        t.pages.map((p, i) => ({
          value: i === 0 ? t.id : `${t.id}:${p.id}`,
          templateId: t.id,
          pageId: p.id,
          label:
            t.pages.length > 1 ? `${t.name} · ${i + 1}. ${p.name}` : t.name,
          capacity: offsets(p).length,
        })),
      ),
    [catalog.templates],
  );
  const scale = useSpreadScale(viewport, width, height),
    fullscreen = useFullscreen(dialog),
    trapFocus = useDialogFocus(dialog, closeButton, catalog.id);
  function closePreview() {
    fullscreen.exit();
    onClose();
  }
  return (
    <section
      ref={dialog}
      className="catalog-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalog-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          if (fullscreen.active) void fullscreen.toggle();
          else closePreview();
          return;
        }
        trapFocus(event);
        if (
          event.target instanceof HTMLSelectElement ||
          event.target instanceof HTMLInputElement
        )
          return;
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
          event.preventDefault();
          navigate(event.key === 'ArrowLeft' ? -1 : 1);
        }
      }}
    >
      <header className="catalog-header">
        <div className="catalog-heading">
          <span className="catalog-icon">
            <BookOpen size={22} />
          </span>
          <div>
            <span className="eyebrow">WYGENEROWANY KATALOG</span>
            <h1 id="catalog-title">Podgląd katalogu</h1>
            <p>
              {catalog.source.name} · Liczba stron: {count} · Domyślny szablon:{' '}
              {defaultTemplate.name}
            </p>
          </div>
        </div>
        <div className="catalog-header-actions">
          {fullscreen.available && (
            <button
              aria-pressed={fullscreen.active}
              onClick={() => void fullscreen.toggle()}
            >
              {fullscreen.active ? (
                <Minimize size={15} />
              ) : (
                <Maximize size={15} />
              )}
              <span>
                {fullscreen.active ? 'Wyłącz pełny ekran' : 'Pełny ekran'}
              </span>
            </button>
          )}
          <button ref={closeButton} onClick={closePreview}>
            <X size={15} /> Wróć do szablonu
          </button>
        </div>
      </header>
      {fullscreen.error && (
        <div className="catalog-fullscreen-error" role="alert">
          {fullscreen.error}
        </div>
      )}
      {stale && (
        <div className="catalog-summary catalog-stale">
          <span>
            Szablon lub dane zmieniły się. Ten podgląd pokazuje poprzednio
            wygenerowany katalog.
          </span>
          <button
            onClick={onGenerate}
            disabled={!canGenerate}
            title={
              !canGenerate
                ? 'Wróć do szablonu i dodaj co najmniej jedno pole CSV'
                : undefined
            }
          >
            <RefreshCw size={14} /> Generuj ponownie
          </button>
        </div>
      )}
      <div className="book-viewport" ref={viewport}>
        <button
          className="book-arrow"
          aria-label="Poprzednia rozkładówka"
          disabled={spread === 0}
          onClick={() => navigate(-1)}
        >
          <ArrowLeft size={22} />
        </button>
        <div
          className="book-spread"
          style={{ width: width * scale * 2, height: height * scale }}
        >
          {[first, first + 1].map((index, side) => {
            const page = catalog.pages[index];
            return (
              <div
                key={index}
                className={`book-leaf ${side === 0 ? 'left-leaf' : 'right-leaf'} ${page?.number === pageNumber ? 'current-leaf' : ''}`}
                onClick={() => page && selectPage(page.number)}
                style={{ width: width * scale, height: height * scale }}
              >
                {page ? (
                  <BookPage
                    page={page}
                    template={requireValue(
                      catalog.templates.find((t) => t.id === page.templateId),
                      'Page template',
                    )}
                    rows={catalog.source.rows}
                    document={documents.get(
                      `${page.templateId}:${page.templatePageId}`,
                    )}
                    width={width}
                    height={height}
                    scale={scale}
                    onSelect={() => selectPage(page.number)}
                  />
                ) : (
                  <div className="book-blank" data-testid="catalog-blank">
                    <span>Koniec katalogu</span>
                  </div>
                )}
              </div>
            );
          })}
          <div className="book-spine" aria-hidden="true" />
        </div>
        <button
          className="book-arrow"
          aria-label="Następna rozkładówka"
          disabled={first + 2 >= count}
          onClick={() => navigate(1)}
        >
          <ArrowRight size={22} />
        </button>
      </div>
      <footer className="catalog-pagination">
        <div className="catalog-range" role="status">
          {first + 1 === count
            ? `Strona ${count} z ${count}`
            : `Strony ${first + 1}–${Math.min(first + 2, count)} z ${count}`}
        </div>
        <div className="catalog-page-picker">
          <label htmlFor="catalog-page-select">Przejdź do strony</label>
          <select
            id="catalog-page-select"
            value={pageNumber}
            onChange={(event) => selectPage(Number(event.target.value))}
          >
            {catalog.pages.map((page) => (
              <option key={page.number} value={page.number}>
                Strona {page.number}
              </option>
            ))}
          </select>
          <span>/ {count}</span>
        </div>
        <div className="catalog-template-picker">
          <label htmlFor="catalog-template-select">
            Szablon strony {pageNumber}
          </label>
          <select
            id="catalog-template-select"
            value={
              selectedPage.templateOverride
                ? (layoutChoices.find(
                    (choice) =>
                      choice.templateId === selectedPage.templateId &&
                      choice.pageId === selectedPage.templatePageId,
                  )?.value ?? '')
                : ''
            }
            onChange={(event) => {
              const choice = layoutChoices.find(
                (choice) => choice.value === event.target.value,
              );
              onAssignTemplate(
                pageNumber,
                choice
                  ? { templateId: choice.templateId, pageId: choice.pageId }
                  : null,
              );
            }}
          >
            <option value="">Domyślny: {defaultTemplate.name}</option>
            {layoutChoices.map((choice) => (
              <option
                key={choice.value}
                value={choice.value}
                disabled={choice.capacity < selectedPage.recordIndices.length}
              >
                {choice.label}
                {choice.capacity < selectedPage.recordIndices.length
                  ? ' (za mało slotów)'
                  : ''}
              </option>
            ))}
          </select>
        </div>
        <span className="catalog-keyboard-hint">
          ← → rozkładówki · Esc zamknij
        </span>
      </footer>
    </section>
  );
}
