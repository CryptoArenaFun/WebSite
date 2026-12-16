const {test} = require('node:test')
const assert = require('node:assert/strict')
test('ver01 reconciles referral rewards independently of candle data',async()=>{
  const {makeSample,sum}=await import('../ver01/sample.js')
  const {people,fees,xp}=makeSample()
  assert.equal(people.filter(p=>p.status==='Active').length,1200)
  assert.equal(people.filter(p=>p.status==='Pending').length,64)
  assert.equal(new Set(people.map(p=>p.address)).size,3564)
  assert.equal(new Set(people.map(p=>p.id)).size,3564)
  assert.ok(people.every(p=>!p.last||p.last>=p.t))
  assert.equal(sum(fees.filter(f=>f.status==='Paid'),'value'),8250)
  assert.equal(sum(fees.filter(f=>f.status==='Claimable'),'value'),250)
  assert.equal(sum(fees.filter(f=>f.status==='Pending'),'value'),340)
  assert.equal(sum(people,'earned'),8500)
  assert.equal(sum(xp,'value'),6250)
})

const bars=async(t,n)=>Array.from({length:n},(_,i)=>({t:t+900000*i,open:100,close:101,high:102,low:99}))
async function fixture(){
  const {anchor}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  const book=createPractice({saved:{},clock:()=>0,load:bars})
  await book.tick(anchor+5000,anchor+5000)
  await book.activate()
  await book.activate(false)
  return book
}

