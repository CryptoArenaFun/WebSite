import { getWallets } from '@wallet-standard/app';

export type Account = { address: string; network: string };
export type Connection = {
  account: Account;
  listen: (change: (next: Account | null) => void) => () => void;
  disconnect?: () => Promise<unknown>;
};
export type Choice = { name: string; detail: string; connect: () => Promise<Connection> };
type Handler = (value: unknown) => void;
export type Provider = {
  request: (request: { method: string }) => Promise<unknown>;
  on?: (event: string, handler: Handler) => void;
  removeListener?: (event: string, handler: Handler) => void;
  providers?: Provider[];
};
const chains: Record<number, string> = {
  1: 'Ethereum', 10: 'Optimism', 56: 'BNB Smart Chain', 97: 'BNB Testnet', 137: 'Polygon',
  42161: 'Arbitrum', 43114: 'Avalanche', 8453: 'Base', 11155111: 'Sepolia', 324: 'zkSync Era',
};
export function evmAccount(accounts: unknown, chain: unknown): Account | null {
  const address = Array.isArray(accounts) && accounts[0];
  const id = typeof chain === 'string' && /^(0x[0-9a-f]+|[0-9]+)$/i.test(chain) ? Number(chain) : 0;
  if (!Number.isSafeInteger(id) || id < 1 || typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address)) return null;
  return { address, network: chains[id] || 'Chain ' + id };
}
export function evmSession(provider: Provider, accounts: unknown, chain: unknown): Connection {
  const account = evmAccount(accounts, chain);
  if (!account) throw Error('Invalid wallet response');
  return {
    account,
    listen(change) {
      const events: Record<string, Handler> = {
        accountsChanged: value => change(evmAccount(accounts = value, chain)),
        chainChanged: value => change(evmAccount(accounts, chain = value)),
        disconnect: () => change(null),
      };
      for (const [event, fn] of Object.entries(events)) provider.on?.(event, fn);
      return () => {
        for (const [event, fn] of Object.entries(events)) provider.removeListener?.(event, fn);
      };
    },
  };
}

export function discover(update: (choices: Choice[]) => void) {
  const providers = new Map<Provider, string>();
  const standard = getWallets();
  function refresh() {
    const choices: Choice[] = [];
    const legacy = (window as Window & {ethereum?: Provider}).ethereum;
    const all = new Map(providers);
    for (const provider of legacy?.providers || (legacy && !all.size ? [legacy] : [])) {
      if (!all.has(provider) && typeof provider?.request === 'function') all.set(provider, 'Browser wallet ' + (all.size + 1));
    }
    for (const [provider, name] of all) {
      choices.push({ name, detail: 'Browser extension · EVM', connect: async () => {
        const accounts = await provider.request({ method: 'eth_requestAccounts' });
        return evmSession(provider, accounts, await provider.request({ method: 'eth_chainId' }));
      } });
    }
    for (const wallet of standard.get()) {
      type Accounts = readonly {address: string; chains: readonly string[]}[];
      const features = wallet.features as {
        'standard:connect'?: {connect(): Promise<{accounts: Accounts}>};
        'standard:disconnect'?: {disconnect(): Promise<void>};
        'standard:events'?: {on(event: 'change', fn: (data: {accounts?: Accounts}) => void): () => void};
      };
      const connector = features['standard:connect'];
      if (!connector) continue;
      function read(accounts: Accounts) {
        const first = accounts[0];
        if (!first || typeof first.address !== 'string' || !/^[\w:.-]{8,160}$/.test(first.address)) return null;
        return {address: first.address, network: first.chains[0] || 'Wallet Standard'};
      }
      choices.push({name: wallet.name, detail: wallet.chains[0] || 'Wallet Standard', connect: async () => {
        const account = read((await connector.connect()).accounts);
        if (!account) throw Error('No account selected');
        return {
          account,
          listen: change => features['standard:events']?.on('change', event => {
            if (event.accounts) change(read(event.accounts));
          }) ?? (() => {}),
          disconnect: async () => features['standard:disconnect']?.disconnect(),
        };
      }});
    }
    update(choices);
  }
  function announce(event: Event) {
    const item = (event as CustomEvent).detail;
    if (typeof item?.provider?.request !== 'function' || typeof item.info?.name !== 'string') return;
    providers.set(item.provider, item.info.name.slice(0, 60));
    refresh();
  }
  const off = [standard.on('register', refresh), standard.on('unregister', () => queueMicrotask(refresh))];
  window.addEventListener('eip6963:announceProvider', announce);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  window.addEventListener('ethereum#initialized', refresh);
  refresh();
  return () => {
    window.removeEventListener('eip6963:announceProvider', announce);
    window.removeEventListener('ethereum#initialized', refresh);
    off.forEach(fn => fn());
  };
}
