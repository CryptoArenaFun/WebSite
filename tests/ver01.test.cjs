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
  assert.ok(people.filter(p=>p.earned>0).length>3300)
  assert.ok(people.some(p=>!p.earned && p.status==='Active'))
  assert.ok(fees.every((f,i)=>f.index===i && f.t>=people[f.i].t && f.t<=people[f.i].last))
  const earnings=new Map()
  for(const f of fees)if(f.status!=='Pending')earnings.set(f.i,(earnings.get(f.i)||0)+f.value)
  assert.ok(people.every(p=>p.earned===(earnings.get(p.i)||0)))
  assert.equal(sum(xp,'value'),12450)
  assert.equal(rounds.filter(r=>r.claim==='Claimable').reduce((n,r)=>n+r.pl+r.entry,0)+250,6000)
})

test('ver01 starts on the game and only a connected address opens the account',async t=>{
  const {mount}=await import('../ver01/account.js')
  const main={},walletBox={},results={},body={dataset:{},prepend(){}}
  const dialog={
    open:false,showModal(){this.open=true},close(){this.open=false},
    querySelector(s){return s==='button'?{focus(){}}:this.innerHTML.includes('data-a="refresh"')}
  }
  let click,connections=0
  const host={
    dataset:{},
    attachShadow(){return this},
    addEventListener(type,fn){if(type==='click')click=fn},
    querySelector(s){return s==='main'?main:s==='dialog'?dialog:s==='#wallet-info'?walletBox:s==='#results'&&main.innerHTML.includes('id="results"')?results:null}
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
    const body=dialog.open?dialog.innerHTML:main.innerHTML+results.innerHTML
    assert.ok(body.includes('data-a="'+a+'"'),a)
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
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  press('native')
  assert.equal(connections,1)
  checkArena()
  const account='0xabcdef0000000000000000000000000000000012'
  let disconnects=0,refreshes=0
  const controls={name:'WalletConnect',disconnect:async()=>{disconnects++;app.update(null);return true}}
  const update=funds=>app.update(account,funds,()=>{refreshes++},controls)
  update()
  assert.match(main.innerHTML,/connected-dot/)
  update({usdt:'20.00',bnb:'0.3'})
  checkArena()
  assert.match(main.innerHTML,/0xabcd…0012/)
  press('account')
  assert.equal(connections,1)
  assert.equal(body.dataset.panel,'')
  assert.match(main.innerHTML,/My Account/)
  assert.match(main.innerHTML,/425.00 USDT/)
  assert.match(main.innerHTML,/Demo balance/)
  assert.doesNotMatch(main.innerHTML,/Manage wallet|Manage or disconnect|Explore with sample data/)
  press('wallet')
  assert.equal(dialog.open,false)
  assert.ok(main.innerHTML.includes(account))
  assert.match(main.innerHTML,/WalletConnect · BNB Smart Chain/)
  assert.match(main.innerHTML,/Copy address/)
  assert.match(main.innerHTML,/20\.00/)
  press('refresh')
  assert.equal(refreshes,1)
  update('error')
  assert.match(walletBox.innerHTML,/Balance unavailable/)
  update({usdt:'0.000000',bnb:'0.00121030'})
  assert.match(walletBox.innerHTML,/0\.00121030/)
  assert.doesNotMatch(walletBox.innerHTML,/1,250\.00/)
  for(const [a,pattern] of [
    ['rounds',/#128456/],['round:128456',/Round settlement/],
    ['refs',/3,500/],['list',/Mina/],['person:0',/Recent commissions/],
    ['ledger',/Confirmed earnings/],['xp',/12,450 XP/],['claim',/60\.00 USDT/]
  ]){
    press(a)
    assert.match(main.innerHTML,/connected-dot/)
    assert.match(main.innerHTML,/demo-badge/)
    assert.match(main.innerHTML+(host.querySelector('#results')?.innerHTML||''),pattern)
  }
  press('all')
  assert.match(dialog.innerHTML,/Demo wallet/)
  assert.doesNotMatch(dialog.innerHTML,/0xabcd/)
  press('close')
  press('alerts')
  assert.match(dialog.innerHTML,/Payout available/)
  press('close')
  press('arena')
  checkArena()
  press('account')
  press('disconnect')
  assert.equal(disconnects,1)
  assert.equal(dialog.open,false)
  assert.equal(connections,1)
  checkArena()
  assert.ok(!main.innerHTML.includes(account))
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  assert.match(main.innerHTML,/Connect Wallet/)
  location.search='?preview=1'
  mountView()
  assert.match(main.innerHTML,/425.00 USDT/)
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  press('disconnect')
  assert.equal(disconnects,1)
  checkArena()
})
