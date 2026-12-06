import { useEditor } from '../model/EditorContext';
import { Code2, Eye, LayoutTemplate } from 'lucide-react';
export function TemplateToolbar() {
  const {
    templates,
    activeTemplateId,
    preview,
    showCode,
    setPreview,
    setShowCode,
    selectTemplate,
  } = useEditor();
  return (
    <div className="canvas-toolbar">
      <div className="toolbar-title">
        <LayoutTemplate size={17} />
        <label className="template-selector">
          Szablon produktu
          <select
            aria-label="Szablon produktu"
            value={activeTemplateId}
            onChange={(e) => selectTemplate(e.target.value)}
          >
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name || 'Bez nazwy'}
              </option>
            ))}
          </select>
        </label>
        <span>A4 · 210 × 297 mm</span>
      </div>
      <div className="toolbar-actions">
        <button
          className={showCode ? 'active' : ''}
          onClick={() => setShowCode((s) => !s)}
        >
          <Code2 size={15} /> HTML / CSS
        </button>
        <button
          className={preview ? 'active' : ''}
          onClick={() => setPreview((p) => !p)}
        >
          <Eye size={15} />
          {preview ? 'Wróć do edycji' : 'Podgląd'}
        </button>
      </div>
    </div>
  );
}
