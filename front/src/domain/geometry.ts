import { PAGE, clamp, type Block } from './model';
import type { ProductSlot } from './template';
export function slotBounds(slot: ProductSlot): ProductSlot {
  const width = clamp(slot.width, 8, PAGE.width),
    height = clamp(slot.height, 8, PAGE.height);
  return {
    ...slot,
    width,
    height,
    x: clamp(slot.x, 0, PAGE.width - width),
    y: clamp(slot.y, 0, PAGE.height - height),
    recordOffset: Math.max(0, Math.floor(slot.recordOffset)),
  };
}
export function constrainToSlot(block: Block, slot: ProductSlot): Block {
  const width = clamp(block.width, 8, slot.width),
    height = clamp(block.height, 8, slot.height);
  return {
    ...block,
    slotId: slot.id,
    width,
    height,
    x: clamp(block.x, slot.x, slot.x + slot.width - width),
    y: clamp(block.y, slot.y, slot.y + slot.height - height),
  };
}
export function fitBlock(
  block: Block,
  from: ProductSlot,
  to: ProductSlot,
): Block {
  const sx = to.width / from.width,
    sy = to.height / from.height;
  return constrainToSlot(
    {
      ...block,
      slotId: to.id,
      x: to.x + (block.x - from.x) * sx,
      y: to.y + (block.y - from.y) * sy,
      width: block.width * sx,
      height: block.height * sy,
      fontSize: Math.max(8, block.fontSize * Math.min(sx, sy)),
    },
    to,
  );
}
