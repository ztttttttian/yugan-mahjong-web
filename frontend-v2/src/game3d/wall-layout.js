// Draw order is a public visualization index. It never refers to a tile entity.
export const wallSize = 136;
export const stacksPerSide = 17;

export function wallSlots(count, head = 0) {
  const end = head + count;
  return Array.from({ length: count }, (_, index) => {
    const order = head + index;
    const stack = Math.floor(order / 2);
    return {
      order, side: Math.floor(stack / stacksPerSide), column: stack % stacksPerSide,
      layer: order % 2 === 0 && order + 1 < end ? 1 : 0,
    };
  });
}
