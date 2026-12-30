import {game,seriesURL} from './catalog';
import {clock} from '../ver02/localTime';
const step=60000, duration=game.seconds*1000, n=duration/step;
const cache=new Map<number,number[]>();
const inFlight=new Map<number,Promise<void>>();

// One request for the entire strip, only for completed candles. This is a
// display cache and is never read by the practice book or settlement code.
async function load(start:number,count:number) {
  const end=start+duration*count-1;
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),9000);
  try{
    const response=await fetch(`${seriesURL}&interval=1m&startTime=${start}&endTime=${end}&limit=${count*n}`,
      {signal:abort.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok)return;
    const series:unknown=await response.json();
    if(!Array.isArray(series)||series.length!==count*n)return;
    for(let i=0;i<series.length;i++){
      const row=series[i], t=start+i*step;
      if(!Array.isArray(row)||row[0]!==t||row[6]!==t+step-1||
         [row[1],row[4]].some(x=>!Number.isFinite(+x)||+x<=0))return;
    }
    for(let i=0;i<count;i++){
      const rows=series.slice(i*n,(i+1)*n);
      cache.set(start+i*duration,[+rows[0][1],...rows.map(r=>+r[4])]);
    }
    while(cache.size>48)cache.delete(cache.keys().next().value!);
  }catch{ /* The verified OHLC table remains available offline. */ }
  finally{clearTimeout(timer)}
}
export async function history(start:number,count=1){
  const missing=Array.from({length:count},(_,i)=>start+i*duration).filter(t=>!cache.has(t)&&!inFlight.has(t));
  if(missing.length){
    const first=missing[0];
    const request=load(first,(missing[missing.length-1]-first)/duration+1)
      .finally(()=>missing.forEach(t=>inFlight.delete(t)));
    missing.forEach(t=>inFlight.set(t,request));
  }
  await Promise.all(Array.from({length:count},(_,i)=>inFlight.get(start+i*duration)));
}
export function lineFor(start:number,open:number,close:number){
  const values=cache.get(start);
  if(!values||open!==values[0]||close!==values[n])return;
  const high=Math.max(...values),low=Math.min(...values);
  return values.map((value,i)=>`${i?'L':'M'}${i*300/n} ${high===low?50:(6+88*(high-value)/(high-low)).toFixed(2)}`).join(' ');
}
type Closed={t:number;open:number;close:number};
export async function drawHistory(el:HTMLElement,r:Closed){
  if(!Number.isFinite(r.close)||!Number.isFinite(r.open))return;
  await history(r.t);
  if(!el.isConnected||el.dataset.series!==String(r.t))return;
  const d=lineFor(r.t,r.open,r.close);
  if(!d){ el.hidden=true;return; }
  const tone=r.close>r.open?'green':r.close<r.open?'red':'sub';
  const uid='series'+r.t;
  el.innerHTML=`<svg role="img" aria-label="One-minute closing prices" class="${tone}" preserveAspectRatio="none" viewBox="0 0 300 100">
    <defs><linearGradient id="${uid}" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".2"/><stop offset="1" stop-color="currentColor" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L300 100H0Z" fill="url(#${uid})"/>
    <path d="${d}" stroke="currentColor" stroke-width="2" fill="none" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
    </svg><div>${[0,5,10,15].map(m=>'<span>'+clock(r.t+m*step)+'</span>').join('')}</div>`;
}
