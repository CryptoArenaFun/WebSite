import {useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref} from 'react';
import {Check, ChevronDown, ChevronRight, Copy, LogOut, MonitorSmartphone, QrCode, Search, ShieldCheck, Wallet, X} from 'lucide-react';
import {directory, popular, projectId, walletLink, type Listing} from './directory';
import {discover, type Choice, type Connection, type Account} from './providers';
import {formatUnits, type Funds} from './balance';
import {metaMask} from './native';

const mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1;
const storageKey = __FAST_PREVIEW__ ? (__FAST_HOME__ ? 'cryptoarena.home.wc' : 'cryptoarena.test6.wc') : __TAP_PREVIEW__ ? 'cryptoarena.test2.wc' : 'cryptoarena.test.wc';
function remember(topic?: string) {
  try {
    if (topic) localStorage.setItem(storageKey, topic);
    else localStorage.removeItem(storageKey);
  } catch { /* Private browsing can disable storage. */ }
}
const direct: Choice[] = [
  {name:'MetaMask', detail:'MetaMask Connect', connect:metaMask},
];

function CopyButton({value, label}: {value:string; label:string}) {
  const [message,set] = useState('');
  return <button className="wa-copy" onClick={async () => {
    try { await navigator.clipboard.writeText(value); set('Copied'); }
    catch { set('Copy unavailable'); }
    window.setTimeout(() => set(''), 1800);
  }}>{message === 'Copied' ? <Check/> : <Copy/>}{message || label}</button>;
}

type PairingIssue = (error: unknown, prepared: boolean) => {message: string; retry: boolean};

function Picker({onConnect, select, error, pairingIssue}: {
  pairingIssue?: PairingIssue;
  onConnect: (connection: Connection, name: string, topic?:string) => void;
  select: (wallet: Choice) => void;
  error: string;
}) {
  const [choices,setChoices] = useState<Choice[]>([]);
  const [wallets,setWallets] = useState<Listing[]>(popular);
  const [search,setSearch] = useState('');
  const [limit,setLimit] = useState(12);
  const [qr,setQR] = useState(!mobile);
  function switchMode(next:boolean) {
    if (qr === next) return;
    setUri(''); setImage(''); setQR(next);
  }
  const [uri,setUri] = useState('');
  const [image,setImage] = useState('');
  const [issue,setIssue] = useState('');
  const [attempt,retry] = useState(0);
  const [limited,setLimited] = useState(false);
  useEffect(() => discover(setChoices), []);
  useEffect(() => {
    const controller = new AbortController();
    directory(controller.signal).then(setWallets).catch(() => setLimited(true));
    return () => controller.abort();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    setIssue(''); setUri(''); setImage('');
    let timer = window.setTimeout(() => {
      controller.abort(); setIssue('WalletConnect is taking too long. Check your connection.');
    }, 25000);
    let prepared = false;
    let retryTimer: number | undefined;
    function prepare(retried: boolean) {
      if (signal.aborted) return;
      import('./relay').then(relay => relay.pair(qr ? 'qr' : 'app', link => {
        if (signal.aborted) return;
        prepared = true;
        clearTimeout(timer);
        setUri(link);
        timer = window.setTimeout(() => {
          controller.abort(); setUri(''); setIssue('This request expired.');
        }, 285000);
        import('qrcode').then(q => q.toDataURL(link,{width:480,margin:4})).then(url => {
          if (!signal.aborted) setImage(url);
        }).catch(() => { if (!signal.aborted) setImage('failed'); });
      }, signal)).then(({connection, topic}) => {
        if (!signal.aborted) onConnect(connection, 'WalletConnect', topic);
      }).catch((failure: unknown) => {
        if (signal.aborted) return;
        const problem = pairingIssue?.(failure, prepared);
        // Only retry link setup. Never repeat an approval, denial or expired request.
        if (problem?.retry && !prepared && !retried) {
          retryTimer = window.setTimeout(() => prepare(true), 850);
          return;
        }
        clearTimeout(timer);
        controller.abort();
        setUri(''); setImage('');
        setIssue(problem?.message ?? 'Connection cancelled or unavailable.');
      });
    }
    prepare(false);
    return () => {clearTimeout(timer); clearTimeout(retryTimer); controller.abort();};
  }, [attempt,onConnect,qr,pairingIssue]);
  const list = wallets.filter(w => w.name.toLowerCase().includes(search.trim().toLowerCase()));
  function row(w: Choice, i:number) {
    return <button className="wa-row" key={i} onClick={() => select(w)}>
      <span className="wa-symbol"><Wallet/></span><span>{w.name}<small>{w.detail}</small></span><ChevronRight/>
    </button>;
  }
  return <>
    <h2 id="wa-title">Connect wallet</h2>
    <p>BNB Smart Chain only · Approve in your wallet.</p>
    {error && <div className="wa-alert" role="alert">{error}</div>}
    {choices.length > 0 && <div className="wa-installed">{choices.map(row)}</div>}
    <div className="wa-tabs">
      <button aria-pressed={!qr} onClick={() => switchMode(false)}><MonitorSmartphone/>Wallet apps</button>
      <button aria-pressed={qr} onClick={() => switchMode(true)}><QrCode/>QR code</button>
    </div>
    {issue ? <div className="wa-alert" role="alert">{issue} <button onClick={() => retry(attempt+1)}>Retry</button></div> :
      !uri && <p className="wa-loading" role="status">Preparing WalletConnect…</p>}
    {qr ? uri && <div className="wa-qr">
      {image && image !== 'failed' && <img src={image} alt="WalletConnect pairing QR code"/>}
      <p>{image === 'failed' ? 'Copy the connection link to your wallet.' : 'Scan with a WalletConnect wallet.'}</p>
      <CopyButton value={uri} label="Copy pairing link"/>
    </div> : <>
      <label className="wa-search"><Search/><input placeholder="Search wallets" type="search" aria-label="Search wallets" value={search} onChange={e => {setLimit(12);setSearch(e.target.value);}}/></label>
      <div className="wa-list" key={search}>
        {list.slice(0,limit).map(w => <a className="wa-row" key={w.name} href={uri ? walletLink(w,uri) : undefined}
          aria-disabled={!uri} rel="noreferrer noopener" target={walletLink(w,uri).startsWith('https:') ? '_blank' : '_self'}>
          <span className="wa-symbol">{w.name[0]}{w.image_id && <img loading="lazy" alt="" referrerPolicy="no-referrer"
            src={'https://explorer-api.walletconnect.com/v3/logo/sm/'+encodeURIComponent(w.image_id)+'?projectId='+projectId}
            onLoad={e => { e.currentTarget.style.opacity = "1"; }} onError={e => { e.currentTarget.style.opacity = "0"; }}/>}</span><span>{w.name}</span><ChevronRight/>
        </a>)}
        {!list.length && <p>No matches. Try the QR code or a direct connection.</p>}
        {list.length > limit && <button className="wa-more" onClick={() => setLimit(limit+24)}>Show More Wallets <ChevronDown size={18} aria-hidden="true"/></button>}
      </div>
      {limited && <p>Full directory unavailable. Try the QR code.</p>}

    </>}
    <div className="wa-label">Direct connections</div>
    {direct.map(row)}
  </>;
}

