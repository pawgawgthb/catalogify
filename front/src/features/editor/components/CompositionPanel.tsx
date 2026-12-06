import { useEditor } from '../model/EditorContext';
import { clamp } from '../../../domain/model';
export function CompositionPanel() {
  const {
    template,
    sheet,
    slot,
    problem,
    setSelected,
    renameSheet,
    selectSheet,
    addSheet,
    removeSheet,
    splitSheet,
    setSlotLayout,
    updateSlot,
    removeSlot,
    setSlotId,
    offsets,
  } = useEditor();
  return (
    <section className="composition-panel">
      <div className="composition-actions">
        <label>
          Strona szablonu
          <select
            aria-label="Strona szablonu"
            value={sheet.id}
            onChange={(e) =>
              selectSheet(
                template.pages.findIndex((p) => p.id === e.target.value),
              )
            }
          >
            {template.pages.map((p, i) => (
              <option key={p.id} value={p.id}>
                {i + 1}. {p.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Nazwa strony
          <input
            aria-label="Nazwa strony szablonu"
            value={sheet.name}
            onChange={(e) => renameSheet(e.target.value)}
          />
        </label>
        <button onClick={() => addSheet()}>Dodaj stronę szablonu</button>
        <button onClick={() => addSheet(true)}>Duplikuj stronę</button>
        <button
          disabled={template.pages.length === 1}
          onClick={() => removeSheet()}
        >
          Usuń stronę szablonu
        </button>
      </div>
      <div className="composition-actions">
        <span>Produkty na stronie:</span>
        <button onClick={() => setSlotLayout(1)}>1 produkt</button>
        <button onClick={() => setSlotLayout(2)}>2 × 1/2</button>
        <button onClick={() => setSlotLayout(3)}>3 × 1/3</button>
        <button
          disabled={sheet.slots.length >= 30}
          onClick={() => setSlotLayout(sheet.slots.length + 1)}
        >
          Powiel slot
        </button>
        <button
          disabled={
            !sheet.blocks.some(
              (b) => b.type === 'heading' || b.type === 'images',
            ) ||
            !sheet.blocks.some((b) => b.type === 'text' || b.type === 'icons')
          }
          onClick={splitSheet}
        >
          Rozdziel na 2 strony
        </button>
      </div>
      <details>
        <summary>Wymiary i dane slotów ({sheet.slots.length})</summary>
        <div className="composition-actions">
          <label>
            Edytowany slot
            <select
              aria-label="Edytowany slot"
              value={slot.id}
              onChange={(e) => {
                setSlotId(e.target.value);
                setSelected(undefined);
              }}
            >
              {sheet.slots.map((s, i) => (
                <option key={s.id} value={s.id}>
                  Slot {i + 1}
                </option>
              ))}
            </select>
          </label>
          <label>
            Rekord w grupie
            <input
              aria-label="Rekord w grupie"
              type="number"
              min="1"
              max="1000"
              value={slot.recordOffset + 1}
              onChange={(e) =>
                updateSlot({
                  recordOffset: clamp(Number(e.target.value), 1, 1000) - 1,
                })
              }
            />
          </label>
          {(['x', 'y', 'width', 'height'] as const).map((key) => (
            <label key={key}>
              {
                {
                  x: 'X slotu',
                  y: 'Y slotu',
                  width: 'Szerokość slotu',
                  height: 'Wysokość slotu',
                }[key]
              }{' '}
              (mm)
              <input
                aria-label={key + ' slotu'}
                type="number"
                step="0.1"
                value={Math.round(slot[key] * 10) / 10}
                onChange={(e) =>
                  updateSlot({
                    [key]: Number(e.target.value),
                  })
                }
              />
            </label>
          ))}
          <button
            disabled={sheet.slots.length === 1}
            onClick={() => removeSlot()}
          >
            Usuń slot
          </button>
        </div>
      </details>
      <p>
        {problem ||
          `${template.pages.length} stron w cyklu · ${Math.max(...template.pages.flatMap(offsets)) + 1} rekordów CSV na cykl. Puste sloty na końcu katalogu pozostają puste.`}
      </p>
    </section>
  );
}
