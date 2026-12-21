const assert = require('node:assert/strict')
const test = require('node:test')

async function fixture(t, saved = {}) {
  const {createPractice,roundId} = await import('../ver02/market.js')
  const {entryFlow} = await import('../ver02/entry.js')
  const {anchor,slot} = await import('../ver01/sample.js')
  let now=anchor+5000, wallet='', dialog, stored, outcome=101
  const mock=(name,value)=>{
    const old=Object.getOwnPropertyDescriptor(globalThis,name)
    Object.defineProperty(globalThis,name,{value,configurable:true})
    t.after(()=>{if(old)Object.defineProperty(globalThis,name,old);else delete globalThis[name]})
  }
  mock('location',{search:''})
  mock('navigator',{onLine:true})
  mock('sessionStorage',{setItem(key,data){
    assert.equal(key,'ca.ver02.practice.v1')
    stored=JSON.parse(data)
  }})
  const load=async(start,count)=>{
    if(!outcome)throw Error('Network unavailable')
    return Array.from({length:count},(_,i)=>({t:start+i*slot,open:100,close:outcome,high:101,low:99}))
  }
  const book=createPractice({clock:()=>0,saved,load})
  await book.tick(now,now)
  await book.activate()
  const message=(...values)=>values.join(' ')
  const ui=Object.fromEntries(['row','inside','primary','btn','act','usd','date','period','pickSide'].map(k=>[k,message]))
  const flow=entryFlow({book,ui,account:()=>wallet,sheet:title=>{dialog=title},close:()=>{dialog=''},toast(){}})
  book.onTick(flow.update)
  const id=roundId(now)+1
  const advance=async n=>{now=anchor+slot*n+5000;await book.tick(now,now)}
  return {book,id,flow,advance,get saved(){return stored},get title(){return dialog},
    start:()=>flow.start('25.00','Up',id),tap:action=>flow.handle('practice'+action),
    switchWallet:()=>{wallet='new';flow.update()},bar:value=>{outcome=value}}
}

test('wallet simulation can decline, fail, retry or approve exactly once',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const f=await fixture(t),opening=f.book.balance()
  await f.start()
  f.tap('Wallet');f.tap('Reject')
  assert.equal(f.title,'Request declined')
  f.tap('Review');f.tap('Wallet');f.tap('Examples');f.tap('Failure')
  t.mock.timers.tick(2000)
  assert.equal(f.title,'Transaction failed')
  assert.equal(f.book.balance(),opening)
  f.tap('Review');f.tap('Wallet');f.tap('Submit');f.tap('Submit')
  assert.equal(f.title,'Confirmation pending')
  assert.equal(f.book.balance(),opening)
  t.mock.timers.tick(2000)
  assert.equal(f.book.balance(),opening-2500)
  assert.equal(f.saved.picks.length,1)
  await f.start()
  assert.equal(f.title,'Entry unavailable')
})

for(const reason of ['deadline','offline','account change','dismissal']){
  test('pending entry stops on '+reason,async t=>{
    t.mock.timers.enable({apis:['setTimeout']})
    const f=await fixture(t),opening=f.book.balance()
    await f.start();f.tap('Wallet');f.tap('Submit')
    if(reason==='deadline')await f.advance(1)
    if(reason==='offline'){navigator.onLine=false;f.flow.update()}
    if(reason==='account change')f.switchWallet()
    if(reason==='dismissal')f.flow.reset()
    t.mock.timers.tick(3000)
    assert.equal(f.book.balance(),opening)
    assert.deepEqual(f.saved.picks,[])
    if(reason==='deadline')assert.equal(f.title,'Entry closed')
    if(reason==='offline'){
      assert.equal(f.title,'Connection lost')
      navigator.onLine=true;await f.tap('Retry')
      assert.equal(f.title,'Practice prediction')
    }
    if(reason==='account change')assert.equal(f.title,'Wallet changed')
  })
}

test('cancellation restores the stake once, including reload and late candle arrival',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const f=await fixture(t),opening=f.book.balance()
  await f.start();f.tap('Wallet');f.tap('Examples');f.tap('Cancel')
  t.mock.timers.tick(2000)
  assert.equal(f.title,'Round canceled')
  assert.equal(f.book.balance(),opening)
  assert.equal(f.book.lastResult.claim,'Refunded')
  const g=await fixture(t,f.saved)
  await g.advance(2)
  assert.equal(g.book.lastResult.status,'Canceled')
  assert.equal(g.book.lastResult.pl,0)
  assert.equal(g.book.record([{k:g.id,value:2500}]),false)
  assert.equal(g.book.balance(),opening)
})

for(const [bar,status,payout] of [[101,'Won',4750],[99,'Lost',0],[100,'Tied',2500]]){
  test('practice settlement waits for the closing candle then resolves '+status,async t=>{
    const f=await fixture(t),opening=f.book.balance()
    await f.start();f.tap('Confirm')
    await f.advance(1)
    assert.equal(f.book.rounds[0].status,'Live')
    f.bar(null);await f.advance(2)
    assert.equal(f.book.lastResult.status,'Settling')
    assert.equal(f.book.balance(),opening-2500)
    f.bar(bar);await f.book.refresh()
    assert.equal(f.book.lastResult.status,status)
    const claim=[{k:f.id,value:payout}]
    assert.equal(f.book.record(claim),payout>0)
    assert.equal(f.book.record(claim),false)
    assert.equal(f.book.balance(),opening-2500+payout)
  })
}
