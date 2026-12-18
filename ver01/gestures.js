const stableTaps=import.meta.env?.MODE==='ver02'
const quiet=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.hasAttribute?.('data-still')
const ease='cubic-bezier(.2,.8,.25,1)'
const slide=y=>'translate3d(0,'+y+'px,0)'
// Both panes travel one width plus the gutter. Keep gesture thresholds in viewport units.
const swipeGap=12
const pan=(x,paired=true)=>{
  const distance=paired&&x?'calc('+x+'% '+(x<0?'-':'+')+' '+(Math.abs(x)*swipeGap/100)+'px)':x+'%'
  return 'translate3d('+distance+',0,0)'
}
const ignored='input,textarea,select,a,[contenteditable],.address'

export function swipeIntent(x,y){
  if(Math.max(Math.abs(x),Math.abs(y))<7)return 'pending'
  return Math.abs(x)>1.25*Math.abs(y)?'swipe':'scroll'
}
export function swipeCommit(delta,width,velocity,age,cancelled){
  const speed=age<100?velocity*Math.sign(delta):0
  return !cancelled && speed>-.45 && (Math.abs(delta)>width*.27 || (Math.abs(delta)>24 && speed>.5))
}

// A pointer-down can still become a scroll, a sheet drag or a swipe.
// Wait for a completed tap before painting feedback.
export function feedback(root){
  if(!root.host&&root!==document)return
  let suppress=false,track
  const presses=new WeakMap()
  const controls='button:enabled,a[href],[role="button"]'
  const selector=root===document?controls+',#root .shell button:disabled:not(dialog button,[role="dialog"] button)':controls
  const control=e=>e.target.closest?.(selector)
  const cancel=()=>{track=null;suppress=true}
  root.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0){if(track)cancel();return}
    suppress=false
    const button=control(e)
    track=button?{id:e.pointerId,x:e.clientX,y:e.clientY,button}:null
    if(stableTaps&&track){
      // A queued scroll notification may describe restoration before this
      // press. Only movement of this button's ancestors can cancel it.
      track.scroll=new Map()
      for(let node=button.parentElement;node;node=node.parentElement){
        if(node.matches('.sheet-content,.rr-list,.rr-scroll,.wa-list'))
          track.scroll.set(node,[node.scrollLeft,node.scrollTop])
      }
      track.scroll.set(document,[window.scrollX,window.scrollY])
    }
  },{capture:true,passive:true})
  function check(e){
    if(track?.id===e.pointerId&&swipeIntent(e.clientX-track.x,e.clientY-track.y)!=='pending')cancel()
  }
  window.addEventListener('pointermove',check,{passive:true,capture:true})
  window.addEventListener('pointerup',e=>{
    check(e)
    if(!track||track.id!==e.pointerId)return
    track.released=true
    // Native disabled controls never click. A completed tap can paint without
    // dispatching an action or changing the control's disabled state.
    if(root===document&&track.button.disabled&&control(e)===track.button){
      const button=track.button
      track=null
      if(!e.defaultPrevented&&e.button===0)paint(button,e,true)
    }
  },true)
  window.addEventListener('pointercancel',e=>{if(track?.id===e.pointerId)cancel()},true)
  window.addEventListener('blur',()=>{if(track)cancel()})
  if(stableTaps){
    const scrolled=e=>{
      if(!track||track.released)return
      const origin=track.scroll.get(e.target)
      if(!origin)return
      const x=e.target===document?window.scrollX:e.target.scrollLeft
      const y=e.target===document?window.scrollY:e.target.scrollTop
      if(x!==origin[0]||y!==origin[1])cancel()
    }
    window.addEventListener('scroll',scrolled,true)
    if(root.host)root.addEventListener('scroll',scrolled,true)
  }else{
    window.addEventListener('scroll',()=>{if(track&&!track.released)cancel()},true)
    if(root.host)root.addEventListener('scroll',()=>{if(track&&!track.released)cancel()},true)
  }
  root.addEventListener('click',e=>{
    if(!e.detail&&!e.pointerType)return
    const button=control(e)
    const blocked=suppress||track&&track.button!==button
    suppress=false;track=null
    if(!button)return
    if(blocked){e.preventDefault();e.stopImmediatePropagation();return}
    // The game uses its original CSS wave. Shadow controls have their own ink.
    if(root===document&&button.matches('button'))return
    if(e.defaultPrevented||button.matches('[aria-current="page"],[aria-pressed="true"],aside .on,[role="button"]'))return
    paint(button,e)
  },true)
  function paint(button,e,game=false){
    if(quiet()||!button.animate){
      if(document.documentElement.hasAttribute?.('data-still'))return
      button.setAttribute('data-pressed','')
      window.setTimeout(()=>button.removeAttribute('data-pressed'),140)
      return
    }
    const b=button.getBoundingClientRect()
    if(!b.width||!b.height)return
    const x=e.clientX-b.left,y=e.clientY-b.top
    const radius=Math.hypot(Math.max(x,b.width-x),Math.max(y,b.height-y))
    const ink=document.createElement('i')
    ink.className=game?'wave':'ink'
    ink.setAttribute('aria-hidden','true')
    presses.set(button,ink)
    button.setAttribute('data-pressed','')
    button.append(ink)
    const diameter=radius*2.2
    ink.setAttribute('style','--diameter:'+diameter+'px;--left:'+(x-diameter/2)+'px;--top:'+(y-diameter/2)+'px')
    ink.animate([{opacity:.44},{opacity:.26,offset:.34},{opacity:0}],
      {duration:380,easing:'ease-out',fill:'forwards'})
    window.setTimeout(()=>{if(presses.get(button)===ink)button.removeAttribute('data-pressed')},140)
    window.setTimeout(()=>ink.remove(),410)
  }
  return cancel
}

