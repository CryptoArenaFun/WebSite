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
  const session=evmSession(provider,[a],'0x1');
  let active=session.account;
  const off=session.listen(next=>active=next);
  assert.equal(active.network,'Ethereum');
  listeners.get('accountsChanged')([b]);
  listeners.get('chainChanged')('0x38');
  assert.equal(active.address,b);
  assert.equal(active.network,'BNB Smart Chain');
  listeners.get('accountsChanged')([]);
  assert.equal(active,null);
  off();
  assert.equal(listeners.size,0);
  assert.equal(evmAccount(['invalid'],'0x1'),null);
  assert.equal(evmAccount([b],'0x0'),null);
});
