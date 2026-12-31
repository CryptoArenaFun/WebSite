// Keep ver01's paired panes and detail-back behavior isolated from ver04 Glide.
import {gestureIntent} from './feedback.js'
import {swipeCommit} from '../ver01/gestures.js'

const quiet=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.hasAttribute?.('data-still')
const ease='cubic-bezier(.2,.8,.25,1)'
// Both panes travel one width plus the gutter. Keep gesture thresholds in viewport units.
const swipeGap=12
const pan=(x,paired=true)=>{
  const distance=paired&&x?'calc('+x+'% '+(x<0?'-':'+')+' '+(Math.abs(x)*swipeGap/100)+'px)':x+'%'
  return 'translate3d('+distance+',0,0)'
}
const ignored='input,textarea,select,a,[contenteditable],.address'

const glide='cubic-bezier(.33333,1,.66667,1)'
function labelStyle(amount){
  return {
    transform:'scale('+(1+.08*amount)+')',
    color:'rgb('+[175-56*amount,190-7*amount,207+48*amount].join(',')+')'
  }
}

export function desktopGlide(main,previous){
  const active=main.querySelector('.account-nav nav .on')
  if(!active)return
  active.setAttribute('aria-current','page')
  const label=active.querySelector('.tab-label')
  if(!previous||previous===active.dataset.a||!label.animate||quiet())return
  const from=main.querySelector('.account-nav nav [data-a="'+previous+'"]')
  if(!from)return
  const timing={duration:255,easing:glide}
  const marker=active.querySelector('.tab-marker')
  marker.animate({transform:['translateY('+(from.offsetTop-active.offsetTop)+'px)','translateY(0)']},timing)
  label.animate({transform:['scale(1)','scale(1.08)']},timing)
  from.querySelector('.tab-label').animate({transform:['scale(1.08)','scale(1)']},timing)
}

