// Inputs are in CSS pixels and milliseconds. Decide once before taking over a scroll.
export function pullIntent(dx: number, dy: number) {
  if (Math.max(Math.abs(dy), Math.abs(dx)) <= 6) return 'pending';
  return dy > Math.abs(dx) ? 'pull' : 'scroll';
}

export function dismissAfterPull(distance: number, speed: number, age: number, cancelled: boolean) {
  if (cancelled) return false;
  const flick = distance > 24 && speed > 0.5 && age < 100;
  return distance > 70 || flick;
}

export function rippleBox(
  x: number,
  y: number,
  bounds: DOMRect,
  width: number,
  height: number,
  borderX: number,
  borderY: number,
) {
  // Coordinates can already be scaled by the preceding press.
  const diameter = Math.max(width, height) * 2.2;
  return {
    width: diameter + 'px',
    height: diameter + 'px',
    left: ((x - bounds.left) * width) / bounds.width - borderX - diameter / 2 + 'px',
    top: ((y - bounds.top) * height) / bounds.height - borderY - diameter / 2 + 'px',
  };
}

export function releaseDelays(elapsed: number) {
  return { press: Math.max(0, 95 - elapsed), fade: Math.max(0, 450 - elapsed) };
}
