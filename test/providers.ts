export type Account = { address: string; network: string };
export type Connection = {
  account: Account;
  listen: (change: (next: Account | null) => void) => () => void;
  disconnect?: () => Promise<unknown>;
};
export type Choice = { name: string; detail: string; connect: () => Promise<Connection> };
type Handler = (value: unknown) => void;
export type Provider = {
  request: (request: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: Handler) => void;
  removeListener?: (event: string, handler: Handler) => void;
  providers?: Provider[];
};
export function evmAccount(accounts: unknown, chain: unknown): Account | null {
  const address = Array.isArray(accounts) && accounts[0];
  const id = typeof chain === 'string' && /^(0x[0-9a-f]+|[0-9]+)$/i.test(chain) ? Number(chain) : 0;
  if (id !== 56 || typeof address !== 'string' || !/^0x[0-9a-f]{40}$/i.test(address)) return null;
  return { address, network: 'BNB Smart Chain' };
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

  function refresh() {
    const choices: Choice[] = [];
    const legacy = (window as Window & {ethereum?: Provider}).ethereum;
    const all = new Map(providers);
    for (const provider of legacy?.providers || (legacy && !all.size ? [legacy] : [])) {
      if (!all.has(provider) && typeof provider?.request === 'function') all.set(provider, 'Browser wallet ' + (all.size + 1));
    }
    for (const [provider, name] of all) {
      choices.push({ name, detail: 'Browser extension · BSC', connect: async () => {
        const accounts = await provider.request({ method: 'eth_requestAccounts' });
        let chain = await provider.request({method:'eth_chainId'});
        if (chain !== '0x38') {
          await provider.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x38'}]});
          chain = await provider.request({method:'eth_chainId'});
          return evmSession(provider,await provider.request({method:'eth_accounts'}),chain);
        }
        return evmSession(provider,accounts,chain);
      } });
    }
    update(choices);
  }
  function announce(event: Event) {
    const item = (event as CustomEvent).detail;
    if (typeof item?.provider?.request !== 'function' || typeof item.info?.name !== 'string') return;
    providers.set(item.provider, item.info.name.slice(0, 60));
    refresh();
  }

  window.addEventListener('eip6963:announceProvider', announce);
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  window.addEventListener('ethereum#initialized', refresh);
  refresh();
  return () => {
    window.removeEventListener('eip6963:announceProvider', announce);
    window.removeEventListener('ethereum#initialized', refresh);

  };
}
