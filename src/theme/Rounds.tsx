import { useEffect, useRef, useState } from 'react';
import { ChevronRight, ArrowUpRight } from 'lucide-react';
import { Sheet } from './Sheet';

type Candle = { t: number; o: number; h: number; l: number; c: number };
const period = 900000;
const fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const range = (t: number) => time(t) + '–' + time(t + period);
const api = 'https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m';
function direction(r: Candle) {
  return r.c === r.o ? 'Tied' : r.c > r.o ? 'Up' : 'Down';
}
function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width=".85em"
      height=".85em"
      viewBox="0 0 16 16"
      style={{ verticalAlign: 'baseline', transform: down ? 'scaleY(-1)' : undefined }}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 13 13 3M5 3h8v8" />
    </svg>
  );
}
function outcome(r: Candle) {
  return r.c === r.o ? (
    '— Tied'
  ) : (
    <>
      <Arrow down={r.c < r.o} /> {direction(r)}
    </>
  );
}

async function pageBefore(bound: number, limit: number, signal: AbortSignal): Promise<Candle[]> {
  const response = await fetch(api + '&endTime=' + (bound - 1) + '&limit=' + limit, { signal });
  if (!response.ok) throw Error('Binance unavailable');
  const raw: unknown = await response.json();
  if (!Array.isArray(raw)) throw Error('Invalid candle data');
  const rows: Candle[] = raw.map((v) => ({ t: +v[0], o: +v[1], h: +v[2], l: +v[3], c: +v[4] })).reverse();
  if (
    rows.some(
      (r, i) =>
        !Object.values(r).every(Number.isFinite) ||
        r.l <= 0 ||
        r.h < Math.max(r.o, r.c) ||
        r.l > Math.min(r.o, r.c) ||
        r.t % period !== 0 ||
        r.t + period > bound ||
        (i > 0 && r.t >= rows[i - 1].t),
    )
  )
    throw Error('Invalid candles');
  return rows;
}

function CandleGraphic({ r }: { r: Candle }) {
  const body = Math.abs(r.o - r.c);
  const mid = (r.o + r.c) / 2;
  const span = body ? body * 2 : Math.max(0.02, 2.2 * Math.max(r.h - mid, mid - r.l));
  const y = (p: number) => 50 - ((p - mid) * 100) / span;
  const high = y(r.h),
    low = y(r.l);
  const levels = body
    ? [
        { y: 25, name: r.c > r.o ? 'Close price' : 'Lock price', v: Math.max(r.o, r.c) },
        { y: 75, name: r.c > r.o ? 'Lock price' : 'Close price', v: Math.min(r.o, r.c) },
      ]
    : [{ y: 50, name: 'Lock / close price', v: r.o }];
  return (
    <div className="rr-candle">
      <div className="rr-plot">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          role="img"
          aria-label="15-minute candle"
          data-tone={direction(r)}
        >
          <path d={`M42 ${Math.max(1, high)} V${Math.min(99, low)}`} stroke="currentColor" strokeWidth="2" />
          {body ? (
            <rect x="32" y="25" width="20" height="50" fill="currentColor" />
          ) : (
            <path d="M32 50H52" stroke="currentColor" strokeWidth="2" />
          )}
          {levels.map((p) => (
            <path
              key={p.name}
              d={`M56 ${p.y} H98`}
              stroke="var(--muted)"
              strokeWidth="1"
              strokeDasharray="4 3"
            />
          ))}
        </svg>
        {levels.map((p) => (
          <div className="rr-price" key={p.name} style={{ top: p.y + '%' }}>
            <small>{p.name}</small>
            <strong>${fmt.format(p.v)}</strong>
          </div>
        ))}
      </div>
      <small>Binance Spot · 15m{(high < 0 || low > 100) && ' · Wicks cropped'}</small>
    </div>
  );
}

