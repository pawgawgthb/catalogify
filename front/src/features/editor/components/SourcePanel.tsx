import { useEditor } from '../model/EditorContext';
import {
  ArrowLeft,
  ArrowRight,
  Download,
  FileSpreadsheet,
  GripVertical,
  Layers,
  Plus,
  Upload,
} from 'lucide-react';
import { types, inferType, values } from '../../../domain/model';
import { ImageValue } from '../../../shared/components/BlockContent';
import { DEMO_SOURCE } from '../../source/demo-data';
import { fieldIcons } from './field-icons';
export function SourcePanel() {
  const {
    demo,
    blocks,
    mapping,
    applied,
    rows,
    rowIndex,
    source,
    row,
    fields,
    isDemo,
    showMetadata,
    preview,
    setRowIndex,
    setShowMetadata,
    csvInput,
    setBlockType,
    add,
    importCsv,
  } = useEditor();
  return (
    <aside className="left-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">ŹRÓDŁO DANYCH</span>
          <h2>Pola do rozmieszczenia</h2>
        </div>
        <FileSpreadsheet size={19} />
      </div>
      <div className="source-card">
        <div className="file-icon">
          <FileSpreadsheet size={19} />
        </div>
        <div>
          <strong title={source}>{source}</strong>
          <small>
            Rekordów: {rows.length} · Kolumn: {fields.length}
          </small>
        </div>
        <button
          className="icon-button"
          title="Importuj CSV"
          onClick={() => csvInput.current?.click()}
        >
          <Upload size={15} />
        </button>
      </div>
      {isDemo && (
        <div className="demo-provenance">
          <strong>Dane demonstracyjne z Vobis</strong>
          <p>
            {demo.manifest.uniqueProductCount} produktów źródłowych +{' '}
            {demo.manifest.duplicateCount} oznaczonych powtórzeń testowych.
          </p>
          <a href={demo.manifest.categoryUrl} target="_blank" rel="noreferrer">
            Zobacz źródło danych ↗
          </a>
          <a href={`/data/${DEMO_SOURCE}`} download>
            <Download size={12} /> Pobierz CSV · 1000 rekordów
          </a>
        </div>
      )}
      <input
        ref={csvInput}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          importCsv(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <button
        className="import-button"
        onClick={() => csvInput.current?.click()}
      >
        <Plus size={14} /> Wgraj własny CSV
      </button>
      <div className="section-label">
        POCZĄTEK GRUPY DANYCH{' '}
        <span>
          {rowIndex + 1} / {rows.length}
        </span>
      </div>
      <div className="record-nav">
        <button
          className="icon-button"
          aria-label="Poprzedni rekord"
          disabled={rowIndex === 0}
          onClick={() => setRowIndex((i) => i - 1)}
        >
          <ArrowLeft size={14} />
        </button>
        <select
          aria-label="Przykładowy rekord"
          value={rowIndex}
          onChange={(e) => setRowIndex(Number(e.target.value))}
        >
          {rows.map((r, i) => (
            <option key={i} value={i}>
              Rekord {i + 1} · {r.naglowek ?? Object.values(r)[0]}
            </option>
          ))}
        </select>
        <button
          className="icon-button"
          aria-label="Następny rekord"
          disabled={rowIndex >= rows.length - 1}
          onClick={() => setRowIndex((i) => i + 1)}
        >
          <ArrowRight size={14} />
        </button>
      </div>
      {isDemo && (
        <div className="record-provenance">
          <span>
            {row.typ_rekordu} · {row.rekord_id}
          </span>
          <a href={row.zrodlo_url} target="_blank" rel="noreferrer">
            Karta produktu ↗
          </a>
        </div>
      )}
      <p className="hint">
        Przeciągnij pole na stronę lub kliknij +. Wybierz sposób prezentacji
        każdej kolumny.
      </p>
      <div className="field-list">
        {fields
          .filter((_field, i) => !isDemo || showMetadata || i < 4)
          .map((field) => {
            const type = mapping[field] ?? inferType(field),
              Icon = fieldIcons[type];
            return (
              <article
                className={`field-card ${!applied ? 'locked' : ''}`}
                key={field}
                draggable={applied && !preview}
                onDragStart={(e) =>
                  e.dataTransfer.setData('text/catalogify-field', field)
                }
              >
                <div className="field-top">
                  <span className={`field-type ${type}`}>
                    <Icon size={16} />
                  </span>
                  <strong>{field}</strong>
                  <GripVertical size={14} className="grip" />
                  <button
                    className="add-field icon-button"
                    aria-label={`Dodaj pole ${field}`}
                    disabled={!applied || preview}
                    onClick={() => add(field)}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                <div className="field-sample">
                  {type === 'images' ? (
                    <div className="sample-photos">
                      {values(row[field] ?? '').map((url, i) => (
                        <ImageValue key={i} url={url} />
                      ))}
                    </div>
                  ) : type === 'icons' ? (
                    <div className="icon-sample">
                      {values(row[field] ?? '').map((v, i) => (
                        <span key={i}>{v}</span>
                      ))}
                    </div>
                  ) : (
                    row[field] || 'Brak wartości'
                  )}
                </div>
                {type === 'images' && (
                  <details className="gallery-links">
                    <summary>
                      Linki zdjęć ({values(row[field] ?? '').length})
                    </summary>
                    {values(row[field] ?? '').map((url, i) => (
                      <a
                        key={`${i}-${url}`}
                        href={/^https?:\/\//i.test(url) ? url : undefined}
                        target="_blank"
                        rel="noreferrer"
                        draggable={false}
                      >
                        Zdjęcie {i + 1} ↗<span>{url}</span>
                      </a>
                    ))}
                  </details>
                )}
                <div className="field-footer">
                  <select
                    aria-label={`Typ pola ${field}`}
                    value={type}
                    onChange={(e) => setBlockType(e.target.value)}
                  >
                    {Object.entries(types).map(([v, label]) => (
                      <option value={v} key={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <span
                    className={
                      blocks.some((b) => b.field === field) ? 'mapped' : ''
                    }
                  >
                    {blocks.some((b) => b.field === field)
                      ? '● Na stronie'
                      : 'Nieprzypisane'}
                  </span>
                </div>
              </article>
            );
          })}
      </div>
      {isDemo && fields.length > 4 && (
        <button
          className="import-button"
          onClick={() => setShowMetadata((show) => !show)}
        >
          {showMetadata
            ? 'Ukryj kolumny metadanych'
            : `Pokaż kolumny metadanych (${fields.length - 4})`}
        </button>
      )}
      <div className="mapping-summary">
        <Layers size={15} />
        <span>
          <strong>{blocks.length} bloków</strong> na szablonie
        </span>
        <span>
          {fields.filter((f) => blocks.some((b) => b.field === f)).length}/
          {fields.length}
        </span>
      </div>
    </aside>
  );
}
