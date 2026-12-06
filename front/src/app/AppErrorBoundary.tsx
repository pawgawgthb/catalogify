import { Component, type ErrorInfo, type ReactNode } from 'react';
export class AppErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Catalogify rendering failed', error, info.componentStack);
  }
  override render() {
    return this.state.failed ? (
      <main className="demo-loading" role="alert">
        <h1>Nie udało się wyświetlić edytora</h1>
        <p>
          Odśwież aplikację. Zapisany projekt pozostaje w pamięci przeglądarki.
        </p>
        <button onClick={() => window.location.reload()}>
          Odśwież aplikację
        </button>
      </main>
    ) : (
      this.props.children
    );
  }
}
