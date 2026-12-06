import { useEditor } from '../model/EditorContext';
import { ArrowRight } from 'lucide-react';
export function CodePanel() {
  const {
    html,
    css,
    applied,
    setTab,
    tab,
    setShowCode,
    notify,
    setHtml,
    setCss,
    setApplied,
  } = useEditor();
  return (
    <section className="code-panel">
      <div className="code-heading">
        <div>
          <button
            className={tab === 'html' ? 'code-tab active' : 'code-tab'}
            onClick={() => setTab('html')}
          >
            HTML
          </button>
          <button
            className={tab === 'css' ? 'code-tab active' : 'code-tab'}
            onClick={() => setTab('css')}
          >
            CSS
          </button>
        </div>
        <span>Twój projekt, na żywo na stronie A4</span>
      </div>
      <textarea
        spellCheck={false}
        aria-label={`Kod ${tab.toUpperCase()}`}
        value={tab === 'html' ? html : css}
        onChange={(e) =>
          tab === 'html' ? setHtml(e.target.value) : setCss(e.target.value)
        }
      />
      <div className="code-footer">
        <span>
          <span className="status-dot" /> Podgląd aktualizuje się automatycznie
        </span>
        <button
          className="primary"
          disabled={!html.trim()}
          onClick={() => {
            setApplied(true);
            setShowCode(false);
            notify('Szablon gotowy. Dodaj pola z panelu po lewej.');
          }}
        >
          {applied ? 'Zastosuj zmiany' : 'Zastosuj szablon i dodaj pola'}
          <ArrowRight size={14} />
        </button>
      </div>
    </section>
  );
}