function ConnectedWallet({address}: {address:string}) {
  const label = address.slice(0,6) + '…' + address.slice(-4);
  if (!__FAST_PREVIEW__) return <><span className="wa-dot"/>{label}</>;
  return <>
    <span className="wa-mark" aria-hidden="true">
      <img alt="" src={__FAST_WALLET_ICON__}/><span className="wa-dot"/>
    </span>
    <span>{label}</span>
    <ChevronDown className="wa-chevron" aria-hidden="true"/>
  </>;
}

export function WalletButton({account,setAccount,funds,refresh,sessionRef,pairingIssue}: {
  pairingIssue?: PairingIssue;
  account: Account | null; setAccount: (a:Account|null) => void; funds?: Funds | 'error'; refresh:()=>void;
  sessionRef?: Ref<{name:string; disconnect:()=>Promise<boolean>}>;
}) {
  const modal = useRef<HTMLDialogElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [open,show] = useState(false);

  const [name,setName] = useState('');
  const [busy,setBusy] = useState('');
  const [error,setError] = useState('');
  const active = useRef<Connection | null>(null);
  const stop = useRef<() => void>(() => {});
  const sequence = useRef(0);
  const currentKey = useRef<string | undefined>(undefined);

  const connect = useCallback((session: Connection, label:string, topic?:string) => {
    sequence.current++;
    stop.current();
    active.current = session;
    currentKey.current = topic;
    remember(topic);
    show(false);
    setAccount(session.account); setName(label); setBusy(''); setError('');
    stop.current = session.listen(next => {
      setAccount(next);
      if (!next) { remember(); stop.current(); active.current = null; show(false); }
    });
  }, [setAccount]);
  useEffect(() => {
    let mounted = true;
    function resume() {
      if (sequence.current !== 0 || !mounted) return;
      let topic: string | null = null;
      try { topic = localStorage.getItem(storageKey); } catch { return; }
      if (!topic) return;
      const key = topic;
      import('./relay').then(r => r.restore(key)).then(session => {
        if (mounted && sequence.current === 0 && session && localStorage.getItem(storageKey) === key)
          connect(session, 'WalletConnect', key);
      }).catch(() => {});
    }
    // A wallet may open the return URL in a second tab before approval reaches the first.
    function sync(event: StorageEvent) {
      if (event.key !== storageKey) return;
      if (event.newValue) resume();
      else if (active.current && currentKey.current === event.oldValue) {
        stop.current(); active.current = null; currentKey.current = undefined;
        setAccount(null); show(false);
      }
    }
    window.addEventListener('storage',sync);
    window.addEventListener('pageshow',resume);
    window.addEventListener('focus',resume);
    resume();
    return () => {
      pending.current?.abort();
      mounted = false; stop.current();
      window.removeEventListener('storage',sync);
      window.removeEventListener('pageshow',resume);
      window.removeEventListener('focus',resume);
    };
  }, [connect,setAccount]);
  useEffect(() => {
    const dialog = modal.current!;
    if (open) dialog.showModal(); else dialog.close();
  },[open]);
  function close() {
    if (busy) {sequence.current++; setBusy('');}
    show(false); setError('');
  }
  async function select(wallet: Choice) {
    const id = ++sequence.current;
    setBusy(wallet.name); setError('');
    const external = direct.includes(wallet);
    if (external) show(false);
    try {
      const session = await wallet.connect();
      if (sequence.current === id) connect(session,wallet.name);
      else await session.disconnect?.();
    } catch (e) {
      if (sequence.current !== id) return;
      setBusy(''); show(true);
      setError((e as {code?:number})?.code === 4001 ? 'Connection declined.' : 'Select BNB Smart Chain in your wallet and try again.');
    }
  }
  async function disconnect() {
    const session = active.current;
    sequence.current++; stop.current(); active.current = null; remember();
    setAccount(null);close();
    try {await session?.disconnect?.();} catch {
      if (sessionRef) return false;
      setError('Disconnected here. Check connected apps in your wallet to remove access.');show(true);
      return false;
    }
    return true;
  }
  // An embedded account view can use the same session teardown without opening the picker.
  useImperativeHandle(sessionRef, () => ({name, disconnect}));
  function openWallet() {
    if (open || pending.current || (sessionRef && account)) return;
    const reveal = () => { sequence.current++; setBusy(''); show(true); };
    if (!__TAP_PREVIEW__) return reveal();

    // Allow one full ink expansion. Provider buttons still run in the user's click.
    const controller = new AbortController();
    const {signal} = controller;
    pending.current = controller;
    const timer = window.setTimeout(() => {
      controller.abort();
      if (!document.hidden && !document.querySelector('dialog[open], [aria-modal="true"]')) reveal();
    }, __FAST_PREVIEW__ ? 120 : 450);
    signal.addEventListener('abort', () => {
      window.clearTimeout(timer);
      pending.current = null;
    }, {once:true});
    window.addEventListener('pagehide', () => controller.abort(), {signal});
    document.addEventListener('visibilitychange', () => controller.abort(), {signal});
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' || e.key === 'Tab') controller.abort();
    }, {signal});
    document.addEventListener('pointerdown', e => {
      if (!(e.target instanceof Element && e.target.closest('.connect'))) controller.abort();
    }, {signal, capture:true});
  }
  return <>
    <button className="connect" aria-haspopup="dialog" data-connected={!!account} onClick={openWallet}>
      {account ? <ConnectedWallet address={account.address}/> :
        <><img className="icon" alt="" src={__FAST_PREVIEW__ ? __FAST_WALLET_ICON__ : "/test4-assets/imgWalletIcon.svg"}/><span>{busy ? 'Connecting…' : 'Connect Wallet'}</span></>}
    </button>
    <dialog ref={modal} className="wa" aria-labelledby="wa-title" onCancel={close}
      onClick={e => { if (e.target === modal.current) close(); }}>
      {open && <div className="wa-body">
        <button className="wa-close" aria-label="Close wallet" onClick={close}>{sessionRef ? 'Close' : <X/>}</button>
        {account ? <>
          <h2 id="wa-title">Connected</h2>
          <p>{name} · {account.network}</p>
          <div className="wa-address">{account.address}</div>
          <div className="wa-funds" role="status">
            {funds === 'error' ? 'Balance unavailable' : !funds ? 'Loading balances…' : <>
              <div><span>BNB</span><strong>{formatUnits(funds.bnb,8)}</strong></div>
              <div><span>USDT</span><strong>{formatUnits(funds.usdt,6)}</strong></div>
            </>}
            <button onClick={refresh} disabled={!funds}>Refresh balances</button>
          </div>
          <CopyButton value={account.address} label="Copy address"/>
          <button className="wa-disconnect" onClick={disconnect}><LogOut/>Disconnect from site</button>
        </> : busy ? <><h2 id="wa-title">Check your wallet</h2><p>Approve the request in {busy}.</p></> :
          <Picker onConnect={connect} select={select} error={error} pairingIssue={pairingIssue}/>}
        <div className="wa-note"><ShieldCheck/>Address only. No signatures or transfers.</div>
      </div>}
    </dialog>
  </>;
}
