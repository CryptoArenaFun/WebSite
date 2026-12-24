// Run from the repository root after building ver02. No requests leave the browser.
import assert from 'node:assert/strict'
import {chromium, firefox, webkit} from 'playwright'
import {fileURLToPath} from 'node:url'
import {phoneDisplay} from './viewport.js'

const phone = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'
const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
assert.equal(phoneDisplay(phone, 932, 430, true), true)
assert.equal(phoneDisplay(iphone, 844, 390, true), true)
assert.equal(phoneDisplay('iPad Mobile', 820, 390, true), false)
assert.equal(phoneDisplay('Android Tablet', 840, 480, true), false)
assert.equal(phoneDisplay('Windows NT', 880, 400, true), false)
assert.equal(phoneDisplay(phone, 1024, 600, true), false)
assert.equal(phoneDisplay(phone, 844, 390, false), false)

const engine = process.argv[2] || 'chromium'
const browser = await ({chromium, webkit, firefox})[engine].launch({
  executablePath:process.env[engine.toUpperCase()+'_PATH'] || undefined
})
const origin = 'http://127.0.0.1:4173'
const url = origin+'/ver02/'
try {
  const page = await browser.newPage({
    viewport:{width:390,height:844}, hasTouch:true, deviceScaleFactor:2,
    userAgent:engine==='webkit'?iphone:phone, serviceWorkers:'block',
    ...(engine==='firefox'?{}:{isMobile:true})
  })
  const errors = []
  page.on('pageerror', e=>errors.push(e.message))
  page.setDefaultTimeout(6000)
  await page.routeWebSocket('**/*',()=>{})
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q} = new URL(route.request().url())
    if(host===origin && pathname.startsWith('/ver02/')){
      const path=pathname==='/ver02/'?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    const serverTime=1797423600000, headers={'Access-Control-Allow-Origin':'*'}
    if(pathname.endsWith('/time'))return route.fulfill({json:{serverTime},headers})
    if(!pathname.endsWith('/klines'))return route.abort()
    const n=Number(q.get('limit')), step=q.get('interval')==='1s'?1000:900000
    const start=q.has('startTime')?Number(q.get('startTime')):Number(q.get('endTime'))+1-step*n
    const json=Array.from({length:n},(_,i)=>{
      const t=start+step*i
      return [t,'99000','99500','98700','99100','100',t+step-1,'20',10,'1','1','0']
    })
    return route.fulfill({json,headers})
  })
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForTimeout(500)
  }
  const action=k=>page.locator('button[data-a="'+k+'"]:visible').first()
  const tap=async k=>{
    await action(k).tap()
    await page.waitForTimeout(420)
  }
  const usable=async loc=>assert.ok(await loc.evaluate(e=>{
    const r=e.getBoundingClientRect()
    return r.left>=0 && r.right<=innerWidth+1 && r.top>=0 && r.bottom<=innerHeight+1 &&
      e.contains(e.getRootNode().elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }),String(loc))
  const hint=page.locator('#portrait-hint[open]')
  await page.goto(url)
  await page.locator('.predict').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(()=>scrollTo(0,125))
  await page.waitForFunction(()=>Math.abs(scrollY-125)<3)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await resize(844,390)
  await hint.locator('button').tap()
  await resize(844,310)
  assert.equal(await hint.count(),0)
  await resize(390,844)
  await page.waitForFunction(()=>Math.abs(scrollY-125)<3)
  for(const [w,h] of [[360,560],[375,667],[390,640],[412,720],[430,932],[768,1024],[820,1180],[960,600],[1024,768],[1280,800],[1440,900]]){
    await resize(w,h)
    await page.evaluate(()=>scrollTo(0,0))
    assert.equal(await hint.count(),0)
    await usable(action('native'))
    await usable(action('alerts'))
    await usable(page.locator('.predict'))
    await usable(page.locator('#amount'))
    const state=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      return [document.documentElement.scrollWidth<=innerWidth+1,
        box('.overview').right<=box('.prediction').left,
        box('.amount-input').bottom<=box('.predict-dock').top+1]
    })
    assert.deepEqual(state,[true,w>=960,true],w+'x'+h)
  }
  await resize(390,844)
  await page.locator('.rr>header button').tap()
  await page.locator('.rr-list button').first().tap()
  await page.locator('.rr-back').tap()
  await page.locator('.rr-list button').first().waitFor()
  await page.locator('.rr-sheet header button[aria-label=Close]').tap()
  await page.locator('.rr-sheet[open]').waitFor({state:'hidden'})
  await tap('alerts')
  await tap('close')
  await tap('native')
  const wallet=page.locator('.wa-search input')
  await wallet.tap()
  await resize(390,315)
  await usable(wallet)
  await usable(page.locator('.wa-close'))
  await resize(390,844)
  await page.locator('.wa-close').tap()
  await page.goto(url+'?preview=1')
  await tap('rounds')
  const search=page.locator('input[type=search]:visible')
  await search.tap()
  await resize(390,315)
  await usable(search)
  assert.equal(await hint.count(),0)
  await search.blur()
  await resize(390,844)
  for(const key of ['pick:status','pick:period']){
    await tap(key)
    await tap('close')
  }
  await tap('refs')
  await tap('share')
  await tap('close')
  await usable(action('copy:link'))
  assert.deepEqual(errors,[])
  console.log(engine+' passed rotation, layout, keyboard, filters and referral checks')
} finally {
  await browser.close()
}
