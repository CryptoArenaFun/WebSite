// Run after build:ver02. Use only local assets and simulated exchange data.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,firefox,webkit} from 'playwright'

const engine=process.argv[2]||'chromium'
const browser=await ({chromium,firefox,webkit})[engine].launch({
  executablePath:process.env[engine.toUpperCase()+'_PATH']||undefined
})
const origin='http://127.0.0.1:4173'
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,serviceWorkers:'block'})
page.setDefaultTimeout(7500)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
const base=Date.now()
let jump=0,streams=0,lag=0,paused=false
const now=()=>Date.UTC(2026,11,16,11,22,30)+Date.now()-base+jump
const active=page.locator('.feed[data-live=true]')
const button=page.locator('.predict')
const recovered=async()=>{
  await active.waitFor()
  await page.locator('.predict:enabled').waitFor()
  assert.equal(await button.getAttribute('data-side'),'DOWN')
  assert.equal(await page.locator('#amount').inputValue(),'32.75')
}
const blocked=async()=>{
  await page.locator('.feed[data-live=false]').waitFor()
  await page.locator('.predict:disabled').waitFor()
}
const hide=hidden=>page.evaluate(value=>{
  Object.defineProperty(document,'hidden',{value,configurable:true})
  document.dispatchEvent(new Event('visibilitychange'))
},hidden)
const network=(value,emit=false)=>page.evaluate(([v,send])=>{
  Object.defineProperty(navigator,'onLine',{value:v,configurable:true})
  if(send)window.dispatchEvent(new Event(v?'online':'offline'))
},[value,emit])
try{
  await page.routeWebSocket('**/*',ws=>{
    streams++
    const timer=setInterval(()=>{
      if(!paused)ws.send(JSON.stringify({e:'aggTrade',s:'BTCUSDT',p:'49455.12',T:now()-lag}))
    },150)
    ws.onClose(()=>clearInterval(timer))
    page.once('close',()=>clearInterval(timer))
  })
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q}=new URL(route.request().url())
    if(host===origin){
      const path=pathname.endsWith('/')?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    const headers={'Access-Control-Allow-Origin':'*'}
    if(pathname.endsWith('/time'))return route.fulfill({json:{serverTime:now()},headers})
    if(!pathname.endsWith('/klines'))return route.abort()
    const n=Number(q.get('limit')),step=q.get('interval')==='1s'?1000:900000
    const first=q.has('startTime')?Number(q.get('startTime')):Number(q.get('endTime'))+1-step*n
    const json=Array.from({length:n},(_,i)=>[first+step*i,'49400.12','49500','48700','49444.44','100',first+step*(i+1)-1,'20',10,'1','1','0'])
    return route.fulfill({json,headers})
  })
  await page.goto(origin+(process.argv.includes('--home')?'/':'/ver02/')+'?practice=1')
  await active.waitFor()
  await page.locator('button.down').tap()
  await page.locator('#amount').fill('32.75')
  await page.locator('#amount').blur()
  await recovered()
  // The phone loses its link in the background. The online event is missing.
  await hide(true)
  await network(false,true)
  await blocked()
  paused=true
  await network(true)
  await hide(false)
  await page.waitForTimeout(500)
  await blocked()
  paused=false
  await recovered()
  assert.equal(streams,2)
  // Focus and page restore notifications must reuse a healthy stream.
  await page.evaluate(()=>{
    window.dispatchEvent(new Event('pageshow'))
    window.dispatchEvent(new Event('focus'))
    document.dispatchEvent(new Event('resume'))
  })
  await page.waitForTimeout(350)
  await recovered()
  assert.equal(streams,2)
  // The network may come back only after the page is already visible.
  await hide(true)
  await network(false,true)
  await hide(false)
  await blocked()
  await network(true)
  await recovered()
  assert.equal(streams,3)
  // A short sleep must not re-enable the form from the previous frame.
  paused=true
  await hide(true)
  await hide(false)
  await blocked()
  paused=false
  await recovered()
  assert.equal(streams,3)
  // Wake in a new round. Reject the old round's trades until fresh data arrives.
  const label=await page.locator('.market-title p').innerText()
  await hide(true)
  lag=jump=900000
  await hide(false)
  await page.waitForFunction(old=>document.querySelector('.market-title p').innerText!==old,label)
  await blocked()
  await page.waitForTimeout(450)
  assert.equal(await button.isDisabled(),true)
  lag=0
  await recovered()
  assert.equal(await page.evaluate(()=>performance.getEntriesByType('navigation').length),1)
  assert.deepEqual(errors,[])
  console.log(engine,'passed missed online, delayed recovery, repeated resume, short sleep, round rollover and draft preservation')
}finally{await browser.close()}
