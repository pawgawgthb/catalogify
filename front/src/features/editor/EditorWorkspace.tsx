import { lazy, Suspense } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import type { DemoDataset } from '../source/demo-data';
import { EditorContext } from './model/EditorContext';
import { useEditorController } from './model/useEditorController';
import { EditorHeader } from './components/EditorHeader';
import { EditorWorkflow } from './components/EditorWorkflow';
import { SourcePanel } from './components/SourcePanel';
import { TemplateToolbar } from './components/TemplateToolbar';
import { TemplateLibrary } from './components/TemplateLibrary';
import { CompositionPanel } from './components/CompositionPanel';
import { CodePanel } from './components/CodePanel';
import { EditorCanvas } from './components/EditorCanvas';
import { CanvasToolbar } from './components/CanvasToolbar';
import { BlockInspector } from './components/BlockInspector';
const CatalogPreview = lazy(() =>
  import('../catalog/CatalogPreview').then((module) => ({
    default: module.CatalogPreview,
  })),
);
export function EditorWorkspace({ demo }: { demo: DemoDataset }) {
  const editor = useEditorController(demo);
  return (
    <EditorContext value={editor}>
      <div className="app" inert={editor.showCatalog}>
        <EditorHeader />
        <EditorWorkflow />
        <main className="workspace">
          <SourcePanel />
          <section className="center-panel">
            <TemplateToolbar />
            <TemplateLibrary />
            <CompositionPanel />
            {editor.showCode && <CodePanel />}
            <EditorCanvas />
            <CanvasToolbar />
          </section>
          <BlockInspector />
        </main>
        {editor.showCatalog &&
          editor.catalog &&
          createPortal(
            <Suspense
              fallback={
                <div className="catalog-dialog" role="status">
                  Wczytywanie katalogu…
                </div>
              }
            >
              <CatalogPreview
                catalog={editor.catalog}
                stale={editor.catalogStale}
                canGenerate={editor.canGenerate}
                onAssignTemplate={editor.assignPageTemplate}
                onClose={() => editor.setShowCatalog(false)}
                onGenerate={editor.generateCatalog}
              />
            </Suspense>,
            document.body,
          )}
        {editor.notice && (
          <div role={editor.noticeError ? 'alert' : 'status'} className="toast">
            <Check size={17} />
            {editor.notice}
            <button
              className="icon-button"
              aria-label="Zamknij komunikat"
              onClick={() => editor.setNotice('')}
            >
              <X size={14} />
            </button>
          </div>
        )}
      </div>
    </EditorContext>
  );
}
