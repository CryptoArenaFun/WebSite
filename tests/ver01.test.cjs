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
  let change,click,predict,connections=0
  const host={
    dataset:{},
    attachShadow(){return this},
    addEventListener(type,fn){if(type==='click')click=fn;if(type==='change')change=fn},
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
  const mountView=afterTap=>mount({afterTap,book:books.shift(),css:'',logo:'',openWallet:()=>connections++})
  const press=a=>{
    const body=dialog.open?dialog.innerHTML:main.innerHTML+results.innerHTML
    assert.ok(body.includes('data-a="'+a+'"'),a)
    click({target:{closest:()=>({dataset:{a}})}})
  }
  let finishWalletTap
  const app=mountView((button,run)=>{
    if(!['refresh','disconnect'].includes(button.dataset.a))return run()
    finishWalletTap=run
  })
  const checkDock=()=>{
    assert.doesNotMatch(main.innerHTML,/class="link mobile" data-a="arena"|class="back" data-a="back"/)
    const header=main.innerHTML.match(/class="chip desktop" data-a="(back|arena)">(Back to [^<]+)/)
    const dock=main.innerHTML.match(/class="return-link" data-a="(back|arena)">.*?(Back to [^<]+)/)
    assert.ok(header&&dock)
    assert.deepEqual(header.slice(1),dock.slice(1))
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
  assert.equal(refreshes,0)
  finishWalletTap()
  finishWalletTap=undefined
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
  assert.match(main.innerHTML,/Privacy & local data.*Play with practice USDT/)
  press('play')
  assert.match(main.innerHTML,/practiceAccount/)
  press('practiceAccount')
  assert.match(main.innerHTML,/Privacy & local data.*Resume practice/)
  assert.doesNotMatch(main.innerHTML,/Play with practice USDT/)
  assert.doesNotMatch(main.innerHTML,/0\.00121030|connected-dot|disconnect-wallet/)
  for(const [a,pattern] of [
    ['rounds',/#128456/],['round:128456',/Round settlement/],
    ['refs',/3,500/],['list',/Mina/],['person:0',/Recent commissions/],
    ['ledger',/Confirmed earnings/],['xp',/12,450 XP/],['claim',/Available to claim/]
  ]){
    press(a)
    if(['rounds','list','ledger','xp'].includes(a)){
      const batch=a==='list'?25:10
      const rows=()=>results.innerHTML.match(/class="line"/g)?.length
      assert.equal(rows(),batch,a)
      assert.match(results.innerHTML,/class="card table">.*class="show-more" data-a="more">Show More .*<\/button><\/section>$/)
      press('more')
      assert.equal(rows(),batch*2,a)
    }
    checkDock()
    assert.match(main.innerHTML,/Preview/)
    assert.match(main.innerHTML+(host.querySelector('#results')?.innerHTML||''),pattern)
  }
  press('wallet')
  assert.ok(main.innerHTML.includes(example))
  assert.equal(dialog.open,false)
  assert.match(main.innerHTML,/Claimable Balance.*data-a="claim">View Payouts<\/button>/)
  assert.doesNotMatch(main.innerHTML,/View rewards|<h2>Rewards|Round payout|Referral rewards/)
  window.scrollY=247
  press('claim')
  assert.match(main.innerHTML,/data-a="all">Review Claim<.*Claim History.*Practice only · Simulated BNB fee/)
  checkDock()
  assert.match(main.innerHTML,/Back to Overview/)
  press('round:128456')
  checkDock()
  assert.match(main.innerHTML,/Back to Claim Rewards/)
  const checkDetail=(number,pick,cards)=>{
    assert.ok(main.innerHTML.includes('<h1>Round Details</h1><span class="fine">#'+number+'</span>'))
    assert.doesNotMatch(main.innerHTML,/Example pick|Practice entry|<h2>Round #/)
    assert.ok(main.innerHTML.includes('<span>Your pick</span><span>'+pick+'</span>'))
    assert.equal(main.innerHTML.match(/<section class="card/g).length,cards)
    if(cards===3)assert.match(main.innerHTML,/Blockchain Records(?:(?!<\/section>)[\s\S])*Waiting for the completed Binance candle\. Your entry is reserved\./)
    assert.doesNotMatch(main.innerHTML,/data-a="retryMarket"|>Refresh</)
  }
  checkDetail(128456,'↗︎ Up',4)
  assert.match(main.innerHTML,/>View Payout</)
  press('single:128456')
  const checked=()=>[...dialog.innerHTML.matchAll(/checked value="(\d+)"/g)].map(m=>Number(m[1]))
  const toggle=(value,checked)=>change({target:{type:'checkbox',dataset:{},value,checked}})
  assert.match(dialog.innerHTML,/Round payout #128456/)
  press('editSelection')
  assert.deepEqual(checked(),[128456])
  toggle(2,true)
  press('review')
  assert.match(dialog.innerHTML,/Round payout #128456.*Referral rewards/)
  press('editSelection')
  assert.deepEqual(checked(),[128456,2])
  toggle(2,false)
  toggle(128456,false)
  press('review')
  press('editSelection')
  assert.deepEqual(checked(),[])
  press('close')
  press('back')
  press('back')
  assert.equal(window.scrollY,247)
  press('claim')
  press('select')
  assert.ok(checked().length>1)
  assert.equal(checked().length,dialog.innerHTML.match(/type="checkbox"/g).length)
  press('close')
  press('all')
  assert.match(dialog.innerHTML,/Claim summary.*data-a="sign">Claim<\/button>/)
  assert.doesNotMatch(dialog.innerHTML,/Simulation only|Simulate claim/)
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
  assert.equal(disconnects,0)
  finishWalletTap()
  assert.equal(disconnects,1)
  assert.equal(dialog.open,false)
  assert.equal(connections,1)
  checkArena()
  assert.ok(!main.innerHTML.includes(account))
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  assert.match(main.innerHTML,/Connect Wallet/)
  location.search='?preview=1'
  let painting=false,nextView
  const demo=mountView((button,show)=>{
    if(!painting)return show()
    assert.ok(button)
    assert.equal(nextView,undefined)
    nextView=show
  })
  demo.update(account,{usdt:'20.00',bnb:'0.3'},null,controls)
  assert.ok(!main.innerHTML.includes(account))
  assert.match(main.innerHTML,/Privacy & local data.*Play with practice USDT/)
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
  painting=true
  press('practiceConfirm')
  press('practiceConfirm')
  // The press remains visible, but its original round was already recorded.
  assert.match(dialog.innerHTML,/Confirm practice entry/)
  assert.equal(demo.book.rounds[0].side,'Down')
  painting=false
  nextView()
  assert.equal(dialog.open,false)
  checkArena()
  assert.match(main.innerHTML,/practiceAccount/)
  assert.equal(demo.book.rounds.length,249)
  press('practiceAccount')
  press('rounds')
  assert.match(main.innerHTML,/class="round-filters".*My Round History.*class="select" data-a="pick:period">All Dates.*Search round ID.*class="select" data-a="pick:status">All Statuses/)
  press('pick:period')
  assert.match(dialog.innerHTML,/All Dates.*Last 7 Days.*Custom Dates/)
  press('close')
  press('pick:status')
  assert.match(dialog.innerHTML,/All Statuses.*Won.*Lost/)
  press('close')
  assert.match(main.innerHTML,/Current round.*#128457.*Not entered/)
  assert.doesNotMatch(main.innerHTML,/Earlier picks are examples|round-pair/)
  assert.match(results.innerHTML,/#128458.*Next · Entered/)
  const {anchor,slot}=await import('../ver01/sample.js')
  assert.equal(demo.book.entryAt(anchor),undefined)
  assert.equal(demo.book.entryAt(anchor+slot).side,'Down')
  press('round:128458')
  checkDetail(128458,'<span class="red">↘︎ Down</span>',3)
  assert.match(main.innerHTML,/Starts in.*14:55/)
  assert.doesNotMatch(main.innerHTML,/data-current|Awaiting close/)
  const clock=anchor+slot+5000
  await demo.book.tick(clock,clock)
  checkDetail(128458,'<span class="red">↘︎ Down</span>',3)
  assert.match(main.innerHTML,/data-current.*Current.*Ends in.*14:55/)
  press('back')
  assert.match(main.innerHTML,/Current round.*#128458.*Down.*25.00 USDT/)
  assert.equal(demo.book.enter({id:128459,entry:700,side:'Up'}),'')
  assert.match(main.innerHTML,/Current round.*#128458.*Down.*25.00 USDT/)
  assert.match(results.innerHTML,/#128459.*Up.*Next · Entered/)
  assert.equal(demo.book.entryAt(anchor+2*slot).entry,700)
  assert.equal(connections,1)
  press('round:128458')
  assert.match(main.innerHTML,/\$100.00.*Open.*\$101.00.*Current.*Ends in.*14:55/)
  assert.doesNotMatch(main.innerHTML,/Verify on Binance/)
  const end=anchor+2*slot
  await demo.book.tick(end,end)
  checkDetail(128458,'↘︎ Down',4)
  assert.match(main.innerHTML,/Awaiting close.*Waiting for the completed Binance candle/)
  await demo.book.tick(end+5000,end+5000)
  checkDetail(128458,'↘︎ Down',4)
  assert.match(main.innerHTML,/Lost.*Claim History/)
  press('back')
  press('round:128459')
  checkDetail(128459,'<span class="green">↗︎ Up</span>',3)
  press('back')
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

test('press feedback starts at activation and cancelled scrolls and swipes stay silent',async t=>{
  const {feedback}=await import('../ver01/gestures.js')
  const listeners={}
  const root={host:{},addEventListener(key,fn){(listeners[key]??=[]).push(fn)}}
  const fire=(name,props={})=>{
    const event={target:button,detail:1,isPrimary:true,button:0,pointerId:1,clientX:10,clientY:8,
      preventDefault(){this.defaultPrevented=true},stopImmediatePropagation(){this.blocked=true},...props}
    for(const fn of listeners[name]||[])fn(event)
    return event
  }
  let pressed=0,waves=0
  const button={closest:()=>button,matches:()=>false,animate(){},getBoundingClientRect:()=>({width:120,height:42,left:0,top:0}),
    append(){},setAttribute(){pressed++},removeAttribute(){}}
  const globals={window:{addEventListener:root.addEventListener,setTimeout:f=>f()},document:{documentElement:{},createElement:()=>({remove(){},setAttribute(){},animate(){waves++}})}}
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
  }
  const suppress=feedback(root)
  for(const [name,props] of [['pointermove',{clientX:40}],['pointermove',{clientY:50}],['pointercancel'],['scroll'],['blur'],['swipe']]){
    fire('pointerdown')
    if(name==='swipe')suppress()
    else fire(name,props)
    fire('pointerup')
    assert.ok(fire('click').blocked)
    assert.equal(pressed+waves,0)
  }
  fire('pointerdown')
  fire('pointerup')
  assert.equal(pressed+waves,0)
  assert.equal(fire('click').blocked,undefined)
  assert.equal(waves,1)
  assert.equal(pressed,1)
  assert.equal(fire('click',{detail:0}).blocked,undefined)
  window.matchMedia=()=>({matches:true})
  fire('pointerdown')
  fire('pointerup')
  assert.equal(pressed,1)
  fire('click')
  assert.equal(pressed,2)
  assert.equal(waves,1)
})

test('tab swipes keep a 12px gutter through reversal, cancellation and commit',async t=>{
  const {pager}=await import('../ver01/gestures.js')
  const listeners={}
  const listen=(name,fn)=>listeners[name]=fn
  const before=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{configurable:true,value:{
    scrollY:0,addEventListener:listen,matchMedia:()=>({matches:true})
  }})
  t.after(()=>{if(before)Object.defineProperty(globalThis,'window',before);else delete globalThis.window})
  const current={style:{}}
  const view={firstElementChild:current,offsetWidth:360,dataset:{index:'1'},
    classList:{add(){},remove(){}},append(node){this.other=node}}
  const main={addEventListener:listen,querySelector:s=>s==='.tab-line'?null:view}
  const commits=[]
  pager(main,{},['home','rounds','refs'],()=>({style:{},remove(){this.removed=true}}),
    key=>commits.push(key),()=>{})
  const e={isPrimary:true,button:0,pointerId:1,clientX:180,clientY:100,
    target:{closest:s=>s==='.tab-area'},timeStamp:0}
  listeners.pointerdown(e)
  listeners.pointermove({...e,clientX:0,timeStamp:150})
  const right=view.other
  assert.equal(current.style.transform,'translate3d(calc(-50% - 6px),0,0)')
  assert.equal(right.style.transform,'translate3d(calc(50% + 6px),0,0)')
  listeners.pointermove({...e,clientX:360,timeStamp:300})
  assert.ok(right.removed)
  assert.equal(current.style.transform,'translate3d(calc(50% + 6px),0,0)')
  assert.equal(view.other.style.transform,'translate3d(calc(-50% - 6px),0,0)')
  listeners.pointercancel({...e,timeStamp:320})
  assert.equal(current.style.transform,'')
  assert.ok(view.other.removed)
  assert.deepEqual(commits,[])
  listeners.pointerdown(e)
  listeners.pointermove({...e,clientX:0,timeStamp:150})
  listeners.pointerup({...e,clientX:0,timeStamp:160})
  assert.deepEqual(commits,['refs'])
  assert.equal(view.other.style.transform,'translate3d(0%,0,0)')
  assert.equal(current.style.transform,'')
})

test('a completed back swipe holds the destination until browser history arrives',async t=>{
  const {pager}=await import('../ver01/gestures.js')
  const listeners={}
  const listen=(name,fn)=>listeners[name]=fn
  const before=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{configurable:true,value:{
    innerWidth:390,innerHeight:844,scrollY:160,addEventListener:listen,matchMedia:()=>({matches:true})
  }})
  t.after(()=>{if(before)Object.defineProperty(globalThis,'window',before);else delete globalThis.window})
  const current={style:{}}
  const dest={style:{},offsetHeight:1200,remove(){this.removed=true}}
  const main={firstElementChild:current,offsetWidth:390,querySelector:()=>({offsetWidth:368}),
    classList:{add(){},remove(){}},addEventListener:listen,append(node){assert.equal(node,dest)}}
  let requested=0
  const slides=pager(main,{},[],(target,whole)=>{
    assert.equal(target,null)
    assert.equal(whole,true)
    return dest
  },assert.fail,()=>{},()=>{requested++;return true},()=>({y:240}))
  const event={isPrimary:true,button:0,pointerId:1,clientX:12,clientY:100,
    target:{closest:s=>s==='.detail-view'},timeStamp:0}
  listeners.pointerdown(event)
  listeners.pointermove({...event,clientX:245,timeStamp:130})
  listeners.pointerup({...event,clientX:245,timeStamp:145})
  assert.equal(requested,1)
  assert.equal(dest.style.top,'-80px')
  assert.equal(dest.style.transform,'translate3d(0%,0,0)')
  assert.equal(current.style.transform,'translate3d(calc(100% + 12px),0,0)')
  assert.ok(!dest.removed)
  slides.reset()
  assert.equal(dest.removed,true)
  assert.equal(current.style.transform,'')
})

test('a disabled Arena control paints on release without clicking or reacting to drags',async t=>{
  const {feedback}=await import('../ver01/gestures.js')
  const listeners={}
  const addEventListener=(name,fn)=>listeners[name]=fn
  const globals={window:{addEventListener,setTimeout:f=>f()},document:{addEventListener,documentElement:{},
    createElement:()=>({remove(){},setAttribute(){},animate(){}})}}
  for(const [key,value] of Object.entries(globals)){
    const before=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>{if(before)Object.defineProperty(globalThis,key,before);else delete globalThis[key]})
  }
  const waves=[]
  const button={disabled:true,closest:s=>s.includes('button:disabled')?button:null,
    click:assert.fail,animate(){},getBoundingClientRect:()=>({left:0,top:0,width:160,height:44}),
    setAttribute(){},removeAttribute(){},append:node=>waves.push(node.className)}
  feedback(document)
  const tap={pointerId:1,isPrimary:true,button:0,target:button,clientX:40,clientY:20}
  for(const event of ['pointermove','scroll','pointercancel']){
    listeners.pointerdown(tap)
    listeners[event]({...tap,clientX:60})
    listeners.pointerup(tap)
  }
  listeners.pointerdown(tap)
  assert.deepEqual(waves,[])
  listeners.pointerup(tap)
  assert.deepEqual(waves,['wave'])
  assert.equal(button.disabled,true)
})

test('round 128498 goes live immediately and retries a missing open without blocking the next pick',async()=>{
  const {slot,time}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  const start=time(128498)
  let elapsed=0,attempts=0
  const b=createPractice({saved:{},clock:()=>elapsed,load:async(t,n)=>{
    if(n===1&&++attempts===1)throw Error('Candle not ready')
    return bars(t,n)
  }})
  await b.tick(start-5000,start-5000)
  await b.activate()
  assert.equal(b.enter({id:128498,side:'Down',entry:2500}),'')
  const r=b.rounds[0]
  const advance=ms=>{elapsed=5000+ms;return b.tick(start+ms,start-5000)}
  await advance(0)
  assert.equal(r.status,'Live')
  assert.equal(r.open,undefined)
  assert.equal(b.error,false)
  assert.equal(b.issue({id:128499,side:'Up',entry:50}),'')
  await advance(999)
  assert.equal(attempts,1)
  await Promise.all([advance(1000),b.opening(start),b.opening(start,true)])
  assert.equal(attempts,2)
  assert.equal(r.open,100)
  assert.equal(b.livePrice(start),101)
  assert.equal(r.close,undefined)
  assert.equal(b.position(start),undefined)
  b.observe(start-slot,999,999)
  b.observe(start,500,450)
  b.observe(start,100,NaN)
  assert.equal(b.livePrice(start),101)
  b.observe(start,100,98)
  assert.equal(b.livePrice(start),98)
  assert.equal(r.pl,0)
  await advance(6000)
  assert.equal(b.livePrice(start),undefined)
  assert.equal(b.liveOpen(start),100)
  await b.tick(start+slot,start+slot-elapsed)
  assert.equal(r.status,'Settling')
  assert.equal(b.liveOpen(start),undefined)
  assert.equal(r.close,undefined)
  await b.tick(start+slot+3000,start+slot+3000-elapsed)
  assert.equal(r.status,'Lost')
  assert.equal(r.close,101)
  assert.equal(r.pl,-2500)
})

test('chart data wins over late snapshots and a slow open cannot delay settlement',async()=>{
  const {anchor,slot}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  let resolve,slow=true
  const b=createPractice({saved:{},clock:()=>0,load:(t,n)=>n===1&&slow?new Promise(res=>{resolve=res}):bars(t,n)})
  const tick=ms=>b.tick(ms,ms)
  await tick(anchor+5000)
  await b.activate()
  b.enter({id:128458,side:'Up',entry:100})
  const start=anchor+slot
  const pending=tick(start)
  await Promise.resolve()
  const r=b.rounds[0]
  assert.equal(r.status,'Live')
  b.observe(start,100,103)
  assert.equal(r.open,100)
  assert.equal(await b.opening(start,true),100)
  assert.equal(b.livePrice(start),103)
  slow=false
  await tick(start+slot+4000)
  assert.equal(r.status,'Won')
  b.observe(start+slot,110,111)
  resolve([{t:start,open:90,close:80}])
  await pending
  assert.equal(r.open,100)
  assert.equal(r.close,101)
  assert.equal(b.livePrice(start+slot),111)
})

test('a failed settlement cannot keep a later round queued or prevent its opening price',async()=>{
  const {anchor,slot}=await import('../ver01/sample.js')
  const {createPractice}=await import('../ver01/market.js')
  let fail=false
  const b=createPractice({saved:{},clock:()=>0,load:async(t,n)=>{
    if(fail&&t===anchor+slot)throw Error('Missing close')
    return bars(t,n)
  }})
  const tick=ms=>b.tick(ms,ms)
  await tick(anchor+5000)
  await b.activate()
  b.enter({id:128458,side:'Up',entry:100})
  await tick(anchor+slot)
  b.enter({id:128459,side:'Down',entry:200})
  fail=true
  await tick(anchor+2*slot+4000)
  assert.equal(b.error,true)
  assert.equal(b.rounds[0].status,'Live')
  assert.equal(b.rounds[0].open,100)
  assert.equal(b.rounds[1].status,'Settling')
  await tick(anchor+3*slot)
  assert.equal(b.rounds[0].status,'Settling')
  assert.equal(b.rounds[1].close,undefined)
  fail=false
  await b.refresh()
  assert.equal(b.rounds[1].status,'Won')
  assert.equal(b.rounds[0].close,undefined)
})
