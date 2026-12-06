import {
  useCallback,
  useEffect,
  useRef,
  type PointerEvent as ReactPointerEvent,
} from 'react';
export function usePointerDrag() {
  const cleanup = useRef<(() => void) | undefined>(undefined);
  const cancel = useCallback(() => {
    cleanup.current?.();
    cleanup.current = undefined;
  }, []);
  useEffect(() => cancel, [cancel]);
  const begin = useCallback(
    (
      event: ReactPointerEvent<HTMLElement>,
      onMove: (dx: number, dy: number) => void,
    ) => {
      if (event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      cancel();
      const target = event.currentTarget,
        pointerId = event.pointerId,
        startX = event.clientX,
        startY = event.clientY;
      const move = (next: PointerEvent) =>
        onMove(next.clientX - startX, next.clientY - startY);
      const end = () => cancel();
      cleanup.current = () => {
        target.removeEventListener('pointermove', move);
        target.removeEventListener('pointerup', end);
        target.removeEventListener('pointercancel', end);
        target.removeEventListener('lostpointercapture', end);
        if (target.hasPointerCapture(pointerId))
          target.releasePointerCapture(pointerId);
      };
      target.addEventListener('pointermove', move);
      target.addEventListener('pointerup', end);
      target.addEventListener('pointercancel', end);
      target.addEventListener('lostpointercapture', end);
      target.setPointerCapture(pointerId);
    },
    [cancel],
  );
  return { begin, cancel };
}
