import { useLayoutEffect, useState, type RefObject } from 'react';
export function useSpreadScale(
  viewport: RefObject<HTMLDivElement | null>,
  width: number,
  height: number,
): number {
  const [scale, setScale] = useState(0.5);
  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const resize = () => {
      const style = getComputedStyle(element);
      const availableWidth =
        element.clientWidth -
        parseFloat(style.paddingLeft) -
        parseFloat(style.paddingRight);
      const availableHeight =
        element.clientHeight -
        parseFloat(style.paddingTop) -
        parseFloat(style.paddingBottom);
      setScale(
        Math.max(
          0.01,
          Math.min(availableWidth / (width * 2), availableHeight / height),
        ),
      );
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [viewport, width, height]);
  return scale;
}
