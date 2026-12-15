const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
function load(path) {
  const scope = {exports:{},require};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path,'utf8'), {
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText, scope);
  return scope.exports;
}
const {walletLink,namespaces,popular} = load('test/directory.ts');
const {evmSession,evmAccount} = load('test/providers.ts');
test('pairing uses encoded WalletConnect links and rejects executable URLs',()=>{
  const uri='wc:topic@2?relay-protocol=irn&symKey=example';
  assert.equal(walletLink(popular[0],uri),'trust://wc?uri='+encodeURIComponent(uri));
  assert.equal(walletLink(popular[1],uri),'metamask://wc?uri='+encodeURIComponent(uri));
  assert.equal(walletLink(popular[2],uri),'bnc://app.binance.com/cedefi/wc?uri='+encodeURIComponent(uri));
  assert.equal(walletLink({mobile:{native:'javascript://bad'}},uri),'');
  assert.equal(walletLink({mobile:{universal:'data:text/html,test'}},uri),'');
  assert.equal(walletLink(popular[0],'https://example.com'),'');
  assert.equal(walletLink({mobile:{universal:'https://example.com/wc/'}},uri),'https://example.com/wc?uri='+encodeURIComponent(uri));
});
test('WalletConnect requests no signing or transaction methods',()=>{
  for (const ns of Object.values(namespaces)) assert.equal(ns.methods.length,0);
});
test('EVM connection tracks account and network changes and cleans up listeners',()=>{
  const a='0x'+'b'.repeat(40),b='0x'+'a'.repeat(40);
  const listeners=new Map();
  const provider={on:(e,fn)=>listeners.set(e,fn),removeListener:e=>listeners.delete(e)};
  const session=evmSession(provider,[a],'0x38');
  let active=session.account;
  const off=session.listen(next=>active=next);
  assert.equal(active.network,'BNB Smart Chain');
  listeners.get('accountsChanged')([b]);
  listeners.get('chainChanged')('0x38');
  assert.equal(active.address,b);
  assert.equal(active.network,'BNB Smart Chain');
  listeners.get('chainChanged')('0x1');
  assert.equal(active,null);
  listeners.get('accountsChanged')([]);
  assert.equal(active,null);
  off();
  assert.equal(listeners.size,0);
  assert.equal(evmAccount(['invalid'],'0x1'),null);
  assert.equal(evmAccount([b],'0x0'),null);
});
test('only BSC mainnet is eligible',()=>{
  assert.equal(Object.keys(namespaces).join(), 'eip155');
  assert.equal(namespaces.eip155.chains.join(), 'eip155:56');
  for(const id of ['0x1','1','97','0x61','137']) assert.equal(evmAccount(['0x'+'b'.repeat(40)],id),null);
});
test('BNB and pegged USDT use 18 decimals and available amounts never round up',()=>{
  const {formatUnits}=load('test/balance.ts');
  assert.equal(formatUnits(1239999999999999999n,2),'1.23');
  assert.equal(formatUnits(0n,8),'0.00000000');
  assert.equal(formatUnits(1n,6),'<0.000001');
});
test('return URL is confined to the app path and excluded from QR proposals',()=>{
  const scope={exports:{},require,URL,__TAP_PREVIEW__:false,__FAST_PREVIEW__:false,__FAST_HOME__:false};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync('test/return.ts','utf8'),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  }).outputText,scope);
  const {pairingOptions,sessionKey,parseSession}=scope.exports;
  const origin='https://cryptoarena.fun';
  const app=pairingOptions('app',origin),qr=pairingOptions('qr',origin);
  assert.equal(app.metadata.redirect.universal,origin+'/test/');
  assert.equal(qr.metadata.redirect,undefined);
  assert.notEqual(app.customStoragePrefix,qr.customStoragePrefix);
  scope.__TAP_PREVIEW__=true;
  const second=pairingOptions('app',origin),secondQR=pairingOptions('qr',origin);
  assert.equal(second.metadata.redirect.universal,origin+'/test2/');
  assert.equal(second.metadata.icons[0],origin+'/test2/icon.png');
  assert.equal(secondQR.metadata.redirect,undefined);
  assert.equal(new Set([app,qr,second,secondQR].map(p=>p.customStoragePrefix)).size,4);
  scope.__FAST_PREVIEW__=true;
  const fast=pairingOptions('app',origin),fastQR=pairingOptions('qr',origin);
  assert.equal(fast.metadata.redirect.universal,origin+'/test6/');
  assert.equal(fast.metadata.icons[0],origin+'/test6/icon.png');
  assert.equal(fastQR.metadata.redirect,undefined);
  scope.__FAST_HOME__=true;
  const home=pairingOptions('app',origin),homeQR=pairingOptions('qr',origin);
  assert.equal(home.metadata.redirect.universal,origin+'/');
  assert.equal(home.metadata.icons[0],origin+'/icon.png');
  assert.equal(homeQR.metadata.redirect,undefined);
  assert.equal(new Set([home,homeQR,fast,fastQR].map(p=>p.customStoragePrefix)).size,4);
  assert.equal(new Set([app,qr,second,secondQR,fast,fastQR].map(p=>p.customStoragePrefix)).size,6);
  for(const mode of ['qr','app']) {
    const saved=parseSession(sessionKey(mode,'topic'));
    assert.equal(saved.mode,mode);
    assert.equal(saved.topic,'topic');
  }
  assert.equal(parseSession('legacy').topic,'legacy');
});
