// Public client identifier, restrict to https://cryptoarena.fun in the WalletConnect dashboard.
export const projectId = '74c63ddb2935c269606055b34510c2ae';
export const networks = {
  eip155: ['1','56','137','8453','42161','10','43114','324'],
  solana: ['5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp'],
  tron: ['0x2b6653dc'],
  bip122: ['000000000019d6689c085ae165831e93'],
};
export const namespaces = Object.fromEntries(Object.entries(networks).map(([namespace, ids]) => [
  namespace, {
    chains: ids.map(id => namespace + ':' + id),
    methods: [],
    events: namespace === 'eip155' ? ['accountsChanged', 'chainChanged'] : [],
  },
]));

export type Listing = {name: string; mobile: {native?: string; universal?: string}; image_id?: string};
export const popular: Listing[] = [
  {name:'Trust Wallet', mobile:{native:'trust://'}, image_id:'7677b54f-3486-46e2-4e37-bf8747814f00'},
  {name:'MetaMask', mobile:{native:'metamask://'}, image_id:'eebe4a7f-7166-402f-92e0-1f64ca2aa800'},
  {name:'Binance Wallet', mobile:{native:'bnc://app.binance.com/cedefi/'}, image_id:'ebac7b39-688c-41e3-7912-a4fefba74600'},
  {name:'SafePal', mobile:{native:'safepalwallet://'}, image_id:'252753e7-b783-4e03-7f77-d39864530900'},
];
export function walletLink(wallet: Listing, uri: string) {
  // Only link to wallet pairing handlers. Never pass the site URL to a dApp browser.
  const native = wallet.mobile?.native?.trim() || '';
  const web = wallet.mobile?.universal?.trim() || '';
  const allowed = /^[a-z][a-z0-9+.-]*:\/\/[a-z0-9./_-]*(?:\?uri=)?$/i.test(native)
    && !/^(?:https?|javascript|data|blob|intent|file|content|about|vbscript):/i.test(native);
  const base = allowed ? native : /^https:\/\/[a-z0-9.-]+(?:\/[a-z0-9./_-]*)?(?:\?uri=)?$/i.test(web) ? web : '';
  if (!base || !uri.startsWith('wc:')) return '';
  const prefix = base.endsWith('://') ? base : base.replace(/\?uri=$/, '').replace(/\/$/, '');
  return prefix + (prefix.endsWith('://') ? 'wc' : /\/wc$/i.test(prefix) ? '' : '/wc') + '?uri=' + encodeURIComponent(uri);
}

export async function directory(signal: AbortSignal) {
  const params = new URLSearchParams({projectId, sdks:'sign_v2', chains:Object.values(namespaces).flatMap(n => n.chains).join(',')});
  const response = await fetch('https://explorer-api.walletconnect.com/v3/wallets?' + params, {signal});
  if (!response.ok) throw Error('Directory offline');
  const body: {listings: Record<string, Listing>} = await response.json();
  const result = Object.values(body.listings).filter(w => typeof w.name === 'string' && walletLink(w, 'wc:'));
  const all = new Map(popular.map(w => [w.name, w]));
  for (const w of result) all.set(w.name, w);
  return [...all.values()];
}
