// Deterministic design fixtures. No wallet address is used to produce activity.
// Monetary values are integer USDT cents. Dates are UTC, anchored to the mock round.
export const slot = 900000
export const anchor = Date.UTC(2026,11,16,12,15)
export const time = id => anchor - (128457-id)*slot
// A label rather than a payable address. It must not be mistaken for a real wallet.
export const example = 'Demo wallet'
export const sum = (items,key) => items.reduce((total,x) => total + x[key],0)
export function makeSample() {
  const rounds=[]
  function round(id,side,entry,status,open,close,claim) {
    const pl=status==='Won'?entry*9/10:status==='Lost'?-entry:0
    rounds.push({id,side,entry,status,open,close,claim,pl,t:time(id)})
  }
  round(128457,'Up',2500,'Live',98310.82)
  round(128456,'Up',2500,'Won',98250.34,98310.82,'Claimable')
  round(128455,'Up',1000,'Lost',98279.90,98250.34)
  round(128454,'Down',1000,'Tied',98279.90,98279.90,'Refunded')
  round(128453,'Down',2000,'Won',98354.09,98279.90,'Paid')
  round(128452,'Up',1500,'Canceled',undefined,undefined,'No debit')
  round(128451,'Down',1000,'In review',98310.10,98354.09)
  round(128410,'Up',1000,'Canceled',undefined,undefined,'Claimable')
  for(let n=0;n<245;n++){
    const won=(n*89)%245<150, side=n%3?'Up':'Down'
    const open=98000+(n*197)%2400, change=5+(n*7)%105
    round(128402-33*n,side,won?1000:n===244?650:1100,won?'Won':'Lost',open,
      open+((side==='Up')===won?1:-1)*change,won?'Paid':undefined)
  }
  const people=[], fees=[]
  const ids=['71A4','B322','A91D','F41C','D12B','782A','143A']
  const counts=[125,84,32,28,12,8,5]
  for(let i=0;i<3564;i++){
    const key=ids[i]|| (8192+i).toString(16).toUpperCase()
    const address='0x'+key+(i+1).toString(16).padStart(32,'0')+
      (['382F','291A','126D','873C','335B','4B2A','F17A'][i]||((i*73)%65536).toString(16).padStart(4,'0'))
    const pending=i>=3500,active=!pending && i!==4 && i<=1200
    const age=pending?0:i===0?65:i===5?0:1+(i*29)%117
    const t=anchor-age*86400000-(i===5?22:30+i%600)*60000
    people.push({i,id:'CA-'+key,address,t:active||pending?t:Math.min(t,anchor-90*86400000),
      last:pending?0:Math.max(active?t:Math.min(t,anchor-90*86400000),anchor-(active?(i<7?0:i%29):31+i%56)*86400000),
      status:pending?'Pending':active?'Active':'Inactive',
      count:pending?0:counts[i]||1+(i*23)%40,earned:0})
  }
  function fee(i,id,value,status='Paid'){
    const p=people[i]
    if(status!=='Pending')p.earned+=value
    p.t=Math.min(p.t,time(id))
    p.last=Math.max(p.last,time(id))
    fees.push({i,id,value,status,t:time(id)})
  }
  fee(1,128457,340,'Pending')
  fee(0,128456,50,'Claimable')
  fee(1,128450,200,'Claimable')
  fee(0,128447,75)
  fee(2,128420,30)
  fee(0,128393,25)
  const totals=[1850,1260,480,370,180,90,65]
  for(let i=0;i<totals.length;i++){
    const n=counts[i]-fees.filter(f=>f.i===i&&f.status!=='Pending').length
    let amount=totals[i]-people[i].earned
    for(let k=0;k<n;k++){
      const value=Math.ceil(amount/(n-k))
      fee(i,i===5?128455-k:128380-i*3-k*19-(i===4?3456:0),value)
      amount-=value
    }
  }
  // Populate both active and inactive wallet histories while retaining a
  // small no-earnings cohort for the corresponding filter and empty state.
  const paid=people.slice(totals.length,3500).filter(p=>p.i%23!==0)
  let rest=8500-totals.reduce((a,b)=>a+b,0)-paid.length
  for(const p of paid){
    const bonus=Math.min(rest,p.i%13)
    rest-=bonus
    const lastId=128390-Math.ceil((anchor-p.last)/slot)-(p.i*37)%85
    fee(p.i,lastId,1+bonus)
  }
  fees.sort((a,b)=>b.t-a.t)
  fees.forEach((f,index)=>{f.index=index})
  const xp=rounds.filter(r=>!['In review','Live'].includes(r.status)).map(r=>({
    round:r.id,t:r.t+slot,value:r.pl?25:0,title:r.pl?'Round settled':r.status==='Tied'?'Round refunded':'Round canceled'
  }))
  for(const p of people.slice(0,125))xp.push({person:p.i,t:p.t,value:50,title:'Referral confirmed'})
  xp.sort((a,b)=>b.t-a.t)
  return {rounds,people,fees,xp}
}
