import {swipeIntent} from '../ver01/gestures.js'

// Same two light profiles as option 01 in /effects/. The Arena and the
// account shadow root keep their existing button styles and clip radii.
const tabs='.tabs,.tab-button,.account-nav nav,.wa-tabs,[role="tab"],[role="tablist"]'
const rows='.line,button.row.full,button[data-a^="set:"],.rr-list button:has([data-tone]),.rr-strip button,.wa-row'
const presses=new WeakMap()

// Finish the light within the existing 135 ms navigation delay. Keep the
// actual row, its hit area, text and separator stationary throughout.
function softFinish(button,state,x,y,w,h){
  const light=document.createElement('i')
  state.ink=light
  light.className='list-light'
  light.setAttribute('aria-hidden','true')
  light.style.setProperty('--origin-x',x+'px')
  light.style.setProperty('--origin-y',y+'px')
  light.style.setProperty('--reach',Math.max(w*.6,155)+'px')
  light.style.setProperty('--rise',h*1.1+'px')
  button.append(light)
}

function paint(button,event,panel){
  if(button.closest(tabs)||document.documentElement.hasAttribute('data-still'))return
  const rect=button.getBoundingClientRect()
  if(!rect.width||!rect.height)return

  const prior=presses.get(button)
  if(prior){
    clearTimeout(prior.release)
    clearTimeout(prior.cleanup)
    prior.ink?.remove()
  }
  const state={}
  presses.set(button,state)
  const row=button.matches(rows)
  if(row)button.setAttribute('data-list-press','')
  button.setAttribute('data-pressed','')
  state.release=setTimeout(()=>{
    button.removeAttribute('data-pressed')
    if(row){
      state.ink?.remove()
      button.removeAttribute('data-list-press')
      presses.delete(button)
    }
  },140)
  if(window.matchMedia('(prefers-reduced-motion: reduce)').matches||!button.animate)return

  // A second tap can land during the scale transition of the previous tap.
  const w=button.clientWidth,h=button.clientHeight
  const x=event.detail||event.pointerType
    ? (event.clientX-rect.left)*button.offsetWidth/rect.width-button.clientLeft : w/2
  const y=event.detail||event.pointerType
    ? (event.clientY-rect.top)*button.offsetHeight/rect.height-button.clientTop : h/2
  if(row)return softFinish(button,state,x,y,w,h)
  const radius=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))
  const diameter=2.2*(panel?radius:Math.max(radius,button.offsetWidth,button.offsetHeight))
  const ink=document.createElement('i')
  state.ink=ink
  ink.className=panel?'ink':'wave'
  ink.setAttribute('aria-hidden','true')
  ink.style.setProperty('--diameter',diameter+'px')
  ink.style.setProperty('--left',x-diameter/2+'px')
  ink.style.setProperty('--top',y-diameter/2+'px')
  button.append(ink)

  if(panel){
    ink.animate([{opacity:.44},{opacity:.26,offset:.34},{opacity:0}],
      {duration:380,easing:'ease-out',fill:'both'})
  }else{
    const opacity=button.matches('.pool-heading') ? .06 : .28
    ink.animate([{opacity},{opacity,offset:320/520,easing:'ease-out'},{opacity:0}],
      {duration:520,fill:'both'})
  }
  state.cleanup=setTimeout(()=>{
    ink.remove()
    presses.delete(button)
  },panel?410:550)
}

// Keep cancellation ahead of the action handlers, including on silent tabs.
// No pointer-down animation while the user could still be scrolling or swiping.
export function feedback(root){
  if(!root.host&&root!==document)return
  const panel=root!==document
  const controls='button:enabled,a[href],[role="button"]'
  const selector=panel?controls:controls+',#root .shell button:disabled:not(dialog button,[role="dialog"] button)'
  const control=e=>e.target.closest?.(selector)
  let track,suppress=false
  const cancel=()=>{track=null;suppress=true}
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0){if(track)cancel();return}
    suppress=false
    const button=control(e)
    track=null
    if(!button)return
    const scroll=new Map([[document,[window.scrollX,window.scrollY]]])
    for(let node=button.parentElement;node;node=node.parentElement){
      if(node.matches('.sheet-content,.rr-list,.rr-scroll,.wa-list,.wa-body,.pager>div,#results'))
        scroll.set(node,[node.scrollLeft,node.scrollTop])
    }
    track={id:e.pointerId,x:e.clientX,y:e.clientY,button,scroll}
  },{capture:true,passive:true})
  const check=e=>{
    if(track?.id===e.pointerId&&swipeIntent(e.clientX-track.x,e.clientY-track.y)!=='pending')cancel()
  }
  const scrolled=e=>{
    if(!track||track.released)return
    const origin=track.scroll.get(e.target)
    if(!origin)return
    const x=e.target===document?window.scrollX:e.target.scrollLeft
    const y=e.target===document?window.scrollY:e.target.scrollTop
    if(x!==origin[0]||y!==origin[1])cancel()
  }
  window.addEventListener('scroll',scrolled,true)
  if(panel)root.addEventListener('scroll',scrolled,true)
  window.addEventListener('pointermove',check,{passive:true,capture:true})
  window.addEventListener('pointercancel',e=>{if(track?.id===e.pointerId)cancel()},true)
  window.addEventListener('blur',()=>{if(track)cancel()})
  window.addEventListener('pointerup',e=>{
    check(e)
    if(track?.id!==e.pointerId)return
    track.released=true
    // Preserve the existing visual acknowledgement on disabled Arena controls.
    if(!panel&&track.button.disabled&&control(e)===track.button){
      const button=track.button
      track=null
      if(!e.defaultPrevented&&e.button===0)paint(button,e,false)
    }
  },true)
  root.addEventListener('click',e=>{
    const pointer=e.detail||e.pointerType
    if(!pointer&&!e.isTrusted)return
    const button=control(e)
    if(pointer){
      const blocked=suppress||track&&track.button!==button
      suppress=false
      track=null
      if(button&&blocked){e.preventDefault();e.stopImmediatePropagation();return}
    }
    if(!button||e.defaultPrevented||e.button!==0||button.matches('[role="button"]'))return
    paint(button,e,panel)
  },true)
  return cancel
}
