import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { Bell, Settings, Moon, Sun, Monitor, Wallet, ChevronRight, Layers } from 'lucide-react';
import { Market } from './Market';
import { Prediction } from './Prediction';
import { RecentRounds } from './Rounds';
import { Sheet } from './Sheet';
import { entrance, pressFeedback } from './motion';
import { startRoundClock } from '../home/round-clock';
import type { Dialog } from './values';
import './style.css';

const titles = {
  wallet: 'Wallet preview',
  help: 'How it works',
  notifications: 'Notifications',
  payout: 'Estimated payout',
  profit: 'Estimated profit',
  settings: 'Settings',
};
const modes = ['Light', 'Dark', 'System'];
function initial() {
  try {
    return Math.max(0, modes.indexOf(localStorage.getItem('ca.theme') || 'Dark'));
  } catch {
    return 1;
  }
}
const system = matchMedia('(prefers-color-scheme: light)');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export function App() {
  const [dialog, show] = useState<Dialog | null>(null);
  const [theme, choose] = useState(initial);
  const [still, reduce] = useState(document.documentElement.hasAttribute('data-still'));
  const [clock, setClock] = useState<number>();
  const offset = useRef(0);
  const start = clock === undefined ? undefined : Math.floor(clock / 900) * 900;
  const remaining = clock === undefined || start === undefined ? undefined : start + 900 - clock;

  useEffect(
    () =>
      startRoundClock((ms, delta) => {
        offset.current = delta;
        setClock(Math.floor(ms / 1000));
      }),
    [],
  );
  useLayoutEffect(() => {
    function apply() {
      const light = theme === 0 || (theme === 2 && system.matches);
      document.documentElement.toggleAttribute('data-light', light);
      document.documentElement.toggleAttribute('data-still', still);
      document
        .querySelector('meta[name=theme-color]')
        ?.setAttribute('content', light ? '#f1f3f6' : '#17212b');
      try {
        localStorage.setItem('ca.theme', modes[theme]);
        localStorage.setItem('ca.reduce', String(still));
      } catch {
        /* Private mode */
      }
    }
    apply();
    system.addEventListener('change', apply);
    return () => system.removeEventListener('change', apply);
  }, [theme, still]);
  useLayoutEffect(() => {
    entrance();
    return pressFeedback();
  }, []);
  return (
    <div className="shell">
      <header className="bar-top">
        <div className="nav">
          <a className="brand" href="/theme/" aria-label="CryptoArena home">
            <img src="/test4-assets/imgCryptoArenaLogo.svg" alt="" />
            CryptoArena
          </a>
          <button className="icon-btn" aria-label="Notifications" onClick={() => show('notifications')}>
            <Bell />
          </button>
          <button className="icon-btn" aria-label="Settings" onClick={() => show('settings')}>
            <Settings />
          </button>
          <button className="primary connect" onClick={() => show('wallet')}>
            <Wallet size={16} />
            Connect Wallet
          </button>
        </div>
      </header>
      <main>
        <Market start={start} remaining={remaining} offset={offset} />
        <Prediction start={start} remaining={remaining} show={show} />
        <RecentRounds start={start} />
      </main>
      {dialog && (
        <Sheet title={titles[dialog]} onClose={() => show(null)}>
          {dialog === 'settings' ? (
            <div className="settings">
              <div>
                Theme
                <div className="segment" role="group" aria-label="Theme">
                  <i style={{ transform: 'translateX(' + 100 * theme + '%)' }} />
                  {[Sun, Moon, Monitor].map((Icon, i) => (
                    <button
                      key={i}
                      title={modes[i]}
                      aria-label={modes[i]}
                      aria-pressed={i === theme}
                      onClick={() => choose(i)}
                    >
                      <Icon size={19} />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                Reduce motion
                <button
                  className="switch"
                  role="switch"
                  aria-label="Reduce motion"
                  disabled={reduced.matches}
                  aria-checked={still || reduced.matches}
                  onClick={() => reduce(!still)}
                >
                  <i />
                </button>
              </div>
              <a href="/theme/study/">
                <Layers size={18} />
                Motion study
                <ChevronRight size={16} />
              </a>
            </div>
          ) : (
            <div className="copy">
              {dialog === 'help' ? (
                <>
                  <h3>Choose a direction</h3>
                  <p>
                    Will BTC close above or below the opening price of the next 15-minute round? Pick Up or
                    Down and enter your amount before the countdown ends.
                  </p>
                  <h3>Check the result</h3>
                  <p>
                    Each round uses the open and close of a Binance Spot BTC/USDT candle. A tie or a one-sided
                    pool means a full refund with no game fee.
                  </p>
                  <h3>Explore the chart</h3>
                  <p>
                    Tap the chart to switch between the full round, the last 10 seconds in detail and the same
                    10 seconds at the full-round scale. Times are local.
                  </p>
                  <p>Preview only. The pool, balance and 5% game fee are examples. No funds are collected.</p>
                </>
              ) : dialog === 'wallet' ? (
                <>
                  <p>
                    This preview uses live Binance prices with a sample balance and pool. Wallet connections
                    and on-chain predictions are disabled.
                  </p>
                  <p>No funds will be transferred.</p>
                </>
              ) : dialog === 'payout' ? (
                <p>
                  This is the total you would receive if you win, including your entry amount and after the
                  game fee. It changes as the pool changes.
                </p>
              ) : dialog === 'profit' ? (
                <p>Your estimated payout minus your entry amount. It can change until entries close.</p>
              ) : (
                <p>No notifications yet.</p>
              )}
            </div>
          )}
        </Sheet>
      )}
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
