import SignClient from '@walletconnect/sign-client';
import {projectId, namespaces} from './directory';
import {evmAccount, type Account, type Connection} from './providers';

import {pairingOptions, parseSession, sessionKey, type PairMode} from './return';

const clients = new Map<PairMode, Promise<SignClient>>();
function getClient(mode: PairMode) {
  const cached = clients.get(mode);
  if (cached) return cached;
  const client = SignClient.init({
    projectId, telemetryEnabled: false, ...pairingOptions(mode, location.origin),
  }).catch(error => {clients.delete(mode); throw error;});
  clients.set(mode,client);
  return client;
}
const reason = {code: 6000, message: 'User disconnected'};

function read(groups: Record<string, {accounts: string[]}>): Account | null {
  for (const id of Object.values(groups).flatMap(group => group.accounts)) {
    const [namespace, chain, address] = id.split(':');
    if (!/^[\w.-]{8,160}$/.test(address ?? '')) continue;
    if (namespace === 'eip155') {
      const account = evmAccount([address], chain);
      if (account) return account;
    }
  }
  return null;
}

function bind(wc: SignClient, topic: string): Connection {
  const session = wc.session.get(topic);
  const account = read(session.namespaces);
  if (!account) throw Error('Unsupported account');
  return {
    account,
    disconnect: () => wc.disconnect({topic, reason}),
    listen(change) {
      let active = account;
      function lost(event: {topic: string}) { if (event.topic === topic) change(null); }
      function update(evt: {topic: string; params: {namespaces: Parameters<typeof read>[0]}}) {
        if (evt.topic !== topic) return;
        const next = read(evt.params.namespaces);
        if (next) active = next;
        change(next);
      }
      function event(evt: {topic: string; params: {chainId: string; event: {name: string; data: unknown}}}) {
        if (evt.topic !== topic || !evt.params.chainId.startsWith('eip155:')) return;
        const {name, data} = evt.params.event;
        if (name !== 'accountsChanged' && name !== 'chainChanged') return;
        const next = name === 'accountsChanged' ? evmAccount(data, evt.params.chainId.split(':')[1]) :
          evmAccount([active.address], String(data));
        if (next) active = next;
        change(next);
      }
      wc.on('session_delete', lost).on('session_expire', lost).on('session_update', update).on('session_event', event);
      return () => {
        wc.off('session_delete', lost).off('session_expire', lost).off('session_update', update).off('session_event', event);
      };
    },
  };
}

export async function restore(key: string) {
  const {mode,topic} = parseSession(key);
  const wc = await getClient(mode);
  const session = wc.session.getAll().find(s => s.topic === topic && s.expiry > Date.now()/1000);
  if (!session) return;
  if (session.optionalNamespaces.eip155?.chains?.join() !== 'eip155:56' || !read(session.namespaces)) {
    await wc.disconnect({topic,reason});
    return;
  }
  return bind(wc, topic);
}

export async function pair(mode: PairMode, display: (uri: string) => void, signal: AbortSignal) {
  const wc = await getClient(mode);
  signal.throwIfAborted();
  const {uri, approval} = await wc.connect({requiredNamespaces: {}, optionalNamespaces: namespaces});
  if (!uri) throw Error('Missing URI');
  const pending = approval();
  const cancel = () => { void wc.core.pairing.disconnect({topic: uri.slice(3).split('@')[0]}).catch(() => {}); };
  if (signal.aborted) cancel();
  else {
    signal.addEventListener('abort', cancel, {once:true});
    display(uri);
  }
  try {
    const session = await pending;
    if (signal.aborted || !read(session.namespaces)) {
      await wc.disconnect({topic: session.topic, reason});
      throw Error('Session cancelled or unsupported');
    }
    return {connection: bind(wc, session.topic), topic: sessionKey(mode, session.topic)};
  } finally { signal.removeEventListener('abort', cancel); }
}
