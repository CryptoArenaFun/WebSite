import {game,network,desktopQuery} from '../catalog';
import {Maximize2,Minimize2,Clock3,ArrowRight,ChartPie,ShieldCheck,Check} from 'lucide-react';
import {clock, date, readZone, watchZone} from '../../ver02/localTime';
import {practice,usePractice} from '../../src/fast/practice';
import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createRoot } from 'react-dom/client';
import { startRoundClock } from '../../src/home/round-clock';
import type { LiveView } from './live-chart';
import { startLiveChart, type Quote } from './live-chart';
import { bindChartLabels } from '../../ver02/arena/chartLabels';
import { useAmountPicker } from '../../ver02/arena/useAmountPicker';
import { RollingPrice } from '../../ver02/arena/RollingPrice';
import { overlayHistory } from '../../src/fast/overlayHistory';
import { RecentRounds } from './RecentRounds';
import { afterTap, warmup } from '../../src/fast/feedback';
import { WalletButton } from '../../test/WalletButton';
import { useFunds, formatUnits } from '../../test/balance';
import type { Account } from '../../test/providers';
import '@fontsource-variable/inter/wght.css';
import '../../src/home/style.css';
import '../../test/wallet.css';
import '../../src/theme2/tap.css';
import '../../test/preview.css';
import '../../src/fast/fast.css';
import '../../ver02/arena/entry.css';
import './desktop.css';

type Result = {id:number; status:string; claim?:string};
type Preview = NonNullable<ReturnType<typeof usePractice>> & {lastResult?:Result};

const interval = game.seconds;
const desk=matchMedia(desktopQuery);
function watchDesk(fn:()=>void){desk.addEventListener('change',fn);return ()=>desk.removeEventListener('change',fn)}
const isDesk=()=>desk.matches;

