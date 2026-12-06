import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { EditorWorkspace } from '../features/editor/EditorWorkspace';
import type { DemoDataset } from '../features/source/demo-data';
import { loadDemoDataset } from '../infrastructure/demo-loader';
type LoadState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; dataset: DemoDataset };
export function App() {
  const [state, setState] = useState<LoadState>({ status: 'loading' }),
    [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void loadDemoDataset(controller.signal)
      .then((dataset) => {
        if (!controller.signal.aborted) setState({ status: 'ready', dataset });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error' });
      });
    return () => controller.abort();
  }, [attempt]);
  if (state.status === 'ready') return <EditorWorkspace demo={state.dataset} />;
  return (
    <div
      className="demo-loading"
      role={state.status === 'error' ? 'alert' : 'status'}
    >
      <Layers size={30} />
      <h1>Catalogify Studio</h1>
      {state.status === 'error' ? (
        <>
          <p>Nie udało się wczytać danych demonstracyjnych.</p>
          <button
            onClick={() => {
              setState({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            Spróbuj ponownie
          </button>
        </>
      ) : (
        <p>Wczytywanie danych…</p>
      )}
    </div>
  );
}