// Prepare one adjacent pane per idle period. A cold gesture still works synchronously.
export function pager(main,dialog,keys,preview,commit,suppress,back,previous){
  let drag,run,pending=false,paused=false
  function prepare(retries=2){
    if(pending)return
    paused=false
    if(window.innerWidth>=960||quiet())return
    pending=true
    const build=deadline=>{
      pending=false
      if(run||window.innerWidth>=960||quiet())return
      const view=main.querySelector('.pager')
      if(!view)return
      // Retry from the corresponding UI event, never poll during interaction.
      if(drag||dialog.open||document.hidden||window.scrollY||main.querySelector('input:focus,textarea:focus')){
        paused=true
        return
      }
      const i=Number(view.dataset.index)
      const missing=[keys[i+1],keys[i-1]].filter(key=>key&&!view.querySelector('[data-prepared][data-page="'+key+'"]'))
      if(!missing.length)return
      // Avoid polling indefinitely on busy or high-refresh displays.
      if(deadline&&!deadline.didTimeout&&deadline.timeRemaining()<6){
        if(retries)prepare(retries-1)
        else paused=true
        return
      }
      const pane=preview(missing[0],false,true)
      if(!pane)return
      view.append(pane)
      if(missing.length>1)prepare()
    }
    setTimeout(()=>{
      // Some engines stop offering idle periods after touchcancel. A timed-out
      // callback still has to pass all of the interaction and visibility checks.
      if(window.requestIdleCallback)window.requestIdleCallback(build,{timeout:500})
      else build()
    },60)
  }
  function reset(){
    drag=null
    if(!run)return
    const {view,current,other,bar,labels,animations,game,refresh}=run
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
    for(const label of labels)label.removeAttribute('style')
    prepare()
    if(refresh)queueMicrotask(()=>{if(current.isConnected)refresh()})
  }
  function start(detail=false,full=false,geometry=null,tap=false){
    const local=main.querySelector(detail?'.detail-view':'.pager')
    if(!local||dialog.open)return false
    if(!geometry&&!local.offsetWidth)return false
    if(!geometry&&(detail?window.innerWidth>=960:!main.querySelector('.tabs').offsetWidth))return false
    // A clipped card strip cannot represent a different header/scroll position.
    const prior=detail?previous():null
    const game=prior?.mode==='arena'?document.getElementById('root'):null
    const whole=!geometry&&!!(full||game||window.scrollY||prior?.y)
    const view=whole?main:local
    const index=detail?0:Number(local.dataset.index)
    const bar=detail||whole?null:main.querySelector('.tab-line')
    // Cache intrinsic tab widths once per gesture, outside pointermove rendering.
    const sizes=bar?geometry?.sizes??Array.from(bar.closest('.tabs').querySelectorAll('button'),b=>[b.offsetLeft,b.offsetWidth]):null
    const labels=bar?[...bar.closest('.tabs').querySelectorAll('.tab-label')]:[]
    run={view,labels,current:view.firstElementChild,whole,game,y:prior?.y||0,detail,bar,sizes,index,width:geometry?.width??view.offsetWidth,animations:[]}
    // Let preview read scroll state before changing the strip's layout.
    if(!tap&&(detail||whole||geometry))view.classList.add('moving')
    return true
  }
  function underline(r,progress){
    const [left,width]=r.sizes[r.index]
    const [end,size]=r.sizes[r.target]||r.sizes[r.index]
    return `translateX(${(end-left)*progress}px) scaleX(${1+(size/width-1)*progress})`
  }
  function draw(delta,target){
    const r=run,dir=Math.sign(target-r.index)
    const changed=target!==r.target
    if(!changed&&delta===r.delta)return
    r.delta=delta
    if(changed){
      r.other?.remove()
      r.target=target;r.dir=dir;r.other=null
      if(r.detail||keys[target]){
        r.other=preview(r.detail?null:keys[target],r.whole)
        if(r.bar)r.view.classList.add('moving')
        if(r.other.parentNode!==r.view)r.view.append(r.other)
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
      }else if(r.bar)r.view.classList.add('moving')
    }
    const progress=Math.min(1,Math.abs(delta)/r.width)
    r.offset=-dir*(r.other?progress:progress*.13)*100
    r.current.style.transform=pan(r.offset,!!r.other)
    if(r.other)r.other.style.transform=pan(r.offset+dir*100)
    if(r.game)r.game.style.transform=r.other.style.transform
    if(r.bar){
      r.bar.style.transform=underline(r,progress)
      const t=r.other?progress:0
      // A reversal resets the previous destination. Between direction
      // changes only the two participating labels have changing styles.
      if(changed||!r.styled){
        r.labels.forEach((label,i)=>{
          if(i!==r.index&&i!==target)Object.assign(label.style,labelStyle(0))
        })
        r.styled=true
      }
      Object.assign(r.labels[r.index].style,labelStyle(1-t))
      if(r.labels[target])Object.assign(r.labels[target].style,labelStyle(t))
    }
  }
  // Continue the same motion on live controls. Only the outgoing page is
  // inert. Never translate a coordinate on a preview into a button action.
  function land(source,y){
    const {current,whole,dir,index,offset}=source
    current.classList.add('neighbour')
    current.setAttribute('aria-hidden','true')
    current.setAttribute('inert','')
    for(const node of current.querySelectorAll('[id]'))node.removeAttribute('id')
    if(whole)current.style.top=(window.scrollY-y)+'px'
    if(current.parentElement!==run.view)run.view.append(current)
    const target=source.detail?1:index
    Object.assign(run,{target,dir:-dir,other:current,landing:true})
    draw((offset+dir*100)*run.width/100,target)
  }
  // history.go may finish later. Capture the old pane before render resets
  // the pager and resume only once display has restored the real page.
  function returning(){
    const source=run
    if(!source?.waiting||source.game||quiet())return
    const y=window.scrollY
    return ()=>{
      const view=source.whole?main:main.querySelector('.layout>div')
      if(!view||view.offsetWidth!==source.width||window.innerWidth>=960)return
      view.classList.add('moving')
      run={view,current:view.firstElementChild,whole:source.whole,detail:true,
        labels:[],animations:[],width:source.width,index:0}
      land(source,y)
      settle(false)
    }
  }
  function settle(change,after){
    const animate=!quiet()&&!!run.current.animate
    if(change&&run.detail){
      run.other.dataset.arriving=''
      // The Arena chart is already mounted outside the account. Keep its
      // existing scroll and footer handoff until the two layers align.
      if(!run.game){
        run.waiting=true
        if(back()===false)reset()
        return
      }
    }
    if(change&&!run.detail){
      const source=run,y=window.scrollY
      // Keep just this gesture's candidate until synchronous navigation
      // accepts it. Never carry nodes into history or an asynchronous Back.
      const geometry=animate&&!source.whole&&!y&&!source.refresh?source:null
      const pane=geometry?.other
      // Leave both layers in their last painted positions while the router
      // captures scroll state. Resetting styles here would force layout.
      if(pane)run=null
      else reset()
      try{
        commit(keys[source.target],geometry?{pane}:false)
      }finally{
        if(pane&&source.current.isConnected&&source.view.firstElementChild===source.current){
          // History declined the visit. Restore the original interactive pane.
          run=source
          reset()
        }else if(pane?.classList.contains('neighbour'))pane.remove()
      }
      // A pending history traversal can decline a tab visit.
      if(source.current.isConnected&&source.view.firstElementChild===source.current)return
      if(!animate||!start(false,source.whole,geometry))return after?.()
      land(source,y)
      change=false
    }
    const r=run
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
      after?.()
    }
    if(!animate){
      if(change)draw(-r.dir*r.width,r.target)
      return done()
    }
    const offset=change?-r.dir*100:0
    const distance=Math.abs(offset-r.offset)
    const duration=r.detail?Math.round(145+distance*1.25):Math.max(95,255*distance/100)
    const timing={duration,easing:r.detail?ease:glide,fill:'both'}
    function play(node,to){
      const from=node.style.transform
      node.style.transform=node===r.bar?underline(r,to):pan(to,!!r.other)
      const fx=node.animate({transform:[from,node.style.transform]},timing)
      r.animations.push(fx)
      return fx
    }
    // A tab page has a title and tab strip as siblings inside the layout.
    if(r.landing&&r.detail&&!r.whole){
      const tabs=r.view.querySelector(':scope > .tab-area')
      if(tabs){
        tabs.style.transform=r.current.style.transform
        play(tabs,offset)
        tabs.style.transform=''
      }
    }
    if(r.other)play(r.other,offset+100*r.dir)
    if(r.game)play(r.game,offset+100*r.dir)
    if(r.bar){
      play(r.bar,change?1:0)
      r.labels.forEach((label,i)=>{
        if(i!==r.index&&i!==r.target)return
        const {transform,color}=label.style
        r.animations.push(label.animate([{transform,color},labelStyle(i===(change?r.target:r.index)?1:0)],timing))
      })
    }
    play(r.current,offset).onfinish=done
  }
  main.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){if(drag)reset();return}
    if(run||dialog.open||e.button!==0||e.target.closest(ignored))return
    const detail=!!e.target.closest('.detail-view')
    if(!detail&&!e.target.closest('.tab-area'))return
    drag={detail,touch:e.pointerType==='touch',id:e.pointerId,x:e.clientX,y:e.clientY,last:e.clientX,at:e.timeStamp,speed:0}
  })
  // Firefox may start selecting the incoming text even after pointer capture.
  // Leave native selection alone until a horizontal gesture has actually won.
  main.addEventListener('selectstart',e=>{
    if(drag&&run&&!drag.touch)e.preventDefault()
  })
  // A native horizontal fling can consume the next independent tap. Only
  // claim moves after this pager has locked a single-finger horizontal drag.
  main.addEventListener('touchmove',e=>{
    if(drag?.touch&&run&&e.touches.length===1&&e.cancelable)e.preventDefault()
  },{passive:false})
  window.addEventListener('pointermove',e=>{
    const d=drag
    if(!d||d.id!==e.pointerId)return
    const dx=e.clientX-d.x
    if(!run){
      const intent=gestureIntent(e,d)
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
  function resumePreparation(){
    if(paused&&!drag&&!run&&!dialog.open&&!document.hidden&&!window.scrollY)prepare()
  }
  // An app switch can interrupt a drag without pointercancel or blur. Discard
  // only an unfinished gesture. Never undo an accepted visit or pending Back.
  function interrupt(){
    if(drag)reset()
  }
  window.addEventListener('blur',interrupt)
  window.addEventListener('pagehide',interrupt)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)interrupt()
    else resumePreparation()
  })
  window.addEventListener('pageshow',resumePreparation)
  window.addEventListener('focus',resumePreparation)
  window.addEventListener('scroll',resumePreparation,{passive:true})
  window.addEventListener('pointerup',resumePreparation)
  window.addEventListener('pointercancel',resumePreparation)
  main.addEventListener('focusout',resumePreparation)
  dialog.addEventListener('close',resumePreparation)
  window.addEventListener('resize',()=>{if(run&&run.width!==run.view.offsetWidth)reset()})
  return {reset,returning,prepare,defer(fn){
    if(!run)return false
    run.refresh=fn
    return true
  },tap(key,after){
    if(run?.waiting)return true
    reset()
    if(quiet())return false
    if(main.querySelector('.tabs .on')?.dataset.a===key)return true
    if(!start(false,false,null,true))return false
    const target=keys.indexOf(key)
    if(target===run.index){reset();return true}
    Object.assign(run,{target,dir:Math.sign(target-run.index),offset:0})
    settle(true,after)
    return true
  }}
}
