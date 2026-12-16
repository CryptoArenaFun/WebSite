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
  const {example}=await import('../ver01/sample.js')
  const main={},results={},body={dataset:{},prepend(){}}
  const dialog={
    open:false,showModal(){this.open=true},close(){this.open=false},
    querySelector(s){return s==='button'?{focus(){}}:this.innerHTML.includes('data-a="refresh"')}
  }
  let click,connections=0
  const host={
    dataset:{},
    attachShadow(){return this},
    addEventListener(type,fn){if(type==='click')click=fn},
    querySelector(s){return s==='main'?main:s==='dialog'?dialog:s==='#results'&&main.innerHTML.includes('id="results"')?results:null}
  }
  const globals={
    location:{search:''}, window:{scrollY:0,scrollTo(_x,y){this.scrollY=y}},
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
  assert.match(main.innerHTML,/425.00 USDT/)
  assert.doesNotMatch(main.innerHTML,/0\.00121030|connected-dot|disconnect-wallet/)
  for(const [a,pattern] of [
    ['rounds',/#128456/],['round:128456',/Round settlement/],
    ['refs',/3,500/],['list',/Mina/],['person:0',/Recent commissions/],
    ['ledger',/Confirmed earnings/],['xp',/12,450 XP/],['claim',/60\.00 USDT/]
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
  assert.match(main.innerHTML,/425.00 USDT/)
  assert.doesNotMatch(main.innerHTML,/connected-dot/)
  demo.update(null)
  assert.ok(main.innerHTML.includes(example))
  press('guest')
  assert.equal(disconnects,1)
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
