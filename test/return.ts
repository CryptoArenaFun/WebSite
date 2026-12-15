export type PairMode = 'app' | 'qr';

// App links can return to this site. A QR may be scanned on another device.
export function pairingOptions(mode: PairMode, origin: string) {
  const home = __FAST_PREVIEW__ && __FAST_HOME__;
  const url = new URL(home ? '/' : __FAST_PREVIEW__ ? '/test6/' : __TAP_PREVIEW__ ? '/test2/' : '/test/', origin).href;
  return {
    customStoragePrefix: home ? (mode === 'app' ? 'cryptoarena-home-app' : 'cryptoarena-home') : __FAST_PREVIEW__
      ? (mode === 'app' ? 'cryptoarena-test6-app' : 'cryptoarena-test6')
      : __TAP_PREVIEW__
      ? (mode === 'app' ? 'cryptoarena-test2-app' : 'cryptoarena-test2')
      : (mode === 'app' ? 'cryptoarena-test-app' : 'cryptoarena-test'),
    metadata: {
      name: 'CryptoArena', description: home ? 'CryptoArena wallet connection' : 'Wallet connection test', url, icons: [url+'icon.png'],
      ...(mode === 'app' ? {redirect:{universal:url}} : {}),
    },
  };
}

export function sessionKey(mode: PairMode, topic: string) {
  return mode === 'app' ? 'app:' + topic : topic;
}
export function parseSession(key: string): {mode: PairMode; topic: string} {
  return key.startsWith('app:') ? {mode:'app',topic:key.slice(4)} : {mode:'qr',topic:key};
}
