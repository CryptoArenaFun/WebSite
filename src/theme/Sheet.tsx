import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { ChevronLeft, X } from 'lucide-react';
import { pullIntent, dismissAfterPull } from './gestures';
import { quiet } from './motion';

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  onBack?: () => void;
  archive?: boolean;
  contentKey?: string;
};

// The dialog stays still. Only its surface translates. Keep the handle outside the scrollport.
export function Sheet({ title, children, onClose, onBack, archive, contentKey }: Props) {
  const root = useRef<HTMLDialogElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const dismiss = useRef<() => void>(() => {});
  const done = useRef(onClose);
  useLayoutEffect(() => {
    done.current = onClose;
  });
  useLayoutEffect(() => {
    const dialog = root.current!,
      panel = surface.current!,
      scroll = body.current!;
    const head = panel.querySelector<HTMLElement>('.grip')!;
    const origin = document.activeElement;
    const controller = new AbortController();
    const signal = controller.signal;
    let closing = false,
      blockTap = false,
      finishTimer = 0;
    document.documentElement.classList.add('sheet-open');
    dialog.showModal();
    panel.getBoundingClientRect();
    dialog.classList.add('shown');
    const close = () => {
      if (closing) return;
      closing = true;
      panel.classList.remove('dragging');
      panel.style.removeProperty('transform');
      dialog.classList.remove('shown');
      const finish = () => {
        if (signal.aborted || !dialog.open) return;
        dialog.close();
        done.current();
      };
      finishTimer = window.setTimeout(finish, quiet() ? 0 : 310);
    };
    dismiss.current = close;
    // The full edge and title take direct pointer input, even if the body is scrolled.
    // The list keeps native momentum unless a fresh downward pull starts at its top.
    type Drag = {
      id: number;
      touch: boolean;
      x: number;
      y: number;
      last: number;
      at: number;
      dy: number;
      speed: number;
      active: boolean;
      base: number;
    };
    let drag: Drag | null = null;
    const begin = (id: number, touch: boolean, x: number, y: number, t: number) => {
      if (closing || drag) return;
      blockTap = false;
      drag = { id, touch, x, y, last: y, at: t, dy: 0, speed: 0, active: false, base: 0 };
    };
    const move = (x: number, y: number, t: number) => {
      const d = drag;
      if (!d) return;
      const dy = y - d.y;
      if (!d.active) {
        const intent = pullIntent(x - d.x, dy);
        if (intent === 'pending') return;
        if (intent === 'scroll') {
          drag = null;
          return;
        }
        d.active = true;
        blockTap = true;
        d.base = Math.max(0, panel.getBoundingClientRect().bottom - dialog.getBoundingClientRect().bottom);
        panel.classList.add('dragging');
        if (!d.touch && panel.hasPointerCapture(d.id) === false) {
          try {
            panel.setPointerCapture(d.id);
          } catch {
            /* pointer has ended */
          }
        }
      }
      if (t > d.at) {
        d.speed = (y - d.last) / (t - d.at);
        d.last = y;
        d.at = t;
      }
      d.dy = Math.max(0, dy);
      panel.style.transform = 'translate3d(0,' + Math.max(0, d.base + dy) + 'px,0)';
    };
    const release = (cancel: boolean, t: number) => {
      const d = drag;
      drag = null;
      if (!d?.active) return;
      if (dismissAfterPull(d.dy, d.speed, t - d.at, cancel)) {
        close();
        return;
      }
      panel.classList.remove('dragging');
      panel.style.removeProperty('transform');
    };
    dialog.addEventListener(
      'pointerdown',
      (e) => {
        if (!e.isPrimary || e.button !== 0 || !(e.target instanceof Element)) return;
        blockTap = false;
        // Targeting the 1px perimeter itself must work, including the transparent top corners.
        const rect = panel.getBoundingClientRect();
        const near = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top - 10;
        if (!near || e.target.closest('.sheet-command')) return;
        const edge = head.contains(e.target) || e.clientY <= rect.top + 16;
        if (!edge && (scroll.scrollTop > 1 || e.pointerType === 'touch')) return;
        begin(e.pointerId, false, e.clientX, e.clientY, e.timeStamp);
        if (edge && !e.target.closest('button,a')) panel.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    dialog.addEventListener(
      'pointermove',
      (e) => {
        if (drag && !drag.touch && e.pointerId === drag.id) move(e.clientX, e.clientY, e.timeStamp);
      },
      { signal },
    );
    for (const action of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      dialog.addEventListener(
        action,
        (e) => {
          if (action === 'lostpointercapture' && e.target !== panel) return;
          if (drag && !drag.touch && e.pointerId === drag.id) release(action !== 'pointerup', e.timeStamp);
        },
        { signal },
      );
    }
    scroll.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1 || scroll.scrollTop > 1 || drag) return;
        const p = e.touches[0];
        begin(p.identifier, true, p.clientX, p.clientY, e.timeStamp);
      },
      { passive: true, signal },
    );
    scroll.addEventListener(
      'touchmove',
      (e) => {
        if (!drag?.touch) return;
        const p = e.touches[0];
        if (!e.cancelable || e.touches.length !== 1 || p.identifier !== drag.id) {
          release(true, e.timeStamp);
          return;
        }
        if (!drag.active && (scroll.scrollTop > 1 || p.clientY < drag.y)) {
          drag = null;
          return;
        }
        e.preventDefault();
        move(p.clientX, p.clientY, e.timeStamp);
      },
      { passive: false, signal },
    );
    for (const name of ['touchend', 'touchcancel'] as const) {
      scroll.addEventListener(
        name,
        (e) => {
          if (drag?.touch) release(name === 'touchcancel', e.timeStamp);
        },
        { signal },
      );
    }
    dialog.addEventListener(
      'click',
      (e) => {
        if (blockTap && e.detail) {
          e.preventDefault();
          e.stopPropagation();
          blockTap = false;
          return;
        }
        if (e.target === dialog) close();
      },
      { capture: true, signal },
    );
    return () => {
      controller.abort();
      window.clearTimeout(finishTimer);
      if (dialog.open) dialog.close();
      document.documentElement.classList.remove('sheet-open');
      if (origin instanceof HTMLElement && origin.isConnected && !origin.matches('input'))
        origin.focus({ preventScroll: true });
    };
  }, []);
  useLayoutEffect(() => {
    const el = body.current!;
    el.scrollTop = 0;
    if (contentKey && !quiet()) el.animate({ opacity: [0.55, 1] }, { duration: 160 });
  }, [contentKey]);
  return (
    <dialog
      ref={root}
      aria-label={title}
      className="backdrop"
      onCancel={(e) => {
        e.preventDefault();
        dismiss.current();
      }}
    >
      <div className={'sheet' + (archive ? ' archive' : '')} ref={surface}>
        <div className="grip">
          <span className="handle" />
          {onBack && (
            <button className="sheet-command icon-btn" aria-label="All rounds" onClick={onBack}>
              <ChevronLeft />
            </button>
          )}
          <h2>{title}</h2>
          <button className="sheet-command icon-btn" aria-label="Close" onClick={() => dismiss.current()}>
            <X />
          </button>
        </div>
        <div className="scrollport" ref={body}>
          {children}
        </div>
      </div>
    </dialog>
  );
}
