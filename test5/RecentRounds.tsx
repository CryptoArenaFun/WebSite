import { useEffect, useRef, useState } from 'react';
import './recent-rounds.css';

type Candle = { t: number; o: number; h: number; l: number; c: number };
const period = 900000;
const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const range = (t: number) => time(t) + '–' + time(t + period);
const api = 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m';
const sample = [[59432.1,59503.44],[59432.1,59432.1],[59510,59432.1]];
function fallback(end: number): Candle[] {
  return sample.map(([o,c],i)=>({t:end-(i+1)*period,o,c,h:Math.max(o,c)+15,l:Math.min(o,c)-14}));
}
function direction(r: Candle) { return r.c===r.o?'Tied':r.c>r.o?'Up':'Down'; }
function Arrow({down=false}:{down?:boolean}) {
  return <svg aria-hidden="true" width=".85em" height=".85em" viewBox="0 0 16 16" style={{verticalAlign:'baseline',transform:down?'scaleY(-1)':undefined}} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 13 13 3M5 3h8v8"/></svg>;
}
function outcome(r: Candle, refund: boolean) { return refund?'— Refunded':r.c===r.o?'— Tied':<><Arrow down={r.c<r.o}/> {direction(r)}</>; }

function CandleGraphic({r}:{r:Candle}) {
  const y=(price:number)=>8+80*(r.h-price)/(r.h-r.l||1);
  const top=Math.min(y(r.o),y(r.c)), bottom=Math.max(y(r.o),y(r.c));
  return <svg viewBox="0 0 120 96" role="img" aria-label="15-minute candle" data-tone={direction(r)}>
    <path d="M40 8V88" stroke="currentColor" strokeWidth="2"/>
    <rect x="28" y={top} width="24" height={Math.max(1.5,bottom-top)} fill="currentColor"/>
    <path d={`M54 ${top} L80 23 H118 M54 ${bottom} L80 73 H118`} fill="none" stroke="#8794a5" strokeWidth="1" strokeDasharray="4 4"/>
  </svg>;
}

export function RecentRounds({start}:{start?:number}) {
  const end = start === undefined ? undefined : start*1000;
  const [data,setData] = useState<{end:number;rows:Candle[];live:boolean}>();
  const [retry,setRetry] = useState(0);
  const [selected,setSelected] = useState<Candle>();
  const [archive,setArchive] = useState(false);
  const panel = useRef<HTMLDialogElement>(null);
  const [detail,setDetail] = useState({live:false,kind:0});
  useEffect(()=>{
    if(end===undefined)return;
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),9000);
    let active=true;
    async function read(bound:number){
      try {
        const res=await fetch(api+'&endTime='+(bound-1)+'&limit=96',{signal:controller.signal});
        if(!res.ok)throw Error();
        const raw:unknown=await res.json();
        if(!Array.isArray(raw))throw Error();
        const rows:Candle[]=raw.map(v=>({t:+v[0],o:+v[1],h:+v[2],l:+v[3],c:+v[4]})).filter(r=>Object.values(r).every(Number.isFinite)&&r.o>0&&r.t+period<=bound).reverse();
        if(rows.length<3||rows[0].t!==bound-period)throw Error();
        if(active)setData({end:bound,rows,live:true});
      }catch{if(active)setData({end:bound,rows:fallback(bound),live:false});}
      finally{clearTimeout(timer);}
    }
    void read(end);
    return ()=>{active=false;controller.abort();clearTimeout(timer);};
  },[end,retry]);
  const rows=data?.end===end?data?.rows:undefined;
  const kind=(r:Candle)=>Math.max(0,data?.rows.findIndex(x=>x.t===r.t)??0);
  const open=(r:Candle)=>{setSelected(r);setDetail({live:!!data?.live,kind:kind(r)});if(!panel.current?.open)panel.current?.showModal();};
  const refunded=!!selected&&(detail.kind===1||selected.o===selected.c);
  const participated=detail.kind<3;
  const won=detail.kind===0;
  const result=selected?direction(selected):'';
  const side=won?result:result==='Up'?'Down':'Up';
  const tile=(r:Candle)=>{
    const refund=kind(r)===1||r.o===r.c;
    return <button key={r.t} onClick={()=>open(r)}><small>{range(r.t)}</small><b data-tone={refund?'neutral':direction(r)}>{outcome(r,refund)}</b></button>;
  };
  return <section className="rr panel"><header><h2>Recent rounds</h2><button disabled={!rows} onClick={()=>{setArchive(true);setSelected(undefined);panel.current?.showModal();}}>View all ›</button></header>
    {rows?<div className="rr-strip">{rows.slice(0,3).map(tile)}</div>:<p>Loading recent rounds…</p>}
    {rows&&!data?.live&&<small>Sample candles · Binance unavailable <button onClick={()=>setRetry(v=>v+1)}>Retry</button></small>}
    <dialog ref={panel} className="rr-sheet" onClose={()=>{setArchive(false);setSelected(undefined);}} onClick={e=>{if(e.target===panel.current)panel.current?.close();}}>
      <div className="rr-inner"><span className="rr-handle"/><header><h2>{selected?'Round result':'Recent rounds'}</h2><button aria-label="Close" onClick={()=>panel.current?.close()}>×</button></header>
      {selected?<><small>BTC/USDT · {range(selected.t)}</small>
      <h3 data-tone={refunded?'neutral':result}>{outcome(selected,refunded)} <small>{((selected.c-selected.o)/selected.o*100).toFixed(2)}%</small></h3>
      {refunded&&<p>{selected.c===selected.o?'Opening and closing prices matched.':'Only one side entered the sample pool.'}</p>}
      {participated && <section className="rr-position" aria-label="Your prediction">
        <h4>Your prediction</h4>
        <dl>
          <div><dt>Your side</dt><dd data-tone={refunded?'Up':side}><Arrow down={!refunded && side==='Down'}/> {refunded?'Up':side}</dd></div>
          <div><dt>Amount entered</dt><dd>25.00 USDT</dd></div>
          <div><dt>{refunded?'Refund':'Payout'}</dt><dd>{refunded?'25.00':won?'47.50':'0.00'} USDT</dd></div>
          <div><dt>{refunded?'Net result':won?'Net profit':'Net loss'}</dt><dd data-tone={refunded?'neutral':won?'Up':'Down'}>{refunded?'0.00':won?'+22.50':'−25.00'} USDT</dd></div>
        </dl>
      </section>}
      <div className="rr-chart"><CandleGraphic r={selected}/><div>{(selected.c>=selected.o?[['Close price',selected.c],['Lock price',selected.o]]:[['Lock price',selected.o],['Close price',selected.c]]).map(([label,v])=><p key={label}><small>{label}</small><strong>${fmt.format(Number(v))}</strong></p>)}</div><small>{detail.live?'Binance Spot':'Sample candle'} · 15m</small></div>
      <small>Demo settlement</small>
      {detail.live&&<a href={api+'&startTime='+selected.t+'&endTime='+(selected.t+period-1)+'&limit=1'} target="_blank" rel="noreferrer">Verify candle on Binance <Arrow/></a>}
      {archive&&<button onClick={()=>setSelected(undefined)}>‹ All rounds</button>}</>:<div className="rr-list">{rows?.map(tile)}</div>}</div>
    </dialog></section>;
}