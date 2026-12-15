import { useState, type CSSProperties } from 'react';
import { ArrowDownRight, ArrowUpRight, CircleHelp, Info, ChevronDown } from 'lucide-react';
import { type Dialog, countdown, range, usd } from './values';
import { useAmountPicker } from './useAmountPicker';

const availableBalance = 250;
const funded = new URLSearchParams(location.search).get('pool') !== 'awaiting';
const upPool = funded ? 475 : 25,
  downPool = funded ? 500 : 0;

export function Prediction({
  start,
  remaining,
  show,
}: {
  start?: number;
  remaining?: number;
  show: (d: Dialog) => void;
}) {
  const [side, setSide] = useState<'Up' | 'Down'>(funded ? 'Up' : 'Down');
  const [amount, setAmount] = useState('25.00');
  const [expanded, setExpanded] = useState(true);
  const {
    percentOpen,
    setPercentOpen,
    amountField,
    amountInput,
    percentPicker,
    payoutBox,
    captureAmountOrigin,
    openAmountPicker,
  } = useAmountPicker();
  const next = range(start === undefined ? undefined : start + 900);
  const stake = Number(amount);
  const valid =
    Number.isFinite(stake) &&
    stake >= 0.01 &&
    stake <= availableBalance &&
    Math.abs(Math.round(stake * 100) - stake * 100) < 1e-8;
  const pool = side === 'Up' ? upPool : downPool;
  const payout =
    funded && valid
      ? Math.max(stake, (stake / (pool + stake)) * (upPool + downPool + stake) * 0.95)
      : undefined;
  const ratio = valid ? Number(((stake / availableBalance) * 100).toFixed(2)) : 0;
  return (
    <div className="ticket">
      <section className="prediction card" data-rise>
        <div className="heading">
          <h2>Predict the Next Round</h2>
          <button className="link" aria-label="How it works" onClick={() => show('help')}>
            <CircleHelp size={16} />
            <span>How it works</span>
          </button>
        </div>
        <div className="timing">
          <div>
            <small>Next round</small>
            <strong>{next}</strong>
          </div>
          <div>
            <small>Entry closes in</small>
            <strong>
              {countdown(remaining)} <em>min : sec</em>
            </strong>
          </div>
        </div>
        <div className="directions" role="group" aria-label="Choose a direction">
          {(['Up', 'Down'] as const).map((s) => (
            <button key={s} data-tone={s} aria-pressed={side === s} onClick={() => setSide(s)}>
              <b>
                {s === 'Up' ? <ArrowUpRight /> : <ArrowDownRight />}
                {s}
              </b>
              <span>{s === 'Up' ? 'Above' : 'Below'} opening price</span>
            </button>
          ))}
        </div>
        <div className="amount">
          <div className="balance">
            Available <b>{usd.format(availableBalance)} USDT</b>
          </div>
          <div
            className="field"
            ref={amountField}
            data-active={percentOpen}
            data-invalid={!valid && !!amount}
            onPointerDownCapture={captureAmountOrigin}
            onClick={() => {
              openAmountPicker();
              amountInput.current?.focus({ preventScroll: true });
            }}
          >
            <input
              ref={amountInput}
              id="amount"
              placeholder=" "
              autoComplete="off"
              inputMode="decimal"
              type="number"
              step=".01"
              min=".01"
              max={availableBalance}
              value={amount}
              onFocus={openAmountPicker}
              onChange={(e) => setAmount(e.target.value)}
              aria-invalid={!valid}
              aria-controls="percent-picker"
              aria-expanded={percentOpen}
            />
            <label htmlFor="amount">Amount</label>
            <span>USDT</span>
          </div>
          {!valid && amount && (
            <small className="invalid" role="alert">
              {stake > availableBalance
                ? 'Amount exceeds the available balance.'
                : stake < 0.01
                  ? 'Enter at least 0.01 USDT.'
                  : 'Use up to two decimal places.'}
            </small>
          )}
          <div className="disclosure" data-expanded={percentOpen} inert={!percentOpen}>
            <div>
              <div
                className="picker"
                id="percent-picker"
                ref={percentPicker}
                role="group"
                aria-label="Percentage of available balance"
              >
                <label htmlFor="share">
                  Select percentage <strong>{ratio}%</strong>
                </label>
                <input
                  id="share"
                  type="range"
                  style={{ '--progress': Math.round(ratio) + '%' } as CSSProperties}
                  min="0"
                  max="100"
                  step="1"
                  value={Math.round(ratio)}
                  onChange={(e) => setAmount(((availableBalance * Number(e.target.value)) / 100).toFixed(2))}
                />
                <div className="presets">
                  {[25, 50, 75, 100].map((n) => (
                    <button
                      key={n}
                      aria-pressed={ratio === n}
                      onClick={() => {
                        setAmount(((availableBalance * n) / 100).toFixed(2));
                        amountInput.current?.blur();
                        setPercentOpen(false);
                      }}
                    >
                      {n === 100 ? 'Max' : n + '%'}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="estimates" ref={payoutBox}>
          <div>
            <button className="info" onClick={() => show('payout')}>
              <Info />
              Estimated payout{' '}
              {payout !== undefined && <b className="multiple">×{(payout / stake).toFixed(2)}</b>}
            </button>
            <strong>{payout === undefined ? '—' : usd.format(payout) + ' USDT'}</strong>
          </div>
          {funded ? (
            <div>
              <button className="info" onClick={() => show('profit')}>
                <Info />
                Estimated profit
              </button>
              <strong data-tone="Up">
                {payout === undefined ? '—' : '+' + usd.format(payout - stake) + ' USDT'}
              </strong>
            </div>
          ) : (
            <p>Waiting for the opposite side. The estimate appears when both sides have funds.</p>
          )}
        </div>
        <button
          className="pool-toggle"
          aria-expanded={expanded}
          aria-controls="pool"
          onClick={() => setExpanded(!expanded)}
        >
          Pool details &amp; fees
          <ChevronDown size={18} />
        </button>
        <div className="disclosure" data-expanded={expanded} inert={!expanded}>
          <div>
            <div id="pool">
              <p>Next round · {next}</p>
              <div className="distribution">
                <div>
                  <span>Total pool</span>
                  <strong>{usd.format(upPool + downPool)} USDT</strong>
                </div>
                <div className="bar">
                  <span style={{ width: (upPool / (upPool + downPool)) * 100 + '%' }} />
                </div>
                <div>
                  <b data-tone="Up">UP {usd.format(upPool)} USDT</b>
                  <b data-tone="Down">DOWN {usd.format(downPool)} USDT</b>
                </div>
              </div>
              <p>Excludes your unconfirmed {valid ? stake : 0} USDT entry.</p>
              <dl>
                <div>
                  <dt>Standard game fee</dt>
                  <dd>5% of total pool</dd>
                </div>
                <div>
                  <dt>Canceled or tied</dt>
                  <dd data-tone="Up">100% refund · 0% fee</dd>
                </div>
              </dl>
              <p>If you win, your payout will never be less than your entry amount.</p>
            </div>
          </div>
        </div>
        <p className="network">Network fee is shown in your wallet.</p>
      </section>
      <footer className="dock">
        <button className="primary predict" data-tone={side} disabled={!valid} onClick={() => show('wallet')}>
          Predict {side.toUpperCase()} · {valid ? stake : '—'} USDT
        </button>
      </footer>
    </div>
  );
}
