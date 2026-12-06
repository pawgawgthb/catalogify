import { useEditor } from '../model/EditorContext';
import { Plus } from 'lucide-react';

export function TemplateLibrary() {
  const { template, patchTemplate, addTemplate } = useEditor();
  return (
    <div className="template-library">
      <label>
        Nazwa szablonu
        <input
          aria-label="Nazwa szablonu produktu"
          value={template.name}
          onChange={(e) => patchTemplate({ name: e.target.value })}
        />
      </label>
      <button onClick={() => addTemplate()}>
        <Plus size={13} /> Nowy szablon
      </button>
      <button onClick={() => addTemplate(true)}>Duplikuj szablon</button>
      <span>Przy generowaniu: domyślny dla wszystkich stron</span>
    </div>
  );
}
