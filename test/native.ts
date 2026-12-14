import { evmSession, type Connection, type Provider } from './providers';

const url = location.origin + '/test/';
const iconUrl = url + 'icon.png';
const name = 'CryptoArena';

async function initMetaMask() {
  const {createEVMClient} = await import('@metamask/connect-evm');
  return createEVMClient({
    dapp: {name, url, iconUrl},
    api: {supportedNetworks: {'0x1': 'https://ethereum-rpc.publicnode.com'}},
    analytics: {enabled: false}, skipAutoAnnounce: true,
    ui: {preferExtension: false, showInstallModal: false},
  });
}
let mm: ReturnType<typeof initMetaMask> | undefined;
export async function metaMask(): Promise<Connection> {
  const client = await (mm ??= initMetaMask().catch(e => { mm = undefined; throw e; }));
  const {accounts, chainId} = await client.connect({chainIds: ['0x1']});
  return {
    ...evmSession(client.getProvider() as unknown as Provider, accounts, chainId),
    disconnect: () => client.disconnect(),
  };
}

async function initTon() {
  const {TonConnectUI, THEME, toUserFriendlyAddress} = await import('@tonconnect/ui');
  const ui = new TonConnectUI({
    manifestUrl: url + 'tonconnect-manifest.json', analytics: {mode: 'off'},
    uiPreferences: {theme: THEME.DARK}, actionsConfiguration: {returnStrategy: 'back'},
  });
  await ui.connectionRestored;
  return {ui, toUserFriendlyAddress};
}
let ton: ReturnType<typeof initTon> | undefined;
export async function tonConnect(): Promise<Connection> {
  const {ui, toUserFriendlyAddress} = await (ton ??= initTon().catch(e => { ton = undefined; throw e; }));
  function read() {
    const a = ui.account;
    if (!a) return null;
    const test = a.chain === '-3';
    return {address: toUserFriendlyAddress(a.address, test), network: test ? 'TON Testnet' : 'TON'};
  }
  if (!ui.connected) {
    await new Promise<void>((resolve, reject) => {
      const stop = ui.onStatusChange(w => { if (w) finish(); }, finish);
      const close = ui.onModalStateChange(state => {
        if (state.closeReason === 'action-cancelled') finish(Error('Cancelled'));
      });
      function finish(error?: unknown) {
        stop(); close();
        if (error) reject(error); else resolve();
      }
      ui.openModal().catch(finish);
    });
  }
  const account = read();
  if (!account) throw Error('No TON account');
  return { account, listen: change => ui.onStatusChange(() => change(read())), disconnect: () => ui.disconnect() };
}

export async function solana(): Promise<Connection> {
  const [{transact}, {default: bs58}] = await Promise.all([
    import('@solana-mobile/mobile-wallet-adapter-protocol'), import('bs58'),
  ]);
  const result = await transact(wallet => wallet.authorize({
    chain: 'solana:mainnet', identity: {name, uri: url, icon: 'icon.png'},
  }));
  const first = result.accounts[0];
  const bytes = 'publicKey' in first ? first.publicKey : Uint8Array.from(atob(first.address), c => c.charCodeAt(0));
  if (bytes.length !== 32) throw Error('Invalid Solana account');
  // The local association ends with transact(). Do not persist the authorization token.
  return {account: {address: bs58.encode(Uint8Array.from(bytes)), network: 'Solana'}, listen: () => () => {}};
}
