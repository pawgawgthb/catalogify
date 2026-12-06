import { useEditor } from '../model/EditorContext';
import { Check } from 'lucide-react';

export function EditorWorkflow() {
  const { applied } = useEditor();
  return (
    <div className="workflow">
      <div className={applied ? 'step done' : 'step current'}>
        <span>{applied ? <Check size={13} /> : '1'}</span> Własny HTML i CSS
      </div>
      <div className="step-line" />
      <div className={applied ? 'step current' : 'step'}>
        <span>2</span> Mapowanie i układ
      </div>
      <span className="workflow-note">
        Studio projektanta <span> / </span> Szablon strony A4
      </span>
    </div>
  );
}
