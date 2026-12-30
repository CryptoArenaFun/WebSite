import {game,network,profile,desktopQuery} from './catalog.ts'
import {drawHistory} from './historyChart.ts'
import {day,date,clock,watchZone,detailZone,utcCandle} from '../ver02/localTime.ts'
import {entryFlow} from './entry.js'
import {listInput} from '../ver02/listInput.js'
import {directoryRows} from '../ver02/directory.js'
import {createPractice,candleURL,fetchCandles,roundId,pool} from './market.js'
import {navigation} from './navigation.js'
import {feedback,paint} from '../ver02/feedback.js'
import {pager,desktopGlide} from '../ver02/pager.js'
import {sheetMotion} from '../ver01/gestures.js'
import {makeSample,example,slot,anchor,sum,time} from '../ver01/sample.js'

const paths = {
  purse:'M20 8V5a2 2 0 0 0-2-2H5a2.5 2.5 0 0 0 0 5h15a1 1 0 0 1 1 1v3m0 5v2a2 2 0 0 1-2 2H5a2.5 2.5 0 0 1-2.5-2.5v-13M22 12h-5a2.5 2.5 0 0 0 0 5h5zM17.5 14.5h.1',
  group:'M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3.2 3.2 0 0 1 0 6.2M17 14a5 5 0 0 1 5 5v1',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M8 12l3 3 5-6',
  overview:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  shield:'M12 2l9 3v6q0 7-9 11Q3 18 3 11V5z',
  copy:'M8 8h13v13H8zM15 5V3H3v12h2',
  qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v4M17 21h4',
  search:'M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6',
  calendarCheck:'M7 2v4M17 2v4M3 9h18M5 4h14q2 0 2 2v13q0 2-2 2H5q-2 0-2-2V6q0-2 2-2M9 15l2 2 4-5',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
  history:'M3 11a9 9 0 1 1 2.4 7M3 5v6h6M12 7v5l3 2',
  star:'m12 3 2.8 5.8 6.4 1-4.6 4.5 1.1 6.3-5.7-3-5.7 3 1.1-6.3-4.6-4.5 6.4-1z',
  back:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
  bell:'M5 10a7 7 0 0 1 14 0v3l2 4H3l2-4zM10 20q2 3 4 0M12 2V1',
  people:'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2zM12 6a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3 3 0 0 1 0 6M17 14q5 0 5 6h-4',
  wallet:'M20 8H5a2 2 0 0 1 0-4h13v4M3 6v12a2 2 0 0 0 2 2h15V8M21 12h-6v4h6z'
}
const icon=k=>`<span class="icon ${k==='right'?'arrow':''}"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg></span>`
const arrow=icon('right')
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const formats=new Map()
function num(v,n=2){
  if(!formats.has(n))formats.set(n,new Intl.NumberFormat('en-US',{minimumFractionDigits:n,maximumFractionDigits:n}))
  return formats.get(n).format(v)
}
const usd=c=>num(c/100)+' USDT'
const cash=(c,sign=false)=>`<b class="${c>0?'green':c<0?'red':''}">${sign&&c>0?'+':''}${usd(c)}</b>`
const short=a=>a.slice(0,6)+'…'+a.slice(-4)
const period=t=>clock(t)+'–'+clock(t+slot)
const tag=(s,c='sub')=>`<span class="${c}">${s}</span>`
const small=s=>s?`<small>${s}</small>`:''
const act=(a,s,c='link')=>`<button type="button" class="${c}" data-a="${a}">${s}</button>`
const btn=(a,s,c='')=>act(a,s,'btn '+c)
const primary=(a,s)=>btn(a,s,'primary full')
const card=(s,c='')=>`<section class="card ${c}">${s}</section>`
const stack=s=>`<div class="stack">${s}</div>`
const inside=s=>`<div class="inset">${s}</div>`
const controls=s=>`<div class="controls">${s}</div>`
const heading=(s,t='')=>`<div class="heading"><h2>${s}</h2>${t}</div>`
const amount=(s,c='')=>`<div class="amount ${c}">${s}</div>`
const row=(l,r,a='')=>{
  const body=`<span>${l}</span><span>${r}${a?' '+arrow:''}</span>`
  return a?act(a,body,'row full'):`<div class="row">${body}</div>`
}
const line=(a,l,r,sl='',sr='',m='')=>act(a,`<span><b>${l}</b>${small(sl)}</span>${m}<span class="right">${r}${small(sr)}</span>${arrow}`,'line')
const split=(...items)=>`<div class="split ${items.length===3?'triple':''}">${items.map(([v,k])=>`<div><b>${v}</b>${small(k)}</div>`).join('')}</div>`
const empty=(title,desc,action='',header='')=>card(header+`<div class="empty"><h3>${title}</h3><p>${desc}</p>${action}</div>`)
const grid=(l,r,top='',bottom='')=>`<div class="grid">${top}${stack(l)}${stack(r)}${bottom}</div>`
const pages={home:'Overview',rounds:'My Rounds',round:'Round Details',refs:'Referrals',list:'My Referrals',person:'Referral Details',ledger:'Earnings History',claim:'Claim Rewards',xp:'XP & Level'}
const tabs={home:'Overview',rounds:'Rounds',refs:'Referrals',xp:'XP'}
const group={round:'rounds',list:'refs',person:'refs',ledger:'refs',claim:'home'}
const options={period:['All time','Today','Last 7 days','Last 30 days','Custom dates'],status:['All statuses','Won','Lost','Tied','Canceled','Queued','Live','Settling','Claimable','Paid','Refunded'],filter:['Confirmed','Active','Inactive','Pending','New this week','100+ rounds','No earnings'],order:['Highest earnings','Most rounds','Newest first','Last active','Wallet ID'],fee:['All statuses','Claimable','Paid','Pending'],activity:['All activity','Rounds','Invites','Zero XP']}
const fresh=()=>Object.fromEntries(Object.entries(options).map(([k,v])=>[k,v[0]]))
const pick=(k,label,compact=false)=>act('pick:'+k,esc(label)+icon('down'),'select'+(compact?' short':''))
const me='CA-KP82X'
const invite='https://cryptoarena.fun/ver03/?ref='+me
const gas='0.00001 BNB'
const levels='<span class="level"></span>'
const keys=['Payouts','Referrals','Refunds']
const storeKey=profile+'.sample'
function readSaved(){
  try{return JSON.parse(localStorage.getItem(storeKey))||{}}catch{return {}}
}
export function mount({logo,css,liveStart,openWallet,qr,shouldDismiss,afterTap=(_,show)=>show(),book=createPractice()}){
  const host=document.createElement('div')
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`<style>${css}</style><main></main><dialog aria-labelledby="modal-heading"></dialog><div class="toast" role="status" aria-atomic="true" hidden></div>`
  document.body.prepend(host)
  const find=s=>root.querySelector(s), main=find('main'), dialog=find('dialog'), notice=find('.toast')
  const saved=readSaved(), aliases=saved.aliases||{}, prefs=saved.prefs||[true,true,true]
  const alias=p=>String(aliases[p.id]??(['Mina','Alex'][p.i]||'')).slice(0,30)
  const name=p=>esc(alias(p)||p.id)
  // The Arena and real wallet views never need the simulated referral directory.
  let people,fees,inviteXP
  function ensureSample(){
    if(people)return
    const sample=makeSample()
    people=sample.people
    fees=sample.fees
    inviteXP=sample.xp
    recalculate()
  }
  const {rounds,claims}=book
  const selected=new Set()
  let xp=[],points=0,rank=0,progress=0,remaining=''
  function recalculate(){
    if(book.claimed(2))for(const item of fees)if(item.status==='Claimable')item.status='Paid'
    xp=inviteXP.concat(rounds.filter(r=>r.close!=null).map(r=>({
      round:r.id,t:r.t+slot,value:r.status==='Tied'?0:25,title:r.status==='Tied'?'Round refunded':'Round settled'
    }))).sort((a,b)=>b.t-a.t)
    points=sum(xp,'value');rank=Math.floor(points/1000);progress=points%1000/10
    remaining=num(1000-points%1000,0)+' XP to Level '+(rank+1)
  }
  let address='', funds, refresh, mode='guest', page='home', id=128456, user=0, scoped=null, f=fresh(), q='',limit=0
  let inArena=true, session, connectingFromPreview=false
  let timer, step=0, read=false
  const isSample=()=>inArena?book.enabled:mode==='sample'
  const wallet=()=>isSample()?example:address
  const balance=()=>isSample()?(book.ready?num(book.balance()/100):'—'):funds&&funds!=='error'?esc(funds.usdt):'—'
  const bnb=()=>isSample()?num(.0374-claims.length*.00001,claims.length?5:4):funds&&funds!=='error'?esc(funds.bnb):'—'
  const claimable=()=>{
    ensureSample()
    const items=rounds.filter(r=>r.claim==='Claimable').map(r=>({
      k:r.id,title:r.status==='Tied'?'Refund':'Round payout',desc:'#'+r.id+' · Includes entry',
      value:r.entry+r.pl,action:'round:'+r.id
    }))
    const pending=fees.filter(x=>x.status==='Claimable')
    if(pending.length)items.push({k:2,title:'Referral rewards',desc:pending.length+' commissions',value:sum(pending,'value'),action:'available'})
    return items
  }
  const total=()=>sum(claimable(),'value')
  function persist(){
    try{localStorage.setItem(storeKey,JSON.stringify({aliases,prefs}));return true}catch{return false}
  }
  function hideNotice(){
    clearTimeout(timer)
    if(notice)notice.hidden=true
  }
  function toast(text){
    clearTimeout(timer)
    notice.textContent=text
    notice.hidden=false
    timer=setTimeout(hideNotice,2500)
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hideNotice()})
  const routes=navigation(window,capture,display,options)
  const tabKeys=Object.keys(tabs)
  // Rebuild only across the existing layout boundary. Keep route, filters and list state.
  const desktop=window.matchMedia(desktopQuery)
  const portraitDesk=window.matchMedia(desktopQuery+' and (min-height:1170px) and (max-aspect-ratio:9/10)')
  const inspector=window.matchMedia('(min-width: 1280px)')
  let inspect
  const resizeAccount=()=>{if(!inArena)render()}
  portraitDesk.addEventListener('change',()=>{if(page==='rounds'||page==='xp')resizeAccount()})
  inspector.addEventListener('change',()=>{if(page==='rounds')resizeAccount()})
  if(desktop.addEventListener)desktop.addEventListener('change',resizeAccount)
  else desktop.addListener(resizeAccount)
  const tabLabel=text=>'<span class="tab-label">'+text+'</span>'
  function desktopMenu(){
    const icons={home:'overview',rounds:'history',refs:'group',xp:'star'}
    const active=group[page]||page
    const links=tabKeys.map(key=>act(key,icon(icons[key])+tabLabel(tabs[key])+(key===active?'<span class="tab-marker"></span>':''),key===active?'on':'')).join('')
    return '<aside class="account-nav"><div><div><nav aria-label="Account">'+links+
      '</nav></div></div></aside>'
  }
  const suppress=feedback(root)
  const slides=suppress&&pager(main,dialog,tabKeys,previewTab,nav,suppress,back,previous)
  const input=suppress&&listInput(main,(expected,key,button)=>{
    if(inArena||dialog.open||page!==expected)return
    paint(button,{},true)
    afterTap(button,()=>{if(!inArena&&!dialog.open&&page===expected)action(key,button)})
  })
  const motion=suppress&&sheetMotion(dialog,shouldDismiss,suppress,()=>{step++;entry.reset();claimInFlight=false},finishClose)
  let overflow='',refreshSheet,claimInFlight=false,returnPicker
  let flow=0,selectionVersion=0
  function finishClose(sync=true){
    flow++
    entry.reset()
    claimInFlight=false
    refreshSheet=undefined
    motion?.reset()
    if(dialog.open){
      dialog.close()
      document.documentElement.style.overflow=overflow
      if(sync)routes.close('account')
      if(sync&&returnPicker)find('[data-a="pick:'+returnPicker+'"]')?.focus({preventScroll:true})
      returnPicker=undefined
    }
  }
  function close(immediate=false){
    if(dialog.open&&motion&&!immediate)return motion.dismiss()
    step++;finishClose()
  }
  function applyPicker(key){
    // Applying a choice replaces the opener while the sheet animates out.
    if(page==='rounds')inspect=undefined
    returnPicker=key
    limit=0
    close()
    render()
  }
  function sheet(title,body,reopen=false,config={}){
    hideNotice()
    step++;slides?.reset()
    const nested=dialog.open
    if(!reopen){
      const generation=flow,selection=selectionVersion
      const {stage=title,resume,claim=false}=config
      const reopenSheet=()=>{
        // Only restore reversible views of the same, still active intent.
        if(resume){
          if(generation!==flow||!resume())
            return sheet('Practice prediction','<p>Review the current round in the Arena to start again.</p>'+btn('close','Back to Arena'),true)
          sheet(title,body,true)
          return entry.update()
        }
        if(claim&&(generation!==flow||config.terminal))
          return sheet('Claim interrupted','<p>Check available rewards before trying again.</p>'+btn('close','Done'),true)
        if(claim&&selection!==selectionVersion&&!config.choices)
          return sheet('Selection changed','<p>Review the updated amounts before continuing.</p>'+primary('review','Review Claim'),true)
        if(config.replace)return routes.close('account')
        sheet(title,body,true)
      }
      routes.overlay('account',reopenSheet,()=>{step++;finishClose(false)},{...config,stage})
    }
    const dynamic=typeof body==='function'
    let content=dynamic?body():body
    refreshSheet=dynamic?()=>{
      const next=body()
      if(next===content)return
      content=next
      dialog.querySelector('.sheet-content').innerHTML=stack(next)
    }:undefined
    dialog.innerHTML=`<div class="heading"><h2 id="modal-heading">${title}</h2>${act('close','Close')}</div><div class="sheet-content">${stack(content)}</div>`
    if(!nested){
      overflow=document.documentElement.style.overflow
      dialog.showModal()
      document.documentElement.style.overflow='hidden'
    }
    dialog.querySelector('button').focus({preventScroll:true})
    motion?.show(nested)
  }
  dialog.oncancel=e=>{
    e.preventDefault()
    if(!routes.previousStep('account'))close()
  }
  const matches=x=>{
    if(f.period==='Custom dates')return day(x.t)>=f.from&&day(x.t)<=f.to
    const n={'Today':1,'Last 7 days':7,'Last 30 days':30}[f.period]
    if(!n)return true
    const now=book.now()||anchor, key=day(x.t)
    return key>=day(now,n-1)&&key<=day(now)
  }
  const roundLabel=value=>({'All time':'All Dates','All statuses':'All Statuses','Last 7 days':'Last 7 Days','Last 30 days':'Last 30 Days','Custom dates':'Custom Dates'})[value]||value
  function dates(short=false){
    const label=f.period==='All time'&&page==='ledger'?'All dates':f.period
    const range=f.period==='Custom dates'?f.from.slice(5)+' – '+f.to.slice(5):null
    return pick('period',range||(page==='rounds'?roundLabel(label):label),short)
  }
  const search=label=>`<input type="search" autocomplete="off" aria-label="${label}" placeholder="${label}" maxlength="80" value="${esc(q)}">`
  const query=()=>q.toLowerCase().trim().replace(/^#/,'')
  function snapshot(){
    return {page,id,user,inspect,f:{...f},q,limit,scoped,y:window.scrollY||0}
  }
  function restore(state){
    ;({page,id,user,inspect,f,q,limit,scoped}=state)
    if(scoped!=null){ensureSample();if(!people[scoped])scoped=null}
  }
  const panelScrollArea=()=>find('.pager>div,.detail-view>div>:last-child')
  function capture(){
    if(inArena||(!address&&!isSample()))return {mode:'arena',y:window.scrollY||0}
    const state={...snapshot(),mode}
    if(desktop.matches){
      state.panelY=panelScrollArea()?.scrollTop
      state.listY=find('#results')?.scrollTop
    }
    return state
  }
  let waitingForData
  function position(state){
    if(!inArena&&desktop.matches){
      if(state.panelY)panelScrollArea()?.scrollTo(0,state.panelY)
      if(state.listY)find('#results')?.scrollTo(0,state.listY)
    }
    window.scrollTo(0,state.y||0)
  }
  function display(state){
    waitingForData=null
    hideNotice()
    if(dialog.open){step++;finishClose(false)}
    connectingFromPreview=false
    inArena=state.mode==='arena'||(state.mode==='wallet'&&!address)
    mode=inArena?(address?'wallet':'guest'):state.mode
    if(inArena){
      delete document.body.dataset.panel
      host.dataset.arena=''
    }else{
      delete host.dataset.arena
      document.body.dataset.panel=''
      restore({f:fresh(),q:'',limit:0,scoped:null,id:128456,user:0,...state})
    }
    const returningRow=page==='rounds'&&!inArena&&!state.inspect&&main.querySelector('.history-row.selected')?.dataset.a
    const resume=!inArena&&slides?.returning()
    if(!inArena)book.activate(mode==='sample')
    render()
    waitingForData=!inArena&&isSample()&&!book.ready&&(state.y||state.panelY||state.listY)?state:null
    position(state)
    if(returningRow)find('[data-a="'+returningRow+'"]')?.focus({preventScroll:true})
    if(resume)resume()
    input?.arrived(inArena?'arena':page)
  }
  function previous(){
    const prev=routes.previous()
    return {...snapshot(),page:group[page]||'home',q:'',limit:0,f:fresh(),y:0,...prev}
  }
  function nav(target,arg,extra={}){
    const next={...snapshot(),mode:isSample()?'sample':mode,page:target,inspect:undefined,q:'',limit:0,y:0,f:{...fresh(),...extra}}
    if(target==='round')next.id=Number(arg||rounds[0]?.id||id)
    if(target==='person')next.user=Number(arg??user)
    if(target==='ledger')next.scoped=arg!=null?Number(arg):null
    const same=!inArena&&target===page&&next.id===id&&next.user===user&&next.scoped===scoped
    routes.visitPage(next,same)
  }
  function back(){return routes.back()}
  function switchMode(next,target='home',replace=false){
    routes.visitPage({mode:next,page:target},replace)
  }
  function arena(){
    if(inArena)window.scrollTo(0,0)
    else routes.arena()
  }
  function top(returnAction,returnLabel){
    const label=isSample()?'Preview':address?short(address):'Connect Wallet'
    const dot=isSample()?'<span class="preview-dot" role="img" aria-label="Practice funds"></span>':
      address?'<span class="connected-dot" role="img" aria-label="Wallet connected"></span>':''
    const walletIcon=icon(desktop.matches?'purse':'wallet')
    const mark=dot?'<span class="wallet-mark">'+walletIcon+dot+'</span>':walletIcon
    const walletAction=inArena?(book.enabled?'practiceAccount':address?'account':'native'):'wallet'
    return `<div class="top"><header><button class="brand" data-a="arena"><img alt="" src="${logo}"><span>Crypto<b>Arena</b></span></button>
      ${inArena?'':act(returnAction,returnLabel,'chip desktop')}
      <button class="chip bell ${isSample()&&!read&&hasAlerts()?'unread':''}" aria-label="Notifications" data-a="alerts">${icon('bell')}</button>
      ${act(walletAction,mark+'<span class="wallet-label">'+label+'</span>'+(address&&!isSample()?icon('down'):''),'chip wallet-chip')}</header></div>`
  }
  let retryClock
  function onClockError(retry){
    if(retryClock||Number.isFinite(book.now()))return
    retryClock=retry
    if(!inArena&&isSample()&&needsHistory())render()
  }
  const needsHistory=()=>['home','rounds','round','claim','xp'].includes(page)
  function content(){
    if(isSample())ensureSample()
    if(isSample()&&!book.ready&&needsHistory()){
      const missingTime=retryClock&&!Number.isFinite(book.now())
      const title=missingTime?'Binance time unavailable':book.error?'Market data unavailable':'Loading Binance prices…'
      const message=missingTime?'Checking the exchange clock again. Results stay pending until the time is verified.':
        'Waiting for BTC/USDT candles. Results and balances stay pending until prices are available.'
      return stack((page==='rounds'?liveCard():'')+walletInfo()+card('<div role="status">'+heading(title)+'<p>'+message+'</p></div>'+btn('retryMarket','Retry','full')))
    }
    return isSample()?({home,rounds:roundList,round:detail,refs,list,person,ledger,claim,xp:level})[page]():real()
  }
  function previewTab(target,whole){
    // Project the previous screen without popping its filters or scroll position.
    const prev=snapshot()
    const goingBack=target==null
    const next=goingBack?previous():{...prev,page:target,f:fresh(),q:'',limit:0,y:0}
    const el=document.createElement('div')
    el.className='neighbour'
    el.dataset.page=next.page
    el.setAttribute('aria-hidden','true')
    el.setAttribute('inert','')
    try{
      restore(next)
      if(next.mode==='arena'){
        el.innerHTML=top()
        return el
      }
      el.innerHTML=whole?top('back','')+'<div class="layout"><div>'+surface()+'</div></div>':goingBack?surface():content()
      fill(el)
      if(page==='rounds'||page==='round')updateLive(el)
      for(const node of el.querySelectorAll('[id]'))node.removeAttribute('id')
      return el
    }finally{
      restore(prev)
    }
  }
  const pageTitle=()=>desktop.matches&&tabs[page]?tabs[page]:pages[page]
  function surface(){
    const sub=!tabs[page]
    const mainTitle=desktop.matches&&page==='round'?'<h1>Round #'+id+'</h1>':
      desktop.matches&&page==='claim'?'<h1>Payouts</h1>':sub?'<h1>'+pages[page]+'</h1>':
      '<h1 class="mobile">My Account</h1><h1 class="desktop">'+pageTitle()+'</h1>'
    const title=`<div class="title">${mainTitle}${sub&&desktop.matches?tag(isSample()?'Preview · '+game.source:network.name):sub?tag(page==='round'?'#'+id:'Preview','fine'):tag(isSample()?'Preview · Binance Spot':'BNB Smart Chain','desktop sub')}</div>`
    const index=tabKeys.indexOf(page)
    const menu=sub?'':`<nav class="tabs" aria-label="Account">${Object.entries(tabs).map(([k,v])=>act(k,tabLabel(v)+(page===k?'<span class="tab-line"></span>':''),page===k?'tab-button on':'tab-button')).join('')}</nav>`
    const body=sub?content():`<div class="tab-area">${menu}<div class="pager" data-index="${index}"><div>${content()}</div></div></div>`
    return title+body
  }
  function render(){
    slides?.reset()
    if(inArena){
      document.title='CryptoArena — Predict'
      main.innerHTML=top()
      return
    }
    const previousTab=desktop.matches&&main.querySelector('.account-nav nav .on')?.dataset.a
    const sidebar=desktop.matches?desktopMenu():`<aside><h2>My Account</h2>${Object.entries(pages).filter(([k])=>isSample()||tabs[k]).map(([k,v])=>act(k,v+(page===k?'':arrow),k===page?'on':'')).join('')}<hr><footer>BNB Smart Chain${small(isSample()?'Sample wallet':address?'Wallet connected':'Disconnected')}${act(isSample()?'connect':'sample',isSample()?address?'Show my wallet':'Connect wallet':'View sample')}</footer></aside>`
    const sub=!tabs[page]
    const returnAction=sub?'back':'arena'
    const returnLabel='Back to '+(sub&&routes.previous()?.mode!=='arena'?(previous().page==='rounds'?'Rounds':pages[previous().page]):'Arena')
    const dock='<div class="return-dock">'+act(returnAction,icon('back')+returnLabel,'return-link')+'</div>'
    const body=sub?'<div class="detail-view"><div>'+surface()+'</div></div>':surface()
    document.title=pageTitle()+' · CryptoArena'
    main.innerHTML='<div class="page-body">'+top(returnAction,returnLabel)+`<div class="layout">${sidebar}<div>${body}</div></div></div>`+dock
    main.querySelector('.account-nav nav .on')?.setAttribute('aria-current','page')
    for(const el of main.querySelectorAll('[data-series]')){
      const r=rounds.find(r=>String(r.t)===el.dataset.series)
      if(r)void drawHistory(el,r)
    }
    if(desktop.matches){
      desktopGlide(main,previousTab)
      // The shared tab animation handles vertical travel and label scaling.
      if(portraitDesk.matches&&previousTab&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&
         !document.documentElement.hasAttribute('data-still')){
        const from=find('.account-nav nav [data-a="'+previousTab+'"]')
        const active=find('.account-nav nav .on')
        if(from&&active&&from!==active)active.querySelector('.tab-marker')?.animate?.(
          {translate:[(from.offsetLeft-active.offsetLeft)+'px','0px']},
          {duration:255,easing:'cubic-bezier(.33333,1,.66667,1)'})
      }
    }
    main.querySelector?.('.tabs .on')?.setAttribute('aria-current','page')
    fill()
    if(page==='rounds'||page==='round')updateLive()
  }
  // The account feed is not live yet. Never treat missing values as zero or
  // substitute the sample wallet's numbers, invitations or transactions.
  function real(){
    if(!address)return stack(empty('Connect your wallet','Read your BNB and USDT balances.',primary('native','Connect wallet'))+btn('sample','Explore with sample data','full'))
    const metrics=(...labels)=>split(...labels.map(label=>['—',label]))
    const sample=btn('sample','Explore with sample data','full')
    const unavailable=tag('Unavailable','fine')
    if(page==='home')return stack(walletInfo()+
      card(heading('Earnings Summary',unavailable)+row('Rounds Profit/Loss','—','rounds')+
        row('Referral Earnings','—','refs')+'<hr>'+row('<h3>Total Profit/Loss</h3>','—')+
        small('Round and referral data are not connected yet.'))+
      sample+(desktop.matches?'':act('privacy','Privacy & local data','link full')))
    const intro=(symbol,title,description)=>'<div class="section-intro"><span class="section-icon">'+icon(symbol)+'</span><div><h2>'+title+'</h2>'+small(description)+'</div></div>'
    if(page==='rounds')return stack(liveCard()+
      card(intro('history','Round Performance','BTC/USDT · 15 min · Binance Spot')+'<hr>'+metrics('Rounds','Wins','Win rate'))+
      card(heading(desktop.matches?'Round History':'My Round History',unavailable)+'<p>Personal round history is not connected yet. The sample shows entries, results and settlements.</p><hr>'+
        row('How to verify a round','','roundGuide'))+sample)
    if(page==='refs')return stack(
      card(intro('people','Invite Friends','Personal invite links are not available yet.')+'<hr>'+
        metrics('Pending','Confirmed','Active')+row('How referrals work','','guide'))+
      card(heading('Referral Earnings',unavailable)+row('Paid','—')+row('Available to claim','—')+
        row('Pending','—')+'<hr>'+small('Pending rewards are excluded from earnings.'))+sample)
    return stack(
      card(intro('star','XP & Level','Your progress is not connected yet.')+'<hr>'+
        metrics('Level','Total XP','Next level')+row('Preview XP rules','','rules'))+
      card(heading('XP History',unavailable)+'<p>When tracking is live, each entry will show the round or invitation that earned you XP.</p>')+sample)
  }
  function walletInfo(){
    const demo=isSample()
    const provider=demo?'Sample wallet':esc(session?.name||'Connected')
    const status=demo?'Preview':funds==='error'?'Balance unavailable':funds?'Read-only':'Loading balances…'
    const compact=desktop.matches&&demo
    const info='<div class="wallet-identity">'+
      row('<h3>Wallet Balance</h3>',compact?'':tag(status,demo?'gold fine':funds==='error'?'red fine':'fine'))+
      small(provider+' · '+network.name+(demo&&!compact?' · '+me:''))+
      '<div class="wallet-address"><span class="address" dir="ltr">'+esc(compact?short(wallet()):wallet())+'</span>'+
      (compact?'<button class="copy-wallet" data-a="copy:me" aria-label="Copy address">'+icon('copy')+'</button>':act('copy:me','Copy address','link copy-wallet'))+'</div></div>'
    const balances='<div class="wallet-actions">'+
      '<div class="wallet-balances" aria-live="polite">'+
        '<div>USDT<b>'+balance()+'</b></div>'+
        '<div>BNB<b>'+bnb()+'</b></div>'+
      '</div>'+controls(btn('refresh',!demo&&funds==='error'?'Retry':'Refresh')+
        (demo?btn('guest','Exit preview','exit-preview'):btn('disconnect','Disconnect','disconnect-wallet')))+
      '</div>'
    const rewards=demo&&book.ready?'<div class="wallet-rewards">'+row('Claimable Balance'+amount(num(total()/100)+' '+tag('USDT','unit')),btn('claim',total()?'View Payouts':'History','primary compact'))+'</div>':''
    return card(info+balances+rewards,'wallet-info')
  }
  async function disconnectWallet(){
    if(!address||isSample())return
    if(!session?.disconnect)return toast('Wallet session unavailable')
    const control=find('[data-a="disconnect"]')
    if(control)control.disabled=true
    try{
      const revoked=await session.disconnect()
      if(revoked===false)toast('Disconnected here. Check connected apps in your wallet to remove access.')
    }catch{
      toast('Check the connection in your wallet.')
    }finally{
      if(control)control.disabled=false
    }
  }
  const playButton=()=>primary('play',book.played?'Resume practice':'Play with practice USDT')
  function ring(rate,label,caption,rest='var(--red)'){
    return '<div class="meter" style="--pct:'+rate+'%;--rest:'+rest+'"><div><b>'+label+'</b>'+small(caption)+'</div></div>'
  }
  function dashboard({pl,earned,played,winnings,losses,rate}){
    const walletCard=card(heading(tag(icon('purse'),'tile-icon')+'Wallet Balance',
      controls(btn('refresh','Refresh')+btn('guest','Exit preview','exit-preview')))+
      small('Sample wallet · '+network.name)+
      '<div class="currency-list"><div>'+tag('₮','coin-usdt')+'<span>'+tag(network.currency)+'<b>'+balance()+'</b></span></div>'+
      '<div>'+tag('<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12 1 19 8 16 11 12 7 8 11 5 8ZM1 12l3-3 3 3-3 3Zm8 0 3-3 3 3-3 3Zm8 0 3-3 3 3-3 3Zm-12 4 3-3 4 4 4-4 3 3-7 7Z"/></svg>','coin-bnb')+'<span>'+tag(network.native)+'<b>'+bnb()+'</b></span></div>'+
      act('copy:me',short(wallet())+' '+icon('copy'))+'</div>','funds-tile')
    const rewards=card(heading('Claimable Balance')+
      row(amount(num(total()/100)+' '+tag(network.currency)),btn('claim',total()?'View Payouts '+arrow:'History','primary')),'claim-tile')
    const earnings=card(heading('Earnings Summary',dates(true))+
      amount(cash(pl+earned,true))+small('Total Profit/Loss · Before network fees')+
      '<hr>'+row('Rounds Profit/Loss',cash(pl,true),'myRounds')+row('Referral Earnings',cash(earned,true),'myFees'))
    const perf=card(heading('Round Performance',act('myRounds','View All '+arrow))+
      '<div class="breakdown">'+ring(rate,played?num(rate)+'%':'—','Win rate',played?'var(--red)':'var(--line)')+
      '<div>'+row('Settled rounds',played)+'<hr>'+row(tag('●','green')+' Won',tag(winnings,'green'),'outcome:Won')+
      row(tag('●','red')+' Lost',tag(losses,'red'),'outcome:Lost')+'</div></div>'+small('Wins and losses only'))
    const refs=act('refs',heading(tag(icon('group'),'tile-icon')+'My Referrals',tag('View List '+arrow,'blue'))+
      split(['3,500','Total referrals'],['1,200','Active in 30 days'])+
      '<div class="bar"><i style="width:34.29%;background:var(--green)"></i></div>','card account-shortcut')
    const xp=act('xp',row('<span class="align">'+levels+'<span><b>Level '+rank+'</b>'+small(remaining)+'</span></span>',tag('View XP '+arrow,'blue'))+
      row('<h3>'+num(points,0)+' XP</h3>',tag(progress+'%','blue'))+
      '<div class="bar"><i style="width:'+progress+'%"></i></div>','card account-shortcut')
    return '<div class="account-overview dashboard"><div class="balances">'+walletCard+rewards+'</div>'+earnings+perf+refs+xp+'</div>'
  }
  function home(){
    const items=rounds.filter(matches), winnings=items.filter(r=>r.status==='Won').length, losses=items.filter(r=>r.status==='Lost').length
    const played=winnings+losses, rate=played?winnings*100/played:0
    const pl=sum(items,'pl'), earned=sum(fees.filter(x=>matches(x)&&x.status!=='Pending'),'value')
    if(desktop.matches)return dashboard({pl,earned,played,winnings,losses,rate})
    const summary=card(heading('Earnings Summary',dates(true))+row('Rounds Profit/Loss',cash(pl,true),'myRounds')+row('Referral Earnings',cash(earned,true),'myFees')+'<hr>'+row('<h3>Total Profit/Loss</h3>',cash(pl+earned,true))+small('Rounds + referrals · Before network fees')+(f.period==='All time'?'':small('Local · Wallet and claims show current totals')))
    const perf=card(heading('Round Performance',act('myRounds','View all '+arrow))+row('<b>'+played+' rounds</b>',played?num(rate)+'% win rate':'—')+`<div class="bar win"><i style="width:${rate}%"></i></div>`+row(act('outcome:Won','● '+winnings+' won','green'),act('outcome:Lost',losses+' lost ●','red'))+small('Wins and losses only'))
    return grid(summary+perf,card(act('refs',`<span class="align"><span class="bigicon blue">${icon('people')}</span><span><h3>My Referrals</h3>${small('3,500 total · 1,200 active in 30 days')}</span></span>${arrow}`,'row full'))+
      card(act('xp',row(`<span class="align">${levels}<span><h3>Level ${rank}</h3>${small(remaining)}</span></span>`,tag(num(points,0)+' XP','blue')+arrow)+'<div class="bar"><i style="width:'+progress+'%"></i></div>','full'))+
      (address?'':btn('connect','Connect wallet','full'))+act('privacy','Privacy & local data','link full'),
      '<div class="wide stack">'+walletInfo()+'</div>','<div class="wide">'+playButton()+'</div>')
  }
  const roundHeader=(status,number='')=>
    '<div class="round-head"><span class="coin">₿</span><h3>BTC/USDT</h3>'+status+
    small(game.source+' · '+game.candle)+(number?small('#'+number):'')+'</div>'
  const output='<div class="feed" id="results"></div>'
  const pickSide=r=>tag(r.side,r.side==='Up'?'green':'red')
  function countdown(end){
    const left=Math.max(0,Math.ceil((end-book.now())/1000))
    return left?String(Math.floor(left/60)).padStart(2,'0')+':'+String(left%60).padStart(2,'0'):'00:00'
  }
  const timerAt=end=>'<b data-timer="'+end+'">'+countdown(end)+'</b>'
  const priceText=value=>value?'$'+num(value):'—'
  function liveCard(){
    const current=roundId(book.now()),t=time(current)
    const entry=isSample()&&book.entryAt(t)
    const position=entry?.status==='Canceled'?'Refunded':entry?pickSide(entry):
      !isSample()?'—':book.ready?'Not entered':'Checking…'
    const body=Number.isFinite(t)?
      roundHeader(tag('● Current round','badge'),current)+
      '<div class="live-stats">'+
        '<div>Price to beat<b data-open="'+t+'">'+priceText(entry?.open||book.liveOpen(t))+'</b></div>'+
        '<div>Ends in'+timerAt(t+slot)+'</div>'+
        '<div>Your entry<b>'+position+'</b></div>'+
      '</div><div class="live-time">'+icon('clock')+'<span>'+period(t)+' Local</span>'+(entry?arrow:'')+'</div>':
      roundHeader(tag('Syncing…'))
    return '<section class="card" data-live="'+t+'">'+(entry?act('round:'+current,body,'full'):body)+'</section>'
  }
  function updateLive(scope=main){
    const live=scope.querySelector?.('[data-live]')
    const t=time(roundId(book.now()))
    if(live&&live.dataset.live!==String(t))live.outerHTML=liveCard()
    const price=scope.querySelector?.('[data-open]')
    if(!price||Number(price.dataset.open)!==t)return
    const current=scope.querySelector('[data-current]')
    const paint=()=>{
      const open=book.liveOpen(t)
      const value=priceText(book.livePrice(t))
      if(open&&price.textContent!==priceText(open))price.textContent=priceText(open)
      if(current&&current.textContent!==value)current.textContent=value
    }
    paint()
    if(price.dataset.loading)return
    if(price.textContent!=='—'&&(!current||book.livePrice(t)!=null))return
    price.dataset.loading='true'
    book.opening(t,!!current).then(()=>{
      delete price.dataset.loading
      if(price.isConnected&&time(roundId(book.now()))===t)paint()
    })
  }
  function historyTools(title,placeholder,filters){
    return '<div class="history-tools"><h2>'+title+'</h2><div>'+icon('search')+
      search(placeholder)+'</div>'+filters+'</div>'
  }
  const series=r=>r.close!=null&&r.open!=null&&desktop.matches?'<div class="series" data-series="'+r.t+'"></div>':''
  function previewRound(r){
    const settled=r.close!=null, canceled=r.status==='Canceled'
    const result=settled?usd(r.entry+r.pl):canceled?usd(r.entry):'Pending'
    return card(heading('Round #'+r.id,act('dismiss','Close','link'))+
      row(tag(r.status+(r.claim?' · '+r.claim:''),r.status==='Lost'?'red':r.status==='Won'?'green':'sub'),tag(period(r.t)+' Local'))+
      series(r)+row('Your selection',r.side)+row('Entry',usd(r.entry))+
      row(canceled?'Refund':'Payout',result)+'<hr>'+row('Profit / Loss',settled||canceled?cash(r.pl,true):'—')+
      primary('round:'+r.id,'Open Round Details '+arrow),'inspection')
  }
  function roundList(){
    if(desktop.matches){
      const controls=historyTools('Round History','Search round ID',dates()+pick('status',roundLabel(f.status)))
      const current=card(liveCard()+stack(playButton()+btn('claim','View Payouts','full')),'current-strip')
      const error=book.error?card('<p>Binance unavailable. Settlement is pending.</p>'+btn('retryMarket','Retry')):''
      const selected=inspector.matches&&inspect&&rounds.find(r=>r.id===inspect&&matches(r)&&
        (f.status==='All statuses'||[r.status,r.claim].includes(f.status))&&String(r.id).includes(query()))
      if(selected)return '<div class="account-rounds">'+current+error+'<div class="with-preview">'+
        card(controls+output,'history-panel')+previewRound(selected)+'</div></div>'
      return '<div class="account-rounds">'+current+error+card(controls+output,'history-panel')+'</div>'
    }
    const filters='<div class="round-filters"><h2>My Round History</h2>'+
      search('Search round ID')+pick('status',roundLabel(f.status))+'</div>'
    return grid(filters+output,
      liveCard()+(book.error?card('<p>Binance unavailable. Settlement is pending.</p>'+btn('retryMarket','Retry')):'')+
      playButton()+btn('claim','Claim rewards','full'))
      .replace('<div class="grid">','<div class="grid rounds">')
  }
  // One date filter for the whole mobile list, even when no rounds match.
  function roundDateHeader(label){
    const custom=f.period==='Custom dates'?' custom-range':''
    return '<div class="mini round-date-picker'+custom+'"><span>'+label+'</span>'+dates()+'</div>'
  }
  function roundLine(r){
    const status=r.status==='Queued'?'Next · Entered':r.status==='Live'?'Live · Entered':r.status
    if(desktop.matches){
      const profit=r.close!=null||r.status==='Canceled'?tag((r.pl>0?'+':'')+num(r.pl/100),r.pl>0?'green':r.pl<0?'red':''):
        r.status==='Settling'?'—':timerAt(r.status==='Queued'?r.t:r.t+slot)
      return act((inspector.matches?'inspect:':'round:')+r.id,'<b>#'+r.id+'</b>'+tag(period(r.t),'')+
        '<b>'+(r.side==='Up'?'↑ ':'↓ ')+r.side+'</b>'+tag(num(r.entry/100),'')+
        '<b>'+profit+'</b>'+tag(status+(r.claim?' · '+r.claim:''),'sub')+arrow,'line history-row'+(inspector.matches&&r.id===inspect?' selected':''))
    }
    return line('round:'+r.id,'#'+r.id,r.close!=null||r.status==='Canceled'?cash(r.pl,true):r.status==='Settling'?'—':timerAt(r.status==='Queued'?r.t:r.t+slot),
      period(r.t),status+(r.claim?' · '+r.claim:''),'<span class="middle">'+r.side+small(usd(r.entry))+'</span>')
  }
  const getRound=()=>rounds.find(r=>r.id===id)
  function chart(r){
    const quote=(label,value)=>'<div>'+tag(label)+'<b>'+priceText(value)+'</b></div>'
    const rising=r.close>r.open
    const open=quote('Open',r.open),close=quote('Close',r.close)
    const y=v=>r.high===r.low?36:6+60*(r.high-v)/(r.high-r.low)
    const top=Math.min(y(r.open),y(r.close)),height=Math.max(1.5,Math.abs(y(r.open)-y(r.close)))
    return '<div class="candle"><svg viewBox="0 0 42 72" width="42" height="72" aria-label="15 minute candle" role="img" class="'+(r.close<r.open?'red':r.close>r.open?'green':'sub')+'">'+
      '<path d="M21 '+y(r.high)+'V'+y(r.low)+'" stroke="currentColor" stroke-width="2"/><rect x="10" width="22" y="'+top+'" height="'+height+'" fill="currentColor" rx="1"/></svg>'+
      '<div>'+quote('High',r.high)+(rising?close:open)+quote('Low',r.low)+(rising?open:close)+'</div></div>'
  }
  function detail(){
    const r=getRound()
    if(!r)return empty('Round unavailable','Choose a round in your practice history.',btn('rounds','My Rounds'))
    if(r.status==='Canceled')return grid(
      card(roundHeader(tag('Canceled','badge'))+inside(date(r.t)+' · '+period(r.t)+' Local')+small(detailZone(r.t,r.t+slot))+
        heading('Your Prediction',pickSide(r))+row('Entry amount',usd(r.entry))+row('Refund',cash(r.entry))+
        row('Game fee',usd(0))+row('Round profit/loss',usd(0))),
      card(heading('Refunded')+inside('The practice pool became one-sided. Your entry was returned to your practice balance automatically. No claim or network fee is required.')+
        row('Entry transaction','Entry record','entry')+row('Round settlement','Refund record','settle')+small('Simulated records · No blockchain transfers')))
    const waiting=r.close==null,delta=r.close-r.open,won=r.status==='Won',due=r.claim==='Claimable'
    const live=r.status==='Live',queued=r.status==='Queued'
    const open=live?'<span data-open="'+r.t+'">'+priceText(r.open||book.liveOpen(r.t))+'</span>':priceText(r.open)
    const second=live?['<span data-current>'+priceText(book.livePrice(r.t))+'</span>','Current']:[priceText(r.close),'Close']
    const timing=queued?row('Starts in',timerAt(r.t)):live?row('Ends in',timerAt(r.t+slot)):row('Awaiting close',tag('Settling'))
    const badge=tag(waiting?r.status:delta===0?'Tie':delta>0?'↗ UP':'↘ DOWN',!waiting&&delta<0?'badge bearish':'badge')
    const change=tag('Price change')+' '+tag((delta>0?'+':delta<0?'-':'')+'$'+num(Math.abs(delta)),delta<0?'red':'green')
    const prices=card(roundHeader(badge)+
      '<div class="round-date">'+icon(waiting?'clock':'calendarCheck')+date(r.t)+' · '+period(r.t)+' Local</div>'+
      small(detailZone(r.t,r.t+slot))+
      series(r)+inside(waiting?split([open,'Open'],second):chart(r))+
      (waiting?timing:'<div class="price-change"><span>'+change+'</span>'+act('binance','Verify on Binance '+arrow)+'</div>'),'round-prices')
    const active=queued||live
    const direction=r.side==='Up'?'↗︎ Up':'↘︎ Down'
    const pick=active?tag(direction,r.side==='Up'?'green':'red'):direction
    const pred=card(heading('Your Prediction',tag(r.status,r.status==='Lost'?'red':waiting?'gold':'badge'))+row('Your pick',pick)+row('Entry amount',usd(r.entry))+
      row(r.status==='Tied'?'Refund':'Payout incl. entry',waiting?'Pending':usd(r.entry+r.pl))+'<hr>'+row('Round profit/loss',waiting?'—':cash(r.pl,true))+
      row(tag('Practice USDT'),won?act('math','How it’s calculated '+arrow):tag(r.claim||'')))
    const records=heading('Blockchain Records',tag('Preview'))+row('Entry transaction','Entry record','entry')+
      row('Round settlement',waiting?'Pending':'Settlement record','settle')+small('Simulated records · No blockchain transfers')
    const pending=book.error&&r.status==='Settling'?
      '<p role="status">Closing price unavailable. Your practice entry stays reserved until the candle is verified.</p>'+btn('retryMarket','Retry'):
      '<p>Waiting for the completed Binance candle. Your entry is reserved.</p>'
    if(active)return grid(prices+pred,card(records+'<hr>'+pending))
    const status=due?card(row(won?'Claimable payout':'Refund due',cash(r.entry+r.pl))+'<hr>'+primary('single:'+r.id,won?'View Payout':'View Refund')):
      card(heading(r.claim||r.status)+(waiting?pending:'<p>'+(r.status==='Lost'?'The entry amount is included in rounds profit/loss.':'Credited to the practice balance.')+'</p>'+act('log','Claim History')))
    if(desktop.matches&&!waiting)return '<div class="round-desk">'+prices+stack(pred+card(records)+status)+'</div>'
    return grid(prices+pred,card(records)+status)
  }
  function proof(which){
    const r=getRound(),entry=which==='entry', no=r.claim==='No debit'
    sheet(entry?'Entry transaction':'Round settlement',()=>{
      const pending=!entry&&r.close==null&&r.status!=='Canceled'
      return row('Round','#'+r.id)+row('Wallet',short(example))+row('Network','BNB Smart Chain')+
      row('Stage',no?'Not submitted':pending?'Pending':entry?'Accepted · Sample':r.status)+
      row(entry?'Amount':'Return incl. entry',pending?'—':usd(no?0:r.entry+(entry?0:r.pl)))+
      row('Record ID',no||pending?'—':'DEMO-'+(entry?'IN-':'OUT-')+r.id)+
      row('Transaction hash','Unavailable')+
      inside(no?'No transaction or gas fee.':pending?'No final settlement receipt yet.':'Simulation only. Each real receipt needs its own transaction hash before a BscScan link can be shown.')+
      btn(entry?'settle':'entry',entry?'See settlement':'See entry')
    })
  }
  function binance(){
    const r=getRound()
    const url=candleURL(r.t)
    sheet('Verify on Binance',()=>row('Market','BTC/USDT · Spot')+row('15m candle · UTC',utcCandle(r.t,r.t+slot))+
      row('Local',day(r.t)+' · '+period(r.t))+
      inside(row('Round open','$'+num(r.open))+row('Round close','$'+num(r.close)))+
      '<p>Compare the stored candle with a fresh request to Binance. Only the prediction and funds are simulated.</p>'+
      `<a class="btn" target="_blank" rel="noopener noreferrer" href="https://www.binance.com/en/trade/BTC_USDT?type=spot">Open Binance Spot ↗</a><a class="btn" target="_blank" rel="noopener noreferrer" href="${url}">View exact candle data ↗</a>`+
      primary('compare','Compare with Binance data')+act('dispute','Prices don’t match?'))
  }
  async function compare(){
    const r=getRound()
    sheet('Binance Spot','<p>Requesting the 15m candle…</p>',false,{replace:true})
    const token=step
    try{
      const [bar]=await fetchCandles(r.t)
      if(step!==token)return
      const match=bar.open===r.open&&bar.close===r.close
      sheet('Price comparison',row('Price','Round / Binance')+row('Open',num(r.open)+' / '+num(bar.open))+row('Close',num(r.close)+' / '+num(bar.close))+
        inside(match?'Prices match. This compares prices only.':'Prices differ. Check the original UTC candle on Binance.')+btn('binance','Back to data source'))
    }catch{if(step===token)sheet('Price data unavailable','<p>Binance did not return this candle. Try again later.</p>'+primary('compare','Retry')+btn('binance','View source'))}
  }
  function refs(){
    const paid=sum(fees.filter(x=>x.status==='Paid'),'value'),pending=sum(fees.filter(x=>x.status==='Pending'),'value')
    const inviteCard=desktop.matches?'':card(heading('<span class="align"><span class="blue">'+icon('people')+'</span>Invite friends</span>',act('guide','How it works '+arrow))+
      inside('<span class="address">'+invite.slice(8)+'</span>')+'<div class="actions space">'+btn('copy:link','Copy link','primary')+btn('share','Share & QR')+'</div>')
    const wide=desktop.matches
    const activity=desktop.matches?'<div class="breakdown">'+ring(1200/35,'34.29%','Active','#475f72')+
      '<div>'+row('Active',tag('1,200','green'),'filter:Active')+row('Inactive','2,300','filter:Inactive')+'</div></div>':
      '<div class="bar"><i style="width:34.29%;background:#00b781"></i></div>'+
      row(act('filter:Active','<i class="dot"></i>1,200 active'),act('filter:Inactive','<i class="dot off"></i>2,300 inactive'))
    const directory=card(heading('My Referrals',act('list',(wide?'View List ':'View list ')+arrow))+
      inside(act('guide',split(['10,000','Link visits'],[tag('64','gold'),'Pending'],['3,500','Confirmed']),'full'))+
      '<hr>'+row('Confirmed wallets',tag('Last 30 days'))+activity+act('filter:Pending','64 pending wallets '+arrow,wide?'btn full':'link'))
    const earnings=card(heading('Referral Earnings',tag('All time'))+row(amount('85.00 USDT','green'),tag('Confirmed','green'))+'<hr>'+row('Paid to wallet',usd(paid),'paid')+row('Available to claim',usd(8500-paid),'available')+'<hr>'+row('Pending · excluded',tag(usd(pending),'gold'),'pending')+'<hr>'+btn('ledger',(wide?'View Earnings History ':'View earnings History ')+arrow,'full'))
    if(wide){
      const link=card(heading('<span class="align">'+tag(icon('people'),'blue')+'Invite Friends</span>',act('guide','How it works '+arrow))+
        '<div class="invite-actions">'+inside('<span class="address">'+invite.slice(8)+'</span>')+
        btn('copy:link',icon('copy')+'Copy Link','primary')+btn('share',icon('qr')+'Share & QR')+'</div>'+
        row(tag('Sample link · No real referral will be registered.'),act('consent','Preview invitation flow '+arrow)),'invite-panel')
      return '<div class="account-referrals">'+link+directory+earnings+'</div>'
    }
    return grid(inviteCard+directory,earnings+btn('consent','Preview invitation flow','full')+small('Sample link · No real referral will be registered.'))
  }
  const who=p=>[p.id,p.address,alias(p)].join(' ').toLowerCase()
  // Keep the toolbars and counts stationary while only the result rows scroll.
  const resultCount='<span class="result-count sub" aria-live="polite"></span>'
  function list(){
    const placeholder='Wallet, ID or nickname'
    const filters=pick('filter',f.filter)+pick('order',f.order)
    const active=tag('<i class="dot"></i> Active in 30 days')
    const pending=act('filter:Pending','64 pending '+arrow)
    const note='<p class="center">Aliases are private to this device.</p>'
    if(desktop.matches)return stack(historyTools('Wallets',placeholder,filters)+
      row('<span class="align">'+active+pending+'</span>',resultCount)+output+note)
    return stack(search(placeholder)+controls(filters)+row(active,pending)+output+note)
  }
  function groupedRows(title,rows,actions,table=false){
    if(desktop.matches)return card(title+'<div class="group-items">'+rows+'</div>'+actions,'grouped-rows')
    return title+card(rows,table?'table':'')+actions
  }
  const feeLine=x=>line('feeInfo:'+fees.indexOf(x),'#'+x.id+' · '+name(people[x.i]),x.status==='Pending'?tag(usd(x.value),'gold'):cash(x.value,true),date(x.t)+' · '+clock(x.t),x.status)
  function person(){
    const p=people[user],pending=p.status==='Pending'
    const profile=card(row(`<span class="align"><span class="avatar">${esc((alias(p)||p.id)[0])}</span><span><h3>${name(p)}</h3>${small(short(p.address))}</span></span>`,btn('alias','Edit alias','compact'))+
      '<hr>'+row('Status',p.status)+row('Display ID',p.id)+row(pending?'Accepted':'Confirmed',date(p.t))+row('Last activity',p.last?date(p.last):'—')+
      '<hr><div class="address">'+esc(p.address)+'</div>'+act('copy:person','Copy wallet address'))
    const stats=card(split([p.count,'Eligible rounds'],[cash(p.earned),'Your earnings'])+'<hr>'+row('Commissionable volume',usd(p.earned*100))+row('View referral record','','registration'))
    const personal=fees.filter(x=>x.i===user)
    const title=heading('Recent commissions',tag('Local'))
    const note=small('Sample rewards use 1% of commissionable volume.')
    const noRewards=empty('No rewards yet',pending?'Waiting for the first eligible round.':'No commission for this wallet in the sample.')
    const recent=personal.length?groupedRows(title,personal.slice(0,5).map(feeLine).join(''),
      btn('ledger:'+user,'All earnings from '+name(p),'full'),true):
      desktop.matches?card(title+noRewards,'grouped-rows'):title+noRewards
    return grid(profile+stats,recent+note)
  }
  function ledger(){
    const scope=scoped===null?'':row(name(people[scoped]),act('ledger','Clear wallet'))
    const filters=dates()+pick('fee',f.fee)
    const placeholder='Wallet, alias or round ID'
    if(desktop.matches)return stack(historyTools('Rewards',placeholder,filters)+scope+
      '<div class="reward-totals"></div>'+row(tag('Round &amp; wallet · Local'),resultCount)+output)
    return stack(scope+controls(filters)+search(placeholder)+output)
  }
  function claim(){
    const items=claimable()
    const review=row('To wallet',short(example))+row('Est. network fee',gas)+'<hr>'+row('You receive',cash(total()))
    const submit=primary('all','Review Claim')
    const history=act('log','Claim History','link full')
    if(desktop.matches&&items.length){
      const breakdown=card(heading('Claim Breakdown',tag(items.length+' sources'))+
        '<div class="payment-rows">'+items.map(x=>line(x.action,x.title,usd(x.value),x.desc)).join('')+
        '</div>'+btn('select','Choose Amounts','full'),'payout-items')
      const recent=claims.slice(0,3).map((x,i)=>row('Practice claim #'+(claims.length-i),cash(x.value)))
      for(const r of rounds){
        if(recent.length>=3)break
        if(['Refunded','Paid'].includes(r.claim)&&!book.claimed(r.id))
          recent.push(row((r.claim==='Refunded'?'Refund':'Payout')+' #'+r.id,usd(r.entry+r.pl),'round:'+r.id))
      }
      return '<div class="round-desk payouts">'+stack(breakdown+
        card(heading('Claim History',act('log','View All '+arrow))+(recent.join('')||small('No past claims.')),'recent-claims'))+stack(
        card(heading('Claimable Balance')+amount(usd(total()))+small('Only confirmed amounts are included.'),'claim-tile')+
        card(heading('Review')+review+submit+small('Practice only · Simulated BNB fee'))+
        card(heading('Referral Rewards')+row('Paid commissions',tag('History','blue'),'paid')+row('Pending · excluded',tag(usd(sum(fees.filter(x=>x.status==='Pending'),'value')),'gold'),'pending')))+'</div>'
    }
    const payout=desktop.matches&&items.length?card(review+submit+history,'claim-review'):
      (items.length?card(review)+submit:'')+history
    return grid(card('Available to claim'+amount(usd(total()))+small('Only confirmed amounts are included.'))+
      (items.length?groupedRows(heading('Claim breakdown',tag(items.length+' sources')),
        items.map(x=>line(x.action,x.title,usd(x.value),x.desc)).join(''),btn('select','Choose Amounts','full')):empty('All caught up','No rewards are currently available.')),
      payout,
      '',items.length?'<p class="wide center">Practice only · Simulated BNB fee</p>':'')
  }
  function level(){
    const history=heading('XP History',pick('activity',f.activity,true))
    if(desktop.matches)return '<div class="xp-desk">'+card(
      '<span class="align">'+levels+'<span><h2>Level '+rank+'</h2>'+small(remaining)+'</span></span>'+
      '<div>'+row('<h3>'+num(points,0)+' XP</h3>',tag(progress+'%','blue'))+
      '<div class="bar"><i style="width:'+progress+'%"></i></div><div class="mini"><span>'+num(rank*1000,0)+' XP</span><span>'+num((rank+1)*1000,0)+' XP</span></div></div>'+
      stack(btn('rules','XP Rules')+act('levels','View Levels '+arrow)),'xp-banner')+
      '<div class="card xp-list">'+heading('XP History',controls(resultCount+pick('activity',f.activity,true)))+output+'</div>'+
      small('XP tracks your level and has no cash value.')+'</div>'
    return grid(history+output,
      card(row('<span class="align">'+levels+'<span><h2>Level '+rank+'</h2>'+tag(num(points,0)+' XP','blue')+'</span></span>',btn('rules','XP rules','compact'))+
        '<div class="bar"><i style="width:'+progress+'%"></i></div><div class="mini"><span>'+num(rank*1000,0)+'</span><span>'+num((rank+1)*1000,0)+'</span></div>'+row(remaining,tag(progress+'%','blue'),'levels'))+
      '<p class="center">XP tracks your level and has no cash value.</p>').replace('class="grid"','class="grid rounds"')
  }
  const batchSize=()=>{
    if(portraitDesk.matches&&(page==='rounds'||page==='xp'))return 24
    return page==='list'?25:page==='rounds'&&desktop.matches?7:10
  }
  function fill(scope=root,append=false){
    const out=scope.querySelector('#results')
    if(!out)return
    let items,draw,summary='',label='',batch=batchSize()
    const term=query()
    if(page==='rounds'){
      items=rounds.filter(r=>matches(r)&&(f.status==='All statuses'||[r.status,r.claim].includes(f.status))&&String(r.id).includes(term))
      draw=roundLine;label='Round List · Local'
    }else if(page==='list'){
      items=directoryRows(people,f,term,who)
      draw=p=>line('person:'+p.i,'<i class="dot '+(p.status==='Active'?'':p.status==='Pending'?'wait':'off')+'"></i>'+name(p),cash(p.earned,true),short(p.address),p.status==='Pending'?'Pending':p.count+' rounds')
      label='Wallets'
    }else if(page==='ledger'){
      items=fees.filter(x=>(scoped===null||scoped===x.i)&&matches(x)&&(f.fee==='All statuses'||x.status===f.fee)&&(who(people[x.i])+' '+x.id).includes(term))
      const confirmed=usd(sum(items.filter(x=>x.status!=='Pending'),'value'))
      const pending=usd(sum(items.filter(x=>x.status==='Pending'),'value'))
      if(desktop.matches){
        scope.querySelector('.reward-totals').innerHTML=row('Confirmed earnings',tag(confirmed,'green'))+
          row('Pending · excluded',tag(pending,'gold'))
      }else summary=card('Confirmed earnings'+amount(confirmed,'green')+'<hr>'+row('Pending · excluded',tag(pending,'gold')))
      draw=feeLine;label='Rewards · Local'
    }else{
      items=xp.filter(x=>f.activity==='All activity'||(f.activity==='Rounds'?x.round:f.activity==='Invites'?x.person!=null:!x.value))
      draw=x=>line('activity:'+xp.indexOf(x),x.title,tag((x.value?'+':'')+x.value+' XP',x.value?'blue':'sub'),x.round?'#'+x.round:name(people[x.person]),date(x.t))
      if(desktop.matches){
        summary='<div class="xp-line sub"><span>Activity</span><span>Round / Referral</span><span>Date</span><span>Earned</span></div>'
        draw=x=>act('activity:'+xp.indexOf(x),'<span class="align">'+tag(icon(x.round?'check':'group'),'tile-icon')+x.title+'</span><span>'+
          (x.round?'#'+x.round:name(people[x.person]))+'</span><span>'+date(x.t)+'</span>'+
          tag((x.value?'+':'')+x.value+' XP',x.value?'blue':'sub')+arrow,'line xp-line')
      }
      label='Activities'
    }
    const count=Math.min(items.length,batch+limit)
    const desktopRounds=page==='rounds'&&desktop.matches
    const mobileRounds=page==='rounds'&&!desktop.matches
    const tally=num(count,0)+' of '+num(items.length,0)
    const countLabel=!desktopRounds&&desktop.matches&&scope.querySelector('.result-count')
    if(countLabel)countLabel.textContent=tally
    if(!items.length){
      out.innerHTML=summary+empty('No matches','Try another search or filter.',act('clear','Clear filters'),
        mobileRounds?roundDateHeader(label):'')
      return
    }
    const columns=desktopRounds?'<div class="history-row history-labels">'+
      ['Round ID','Time (Local)','Selection','Entry (USDT)','P/L (USDT)','Status'].map(label=>tag(label,'')).join('')+'</div>':''
    // Keep existing nodes and their measured hit areas on Show More. Use
    // absolute indices so a day boundary between two batches gets one header.
    const trigger=append&&out.querySelector('button[data-a="more"]')
    let rows=''
    for(let i=trigger?limit:0;i<count;i++){
      const item=items[i]
      if(page==='rounds'&&(!i||day(item.t)!==day(items[i-1].t))){
        const label=date(item.t)
        rows+=desktopRounds?'<div class="history-date">'+label+'</div>'+columns:
          i?'<div class="mini">'+label+'</div>':roundDateHeader(label)
      }
      rows+=draw(item)
    }
    const more=count<items.length?act('more','Show More '+icon('down'),'show-more'):''
    if(trigger){
      const label=out.querySelector('[data-tally]')
      if(label)label.textContent=tally
      trigger.insertAdjacentHTML('beforebegin',rows)
      if(!more)trigger.remove()
      return
    }
    const countRow=countLabel?'':row(tag(label),'<span data-tally class="sub">'+tally+'</span>')
    out.innerHTML=desktopRounds?rows+more:summary+countRow+card(rows+more,'table')
  }
  const payoutLabel=x=>x.action.startsWith('round:')?x.title+' #'+x.k:x.title
  function chooseAmounts(){
    const choices=()=>claimable().map(x=>`<label class="row"><input type="checkbox" ${selected.has(x.k)?'checked ':''}value="${x.k}"><span>${payoutLabel(x)}</span><b>${usd(x.value)}</b></label>`)
    return sheet('Choose Amounts',()=>choices().join('')+primary('review','Continue with Selection'),false,{claim:true,choices:true})
  }
  function review(){
    const items=claimable().filter(x=>selected.has(x.k))
    if(!items.length)return sheet('Choose rewards','<p>Select at least one amount.</p>'+btn('editSelection','Choose Amounts'),false,{claim:true})
    sheet('Claim summary',items.map(x=>row(payoutLabel(x),usd(x.value))).join('')+'<hr>'+row('Sample address',short(example))+row('Network','BNB Smart Chain')+row('You receive',cash(sum(items,'value')))+row('Simulated gas',gas)+primary('sign','Claim')+btn('editSelection','Change Amounts')+act('gas','Insufficient BNB example'),false,{claim:true})
  }
  function claimOffline(){
    claimInFlight=false
    sheet('Connection lost','<p role="status">No claim was recorded. Your rewards are still available.</p>'+primary('review','Review Claim'))
  }
  function finish(){
    if(globalThis.navigator?.onLine===false)return claimOffline()
    if(claimInFlight)return
    claimInFlight=true
    sheet('Processing sample','<p role="status">Waiting for simulated confirmation… Close to cancel.</p>',false,{claim:true,terminal:true,replace:true})
    const token=step
    setTimeout(()=>{
      if(step!==token||!claimInFlight)return
      claimInFlight=false
      if(globalThis.navigator?.onLine===false)return claimOffline()
      const items=claimable().filter(x=>selected.has(x.k)),value=sum(items,'value')
      if(!value||items.length!==selected.size||!book.record(items))return sheet('Rewards changed','<p>Check your remaining rewards.</p>'+btn('close','Done'))
      render()
      sheet('Sample claim complete',amount('+'+usd(value),'green')+row('New sample balance',balance()+' USDT')+row('Still available',usd(total()))+'<p>Only the sample balance changed. Total profit/loss stays the same.</p>'+primary('home','Back to overview')+btn('log','Claim History'))
    },850)
  }
  const showAlert=r=>r.status==='Canceled'?prefs[2]:r.claim==='Claimable'&&prefs[r.status==='Tied'?2:0]
  function hasAlerts(){return prefs[1]||rounds.some(showAlert)}
  function alerts(){
    const list=rounds.filter(showAlert).slice(0,5).map(r=>
      line('round:'+r.id,r.status==='Canceled'?'Entry refunded':r.status==='Tied'?'Refund available':'Payout available',usd(r.entry+r.pl),'Round #'+r.id))
    if(prefs[1])list.push(line('person:5','Referral confirmed','+50 XP','CA-782A'))
    return list.join('')
  }
  const help=[
    ['Link visits','Every open of the link, including repeat visits. A visit alone does not identify a wallet.'],
    ['Pending wallets','They accepted the invitation but have not completed a qualifying round.'],
    ['Confirmed wallets','Their first eligible round confirmed the referral. Each wallet counts once.'],
    ['Active in the last 30 days','Confirmed wallets with at least one eligible round during the past 30 days.'],
    ['Referral earnings','Paid + available to claim. Pending commissions stay separate until confirmed.']
  ]
  function displayWallet(){
    if(!isSample()&&!address)return openWallet()
    if(desktop.matches){
      const changeMode=isSample()?btn('connect',address?'Show my wallet':'Connect wallet','full'):btn('sample','View sample','full')
      return sheet('Wallet',()=>'<div class="desktop-wallet">'+walletInfo()+'</div>'+changeMode+act('privacy','Privacy & local data','link full'))
    }
    const focusCard=()=>{
      window.scrollTo(0,0)
      const el=find('.wallet-info')
      if(!el)return
      el.setAttribute('tabindex','-1')
      el.focus({preventScroll:true})
      if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return
      el.animate?.({borderColor:['#77b7ff','#314152'],boxShadow:['0 0 0 3px #1474ff44','0 0 0 0 transparent']},{duration:720,easing:'ease-out'})
    }
    slides?.reset()
    if(page!=='home'){
      if(slides?.tap('home',focusCard))return
      nav('home')
    }
    focusCard()
  }
  const explain=rows=>rows.map(([t,d])=>'<div><h3>'+t+'</h3><p>'+d+'</p></div>').join('')
  let accepted=false, entryAmount='25.00',entrySide='Up'
  const inviter=new URLSearchParams(location.search).get('ref')
  const entry=entryFlow({
    book,sheet,close,toast,account:()=>address,
    live:liveStart && (next=>roundId(liveStart())+1===next),
    retryTime:()=>retryClock?.(),
    ui:{row,inside,primary,btn,act,usd,date,period,pickSide}
  })
  window.addEventListener?.('offline',()=>{
    if(!dialog.open)return
    if(claimInFlight)claimOffline()
    else entry.update()
  })
  function action(a,button){
    const [key,arg,val]=a.split(':')
    if(key.startsWith('practice')&&key!=='practiceAccount')return entry.handle(key)
    if(key==='inspect'||key==='dismiss'){
      const selected=key==='inspect'?Number(arg):undefined
      if(selected&&!inspector.matches)return nav('round',arg)
      const prior=inspect
      if(!selected&&routes.previous()?.page==='rounds')return back()
      routes.visitPage({...capture(),inspect:selected},!!prior)
      const focus=selected?find('.inspection [data-a=dismiss]'):find('[data-a="inspect:'+prior+'"]')
      focus?.focus({preventScroll:true})
      return
    }
    if(Object.hasOwn(pages,key))return nav(key,arg)
    const p=people?.[user], r=getRound()
    switch(key){
      case 'back':return back()
      case 'play':book.startPlay();return arena()
      case 'arena':return arena()
      case 'account':return address?switchMode('wallet'):openWallet()
      case 'close':return close()
      case 'more':limit+=batchSize();return fill(root,true)
      case 'clear':inspect=undefined;q='';limit=0;f=fresh();return render()
      case 'outcome':return nav('rounds',null,{period:f.period,from:f.from,to:f.to,status:arg})
      case 'myRounds':case 'myFees':return nav(key==='myRounds'?'rounds':'ledger',null,{period:f.period,from:f.from,to:f.to})
      case 'pick':return sheet(({period:'Date range · Local',status:'Round status',activity:'XP activity',order:'Sort wallets',filter:'Wallet filters',fee:'Reward status'})[arg],
        options[arg].map((s,i)=>act('set:'+arg+':'+i,row(page==='rounds'?roundLabel(s):s,f[arg]===s?'✓':''),'full '+(f[arg]===s?'blue':''))).join(''))
      case 'set':{
        const choice=options[arg][val]
        if(choice==='Custom dates')return sheet('Custom dates · Local',
          '<label>From<input type="date" id="start" value="'+(f.from||day(book.now()||anchor,30))+'"></label><label>Through<input type="date" id="end" value="'+(f.to||day(book.now()||anchor))+'"></label><p class="red" role="alert"></p>'+primary('range','Apply dates'))
        f[arg]=choice;return applyPicker(arg)
      }
      case 'range':{
        const from=find('#start').value,to=find('#end').value
        if(!from||!to||from>to){find('[role=alert]').textContent='Enter a valid start and end date.';return}
        Object.assign(f,{from,to,period:'Custom dates'});return applyPicker('period')
      }
      case 'binance':return binance()
      case 'compare':return compare()
      case 'entry':case 'settle':return proof(key)
      case 'math':{
        const {total,winning}=pool(r.side,r.entry)
        return sheet('Payout calculation',tag('BTC/USDT · #'+id+' · Practice')+row('Total pool',usd(total))+row('Game fee','5%')+row('Pool after fee',usd(Math.round(total*.95)))+
          row('Winning side',usd(winning))+row('Your entry',usd(r.entry))+row('Your share',num(r.entry/winning*100)+'%')+row('Payout',usd(r.entry+r.pl))+
          inside(usd(r.pl+r.entry)+' − '+usd(r.entry)+' = '+usd(r.pl)+' profit')+primary('close','Done'))
      }
      case 'imbalance':return sheet('Pool imbalance',inside(r.claim==='No debit'?'One side had no eligible entries. The entry was stopped before submission. No funds or gas were spent.':'The pool was canceled after entry. The full stake is refundable. A previous network fee cannot be reversed.')+btn('entry','View entry record'))
      case 'dispute':return sheet('Different prices?',explain([['Check the source','Use BTC/USDT Spot, 15m candles and UTC. Compare the open and close only after the interval ends.'],['Unresolved result','Compare the same UTC candle again. If it differs, check the raw exchange data before relying on the result.']])+btn('binance','Review Binance candle'))
      case 'filter':return nav('list',null,{filter:arg})
      case 'available':case 'pending':case 'paid':return nav('ledger',null,{fee:{available:'Claimable',pending:'Pending',paid:'Paid'}[key]})
      case 'feeInfo':{
        const x=fees[arg], who=people[x.i]
        return sheet('Commission details',()=>row('Referred wallet',name(who),'person:'+x.i)+row('Round','#'+x.id)+row('Local',date(x.t)+' · '+clock(x.t))+row('Eligible volume',usd(x.value*100))+row('Sample rate','1%')+row('Your commission',usd(x.value))+row('Status',x.status)+inside(x.status==='Pending'?'Pending · Excluded from totals':x.status==='Paid'?'Included in paid rewards · No live receipt':'Included in your claimable balance')+(x.status==='Claimable'?primary('single:2','Review referral rewards'):btn('record:'+arg,'View commission record')))
      }
      case 'record':return sheet('Commission record',row('Record','DEMO-FEE-'+arg)+row('Status',fees[arg].status)+row('Network','BNB Smart Chain')+small('Preview only · No blockchain transaction hash is available.'))
      case 'registration':return sheet('Referral record',()=>row('Inviter',me)+row('Wallet',p.id)+row('Status',p.status)+row('Date · Local',date(p.t))+inside('Sample direct referral. An alias is never part of a public record.'))
      case 'alias':return sheet('Private alias',tag('Saved only in this browser for '+p.id)+`<input id="alias" maxlength="30" aria-label="Private alias" placeholder="Nickname" value="${esc(alias(p))}">`+primary('save','Save alias')+(alias(p)?act('remove','Remove alias','link red'):''))
      case 'remove':return sheet('Remove alias?',tag('The wallet ID and earnings will stay the same.')+primary('save:remove','Remove alias')+btn('alias','Cancel'))
      case 'save':aliases[p.id]=arg?'':find('#alias').value.trim();close();render();return toast(persist()?'Alias updated':'Temporary alias change')
      case 'roundGuide':return sheet('Verify a round',explain([
        ['Entry and settlement','Open the round to review the two records separately. Live transaction receipts are not connected yet.'],
        ['Check the result','Compare the open and close of the BTC/USDT 15-minute candle on Binance Spot for the same UTC interval.'],
        ['Sample data','Practice picks use real Binance candles. No wallet transaction is sent.']
      ])+primary('sample','View sample rounds'))
      case 'guide':return sheet('How referrals work',explain(help)+primary('close','Got it'))
      case 'share':{
        sheet('Share invitation','<div id="qr" class="center">Preparing QR…</div>'+inside(invite)+primary('copy:link','Copy link')+btn('device','Share via device')+small('This link opens the preview. No wallet will be registered.'))
        const box=find('#qr')
        qr(invite).then(url=>{const img=new Image();img.src=url;img.alt='Invitation QR code';box.replaceChildren(img)}).catch(()=>box.textContent='QR unavailable. Use the link below.')
        return
      }
      case 'device':{
        if(!navigator.share)return sheet('Share unavailable',inside(invite)+primary('copy:link','Copy link'))
        const token=step
        return navigator.share({title:'CryptoArena preview',url:invite}).then(()=>{
          if(step===token)close()
        }).catch(e=>{if(step===token&&e.name!=='AbortError')action('copy:link',button)})
      }
      case 'copy':{
        const text=arg==='link'?invite:arg==='person'?p.address:wallet()
        const token=step
        // Start the write in the original activation. Only the UI waits
        // for the ink, including denied access and unsupported browsers.
        async function write(){
          try{await navigator.clipboard.writeText(text);return true}
          catch{return false}
        }
        const copied=write()
        const finishCopy=async()=>{
          const ok=await copied
          if(token!==step||button?.isConnected===false)return
          if(!ok)return sheet('Copy manually',inside('<span class="address">'+esc(text)+'</span>')+tag('Select and copy the text above.'))
          if(dialog.open)close()
          toast(arg==='link'?'Link copied':'Address copied')
        }
        return button?afterTap(button,finishCopy):finishCopy()
      }
      case 'consent':return sheet('Referral invitation',row('Invited by',me)+row('Your wallet','Sample guest')+inside('The link remains pending until your first eligible round. A confirmed relationship may be public on-chain. The inviter may earn a share of the fee.')+primary('accept','Accept sample invite')+btn('decline','Continue without a referral')+act('existing','Already registered?'))
      case 'existing':return sheet('Existing referral',tag('An existing referral cannot be replaced by opening a new link.')+btn('close','Continue'))
      case 'accept':case 'decline':accepted=key==='accept';return sheet(accepted?'Invitation pending':'No referral',tag(accepted?'Waiting for the first eligible round.':'This entry will have no inviter.')+primary('check','Preview entry')+btn('close','Done'))
      case 'check':return sheet('Pool check',inside('Check both sides before submitting an entry. This preview does not request a signature.')+primary('confirm','Balanced pool')+btn('stop','Imbalanced pool'))
      case 'stop':return sheet('No entry submitted','<p>The round did not start. No transaction, debit or gas fee. A pending invite remains unconfirmed.</p>'+btn('close','Done'))
      case 'confirm':return sheet('Confirm sample entry',row('Prediction',entrySide)+row('Amount',entryAmount+' USDT')+row('Network','BNB Smart Chain')+row('Estimated gas · paid by you',gas)+row('Referral',accepted?'Public if confirmed':'None')+small('Simulation only · No money will move.')+primary('joined','Preview confirmation')+btn('rejectEntry','Reject'))
      case 'rejectEntry':return sheet('Request declined',tag('No entry or network fee.')+btn('confirm','Review entry'))
      case 'joined':return sheet('Sample entry accepted',tag(accepted?'First eligible round · Sample referral confirmed.':'Entry preview complete.')+inside('This walkthrough does not change your real wallet or sample history.')+primary('close','Done'))
      case 'single':case 'all':case 'select':
        selected.clear()
        for(const x of claimable())if(key!=='single'||x.k===Number(arg))selected.add(x.k)
        return key==='select'?chooseAmounts():review()
      case 'editSelection':return chooseAmounts()
      case 'review':return review()
      case 'gas':return sheet('Insufficient BNB',inside('Example · The wallet needs enough BNB for network fees. Nothing was submitted.')+btn('review','Back to summary'),false,{claim:true})
      case 'sign':return sheet('Simulated approval',tag('Choose a preview outcome. No wallet request will be sent.')+primary('success','Approve sample')+btn('rejected','Reject')+act('failed','Simulate a failed transaction'),false,{claim:true})
      case 'success':return finish()
      case 'failed':case 'rejected':return sheet(key==='failed'?'Sample transaction failed':'Request declined',tag(key==='failed'?'Rewards remain available. A real failed transaction may still cost gas.':'No transaction submitted or gas spent.')+btn('review','Back to summary'),false,{claim:true})
      case 'log':return sheet('Claim History',claims.map((x,i)=>row('Practice claim #'+(claims.length-i),cash(x.value))).join('')+rounds.filter(r=>['Refunded','Paid'].includes(r.claim)&&!book.claimed(r.id)).slice(0,5).map(r=>line('round:'+r.id,r.claim==='Refunded'?'Refund':'Payout',usd(r.entry+r.pl),'#'+r.id,r.claim)).join('')+btn('paid','Paid commissions')+small('Practice funds only · No blockchain receipts'))
      case 'rules':return sheet('XP rules · Preview',row('Completed round','+25 XP')+row('Confirmed referral','+50 XP')+row('Tied or canceled','0 XP')+row('Level interval','1,000 XP')+inside('XP has no cash value.')+(isSample()?primary('levels','See level progress'):primary('sample','View sample XP')))
      case 'levels':return sheet('Level progress',()=>Array.from({length:5},(_,i)=>rank+i-2).map(i=>row('Level '+i+(i===rank?' · Current':''),num(i*1000,0)+' XP')).join('')+tag(remaining)+btn('rules','XP rules'))
      case 'activity':{
        const x=xp[arg]
        return sheet(x.title,()=>row('Date · Local',date(x.t)+' · '+clock(x.t))+row('Points','+'+x.value+' XP')+inside(x.value?'Included in your sample season total.':'Tied or canceled rounds do not earn XP.')+btn(x.round?'round:'+x.round:'person:'+x.person,x.round?'View round #'+x.round:'View referral'))
      }
      case 'alerts':return sheet('Notifications',()=>(isSample()&&hasAlerts()?alerts()+btn('read',read?'All read':'Mark all as read'):'<p>No notifications.</p>')+act('prefs','Notification settings'))
      case 'prefs':return sheet('Notification settings',()=>keys.map((k,i)=>`<label class="row"><span>${k}</span><input type="checkbox" data-pref="${i}" ${prefs[i]?'checked':''}></label>`).join('')+tag('In-app previews only. Settings are saved in this browser.')+primary('donePrefs','Done'))
      case 'donePrefs':
        // The checkboxes hold the draft. Dismissing a sheet never mutates
        // persisted preferences, even when an alias is saved afterwards.
        for(const box of dialog.querySelectorAll('[data-pref]'))prefs[box.dataset.pref]=box.checked
        close();render();if(!persist())toast('Temporary settings only');return
      case 'read':read=true;close();render();return toast('All caught up')
      case 'wallet':return displayWallet()
      case 'disconnect':return disconnectWallet()
      case 'sample':return switchMode('sample',tabKeys.includes(page)?page:'home')
      case 'guest':book.activate(false);return address?switchMode('wallet'):arena()
      case 'practiceAccount':return switchMode('sample')
      case 'retryMarket':
        if(!Number.isFinite(book.now())){
          if(!retryClock)return toast('Waiting for Binance')
          const retry=retryClock
          retryClock=undefined
          render()
          return retry()
        }
        return book.refresh()
      case 'refresh':close();if(isSample())return book.refresh().then(()=>toast(book.error||!book.ready?'Waiting for Binance':'Balance updated'));return refresh?.()
      case 'connect':
        if(address)return switchMode('wallet')
        connectingFromPreview=isSample()
        close(true);return openWallet()
      case 'native':close(true);return openWallet()
      case 'privacy':return sheet('Privacy & local data',explain([['Private aliases','Sample names and notification preferences are stored in this browser.'],['Connected wallet','Balance requests use public BNB Smart Chain RPC endpoints. No private keys or signatures are requested by this preview.']])+btn('clearLocal','Clear aliases and settings'))
      case 'clearLocal':return sheet('Clear local preferences?',tag('This resets sample names and alerts only.')+primary('reset','Clear preferences')+btn('close','Cancel'))
      case 'reset':for(const key of Object.keys(aliases))delete aliases[key];prefs.fill(true);close();render();return toast(persist()?'Preferences reset':'Storage unavailable')
    }
  }
  root.addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return
    if(b.classList?.contains('tab-button')&&slides?.tap(b.dataset.a))return
    const a=b.dataset.a
    const key=a.split(':')[0]
    // Local confirmation is synchronous. Do not postpone the deadline check
    // or leave an actionable confirm button during the sheet's exit animation.
    if(key==='practiceConfirm'){
      if(entry.handle(key)===true){
        b.disabled=true
        b.firstChild.textContent='Entry confirmed'
      }
      return
    }
    // Preserve user activation for native APIs and immediate cancellation
    // of pending requests. Let ordinary sheet actions paint before dismissal.
    if((key==='close'&&(entry.active||claimInFlight||b.closest?.('.heading')))||
      key==='copy'||(key==='device'&&navigator.share)||
      (!dialog.open&&['native','connect'].includes(key)))
      return action(a,b)
    // Opening the connected account replaces the header. Let its ink paint first.
    const wasOpen=dialog.open,token=step
    return afterTap(b,()=>{if(dialog.open===wasOpen&&step===token)return action(a,b)})
  })
  root.addEventListener('input',e=>{if(e.target.type==='search'){q=e.target.value;limit=0
      if(inspect&&page==='rounds'){
        inspect=undefined
        const wrap=find('.with-preview')
        if(wrap)wrap.replaceWith(wrap.querySelector('.history-panel'))
        const field=find('input[type=search]')
        field?.focus({preventScroll:true})
      }
      fill();if(desktop.matches)find('#results')?.scrollTo(0,0)}})
  root.addEventListener('change',e=>{
    if(e.target.type!=='checkbox')return
    const label=e.target.closest?.('label.row')
    if(label)paint(label,e,true)
    if(e.target.dataset.pref==null){
      selectionVersion++
      selected[e.target.checked?'add':'delete'](Number(e.target.value))
    }
  })
  // The game paints its wave in capture. Read the pick now and reveal the
  // next view only after the tapped button has had time to show feedback.
  document.addEventListener('click',e=>{
    if(!inArena)return
    const result=e.target.closest('#root [data-result]')
    if(result){
      const target=Number(result.dataset.result)
      return afterTap(result,()=>{if(inArena&&!dialog.open&&book.enabled&&rounds.some(r=>r.manual&&r.id===target))nav('round',target)})
    }
    const predict=e.target.closest('#root .predict')
    if(!predict||predict.disabled||e.defaultPrevented)return
    const id=predict.dataset.entry
    const value=document.querySelector('#amount').value
    const side=predict.dataset.side
    const next=roundId(book.now())+1
    afterTap(predict,()=>{
      if(!inArena||dialog.open||predict.dataset.entry!==id)return
      if(id){
        if(book.enabled&&rounds.some(r=>r.manual&&r.id===Number(id)))nav('round',Number(id))
        return
      }
      entryAmount=Number(value).toFixed(2)
      entrySide=side==='DOWN'?'Down':'Up'
      entry.start(value,entrySide,next)
    })
  })
  function updateClock(){
    if(retryClock&&Number.isFinite(book.now())){
      retryClock=undefined
      if(!inArena&&isSample()&&!book.ready&&needsHistory())render()
    }
    if(dialog.open)entry.update()
    if(inArena||document.hidden)return
    if(page==='rounds'||page==='round')updateLive()
    for(const timer of root.querySelectorAll?.('[data-timer]')||[]){
      timer.textContent=countdown(Number(timer.dataset.timer))
    }
  }
  watchZone(()=>{
    if(!inArena)render()
    if(dialog.open)refreshSheet?.()
  })
  book.onTick(updateClock)
  document.addEventListener('visibilitychange',updateClock)
  let lastAlert
  book.subscribe(()=>{
    const nextAlert=rounds.find(r=>r.manual&&showAlert(r))?.id
    if(nextAlert&&nextAlert!==lastAlert)read=false
    lastAlert=nextAlert
    if(people)recalculate()
    if(dialog.open)refreshSheet?.()
    if(isSample()||inArena){
      const update=()=>{
        if(!slides?.defer(render))render()
        if(waitingForData&&book.ready){
          position(waitingForData)
          waitingForData=null
        }
      }
      if(!input?.defer(update))update()
    }
  })
  const params=new URLSearchParams(location.search)
  if(book.resume||params.get('practice')==='1')book.activate()
  if(params.get('practice')==='1')book.startPlay()
  if(params.get('practice')==='1'&&window.history){
    const url=new URL(window.location.href)
    url.searchParams.delete('practice')
    window.history.replaceState(window.history.state,'',url.href)
  }
  display({mode:'arena'})
  const restored=routes.start(new URLSearchParams(location.search).get('preview')==='1'?()=>switchMode('sample'):null)
  if(!restored&&(inviter===me||inviter==='DEMO'))action('consent')
  return {root,routes,book,onClockError,update(next,values,reload,controls){
    const providerChanged=session?.name!==controls?.name
    session=controls
    refresh=reload
    const changed=address!==(next||''),updated=JSON.stringify(funds)!==JSON.stringify(values)
    address=next||'';funds=values
    if(changed){
      if(dialog.open)entry.update()
      routes.forgetWallet()
      // Connecting or restoring a session should never navigate away from the game.
      if(inArena){mode=address?'wallet':'guest';render()}
      // A restored real session must not replace an explicitly requested demo.
      else if(isSample()&&!connectingFromPreview)render()
      else if(!address)arena()
      else switchMode('wallet','home',true)
    }else if((updated||providerChanged)&&!inArena&&!isSample()){
      if(dialog.open)refreshSheet?.()
      if(page==='home')render()
    }
  }}
}
