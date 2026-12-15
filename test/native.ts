import { evmSession, type Connection, type Provider } from './providers';

const url = location.origin + (__FAST_PREVIEW__ ? (__FAST_HOME__ ? '/' : '/test6/') : __TAP_PREVIEW__ ? '/test2/' : '/test/');
const iconUrl = url + 'icon.png';
const name = 'CryptoArena';

async function initMetaMask() {
  const {createEVMClient} = await import('@metamask/connect-evm');
  return createEVMClient({
    dapp: {name, url, iconUrl},
    api: {supportedNetworks: {'0x38': 'https://bsc-rpc.publicnode.com'}},
    analytics: {enabled: false}, skipAutoAnnounce: true,
    ui: {preferExtension: false, showInstallModal: false},
  });
}
let mm: ReturnType<typeof initMetaMask> | undefined;
export async function metaMask(): Promise<Connection> {
  const client = await (mm ??= initMetaMask().catch(e => { mm = undefined; throw e; }));
  const {accounts, chainId} = await client.connect({chainIds: ['0x38']});
  return {
    ...evmSession(client.getProvider() as unknown as Provider, accounts, chainId),
    disconnect: () => client.disconnect(),
  };
}

