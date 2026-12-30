import {swipeIntent} from '../ver01/gestures.js'

// Touch jitter of 12–14 CSS pixels can still yield a tap. Use the same threshold
// for row activation, press feedback and pager direction lock. Actual scrolling
// and pointer cancellation always take precedence.
export function gestureIntent(e,start){
  const x=e.clientX-start.x,y=e.clientY-start.y
  if(e.pointerType==='touch'&&Math.hypot(x,y)<16)return 'pending'
  return swipeIntent(x,y)
}

// Same two light profiles as option 01 in /effects/. The Arena and the
// account shadow root keep their existing button styles and clip radii.
const tabs='.tabs,.tab-button,.account-nav nav,.wa-tabs,[role="tab"],[role="tablist"]'
const accountRows='button.line,button.row.full,label.row,button[data-a^="set:"]'
const rows=accountRows+',.rr-list button:has([data-tone]),.rr-strip button,.wa-row'
const closeLabels='dialog>.heading>[data-a="close"],.rr-sheet header button[aria-label="Close"],.wa-close,.dialog .close,.amount-close'
const presses=new WeakMap()

// A row can end at its own border, a separate rule, the midpoint of a
// gap, or the inside edge of its list. Measure the rendered layout so grid
// gaps, collapsed margins and desktop-only separators follow the same rule.
function washEdge(button,rect,frame,top){
  // The three recent-round tiles are side by side, not vertical neighbours.
  if(frame?.matches('.rr-strip'))return {extent:0,stroke:0}
  const side=top?'top':'bottom', opposite=top?'bottom':'top'
  const own=top?'borderTopWidth':'borderBottomWidth'
  const facing=top?'borderBottomWidth':'borderTopWidth'
  const step=top?'previousElementSibling':'nextElementSibling'
  const distance=y=>Math.max(0,top?rect.top-y:y-rect.bottom)
  const border=parseFloat(getComputedStyle(button)[own])
  if(border)return {extent:border,stroke:border}
  for(let node=button;node&&node!==frame;node=node.parentElement){
    for(let peer=node[step];peer;peer=peer[step]){
      const style=getComputedStyle(peer)
      const bounds=peer.getBoundingClientRect()
      if(!bounds.height||style.visibility!=='visible'||peer.matches('.list-light'))continue
      if(peer.matches('hr'))return {extent:distance(bounds[side]),stroke:bounds.height}
      const gap=distance(bounds[opposite])
      // A neighbouring row or date header can own the shared separator.
      // A normal button's outline is not a list separator.
      const stroke=peer.matches('.line,.row.full,.mini,.show-more,.rr-list button,.wa-more')
        ?parseFloat(style[facing]):0
      return {extent:stroke?gap+stroke:gap/2,stroke}
    }
    const parent=node.parentElement
    if(!parent||!frame)break
    const style=getComputedStyle(parent)
    const rule=parseFloat(style[own])
    // Scroll position and unused viewport space never belong to a row.
    if(style.overflowY==='auto')return {extent:parseFloat(top?style.paddingTop:style.paddingBottom),stroke:0}
    if(parent===frame||rule){
      const gap=distance(parent.getBoundingClientRect()[side])
      // A group header may have its own rule inside the card. The outer
      // border itself always stays clear, including the rounded corners.
      if(rule&&parent!==frame)return {extent:gap,stroke:rule}
      const radius=parseFloat(top?style.borderTopLeftRadius:style.borderBottomLeftRadius)
      return {extent:Math.max(0,gap-rule),stroke:0,radius:Math.max(0,radius-rule)}
    }
  }
  return {extent:0,stroke:0}
}

// Keep the divider and the original row box stationary. The native hit
// target and the label share the same inner bounds as the light.
function rowBounds(button,rect){
  const frame=button.closest('.card,.rr-list,.sheet-content,.grouped-rows,.wa-list,.wa-installed,.rr-strip')
  const upper=washEdge(button,rect,frame,true)
  const lower=washEdge(button,rect,frame,false)
  return {frame,upper,lower}
}