// One native dialog for all account sheets. Keep the header outside the scroller.
export function sheetMotion(el,shouldDismiss,suppress,onDismiss,finish){
  let pull,animation,closing=false
  function reset(){
    animation?.cancel()
    animation=pull=null
    closing=false
    el.style.transform=''
    el.removeAttribute('data-dim')
  }
  function moveTo(from,to,ms){
    animation?.cancel()
    el.style.transform=slide(to)
    el.toggleAttribute('data-dim',!to)
    if(quiet()||from===to||!el.animate){if(closing)finish();return}
    const fx=animation=el.animate({transform:[slide(from),slide(to)]},{
      duration:ms,easing:closing?'cubic-bezier(.36,0,.7,.4)':ease
    })
    fx.onfinish=()=>{
      if(animation!==fx)return
      animation=null
      if(closing)finish()
    }
  }
  const position=()=>Math.max(0,new DOMMatrixReadOnly(getComputedStyle(el).transform).m42)
  function dismiss(){
    if(!el.open||closing)return
    closing=true;pull=null
    onDismiss()
    const y=position()
    moveTo(y,Math.max(y,window.innerHeight-el.getBoundingClientRect().top+y),170)
  }
  function begin(e,p,id){
    if(closing||e.target===el||e.target.closest(ignored))return
    if(e.target.closest('.sheet-content')?.scrollTop>1)return
    pull={id,x:p.clientX,y:p.clientY,last:p.clientY,at:e.timeStamp,speed:0,active:false}
  }
  function move(e,p){
    const d=pull,dy=p.clientY-d.y
    if(!d.active){
      const dx=Math.abs(p.clientX-d.x)
      if(Math.max(Math.abs(dy),dx)<5)return
      if(dy<=dx||!e.cancelable){pull=null;return}
      d.active=true;d.base=position()
      animation?.cancel();animation=null
      if(d.id>=0&&e.isTrusted)el.setPointerCapture(d.id)
      suppress()
    }
    if(e.cancelable)e.preventDefault()
    if(e.timeStamp>d.at)d.speed=(p.clientY-d.last)/(e.timeStamp-d.at)
    d.last=p.clientY;d.at=e.timeStamp
    d.dy=Math.max(0,d.base+dy)
    el.style.transform=slide(d.dy)
  }
  function end(e,cancelled){
    const d=pull;pull=null
    if(!d?.active)return
    if(shouldDismiss(d.dy,d.speed,e.timeStamp-d.at,cancelled))dismiss()
    else moveTo(d.dy,0,205)
  }
  el.addEventListener('touchstart',e=>{
    if(e.touches.length===1)begin(e,e.touches[0],-1)
    else end(e,true)
  },{passive:true})
  el.addEventListener('touchmove',e=>{
    if(pull?.id===-1&&e.touches.length===1)move(e,e.touches[0])
  },{passive:false})
  for(const name of ['touchend','touchcancel'])el.addEventListener(name,e=>end(e,name==='touchcancel'))
  el.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'&&e.isPrimary&&e.button===0)begin(e,e,e.pointerId)
  })
  window.addEventListener('pointermove',e=>{if(pull?.id===e.pointerId)move(e,e)})
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,e=>{
    if(pull?.id===e.pointerId)end(e,name==='pointercancel')
  })
  el.addEventListener('click',e=>{
    if(closing){e.preventDefault();e.stopImmediatePropagation();return}
    if(e.target!==el)return
    const b=el.getBoundingClientRect()
    if(e.clientY<b.top||e.clientY>b.bottom||e.clientX<b.left||e.clientX>b.right)dismiss()
  },true)
  return {reset,dismiss,show(nested){reset();moveTo(nested?14:el.offsetHeight,0,220)}}
}

