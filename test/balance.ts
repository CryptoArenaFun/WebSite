import {useEffect, useState} from 'react';

const endpoints = ['https://bsc-dataseed.bnbchain.org','https://bsc-rpc.publicnode.com'];
const usdt = '0x55d398326f99059ff775485246999027b3197955';
export type Funds = {address:string; bnb:bigint; usdt:bigint};

export function formatUnits(value: bigint, places: number) {
  const scale = 10n ** BigInt(18 - places);
  const digits = (value / scale).toString().padStart(places + 1,'0');
  if (value > 0n && value < scale) return '<0.' + '0'.repeat(places - 1) + '1';
  return digits.slice(0,-places) + '.' + digits.slice(-places);
}

export async function readFunds(address:string, signal:AbortSignal):Promise<Funds> {
  if (!/^0x[0-9a-f]{40}$/i.test(address)) throw Error('Invalid address');
  const body = JSON.stringify([
    {jsonrpc:'2.0', id:1, method:'eth_chainId', params:[]},
    {jsonrpc:'2.0', id:2, method:'eth_getBalance', params:[address,'latest']},
    {jsonrpc:'2.0', id:3, method:'eth_call', params:[{to:usdt,data:'0x70a08231'+address.slice(2).padStart(64,'0')},'latest']},
  ]);
  for (const endpoint of endpoints) {
    if (signal.aborted) break;
    const controller = new AbortController();
    const abort = () => controller.abort();
    signal.addEventListener('abort',abort);
    const timer = setTimeout(abort,10000);
    try {
      const response = await fetch(endpoint,{method:'POST', headers:{'Content-Type':'application/json'},body,signal:controller.signal});
      if (!response.ok) continue;
      const entries: {id:number;result?:string}[] = await response.json();
      const values = new Map(entries.map(v => [v.id,v.result]));
      const bnb = values.get(2) ?? '', token = values.get(3) ?? '';
      if (values.get(1) === '0x38' && /^0x[0-9a-f]{1,64}$/i.test(bnb) && /^0x[0-9a-f]{64}$/i.test(token))
        return {address,bnb:BigInt(bnb),usdt:BigInt(token)};
    } catch { /* Retry the other BSC endpoint. */ }
    finally {clearTimeout(timer);signal.removeEventListener('abort',abort);}
  }
  throw Error('Balance unavailable');
}

export function useFunds(address?:string) {
  const [result,set] = useState<Funds | 'error'>();
  const [nonce,refresh] = useState(0);
  useEffect(() => {
    set(undefined);
    if (!address) return;
    const controller = new AbortController();
    const {signal} = controller;
    let pending = false;
    async function update() {
      if (pending || document.hidden || !address) return;
      pending = true;
      try {const funds = await readFunds(address,signal); if (!signal.aborted) set(funds);}
      catch {if (!signal.aborted) set('error');}
      finally {pending = false;}
    }
    void update();
    const timer = setInterval(update,30000);
    document.addEventListener('visibilitychange',update);
    return () => {clearInterval(timer);controller.abort();document.removeEventListener('visibilitychange',update);};
  },[address,nonce]);
  return {funds:result === 'error' || result?.address === address ? result : undefined, refresh:()=>refresh(n=>n+1)};
}
