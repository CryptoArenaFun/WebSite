import { rippleBox } from '../theme/gestures';
import { quiet } from '../theme/motion';

export function startFeedback() {
  const presses = new WeakMap<HTMLButtonElement,HTMLElement>();
  const tapOnly = import.meta.env.MODE === 'ver01';
  function press(e: MouseEvent) {
    if (quiet() || (tapOnly ? !e.detail && !(e as PointerEvent).pointerType : !(e as PointerEvent).isPrimary) || e.button !== 0 || !(e.target instanceof Element)) return;
    const button = e.target.closest<HTMLButtonElement>('button:enabled');
    if (!button || (tapOnly && (e.defaultPrevented || button.matches('[aria-pressed=true]')))) return;
    const size = button.getBoundingClientRect();
    if (!size.width || !size.height) return;
    const ink = document.createElement('span');
    ink.className='wave';
    ink.ariaHidden='true';
    Object.assign(ink.style, rippleBox(e.clientX,e.clientY,size,button.offsetWidth,button.offsetHeight,button.clientLeft,button.clientTop));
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
      }, cancel ? 0 : Math.max(0,(tapOnly ? 115 : 70)-elapsed));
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
  window.setTimeout(()=>{
    if (window.requestIdleCallback) window.requestIdleCallback(preload);
    else preload();
  },1800);
}