test('ver01 separates real wallets from preview funds and account history',async t=>{
  const {mount}=await import('../ver01/account.js')
  const {example}=await import('../ver01/sample.js')
  const main={},results={},body={dataset:{},prepend(){}}
  const dialog={
    open:false,showModal(){this.open=true},close(){this.open=false},
    querySelector(s){return s==='button'?{focus(){}}:this.innerHTML.includes('data-a="refresh"')}
  }
  let click,predict,connections=0
  const host={
    dataset:{},
    attachShadow(){return this},
    addEventListener(type,fn){if(type==='click')click=fn},
    querySelector(s){return s==='main'?main:s==='dialog'?dialog:s==='#results'&&main.innerHTML.includes('id="results"')?results:null}
  }
  const globals={
    location:{search:''}, window:{scrollY:0,scrollTo(_x,y){this.scrollY=y}},
    document:{body,documentElement:{style:{}},createElement:()=>host,querySelector:()=>({value:'25.00'}),addEventListener(event,handler){if(event==='click')predict=handler}}
  }
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
  }
  t.mock.method(globalThis,'setInterval',()=>0)
  const books=[await fixture(),await fixture()]
  const mountView=()=>mount({book:books.shift(),css:'',logo:'',openWallet:()=>connections++})
  const press=a=>{
    const body=dialog.open?dialog.innerHTML:main.innerHTML+results.innerHTML
    assert.ok(body.includes('data-a="'+a+'"'),a)
    click({target:{closest:()=>({dataset:{a}})}})
  }
  const app=mountView()
  const checkDock=()=>{
    assert.doesNotMatch(main.innerHTML,/class="link mobile" data-a="arena"|class="back" data-a="back"/)
    assert.equal((main.innerHTML.match(/<nav class="tabs"/g)||[]).length,1)
    assert.equal((main.innerHTML.match(/class="tab-button on"/g)||[]).length,1)
    assert.equal((main.innerHTML.match(/Back to /g)||[]).length,1)
    const tabs=[...main.innerHTML.matchAll(/class="tab-button(?: on)?" data-a="(\w+)"/g)]
    assert.deepEqual(tabs.map(match=>match[1]),['home','rounds','refs','xp'])
    assert.match(main.innerHTML,/<div class="return-dock"><button type="button" class="return-link" data-a="(?:arena|back)">/)
  }
  const checkArena=()=>{
    assert.doesNotMatch(main.innerHTML,/return-dock/)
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
  checkDock()
  assert.match(main.innerHTML,/My Account/)
  assert.doesNotMatch(main.innerHTML,/425.00 USDT|Manage wallet|Manage or disconnect/)
  assert.match(main.innerHTML,/Explore with sample data/)
  press('wallet')
  assert.equal(dialog.open,false)
  assert.ok(main.innerHTML.includes(account))
  assert.match(main.innerHTML,/WalletConnect · BNB Smart Chain/)
  assert.match(main.innerHTML,/Copy address/)
  assert.match(main.innerHTML,/20\.00/)
  press('refresh')
  assert.equal(refreshes,1)
  update('error')
  assert.match(main.innerHTML,/Balance unavailable/)
  update({usdt:'0.000000',bnb:'0.00121030'})
  assert.match(main.innerHTML,/0\.00121030/)
  assert.doesNotMatch(main.innerHTML,/1,250\.00/)
  const panels=[
    ['rounds','Round History','roundGuide','#128456'],
    ['refs','Invite Friends','guide','3,500'],
    ['xp','XP History','rules','12,450 XP']
  ]
  for(const [key,title,guide,sample] of panels){
    press(key)
    checkDock()
    assert.ok(main.innerHTML.includes(title))
    assert.doesNotMatch(main.innerHTML,/Wallet Balance|data-a="disconnect"|1,250|12,450|3,500|425.00 USDT|Claimable Balance/)
    assert.ok(!main.innerHTML.includes(account))
    press(guide)
    assert.equal(dialog.open,true)
    press('close')
    press('wallet')
    assert.ok(main.innerHTML.includes(account))
    assert.match(main.innerHTML,/tab-button on" data-a="home"/)
    assert.equal(dialog.open,false)
    press(key)
    press('sample')
    assert.ok(main.innerHTML.includes('tab-button on" data-a="'+key+'"'))
    assert.ok((main.innerHTML+(host.querySelector('#results')?.innerHTML||'')).includes(sample))
    press('wallet')
    assert.equal(dialog.open,false)
    assert.match(main.innerHTML,/tab-button on" data-a="home"/)
    assert.match(main.innerHTML,/preview-dot/)
    assert.ok(main.innerHTML.includes(example))
    assert.ok(!main.innerHTML.includes(account))
    assert.match(main.innerHTML,/Exit preview/)
    assert.doesNotMatch(main.innerHTML,/data-a="disconnect"/)
    press('guest')
    assert.equal(disconnects,0)
    assert.ok(main.innerHTML.includes(account))
  }
  press('sample')
  assert.equal((main.innerHTML.match(/data-a="claim"/g)||[]).length,1)
  assert.doesNotMatch(main.innerHTML,/Play with practice USDT/)
  assert.match(main.innerHTML,/Back to Arena/)
  assert.doesNotMatch(main.innerHTML,/0\.00121030|connected-dot|disconnect-wallet/)
  for(const [a,pattern] of [
    ['rounds',/#128456/],['round:128456',/Round settlement/],
    ['back',/Round History/],['refs',/3,500/],['list',/Mina/],['person:0',/Recent commissions/],
    ['ledger:0',/Confirmed earnings/],['back',/Recent commissions/],['back',/Mina/],
    ['back',/Invite friends/],['xp',/12,450 XP/],['home',/Wallet Balance/],['claim',/Available to claim/]
  ]){
    press(a)
    checkDock()
    assert.match(main.innerHTML,/Preview/)
    assert.match(main.innerHTML+(host.querySelector('#results')?.innerHTML||''),pattern)
  }
  press('wallet')
  assert.ok(main.innerHTML.includes(example))
  assert.equal(dialog.open,false)
  assert.match(main.innerHTML,/View rewards/)
  window.scrollY=247
  press('claim')
  assert.match(main.innerHTML,/Continue to review/)
  checkDock()
  assert.match(main.innerHTML,/Back to Overview/)
  press('round:128456')
  checkDock()
  assert.match(main.innerHTML,/Back to Claim Rewards/)
  assert.match(main.innerHTML,/tab-button on" data-a="rounds"/)
  press('back')
  press('back')
  assert.equal(window.scrollY,247)
  press('claim')
  press('all')
  assert.match(dialog.innerHTML,/Claim summary/)
  assert.match(dialog.innerHTML,/>Close</)
  assert.match(dialog.innerHTML,/Sample address/)
  assert.doesNotMatch(dialog.innerHTML,/0xabcd/)
  press('close')
  press('alerts')
  assert.match(dialog.innerHTML,/Payout available/)
  press('close')
  press('arena')
  assert.match(main.innerHTML,/practiceAccount/)
  press('practiceAccount')
  press('guest')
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
  const demo=mountView()
  demo.update(account,{usdt:'20.00',bnb:'0.3'},null,controls)
  assert.ok(!main.innerHTML.includes(account))
  assert.equal((main.innerHTML.match(/data-a="claim"/g)||[]).length,1)
  assert.doesNotMatch(main.innerHTML,/Play with practice USDT/)
  assert.match(main.innerHTML,/Back to Arena/)
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  demo.update(null)
  assert.ok(main.innerHTML.includes(example))
  press('guest')
  assert.equal(disconnects,1)
  checkArena()
  predict({target:{closest:()=>({dataset:{side:'DOWN'}})},stopPropagation(){}})
  press('practiceStart')
  await new Promise(resolve=>setImmediate(resolve))
  assert.match(dialog.innerHTML,/45.24 USDT/)
  assert.match(dialog.innerHTML,/12:30–12:45 UTC/)
  assert.equal(demo.book.rounds.length,248)
  press('practiceConfirm')
  assert.equal(demo.book.rounds[0].side,'Down')
  assert.equal(demo.book.rounds.length,249)
  press('practiceRounds')
  assert.equal((main.innerHTML+results.innerHTML).match(/data-a="round:128458"/g)?.length,1)
  assert.match(results.innerHTML,/#128458/)
  assert.match(results.innerHTML,/Queued/)
  assert.match(main.innerHTML,/#128457 · 12:15–12:30 UTC/)
  assert.match(main.innerHTML,/Price to beat/)
  assert.doesNotMatch(main.innerHTML,/25\.00 USDT|round:128457/)
  const {anchor,slot}=await import('../ver01/sample.js')
  const advance=async t=>demo.book.tick(t,t)
  const reserved=demo.book.balance()
  assert.match(results.innerHTML,/data-timer=/)
  assert.equal(connections,1)
  press('round:128458')
  assert.match(main.innerHTML,/Awaiting close/)
  assert.doesNotMatch(main.innerHTML,/Verify on Binance/)
  press('back')
  await advance(anchor+slot+5000)
  assert.match(main.innerHTML,/#128458 · 12:30–12:45 UTC/)
  assert.match(main.innerHTML,/round:128458[\s\S]*Down[\s\S]*25\.00 USDT[\s\S]*\$100\.00/)
  assert.equal(demo.book.balance(),reserved)
  assert.equal(demo.book.rounds.length,249)
  await advance(anchor+2*slot+5000)
  assert.match(main.innerHTML,/#128459 · 12:45–13:00 UTC/)
  assert.doesNotMatch(main.innerHTML,/25\.00 USDT|round:128459/)
  assert.equal(demo.book.rounds.length,249)
  press('arena')
  press('practiceAccount')
  press('guest')
  checkArena()
})

test('account swipe keeps vertical scrolling, interrupted pulls and reversals on the active tab',async()=>{
  const {swipeIntent,swipeCommit}=await import('../ver01/gestures.js')
  assert.equal(swipeIntent(5,2),'pending')
  assert.equal(swipeIntent(18,30),'scroll')
  assert.equal(swipeIntent(-27,25),'scroll')
  for(const sign of [-1,1]){
    assert.equal(swipeIntent(18*sign,5),'swipe')
    assert.ok(swipeCommit(125*sign,390,0,180,false))
    assert.ok(swipeCommit(36*sign,390,.7*sign,20,false))
    assert.ok(!swipeCommit(36*sign,390,.7*sign,200,false))
    assert.ok(!swipeCommit(10*sign,390,2*sign,2,false))
    assert.ok(!swipeCommit(170*sign,390,-.9*sign,20,false))
    assert.ok(!swipeCommit(230*sign,390,1*sign,20,true))
  }
})

test('WalletConnect identifies the failing stage without disclosing pairing data or repeating a decision',async()=>{
  const {pairingIssue}=await import('../ver01/pairing.js')
  const lost=Error('Network error: wc:private-key')
  assert.equal(pairingIssue(lost,false,true).retry,true)
  assert.equal(pairingIssue(lost,true,true).retry,false)
  assert.doesNotMatch(pairingIssue(lost,false,true).message,/private-key|cancel/i)
  assert.match(pairingIssue(lost,true,true).message,/finish pairing/)
  for(const [failure,expected] of [
    [{code:4001},/declined/],
    [Error('Session cancelled or unsupported'),/BNB Smart Chain/],
    [Error('Proposal expired'),/expired/],
    [Error('Unauthorized network request'),/authorize/],
    [Error('unknown'),/prepare a connection link/]
  ]){
    const issue=pairingIssue(failure,false,true)
    assert.match(issue.message,expected)
    assert.equal(issue.retry,false)
  }
  assert.match(pairingIssue(lost,false,false).message,/offline/)
  assert.equal(pairingIssue(lost,false,false).retry,false)
})

test('browser history restores visited pages, filters and sheets without trapping Back at Arena',async()=>{
  const {navigation}=await import('../ver01/navigation.js')
  const entries=[{state:{external:true},href:'https://example.org/'},
    {state:{other:1},href:'https://cryptoarena.fun/ver01/?preview=1&haptics=1'}]
  let index=1,pop,view={mode:'arena'},visible=''
  const history={
    get state(){return entries[index].state},
    get length(){return entries.length},
    replaceState(state,_,href){entries[index]={state,href}},
    pushState(state,_,href){entries.splice(++index,Infinity,{state,href})},
    go(delta){index+=delta;pop({state:this.state})}
  }
  const win={history,get location(){return entries[index]},addEventListener(_,fn){pop=fn}}
  const router=navigation(win,()=>({...view}),next=>{view={...next}})
  const visit=page=>router.visitPage({mode:'sample',page})
  router.start(()=>visit('home'))
  assert.match(win.location.href,/preview=1/)
  assert.equal(history.state.other,1)
  visit('refs');visit('list')
  Object.assign(view,{q:'Mina',limit:50,f:{status:'Won'},y:320})
  visit('person')
  assert.equal(router.previous().page,'list')
  assert.ok(!JSON.stringify(entries).includes('Mina'))
  history.go(-1)
  assert.equal(view.page,'list')
  assert.equal(view.q,'Mina')
  assert.equal(view.limit,50)
  assert.equal(view.y,320)
  assert.equal(view.f.status,'Won')
  history.go(1)
  assert.equal(view.page,'person')
  router.back()
  visit('claim')
  assert.equal(entries.length,index+1)
  const open=name=>{
    visible=name
    router.overlay(name,()=>{visible=name},()=>{visible=''})
  }
  open('account');open('account')
  history.go(-1)
  assert.equal(visible,'')
  assert.equal(view.page,'claim')
  history.go(1)
  assert.equal(visible,'account')
  visit('round')
  assert.equal(router.previous().page,'claim')
  router.back()
  assert.equal(view.page,'claim')
  router.arena()
  assert.equal(view.mode,'arena')
  assert.equal(win.location.href,'https://cryptoarena.fun/ver01/?haptics=1')
  open('rounds');open('result')
  history.go(-1)
  assert.equal(visible,'rounds')
  history.go(1)
  assert.equal(visible,'result')
  router.close('result')
  assert.equal(visible,'')
  assert.equal(index,1)
  history.go(-1)
  assert.equal(index,0)
  assert.equal(history.state.external,true)
})

test('market accepts only complete Binance candles from the requested UTC window',async t=>{
  const {fetchCandles}=await import('../ver01/market.js')
  const {anchor,slot}=await import('../ver01/sample.js')
  const valid=[anchor,'100.0','102.00','99.0','101.0','1',anchor+slot-1]
  let response=[valid]
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.match(url,/symbol=BTCUSDT&interval=15m/)
    assert.ok(url.endsWith('startTime='+anchor+'&endTime='+(anchor+slot-1)+'&limit=1'))
    assert.equal(options.cache,'no-store')
    return {ok:true,json:async()=>response}
  })
  assert.deepEqual(await fetchCandles(anchor),await bars(anchor,1))
  for(response of [[],[valid,valid],[[anchor+1,...valid.slice(1)]],[[...valid.slice(0,6),anchor+slot]],[[anchor,100,98,97,101,1,anchor+slot-1]],[[anchor,0,102,99,'',1,anchor+slot-1]]]){
    await assert.rejects(fetchCandles(anchor))
  }
})

test('practice uses closed candles, rejects stale or duplicate entries and settles once',async()=>{
  const {anchor,slot}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  let fail=false,now=anchor+5000
  const load=async(t,n)=>{
    if(fail)throw Error('offline')
    assert.ok(n===1||t+n*slot<=now-3000)
    return bars(t,n)
  }
  const b=createPractice({saved:{},load,clock:()=>0})
  const tick=async ms=>{now=ms;await b.tick(now,now)}
  await b.activate()
  assert.equal(b.ready,false)
  await tick(now)
  assert.equal(b.rounds.length,248)
  const first=b.rounds[0]
  assert.equal(first.id,128456)
  assert.equal(first.close,101)
  assert.equal(first.pl,2250)
  assert.equal(first.claim,'Claimable')
  const start=b.balance()
  const pick={id:128458,side:'Up',entry:2500}
  assert.ok(b.enter({...pick,entry:start+1}))
  assert.ok(b.enter({...pick,entry:1.01}))
  assert.equal(b.enter(pick),'')
  assert.ok(b.enter(pick))
  assert.equal(b.balance(),start-2500)
  const r=b.rounds[0]
  assert.equal(r.status,'Queued')
  await tick(anchor+slot)
  assert.equal(r.status,'Live')
  assert.match(b.enter(pick),/closed/)
  assert.equal(r.open,100)
  assert.equal(r.close,undefined)
  await tick(anchor+2*slot+2999)
  assert.equal(r.status,'Settling')
  fail=true
  await tick(anchor+2*slot+3000)
  assert.equal(b.error,true)
  assert.equal(b.position(r.t),undefined)
  assert.equal(r.close,undefined)
  fail=false
  await b.refresh()
  assert.equal(b.position(r.t).status,'Won')
  assert.equal(r.pl,2250)
  assert.equal(b.balance(),start-2500)
  const item={k:r.id,value:4750}
  assert.equal(b.record([{k:r.id,value:4751}]),false)
  assert.equal(b.record([item,item]),false)
  assert.equal(b.record([item]),true)
  assert.equal(b.record([item]),false)
  assert.equal(b.balance(),start+2250)
  const saved={enabled:true,picks:[pick],first:first.id,claims:b.claims}
  const restored=createPractice({saved,load,clock:()=>0})
  await restored.tick(now,now)
  await restored.activate()
  assert.equal(restored.rounds.length,249)
  assert.equal(restored.balance(),b.balance())
  assert.equal(restored.position(r.t).claim,'Paid')
  assert.equal(restored.record([item]),false)
})

test('ties refund principal, losses pay zero and Down uses its own pool',async()=>{
  const {anchor}=await import('../ver01/sample.js')
  const {settle}=await import('../ver01/market.js')
  const pick={id:128457,side:'Down',entry:2500}
  const candle={t:anchor,open:100,close:101}
  const loss=settle(pick,candle)
  assert.equal(loss.pl,-2500)
  assert.equal(loss.claim,'')
  const refund=settle(pick,{...candle,close:100})
  assert.equal(refund.status,'Tied')
  assert.equal(refund.pl,0)
  assert.equal(refund.claim,'Claimable')
  const win=settle(pick,{...candle,close:99})
  assert.equal(win.pl,2024)
  assert.throws(()=>settle(pick,{...candle,t:0}))
})

test('no fabricated history on load failure or predictions against stale exchange time',async()=>{
  const {anchor}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  let elapsed=0,offline=true
  const b=createPractice({clock:()=>elapsed,saved:{},load:(t,n)=>{
    if(offline)throw Error('offline')
    return bars(t,n)
  }})
  await b.tick(anchor+100,anchor+100)
  await b.activate()
  assert.equal(b.rounds.length,0)
  assert.equal(b.error,true)
  offline=false
  await b.refresh()
  assert.equal(b.rounds[0].id,128455)
  elapsed=120001
  assert.ok(b.enter({id:128458,side:'Up',entry:500}))
})

test('public open follows the UTC interval without creating a practice entry or blocking it on failure',async()=>{
  const {anchor,slot}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  let clock=0,calls=0
  const b=createPractice({saved:{},clock:()=>clock,load:async(t,n)=>{
    if(n===1&&++calls===1)throw Error('offline')
    return bars(t,n)
  }})
  await b.tick(anchor+5000,anchor+5000)
  await b.activate()
  const balance=b.balance()
  assert.equal(await b.opening(anchor),undefined)
  assert.equal(b.error,false)
  assert.equal(b.issue({id:128458,side:'Up',entry:2500}),'')
  clock=15001
  assert.deepEqual(await Promise.all([b.opening(anchor),b.opening(anchor)]),[100,100])
  assert.equal(calls,2)
  await b.tick(anchor+slot+clock,anchor+slot)
  assert.equal(await b.opening(anchor),undefined)
  assert.equal(await b.opening(anchor+slot),100)
  assert.equal(calls,3)
  assert.equal(b.balance(),balance)
  assert.equal(b.rounds.length,248)
})
