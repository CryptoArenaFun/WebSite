import { rippleBox } from '../theme/gestures';
import { quiet } from '../theme/motion';

// Let the pressed state paint before a local view replaces or covers the control.
// Native sharing, clipboard and wallet requests must stay in the original click.
const pending = new WeakSet<HTMLButtonElement>();
export function afterTap(button:HTMLButtonElement, show:()=>void) {
  if (!button.hasAttribute('data-pressed') || (import.meta.env.MODE !== 'ver01' && import.meta.env.MODE !== 'ver02')) return show();
  if (pending.has(button)) return;
  pending.add(button);
  window.setTimeout(()=>{
    pending.delete(button);
    if (button.isConnected && !button.disabled && !button.closest('dialog:not([open]),[inert]') &&
        button.getClientRects().length && getComputedStyle(button).visibility==='visible') show();
  },135);
}

export function startFeedback() {
  const presses = new WeakMap<HTMLButtonElement,HTMLElement>();
  const tapOnly = (import.meta.env.MODE === 'ver01' || import.meta.env.MODE === 'ver02');
  function press(e: MouseEvent) {
    if ((!tapOnly && quiet()) || (tapOnly ? !e.detail && !(e as PointerEvent).pointerType : !(e as PointerEvent).isPrimary) || e.button !== 0 || !(e.target instanceof Element)) return;
    const button = e.target.closest<HTMLButtonElement>('button:enabled');
    if (!button || (tapOnly && e.defaultPrevented)) return;
    // Re-tapping a selected direction still acknowledges the tap without changing the pick.
    if (tapOnly && button.matches('[aria-pressed=true]') && !button.closest('.shell .choices')) return;
    const size = button.getBoundingClientRect();
    if (!size.width || !size.height) return;
    if (tapOnly && quiet()) {
      // No movement for reduced motion. Give a brief color acknowledgement.
      if(document.documentElement.hasAttribute('data-still')) return;
      button.setAttribute('data-pressed','');
      window.setTimeout(()=>button.removeAttribute('data-pressed'),140);
      return;
    }
    const ink = document.createElement('span');
    ink.className='wave';
    ink.ariaHidden='true';
    const box = rippleBox(e.clientX,e.clientY,size,button.offsetWidth,button.offsetHeight,button.clientLeft,button.clientTop);
    if (tapOnly) {
      // Keep the feathered mask fixed to the control as the wave expands inside it.
      ink.style.setProperty('--diameter',box.width);
      ink.style.setProperty('--left',box.left);
      ink.style.setProperty('--top',box.top);
    } else Object.assign(ink.style,box);
    const at = performance.now();
    const controller = new AbortController();
    const {signal} = controller;
    button.setAttribute('data-pressed','');
    presses.set(button,ink);
    button.append(ink);
    const release=(event:Event)=>{
      if (event instanceof PointerEvent && (e as PointerEvent).pointerId!==event.pointerId) return;
      controller.abort();
      const elapsed=performance.now()-at;
      const cancel=event.type!=='pointerup' && event.type!=='click';
      window.setTimeout(()=>{
        if(presses.get(button)!==ink) return;
        button.removeAttribute('data-pressed');
        presses.delete(button);
      }, cancel ? 0 : Math.max(0,(tapOnly ? 140 : 70)-elapsed));
      window.setTimeout(()=>{
        ink.classList.add('fade');
        window.setTimeout(()=>ink.remove(),210);
      }, cancel ? 0 : Math.max(0,320-elapsed));
    }
    if(tapOnly) return release(e);
    for (const type of ['pointerup','pointercancel','blur']) window.addEventListener(type,release,{capture:type!=='blur',signal});
    button.addEventListener('pointerleave',release,{signal});
  }
  document.addEventListener(tapOnly ? 'click' : 'pointerdown',press,{capture:true,passive:true});
}

export function warmup() {
  if(import.meta.env.PROD && 'serviceWorker' in navigator) {
    const scope = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(scope+'sw.js',{scope}).catch(()=>{ /* Private browsing can block storage. */ });
  }
  // Download same-origin modules only. Discovery, pairing and account access still require user intent.
  const network = (navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection;
  if(network?.saveData || network?.effectiveType?.includes('2g')) return;
  const preload = () => {
    if(document.hidden) return;
    void import('../../test/relay').catch(()=>{});
    void import('qrcode').catch(()=>{});
  };
  if (import.meta.env.MODE === 'ver02') {
    // Listen across the account shadow root, including keyboard activation.
    // The wallet picker still imports on demand if warming is skipped.
    const intent = (event: Event) => {
      if (!event.composedPath().some(node => node instanceof Element &&
          node.matches('button[data-a="native"],button[data-a="connect"],.header .connect'))) return;
      for (const type of events) document.removeEventListener(type, intent, true);
      preload();
    };
    const events = ['pointerover', 'pointerdown', 'focusin', 'click'];
    for (const type of events) document.addEventListener(type, intent, {capture:true, passive:true});
    return;
  }
  window.setTimeout(()=>{
    if (window.requestIdleCallback) window.requestIdleCallback(preload);
    else preload();
  },1800);
}
