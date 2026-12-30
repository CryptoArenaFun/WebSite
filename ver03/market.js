import {game,candlesURL,profile} from './catalog.ts'
import {anchor,slot,time,sum} from '../ver01/sample.js'

if(game.engine!=='direction'||slot!==game.seconds*1000)throw Error('Unsupported practice rules')
export const roundId=ms=>128457+Math.floor((ms-anchor)/slot)
export const api=candlesURL
export const candleURL=(t,count=1)=>api+'&startTime='+t+'&endTime='+(t+slot*count-1)+'&limit='+count
export async function fetchCandles(t,count=1){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000)
  try{
    const response=await fetch(candleURL(t,count),{signal:controller.signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
    if(!response.ok)throw Error('Binance unavailable')
    const data=await response.json()
    if(!Array.isArray(data)||data.length!==count)throw Error('Incomplete candles')
    return data.map((c,i)=>{
      const start=t+i*slot
      if(!Array.isArray(c)||c[0]!==start||c[6]!==start+slot-1)throw Error('Wrong candle')
      const [open,high,low,close]=c.slice(1,5).map(Number)
      if(![open,high,low,close].every(v=>Number.isFinite(v)&&v>0)||
        high<Math.max(open,close)||low>Math.min(open,close))throw Error('Invalid prices')
      return {t:start,open,high,low,close}
    })
  }finally{clearTimeout(timeout)}
}

// The simulated pool uses the same amounts and fee as the Arena estimate.
// Monetary values are integer cents. Round only once, at payout.
export function pool(side,entry){
  const {up,down,feePercent}=game.pools
  const total=up+down+entry,winning=(side==='Up'?up:down)+entry
  return {total,winning,payout:Math.max(entry,Math.round(entry*total*(100-feePercent)/(winning*100)))}
}
export function settle(pick,candle,paid=false){
  if(candle.t!==time(pick.id))throw Error('Wrong interval')
  const {open,close}=candle
  const side=close===open?'Tied':close>open?'Up':'Down'
  const status=side==='Tied'?'Tied':side===pick.side?'Won':'Lost'
  const payout=status==='Lost'?0:status==='Tied'?pick.entry:pool(pick.side,pick.entry).payout
  return {...pick,...candle,status,pl:payout-pick.entry,claim:!payout?'':!paid?'Claimable':status==='Tied'?'Refunded':'Paid'}
}
const storageKey=profile+'.practice.v1'
const seedCount=248
function read(){
  try{return JSON.parse(sessionStorage.getItem(storageKey))||{}}catch{return {}}
}
export function createPractice({load=fetchCandles,clock=()=>performance.now(),saved=read()}={}){
  const listeners=new Set(),ticks=new Set(),rounds=[],claims=[]
  let played=saved.played===true
  let enabled=false,ready=false,error=false,busy=false,retry=0
  let offset,syncedAt,last,first,revision=0
  const now=()=>clock()+offset
  const fresh=()=>Number.isFinite(offset)&&clock()-syncedAt<120000
  const notify=()=>{revision++;for(const fn of listeners)fn()}
  const claimed=id=>claims.some(c=>c.items.includes(id))
  const positions=()=>rounds.filter(r=>r.manual).map(({id,entry,side,status})=>
    ({id,entry,side,canceled:status==='Canceled'}))
  // A canceled sample is a terminal record. Its stake is already back in
  // the practice balance and cannot be claimed, settled or entered again.
  const reservation=(pick,canceled)=>({
    id:pick.id,side:pick.side,entry:pick.entry,t:time(pick.id),manual:true,pl:0,
    ...(canceled?{status:'Canceled',claim:'Refunded'}:{status:'Queued'})
  })
  const persist=()=>{
    try{sessionStorage.setItem(storageKey,JSON.stringify({first,picks:positions(),claims,enabled,played}))}catch{/* Memory only. */}
  }
  function balance(){
    // Opening practice funds plus paid referral rewards and round cash flows.
    return 125000+8250+(claimed(2)?250:0)+rounds.reduce((n,r)=>
      n+(['Paid','Refunded'].includes(r.claim)?r.pl:-r.entry),0)
  }
  async function seed(){
    // Freeze the initial set within the tab. Never add mock bets after joining.
    const end=roundId(now()-3000)-1
    first=Number.isSafeInteger(saved.first)&&saved.first<=end&&saved.first>seedCount?saved.first:end
    const bars=await load(time(first-seedCount+1),seedCount)
    const historical=bars.reverse().map((c,i)=>{
      const id=first-i
      const side=id===128456?'Up':id%2?'Down':'Up'
      const entry=id===128456?2500:i<3?1000:300
      return settle({id,entry,side},c,i>=4)
    })
    const freshRounds=[]
    if(first===saved.first&&Array.isArray(saved.picks)){
      for(const p of saved.picks){
        if(!p||!Number.isSafeInteger(p.id)||p.id<=first||p.id>roundId(now())+1||
          !Number.isSafeInteger(p.entry)||p.entry<1||!['Up','Down'].includes(p.side)||freshRounds.some(r=>r.id===p.id))continue
        freshRounds.push(reservation(p,p.canceled===true))
      }
    }
    rounds.push(...freshRounds,...historical)
    if(first===saved.first&&Array.isArray(saved.claims)){
      for(const c of saved.claims){
        if(!Array.isArray(c?.items)||!c.items.every(Number.isSafeInteger)||!Number.isSafeInteger(c.value)||c.value<=0)continue
        claims.push(c)
      }
      for(const r of historical)if(claimed(r.id)&&r.claim==='Claimable')r.claim=r.status==='Tied'?'Refunded':'Paid'
    }
    ready=true
    persist()
  }
  function phase(r){
    if(now()<r.t)return 'Queued'
    if(now()<r.t+slot)return 'Live'
    return 'Settling'
  }
  // The clock controls the phase. Neither the opening request nor an older
  // settlement in backoff should hold another round in its previous phase.
  async function sync(){
    if(!enabled||!Number.isFinite(now()))return
    if(!ready){
      if(busy||!fresh()||clock()<retry)return
      busy=true
      try{await seed();error=false;retry=0}
      catch{error=true;retry=clock()+30000;notify();return}
      finally{busy=false}
      if(!enabled)return
    }
    const id=roundId(now())
    let changed=id!==last
    last=id
    const due=[]
    let live
    for(const r of rounds){
      if(!r.manual||r.status==='Canceled'||r.close!=null)continue
      const status=phase(r)
      if(r.status!==status){r.status=status;changed=true}
      if(status==='Live'&&r.open==null)live=r
      if(status==='Settling'&&now()>=r.t+slot+3000)due.push(r)
    }
    if(changed)notify()
    const open=live&&opening(live.t)
    if(!due.length||busy||!fresh()||clock()<retry){await open;return}
    busy=true
    let failed=false,settled=false
    try{
      for(const r of due){
        try{
          if(!fresh()||now()<r.t+slot+3000)break
          const [bar]=await load(r.t,1)
          if(!fresh()||now()<r.t+slot+3000)break
          Object.assign(r,settle(r,bar,claimed(r.id)))
          settled=true
        }catch{failed=true}
      }
      retry=failed?clock()+30000:0
      const report=settled||failed!==error
      error=failed
      if(report)notify()
    }finally{busy=false}
    await open
  }

  // A chart tick or an unfinished candle is display data only. Never copy a
  // provisional price into r.close or use it to calculate a payout.
  let quote,request
  const current=t=>Number.isFinite(t)&&t===time(roundId(now()))
  const validPrice=v=>Number.isFinite(v)&&v>0
  function observe(t,open,price){
    if(!current(t)||!validPrice(open))return
    if(quote?.t!==t)quote={t,open}
    if(quote.open!==open)return
    if(validPrice(price)){quote.price=price;quote.at=clock()}
    const r=rounds.find(r=>r.manual&&r.t===t)
    if(r&&r.status!=='Canceled'&&r.close==null)r.open=open
  }
  function livePrice(t){
    if(current(t)&&quote?.t===t&&clock()-quote.at<5000)return quote.price
  }
  async function opening(t,withPrice=false){
    if(!current(t))return
    if(quote?.t===t&&(!withPrice||livePrice(t)!=null)){
      observe(t,quote.open)
      return quote.open
    }
    if(request?.t!==t||clock()>=request.retryAt){
      const previous=request?.t===t?request.failures:0
      const job={t,failures:previous,retryAt:Infinity}
      request=job
      job.promise=Promise.resolve().then(()=>load(t,1)).then(([bar])=>{
        if(!current(t)||job!==request)return
        if(bar.t!==t||!validPrice(bar.open))throw Error('Missing open')
        // A stream update during the request is newer than its snapshot.
        observe(t,bar.open,livePrice(t)==null?bar.close:undefined)
        job.failures=0
        job.retryAt=clock()+5000
      }).catch(()=>{
        job.retryAt=clock()+Math.min(15000,1000*2**Math.min(job.failures++,4))
      })
    }
    await request.promise
    if(current(t)&&quote?.t===t)return quote.open
  }
  function issue(pick){
    if(!enabled||!ready||error||!fresh())return 'Waiting for Binance. Please retry.'
    if(!pick||!['Up','Down'].includes(pick.side)||!Number.isSafeInteger(pick.entry)||pick.entry<1)return 'Enter a positive amount with up to two decimals.'
    if(pick.id!==roundId(now())+1||time(pick.id)<=now())return 'Entry closed. Review the next round.'
    if(rounds.some(r=>r.id===pick.id))return 'You already entered this round.'
    if(pick.entry>balance())return 'Not enough practice USDT.'
    return ''
  }
  function enter(pick,canceled=false){
    const reason=issue(pick)
    if(reason)return reason
    played=true
    rounds.unshift(reservation(pick,canceled))
    persist();notify()
    return ''
  }
  return {
    rounds,claims,balance,issue,enter,now,claimed,opening,observe,livePrice,fresh,
    get lastResult(){return rounds.find(r=>r.manual&&(r.close!=null||r.status==='Canceled'||r.status==='Settling'))},
    liveOpen:t=>current(t)&&quote?.t===t?quote.open:undefined,
    entryAt:t=>enabled&&ready?rounds.find(r=>r.manual&&r.t===t):undefined,
    payout:(side,entry)=>pool(side==='UP'?'Up':'Down',entry).payout,
    get ready(){return ready},get error(){return error},get enabled(){return enabled},
    get played(){return played||rounds.some(r=>r.manual)},
    startPlay(){played=true;if(ready)persist()},
    get resume(){return saved.enabled===true},
    activate(value=true){
      if(enabled!==value){enabled=value;if(ready)persist();notify()}
      return sync()
    },
    tick(ms,delta){
      if(!Number.isFinite(ms)||!Number.isFinite(delta))return
      if(offset!==delta){syncedAt=clock();offset=delta}
      const pending=sync()
      // Keep visible countdowns on the same exchange second as the Arena.
      for(const tick of ticks)tick()
      return pending
    },
    refresh(){
      retry=0;last=undefined
      if(request&&Number.isFinite(request.retryAt))request.retryAt=0
      return sync()
    },
    record(items){
      const ids=items.map(x=>x.k)
      if(!enabled||!ready||!ids.length||ids.some(claimed)||new Set(ids).size!==ids.length)return false
      for(const {k,value} of items){
        const r=rounds.find(r=>r.id===k)
        if(k===2?value!==250:!r||r.claim!=='Claimable'||value!==r.entry+r.pl)return false
      }
      claims.unshift({items:ids,value:sum(items,'value')})
      for(const r of rounds)if(ids.includes(r.id))r.claim=r.status==='Tied'?'Refunded':'Paid'
      persist();notify()
      return true
    },
    onTick(fn){ticks.add(fn);return ()=>ticks.delete(fn)},
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    snapshot:()=>revision,
    position:t=>enabled&&ready?rounds.find(r=>r.t===t&&r.close!=null):undefined
  }
}
