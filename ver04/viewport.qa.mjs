// Run from the repository root after npm run check (home and ver04). No requests leave the browser.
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
const url = origin+'/ver04/'
try {
  const phonePage = () => browser.newPage({
    viewport:{width:390,height:844}, hasTouch:true, deviceScaleFactor:2,
    userAgent:engine==='webkit'?iphone:phone, serviceWorkers:'block',
    ...(engine==='firefox'?{}:{isMobile:true})
  })
  const page = await phonePage()
  const errors = []
  const prepare=async (page,href=url)=>{
    page.on('pageerror', e=>errors.push(e.message))
    page.setDefaultTimeout(6000)
    await page.routeWebSocket('**/*',()=>{})
    await page.route('**/*',route=>{
      const {origin:host,pathname,searchParams:q} = new URL(route.request().url())
      if(host===origin){
        const path=pathname.endsWith('/')?pathname+'index.html':pathname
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
    await page.goto(href)
    await page.locator('.predict').waitFor()
    await page.evaluate(()=>document.fonts.ready)
  }
  // Focus expands the editor between pointerdown and click in a two-column layout.
  // Type through the focused field. Locator.fill would silently focus it again.
  const checkAmount=async (view,touch)=>{
    const amount=view.locator('#amount')
    const press=loc=>touch?loc.tap():loc.click({delay:80})
    const open=async()=>{
      await press(amount)
      await view.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      assert.equal(await view.locator('.amount-control').getAttribute('data-open'),'true',engine+' '+(touch?'tap':'click'))
      assert.ok(await amount.evaluate(el=>document.activeElement===el))
      assert.ok(await view.locator('.amount-close').isVisible())
    }
    await open()
    await view.keyboard.press('Control+a')
    await view.keyboard.type('17.42')
    await press(view.locator('.amount-close'))
    await view.locator('.amount-control[data-open=false]').waitFor()
    assert.equal(await amount.inputValue(),'17.42')
    await open()
    await press(view.locator('button.down'))
    await view.locator('.amount-control[data-open=false]').waitFor()
    assert.equal(await view.locator('button.down').getAttribute('aria-pressed'),'true')
    assert.equal(await amount.inputValue(),'17.42')
    await press(view.locator('label[for="amount"]'))
    await view.locator('.amount-control[data-open=true]').waitFor()
    await view.keyboard.press('Escape')
    await view.locator('.amount-control[data-open=false]').waitFor()
    assert.equal(await amount.inputValue(),'17.42')
  }
  // Check the visible button, not the dock (which includes bottom padding).
  // A sticky button can float above its row in a scrolled, expanded form.
  const checkColumns=async view=>{
    const report=await view.evaluate(()=>{
      const rect=selector=>document.querySelector(selector).getBoundingClientRect()
      const chart=rect('.chart'), rounds=rect('.rr'), summary=rect('.metrics')
      const overview=rect('.overview'), prediction=rect('.prediction')
      return {
        aligned: Math.abs(rounds.bottom-rect('.predict').bottom)<1,
        tops: scrollY>0 || Math.abs(overview.top-prediction.top)<1,
        taller: innerHeight<600 || chart.height>16.90625*parseFloat(getComputedStyle(document.documentElement).fontSize),
        axes: Math.abs(chart.bottom-rect('.axis-frame').bottom)<1 &&
          Math.abs(chart.bottom-rect('.price-axis').bottom)<1,
        labels: chart.bottom<rect('.time-axis').top && rect('.time-axis').bottom<=summary.top,
        spacing: summary.bottom<overview.bottom && overview.bottom<rounds.top
      }
    })
    assert.ok(Object.values(report).every(Boolean),JSON.stringify([engine,view.viewportSize(),report]))
  }
  for(const touch of [false,true]){
    const view=await browser.newPage({
      viewport:touch?{width:1180,height:820}:{width:1440,height:900},
      hasTouch:touch, serviceWorkers:'block',
      ...(touch && engine!=='firefox'?{isMobile:true}:{})
    })
    await prepare(view)
    await view.locator('.rr-strip').waitFor()
    await checkColumns(view)
    await checkAmount(view,touch)
    if(!touch){
      for(const [width,height] of [[960,540],[960,600],[1366,768],[1920,1080],[1280,2360]]){
        await view.setViewportSize({width,height})
        await view.waitForTimeout(420)
        await checkColumns(view)
      }
      await view.locator('.pool-heading').click()
      await view.locator('.pool[data-expanded=true]').waitFor()
      await view.waitForTimeout(420)
      await checkColumns(view)
      // Force the action to stick while the expanded form scrolls.
      await view.setViewportSize({width:1440,height:900})
      await view.evaluate(()=>scrollTo(0,0))
      await checkColumns(view)
      await view.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
      await checkColumns(view)
    }
    await view.close()
  }
  // Use the same state and viewport on both builds. A minimum hit size must
  // never push estimated profit beneath the dock in the approved phone view.
  const baseline=await phonePage()
  const preview=await phonePage()
  for(const view of [baseline,preview]) await view.emulateMedia({reducedMotion:'reduce'})
  await Promise.all([prepare(baseline,origin+'/'),prepare(preview)])
  const sameLayout=async (selectors,label)=>{
    const read=view=>view.evaluate(async selectors=>{
      await document.fonts.ready
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      return selectors.map(selector=>{
        const el=document.querySelector(selector)
        const {x,y,width,height}=el.getBoundingClientRect()
        return [selector,x,y,width,height,getComputedStyle(el).fontSize]
      })
    },selectors)
    const [home,actual]=await Promise.all([read(baseline),read(preview)])
    assert.deepEqual(actual,home,engine+' '+label)
  }
  assert.equal(new URL(baseline.url()).pathname,'/')
  assert.equal(new URL(preview.url()).pathname,'/ver04/')
  for(const [width,height] of [[360,800],[375,667],[393,659],[430,932],[393,739]]){
    await Promise.all([baseline,preview].map(view=>view.setViewportSize({width,height})))
    await sameLayout(['.overview','.chart','.metrics','.prediction','.section-title .help-link',
      '.choices','.amount-label','.amount-input','.payout','.estimate-info','.profit',
      '.pool-heading','.network-note','.rr','.rr>header button','.predict-dock','.predict'],width+'x'+height)
  }
  assert.ok(await preview.evaluate(()=>document.querySelector('.payout').getBoundingClientRect().bottom
    < document.querySelector('.predict-dock').getBoundingClientRect().top))
  for(const view of [baseline,preview]){
    await view.locator('button[data-a="native"]:visible').first().tap()
    await view.locator('.wa-search input').waitFor()
    await view.waitForTimeout(420)
  }
  await sameLayout(['.wa','.wa-body','.wa-close','#wa-title','.wa-search input','.wa-tabs'],'wallet at rest')
  await Promise.all([baseline.goto(origin+'/?practice=1'),preview.goto(url+'?practice=1')])
  for(const view of [baseline,preview]) await view.locator('.predict').waitFor()
  await sameLayout(['.amount-label','.amount-input','.payout','.profit','.predict-dock'],'practice')
  await Promise.all([baseline.close(),preview.close()])
  await prepare(page)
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
  await page.evaluate(()=>scrollTo(0,125))
  await page.waitForFunction(()=>Math.abs(scrollY-125)<3)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
  await resize(844,390)
  await hint.locator('button').tap()
  await resize(844,310)
  assert.equal(await hint.count(),0)
  await resize(390,844)
  await page.waitForFunction(()=>Math.abs(scrollY-125)<3)
  // The card, label and arrow share one scale even with a short viewport
  // or an open amount picker. Allow for fractional border and SVG rounding.
  const checkDirections=async()=>{
    const result=await page.evaluate(()=>{
      const rem=parseFloat(getComputedStyle(document.documentElement).fontSize)
      const wide=matchMedia('(min-width:960px)').matches
      return [...document.querySelectorAll('.choices button')].map(button=>{
        const {width,height}=button.getBoundingClientRect()
        const label=button.querySelector('b'), arrow=label.querySelector('.icon')
        return Math.abs(height-(wide?8:10.625)*rem)<.2 &&
          Math.abs(width/height-(wide?2.92:2.2))<.02 &&
          Math.abs(parseFloat(getComputedStyle(label).fontSize)-2.5*rem)<.1 &&
          Math.abs(arrow.getBoundingClientRect().height-2.31*rem)<.2
      })
    })
    assert.deepEqual(result,[true,true],'UP/DOWN scale at '+JSON.stringify(page.viewportSize()))
  }
  for(const [w,h] of [
    [320,480],[360,540],[360,560],[375,525],[375,537],[375,548],[375,575],[375,667],
    [390,653],[390,652],[390,640],[390,620],[390,619],[390,600],[390,680],
    [412,720],[430,932],[520,840],[599,608],[768,1024],[820,1180],
    [959,820],[960,600],[1024,768],[1280,800],[1440,900],
  ]){
    await resize(w,h)
    await page.evaluate(()=>scrollTo(0,0))
    assert.equal(await hint.count(),0)
    await checkDirections()
    await usable(action('native'))
    await usable(action('alerts'))
    await usable(page.locator('.predict'))
    await usable(page.locator('#amount'))
    const state=await page.evaluate(()=>{
      const box=s=>document.querySelector(s).getBoundingClientRect()
      const field=box('.amount-input'), dock=box('.predict-dock')
      return [document.documentElement.scrollWidth<=innerWidth+1,
        box('.overview').right<=box('.prediction').left,
        field.bottom<=dock.top+.5,
        !!document.elementFromPoint(field.left+field.width/2,field.bottom-5)?.closest('.amount-input'),
        Math.abs(box('.chart').bottom-box('.axis-frame').bottom)<1,
        box('.time-axis').bottom<=box('.metrics').top+1]
    })
    assert.deepEqual(state,[true,w>=960,true,true,true,true],w+'x'+h)
    assert.equal(await page.locator('.shell[data-inline-action]').count(),0)
    assert.ok((await page.locator('.chart').boundingBox()).height>=64)
    if(h>=653 || w>=600) assert.equal(await page.locator('.shell[data-short],.shell[data-compact]').count(),0)
  }
  // With insufficient room for a readable chart, the full form must scroll.
  await resize(375,460)
  await checkDirections()
  await page.locator('.shell[data-inline-action] .predict').scrollIntoViewIfNeeded()
  await usable(page.locator('.predict'))
  await page.evaluate(()=>scrollTo(0,0))
  await resize(390,680)
  await page.locator('#amount').tap()
  await page.locator('.amount-close').waitFor()
  await checkDirections()
  await page.locator('.amount-close').tap()
  await page.waitForFunction(()=>!document.querySelector('.shell').dataset.amountEditing)
  await checkDirections()
  // Exercise the real lower edge of the field before the browser can auto-scroll.
  // Run once with a resizing keyboard and once with a panned visual viewport.
  for(const overlay of [false,true]){
    const w=overlay?375:360, h=overlay?548:540
    await resize(w,h)
    await page.evaluate(()=>scrollTo(0,0))
    const amount=page.locator('#amount')
    const field=await page.locator('.amount-input').boundingBox()
    await page.touchscreen.tap(field.x+field.width/2,field.y+field.height-5)
    await page.waitForFunction(()=>document.activeElement?.id==='amount')
    await amount.fill('17.42')
    await checkDirections()
    const pan=async open=>page.evaluate(active=>{
      const vv=visualViewport
      for(const [key,value] of [['height',270],['offsetTop',85]]){
        if(active) Object.defineProperty(vv,key,{value,configurable:true})
        else delete vv[key]
      }
      vv.dispatchEvent(new Event('resize'))
      vv.dispatchEvent(new Event('scroll'))
    },open)
    if(overlay) await pan(true)
    else await resize(w,270)
    await page.waitForFunction(()=>{
      const top=visualViewport.offsetTop, end=top+visualViewport.height
      return document.querySelector('.shell').dataset.amountDensity==='tight' &&
        document.querySelector('.amount-input').getBoundingClientRect().top>=top &&
        document.querySelector('.payout').getBoundingClientRect().bottom<=end
    })
    for(const selector of ['#amount','.amount-close','.percent-range','.percent-picker-presets button:last-child','.profit']){
      await usable(page.locator(selector))
    }
    assert.equal(await hint.count(),0)
    await checkDirections()
    assert.ok((await page.locator('.amount-close').boundingBox()).height>=44)
    if(overlay) await pan(false)
    else {
      await page.locator('.amount-close').tap()
      await resize(w,h)
    }
    await page.waitForFunction(()=>!document.querySelector('.shell').dataset.amountEditing && scrollY<2)
    assert.equal(await amount.inputValue(),'17.42')
    await checkDirections()
    await usable(page.locator('.predict'))
    await usable(amount)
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
  assert.ok(await page.evaluate(()=>document.querySelector('.wa-close').getBoundingClientRect().bottom
    <= document.querySelector('.wa-search input').getBoundingClientRect().top))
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
  console.log(engine+' passed first-click and first-tap amount editing, rotation, layout, keyboard, filters and referral checks')
} finally {
  await browser.close()
}
