// Browser regression for the built preview or production root (--home). No wallet, network or OS clipboard.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {fileURLToPath} from 'node:url'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:2,
    isMobile:true,hasTouch:true,serviceWorkers:'block'})
  page.setDefaultTimeout(5000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  const base=process.argv.includes('--home')?'/':'/ver04/'
  const origin='http://127.0.0.1:4173'
  let serverTime=1797423600000
  await page.routeWebSocket('**/*',()=>{})
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q}=new URL(route.request().url())
    if(host===origin&&pathname.startsWith(base)){
      const path=pathname===base?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    const headers={'Access-Control-Allow-Origin':'*'}
    if(pathname.endsWith('/time'))return route.fulfill({json:{serverTime},headers})
    if(!pathname.endsWith('/klines'))return route.abort()
    const n=Number(q.get('limit')),step=q.get('interval')==='1s'?1000:900000
    const start=q.has('startTime')?Number(q.get('startTime')):Number(q.get('endTime'))+1-step*n
    const json=Array.from({length:n},(_,i)=>{
      const t=start+step*i
      return [t,'99000','99500','98700',i%2?'99100':'98900','100',t+step-1,'20',10,'1','1','0']
    })
    return route.fulfill({json,headers})
  })
  await page.addInitScript(()=>{
    window.writes=[]
    navigator.clipboard.writeText=async text=>window.writes.push([text,navigator.userActivation.isActive])
  })
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const wait=ms=>page.waitForTimeout(ms)
  const live=key=>page.locator('button[data-a="'+key+'"]:visible').first()
  const tap=async key=>{
    await live(key).tap()
    await wait(380)
  }
  const link=page.locator('.pager>div:first-child button[data-a="copy:link"]')
  const center=async button=>button.evaluate(node=>{
    const r=node.getBoundingClientRect()
    return {x:r.x+r.width/2,y:r.y+r.height/2}
  })
  async function drag({x,y},dx,dy=0,end='touchEnd'){
    await touch('touchStart',{x,y})
    for(let i=1;i<=5;i++){
      await wait(24)
      await touch('touchMove',{x:x+dx*i/5,y:y+dy*i/5})
    }
    await touch(end)
  }
  let expected=0
  async function check(delta=0){
    await wait(380)
    const writes=await page.evaluate(()=>window.writes)
    expected+=delta
    assert.equal(writes.length,expected)
    for(const [text,active] of writes){
      const url=new URL(text)
      assert.equal(url.origin+url.pathname,'https://cryptoarena.fun'+base)
      assert.match(url.search,/^\?ref=CA-[\w-]+$/)
      assert.equal(url.hash,'')
      assert.ok(active)
    }
    assert.equal(await page.locator('.moving,.neighbour').count(),0)
    assert.deepEqual(errors,[])
  }
  async function firstTap(delay){
    await wait(delay)
    // Locator.tap waits for stability and would mask a lost mid-animation tap.
    assert.equal(await link.count(),1,'expected a live destination button')
    const {x,y}=await center(link)
    await page.touchscreen.tap(x,y)
    await check(1)
  }
  await page.goto(origin+base+'?preview=1',{waitUntil:'domcontentloaded'})
  await live('myRounds').waitFor()
  if(base==='/ver04/'){
    const panel=page.locator('.pager')
    const visible=page.locator('.pager>div:first-child')
    const begin=async()=>{
      await touch('touchStart',{x:323,y:345})
      for(const x of [295,230,142,90]){
        await wait(24)
        await touch('touchMove',{x,y:345})
      }
      const preview=panel.locator('.neighbour')
      await preview.waitFor({state:'attached'})
      assert.ok(await preview.evaluate(n=>n.hasAttribute('inert')&&n.getAttribute('aria-hidden')==='true'&&!n.querySelector('[id]')))
      return preview.elementHandle()
    }
    const finish=async candidate=>{
      await touch('touchEnd')
      // Wait for animation cleanup even on a busy test host. The separate
      // first-tap checks below still touch controls during the animation.
      await page.locator('.moving,.neighbour').first().waitFor({state:'detached',timeout:1500})
      assert.equal(await panel.locator(':scope > div:not([data-prepared])').count(),1)
      assert.ok(await panel.locator('[data-prepared]').count()<=2)
      assert.ok(await visible.evaluate(n=>!n.hasAttribute('inert')&&!n.hasAttribute('aria-hidden')&&!n.hasAttribute('data-page')))
      assert.equal(await page.locator('.tabs [aria-current=page]').count(),1)
      return visible.evaluate((n,old)=>n===old,candidate)
    }
    const staged=panel.locator('[data-prepared][data-page="rounds"]')
    await staged.waitFor({state:'attached'})
    const ready=await staged.elementHandle()
    assert.ok(await ready.evaluate(n=>n.hasAttribute('inert')&&n.getAttribute('aria-hidden')==='true'&&
      !n.querySelector('[id]')&&n.offsetHeight===0&&getComputedStyle(n).visibility==='hidden'))
    assert.equal(await staged.locator('button.line').count(),10)
    const first=await begin()
    assert.ok(await first.evaluate((n,old)=>n===old,ready),'first move must reuse prepared rows')
    assert.ok(await finish(first),'fresh swipe must retain the actual pane')
    const rows=visible.locator('#results button.line')
    assert.equal(await rows.count(),10)
    assert.ok(await rows.first().evaluate(b=>b.style.getPropertyValue('--row-hit')!==''))
    const search=visible.locator('input[type=search]')
    await search.fill('9999999999')
    assert.equal(await rows.count(),0)
    await search.fill('')
    assert.equal(await rows.count(),10)
    await search.blur()
    await page.evaluate(()=>window.scrollTo(0,0))
    await tap('home')
    // A canceled visit cannot leak controls, a new history entry or IDs.
    const before=await page.evaluate(()=>history.length)
    const aborted=await begin()
    await touch('touchCancel')
    await wait(400)
    assert.equal(await aborted.evaluate(n=>n.isConnected),false)
    assert.equal(await page.evaluate(()=>history.length),before)
    assert.equal(await page.locator('.tabs .on').getAttribute('data-a'),'home')
    await staged.waitFor({state:'attached'})
    // Selecting text must still work outside a locked mouse drag.
    const selectionAllowed=()=>panel.evaluate(n=>n.dispatchEvent(new Event('selectstart',{bubbles:true,cancelable:true})))
    assert.equal(await selectionAllowed(),true)
    await page.mouse.move(315,345)
    await page.mouse.down()
    await page.mouse.move(175,345,{steps:4})
    assert.equal(await selectionAllowed(),false)
    await page.mouse.move(313,345)
    await wait(140)
    await page.mouse.up()
    await wait(350)
    assert.equal(await selectionAllowed(),true)
    assert.equal(await page.locator('.tabs .on').getAttribute('data-a'),'home')
    // Backgrounding can arrive without blur or pointercancel. A late release
    // must not finish that gesture or add a history entry. Hold the next idle
    // callback until the page is hidden so the resume path is deterministic.
    await staged.waitFor({state:'attached'})
    const interrupted=await begin()
    await page.evaluate(()=>{
      window.oldIdle=window.requestIdleCallback
      window.requestIdleCallback=fn=>{window.deferredPane=fn;return 1}
      Object.defineProperty(document,'hidden',{value:true,configurable:true})
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await page.waitForFunction(()=>!!window.deferredPane)
    await page.evaluate(()=>{
      window.requestIdleCallback=window.oldIdle
      window.deferredPane({timeRemaining:()=>25})
      delete window.oldIdle
      delete window.deferredPane
    })
    assert.equal(await interrupted.evaluate(n=>n.isConnected),false)
    assert.equal(await page.locator('.moving,.neighbour,[data-prepared]').count(),0)
    await page.evaluate(()=>{
      delete document.hidden
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await touch('touchEnd')
    await staged.waitFor({state:'attached'})
    assert.equal(await page.evaluate(()=>history.length),before)
    assert.equal(await page.locator('.tabs .on').getAttribute('data-a'),'home')
    // Move the simulated exchange forward one candle while the finger is down.
    const stale=await begin()
    const oldTime=await stale.evaluate(n=>Number(n.querySelector('[data-live]').dataset.live))
    const synced=page.waitForResponse(r=>r.url().endsWith('/time'))
    serverTime+=900000
    await page.evaluate(()=>window.dispatchEvent(new Event('online')))
    await synced
    await wait(350)
    assert.equal(await finish(stale),false,'a changed round requires fresh controls')
    assert.equal(Number(await visible.locator('[data-live]').getAttribute('data-live')),oldTime+900000)
    assert.equal(await rows.count(),10)
    await tap('home')
    // A cold gesture must still work without preparation or state-preserving moves.
    await staged.waitFor({state:'attached'})
    await staged.evaluate(n=>n.remove())
    await page.evaluate(()=>Object.defineProperty(Element.prototype,'moveBefore',{configurable:true,value:undefined}))
    assert.ok(await finish(await begin()))
    assert.ok(await rows.first().evaluate(b=>b.style.getPropertyValue('--row-hit')!==''))
    await page.goBack()
    await wait(380)
    assert.equal(await page.locator('.tabs .on').getAttribute('data-a'),'home')
    await page.goForward()
    await wait(380)
    assert.equal(await rows.count(),10)
    await tap('home')
    console.log('Verified swipe reuse, row hit areas, filtering, cancellation, round rollover, fallback moves and history.')
  }
  await tap('rounds')
  await drag({x:316,y:283},-178)
  await firstTap(225)
  await tap('home')
  await live('refs').tap()
  await firstTap(160)
  await tap('list')
  await drag({x:66,y:163},219)
  await firstTap(130)
  const point=await center(link)
  await drag(point,14)
  await check(1)
  await drag(point,21)
  await check()
  await drag(point,155,0,'touchCancel')
  await check()
  await drag(point,0,-142)
  await check()
  assert.ok(await page.evaluate(()=>window.scrollY>0))
  await page.evaluate(()=>window.scrollTo(0,0))
  await link.press('Enter')
  await check(1)
  await page.emulateMedia({reducedMotion:'reduce'})
  await tap('rounds')
  await drag({x:316,y:283},-178)
  await firstTap(100)
  console.log('Verified single taps, back, drift, cancellation, scroll, keyboard and reduced motion.')
}finally{
  await browser.close()
}
