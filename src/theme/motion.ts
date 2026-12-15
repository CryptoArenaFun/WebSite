import { rippleBox, releaseDelays } from './gestures';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
export const quiet = () => reduced.matches || document.documentElement.hasAttribute('data-still');

export function entrance() {
  if (quiet()) return;
  document.querySelectorAll<HTMLElement>('[data-rise]').forEach((node, i) => {
    node.animate(
      { transform: ['translateY(14px)', 'translateY(0px)'], opacity: [0, 1] },
      { duration: 460, delay: 70 * i, fill: 'backwards', easing: 'cubic-bezier(.2,0,0,1)' },
    );
  });
}

// Use a disposable ink layer. No price updates or component renders on pointer moves.
export function pressFeedback() {
  const presses = new WeakMap<HTMLElement, HTMLElement>();
  const press = (e: PointerEvent) => {
    if (!e.isPrimary || e.button !== 0 || quiet() || !(e.target instanceof Element)) return;
    const target = e.target.closest<HTMLElement>('button:not(:disabled,[data-plain])');
    if (!target) return;
    const bounds = target.getBoundingClientRect();
    // Convert viewport coordinates back to the unscaled button, including on rapid taps.
    const w = target.offsetWidth,
      h = target.offsetHeight;
    if (!w || !h || !bounds.width || !bounds.height) return;
    target.toggleAttribute('data-pressed', true);

    const ink = document.createElement('span');
    ink.className = 'wave';
    Object.assign(
      ink.style,
      rippleBox(e.clientX, e.clientY, bounds, w, h, target.clientLeft, target.clientTop),
    );
    presses.set(target, ink);
    target.appendChild(ink);
    const start = performance.now(),
      finish = new AbortController();
    const release = (event: PointerEvent) => {
      if (event.pointerId !== e.pointerId) return;
      finish.abort();
      const wait = releaseDelays(performance.now() - start);
      // Keep short touches visible without delaying click handling or the next interaction.
      window.setTimeout(() => {
        if (presses.get(target) !== ink) return;
        presses.delete(target);
        target.removeAttribute('data-pressed');
      }, wait.press);
      window.setTimeout(() => {
        ink.classList.add('fade');
        window.setTimeout(() => ink.remove(), 390);
      }, wait.fade);
    };
    for (const name of ['pointercancel', 'pointerup'] as const)
      document.addEventListener(name, release, { capture: true, signal: finish.signal });
    target.addEventListener('pointerleave', release, { signal: finish.signal });
  };
  document.addEventListener('pointerdown', press, { capture: true, passive: true });
  return () => document.removeEventListener('pointerdown', press, true);
}
