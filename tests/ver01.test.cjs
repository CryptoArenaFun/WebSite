const {test} = require('node:test')
const assert = require('node:assert/strict')
test('ver01 reconciles round and referral earnings without pending payments or principal',async()=>{
  const {makeSample,sum}=await import('../ver01/sample.js')
  const {people,rounds,fees,xp}=makeSample()
  assert.equal(people.filter(p=>p.status==='Active').length,1200)
  assert.equal(people.filter(p=>p.status==='Pending').length,64)
  assert.equal(new Set(people.map(p=>p.address)).size,3564)
  assert.equal(new Set(people.map(p=>p.id)).size,3564)
  assert.ok(people.every(p=>!p.last||p.last>=p.t))
  assert.equal(sum(rounds,'pl'),34000)
  assert.equal(rounds.filter(r=>r.status==='Won').length,152)
  assert.equal(rounds.filter(r=>r.status==='Lost').length,96)
  assert.equal(sum(fees.filter(f=>f.status==='Paid'),'value'),8250)
  assert.equal(sum(fees.filter(f=>f.status==='Claimable'),'value'),250)
  assert.equal(sum(fees.filter(f=>f.status==='Pending'),'value'),340)
  assert.equal(sum(people,'earned'),8500)
  assert.equal(sum(xp,'value'),12450)
  assert.equal(rounds.filter(r=>r.claim==='Claimable').reduce((n,r)=>n+r.pl+r.entry,0)+250,6000)
})

test('ver01 starts on the game and only a connected address opens the account',async t=>{
  const {mount}=await import('../ver01/account.js')
  const main={},dialog={open:false},body={dataset:{},prepend(){}}
  let click,connections=0
  const host={
    dataset:{},
    attachShadow(){return this},
    addEventListener(type,fn){if(type==='click')click=fn},
    querySelector(s){return s==='main'?main:s==='dialog'?dialog:null}
  }
  const globals={
    location:{search:''}, window:{scrollTo(){}},
    document:{body,documentElement:{style:{}},createElement:()=>host,addEventListener(){}}
  }
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
  }
  t.mock.method(globalThis,'setInterval',()=>0)
  const mountView=()=>mount({css:'',logo:'',openWallet:()=>connections++})
  const press=a=>{
    assert.ok(main.innerHTML.includes('data-a="'+a+'"'))
    click({target:{closest:()=>({dataset:{a}})}})
  }
  const app=mountView()
  const checkArena=()=>{
    assert.equal(body.dataset.panel,undefined)
    assert.equal(host.dataset.arena,'')
    assert.doesNotMatch(main.innerHTML,/Overview|Sample wallet|My Account/)
    assert.equal(main.innerHTML.match(/<header>/g).length,1)
  }
  checkArena()
  assert.match(main.innerHTML,/Connect Wallet/)
  press('native')
  assert.equal(connections,1)
  checkArena()
  const account='0xabcdef0000000000000000000000000000000012'
  app.update(account)
  app.update(account,{usdt:'20.00',bnb:'0.3'})
  checkArena()
  assert.match(main.innerHTML,/0xabcd…0012/)
  press('account')
  assert.equal(connections,1)
  assert.equal(body.dataset.panel,'')
  assert.match(main.innerHTML,/My Account/)
  assert.match(main.innerHTML,/20.00/)
  assert.doesNotMatch(main.innerHTML,/425.00 USDT/)
  press('arena')
  checkArena()
  press('account')
  app.update(null)
  checkArena()
  assert.match(main.innerHTML,/Connect Wallet/)
  location.search='?preview=1'
  mountView()
  assert.match(main.innerHTML,/425.00 USDT/)
  press('arena')
  checkArena()
})
