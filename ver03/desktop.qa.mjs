// Run "node ver03/desktop.qa.mjs chromium" after npm run build:ver03.
// Fixtures cover the time service, spot candles and trades. No external traffic.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {chromium,firefox,webkit} from 'playwright'

const engine=process.argv[2]||'chromium'
const browser=await ({chromium,firefox,webkit})[engine].launch({
  executablePath:process.env[engine.toUpperCase()+'_PATH']||undefined
})
const origin='http://127.0.0.1:4173'
const url=origin+'/ver03/'
const round=Date.UTC(2026,11,25,11,30)
const exchange=round+570000
const errors=[]

async function arena(timezoneId,route=url) {
  const page=await browser.newPage({viewport:{width:1440,height:900},timezoneId,
    serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(7500)
  page.on('pageerror',error=>errors.push(error.message))
  await page.routeWebSocket('**/*',ws=>{
    const connected=Date.now()
    const timer=setInterval(()=>ws.send(JSON.stringify({
      e:'aggTrade',s:'BTCUSDT',p:'105060.12',T:exchange+Date.now()-connected
    })),150)
    ws.onClose(()=>clearInterval(timer))
    page.once('close',()=>clearInterval(timer))
  })
  const headers={'Access-Control-Allow-Origin':'*'}
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q}=new URL(route.request().url())
    if(host===origin){
      const path=pathname.endsWith('/')?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    if(pathname.endsWith('/time')){
      return route.fulfill({json:{serverTime:exchange},headers})
    }
    if(!pathname.endsWith('/klines'))return route.abort()
    const n=Number(q.get('limit')), step=q.get('interval')==='1s'?1000:q.get('interval')==='1m'?60000:900000
    const start=q.has('startTime')?Number(q.get('startTime')):Number(q.get('endTime'))+1-step*n
    const json=Array.from({length:n},(_,i)=>[start+step*i,'105000.00','105155.13','104923.18',
      (i===n-1||step===900000||(step===60000&&i%15===14)?105060.12:105000+60*(i/n)+24*Math.sin(i/3)+9*Math.sin(i/17)).toFixed(2),'100',start+step*(i+1)-1,'20',10,'1','1','0'])
    return route.fulfill({json,headers})
  })

  await page.goto(route+'?preview=1')
  return page
}
const page=await arena('UTC')
const click=key=>page.locator('[data-a="'+key+'"]:visible').first().click()
const shot=async label=>{
  if(!process.env.SCREEN_DIR)return
  await page.waitForTimeout(330)
  await page.screenshot({path:process.env.SCREEN_DIR+'/v3'+label+'.png',fullPage:true})
}
async function bounds(label){
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  const bad=await page.locator('.layout,.pager>div,.history-tools,.current-strip,.account-overview .card,.account-rounds,.inspection,.xp-list,.shell,.market,.metrics,.timing,.prediction,.overview,.rr-strip').evaluateAll(nodes=>
    nodes.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
  assert.deepEqual(bad,[],label+' overflows '+JSON.stringify(bad))
}
const styles=async target=>target.locator('.choices button,.choices b,.amount-input,.pool-heading,.rr-strip button,.rr-strip b,.predict').evaluateAll(nodes=>
  nodes.map(el=>[null,'::before','::after'].map(pseudo=>{
    const css=getComputedStyle(el,pseudo)
    return [css.color,css.backgroundImage,css.backgroundColor,css.border,css.borderRadius,css.font,css.transition,css.animationName]
  })))
try{
  const original=await arena('UTC',origin+'/ver02/')
  await original.locator('.account-overview').waitFor()
  await original.locator('[data-a=arena]:visible').first().click()
  await original.locator('.rr-strip button').nth(2).waitFor()
  await page.locator('.account-overview').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const sizes=[[960,720],[980,1900],[1024,1200],[1099,720],[1280,720],[1440,900],[1920,1080]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    await bounds('overview '+width)
    assert.deepEqual(await page.locator('.account-nav button').allTextContents(),['Overview','Rounds','Referrals','XP'])
    await shot('overview'+width)
  }
  for(const [width,height] of [[980,1900],[1440,900]]){
    await page.setViewportSize({width,height})
    for(const key of ['home','claim','refs','xp','rounds']){
      await click(key)
      await bounds(key+width)
      await shot(key+width)
    }
    const rows=page.locator('button.history-row')
    await rows.first().click()
    await page.locator('[data-a=binance]:visible').first().waitFor()
    await page.goBack()
    await rows.first().waitFor()
    const before=await rows.count()
    await click('more')
    await rows.nth(before).waitFor()
  }
  await click('arena')
  await page.locator('.feed[data-live=true]').waitFor()
  await page.locator('.rr-strip button').nth(2).waitFor()
  for(const [width,height] of [...sizes,[959,900],[393,852],[1440,900]]){
    for(const target of [page,original])await target.setViewportSize({width,height})
    if(width>=960)await bounds('arena '+width)
    else assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.waitForTimeout(150)
    assert.equal(await page.locator('.rr-strip button:visible').count(),3)
    assert.deepEqual(await styles(page),await styles(original),'component styles at '+width)
    if(width>=960){
      const chart=await page.locator('.overview').boundingBox()
      const form=await page.locator('.prediction').boundingBox()
      const strip=await page.locator('.rr').boundingBox()
      if(width/height<=.9)assert.ok(chart.y+chart.height<=strip.y+1&&strip.y+strip.height<=form.y+1)
      else assert.ok(chart.x+chart.width<=form.x+1)
    }
    await shot('arena'+width)
  }
  for(const reducedMotion of ['no-preference','reduce']){
    for(const target of [page,original])await target.emulateMedia({reducedMotion})
    for(const side of ['down','up']){
      await Promise.all([page,original].map(async target=>{
        await target.locator('.choices button.'+side).click()
        await target.locator('.choices button.'+side+'[aria-pressed=true]').waitFor()
      }))
      await page.waitForTimeout(550)
      assert.deepEqual(await styles(page),await styles(original),side+' '+reducedMotion)
    }
  }
  await page.locator('.chart-action').click()
  await page.locator('.plot[data-chart-view=detail]').waitFor()
  await page.locator('.pool-heading').click()
  await page.locator('.pool[data-expanded=true]').waitFor()
  await page.locator('.pool-heading').click()
  await page.locator('.rr-strip button').first().click()
  await page.locator('.rr-candle').waitFor()
  await page.locator('.rr-sheet [aria-label=Close]').click()
  await page.locator('.rr-sheet').waitFor({state:'hidden'})
  await page.locator('#amount').fill('27.54')
  await page.locator('.amount-control[data-open=true]').waitFor()
  await bounds('amount')
  assert.deepEqual(errors,[])
  console.log(engine,'passed ver02 component comparisons, panels, history, chart and entry controls')
}finally{await browser.close()}
