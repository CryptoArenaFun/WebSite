export * from '../src/home/chart-motion.ts';
import type { Point } from '../src/home/chart-motion.ts';

// appendKeyframe guarantees ordered times. Keep the two previous points
// needed for the tangent at the left edge of the ten-second view.
export function visiblePoints(points: Point[], begin: number, end: number) {
  function lowerBound(time: number) {
    let lo = 0, hi = points.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (points[mid].time < time) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }
  return points.slice(Math.max(0, lowerBound(begin) - 2), lowerBound(end));
}