const accountPreview = (import.meta.env.MODE === 'ver01' || import.meta.env.MODE === 'ver02');
const haptics = new URLSearchParams(location.search).get('haptics')==='1';
const usd = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const ticks = new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const percent = new Intl.NumberFormat('en-US',{style:'percent',minimumFractionDigits:2,maximumFractionDigits:2,signDisplay:'exceptZero'});
const time = (t:number) => clock(t*1000);
const money = (value?:number) => value === undefined ? '—' : usd.format(value);
const asset = (name:string) => __INLINE_ICONS__[name];
function Icon({name, className = ''}: {name: string; className?: string}) { return <img className={'icon ' + className} src={asset(name)} alt="" aria-hidden="true"/>; }
function DirectionArrow({direction}: {direction: 'UP' | 'DOWN'}) {
  const up = direction === 'UP';
  return <svg className="icon" aria-hidden="true" focusable="false" width={up ? 36.9655 : 38.069} height={36.9655} viewBox={up ? '0 0 36.9655 36.9655' : '0 0 38.069 36.9655'} preserveAspectRatio="none" overflow="visible" fill="none">
    <path d={up ? 'M2.48276 34.4828L34.4828 2.48276M34.4828 23.4483V2.48276H14.6207' : 'M2.48276 2.48276L35.5862 34.4828M35.5862 12.4138V34.4828H14.6207'} stroke="currentColor" strokeWidth={4.96552} strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

// Only the two counters subscribe to seconds. The page observes round boundaries.
let second: number | undefined;
let offset = 0;
let retrySync: (() => void) | undefined;
const clockFailed = () => retrySync !== undefined;
function retryClock() {
  const retry = retrySync;
  if (!retry || second !== undefined) return;
  retrySync = undefined;
  for (const listener of listeners) listener();
  retry();
}
const listeners = new Set<() => void>();
function subscribe(listener:()=>void) {
  listeners.add(listener);
  return () => {listeners.delete(listener);};
}
const round = () => second === undefined ? undefined : Math.floor(second/interval)*interval;
// Match the account settlement grace period before requesting a closed candle.
const historyStart = () => second === undefined ? undefined : Math.floor((second-3)/interval)*interval;
const left = () => second === undefined ? undefined : interval-second%interval;
function Countdown() {
  const remaining = useSyncExternalStore(subscribe,left);
  return <div className="round-timer"><span className="dial desk-only" aria-hidden="true" style={{background:'conic-gradient(#74bdff '+((remaining??0)*100/interval)+'%,#30485d 0)'}}><Clock3 size={24}/></span><span>Round Ends In</span><div className="countdown"><strong><RollingPrice value={remaining === undefined ? undefined : Math.floor(remaining / 60)} fractionDigits={0} minimumIntegerDigits={2} flash={false}/><small>MIN</small></strong><strong><RollingPrice value={remaining === undefined ? undefined : remaining % 60} fractionDigits={0} minimumIntegerDigits={2} flash={false}/><small>SECS</small></strong></div></div>;
}
function Timing({nextRound,entryStatus}:{nextRound:string;entryStatus?:string}) {
  const remaining = useSyncExternalStore(subscribe,left);
  return <div className="timing"><div><span>NEXT ROUND{entryStatus && ` · ${entryStatus}`}</span><strong>{nextRound}</strong></div><div><span>{entryStatus==='CANCELED' ? 'NEXT WINDOW IN' : entryStatus==='ENTERED' ? 'STARTS IN' : 'ENTRY CLOSES IN'}</span><div><strong>{remaining === undefined ? '—' : String(Math.floor(remaining / 60)).padStart(2,'0') + ':' + String(remaining % 60).padStart(2,'0')}</strong><small>min : sec</small></div></div></div>;
}
type Round = {start?:number;participant?:string;onLive:(round?:number)=>void};
const Market = memo(function Market({start,participant,onLive}:Round) {
  useSyncExternalStore(watchZone,readZone);
  const unavailable = useSyncExternalStore(subscribe,clockFailed);
  const mode = useRef<LiveView>('round');
  const [view,setView] = useState<LiveView>('round');
  const [flash,setFlash] = useState(0);
  const [attempt,setAttempt] = useState(0);
  const host = useRef<HTMLDivElement>(null), badge = useRef<HTMLSpanElement>(null), point = useRef<HTMLSpanElement>(null), target = useRef<HTMLSpanElement>(null);
  const priceAxis = useRef<HTMLDivElement>(null), timeAxis = useRef<HTMLDivElement>(null);
  const [latestQuote,setQuote] = useState<Quote>();
  const [connection,setConnection] = useState<{start:number;status:string}>();
  const quote = latestQuote?.start === start ? latestQuote : undefined;
  useEffect(()=>{
    if(quote)practice.current?.observe(quote.start*1000,quote.target,quote.price);
  },[quote]);
  const status = connection?.start === start ? connection?.status ?? 'Connecting' : 'Connecting';
  // Only the feed can confirm a live trade. A missed browser online event
  // must not keep the form locked after the feed itself has recovered.
  const feedStatus = status === 'Waiting' ? 'Reconnecting' : quote ? status : status === 'Live' ? 'Connecting' : status;
  const feedLabel = unavailable ? 'Unavailable' : feedStatus === 'Live' ? 'Binance · Live' : feedStatus === 'Chart unavailable' ? 'Unavailable' : feedStatus;
  const chartLoading = !quote || feedStatus !== 'Live';
  const loadingLabel = feedStatus === 'Reconnecting' ? 'Reconnecting' : feedStatus === 'Chart unavailable' ? 'Chart unavailable' : 'Connecting';
  // Use the round ID, so a valid quote from the previous candle can never
  // enable a new prediction. Viewing an existing entry remains available.
  const liveRound = chartLoading ? undefined : start;
  useLayoutEffect(()=>onLive(liveRound),[onLive,liveRound]);
  const retryHistory = !quote && navigator.onLine && status === 'Reconnecting';
  const change = quote ? (quote.price - quote.target) / quote.target : undefined;
  useLayoutEffect(() => {
    if (start === undefined || !host.current || !badge.current || !point.current || !target.current || !priceAxis.current || !timeAxis.current) return;
    const elements = {
      host:host.current, badge:badge.current, point:point.current,
      targetLabel:target.current, priceAxis:priceAxis.current,
      // Leave the shared local-time renderer with no ticks to update.
      timeAxis:document.createElement('div')
    };
    const stop = startLiveChart(start,elements,setQuote,status=>setConnection({start,status}),
      mode,() => performance.now() + offset);
    const unbind = bindChartLabels(start,timeAxis.current,priceAxis.current,badge.current);
    // Offscreen the renderer pauses painting, including its Live callback.
    // A validated trade may resume while the phone still shows only the form.
    const canvas = elements.host.querySelector('canvas');
    const syncOffscreen = () => {
      if (canvas?.dataset.inView === 'false' && canvas.dataset.feedState === 'Live') {
        setConnection({start,status:'Live'});
      }
    };
    const stream = new MutationObserver(syncOffscreen);
    if (canvas) stream.observe(canvas,{attributes:true,attributeFilter:['data-feed-state']});
    return () => {stream.disconnect();stop();unbind();};
  },[start,attempt]);
  const toggle = () => {
    if (unavailable) return retryClock();
    // A cold history failure has no verified open. Once the first quote
    // exists only the original feed may reconnect and validate that open.
    if (retryHistory) return setAttempt(n => n+1);
    mode.current = mode.current === 'round' ? 'detail' : 'round';
    setView(mode.current);
    setFlash(v => v+1);
  };
  const large=useSyncExternalStore(watchDesk,isDesk);
  return <section className="overview panel" aria-label="Current Bitcoin round">
      <div className="market">
        <Icon name="BitcoinBadge" className="bitcoin"/>
        <div className="market-title"><h1>{game.title}</h1><p title="Current round · Local time"><svg className="round-lock" viewBox="0 0 16 16" role="img" aria-label="Entry closed" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round"><rect x="1.6" y="6.8" width="12.8" height="8.3" rx="1.7"/><path d="M4.6 6.8V4.5a3.4 3.4 0 0 1 6.8 0v2.3"/><circle cx="8" cy="10.9" r=".85" fill="currentColor" stroke="none"/></svg>{large && 'Current · '}{start === undefined ? '—' : `${time(start)}–${time(start + interval)}`}{accountPreview ? ' · Local'+(participant?' · '+participant:'') : ' Round'}</p></div>
        {!large && <span className="change" data-negative={change !== undefined && change < 0}><Icon name={change !== undefined && change < 0 ? "DownRightArrow" : "UpRightArrow"}/>{change === undefined ? '—' : percent.format(change)}</span>}
        <span className="feed" data-live={feedStatus === 'Live'} role="status" aria-label="Binance market data"><Icon name="LiveGreenDot"/>{feedLabel}</span>
        {large&&<button type="button" className="zoom" aria-label={unavailable||retryHistory?'Retry market data':view==='round'?'Zoom to last 10 seconds':'Show entire round'} onClick={toggle}>{view==='round'?<Maximize2 size={16}/>:<Minimize2 size={16}/>}</button>}
      </div>
      <div className="plot" data-clock-error={unavailable || undefined} data-chart-view={view} data-chart-loading={chartLoading} data-chart-stale={!!quote && feedStatus !== 'Live'}>
        <div className="chart-grid" aria-hidden="true"><Icon name="FaintChartGrid"/></div>
        <div className="chart" ref={host}>
          <div className="chart-loading" data-show={chartLoading} aria-hidden="true">
            <div className="chart-loading-line"/>
            {unavailable ? <div className="chart-loading-label">Binance time unavailable · <span>Retry</span></div> :
              <div className="chart-loading-label">{loadingLabel}{retryHistory ? <> · <span className="retry-history">Retry</span></> : loadingLabel !== 'Chart unavailable' && <span className="chart-loading-dots"><span>.</span><span>.</span><span>.</span></span>}</div>}
          </div>
        </div><div className="axis-frame" aria-hidden="true"/>
        <div className="price-axis" ref={priceAxis} aria-hidden="true">{[0,1,2,3].map(i => <span key={i} hidden/>)}</div>
        <div className="time-axis" title="Local time" ref={timeAxis} aria-hidden="true">{[0,1,2].map(i => <span key={i} hidden/>)}</div>
        <span className="target-label" aria-hidden="true" ref={target}>Target</span><span className="price-point" ref={point} aria-hidden="true"/>
        <span className="price-badge" ref={badge} aria-hidden="true">{quote ? ticks.format(quote.price) : '—'}</span>
        <button className="chart-action" type="button" aria-label={unavailable ? 'Binance time unavailable. Retry' : retryHistory ? 'Binance prices unavailable. Retry' : view === 'round' ? 'Full round chart (local time). Tap for ten-second detail.' : 'Ten-second detail (local time). Tap for full round.'} onClick={toggle}/>
        {flash > 0 && <span className="chart-switch-flash" key={flash} aria-hidden="true"/>}
      </div>
      <div className="metrics">
        <div><span>Price To Beat</span><strong title={quote ? game.source+' '+game.symbol+' '+game.candle+' Open · ' + date(quote.start*1000)+' '+time(quote.start)+' Local' + ' · ' + quote.targetOpen : undefined}>{money(quote?.target)}</strong></div>
        <div className="current-metric"><span>{large&&quote&&feedStatus!=='Live'?'Last Price':'Current Price'}</span><strong><RollingPrice value={quote?.price} currency/>{large&&<span className="change" data-negative={change !== undefined && change < 0}><Icon name={change !== undefined && change < 0 ? "DownRightArrow" : "UpRightArrow"}/>{change === undefined ? '—' : percent.format(change)}</span>}</strong></div>
        <Countdown/>
      </div>
    </section>;
});

const wide = matchMedia('(min-width:960px)');
function watchLayout(update: () => void) {
  wide.addEventListener('change',update);
  return () => wide.removeEventListener('change',update);
}
const wideScreen = () => wide.matches;

// On shortened charts the badge is still full size. The chart writes both
// coordinates in pixels relative to the same origin. Read only inline values
// on a price update to avoid forcing layout in the chart's paint loop.
function watchCompactTicks(shell: HTMLElement) {
  const badge = shell.querySelector<HTMLElement>('.price-badge')!;
  const axis = shell.querySelector<HTMLElement>('.price-axis')!;
  const ticks = Array.from(axis.querySelectorAll('span'));
  const gap = (badge.offsetHeight + parseFloat(getComputedStyle(axis).lineHeight)) / 2 + 2;
  const update = () => {
    const priceY = parseFloat(badge.style.translate.split(' ')[1]);
    for (const tick of ticks) {
      tick.toggleAttribute('data-near-badge', Math.abs(parseFloat(tick.style.top) - priceY) < gap);
    }
  };
  const observer = new MutationObserver(update);
  observer.observe(badge, {attributes:true,attributeFilter:['style']});
  observer.observe(axis, {attributes:true,attributeFilter:['style'],subtree:true});
  update();
  return () => {
    observer.disconnect();
    for (const tick of ticks) tick.removeAttribute('data-near-badge');
  };
}

// Measure at the document origin. Using the scrolled field position would
// make the chart grow and shrink under a finger as the page scrolls.
function fitShortPortrait(field: HTMLElement) {
  const shell = field.closest<HTMLElement>('.shell')!;
  const dock = shell.querySelector<HTMLElement>('.predict-dock')!;
  const chart = shell.querySelector<HTMLElement>('.chart')!;
  const phone = matchMedia('(width < 600px) and (orientation: portrait)');
  let trim = 0, frame = 0;
  let stopTicks: (() => void) | undefined;
  const fit = () => {
    frame = 0;
    // The amount picker owns scrolling and viewport changes while editing.
    if (shell.dataset.amountEditing || document.body.hasAttribute('data-panel')) return;
    let needed = 0, inline = false;
    // Measure from the uncompressed layout on every resize. Include the
    // existing canvas reduction so a previous fit cannot hide a collision.
    shell.removeAttribute('data-compact');
    shell.style.removeProperty('--gap-cut');
    if (phone.matches) {
      const fieldBottom = () => field.getBoundingClientRect().bottom + window.scrollY + trim;
      const available = window.innerHeight - dock.getBoundingClientRect().height - 6;
      const bottom = fieldBottom();
      needed = Math.max(0, bottom - available);
      if (needed) {
        const chartHeight = chart.getBoundingClientRect().height + trim;
        const maxTrim = Math.max(0, Math.floor(chartHeight - 64));
        // Take up to 4rem from the chart first, then ease the gaps down
        // together before using the last part of the readable chart.
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const firstTrim = Math.min(maxTrim, 4 * rem);
        if (needed > firstTrim) {
          shell.toggleAttribute('data-compact', true);
          const savings = bottom - fieldBottom();
          if (savings > 0) {
            const fraction = Math.min(1, (needed - firstTrim) / savings);
            shell.style.setProperty('--gap-cut', fraction + 'rem');
            needed -= fraction * savings;
          }
        }
        // Round only once, after spending the fractional space between rows.
        needed = Math.ceil(needed);
        // In a split window, let the action scroll with the form.
        if (needed > maxTrim) {
          needed = 0;
          inline = true;
          shell.removeAttribute('data-compact');
          shell.style.removeProperty('--gap-cut');
        }
      }
    }
    if (trim !== needed) {
      stopTicks?.();
      stopTicks = needed ? watchCompactTicks(shell) : undefined;
      trim = needed;
      if (trim) shell.style.setProperty('--chart-trim', trim + 'px');
      else shell.style.removeProperty('--chart-trim');
      shell.toggleAttribute('data-short', trim > 0);
    }
    shell.toggleAttribute('data-inline-action', inline);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(fit); };
  const sizes = new ResizeObserver(schedule);
  for (const target of [document.body, dock, field]) sizes.observe(target);
  const state = new MutationObserver(schedule);
  state.observe(shell, {attributes:true,attributeFilter:['data-amount-editing']});
  state.observe(document.body, {attributes:true,attributeFilter:['data-panel']});
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('resize', schedule);
  fit();
  return () => {
    cancelAnimationFrame(frame);
    stopTicks?.();
    sizes.disconnect();
    state.disconnect();
    window.removeEventListener('resize', schedule);
    window.visualViewport?.removeEventListener('resize', schedule);
  };
}

export function App() {
  const start = useSyncExternalStore(subscribe,round);
  useSyncExternalStore(watchZone,readZone);
  const unavailable = useSyncExternalStore(subscribe,clockFailed);
  const [liveRound,setLiveRound] = useState<number>();
  const recent = useSyncExternalStore(subscribe,accountPreview?historyStart:round);
  const {percentOpen,setPercentOpen,amountField,amountInput,percentPicker,payoutBox,captureAmountOrigin,openAmountPicker} = useAmountPicker();
  useLayoutEffect(() => {
    if (amountField.current) return fitShortPortrait(amountField.current);
  }, [amountField]);
  const params = new URLSearchParams(window.location.search);
  const funded = params.get('pool') !== 'awaiting';
  const [selectedSide,setSide] = useState<'UP'|'DOWN'>(funded ? 'UP' : 'DOWN');
  const [amount,setAmount] = useState('25.00');
  const [account,setAccount] = useState<Account|null>(null);
  const {funds,refresh} = useFunds(account?.address);
  const known = funds && funds !== 'error' ? funds : undefined;
  const book = usePractice() as Preview|undefined;
  const current = start === undefined ? undefined : book?.entryAt(start*1000);
  const queued = start === undefined ? undefined : book?.entryAt((start+interval)*1000);
  const result = book?.lastResult;
  const canceled = result?.status==='Canceled' && result.id===queued?.id;
  const ready = book?.ready && start !== undefined;
  const participant = current && result?.status==='Canceled' && result.id===current.id ? 'Canceled' : current ? `Entered ${current.side} ${ticks.format(current.entry/100)} USDT` : ready ? 'Not entered' : undefined;
  const side = queued ? (queued.side==='Up' ? 'UP' : 'DOWN') : selectedSide;
  const availableBalance = book ? (book.ready ? book.balance()/100 : 0) : known ? Number(known.usdt / 10n**BigInt(network.decimals-2)) / 100 : 0;
  const availableText = book ? (book.ready ? ticks.format(availableBalance) : '—') : known ? formatUnits(known.usdt,2) : '—';
  const desktop = useSyncExternalStore(watchLayout,wideScreen);
  const large=useSyncExternalStore(watchDesk,isDesk);
  const [poolPreference,setPoolPreference] = useState<boolean>();
  const expanded = poolPreference ?? !desktop;
  const [dialog,setDialog] = useState<'help'|'notifications'|'payout'|'profit'|'pool'|null>(null);
  const info = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const pointerOpen = useRef(false);
  function openInfo(topic:NonNullable<typeof dialog>,event:React.MouseEvent<HTMLButtonElement>){
    const button = event.currentTarget;
    const pointer = event.detail > 0;
    const show=()=>{opener.current=button;pointerOpen.current=pointer;setDialog(topic);};
    const open=()=>{
      overlayHistory.current?.overlay('info',show,()=>setDialog(null));
      show();
    };
    if (topic === 'notifications') open();
    else afterTap(button,open);
  }
  const nextRound = start === undefined ? '—' : time(start + interval) + '–' + time(start + 2 * interval);
  const stake = queued ? queued.entry/100 : Number(amount);
  const precise = /^(?:[0-9]+(?:[.][0-9]{0,2})?|[.][0-9]{1,2})$/.test(amount);
  // Reject ambiguous guest amounts before conversion can change a cent.
  const [whole,fraction=''] = amount.split('.');
  const exact = (whole.replace(/^0+/, '') || '0') + '.' + fraction.padEnd(2,'0');
  const canonical = exact.replace(/0+$/, '').replace(/[.]$/, '');
  const representable = Number.isSafeInteger(Math.round(stake*100)+game.pools.up+game.pools.down) &&
    stake.toFixed(2) === exact && String(stake) === canonical;
  const error = queued ? '' : !precise || stake<.01 ? 'Enter a positive amount with up to two decimals.' :
    book?.ready && stake>availableBalance ? 'Not enough practice USDT.' :
    !representable ? 'Enter a smaller amount to preserve exact cents.' : '';
  const valid = !error;
  const upPool = funded ? game.pools.up/100 : 25, downPool = funded ? game.pools.down/100 : 0;
  // The installed practice book also prices guest entries before activation.
  // Round once in pool(), exactly as review and settlement do.
  const entryCents = queued?.entry ?? Math.round(stake*100);
  const payoutCents = funded && valid && !canceled ? practice.current?.payout(side,entryCents) : undefined;
  function choose(next:'UP'|'DOWN') {
    if(side===next)return;
    setSide(next);
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
      if(haptics)navigator.vibrate?.(8);
      payoutBox.current?.querySelectorAll('strong').forEach(el=>{
        el.getAnimations().forEach(animation=>animation.cancel());
        el.animate([{opacity:.75},{opacity:1}],{duration:120});
      });
    }
  }
  useEffect(()=>{if(queued)setPercentOpen(false);},[queued,setPercentOpen]);
  const payoutMultiplier = payoutCents === undefined ? undefined : payoutCents / entryCents;
  useEffect(()=>{if(!dialog)overlayHistory.current?.close('info');},[dialog]);
  useLayoutEffect(() => {
    const panel = info.current;
    if (!dialog || !panel) return;
    const trigger = opener.current;
    // The top layer also isolates the toolbar in the account shadow root.
    panel.toggleAttribute('data-pointer-open',pointerOpen.current);
    panel.showModal();
    panel.querySelector('button')?.focus({preventScroll:true});
    return () => {
      panel.close();
      if (trigger?.isConnected) trigger.focus({preventScroll:true});
    };
  },[dialog]);
  const networkNote=result && result.id!==queued?.id ?
        <button className="network-note result-link" data-result={result.id} aria-live="polite">
          Practice #{result.id} · {result.status} · {result.claim==='Claimable' ? result.status==='Tied'?'View refund':'Claim' : 'View details'} ›
        </button> :
        <p className="network-note">{large&&<ShieldCheck size={16}/>}{book || large ? 'Practice funds only · No wallet required' : 'Network fee is shown in your wallet.'}</p>;
  const poolDetails=<div id="pool-details" aria-hidden={dialog==='pool' ? false : !expanded} className="pool-details"><hr/><p>Next round · {nextRound}</p><div className="pool-balance-card">
          <div className="pool-balance-total"><span>Total pool</span><strong>{(upPool + downPool).toFixed(2)} USDT</strong></div>
          <div className="pool-balance-track" aria-hidden="true">
            <span className="pool-balance-up" style={{width: (upPool + downPool > 0 ? upPool / (upPool + downPool) * 100 : 0) + '%'}}/>
            <span className="pool-balance-down" style={{width: (upPool + downPool > 0 ? downPool / (upPool + downPool) * 100 : 0) + '%'}}/>
          </div>
          <div className="pool-balance-labels"><span className="pool-balance-up-label">UP {upPool.toFixed(2)} USDT</span><span className="pool-balance-down-label">DOWN {downPool.toFixed(2)} USDT</span></div>
        </div><p>{queued ? `${canceled ? 'Refunded' : 'Excludes your confirmed'} ${stake.toFixed(2)} USDT entry.` : `Excludes your unconfirmed ${valid ? stake : 0} USDT entry.`}</p><hr/><div><span>Standard game fee</span><span>{game.pools.feePercent}% of total pool</span></div><div className="refund"><span>Canceled / tied round</span><span>100% refund · 0% fee</span></div><hr/><p>If you win, your payout will never be less than your entry amount.</p></div>;
  return <main className="shell" data-version="ver03" data-game={game.id} data-chain={network.id}>
    <header className="header">
      <a className="brand" href="/"><Icon name="CryptoArenaLogo"/><span>Crypto<b>Arena</b></span></a>
      <button className="notifications" aria-label="Notifications" onClick={e=>openInfo('notifications',e)}><Icon name="Notifications"/></button>
      <WalletButton account={account} setAccount={setAccount} funds={funds} refresh={refresh}/>
    </header>
    <Market start={start} participant={participant} onLive={setLiveRound}/>
    <section className="prediction panel">
      <div className="section-title"><h2>{large&&queued?'Your Next Round':'Predict the Next Round'}</h2><button className="help-link" onClick={e=>openInfo('help',e)}><Icon name="PoolInfoIcon"/>How it works</button></div>
      <Timing nextRound={nextRound} entryStatus={canceled?'CANCELED':queued?'ENTERED':ready?'NOT ENTERED':undefined}/>
      {queued ? <div className="choices" role="status">
        <div className={side.toLowerCase()}><b><DirectionArrow direction={side}/>{queued.side}</b><span>Your prediction</span></div>
        <div><b>#{queued.id}</b><span>{canceled?'Entry refunded':'Entry confirmed'}</span></div>
      </div> : <div className="choices">{(['UP','DOWN'] as const).map(s => <button key={s} className={s.toLowerCase()} aria-pressed={side === s} onClick={() => choose(s)}><b><DirectionArrow direction={s}/>{s === 'UP' ? 'Up' : 'Down'}<i aria-hidden="true"/>{large&&side===s&&<Check className="choice-check" size={16}/>}</b><span>{s === 'UP' ? 'Above' : 'Below'} opening price</span></button>)}</div>}
      <div className="entry" dir="ltr" onPointerDownCapture={event => {if (!queued && event.target instanceof Element && event.target.closest('.amount-input,label[for="amount"]')) captureAmountOrigin();}}>
        <div className="amount-label"><label htmlFor="amount">Amount</label><span>{book ? 'Practice' : 'Available'}: {availableText} USDT</span></div>
        <div className="amount-control" data-open={percentOpen}>
        <div className="amount-input" ref={amountField} onClick={() => {if(queued)return;openAmountPicker();if (document.activeElement !== amountInput.current) amountInput.current?.focus({preventScroll:true});}}>
          <input ref={amountInput} id="amount" autoComplete="off" inputMode="decimal" type="number" min="0.01" max={!queued && (book || known) ? availableBalance : undefined} step="0.01" value={queued ? stake.toFixed(2) : amount} disabled={!!queued} onFocus={queued ? undefined : openAmountPicker} onChange={e => setAmount(e.target.value)} aria-invalid={!valid} aria-describedby={error?'amount-error':queued?undefined:'amount-help'} aria-controls="amount-percent-picker"/>
          <span className="amount-currency">{large&&<i aria-hidden="true">₮</i>}{network.currency}</span>
        </div>
        <span hidden id="amount-help">{percentOpen?'Percentage controls are open below.':'Focus to choose a percentage of the available balance.'}</span>
        <div className="percent-disclosure" data-open={percentOpen} inert={!percentOpen} aria-hidden={!percentOpen}>
          <div className="percent-disclosure-clip">
        <div ref={percentPicker} id="amount-percent-picker" className="percent-picker" role="group" aria-label={book ? "Select a percentage of your practice balance" : "Select a percentage of your wallet balance"}>
          <div className="percent-picker-heading"><span>{book ? 'Practice balance' : 'Wallet balance'}</span><strong>{availableText} USDT</strong>
            {accountPreview && <button className="amount-close" type="button" onClick={e=>afterTap(e.currentTarget,()=>{amountInput.current?.blur();setPercentOpen(false);})}>Close</button>}
          </div>
          <label className="percent-range-label" htmlFor="amount-percent-range"><span>Select percentage</span><strong>{Number.isFinite(stake) && availableBalance > 0 && stake >= 0 && stake <= availableBalance ? Number((stake / availableBalance * 100).toFixed(2)) : '—'}%</strong></label>
          <input id="amount-percent-range" className="percent-range" type="range" min="0" max="100" step="1" dir="ltr" disabled={!availableBalance} value={Math.round(availableBalance && Number.isFinite(stake) ? Math.max(0,Math.min(100,stake / availableBalance * 100)) : 0)} onChange={e => setAmount((availableBalance * Number(e.target.value) / 100).toFixed(2))}/>
          <div className="percent-picker-presets">{[25,50,75,100].map(p => <button type="button" key={p} disabled={!availableBalance} onClick={e => {setAmount((availableBalance * p / 100).toFixed(2));afterTap(e.currentTarget,()=>{amountInput.current?.blur();setPercentOpen(false);});}}>{p === 100 ? 'Max' : p + '%'}</button>)}</div>
        </div>
          </div>
        </div>
        </div>
      </div>
      {error && <p id="amount-error" role="status">{error}</p>}
      <div ref={payoutBox} className="payout box" data-side={side} data-funded={funded}>
        <div className="payout-row payout-with-multiplier"><span className="estimate-label"><button type="button" className="help-link estimate-info" aria-haspopup="dialog" aria-label="About estimated payout if you win" onClick={e=>openInfo('payout',e)}><Icon name="PoolInfoIcon"/><span>Estimated payout if you win</span></button>{payoutMultiplier !== undefined && <span className="payout-multiplier" aria-label={payoutMultiplier.toFixed(2) + ' times your entry amount'}>×{payoutMultiplier.toFixed(2)}</span>}</span><strong>{payoutCents === undefined ? '—' : (payoutCents/100).toFixed(2) + ' USDT'}</strong></div>
        <hr/>{funded ? <div className="payout-row"><span className="estimate-label"><button type="button" className="help-link estimate-info" aria-haspopup="dialog" aria-label="About estimated profit" onClick={e=>openInfo('profit',e)}><Icon name="PoolInfoIcon"/>Estimated profit</button></span><strong className="profit">{payoutCents === undefined ? '—' : '+' + ((payoutCents-entryCents)/100).toFixed(2) + ' USDT'}</strong></div> : <><h3>Waiting for the opposite side</h3><p>Both sides need funds for the round to run.</p></>}
      </div>
      {!funded && <p className="payout-note"><Icon name="PoolInfoIcon"/>Payout appears once both sides have funds.</p>}
      <div className="pool box" data-expanded={accountPreview ? expanded : undefined}><button className="pool-heading" aria-expanded={large?dialog==='pool':expanded} aria-controls={large?undefined:'pool-details'} aria-haspopup={large?'dialog':undefined} onClick={e => large?openInfo('pool',e):setPoolPreference(!expanded)}>{large&&<ChartPie size={18}/>}Pool details &amp; fees<Icon name="ChevronUp" className={expanded ? '' : 'collapsed'}/></button>{!large && dialog!=='pool' && poolDetails}</div>
      {!large&&networkNote}
    </section>
    {unavailable ? <section className="rr panel" data-clock-error="">
      <header><h2>Recent rounds</h2><button disabled>View all ›</button></header>
      <small role="status">Binance time unavailable <button onClick={retryClock}>Retry</button></small>
    </section> : <RecentRounds start={recent}/>}
    <footer className="predict-dock">
      <div className="predict-actions">
        <button className="predict" data-side={side} data-entry={queued?.id} disabled={!valid || start === undefined || (!queued && start !== liveRound)} type="button">{canceled ? `View refund · ${stake.toFixed(2)} USDT` : queued ? `View entry · ${queued.side} ${stake.toFixed(2)} USDT` : <>{book ? 'Practice' : 'Predict'} {side} · {valid ? stake : '—'} USDT</>}{large&&<ArrowRight size={20}/>}</button>
      </div>
      {large&&networkNote}
    </footer>
    {dialog && <dialog ref={info} className="dialog-backdrop" data-topic={dialog} aria-modal="true" aria-labelledby="dialog-title"
      onCancel={e=>{e.preventDefault();setDialog(null);}} onClick={()=>setDialog(null)}
      onKeyDown={e=>{
        e.currentTarget.removeAttribute('data-pointer-open');
        // Close is the only control. Keep Tab and Shift+Tab out of browser chrome.
        if (e.key === 'Tab') {
          e.preventDefault();
          e.currentTarget.querySelector('button')?.focus({preventScroll:true});
        }
      }}><section className="dialog" onClick={e => e.stopPropagation()}><button className="close" aria-label="Close" autoFocus onClick={e=>afterTap(e.currentTarget,()=>setDialog(null))}>{accountPreview ? 'Close' : '×'}</button><h2 id="dialog-title">{dialog === 'pool' ? 'Pool Details & Fees' : dialog === 'help' ? 'How it works' : dialog === 'payout' ? 'Estimated payout if you win' : dialog === 'profit' ? 'Estimated profit' : 'Notifications'}</h2>{dialog === 'pool' ? <div className="pool-popover">{poolDetails}</div> : dialog === 'help' ? <><p>Choose Up or Down for the next 15-minute BTC round. Both sides need funds. A canceled or tied round receives a full refund.</p><p>Practice entries use simulated USDT. Review your pick before the next round starts. You can try the wallet steps without signing or sending funds.</p><p>Tap the chart to zoom in on the last 10 seconds. Tap again to see the full round.</p></> : dialog === 'payout' ? <p>Includes your stake after the simulated game fee. A tie returns your entry.</p> : dialog === 'profit' ? <p>Estimated payout minus your entry. The estimate can change until entry closes.</p> : <p>No notifications. This page is a design preview.</p>}</section></dialog>}
  </main>;
}

startRoundClock((ms, delta) => {
  const next = Math.floor(ms/1000);
  if (next === second && offset === delta) return;
  retrySync = undefined;
  offset = delta;
  second = next;
  practice.current?.tick(ms,delta);
  for (const listener of listeners) listener();
}, retry => {
  practice.onClockError?.(retry);
  retrySync = retry;
  for (const listener of listeners) listener();
});
createRoot(document.getElementById('root')!).render(<App/>);
warmup();