function rowLayout(button,rect){
  const {frame,upper,lower}=rowBounds(button,rect)
  const feed=button.closest('#results')
  const scrolling=feed&&getComputedStyle(feed).overflowY==='auto'
  const box=scrolling?feed.parentElement:frame
  // The desktop list has a borderless inner card. Its first separator
  // belongs to the scrollport, not to the row or that inner card.
  if(scrolling&&!upper.stroke&&frame?.parentElement===feed&&frame===feed.firstElementChild&&
     button===frame.firstElementChild){
    const stroke=parseFloat(getComputedStyle(feed).borderTopWidth)
    upper.extent+=stroke
    upper.stroke=stroke
  }
  const above=upper.extent,below=lower.extent
  let left=0,right=0
  if(box&&!button.closest('.rr-strip,.wa-list,.wa-installed')){
    const bounds=box.getBoundingClientRect()
    const start=bounds.left+box.clientLeft
    left=Math.max(0,rect.left-start)
    const end=bounds.right-parseFloat(getComputedStyle(box).borderRightWidth)
    const scrollbar=Math.max(0,Math.round(end-start-box.clientWidth))
    right=Math.max(0,end-scrollbar-rect.right)
  }
  return {feed,scrolling,box,upper,lower,above,below,left,right}
}

// The preview pane is inert until navigation commits. Resolve a fresh tap
// in the padding with the same bounds as the destination's native button.
export function containsRowPoint(button,x,y){
  const rect=button.getBoundingClientRect()
  if(x>=rect.left&&x<rect.right&&y>=rect.top&&y<rect.bottom)return true
  if(!rect.height||!button.matches?.(accountRows))return false
  const {upper,lower,left,right,scrolling}=rowLayout(button,rect)
  return x>=rect.left-(scrolling?0:left)&&x<rect.right+(scrolling?0:right)&&
    y>=rect.top-upper.extent+upper.stroke&&y<rect.bottom+lower.extent-lower.stroke
}

function observeRows(root){
  const measured=accountRows+',.card[data-live]'
  // Read before writing. Neither the absolute hit area nor the relative
  // content offset changes the dimensions being observed.
  const resize=new ResizeObserver(entries=>{
    const changes=[]
    const footers=[]
    for(const {target:button} of entries){
      if(!button.isConnected||button.closest('.neighbour,[data-prepared]'))continue
      const rect=button.getBoundingClientRect()
      if(!rect.height)continue
      if(button.hasAttribute('data-live')){
        // The inline button's baseline leaves a browser-dependent gap below it.
        // Balance the real gaps around the time, including the card padding.
        const time=button.querySelector('.live-time')
        if(time&&!button.closest('.current-strip')){
          const style=getComputedStyle(button)
          const below=rect.bottom-parseFloat(style.borderBottomWidth)-time.getBoundingClientRect().bottom
          // Extend the native hit target through the padding and inline baseline gap.
          const inset=[parseFloat(style.paddingTop),parseFloat(style.paddingRight),below,parseFloat(style.paddingLeft)]
            .map(n=>-n+'px').join(' ')
          const above=parseFloat(getComputedStyle(time).paddingTop)
          footers.push({time,inset,shift:(below-above)/2})
        }
        continue
      }
      const {upper,lower,left,right,scrolling}=rowLayout(button,rect)
      const style=getComputedStyle(button)
      const top=upper.extent-upper.stroke,bottom=lower.extent-lower.stroke
      const shift=(bottom-top+parseFloat(style.paddingBottom)-parseFloat(style.paddingTop))/2
      // The desktop scrollport owns its gutters and scrollbar.
      const inset=[top,scrolling?0:right,bottom,scrolling?0:left].map(n=>-n+'px').join(' ')
      changes.push({button,inset,shift})
    }
    for(const {time,inset,shift} of footers){
      time.style.setProperty('--time-shift',shift+'px')
      time.closest('button')?.style.setProperty('--live-hit',inset)
    }
    for(const {button,inset,shift} of changes){
      button.style.setProperty('--row-hit',inset)
      button.style.setProperty('--row-shift',shift+'px')
    }
  })
  // A taller desktop layout can change a flex gap without resizing a row.
  // Mobile browser chrome changes height during scroll. Actual row size
  // changes still reach ResizeObserver without re-enrolling the entire list.
  let measuredWidth=window.innerWidth
  window.addEventListener('resize',()=>{
    const width=window.innerWidth
    if(width<960&&width===measuredWidth)return
    measuredWidth=width
    for(const row of root.querySelectorAll(accountRows)){
      resize.unobserve(row)
      if(!row.closest('.neighbour,[data-prepared]'))resize.observe(row)
    }
  })
  const visit=(nodes,add)=>{
    for(const node of nodes){
      if(node.nodeType!==1||node.matches('.ink,.list-light'))continue
      if(node.matches(measured))add(node)
      for(const row of node.querySelectorAll(measured))add(row)
    }
  }
  new MutationObserver(records=>{
    for(const record of records){
      visit(record.removedNodes,row=>resize.unobserve(row))
      // The outgoing swipe layer is inert and discarded at animation end.
      // Measuring its rows would repeat the incoming panel's layout work.
      visit(record.addedNodes,row=>{if(!row.closest('.neighbour,[data-prepared]'))resize.observe(row)})
    }
  }).observe(root,{childList:true,subtree:true})
}

