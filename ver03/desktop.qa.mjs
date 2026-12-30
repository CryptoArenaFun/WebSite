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

async function arena(timezoneId) {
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

  await page.goto(url+'?preview=1')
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
  const bad=await page.locator('.layout,.pager>div,.history-tools,.current-strip,.dashboard .card,.account-rounds,.inspection,.xp-list,.shell,.market,.metrics,.timing,.prediction,.overview,.rr-strip').evaluateAll(nodes=>
    nodes.filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+3).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
  assert.deepEqual(bad,[],label+' overflows '+JSON.stringify(bad))
}
try{
  await page.locator('.dashboard').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await shot('start')
  for(const [width,height] of [[960,720],[980,1900],[1024,768],[1099,720],[1100,720],[1280,720],[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height})
    await page.locator('.dashboard').waitFor()
    assert.deepEqual(await page.locator('.account-nav button').allTextContents(),['Overview','Rounds','Referrals','XP'])
    assert.equal(await page.locator('.account-nav h2').count(),0)
    await bounds('dashboard '+width)
    await shot('overview'+width)
  }
  await page.setViewportSize({width:1440,height:900})
  for(const key of ['claim','refs','xp','rounds']){
    await click(key)
    await bounds(key)
    await shot(key)
  }
  await page.locator('button.history-row').first().click()
  await page.locator('.inspection .series svg').waitFor()
  for (const [width,height] of [[1280,720],[1440,900]]){
    await page.setViewportSize({width,height})
    await bounds('inspector '+width)
    await shot('side'+width)
  }
  await page.locator('.inspection .primary').click()
  await page.locator('.round-prices .series svg').waitFor()
  await shot('details')
  await page.goBack()
  await page.locator('.inspection').waitFor()
  await click('dismiss')
  await page.locator('.with-preview').waitFor({state:'detached'})
  await page.locator('.history-tools input').fill('999999999')
  await page.getByText('No matches',{exact:true}).waitFor()
  await click('clear')
  await page.locator('button.history-row').first().waitFor()
  await page.setViewportSize({width:980,height:1900})
  await page.locator('button.history-row').nth(23).waitFor()
  await bounds('portrait history')
  await click('more')
  await page.locator('button.history-row').nth(47).waitFor()
  await page.locator('button.history-row').first().click()
  await page.locator('.round-desk .round-prices').waitFor()
  assert.equal(await page.locator('.inspection').count(),0)
  await page.goBack()
  await page.locator('button.history-row').first().waitFor()
  for(const key of ['refs','xp','home','claim','home']){
    await click(key)
    await bounds('portrait '+key)
  }
  await page.locator('.dashboard').waitFor()
  await page.setViewportSize({width:1440,height:900})
  await click('arena')
  await page.locator('.feed[data-live=true]').waitFor()
  await page.locator('.rr-strip button').nth(2).waitFor()
  assert.equal(await page.locator('.rr-strip .spark').count(),0)
  // The animated selection is an independent layer in fast.css. Inspect the
  // layer itself, as the underlying button color can be correct while hidden.
  for(const reducedMotion of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion})
    for(const side of ['down','up']){
      const choice=page.locator('.choices button.'+side)
      await choice.click()
      await page.locator('.choices button.'+side+'[aria-pressed=true]').waitFor()
      const shade=await choice.evaluate(el=>{
        const layer=getComputedStyle(el,'::before')
        return layer.content==='none'||layer.content==='normal'?getComputedStyle(el).backgroundImage:layer.backgroundImage
      })
      assert.ok(shade.includes(side==='up'?'18, 71, 61':'75, 40, 52'),side+' '+reducedMotion+' '+shade)
      if(reducedMotion==='no-preference')await shot('motion-'+side)
    }
  }
  await shot('arena')
  await page.locator('.zoom').click()
  await page.locator('.plot[data-chart-view=detail]').waitFor()
  await page.locator('.pool-heading').click()
  await page.locator('.pool-popover').waitFor()
  await shot('pool')
  await page.keyboard.press('Escape')
  await page.locator('.pool-popover').waitFor({state:'detached'})
  for(const [width,height] of [[1920,1080],[1366,768],[1280,720],[1100,720],[1099,720],[1024,768],[960,720],[959,900],[960,1170],[980,1900],[1024,1200],[393,852],[1440,900]]){
    await page.setViewportSize({width,height})
    await page.locator('.zoom').waitFor({state:width<960?'detached':'visible'})
    if(width<960){
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'narrow viewport scrolls horizontally')
    }else await bounds('arena '+width)
    assert.equal(await page.locator('.rr-strip button:visible').count(),height>=1170?10:3)
    await shot('arena'+width)
    if(width<960){
      assert.equal(await page.locator('.zoom').count(),0)
      continue
    }
    const left=await page.locator('.shell>.rr').boundingBox(),right=await page.locator('.predict-dock').boundingBox()
    if(height>=1170){
      assert.ok((await page.locator('.overview').boundingBox()).width>width*.85,'full-width chart at '+width)
      assert.ok(left.y+left.height>=height-65,'portrait workspace height at '+width)
    }
    assert.ok(Math.abs(left.y+left.height-right.y-right.height)<2,'bottom alignment at '+width)
    assert.ok((await page.locator('.predict').boundingBox()).y+48<=height,'action visible at '+width)
  }
  await page.locator('#amount').fill('27.54')
  await page.locator('.amount-control[data-open=true]').waitFor()
  await shot('editing')
  await bounds('amount')
  assert.deepEqual(errors,[])
  console.log(engine,'passed desktop panels, round navigation, data plots, zoom, pool and layout checks')
}finally{await browser.close()}
