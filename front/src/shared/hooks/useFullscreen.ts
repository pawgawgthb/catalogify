import {
  useCallback,
  useState,
  useSyncExternalStore,
  type RefObject,
} from 'react';
export function useFullscreen(target: RefObject<HTMLElement | null>) {
  const [error, setError] = useState('');
  const subscribe = useCallback((changed: () => void) => {
    document.addEventListener('fullscreenchange', changed);
    return () => document.removeEventListener('fullscreenchange', changed);
  }, []);
  const getSnapshot = useCallback(
    () =>
      target.current !== null && document.fullscreenElement === target.current,
    [target],
  );
  const active = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const available = document.fullscreenEnabled;
  async function toggle() {
    setError('');
    try {
      if (document.fullscreenElement === target.current)
        await document.exitFullscreen();
      else await target.current?.requestFullscreen();
    } catch {
      setError(
        'Nie udało się włączyć pełnego ekranu. Możesz użyć trybu pełnoekranowego przeglądarki (F11).',
      );
    }
  }
  function exit() {
    if (document.fullscreenElement === target.current)
      void document.exitFullscreen().catch(() => {});
  }
  return { active, available, error, toggle, exit };
}
