import {containsRowPoint,gestureIntent} from './feedback.js'

// The neighbour is inert during a swipe. Once the gesture commits, a *new*
// press can already land on a visible row before popstate installs the page.
// Keep only a read-only navigation intent, never a DOM click or wallet action.
const rows='button[data-a]'
const readable=/^(?:round:\d+|person:\d+|activity:\d+|feeInfo:\d+|entry|settle|math|log|binance|myRounds|outcome:(?:Won|Lost)|myFees|refs|rounds|ledger(?::\d+)?|filter:(?:Active|Inactive|Pending)|registration|guide|list|xp|available|pending|paid|more|claim|rules|levels|roundGuide)$/

export function listInput(main,activate){
  let press,held,refresh,releaseTimer,currentPage,recovered
  const clear=()=>{press=undefined}
  // The live feed may replace the whole account tree. Hold only that DOM
  // refresh while a user is pressing a row and its activation ink is playing.
  // Navigation stays immediate, and the market clock continues independently.
  function release(){
    clearTimeout(releaseTimer)
    const update=refresh
    const visible=held?.isConnected
    held=refresh=undefined
    if(visible)update?.()
  }
  function finish(){
    if(!held)return
    clearTimeout(releaseTimer)
    // Use the pressed state itself, so a change to the ripple duration is safe.
    releaseTimer=setTimeout(()=>{
      if(held?.isConnected && (held===press?.button || held.hasAttribute('data-pressed')))finish()
      else release()
    },32)
  }
  window.addEventListener('pointerup',finish,true)
  window.addEventListener('pointercancel',release,true)
  window.addEventListener('blur',release)
  function deliver(){
    if(!press?.clicked || !press.arrived)return
    const tap=press
    const {key,label,page}=tap
    clear()
    const matches=b=>!b.closest('[inert]') && b.dataset.a===key && b.textContent===label && !b.disabled && b.getClientRects().length
    const button=tap.button||[...main.querySelectorAll(rows)].find(matches)
    if(!button||!matches(button))return
    if(tap.fallback)recovered={id:tap.id,x:tap.x,y:tap.y,at:tap.at}
    held=button
    activate(page,key,button)
    finish()
  }
  window.addEventListener('pointerdown',()=>{clear();recovered=undefined},true)
  // Prefer a browser click. A delayed compatibility click must never activate
  // a second control after the fallback has already changed the page.
  window.addEventListener('click',e=>{
    if(!e.isTrusted||!e.detail)return
    if(press?.button)clear()
    if(!recovered||e.timeStamp-recovered.at>900)return
    if(e.pointerId!==recovered.id&&Math.hypot(e.clientX-recovered.x,e.clientY-recovered.y)>12)return
    recovered=undefined
    e.preventDefault()
    e.stopImmediatePropagation()
  },true)
  window.addEventListener('contextmenu',clear,true)
  window.addEventListener('scroll',()=>{
    if(press?.button && (window.scrollY!==press.scrollY||window.scrollX!==press.scrollX))clear()
  },true)
  main.addEventListener('scroll',()=>{if(press?.button)clear()},true)
  window.addEventListener('wheel',clear,{capture:true,passive:true})
  window.addEventListener('blur',clear)
  window.addEventListener('pointercancel',clear,true)
  main.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return
    const button=e.target.closest('button[data-a]')
    if(button){
      // Freeze feed re-renders during any button press. Replay across
      // pane transitions remains restricted to read-only navigation.
      if(!button.closest('.tabs,.account-nav nav')){
        clearTimeout(releaseTimer)
        held=button
        if(e.isTrusted&&e.pointerType==='touch'&&!button.disabled&&readable.test(button.dataset.a)){
          press={button,id:e.pointerId,x:e.clientX,y:e.clientY,at:e.timeStamp,
            scrollX:window.scrollX,scrollY:window.scrollY,key:button.dataset.a,
            label:button.textContent,page:currentPage,arrived:true}
        }
      }
      return
    }
    if(e.target.closest('input,a,select'))return
    const pane=main.querySelector('.neighbour[data-arriving]')
    if(!pane)return
    const {clientX:x,clientY:y}=e
    const hit=[...pane.querySelectorAll(rows)].find(b=>{
      if(b.disabled || !readable.test(b.dataset.a))return false
      return containsRowPoint(b,x,y)
    })
    if(!hit)return
    press={id:e.pointerId,x,y,at:e.timeStamp,key:hit.dataset.a,label:hit.textContent,page:pane.dataset.page}
    // main survives the page replacement even if the pointer is still down.
    if(e.isTrusted)main.setPointerCapture(e.pointerId)
  })
  const check=e=>{
    if(!press||press.clicked||press.id!==e.pointerId)return
    if(gestureIntent(e,press)!=='pending')clear()
  }
  window.addEventListener('pointermove',check,{capture:true,passive:true})
  window.addEventListener('pointerup',e=>{
    check(e)
    if(!press||press.id!==e.pointerId)return
    const tap=press
    tap.released=true
    // Chrome can omit click on the first independent touch after a back
    // swipe, even when both pointer events reached the same visible row.
    // Only recover short, trusted touches on read-only destinations.
    if(!e.isTrusted||e.pointerType!=='touch')return
    if(e.timeStamp-tap.at>500||e.defaultPrevented)return clear()
    if(tap.button&&!containsRowPoint(tap.button,e.clientX,e.clientY))return clear()
    setTimeout(()=>{
      if(press!==tap||tap.clicked)return
      tap.clicked=tap.fallback=true
      deliver()
    },32)
  },true)
  main.addEventListener('click',e=>{
    if(!press?.released || press.clicked || !e.detail || e.defaultPrevented || e.target.closest('button,input,a,select'))return
    press.clicked=true
    deliver()
  })
  function arrived(page){
    currentPage=page
    release()
    if(!press)return
    if(page!==press.page||press.arrived)return clear()
    press.arrived=true
    deliver()
  }
  return {
    arrived,
    defer(update){
      if(!held?.isConnected)return false
      refresh=update
      return true
    }
  }
}
