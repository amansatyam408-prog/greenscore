export type ScreenPoint = { x: number; y: number };

/** Groups points that would overlap on screen. Each group is built around its first point. */
export function groupNearby<T>(
  items: T[],
  toScreen: (item: T) => ScreenPoint,
  radius: number,
): T[][] {
  const groups: { center: ScreenPoint; items: T[] }[] = [];

  for (const item of items) {
    const point = toScreen(item);
    const group = groups.find(
      ({ center }) => Math.hypot(center.x - point.x, center.y - point.y) < radius,
    );
    if (group) group.items.push(item);
    else groups.push({ center: point, items: [item] });
  }
  return groups.map((group) => group.items);
}