export function RecentRounds({ start }: { start?: number }) {
  const end = start === undefined ? undefined : start * 1000;
  const [rows, setRows] = useState<Candle[]>([]);
  const [retry, setRetry] = useState(0);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<Candle>();
  const [archive, setArchive] = useState(false);
  const [limit, setLimit] = useState(3);
  const [finished, setFinished] = useState(false);
  const [kind, setKind] = useState(-1);
  const sentinel = useRef<HTMLDivElement>(null);
  const lastScroll = useRef(0);
  const cursor = useRef<Candle[]>([]);
  const revision = useRef(end);
  useEffect(() => {
    if (end === undefined) return;
    if (revision.current !== end) {
      revision.current = end;
      cursor.current = [];
      setRows([]);
      setFinished(false);
      setLimit(3);
      if (limit !== 3) return;
    }
    const old = cursor.current;
    if (old.length >= limit) return;
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    setError(false);
    const count = Math.min(1000, limit - old.length);
    pageBefore(old.length ? old[old.length - 1].t : end, count, controller.signal)
      .then((batch) => {
        if (!active) return;
        cursor.current = [...old, ...batch];
        setRows(cursor.current);
        setFinished(batch.length < count);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [end, limit, retry]);
  const batchSize = () => Math.max(5, Math.ceil(window.innerHeight / 44));
  useEffect(() => {
    if (!archive || selected || finished || error || rows.length < limit || !sentinel.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          setLimit((n) => n + batchSize());
        }
      },
      { root: sentinel.current.closest('.scrollport'), rootMargin: '0px 0px 80px 0px' },
    );
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [archive, selected, finished, error, rows.length, limit]);
  const open = (r: Candle) => {
    setKind(rows.findIndex((x) => x.t === r.t));
    setSelected(r);
  };
  const refunded = selected?.c === selected?.o;
  const participated = kind === 0 || kind === 1;
  const side = kind === 0 ? 'Up' : 'Down';
  const result = selected ? direction(selected) : '';
  const won = side === result;
  const tile = (r: Candle, dated = false) => (
    <button
      key={r.t}
      onClick={(e) => {
        lastScroll.current = e.currentTarget.closest('.scrollport')?.scrollTop ?? 0;
        open(r);
      }}
    >
      <small>
        {dated &&
          new Date(r.t).toLocaleDateString(undefined, {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}{' '}
        {range(r.t)}
      </small>
      <b data-tone={direction(r)}>{outcome(r)}</b>
    </button>
  );
  const showArchive = () => {
    setLimit((n) => Math.max(n, batchSize()));
    setArchive(true);
    setSelected(undefined);
    lastScroll.current = 0;
  };
  const back = () => {
    setSelected(undefined);
    requestAnimationFrame(() => {
      const body = sentinel.current?.closest('.scrollport');
      if (body) body.scrollTop = lastScroll.current;
    });
  };
  const close = () => {
    setArchive(false);
    setSelected(undefined);
  };
  const retryButton = (
    <button className="link" onClick={() => setRetry((n) => n + 1)}>
      Retry
    </button>
  );
  return (
    <section className="recent card" data-rise>
      <div className="heading">
        <h2>Recent rounds</h2>
        <button className="link" disabled={!rows.length} onClick={showArchive}>
          View all <ChevronRight size={15} />
        </button>
      </div>
      {rows.length ? (
        <div className="rounds">{rows.slice(0, 3).map((r) => tile(r))}</div>
      ) : (
        <p className="waiting">
          {error ? (
            <>Binance unavailable {retryButton}</>
          ) : finished ? (
            'No closed rounds available.'
          ) : (
            'Loading recent rounds…'
          )}
        </p>
      )}
      {(archive || selected) && (
        <Sheet
          onClose={close}
          title={selected ? 'Round result' : 'Recent rounds'}
          onBack={archive && selected ? back : undefined}
          archive={!selected}
          contentKey={String(selected?.t ?? 'history')}
        >
          {selected ? (
            <>
              <p className="stamp">
                BTC/USDT ·{' '}
                {new Date(selected.t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} ·{' '}
                {range(selected.t)}
              </p>
              <h3 className="result" data-tone={result}>
                {outcome(selected)}
                <small>
                  {new Intl.NumberFormat('en-US', {
                    style: 'percent',
                    minimumFractionDigits: 2,
                    signDisplay: 'exceptZero',
                  }).format((selected.c - selected.o) / selected.o)}
                </small>
              </h3>
              <CandleGraphic r={selected} />
              <a
                className="verify"
                href={api + '&startTime=' + selected.t + '&endTime=' + (selected.t + period - 1) + '&limit=1'}
                target="_blank"
                rel="noreferrer"
              >
                Verify candle on Binance <ArrowUpRight size={16} />
              </a>
              {participated && (
                <>
                  <h2 className="your">Your prediction</h2>
                  <dl className="receipt">
                    <div>
                      <dt>Your side</dt>
                      <dd data-tone={side}>
                        <Arrow down={side === 'Down'} /> {side}
                      </dd>
                    </div>
                    <div>
                      <dt>Amount entered</dt>
                      <dd>25.00 USDT</dd>
                    </div>
                    <div>
                      <dt>{refunded ? 'Refund' : 'Payout'}</dt>
                      <dd>{refunded ? '25.00' : won ? '47.50' : '0.00'} USDT</dd>
                    </div>
                    <div>
                      <dt>{refunded ? 'Net result' : won ? 'Net profit' : 'Net loss'}</dt>
                      <dd data-tone={refunded ? 'Tied' : won ? 'Up' : 'Down'}>
                        {refunded ? '0.00' : won ? '+22.50' : '−25.00'} USDT
                      </dd>
                    </div>
                  </dl>
                  <p className="caption">Demo settlement</p>
                </>
              )}
            </>
          ) : (
            <div className="ledger">
              {rows.map((r) => tile(r, true))}
              <div ref={sentinel} className="sentinel" />
              {error
                ? retryButton
                : !finished && rows.length < limit && <p className="caption">Loading rounds…</p>}
            </div>
          )}
        </Sheet>
      )}
    </section>
  );
}
