import { useLayoutEffect, useRef, useState, useEffect, type MutableRefObject } from 'react';
import { ArrowDownRight, ArrowUpRight, LockKeyhole } from 'lucide-react';
import { startLiveChart, type Quote } from '../home/live-chart';
import type { ChartView } from '../home/chart-motion';
import { RollingPrice } from '../home/RollingPrice';
import { range, usd } from './values';

const viewNames = { round: 'Full round', detail: '10s · Detail', 'round-ten': '10s · Round scale' };
const percent = new Intl.NumberFormat('en-US', {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: 'exceptZero',
});

export function Market({
  start,
  remaining,
  offset,
}: {
  start?: number;
  remaining?: number;
  offset: MutableRefObject<number>;
}) {
  const mode = useRef<ChartView>('round');
  const [view, setView] = useState<ChartView>('round');
  const [showView, setShowView] = useState(false);
  const flash = useRef(0);
  const host = useRef<HTMLDivElement>(null),
    priceAxis = useRef<HTMLDivElement>(null),
    timeAxis = useRef<HTMLDivElement>(null);
  const badge = useRef<HTMLSpanElement>(null),
    point = useRef<HTMLSpanElement>(null),
    target = useRef<HTMLSpanElement>(null);
  const [last, update] = useState<Quote>();
  const [feed, setFeed] = useState<{ start: number; status: string }>();
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const refresh = () => setOnline(navigator.onLine);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      clearTimeout(flash.current);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);
  useLayoutEffect(() => {
    if (start === undefined) return;
    const elements = {
      host: host.current!,
      badge: badge.current!,
      point: point.current!,
      targetLabel: target.current!,
      priceAxis: priceAxis.current!,
      timeAxis: timeAxis.current!,
    };
    const stop = startLiveChart(
      start,
      elements,
      update,
      (status) => setFeed({ start, status }),
      mode,
      () => performance.now() + offset.current,
    );
    return () => stop();
  }, [start, offset]);
  const quote = last?.start === start ? last : undefined;
  const change = quote ? (quote.price - quote.target) / quote.target : 0;
  const status = feed?.start === start ? feed?.status : 'Connecting';
  const state =
    !online || status === 'Waiting'
      ? 'Reconnecting'
      : status === 'Live' && !quote
        ? 'Connecting'
        : (status ?? 'Connecting');
  const live = state === 'Live';
  const toggle = () => {
    mode.current = view === 'round' ? 'detail' : view === 'detail' ? 'round-ten' : 'round';
    setView(mode.current);
    setShowView(true);
    clearTimeout(flash.current);
    flash.current = window.setTimeout(() => setShowView(false), 1250);
  };
  return (
    <section className="market card" aria-label="Current Bitcoin round" data-rise>
      <div className="market-line">
        <img width="34" height="34" src="/test4-assets/imgBitcoinBadge.svg" alt="" />
        <div className="market-name">
          <h1>BTC Up / Down</h1>
          <p>
            <LockKeyhole aria-label="Entry closed" size={12} />
            {range(start)} Round
          </p>
        </div>
        {quote && (
          <span className="change" data-tone={change > 0 ? 'Up' : change < 0 ? 'Down' : 'Tied'}>
            {change > 0 ? <ArrowUpRight size={14} /> : change < 0 ? <ArrowDownRight size={14} /> : null}
            {percent.format(change)}
          </span>
        )}
        <span className="feed" data-live={live} role="status">
          <i />
          Binance<span>{live ? ' · Live' : ''}</span>
        </span>
      </div>
      <div
        className="plot"
        role="button"
        aria-label={viewNames[view] + '. Tap to change chart view.'}
        tabIndex={0}
        data-chart-view={view}
        data-live={live}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
      >
        <div className="axis-frame" />
        <div className="chart" ref={host} />
        <div className="price-axis" ref={priceAxis} aria-hidden="true">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} hidden />
          ))}
        </div>
        <div className="time-axis" ref={timeAxis} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span key={i} hidden />
          ))}
        </div>
        <span className="target" ref={target}>
          Target
        </span>
        <span className="point" ref={point} />
        <span className="marker" ref={badge}>
          {quote ? usd.format(quote.price) : '—'}
        </span>
        {!live && (
          <div className={quote ? 'stale' : 'connecting'}>
            {state}
            {state !== 'Chart unavailable' ? '…' : ''}
          </div>
        )}
        {showView && (
          <span className="mode" key={view}>
            {viewNames[view]}
          </span>
        )}
      </div>
      <div className="stats">
        <div>
          <small>Price to beat</small>
          <strong title={quote?.targetOpen}>{quote ? '$' + usd.format(quote.target) : '—'}</strong>
        </div>
        <div>
          <small>Current price</small>
          <strong>
            <RollingPrice value={quote?.price} currency />
          </strong>
        </div>
        <div>
          <small>Round ends in</small>
          <strong className="clock">
            <RollingPrice
              value={remaining === undefined ? undefined : Math.floor(remaining / 60)}
              fractionDigits={0}
              minimumIntegerDigits={2}
              flash={false}
            />
            <span>:</span>
            <RollingPrice
              value={remaining === undefined ? undefined : remaining % 60}
              fractionDigits={0}
              minimumIntegerDigits={2}
              flash={false}
            />
          </strong>
        </div>
      </div>
    </section>
  );
}
