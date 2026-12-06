import type { CSSProperties } from 'react';
import type { Block } from '../domain/model';
export const PX_PER_MM = 96 / 25.4;
export function blockStyle(block: Block): CSSProperties {
  return {
    left: block.x * PX_PER_MM,
    top: block.y * PX_PER_MM,
    width: block.width * PX_PER_MM,
    height: block.height * PX_PER_MM,
    color: block.color,
    fontSize: block.fontSize,
    textAlign: block.align,
    fontWeight: block.type === 'heading' ? 600 : 400,
  };
}
