import { useEffect, useRef, useState } from 'react';
import './recent-rounds.css';

type Candle = { t: number; o: number; h: number; l: number; c: number };
const period = 900000;
const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const range = (t: number) => time(t) + '–' + time(t + period);
const api = 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m';
function direction(r: Candle) { return r.c===r.o?'Tied':r.c>r.o?'Up':'Down'; }
function Arrow({down=false}:{down?:boolean}) {
  return <svg aria-hidden="true" width=".85em" height=".85em" viewBox="0 0 16 16" style={{verticalAlign:'baseline',transform:down?'scaleY(-1)':undefined}} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 13 13 3M5 3h8v8"/></svg>;
}
function outcome(r: Candle) { return r.c===r.o?'— Tied':<><Arrow down={r.c<r.o}/> {direction(r)}</>; }

async function pageBefore(bound:number,limit:number,signal:AbortSignal):Promise<Candle[]> {
  const response=await fetch(api+'&endTime='+(bound-1)+'&limit='+limit,{signal});
  if(!response.ok) throw Error('Binance unavailable');
  const raw:unknown=await response.json();
  if(!Array.isArray(raw)) throw Error('Invalid candle data');
  const rows:Candle[]=raw.map(v=>({t:+v[0],o:+v[1],h:+v[2],l:+v[3],c:+v[4]})).reverse();
  if(rows.some((r,i)=>!Object.values(r).every(Number.isFinite)||r.l<=0||r.h<Math.max(r.o,r.c)||r.l>Math.min(r.o,r.c)||r.t%period!==0||r.t+period>bound||(i>0&&r.t>=rows[i-1].t))) throw Error('Invalid candles');
  return rows;
}

function CandleGraphic({r}:{r:Candle}) {
  const body=Math.abs(r.o-r.c);
  const mid=(r.o+r.c)/2;
  const span=body?body*2:Math.max(.02,2.2*Math.max(r.h-mid,mid-r.l));
  const y=(p:number)=>50-(p-mid)*100/span;
  const high=y(r.h),low=y(r.l);
  const levels=body?[{y:25,name:r.c>r.o?'Close price':'Lock price',v:Math.max(r.o,r.c)},{y:75,name:r.c>r.o?'Lock price':'Close price',v:Math.min(r.o,r.c)}]:[{y:50,name:'Lock / close price',v:r.o}];
  return <div className="rr-candle"><div className="rr-plot">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" role="img" aria-label="15-minute candle" data-tone={direction(r)}>
      <path d={`M42 ${Math.max(1,high)} V${Math.min(99,low)}`} stroke="currentColor" strokeWidth="2"/>
      {body?<rect x="32" y="25" width="20" height="50" fill="currentColor"/>:<path d="M32 50H52" stroke="currentColor" strokeWidth="2"/>}
      {levels.map(p=><path key={p.name} d={`M56 ${p.y} H98`} stroke="#aab6c7" strokeWidth="1" strokeDasharray="4 3"/>)}
    </svg>
    {levels.map(p=><div className="rr-price" key={p.name} style={{top:p.y+'%'}}><small>{p.name}</small><strong>${fmt.format(p.v)}</strong></div>)}
  </div><small>Binance Spot · 15m{(high<0||low>100)&&' · Wicks cropped'}</small></div>;
}