// Render one inert neighbour on direction lock. Pointer moves only translate layers.
export function pager(main,dialog,keys,preview,commit,suppress,back,previous){
  let drag,run
  function reset(){
    drag=null
    if(!run)return
    const {view,current,other,bar,animations,game,refresh}=run
    run=null
    for(const a of animations)a.cancel()
    if(game){
      delete document.body.dataset.peek
      game.style.transform=''
      game.style.removeProperty('--peek-bottom')
      game.scrollTop=0
    }
    other?.remove()
    view.classList.remove('moving')
    current.style.transform=''
    if(bar)bar.style.transform=''
    if(refresh)queueMicrotask(()=>{if(current.isConnected)refresh()})
  }
  function start(detail=false){
    const local=main.querySelector(detail?'.detail-view':'.pager')
    if(!local||dialog.open||!local.offsetWidth)return false
    if(detail?window.innerWidth>=960:!main.querySelector('.tabs').offsetWidth)return false
    // A clipped card strip cannot represent a different header/scroll position.
    const prior=detail?previous():null
    const game=prior?.mode==='arena'?document.getElementById('root'):null
    const whole=!!(game||window.scrollY||prior?.y)
    const view=whole?main:local
    const index=detail?0:Number(local.dataset.index)
    const bar=detail||whole?null:main.querySelector('.tab-line')
    // Cache intrinsic tab widths once per gesture, outside pointermove rendering.
    const sizes=bar?Array.from(bar.closest('.tabs').querySelectorAll('button'),b=>[b.offsetLeft,b.offsetWidth]):null
    run={view,current:view.firstElementChild,whole,game,y:prior?.y||0,detail,bar,sizes,index,width:view.offsetWidth,animations:[]}
    view.classList.add('moving')
    return true
  }
  function underline(r,progress){
    const [left,width]=r.sizes[r.index]
    const [end,size]=r.sizes[r.target]||r.sizes[r.index]
    return `translateX(${(end-left)*progress}px) scaleX(${1+(size/width-1)*progress})`
  }
  function draw(delta,target){
    const r=run,dir=Math.sign(target-r.index)
    if(target!==r.target){
      r.other?.remove()
      r.target=target;r.dir=dir;r.other=null
      if(r.detail||keys[target]){
        r.other=preview(r.detail?null:keys[target],r.whole)
        r.view.append(r.other)
        if(r.game){
          // Reuse the mounted chart rather than previewing an unrelated account tab.
          document.body.dataset.peek=''
          r.game.style.transform=pan(-100)
          r.game.scrollTop=r.y
          // The translated root becomes the containing block for its fixed footer.
          r.game.style.setProperty('--peek-bottom',-r.game.scrollTop+'px')
        }
        if(r.whole){
          const y=r.game?r.game.scrollTop:Math.min(r.y,Math.max(0,r.other.offsetHeight-window.innerHeight))
          r.other.style.top=(window.scrollY-y)+'px'
        }
      }
    }
    const progress=Math.min(1,Math.abs(delta)/r.width)
    r.offset=-dir*(r.other?progress:progress*.13)*100
    r.current.style.transform=pan(r.offset,!!r.other)
    if(r.other)r.other.style.transform=pan(r.offset+dir*100)
    if(r.game)r.game.style.transform=r.other.style.transform
    if(r.bar)r.bar.style.transform=underline(r,progress)
  }
  function settle(change,after){
    const r=run
    if(stableTaps && change && r.other)r.other.dataset.arriving=''
    const done=()=>{
      if(run!==r)return
      if(change&&r.detail){
        // history.go is asynchronous. Keep the destination painted until display()
        // replaces both layers in one render, including on slow webviews.
        r.waiting=true
        if(back()===false)reset()
        return
      }
      reset()
      if(change){commit(keys[r.target]);after?.()}
    }
    if(quiet()||!r.current.animate){
      if(change)draw(-r.dir*r.width,r.target)
      return done()
    }
    const offset=change?-r.dir*100:0
    const duration=Math.round(145+Math.abs(offset-r.offset)*1.25)
    function play(node,to){
      const from=node.style.transform
      node.style.transform=node===r.bar?underline(r,to):pan(to,!!r.other)
      const fx=node.animate({transform:[from,node.style.transform]},{duration,easing:ease})
      r.animations.push(fx)
      return fx
    }
    if(r.other)play(r.other,offset+100*r.dir)
    if(r.game)play(r.game,offset+100*r.dir)
    if(r.bar)play(r.bar,change?1:0)
    play(r.current,offset).onfinish=done
  }
  main.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){if(drag)reset();return}
    if(run||dialog.open||e.button!==0||e.target.closest(ignored))return
    const detail=!!e.target.closest('.detail-view')
    if(!detail&&!e.target.closest('.tab-area'))return
    drag={detail,id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,at:e.timeStamp,speed:0}
  })
  window.addEventListener('pointermove',e=>{
    const d=drag
    if(!d||d.id!==e.pointerId)return
    const dx=e.clientX-d.x
    if(!run){
      const intent=swipeIntent(dx,e.clientY-d.y)
      if(intent==='pending')return
      if(intent!=='swipe'||(d.detail&&dx<0)||!start(d.detail)){drag=null;return}
      suppress()
      if(e.isTrusted)main.setPointerCapture(e.pointerId)
    }
    if(e.timeStamp>d.at)d.speed=(e.clientX-d.last)/(e.timeStamp-d.at)
    d.at=e.timeStamp;d.last=e.clientX
    if(d.detail)draw(Math.max(0,dx),-1)
    else draw(dx,run.index-(dx>0?1:-1))
  },{passive:true})
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,e=>{
    const d=drag
    if(!d||d.id!==e.pointerId)return
    if(name==='lostpointercapture'&&e.composedPath()[0]!==main)return
    drag=null
    if(run)settle(!!run.other&&(!d.detail||d.last>d.x)&&swipeCommit(d.last-d.x,run.width,d.speed,e.timeStamp-d.at,name!=='pointerup'))
  })
  window.addEventListener('resize',()=>{if(run&&run.width!==run.view.offsetWidth)reset()})
  return {reset,defer(fn){
    if(!run)return false
    run.refresh=fn
    return true
  },tap(key,after){
    if(run?.waiting)return true
    reset()
    if(quiet()||!start())return false
    const target=keys.indexOf(key)
    if(target===run.index){reset();return true}
    draw(0,target);settle(true,after)
    return true
  }}
}
