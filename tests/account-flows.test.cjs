const test = require('node:test')
const assert = require('node:assert/strict')

// Exercise the same handlers as both the root site and the ver02 preview.
// Keep prices, storage and wallet sessions independent of external services.
async function account(t, desktop=false, afterTap) {
  const {mount}=await import('../ver02/account.js')
  const {createPractice}=await import('../ver01/market.js')
  const {anchor,slot}=await import('../ver01/sample.js')
  const book=createPractice({saved:{},clock:()=>0,load:async(t,n)=>
    Array.from({length:n},(_,i)=>({t:t+i*slot,open:100,close:i%3===0?99:101,high:102,low:98}))})
  const main={querySelector:()=>null},results={},body={dataset:{},prepend(){}}
  const contents={}
  const dialog={
    open:false,showModal(){this.open=true},close(){this.open=false},
    querySelector(s){return s==='button'?{focus(){}}:contents}
  }
  const events={}
  const root={
    addEventListener(key,fn){events[key]=fn},
    querySelector(s){
      if(s==='main')return main
      if(s==='dialog')return dialog
      if(s==='#results'&&main.innerHTML.includes('id="results"'))return results
      return null
    }
  }
  const host={dataset:{},attachShadow:()=>root}
  const globals={
    location:{search:''},
    window:{scrollY:0,scrollTo(){},matchMedia:()=>({matches:desktop,addEventListener(){}})},
    document:{body,documentElement:{style:{}},addEventListener(){},createElement:()=>host}
  }
  for(const [k,v] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{configurable:true,value:v})
    t.after(()=>{if(before)Object.defineProperty(globalThis,k,before);else delete globalThis[k]})
  }
  const app=mount({book,logo:'',css:'',openWallet(){},afterTap})
  const tap=a=>{
    const html=dialog.open?dialog.innerHTML:main.innerHTML+(results.innerHTML||'')
    assert.ok(html.includes('data-a="'+a+'"'),a)
    return events.click({target:{closest:()=>({dataset:{a}})}})
  }
  const search=value=>events.input({target:{type:'search',value}})
  const load=()=>book.tick(anchor+5000,anchor+5000)
  return {app,main,tap,results,load,search,contents,dialog}
}

test('overview outcomes retain the period on both detail and list return',async t=>{
  const {app,main,results,tap,load}=await account(t)
  app.update('0x'+'1'.repeat(40))
  tap('account');tap('sample')
  await load()
  tap('pick:period');tap('set:period:1')
  for(const outcome of ['Won','Lost']){
    tap('outcome:'+outcome)
    assert.match(results.innerHTML,/>Today</)
    assert.match(results.innerHTML,new RegExp(outcome))
    assert.doesNotMatch(results.innerHTML,outcome==='Won'?/Lost/:/Won/)
    tap(results.innerHTML.match(/data-a="(round:\d+)"/)[1])
    tap('back')
    assert.match(main.innerHTML,new RegExp('>'+outcome+'<'))
    app.routes.back()
    assert.match(main.innerHTML,/>Today</)
  }
})

test('resetting filters preserves the selected referral until Clear wallet',async t=>{
  const {app,tap,search,main,results}=await account(t)
  app.update('0x'+'1'.repeat(40))
  tap('account');tap('sample');tap('refs');tap('list')
  search('Mina');tap('person:0');tap('ledger:0')
  search('no matches here')
  assert.match(results.innerHTML,/No matches/)
  tap('clear')
  assert.match(main.innerHTML,/Clear wallet/)
  assert.match(results.innerHTML,/Mina/)
  assert.doesNotMatch(results.innerHTML,/Alex/)
  tap('ledger')
  assert.doesNotMatch(main.innerHTML,/Clear wallet/)
  assert.match(results.innerHTML,/Alex/)
})

test('a clock failure keeps results pending and Retry requests time before candles',async t=>{
  const {app,main,tap,load}=await account(t)
  app.update('0x'+'1'.repeat(40))
  tap('account');tap('sample')
  let reads=0
  app.onClockError(()=>{reads++;return load()})
  assert.match(main.innerHTML,/Binance time unavailable/)
  assert.doesNotMatch(main.innerHTML,/Round Performance/)
  await tap('retryMarket')
  assert.equal(reads,1)
  assert.match(main.innerHTML,/Round Performance/)
})

test('the open desktop wallet follows balance updates even outside Overview',async t=>{
  const {app,tap,contents,dialog}=await account(t,true)
  const address='0x'+'8'.repeat(40)
  app.update(address,'error')
  tap('account');tap('refs');tap('wallet')
  assert.match(dialog.innerHTML,/Balance unavailable/)
  app.update(address,undefined)
  assert.match(contents.innerHTML,/Loading balances/)
  app.update(address,{bnb:'0.08',usdt:'175.27'})
  assert.match(contents.innerHTML,/175\.27/)
  assert.doesNotMatch(contents.innerHTML,/Sample wallet|Balance unavailable/)
})

test('Arena shows wallet feedback before opening the connected account',async t=>{
  const queue=[]
  const {app,main,tap}=await account(t,false,(button,show)=>queue.push([button.dataset.a,show]))
  // The guest picker owns its own delay. Do not double-delay its native click.
  tap('native')
  assert.equal(queue.length,0)
  app.update('0x'+'8'.repeat(40))
  tap('account')
  assert.doesNotMatch(main.innerHTML,/My Account/)
  assert.deepEqual(queue.map(([action])=>action),['account'])
  queue.shift()[1]()
  assert.match(main.innerHTML,/My Account/)
  tap('wallet')
  assert.equal(queue[0][0],'wallet')
})
