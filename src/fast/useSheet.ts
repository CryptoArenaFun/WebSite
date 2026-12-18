import {useCallback, useLayoutEffect, useRef} from 'react';
import {quiet} from '../theme/motion';
import {shouldDismiss} from './geometry';

const springSheets=(import.meta.env.MODE==='ver01' || import.meta.env.MODE==='ver02');

// Animate only the dialog. Its native backdrop never travels with the sheet.
export function useSheet() {
  const panel=useRef<HTMLDialogElement>(null);
  const show=useRef<()=>void>(()=>{});
  const close=useRef<()=>void>(()=>{});
  useLayoutEffect(()=>{
    const el=panel.current!;
    const events=new AbortController();
    const {signal}=events;
    const slide=(n:number)=>'translate3d(0,'+n+'px,0)';
    let motion:Animation|undefined,closing=false,blockClick=false;
    const current=()=>Math.max(0,new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    function animate(from:number,to:number,ms:number,mode:'slide'|'snap'|'open'|'switch'='slide') {
      motion?.cancel();
      motion=undefined;
      const height=el.offsetHeight;
      el.style.transform=slide(to);
      el.style.setProperty('--rr-dim',to?'0':'.67');
      const finish=()=>{motion=undefined;if(to && el.open) el.close();};
      if(quiet() || from===to){finish();return;}
      const frame=(y:number)=>({transform:slide(y),'--rr-dim':String(mode==='switch' ? .67 : .67*Math.max(0,1-y/height))});
      const spring=mode==='open'||mode==='switch';
      // Stretch from the bottom edge so the rebound never exposes a gap.
      const frames=spring?[
        {...frame(from),easing:'cubic-bezier(.18,.76,.26,1)'},
        {...frame(0),transform:'scaleY(1.015)',offset:.68,easing:'ease-in-out'},
        frame(0)
      ]:mode==='snap'?[frame(from),{...frame(from*.04),offset:.65},frame(0)]:[frame(from),frame(to)];
      const fx=motion=el.animate(frames,{
        duration:ms,easing:spring?'linear':to?'cubic-bezier(.36,0,.7,.4)':'cubic-bezier(.2,.8,.25,1)'
      });
      fx.onfinish=()=>{if(motion===fx)finish();};
    }
    function dismiss(){
      if(!el.open||closing) return;
      closing=true;
      animate(current(),el.offsetHeight,170);
    }
    close.current=dismiss;
    el.addEventListener('cancel',e=>{e.preventDefault();dismiss();},{signal});
    el.addEventListener('click',e=>{
      if(blockClick){e.preventDefault();e.stopPropagation();blockClick=false;return;}
      if(e.target===el && e.clientY<el.getBoundingClientRect().top) dismiss();
      else if(e.target===el && (e.clientX<el.getBoundingClientRect().left||e.clientX>el.getBoundingClientRect().right)) dismiss();
    },{signal,capture:true});
    show.current=()=>{
      if(el.open){
        // The archive and result share a dialog. Keep the backdrop in place.
        if(springSheets&&!closing)animate(Math.min(88,el.offsetHeight*.22),0,290,'switch');
        return;
      }
      closing=blockClick=false;
      el.style.transform=slide(0);
      el.showModal();
      if(springSheets)animate(el.offsetHeight,0,350,'open');
      else animate(el.offsetHeight,0,220);
    };
    type Pull={x:number;y:number;at:number;last:number;speed:number;base:number;dy:number;active:boolean;id:number;height:number};
    let pull:Pull|null=null;
    function begin(target:EventTarget|null,x:number,y:number,t:number,id:number) {
      blockClick=false;
      if(!(target instanceof Element)||target===el||target.closest('a,header button,.rr-back'))return;
      const scroller=target.closest('.rr-scroll,.rr-list');
      if(scroller && scroller.scrollTop>1)return;
      const base=motion?current():0;
      if(motion) motion.pause();
      pull={id,x,y,last:y,at:t,speed:0,base,dy:base,active:false,height:el.offsetHeight};
    }
    function move(x:number,y:number,t:number,e:Event) {
      const d=pull;if(!d)return;
      const dy=y-d.y;
      if(!d.active){
        if(Math.max(Math.abs(dy),Math.abs(x-d.x))<5)return;
        if(Math.abs(x-d.x)>Math.abs(dy) || (dy<0 && d.base<1) || !e.cancelable) {
          motion?.play();pull=null;return;
        }
        d.active=blockClick=true;
        motion?.cancel();motion=undefined;closing=false;
        if(d.id>=0) el.setPointerCapture(d.id);
      }
      if(e.cancelable)e.preventDefault();
      if(t>d.at)d.speed=(y-d.last)/(t-d.at);
      d.at=t;d.last=y;
      d.dy=Math.max(0,d.base+dy);
      el.style.transform=slide(d.dy);
      el.style.setProperty('--rr-dim',String(.67*Math.max(0,1-d.dy/d.height)));
    }
    function end(cancelled:boolean,t:number) {
      const d=pull;pull=null;
      if(!d?.active){motion?.play();return;}
      if(shouldDismiss(d.dy,d.speed,t-d.at,cancelled)) dismiss();
      else animate(d.dy,0,205,'snap');
    }
    // Preserve native scrolling on the body. The whole grip works even when scrolled.
    el.addEventListener('touchstart',e=>{
      if(e.touches.length!==1){end(true,e.timeStamp);return;}
      const p=e.touches[0];begin(e.target,p.clientX,p.clientY,e.timeStamp,-1);
    },{passive:true,signal});
    el.addEventListener('touchmove',e=>{
      if(pull?.id===-1 && e.touches.length===1)move(e.touches[0].clientX,e.touches[0].clientY,e.timeStamp,e);
    },{passive:false,signal});
    for(const type of ['touchend','touchcancel'])el.addEventListener(type,e=>end(type==='touchcancel',e.timeStamp),{signal});
    el.addEventListener('pointerdown',e=>{
      // Pin the exact frame at press time, even in a restored, scrolled list.
      // pause() alone can advance to the next frame before taking effect.
      if(import.meta.env.MODE==='ver02' && motion && !closing && e.isPrimary && e.button===0 &&
          e.target instanceof Element && e.target.closest('.rr-list button')){
        const fx=motion, at=fx.currentTime;
        fx.pause();
        fx.currentTime=at;
        const resume=()=>{
          window.removeEventListener('pointerup',resume,true);
          window.removeEventListener('pointercancel',resume,true);
          window.removeEventListener('blur',resume);
          if(motion===fx)fx.play();
        };
        window.addEventListener('pointerup',resume,{capture:true,signal});
        window.addEventListener('pointercancel',resume,{capture:true,signal});
        window.addEventListener('blur',resume,{signal});
      }
      if(e.pointerType!=='touch'&&e.isPrimary&&e.button===0)begin(e.target,e.clientX,e.clientY,e.timeStamp,e.pointerId);
    },{signal});
    window.addEventListener('pointermove',e=>{if(pull?.id===e.pointerId)move(e.clientX,e.clientY,e.timeStamp,e);},{signal});
    for(const type of ['pointerup','pointercancel'] as const) window.addEventListener(type,e=>{
      if(pull?.id===e.pointerId)end(type==='pointercancel',e.timeStamp);
    },{signal});
    return ()=>{events.abort();motion?.cancel();if(el.open)el.close();};
  },[]);
  return {panel,show:useCallback(()=>show.current(),[]),dismiss:useCallback(()=>close.current(),[])};
}
