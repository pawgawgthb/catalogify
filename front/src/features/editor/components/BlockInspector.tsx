import { useEditor } from '../model/EditorContext';
import { MousePointer2, Settings2, Trash2 } from 'lucide-react';
import { types, clamp } from '../../../domain/model';
export function BlockInspector() {
  const {
    template,
    sheet,
    slot,
    rowIndex,
    fields,
    active,
    preview,
    setBlockType,
    setAlignment,
    update,
    removeBlock,
    moveBlockToSlot,
    moveBlockToPage,
  } = useEditor();
  return (
    <aside className="right-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">INSPEKTOR</span>
          <h2>
            {active && !preview ? 'Właściwości bloku' : 'Ustawienia strony'}
          </h2>
        </div>
        <Settings2 size={18} />
      </div>
      {active && !preview ? (
        <>
          <div className="binding-box">
            <span>POWIĄZANIE Z CSV</span>
            <strong>
              <span className="status-dot" />
              {active.field}
            </strong>
            <small>Wartość z rekordu {rowIndex + slot.recordOffset + 1}</small>
          </div>
          <div className="inspector-section">
            <h3>Mapowanie</h3>
            <label>
              Strona bloku
              <select
                aria-label="Strona bloku"
                value={sheet.id}
                onChange={(e) => moveBlockToPage(e.target.value)}
              >
                {template.pages.map((p, i) => (
                  <option key={p.id} value={p.id}>
                    {i + 1}. {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Slot bloku
              <select
                aria-label="Slot bloku"
                value={active.slotId}
                onChange={(e) => moveBlockToSlot(e.target.value)}
              >
                {sheet.slots.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    Slot {i + 1} · rekord {s.recordOffset + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Kolumna źródłowa
              <select
                value={active.field}
                onChange={(e) =>
                  update(active.id, {
                    field: e.target.value,
                  })
                }
              >
                {fields.map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </label>
            <label>
              Typ bloku
              <select
                value={active.type}
                onChange={(e) => setBlockType(e.target.value)}
              >
                {Object.entries(types).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="inspector-section">
            <h3>
              Pozycja i rozmiar <span>mm</span>
            </h3>
            <div className="number-grid">
              {(['x', 'y', 'width', 'height'] as const).map((key) => (
                <label key={key}>
                  {
                    {
                      x: 'X',
                      y: 'Y',
                      width: 'Szerokość',
                      height: 'Wysokość',
                    }[key]
                  }
                  <input
                    aria-label={key}
                    type="number"
                    step="1"
                    min={key === 'width' || key === 'height' ? 8 : 0}
                    max={key === 'x' || key === 'width' ? 210 : 297}
                    value={Math.round(active[key] * 10) / 10}
                    onChange={(e) =>
                      update(active.id, {
                        [key]: Number(e.target.value),
                      })
                    }
                  />
                </label>
              ))}
            </div>
          </div>
          <div className="inspector-section">
            <h3>Wygląd</h3>
            <label>
              Rozmiar tekstu (px)
              <input
                type="number"
                min="8"
                max="100"
                value={active.fontSize}
                onChange={(e) =>
                  update(active.id, {
                    fontSize: clamp(+e.target.value, 8, 100),
                  })
                }
              />
            </label>
            <label>
              Kolor tekstu
              <input
                type="color"
                value={active.color}
                onChange={(e) =>
                  update(active.id, {
                    color: e.target.value,
                  })
                }
              />
            </label>
            <label>
              Wyrównanie
              <select
                value={active.align}
                onChange={(e) => setAlignment(e.target.value)}
              >
                <option value="left">Do lewej</option>
                <option value="center">Do środka</option>
                <option value="right">Do prawej</option>
              </select>
            </label>
          </div>
          <button
            className="delete-button"
            onClick={() => removeBlock(active.id)}
          >
            <Trash2 size={14} /> Usuń blok
          </button>
        </>
      ) : (
        <>
          <div className="page-settings">
            <div className="mini-page">A4</div>
            <strong>Strona pionowa</strong>
            <span>210 × 297 mm</span>
            <small>HTML / CSS + warstwa danych</small>
          </div>
          <div className="inspector-section">
            <h3>Jak to działa?</h3>
            <ol className="instructions">
              <li>
                <span>1</span>
                <div>
                  <strong>Dodaj swój szablon</strong>
                  <p>Wklej HTML i CSS. Sprawdź efekt na stronie A4.</p>
                </div>
              </li>
              <li>
                <span>2</span>
                <div>
                  <strong>Rozmieść pola</strong>
                  <p>
                    Przeciągnij kolumny CSV na projekt i dopasuj ich rozmiar.
                  </p>
                </div>
              </li>
              <li>
                <span>3</span>
                <div>
                  <strong>Sprawdź dane</strong>
                  <p>
                    Zmieniaj rekordy, aby przetestować treści w tym samym
                    układzie.
                  </p>
                </div>
              </li>
            </ol>
          </div>
          <div className="tip">
            <MousePointer2 size={18} />
            <strong>Twój układ, żywe dane</strong>
            <p>
              Kliknij blok na stronie, aby edytować jego mapowanie, pozycję i
              wygląd.
            </p>
          </div>
        </>
      )}
      <div className="right-bottom">
        <span className="badge">EDYTOR</span>
        <p>Twój szablon, cały katalog.</p>
      </div>
    </aside>
  );
}
