// The shared renderer owns its local-time spans. The preview renders UTC from
// the exact same viewport instead, including frozen frames and the 10s view.
import { observeViewport } from '../windowPoints';

export function bindChartLabels(start: number, timeAxis: HTMLElement, priceAxis: HTMLElement, badge: HTMLElement) {
  const ticks = Array.from(timeAxis.querySelectorAll('span'));
  const stamps: number[] = [];
  const utc = new Intl.DateTimeFormat('en-GB', {
    timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit'
  });
  const unsubscribe = observeViewport(start, (begin,end) => {
    for (let i=0; i<ticks.length; i++) {
      const stamp = Math.floor(begin + (end-begin)*i/2);
      if (stamps[i] === stamp) continue;
      stamps[i] = stamp;
      ticks[i].textContent = utc.format(stamp*1000);
      ticks[i].hidden = false;
    }
  });

  // Preserve the canvas, marker, tick positions and ordinary typography. Fit
  // only labels whose intrinsic width exceeds the existing price gutter.
  const widths = new Map<HTMLElement,number>();
  const resize = new ResizeObserver(entries => {
    for (const entry of entries) widths.set(entry.target as HTMLElement,entry.borderBoxSize[0].inlineSize);
    const gutter = widths.get(priceAxis);
    if (!gutter) return;
    // Price ticks begin 1rem to the right of the badge. Avoid reading its
    // old position while the canvas is being resized in the same frame.
    const badgeSpace = gutter + parseFloat(getComputedStyle(document.documentElement).fontSize);
    for (const [label,width] of widths) {
      if (label === priceAxis || !width) continue;
      const available = label === badge ? badgeSpace : gutter;
      const scale = width > available && available > 1 ? ((available-.5)/width).toFixed(5)+' 1' : '';
      if (label.style.scale !== scale) label.style.scale = scale;
    }
  });
  resize.observe(priceAxis);
  resize.observe(badge);
  priceAxis.querySelectorAll('span').forEach(tick => resize.observe(tick));
  return () => {
    unsubscribe();
    resize.disconnect();
    for (const label of widths.keys()) label.style.removeProperty('scale');
    for (const tick of ticks) tick.hidden = true;
  };
}
