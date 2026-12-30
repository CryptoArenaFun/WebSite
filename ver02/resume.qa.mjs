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
const preview=!process.argv.includes('--home')
let delayOpen=preview,holdHistory=false,held=0
let releaseOpen
const gate=new Promise(resolve=>{releaseOpen=resolve})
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
  await page.route('**/*',async route=>{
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
    if (q.has('startTime') && step===900000 && n===1 && delayOpen) await gate
    if (holdHistory && step===1000 && n===900) {
      held++
      // Leave the request pending. It must not delay a verified round or
      // cause a working stream to be discarded on the history timeout.
      return
    }
    const json=Array.from({length:n},(_,i)=>[first+step*i,'49400.12','49500','48700','49444.44','100',first+step*(i+1)-1,'20',10,'1','1','0'])
    return route.fulfill({json,headers})
  })
  await page.goto(origin+(process.argv.includes('--home')?'/':'/ver02/')+'?practice=1')
  if (preview) {
    for(let i=0;i<60&&!streams;i++)await page.waitForTimeout(50)
    assert.equal(streams,1,'connect the socket before history resolves')
    await page.waitForTimeout(350)
    await blocked()
    delayOpen=false
    releaseOpen()
  }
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
  if (preview) {
    const opening=await page.locator('.plot canvas').getAttribute('data-round-open')
    assert.ok(opening)
    holdHistory=true
    await hide(true)
    await network(false,true)
    await blocked()
    const begin=Date.now()
    await network(true)
    await hide(false)
    await recovered()
    const ms=Date.now()-begin
    assert.ok(ms<4000,'stalled history blocked a same-round recovery')
    await page.waitForTimeout(5350)
    assert.ok(held>0)
    assert.equal(streams,4,'a history timeout must not tear down the socket')
    await recovered()
    assert.equal(await page.locator('.plot canvas').getAttribute('data-round-open'),opening)
    console.log(engine,'same round with stalled history recovered in',ms,'ms')
    holdHistory=false
    // A socket that stays open but stops delivering must get replaced.
    paused=true
    await blocked()
    for(let i=0;i<100&&streams===4;i++)await page.waitForTimeout(50)
    assert.equal(streams,5)
    await blocked()
    paused=false
    await recovered()
  }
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
