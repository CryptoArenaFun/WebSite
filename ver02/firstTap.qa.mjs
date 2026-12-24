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
  const base=process.argv.includes('--home')?'/':'/ver02/'
  const origin='http://127.0.0.1:4173'
  await page.routeWebSocket('**/*',()=>{})
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q}=new URL(route.request().url())
    if(host===origin&&pathname.startsWith(base)){
      const path=pathname===base?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    const serverTime=1797423600000,headers={'Access-Control-Allow-Origin':'*'}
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
