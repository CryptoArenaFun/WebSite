export * from '../src/home/chart-motion.ts';
import { viewport as chartViewport, type Point } from '../src/home/chart-motion.ts';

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

// Vite already selects this motion adapter exclusively for ver02. Publish the
// renderer's actual bounds so local labels never infer time from formatted text.
type OnViewport = (begin:number,end:number) => void;
const observers = new Map<number, OnViewport>();
export function observeViewport(start:number, listener:OnViewport) {
  observers.set(start, listener);
  return () => { if (observers.get(start) === listener) observers.delete(start); };
}
export function viewport(...args:Parameters<typeof chartViewport>) {
  const view = chartViewport(...args);
  observers.get(args[0])?.(view.begin, view.end);
  return view;
}