// These actions stand alone between static details, even inside a sheet.
const standaloneRows=[
  '.card > button.row.full:is([data-a="registration"],[data-a="levels"],[data-a="roundGuide"],[data-a="guide"],[data-a="rules"])',
  '.sheet-content button.row.full[data-a^="person:"]'
].join(',')

function wash(button,state,rect){
  const light=document.createElement('i')
  state.ink=light
  light.className='list-light'
  light.setAttribute('aria-hidden','true')
  const {feed,scrolling,box,upper,lower,above,below,left,right}=rowLayout(button,rect)
  const standalone=button.matches(standaloneRows)
  if(standalone)light.classList.add('standalone')
  const fallback=standalone?(upper.radius||lower.radius||10):0
  const startRadius=(upper.radius||fallback)+'px',endRadius=(lower.radius||fallback)+'px'
  light.style.borderRadius=[startRadius,startRadius,endRadius,endRadius].join(' ')
  if(scrolling){
    const bounds=box.getBoundingClientRect()
    const style=getComputedStyle(button)
    // Include both gutters and the separator, clipped to the scrollport.
    const viewport=feed.getBoundingClientRect()
    const top=Math.max(viewport.top,rect.top+parseFloat(style.borderTopWidth)-above)
    const bottom=Math.min(viewport.bottom,rect.bottom-parseFloat(style.borderBottomWidth)+below)
    Object.assign(light.style,{inset:(top-bounds.top-box.clientTop)+'px 0 auto',height:(bottom-top)+'px'})
    state.controller=new AbortController()
    feed.addEventListener('scroll',()=>light.remove(),{once:true,signal:state.controller.signal})
  }
  for(const [key,value] of Object.entries({above,below,left,right,upper:upper.stroke,lower:lower.stroke}))
    light.style.setProperty('--'+key,value+'px')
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
  if(row)return wash(button,state,rect)
  // Keep the existing dismissal timing, including immediate cancellation.
  if(quiet||button.matches(closeLabels))return

  // The standalone live card stays fixed while its content scales on press.
  // Leave the desktop strip and other controls on their own button surface.
  const card=panel&&button.matches('[data-live] > button')&&!button.closest('.current-strip')
  const surface=card?button.parentElement:button
  const bounds=card?surface.getBoundingClientRect():rect
  const w=surface.clientWidth,h=surface.clientHeight
  const x=event.detail||event.pointerType
    ? (event.clientX-bounds.left)*surface.offsetWidth/bounds.width-surface.clientLeft : w/2
  const y=event.detail||event.pointerType
    ? (event.clientY-bounds.top)*surface.offsetHeight/bounds.height-surface.clientTop : h/2
  const radius=Math.hypot(Math.max(x,w-x),Math.max(y,h-y))
  const diameter=card?2.5*radius:2.2*(panel?radius:Math.max(radius,button.offsetWidth,button.offsetHeight))
  const ink=document.createElement('i')
  state.ink=ink
  ink.className=panel?'ink':'wave'
  ink.setAttribute('aria-hidden','true')
  // Match the rounded corners of the painted area, including pill buttons.
  const radiusStyle=getComputedStyle(surface).borderTopLeftRadius
  const half=Math.min(w,h)/2
  const corner=radiusStyle.endsWith('%')?half*parseFloat(radiusStyle)/50:parseFloat(radiusStyle)
  // For framed controls the transparent end of the fade belongs on the
  // outside contour. Keep the wave origin fixed as the layer grows.
  const edge=surface.matches('.btn,.select,.chip,.return-link,.card[data-live]')?surface.clientLeft:0
  const arc=Math.min(half+edge,Math.max(0,(corner||0)-surface.clientLeft+edge))
  ink.style.setProperty('--press-radius',arc+'px')
  ink.style.setProperty('--press-rim',Math.min(half/2,arc||5,5)+'px')
  if(edge)ink.style.inset=-edge+'px'
  // Extend only the faint tail. The half-alpha stop in list-feedback.css
  // stays at the same physical distance from the tap throughout expansion.
  const spread=diameter*1.5
  ink.style.setProperty('--diameter',spread+'px')
  ink.style.setProperty('--left',x+edge-spread/2+'px')
  ink.style.setProperty('--top',y+edge-spread/2+'px')
  surface.append(ink)

  if(button.closest('dialog,.dialog,.percent-picker')||button.matches('[data-a^="copy:"],.rr>small button')){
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
  if(panel)observeRows(root)
  const controls='button:enabled,a[href],a.wa-row,[role="button"]'
  const selector=panel?controls:controls+',#root .shell button:disabled:not(dialog button,[role="dialog"] button)'
  const control=e=>e.target.closest?.(selector)
  let track,suppress=false
  // The provider, browser or OS can replace these controls synchronously
  // on click. Give them a static contact state without delaying activation.
  const releaseContact=()=>track?.contact?.removeAttribute('data-contact')
  const cancel=()=>{releaseContact();track=null;suppress=true}
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0){if(track)cancel();return}
    suppress=false
    const button=control(e)
    releaseContact()
    track=null
    if(!button)return
    const scroll=new Map([[document,[window.scrollX,window.scrollY]]])
    for(let node=button.parentElement;node;node=node.parentElement){
      if(node.matches('.sheet-content,.rr-list,.rr-scroll,.wa-list,.wa-body,.pager>div,#results'))
        scroll.set(node,[node.scrollLeft,node.scrollTop])
    }
    track={id:e.pointerId,x:e.clientX,y:e.clientY,button,scroll}
    if(button.matches('button.wa-row,a.wa-row[href],.wa-disconnect,a.btn[target="_blank"],[data-a="device"]')&&
       !document.documentElement.hasAttribute('data-still')){
      track.contact=button
      button.setAttribute('data-contact','')
    }
  },{capture:true,passive:true})
  const check=e=>{
    if(track?.id===e.pointerId&&gestureIntent(e,track)!=='pending')cancel()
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
    releaseContact()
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
      releaseContact()
      track=null
      if(button&&blocked){e.preventDefault();e.stopImmediatePropagation();return}
    }
    if(!button||e.defaultPrevented||e.button!==0||button.matches('[role="button"],.chart-action'))return
    paint(button,e,panel)
  },true)
  return cancel
}
