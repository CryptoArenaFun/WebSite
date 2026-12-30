// Local to ver04 so the accessible name has a supported role without changing other builds.
import {memo, useEffect, useRef} from 'react';

const price = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const Digit = memo(function Digit({value}:{value:string}) {
  return <span className="digit-window" aria-hidden="true"><span className="digit-reel"
    style={{ transform:'translateY(-'+Number(value)*10+'%)' }}>
    {Array.from('0123456789', n=><span key={n}>{n}</span>)}
  </span></span>;
});
type Props={value?:number; currency?:boolean; fractionDigits?:number;minimumIntegerDigits?:number;flash?:boolean};
export const RollingPrice = memo(function RollingPrice({value,currency,flash=true}:Props) {
  const previous=useRef(value);
  const ref=useRef<HTMLSpanElement>(null);
  useEffect(()=>{
    const old=previous.current;
    previous.current=value;
    if(!flash || old===undefined || value===undefined || old===value || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // Keep the latest quote, but skip invisible pulses while the panel covers Arena.
    if(document.body.hasAttribute('data-panel') && !document.body.hasAttribute('data-peek')) return;
    const el=ref.current!;
    const up=value>old;
    // Do not restart a pulse on each tick in a burst moving in the same direction.
    if(el.dataset.direction===String(up) && el.getAnimations().length) return;
    el.dataset.direction=String(up);
    for(const animation of el.getAnimations()) animation.cancel();
    el.animate([{color:up?'#00a526':'#ee5264'},{}],{duration:210,easing:'ease-out'});
  },[value,flash]);
  const text=value===undefined?'—':currency?price.format(value):String(value).padStart(2,'0');
  return <span ref={ref} className="rolling-price" role="img" aria-label={(currency?'$':'')+text}>
    {currency && <span aria-hidden="true">$</span>}
    {Array.from(text,(n,i)=>/\d/.test(n)?<Digit key={text.length-i} value={n}/>:<span aria-hidden="true" key={'s'+i}>{n}</span>)}
  </span>;
});
