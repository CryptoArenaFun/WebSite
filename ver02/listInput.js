import {containsRowPoint} from './feedback.js'

// The neighbour is inert during a swipe. Once the gesture commits, a *new*
// press can already land on a visible row before popstate installs the page.
// Keep only a read-only navigation intent, never a DOM click or wallet action.
const rows='button[data-a]'
const readable=/^(?:round:\d+|person:\d+|activity:\d+|feeInfo:\d+|entry|settle|math|log|binance|myRounds|outcome:(?:Won|Lost)|myFees|refs|rounds|ledger|list|xp|available|pending|paid|more|claim|rules|levels|roundGuide)$/

export function listInput(main,activate){
  let press,held,refresh,releaseTimer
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
      if(held?.isConnected && held.hasAttribute('data-pressed'))finish()
      else release()
    },32)
  }
  window.addEventListener('pointerup',finish,true)
  window.addEventListener('pointercancel',release,true)
  window.addEventListener('blur',release)
  function deliver(){
    if(!press?.clicked || !press.arrived)return
    const {key,label,page}=press
    clear()
    const button=[...main.querySelectorAll(rows)].find(b=>
      !b.closest('[inert]') && b.dataset.a===key && b.textContent===label && !b.disabled && b.getClientRects().length)
    if(!button)return
    held=button
    activate(page,key,button)
    finish()
  }
  window.addEventListener('pointerdown',clear,true)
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
    press={id:e.pointerId,x,y,key:hit.dataset.a,label:hit.textContent,page:pane.dataset.page}
    // main survives the page replacement even if the pointer is still down.
    if(e.isTrusted)main.setPointerCapture(e.pointerId)
  })
  const check=e=>{
    if(!press||press.clicked||press.id!==e.pointerId)return
    if(Math.max(Math.abs(e.clientX-press.x),Math.abs(e.clientY-press.y))>=7)clear()
  }
  window.addEventListener('pointermove',check,{capture:true,passive:true})
  window.addEventListener('pointerup',e=>{
    check(e)
    if(press&&press.id===e.pointerId)press.released=true
  },true)
  main.addEventListener('click',e=>{
    if(!press?.released || press.clicked || !e.detail || e.defaultPrevented || e.target.closest('button,input,a,select'))return
    press.clicked=true
    deliver()
  })
  function arrived(page){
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
