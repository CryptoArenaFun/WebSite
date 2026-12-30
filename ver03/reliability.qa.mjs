// Run "node ver03/reliability.qa.mjs chromium" after npm run build:ver03.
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
const marker='caVer03:ca.ver03.eip155:56.btc-direction-15m'
const practiceKey='ca.ver03.eip155:56.btc-direction-15m.practice.v1'
const round=Date.UTC(2026,11,25,11,30)
const exchange=round+570000
const errors=[]

async function arena(timezoneId,feed) {
  const page=await browser.newPage({viewport:{width:1440,height:900},timezoneId,
    serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(7500)
  page.on('pageerror',error=>errors.push(error.message))
  await page.routeWebSocket('**/*',ws=>{
    const connected=Date.now()
    const timer=setInterval(()=>feed.active&&ws.send(JSON.stringify({
      e:'aggTrade',s:'BTCUSDT',p:'105060.12',T:exchange+Date.now()-connected
    })),150)
    ws.onClose(()=>clearInterval(timer))
    page.once('close',()=>clearInterval(timer))
  })
  const headers={'Access-Control-Allow-Origin':'*'}
  let fail=true,historyUnavailable=true,attempts=0
  await page.route('**/*',route=>{
    const {origin:host,pathname,searchParams:q}=new URL(route.request().url())
    if(host===origin){
      const path=pathname.endsWith('/')?pathname+'index.html':pathname
      return route.fulfill({path:fileURLToPath(new URL('../dist'+path,import.meta.url))})
    }
    if(pathname.endsWith('/time')){
      attempts++
      if(fail)return route.fulfill({status:503,headers,body:'Unavailable'})
      return route.fulfill({json:{serverTime:exchange},headers})
    }
    if(!pathname.endsWith('/klines'))return route.abort()
    if(historyUnavailable && q.get('interval')==='1s')return route.fulfill({status:503,headers,body:'Unavailable'})
    const n=Number(q.get('limit')), step=q.get('interval')==='1s'?1000:900000
    const start=q.has('startTime')?Number(q.get('startTime')):Number(q.get('endTime'))+1-step*n
    const json=Array.from({length:n},(_,i)=>[start+step*i,'105000.00','105155.13','104923.18',
      '105060.12','100',start+step*(i+1)-1,'20',10,'1','1','0'])
    return route.fulfill({json,headers})
  })
  await page.goto(url)
  const predict=page.locator('.predict')
  const plot=page.locator('.plot')
  await page.locator('.plot[data-clock-error]').waitFor()
  assert.equal(await predict.isEnabled(),false)
  assert.match(await page.locator('.rr').innerText(),/Binance time unavailable/)
  // One unsuccessful retry, then recover without reloading or losing the input.
  const retryResponse=page.waitForResponse(r=>r.url().endsWith('/time'))
  await page.locator('.rr>small button').click()
  await retryResponse
  await page.locator('.plot[data-clock-error]').waitFor()
  assert.equal(await predict.isEnabled(),false)
  fail=false
  await plot.getByRole('button').press('Enter')
  await page.locator('.retry-history').waitFor()
  assert.equal(await predict.isEnabled(),false)
  historyUnavailable=false
  await plot.click()
  await page.locator('.feed[data-live=true]').waitFor()
  assert.ok(attempts>=3)
  assert.equal(await predict.isEnabled(),true)
  await page.locator('.rr-strip').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  const local=ms=>new Intl.DateTimeFormat('en-GB',{timeZone:timezoneId,hour:'2-digit',minute:'2-digit'}).format(ms)
  const slot=t=>local(t)+'–'+local(t+900000)
  assert.ok((await page.locator('.market-title p').innerText()).includes(slot(round)+' · Local'))
  assert.ok((await page.locator('.rr-strip button').first().innerText()).includes(slot(round-900000)))
  const labels=page.locator('.time-axis span')
  assert.equal(await labels.first().textContent(),local(round)+':00')
  await plot.click()
  await page.waitForFunction(prefix=>document.querySelector('.time-axis span').textContent.startsWith(prefix),local(exchange-10000)+':')
  const seconds=(await labels.allTextContents()).map(text=>text.split(':').reduce((n,v)=>n*60+Number(v),0))
  assert.equal(seconds[2]-seconds[0],10)
  await plot.click()
  await page.waitForFunction(expected=>document.querySelector('.time-axis span').textContent===expected,local(round)+':00')

  for (const [width,height] of [[1440,900],[1366,768],[960,540],[320,568],[393,739],[520,840],[1280,720],[1440,900]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))))
    const ok=await page.evaluate(()=>{
      const plot=document.querySelector('.plot').getBoundingClientRect()
      const ticks=[...document.querySelectorAll('.price-axis span:not([hidden]),.price-badge')]
      return ticks.length>1 && ticks.some(t=>/^\d{3},\d{3}\.\d{2}$/.test(t.textContent)) &&
        ticks.every(t=>t.getBoundingClientRect().right<=plot.right+.25 &&
          t.getBoundingClientRect().width>=t.offsetWidth*.78)
    })
    assert.ok(ok,engine+' price labels at '+width+'x'+height)
  }

  // Recovery must not depend on scrolling back up to redraw the chart.
  await page.setViewportSize({width:393,height:739})
  // The desktop pool is collapsed. Wait for the responsive form to finish
  // expanding before scrolling, or its old bottom can leave the chart in view.
  await page.locator('.pool[data-expanded=true]').waitFor()
  await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight))
  await page.locator('canvas[data-in-view=false]').waitFor({state:'attached'})
  await page.evaluate(()=>window.dispatchEvent(new Event('offline')))
  await page.locator('.predict:disabled').waitFor()
  await page.evaluate(()=>window.dispatchEvent(new Event('online')))
  await page.locator('.predict:enabled').waitFor()
  await page.locator('canvas[data-in-view=false]').waitFor({state:'attached'})
  await page.evaluate(()=>scrollTo(0,0))
  await page.setViewportSize({width:1440,height:900})

  for(const [selector,method] of [['.section-title .help-link','Escape'],
    ['.payout-with-multiplier .estimate-info','close'],['.payout-row:last-child .estimate-info','back']]){
    const trigger=page.locator(selector)
    await trigger.click()
    const close=page.locator('.dialog .close')
    await close.waitFor()
    for(const key of ['Shift+Tab','Tab']){
      await page.keyboard.press(key)
      assert.equal(await close.evaluate(el=>document.activeElement===el),true)
    }
    if(method==='back') await page.goBack()
    else if(method==='close') await close.click()
    else await page.keyboard.press('Escape')
    await close.waitFor({state:'hidden'})
    assert.equal(await trigger.evaluate(el=>document.activeElement===el),true)
    await page.waitForFunction(key=>history.state?.[key]?.index===0,marker)
  }
  return page
}

