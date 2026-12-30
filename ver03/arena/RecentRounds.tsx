import {game,desktopQuery,candlesURL} from '../catalog';
import {history as loadSeries,lineFor} from '../historyChart';
import {clock, date, detailZone, readZone, watchZone, utcCandle} from '../../ver02/localTime';
import {afterTap} from '../../src/fast/feedback';
import {usePractice} from '../../src/fast/practice';
import {memo, useSyncExternalStore, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {overlayHistory} from '../../src/fast/overlayHistory';
import {useSheet} from '../../src/fast/useSheet';
import {rowHeight,visibleRange} from '../../src/fast/geometry';
import '../../src/home/recent-rounds.css';

type Candle = { t: number; o: number; h: number; l: number; c: number };
const period = game.seconds*1000;
const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const accountPreview=(import.meta.env.MODE==='ver01' || import.meta.env.MODE==='ver02');
const range = (t: number) => clock(t) + '–' + clock(t + period);
const api = candlesURL;
function direction(r: Candle) { return r.c===r.o?'Tied':r.c>r.o?'Up':'Down'; }
function Arrow({down=false}:{down?:boolean}) {
  return <svg aria-hidden="true" width=".85em" height=".85em" viewBox="0 0 16 16" style={{verticalAlign:'baseline',transform:down?'scaleY(-1)':undefined}} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 13 13 3M5 3h8v8"/></svg>;
}
function outcome(r: Candle) { return r.c===r.o?'— Tied':<><Arrow down={r.c<r.o}/> {direction(r)}</>; }

async function pageBefore(bound:number,limit:number,signal:AbortSignal):Promise<Candle[]> {
  const response=await fetch(api+'&endTime='+(bound-1)+'&limit='+limit,{signal,cache:'no-store'});
  if(response.status===429 || response.status===418) throw response;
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


const batchSize=()=>Math.max(5,Math.ceil(window.innerHeight/rowHeight));
const Tile=memo(function Tile({r,dated,open,path}:{r:Candle;path?:string;dated?:boolean;open:(r:Candle)=>void}){
  useSyncExternalStore(watchZone,readZone);
  return <button onClick={e=>afterTap(e.currentTarget,()=>open(r))}><small>{dated && date(r.t)} {range(r.t)}</small><b data-tone={direction(r)}>{outcome(r)}</b>{path&&<svg className="spark" data-result-tone={direction(r)} width="84" height="36" aria-hidden="true" viewBox="0 0 300 100" preserveAspectRatio="none"><path d={path} fill="none" stroke="currentColor" strokeWidth="1.6" vectorEffect="non-scaling-stroke"/></svg>}</button>;
});

type ArchiveProps={rows:Candle[];open:(r:Candle)=>void;more:()=>void;error:boolean;loading:boolean;finished:boolean;
  saved:{current:number};retry:()=>void};
function Archive({rows,open,more,error,loading,finished,saved,retry}:ArchiveProps) {
  const viewport=useRef<HTMLDivElement>(null);
  const [offset,setOffset]=useState(saved.current);
  const [height,setHeight]=useState(0);
  const {first,last,above,below}=visibleRange(rows.length,offset,height);
  useLayoutEffect(()=>{
    const el=viewport.current!;
    let timer=0,frame=0;
    el.scrollTop=saved.current;
    const update=()=>{frame=0;setOffset(el.scrollTop);setHeight(el.clientHeight);};
    const observe=new ResizeObserver(()=>{
      if(accountPreview){
        // The right edge includes a gutter only on non-overlay scrollbars.
        const edge=el.offsetWidth-el.clientWidth-el.clientLeft;
        el.parentElement?.style.setProperty('--list-edge',edge+'px');
      }
      update();
    });
    observe.observe(el);update();
    const onScroll=()=>{
      saved.current=el.scrollTop;
      if(!frame)frame=requestAnimationFrame(update);
      el.dataset.scrolling='true';
      clearTimeout(timer);
      timer=window.setTimeout(()=>delete el.dataset.scrolling,450);
    };
    el.addEventListener('scroll',onScroll,{passive:true});
    return ()=>{observe.disconnect();el.removeEventListener('scroll',onScroll);clearTimeout(timer);cancelAnimationFrame(frame);};
  },[saved]);
  useEffect(()=>{
    if(height>0 && !finished && !error && !loading && rows.length*rowHeight<=offset+height+rowHeight)more();
  },[finished,error,loading,rows.length,offset,height,more]);
  return <div ref={viewport} className="rr-list" data-count={rows.length} tabIndex={0} aria-label="Round History" aria-busy={loading}>
    <div aria-hidden="true" style={{height:above}}/>
    {rows.slice(first,last).map(r=><Tile key={r.t} r={r} dated open={open}/>)}
    <div aria-hidden="true" style={{height:below}}/>
    {error && <button onClick={retry}>Retry loading older rounds</button>}
  </div>;
}

export const RecentRounds=memo(function RecentRounds({start}:{start?:number}){
  useSyncExternalStore(watchZone,readZone);
  const end=start===undefined?undefined:start*1000;
  const [rows,setRows]=useState<Candle[]>([]);
  const retry=useRef<()=>void>(()=>{});
  const [error,setError]=useState(false);
  const [selected,setSelected]=useState<Candle>();
  const [archive,setArchive]=useState(false);
  const [limit,setLimit]=useState(batchSize);
  const [finished,setFinished]=useState(false);
  const [kind,setKind]=useState(-1);
  const {panel,show,dismiss}=useSheet();
  const saved=useRef(0);
  const [loading,setLoading]=useState(true);
  const stage=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!selected && !archive)return;
    show();
    if(stage.current)stage.current.scrollTop=0;
  },[selected,archive,show]);
  const cursor=useRef<Candle[]>([]);
  const revision=useRef(end);
  useEffect(()=>{
    if(end===undefined)return;
    if(revision.current!==end){
      revision.current=end;cursor.current=[];saved.current=0;
      setRows([]);setFinished(false);setError(false);setLoading(true);setLimit(batchSize());
      if(limit!==batchSize())return;
    }
    const old=cursor.current;
    if(old.length>=limit)return;
    const bound=old.length?old[old.length-1].t:end;
    const count=Math.min(1000,limit-old.length);
    let active=true,done=false,failures=0,timer=0,notBefore=0;
    let pending:AbortController|undefined;
    const schedule=(delay:number)=>{
      window.clearTimeout(timer);
      timer=window.setTimeout(load,delay);
    };
    async function load(){
      if(!active||done||pending||document.hidden||!navigator.onLine)return;
      if(Date.now()<notBefore){schedule(notBefore-Date.now());return;}
      window.clearTimeout(timer);
      const request=new AbortController();
      pending=request;
      const timeout=window.setTimeout(()=>request.abort(),12000);
      setLoading(true);
      try{
        const batch=await pageBefore(bound,count,request.signal);
        if(!active||pending!==request)return;
        if(!old.length&&(!batch.length||(accountPreview&&batch[0].t!==bound-period)))throw Error('Missing recent rounds');
        done=true;
        cursor.current=[...old,...batch];
        setRows(cursor.current);setFinished(batch.length<count);setError(false);
      }catch(reason){
        if(!active||pending!==request)return;
        failures++;
        if(reason instanceof Response){
          const seconds=Number(reason.headers.get('Retry-After'));
          notBefore=Date.now()+(seconds>0?seconds:60)*1000;
        }
        if(failures>=2||notBefore)setError(true);
        schedule(Math.max(notBefore-Date.now(),Math.min(30000,1000*2**Math.min(failures-1,5))));
      }finally{
        window.clearTimeout(timeout);
        if(active&&pending===request){pending=undefined;setLoading(false);}
      }
    }
    const pause=()=>{
      window.clearTimeout(timer);
      pending?.abort();pending=undefined;
    };
    setError(false);
    retry.current=load;
    window.addEventListener('offline',pause);
    window.addEventListener('online',load);
    window.addEventListener('pageshow',load);
    document.addEventListener('visibilitychange',load);
    void load();
    return ()=>{
      active=false;pause();
      window.removeEventListener('offline',pause);
      window.removeEventListener('online',load);
      window.removeEventListener('pageshow',load);
      document.removeEventListener('visibilitychange',load);
    };
  },[end,limit]);
  const history=overlayHistory.current;
  const openList=()=>{
    saved.current=0;
    const reveal=()=>{setArchive(true);setSelected(undefined);};
    history?.overlay('rounds',reveal,dismiss);
    reveal();
  };
  const open=useCallback((r:Candle)=>{
    const position=cursor.current.indexOf(r);
    const reveal=()=>{setArchive(archive);setKind(position);setSelected(r);};
    history?.overlay('result',reveal,dismiss);
    reveal();
  },[archive,dismiss,history]);
  function reset(){
    if(panel.current?.open)return;
    history?.close(selected?'result':'rounds');
    setArchive(false);setSelected(undefined);
  }
  const [sparks,setSparks]=useState<Map<number,string|undefined>>(new Map());
  const latest=rows[0]?.t;
  useEffect(()=>{
    if(latest==null)return;
    const query=matchMedia(desktopQuery);
    let active=true;
    const refresh=async()=>{
      if(!query.matches||document.hidden)return;
      const recent=cursor.current.slice(0,3);
      if(!recent.length||recent[0].t!==latest)return;
      await loadSeries(latest-period*(recent.length-1),recent.length);
      if(active)setSparks(new Map(recent.map(c=>[c.t,lineFor(c.t,c.o,c.c)])));
    };
    void refresh();
    document.addEventListener('visibilitychange',refresh);
    query.addEventListener('change',refresh);
    return ()=>{active=false;query.removeEventListener('change',refresh);document.removeEventListener('visibilitychange',refresh)};
  },[latest]);
  const refunded=selected?.c===selected?.o;
  const book=usePractice();
  const pick=selected && book?.position(selected.t);
  const participated=accountPreview ? !!pick : kind===0||kind===1;
  const side=pick?.side??(kind===0?'Up':'Down');
  const result=selected?direction(selected):'';
  const won=side===result;

  return <section className="rr panel"><header><h2>Recent rounds</h2><button disabled={!rows.length} onClick={e=>afterTap(e.currentTarget,openList)}>View all ›</button></header>
    {rows.length>0?<div className="rr-strip">{rows.slice(0,3).map(r=><Tile path={sparks.get(r.t)} r={r} key={r.t} open={open}/>)}</div>:!error&&<p>{finished?'No closed rounds available.':'Loading recent rounds…'}</p>}
    {error&&<small>Binance unavailable <button onClick={()=>retry.current()}>Retry</button></small>}
    <dialog ref={panel} className={selected ? 'rr-sheet':'rr-sheet rr-archive'} aria-label={selected?'Round result':'Recent rounds'} onClose={reset}>
      {(archive||selected) && <div className="rr-inner">
        <div className="rr-grip"><span className="rr-handle"/></div>
        <section className="panel rr-sheet-card">
          <header><h2>{selected?'Round result':'Recent rounds'}</h2><button aria-label="Close" onClick={dismiss}>{accountPreview ? 'Close' : '×'}</button></header>
          {selected?<div className="rr-scroll" ref={stage}>
      <small>BTC/USDT · {date(selected.t)} · {range(selected.t)} Local ({detailZone(selected.t,selected.t+period)})</small>
      <h3 data-tone={refunded?'neutral':result}>{outcome(selected)} <small>{((selected.c-selected.o)/selected.o*100).toFixed(2)}%</small></h3>
      <CandleGraphic r={selected}/>
      <small>{utcCandle(selected.t,selected.t+period)} UTC</small>
      <a href={api+'&startTime='+selected.t+'&endTime='+(selected.t+period-1)+'&limit=1'} target="_blank" rel="noreferrer">Verify candle on Binance <Arrow/></a>
      {participated && <section className="rr-position" aria-label="Your prediction">
        <h4>Your prediction</h4>
        <dl>
          <div><dt>Your side</dt><dd data-tone={side}><Arrow down={side==='Down'}/> {side}</dd></div>
          <div><dt>Amount entered</dt><dd>{pick?fmt.format(pick.entry/100):'25.00'} USDT</dd></div>
          <div><dt>{refunded?'Refund':'Payout'}</dt><dd>{pick?fmt.format((pick.entry+pick.pl)/100):refunded?'25.00':won?'47.50':'0.00'} USDT</dd></div>
          <div><dt>{refunded?'Net result':won?'Net profit':'Net loss'}</dt><dd data-tone={refunded?'neutral':won?'Up':'Down'}>{pick?(pick.pl>0?'+':'')+fmt.format(pick.pl/100):refunded?'0.00':won?'+22.50':'−25.00'} USDT</dd></div>
        </dl>
        <small>{pick?(pick.manual?'Practice entry':'Example pick'):'Demo settlement'}</small>
      </section>}

          {archive && <button className="rr-back" onClick={e=>afterTap(e.currentTarget,()=>history?history.back():setSelected(undefined))}>‹ All rounds</button>}
          </div>:<Archive rows={rows} open={open} saved={saved} loading={loading || rows.length<limit} error={error} finished={finished}
            more={()=>setLimit(rows.length+batchSize())} retry={()=>retry.current()}/>}
        </section>
      </div>}
    </dialog>
  </section>;
});
