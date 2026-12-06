import { useEditor } from '../model/EditorContext';
import { BookOpen, Download, Layers, Save } from 'lucide-react';

export function EditorHeader() {
  const {
    blocks,
    applied,
    rows,
    catalog,
    problem,
    canGenerate,
    catalogStale,
    setShowCatalog,
    generateCatalog,
    download,
    save,
    restore,
  } = useEditor();
  return (
    <header className="topbar">
      <a className="brand" href="./">
        <span className="brand-icon">
          <Layers size={19} />
        </span>
        catalogify<span className="studio">STUDIO</span>
      </a>
      <span className="divider" />
      <div className="project-name">
        Nowy szablon <span className="badge">Studio</span>
      </div>
      <div className="top-actions">
        {catalog && (
          <button onClick={() => setShowCatalog(true)}>
            <BookOpen size={15} /> Katalog ({catalog.pages.length})
            {catalogStale && (
              <span
                aria-hidden="true"
                title="Katalog wymaga ponownego wygenerowania"
              >
                {' '}
                •
              </span>
            )}
          </button>
        )}
        <button
          className="primary"
          disabled={!canGenerate}
          title={
            problem ||
            (!applied
              ? 'Najpierw zastosuj szablon HTML/CSS'
              : !blocks.length
                ? 'Dodaj co najmniej jedno pole CSV do szablonu'
                : `Generuj katalog z ${rows.length} rekordów`)
          }
          onClick={generateCatalog}
        >
          <BookOpen size={15} /> Generuj
        </button>
        <button className="quiet" onClick={restore}>
          Wczytaj zapis
        </button>
        <button onClick={save}>
          <Save size={15} /> Zapisz
        </button>
        <button className="primary" onClick={download}>
          <Download size={15} /> Eksport JSON
        </button>
      </div>
    </header>
  );
}