export function RecentRounds({start}:{start?:number}) {
  const end=start===undefined?undefined:start*1000;
  const [rows,setRows]=useState<Candle[]>([]);
  const [retry,setRetry]=useState(0);
  const [error,setError]=useState(false);
  const [selected,setSelected]=useState<Candle>();
  const [archive,setArchive]=useState(false);
  const [limit,setLimit]=useState(3);
  const [finished,setFinished]=useState(false);
  const [kind,setKind]=useState(-1);
  const panel=useRef<HTMLDialogElement>(null);
  const historyList=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const list=historyList.current;
    if(!archive || selected || !list)return;
    let timer:number;
    const onScroll=()=>{
      list.dataset.scrolling='true';
      window.clearTimeout(timer);
      timer=window.setTimeout(()=>{delete list.dataset.scrolling;},500);
    };
    list.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{
      list.removeEventListener('scroll',onScroll);
      window.clearTimeout(timer);
      delete list.dataset.scrolling;
    };
  },[archive,selected]);
  const sentinel=useRef<HTMLDivElement>(null);
  const motion=useRef<Animation|null>(null);
  const closing=useRef(false);
  function slide(el:HTMLDialogElement,from:string,to:string,duration:number,done?:()=>void){
    motion.current?.cancel();
    el.style.transform=to;
    if(window.matchMedia('(prefers-reduced-motion: reduce)').matches){done?.();return;}
    const animation=el.animate([{transform:from},{transform:to}],{duration,easing:'cubic-bezier(.22,.75,.22,1)'});
    motion.current=animation;
    animation.onfinish=()=>{motion.current=null;done?.();};
  }
  function showSheet(){
    const el=panel.current;
    if(!el||el.open)return;
    closing.current=false;
    el.style.removeProperty('--rr-dim');
    el.showModal();
    slide(el,'translateY(100%)','translateY(0)',300);
  }
  function dismiss(){
    const el=panel.current;
    if(!el?.open||closing.current)return;
    closing.current=true;
    el.style.setProperty('--rr-dim','0');
    slide(el,getComputedStyle(el).transform,'translateY(100%)',225,()=>el.close());
  }
  useEffect(()=>{
    const el=panel.current;
    if(!el)return;
    let gesture:{x:number;y:number;offset:number;last:number;at:number;velocity:number;drag:boolean}|null=null;
    const startDrag=(e:TouchEvent)=>{
      gesture=null;
      if(e.touches.length!==1||closing.current)return;
      const handle=e.target instanceof Element && e.target.closest('.rr-handle');
      if(el.scrollTop>1&&!handle)return;
      if(e.target instanceof Node && historyList.current?.contains(e.target) && historyList.current.scrollTop>1)return;
      const p=e.touches[0];
      gesture={x:p.clientX,y:p.clientY,offset:0,last:p.clientY,at:e.timeStamp,velocity:0,drag:false};
    };
    const move=(e:TouchEvent)=>{
      if(!gesture||e.touches.length!==1)return;
      const p=e.touches[0],dy=p.clientY-gesture.y,dx=Math.abs(p.clientX-gesture.x);
      if(!gesture.drag){
        if(Math.max(dx,Math.abs(dy))<5)return;
        if(dy<=dx||!e.cancelable){gesture=null;return;}
        gesture.drag=true;
        motion.current?.cancel();
      }
      if(e.cancelable)e.preventDefault();
      gesture.velocity=(p.clientY-gesture.last)/Math.max(1,e.timeStamp-gesture.at);
      gesture.last=p.clientY;gesture.at=e.timeStamp;
      gesture.offset=Math.max(0,dy);
      el.style.transform='translateY('+gesture.offset+'px)';
      el.style.setProperty('--rr-dim',String(.67*Math.max(0,1-gesture.offset/el.offsetHeight)));
    };
    const endDrag=(e:TouchEvent)=>{
      const g=gesture;gesture=null;
      if(!g?.drag)return;
      const flick=g.offset>24 && e.timeStamp-g.at<100 && g.velocity>.55;
      if(e.type==='touchend'&&(g.offset>Math.min(115,el.offsetHeight*.24)||flick)){dismiss();return;}
      el.style.removeProperty('--rr-dim');
      slide(el,el.style.transform,'translateY(0)',220);
    };
    el.addEventListener('touchstart',startDrag,{passive:true});
    el.addEventListener('touchmove',move,{passive:false});
    el.addEventListener('touchend',endDrag);
    el.addEventListener('touchcancel',endDrag);
    return ()=>{el.removeEventListener('touchstart',startDrag);el.removeEventListener('touchmove',move);el.removeEventListener('touchend',endDrag);el.removeEventListener('touchcancel',endDrag);motion.current?.cancel();};
  },[]);
  const cursor=useRef<Candle[]>([]);
  const revision=useRef(end);
  useEffect(()=>{
    if(end===undefined)return;
    if(revision.current!==end){revision.current=end;cursor.current=[];setRows([]);setFinished(false);setLimit(3);if(limit!==3)return;}
    const old=cursor.current;
    if(old.length>=limit)return;
    const controller=new AbortController();
    let active=true;
    const timer=setTimeout(()=>controller.abort(),12000);
    setError(false);
    const count=Math.min(1000,limit-old.length);
    pageBefore(old.length?old[old.length-1].t:end,count,controller.signal).then(batch=>{
      if(!active)return;
      cursor.current=[...old,...batch];setRows(cursor.current);setFinished(batch.length<count);
    }).catch(()=>{if(active)setError(true);}).finally(()=>clearTimeout(timer));
    return ()=>{active=false;controller.abort();clearTimeout(timer);};
  },[end,limit,retry]);
  const batchSize=()=>Math.max(5,Math.ceil(window.innerHeight/44));
  useEffect(()=>{
    if(!archive||selected||finished||error||rows.length<limit||!sentinel.current)return;
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();setLimit(n=>n+batchSize());}},{root:historyList.current});
    observer.observe(sentinel.current);return ()=>observer.disconnect();
  },[archive,selected,finished,error,rows.length,limit]);
  const open=(r:Candle)=>{setKind(rows.findIndex(x=>x.t===r.t));setSelected(r);showSheet();if(panel.current)panel.current.scrollTop=0;};
  const refunded=selected?.c===selected?.o;
  const participated=kind===0||kind===1;
  const side=kind===0?'Up':'Down';
  const result=selected?direction(selected):'';
  const won=side===result;
  const tile=(r:Candle, dated=false)=>{
    
    return <button key={r.t} onClick={()=>open(r)}><small>{dated && new Date(r.t).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'})} {range(r.t)}</small><b data-tone={direction(r)}>{outcome(r)}</b></button>;
  };
  return <section className="rr panel"><header><h2>Recent rounds</h2><button disabled={!rows.length} onClick={()=>{setLimit(n=>Math.max(n,batchSize()));setArchive(true);setSelected(undefined);showSheet();}}>View all ›</button></header>
    {rows.length>0?<div className="rr-strip">{rows.slice(0,3).map(r=>tile(r))}</div>:!error&&<p>{finished?'No closed rounds available.':'Loading recent rounds…'}</p>}
    {error&&<small>Binance unavailable <button onClick={()=>setRetry(v=>v+1)}>Retry</button></small>}
    <dialog ref={panel} className={selected ? "rr-sheet" : "rr-sheet rr-archive"} aria-label={selected?'Round result':'Recent rounds'} onCancel={e=>{e.preventDefault();dismiss();}} onClose={()=>{setArchive(false);setSelected(undefined);}} onClick={e=>{if(e.target===panel.current)dismiss();}}>
      <div className="rr-inner"><span className="rr-handle"/><section className="panel rr-sheet-card"><header><h2>{selected?'Round result':'Recent rounds'}</h2><button aria-label="Close" onClick={dismiss}>×</button></header>
      {selected?<><small>BTC/USDT · {new Date(selected.t).toLocaleDateString()} · {range(selected.t)}</small>
      <h3 data-tone={refunded?'neutral':result}>{outcome(selected)} <small>{((selected.c-selected.o)/selected.o*100).toFixed(2)}%</small></h3>
      <CandleGraphic r={selected}/>
      <a href={api+'&startTime='+selected.t+'&endTime='+(selected.t+period-1)+'&limit=1'} target="_blank" rel="noreferrer">Verify candle on Binance <Arrow/></a>
      </>:<div ref={historyList} className="rr-list">{rows.map(r=>tile(r,true))}<div ref={sentinel}/>{error&&<button onClick={()=>setRetry(n=>n+1)}>Retry loading older rounds</button>}</div>}
      </section>
      {selected && participated && <section className="panel rr-sheet-card rr-position" aria-label="Your prediction">
        <h4>Your prediction</h4>
        <dl>
          <div><dt>Your side</dt><dd data-tone={side}><Arrow down={side==='Down'}/> {side}</dd></div>
          <div><dt>Amount entered</dt><dd>25.00 USDT</dd></div>
          <div><dt>{refunded?'Refund':'Payout'}</dt><dd>{refunded?'25.00':won?'47.50':'0.00'} USDT</dd></div>
          <div><dt>{refunded?'Net result':won?'Net profit':'Net loss'}</dt><dd data-tone={refunded?'neutral':won?'Up':'Down'}>{refunded?'0.00':won?'+22.50':'−25.00'} USDT</dd></div>
        </dl>
        <small>Demo settlement</small>
      </section>}
      {archive && selected && <button onClick={()=>setSelected(undefined)}>‹ All rounds</button>}
      </div>
    </dialog></section>;
}