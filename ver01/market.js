import {anchor,slot,time,sum} from './sample.js'

export const roundId=ms=>128457+Math.floor((ms-anchor)/slot)
export const api='https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=15m'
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
  const total=97500+entry,winning=(side==='Up'?47500:50000)+entry
  return {total,winning,payout:Math.max(entry,Math.round(entry*total*95/(winning*100)))}
}
export function settle(pick,candle,paid=false){
  if(candle.t!==time(pick.id))throw Error('Wrong interval')
  const {open,close}=candle
  const side=close===open?'Tied':close>open?'Up':'Down'
  const status=side==='Tied'?'Tied':side===pick.side?'Won':'Lost'
  const payout=status==='Lost'?0:status==='Tied'?pick.entry:pool(pick.side,pick.entry).payout
  return {...pick,...candle,status,pl:payout-pick.entry,claim:!payout?'':!paid?'Claimable':status==='Tied'?'Refunded':'Paid'}
}
const storageKey='ca.ver01.practice.v1'
const seedCount=248
function read(){
  try{return JSON.parse(sessionStorage.getItem(storageKey))||{}}catch{return {}}
}
export function createPractice({load=fetchCandles,clock=()=>performance.now(),saved=read()}={}){
  const listeners=new Set(),rounds=[],claims=[]
  let played=saved.played===true
  let enabled=false,ready=false,error=false,busy=false,retry=0
  let offset,syncedAt,last,first,revision=0
  const now=()=>clock()+offset
  const fresh=()=>Number.isFinite(offset)&&clock()-syncedAt<120000
  const notify=()=>{revision++;for(const fn of listeners)fn()}
  const claimed=id=>claims.some(c=>c.items.includes(id))
  const positions=()=>rounds.filter(r=>r.manual).map(({id,entry,side})=>({id,entry,side}))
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
        freshRounds.push({id:p.id,entry:p.entry,side:p.side,t:time(p.id),manual:true,status:'Queued',pl:0})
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
  async function sync(){
    if(!enabled||busy||!fresh()||clock()<retry)return
    const current=roundId(now())
    if(ready&&current===last&&!error&&!rounds.some(r=>r.status==='Settling'&&now()>=r.t+slot+3000))return
    busy=true
    try{
      if(!ready)await seed()
      let changed=last!==current||error
      last=current
      for(const r of rounds){
        if(!r.manual||r.close!=null)continue
        const status=phase(r)
        if(r.status!==status){r.status=status;changed=true}
        if(status==='Queued'||(status==='Live'&&r.open!=null))continue
        if(status==='Settling'&&now()<r.t+slot+3000)continue
        const [bar]=await load(r.t,1)
        if(status==='Live')r.open=bar.open
        else Object.assign(r,settle(r,bar,claimed(r.id)))
        changed=true
      }
      error=false
      if(changed)notify()
    }catch{
      error=true;retry=clock()+30000
      notify()
    }finally{busy=false}
  }
  // A public open is display data only. It never creates or settles a position.
  let quote
  function opening(t){
    if(!Number.isFinite(t)||t!==time(roundId(now())))return Promise.resolve()
    if(quote?.t!==t||clock()>=quote.retryAt){
      const request={t,retryAt:Infinity}
      quote=request
      request.promise=Promise.resolve().then(()=>load(t,1)).then(([bar])=>{
        if(bar.t!==t||!Number.isFinite(bar.open)||bar.open<=0)throw Error('Missing open')
        return bar.open
      }).catch(()=>{request.retryAt=clock()+15000})
    }
    return quote.promise
  }
  function issue(pick){
    if(!enabled||!ready||error||!fresh())return 'Waiting for Binance. Please retry.'
    if(!pick||!['Up','Down'].includes(pick.side)||!Number.isSafeInteger(pick.entry)||pick.entry<1)return 'Enter a positive amount with up to two decimals.'
    if(pick.id!==roundId(now())+1||time(pick.id)<=now())return 'Entry closed. Review the next round.'
    if(rounds.some(r=>r.id===pick.id))return 'You already entered this round.'
    if(pick.entry>balance())return 'Not enough practice USDT.'
    return ''
  }
  function enter(pick){
    const reason=issue(pick)
    if(reason)return reason
    played=true
    rounds.unshift({side:pick.side,id:pick.id,entry:pick.entry,t:time(pick.id),manual:true,pl:0,status:'Queued'})
    persist();notify()
    return ''
  }
  return {
    rounds,claims,balance,issue,enter,now,claimed,opening,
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
      return sync()
    },
    refresh(){retry=0;last=undefined;return sync()},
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
    subscribe(fn){listeners.add(fn);return ()=>listeners.delete(fn)},
    snapshot:()=>revision,
    position:t=>enabled&&ready?rounds.find(r=>r.t===t&&r.close!=null):undefined
  }
}