try {
  for (const [zone,side,amount,payout,profit] of [
    ['Asia/Tehran','up','102.60','181.85','79.25'],
    ['Europe/Amsterdam','down','77.60','134.35','56.75']
  ]){
    const feed={active:true}
    const page=await arena(zone,feed)
    await page.locator('button.'+side).click()
    await page.locator('#amount').fill(amount)
    await page.keyboard.press('Escape')
    await page.locator('.amount-control[data-open=false]').waitFor()
    assert.deepEqual(await page.locator('.payout-row strong').allTextContents(),[payout+' USDT','+'+profit+' USDT'])
    await page.locator('.predict').click()
    await page.locator('button[data-a=practiceStart]:visible').click()
    await page.locator('button[data-a=practiceConfirm]:visible').waitFor()
    assert.ok((await page.locator('dialog[open]:visible').textContent()).includes('Payout if you win'+payout+' USDT'))
    const localStart=zone==='Asia/Tehran'?'15:15–15:30':'12:45–13:00'
    assert.ok((await page.locator('dialog[open]:visible').textContent()).includes(localStart+' Local'))
    // Step backward without confirming. The review must still be actionable.
    await page.locator('button[data-a=practiceWallet]').click()
    await page.locator('button[data-a=practiceExamples]').click()
    await page.locator('button[data-a=practiceFailure]').waitFor()
    await page.goBack()
    await page.locator('button[data-a=practiceSubmit]').waitFor()
    await page.goBack()
    await page.locator('button[data-a=practiceConfirm]').waitFor()
    if(side==='up'){
      // A silent socket is different from a browser offline event.
      feed.active=false
      const retry=page.locator('button[data-a=practiceRetry]')
      await retry.waitFor({timeout:9500})
      assert.equal(await page.locator('button[data-a=practiceConfirm]').count(),0)
      assert.equal(await page.evaluate(k=>JSON.parse(sessionStorage.getItem(k)).picks.length,practiceKey),0)
      feed.active=true
      await page.locator('.feed[data-live=true]').waitFor()
      await retry.click()
      await page.locator('button[data-a=practiceConfirm]').waitFor()
    }
    // Saving a pick refreshes the open sheet before it closes. Verify the
    // entire path, including a second activation as soon as the first click returns.
    const confirm=page.locator('button[data-a=practiceConfirm]')
    await confirm.click()
    assert.equal(await confirm.evaluate(button=>{
      button.click()
      return button.disabled && button.textContent==='Entry confirmed'
    }),true)
    await page.locator('dialog[open]').waitFor({state:'hidden'})
    const picks=await page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)).picks,practiceKey)
    assert.equal(picks.length,1)
    assert.equal(picks[0].entry,Math.round(Number(amount)*100))
    assert.equal(picks[0].side.toLowerCase(),side)
    assert.equal(await page.locator('.toast:visible').textContent(),'Practice entry confirmed · #'+picks[0].id)
    await page.locator('.predict[data-entry="'+picks[0].id+'"]').waitFor()
    assert.equal(await page.locator('#amount').isDisabled(),true)
    // Test the same fixture in the account. A custom day must include
    // the final local slot, even when it belongs to a different UTC date.
    await page.goto(url+'?preview=1')
    const button=key=>page.locator('button[data-a="'+key+'"]:visible').first()
    await button('myRounds').waitFor()
    {
      await page.waitForFunction(()=>document.querySelector('.plot canvas')?.dataset.inView==='false')
      assert.equal(await page.locator('.plot canvas').first().getAttribute('data-render-fps'),'0')
    }
    await button('wallet').click()
    await button('connect').click()
    await page.locator('dialog.wa[open]').waitFor()
    await page.waitForFunction(key=>history.state?.[key]?.base===1,marker)
    await page.goBack()
    await page.locator('dialog.wa[open]').waitFor({state:'hidden'})
    assert.equal(await button('myRounds').isVisible(),true)
    await button('alerts').click()
    await button('prefs').click()
    await button('donePrefs').waitFor()
    await page.goBack()
    await button('prefs').waitFor()
    await page.goBack()
    await page.waitForFunction(key=>history.state?.[key]?.index===1,marker)
    await button('rounds').click()
    await page.locator('.live-time:visible').first().waitFor()
    const active=zone==='Asia/Tehran'?'15:00–15:15':'12:30–12:45'
    assert.ok((await page.locator('.live-time:visible').first().innerText()).includes(active+' Local'))
    {
      const rows=page.locator('#results .history-row[data-a]')
      const before=await rows.count()
      const first=await rows.first().elementHandle()
      await button('more').click()
      await rows.nth(before).waitFor()
      assert.equal(await first.evaluate(el=>el.isConnected),true)
    }
    await button('pick:period').click()
    await button('set:period:4').click()
    for(const id of ['start','end']) await page.locator('#'+id).fill('2026-12-24')
    await button('range').click()
    await page.locator('dialog[open]:visible').waitFor({state:'hidden'})
    const first=page.locator('button[data-a^="inspect:"]:visible').first()
    await first.filter({hasText:'23:45–00:00'}).waitFor()
    assert.ok((await first.innerText()).includes('23:45–00:00'))
    await first.click()
    await page.locator('.inspection .primary').click()
    await button('binance').click()
    const sheet=page.locator('dialog[open]:visible')
    await sheet.waitFor()
    const info=await sheet.innerText()
    assert.ok(info.includes('2026-12-24 · 23:45–00:00'))
    const utc=zone==='Asia/Tehran'?'20:15':'22:45'
    assert.ok(info.includes('2026-12-24 · '+utc))
    const candle=new URL(await sheet.locator('a[href*="klines"]').getAttribute('href'))
    assert.equal(Number(candle.searchParams.get('startTime')),Date.parse('2026-12-24T'+utc+'Z'))
    await button('close').click()
    await page.waitForFunction(key=>history.state?.[key]?.page==='round'&&history.state[key].base==null,marker)
    await page.reload()
    await button('back').click()
    await first.filter({hasText:'23:45–00:00'}).waitFor()
    assert.ok((await button('pick:period').innerText()).includes('12-24'))
    await button('pick:status').click()
    await button('set:status:1').waitFor()
    await page.reload()
    await button('pick:status').waitFor()
    await page.goBack()
    await page.goBack()
    await button('myRounds').waitFor()
    await page.close()
  }
  assert.deepEqual(errors,[])
  console.log(engine,'passed clock recovery, local axes, six-digit prices, modal focus and both payout cases')
} finally { await browser.close() }
