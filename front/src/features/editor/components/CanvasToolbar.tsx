import { useEditor } from '../model/EditorContext';
import { Minus, Plus } from 'lucide-react';
import { clamp } from '../../../domain/model';

export function CanvasToolbar() {
  const { applied, zoom, grid, setZoom, setGrid } = useEditor();
  return (
    <div className="canvas-status">
      <span>
        <span className="status-dot" />{' '}
        {applied ? 'Tryb projektowania' : 'Zacznij od własnego HTML i CSS'}
      </span>
      <div>
        <label>
          <input
            type="checkbox"
            checked={grid}
            onChange={(e) => setGrid(e.target.checked)}
          />{' '}
          Siatka 2 mm
        </label>
        <span className="divider" />
        <button
          className="icon-button"
          aria-label="Pomniejsz"
          onClick={() => setZoom((z) => clamp(z - 10, 30, 120))}
        >
          <Minus size={14} />
        </button>
        <select
          aria-label="Powiększenie"
          value={zoom}
          onChange={(e) => setZoom(+e.target.value)}
        >
          {Array.from(
            new Set([30, 40, 50, 60, 65, 70, 80, 90, 100, 110, 120, zoom]),
          )
            .sort((a, b) => a - b)
            .map((z) => (
              <option key={z} value={z}>
                {z}%
              </option>
            ))}
        </select>
        <button
          className="icon-button"
          aria-label="Powiększ"
          onClick={() => setZoom((z) => clamp(z + 10, 30, 120))}
        >
          <Plus size={14} />
        </button>
      </div>
    </div>
  );
}
