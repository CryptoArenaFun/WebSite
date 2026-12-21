import {swipeIntent} from '../ver01/gestures.js'

// Same two light profiles as option 01 in /effects/. The Arena and the
// account shadow root keep their existing button styles and clip radii.
const tabs='.tabs,.tab-button,.account-nav nav,.wa-tabs,[role="tab"],[role="tablist"]'
const rows='.line,button.row.full,label.row,button[data-a^="set:"],.rr-list button:has([data-tone]),.rr-strip button,.wa-row'
const presses=new WeakMap()

// Account tables use bottom borders on mobile and top borders on desktop.
// Measure only touching rules. Never borrow space from a neighbouring tile.
function wash(button,state,rect){
  const light=document.createElement('i')
  state.ink=light
  light.className='list-light'
  light.setAttribute('aria-hidden','true')
  const feed=button.closest('#results')
  const scrolling=feed&&getComputedStyle(feed).overflowY==='auto'
  const box=scrolling?feed.parentElement:button.closest('.card,.rr-list,.sheet-content,.grouped-rows')
  const style=getComputedStyle(button)
  function rule(side,adjacent,other){
    const border=parseFloat(style['border'+side+'Width'])
    if(border||!adjacent)return border
    if(Math.abs(rect[side.toLowerCase()]-adjacent.getBoundingClientRect()[other.toLowerCase()])>.5)return 0
    return parseFloat(getComputedStyle(adjacent)['border'+other+'Width'])
  }
  const above=rule('Top',button.previousElementSibling,'Bottom')
  const below=rule('Bottom',button.nextElementSibling,'Top')
  let left=0,right=0
  if(box&&!button.closest('.rr-strip,.wa-list,.wa-installed')){
    const bounds=box.getBoundingClientRect()
    const start=bounds.left+box.clientLeft
    left=Math.max(0,rect.left-start)
    const end=bounds.right-parseFloat(getComputedStyle(box).borderRightWidth)
    const scrollbar=Math.max(0,Math.round(end-start-box.clientWidth))
    right=Math.max(0,end-scrollbar-rect.right)
    if(scrolling){
      // A desktop scrollport clips both gutters. Paint behind the transparent
      // feed, clipped vertically to visible rows, without moving the scrollbar.
      const viewport=feed.getBoundingClientRect()
      const top=Math.max(viewport.top,rect.top+button.clientTop-above)
      const bottom=Math.min(viewport.bottom,rect.bottom-parseFloat(style.borderBottomWidth)+below)
      Object.assign(light.style,{inset:(top-bounds.top-box.clientTop)+'px 0 auto',height:(bottom-top)+'px'})
      state.controller=new AbortController()
      feed.addEventListener('scroll',()=>light.remove(),{once:true,signal:state.controller.signal})
    }
  }
  for(const [key,value] of Object.entries({above,below,left,right}))
    light.style.setProperty('--'+key,value+'px')
  if(!below)light.classList.add('soft-end')
  const host=scrolling?box:button
  host.append(light)
}

export function paint(button,event,panel){
  if(button.closest(tabs)||document.documentElement.hasAttribute('data-still'))return
  const rect=button.getBoundingClientRect()
  if(!rect.width||!rect.height)return

  const prior=presses.get(button)
  if(prior){
    clearTimeout(prior.release)
    clearTimeout(prior.cleanup)
    prior.controller?.abort()
    prior.ink?.remove()
  }
  const state={}
  presses.set(button,state)
  const row=button.matches(rows)
  if(row)button.setAttribute('data-list-press','')
  button.setAttribute('data-pressed','')
  const quiet=window.matchMedia('(prefers-reduced-motion: reduce)').matches||!button.animate
  state.release=setTimeout(()=>{
    button.removeAttribute('data-pressed')
    if(row){
      state.controller?.abort()
      state.ink?.remove()
      button.removeAttribute('data-list-press')
      presses.delete(button)
    }
  },row&&!quiet?280:140)
  if(quiet)return
  if(row)return wash(button,state,rect)

  // A second tap can land during the scale transition of the previous tap.
  const w=button.clientWidth,h=button.clientHeight
  const x=event.detail||event.pointerType
    ? (event.clientX-rect.left)*button.offsetWidth/rect.width-button.clientLeft : w/2
  const y=event.detail||event.pointerType
    ? (event.clientY-rect.top)*button.offsetHeight/rect.height-button.clientTop : h/2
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

  if(button.closest('dialog,.dialog,.percent-picker')){
    ink.animate([{opacity:.5},{opacity:.46,offset:.4},{opacity:0}],
      {duration:230,fill:'both'})
  }else if(panel){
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
  const controls='button:enabled,a[href],a.wa-row,[role="button"]'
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
