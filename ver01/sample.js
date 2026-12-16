// Deterministic design fixtures. No wallet address is used to produce activity.
// Monetary values are integer USDT cents. Dates are UTC, anchored to the mock round.
export const slot = 900000
export const anchor = Date.UTC(2026,11,16,12,15)
export const time = id => anchor - (128457-id)*slot
export const example = '0xc28c000000000000000000000000000000003f8e'
export const sum = (items,key) => items.reduce((total,x) => total + x[key],0)
export function makeSample() {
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
  let rest=8500-totals.reduce((a,b)=>a+b,0)
  for(let i=0;i<125;i++){
    const n=i<7?counts[i]-fees.filter(f=>f.i===i&&f.status!=='Pending').length:1
    let amount=i<7?totals[i]-people[i].earned:Math.ceil(rest/(125-i))
    if(i>=7)rest-=amount
    for(let k=0;k<n;k++){
      const value=Math.ceil(amount/(n-k))
      fee(i,i===5?128455-k:128380-i*3-k*19-(i===4?3456:0),value)
      amount-=value
    }
  }
  fees.sort((a,b)=>b.t-a.t)
  const xp=[]
  for(const p of people.slice(0,125))xp.push({person:p.i,t:p.t,value:50,title:'Referral confirmed'})
  xp.sort((a,b)=>b.t-a.t)
  return {people,fees,xp}
}
