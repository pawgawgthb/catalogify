import { blockStyle } from '../../../shared/presentation';
import { useEditor } from '../model/EditorContext';
import { GripVertical } from 'lucide-react';
import { PAGE } from '../../../domain/model';
import { BlockContent } from '../../../shared/components/BlockContent';
export function EditorCanvas() {
  const {
    sheet,
    slot,
    blocks,
    applied,
    rows,
    rowIndex,
    fields,
    selected,
    preview,
    grid,
    pxPerMm,
    scale,
    factor,
    document,
    setSelected,
    stage,
    update,
    removeBlock,
    add,
    move,
    moveSlot,
  } = useEditor();
  return (
    <div className="canvas-area">
      <div className="page-meta">
        <span>STRONA 01</span>
        <span>
          {preview
            ? 'PODGLĄD DANYCH'
            : applied
              ? 'PRZECIĄGNIJ POLA NA SZABLON'
              : 'PODGLĄD HTML / CSS'}
        </span>
      </div>
      <div
        className="page-shell"
        style={{
          width: PAGE.width * factor,
          height: PAGE.height * factor,
        }}
      >
        <div
          className={`paper ${grid && applied && !preview ? 'with-grid' : ''}`}
          ref={stage}
          style={{
            width: PAGE.width * pxPerMm,
            height: PAGE.height * pxPerMm,
            transform: `scale(${scale})`,
          }}
          onPointerDown={() => setSelected(undefined)}
          onDragOver={(e) => {
            if (applied && !preview) e.preventDefault();
          }}
          onDrop={(e) => {
            e.preventDefault();
            const f = e.dataTransfer.getData('text/catalogify-field');
            if (!applied || preview || !fields.includes(f)) return;
            const element = stage.current;
            if (!element) return;
            const rect = element.getBoundingClientRect();
            add(
              f,
              (e.clientX - rect.left) / factor,
              (e.clientY - rect.top) / factor,
            );
          }}
        >
          <iframe
            title="Podgląd szablonu HTML i CSS"
            sandbox=""
            referrerPolicy="no-referrer"
            srcDoc={document}
          />
          {!preview &&
            sheet.slots.map((s, i) => (
              <div
                key={s.id}
                className={`slot-frame ${s.id === slot.id ? 'selected-slot' : ''}`}
                style={{
                  left: s.x * pxPerMm,
                  top: s.y * pxPerMm,
                  width: s.width * pxPerMm,
                  height: s.height * pxPerMm,
                }}
              >
                <button
                  className="slot-label"
                  onPointerDown={(e) => moveSlot(e, s)}
                >
                  Slot {i + 1} · rekord {s.recordOffset + 1}
                </button>
              </div>
            ))}
          {blocks.map((b) => (
            <div
              key={b.id}
              data-testid="canvas-block"
              tabIndex={preview ? -1 : 0}
              role="group"
              aria-label={`Blok ${b.field}`}
              className={`canvas-block ${selected === b.id && !preview ? 'selected' : ''} ${preview ? 'preview-block' : ''}`}
              style={blockStyle(b)}
              onPointerDown={(e) => move(e, b)}
              onFocus={() => {
                setSelected(b.id);
              }}
              onKeyDown={(e) => {
                if (preview) return;
                const delta = e.shiftKey ? 10 : 1;
                const offsets: Record<string, [number, number]> = {
                  ArrowLeft: [-delta, 0],
                  ArrowRight: [delta, 0],
                  ArrowUp: [0, -delta],
                  ArrowDown: [0, delta],
                };
                const offset = offsets[e.key];
                if (offset) {
                  e.preventDefault();
                  const [x, y] = offset;
                  update(b.id, {
                    x: b.x + x,
                    y: b.y + y,
                  });
                }
                if (e.key === 'Delete' || e.key === 'Backspace') {
                  e.preventDefault();
                  removeBlock(b.id);
                  setSelected(undefined);
                }
              }}
            >
              {!preview && (
                <span className="block-label">
                  <GripVertical size={11} />
                  {b.field}
                  {sheet.slots.length > 1
                    ? ` · CSV ${rowIndex + (sheet.slots.find((s) => s.id === b.slotId)?.recordOffset ?? 0) + 1}`
                    : ''}
                </span>
              )}
              <div className={`block-content content-${b.type}`}>
                <BlockContent
                  block={b}
                  row={
                    rows[
                      rowIndex +
                        (sheet.slots.find((s) => s.id === b.slotId)
                          ?.recordOffset ?? 0)
                    ] ?? {}
                  }
                />
              </div>
              {!preview && selected === b.id && (
                <button
                  className="resize-handle"
                  aria-label={`Zmień rozmiar ${b.field}`}
                  onPointerDown={(e) => move(e, b, true)}
                />
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="below-page">
        <span>210 mm</span>
        <span>Pozycje bloków zapisujemy w milimetrach</span>
      </div>
    </div>
  );
}
