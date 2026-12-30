import {profile} from './catalog.ts'
// Only sample list settings and scroll offsets survive a refresh. The opaque
// visit ID belongs to one history entry, even after a Back + new branch.
function snapshots(win,options){
  const key=profile+'.views.v1'
  const offset=x=>Number.isFinite(x)&&x>=0?x:0
  function read(){
    const items=JSON.parse(win.sessionStorage.getItem(key)||'[]')
    return Array.isArray(items)?items.slice(-50):[]
  }
  return {
    save(route){
      if(route.mode!=='sample'||!route.visit)return
      try{
        const {visit,f,q,limit,scoped,inspect,y,panelY,listY}=route
        const items=read().filter(x=>x?.visit!==visit).slice(-49)
        items.push({visit,f,q,limit,scoped,inspect,y,panelY,listY})
        win.sessionStorage.setItem(key,JSON.stringify(items))
      }catch{/* Storage is optional. */}
    },
    restore(route){
      if(route.mode!=='sample'||!route.visit)return route
      try{
        const v=read().find(x=>x?.visit===route.visit)
        if(!v)return route
        const f={}
        for(const [k,values] of Object.entries(options))
          f[k]=values.includes(v.f?.[k])?v.f[k]:values[0]
        if([v.f?.from,v.f?.to].every(d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d))&&v.f.from<=v.f.to){
          f.from=v.f.from;f.to=v.f.to
        }else if(f.period==='Custom dates')f.period=options.period[0]
        return {...route,f,q:typeof v.q==='string'?v.q.slice(0,80):'',
          inspect:Number.isSafeInteger(v.inspect)?v.inspect:undefined,limit:Number.isSafeInteger(v.limit)?offset(v.limit):0,scoped:Number.isSafeInteger(v.scoped)?v.scoped:null,
          y:offset(v.y),panelY:offset(v.panelY),listY:offset(v.listY)}
      }catch{return route}
    }
  }
}

export function navigation(win, capture, display, options) {
  const views=snapshots(win,options)
  let afterTravel
  let browser=win.history
  const trail=[]
  let index=0, pending=false
  const key='caVer03:'+profile
  const current=()=>trail[index]
  const remember=()=>{
    const route=current()
    if(route&&!route.overlay&&route.base==null){
      trail[index]={...capture(),parent:route.parent,visit:route.visit}
      views.save(trail[index])
    }
  }
  function write(replace=false){
    if(!browser)return
    const {mode,page,id,user}=current()
    const route={index,mode,page,parent:current().parent??trail[index-1]?.page}
    if(current().base!=null)route.base=current().base
    else if(mode==='sample'){
      current().visit??=Date.now().toString(36)+Math.random().toString(36).slice(2)
      route.visit=current().visit
      views.save(current())
    }
    if(mode==='sample'&&id!=null)route.id=id
    if(mode==='sample'&&user!=null)route.user=user
    try{
      const url=new URL(win.location.href)
      if(mode==='sample')url.searchParams.set('preview','1')
      else url.searchParams.delete('preview')
      browser[replace?'replaceState':'pushState']({...browser.state,[key]:route},'',url.href)
    }catch{
      // Embedded browsers can disable history writes. Keep local navigation.
      browser=null
    }
  }
  function visit(state,replace=false){
    if(pending)return
    remember()
    if(!replace){index++;trail.length=index}
    trail[index]=state
    write(replace)
  }
  function travel(to){
    if(pending||to<0||to===index)return false
    if(browser){
      try{
        // A browser can evict older entries during a long session.
        if(index-to>=browser.length){
          const next=trail[to]??{mode:'arena',y:0}
          arrive(to,next)
          write(true)
          return true
        }
        pending=true
        browser.go(to-index)
        return true
      }catch{pending=false;browser=null}
    }
    arrive(to)
    return true
  }
  function arrive(to,fallback){
    const done=afterTravel
    afterTravel=undefined
    const from=index
    pending=false
    const old=current()
    remember()
    index=to
    const next=trail[to]??views.restore(fallback??{mode:'arena',y:0})
    trail[to]=next
    // Never reconstruct a lost dialog or replay a pending operation. Skip
    // obsolete steps in either direction, including refresh under a modal.
    if(next.base!=null&&!next.overlay){
      travel(next.base)
      return
    }
    if(next.overlay?.skip!=null){
      if(from>to)old?.overlay?.hide?.()
      travel(from<to?next.overlay.skip:next.base)
      return
    }
    if(old?.overlay&&(!next.overlay||old.base!==next.base))old.overlay.hide?.()
    // A dismissed overlay must not undo changes made in its underlying view.
    if(old?.overlay&&old.base===to&&!next.overlay){done?.();return}
    if(!next.overlay||old?.base!==next.base)display(next)
    next.overlay?.show()
    done?.()
  }
  function start(preview){
    const saved=browser?.state?.[key]
    trail[0]=capture()
    if(browser){
      if('scrollRestoration' in browser)browser.scrollRestoration='manual'
      win.addEventListener('pagehide',remember)
      win.addEventListener('popstate',event=>{
        const route=event.state?.[key]
        if(!browser||!route)return
        arrive(route.index,route)
      })
    }
    if(saved){
      index=saved.index
      trail[index]=views.restore(saved)
      if(saved.base!=null)travel(saved.base)
      else display(trail[index])
    }else{
      write(true)
      if(preview)preview()
    }
    return !!saved
  }
  return {
    start,
    previous(){
      const pageIndex=current()?.base??index
      return trail[pageIndex-1]??(trail[pageIndex]?.parent?{page:trail[pageIndex].parent}:null)
    },
    visitPage(next,replace=false){
      if(pending)return
      const base=current()?.base
      if(base!=null&&index>base+1){
        afterTravel=()=>{visit(next,replace);display(next)}
        travel(base)
        return
      }
      visit(next,replace||base!=null)
      display(next)
    },
    back:()=>travel(index-1),
    arena:()=>travel(0),
    overlay(name,show,hide,{stage,replace=false,terminal=false}={}){
      if(pending){
        afterTravel=()=>this.overlay(name,show,hide,{stage,replace,terminal})
        return
      }
      const layer={name,show,hide,stage,replace}
      const base=current()?.base??index
      const old=current()?.overlay
      if(old?.name===name){
        if(terminal){
          // All earlier approvals in this flow are now obsolete.
          for(let i=base+1;i<index;i++)trail[i].overlay={skip:index}
        }else if(!old.replace){
          for(let i=index;i>base;i--){
            const prev=trail[i].overlay
            if(prev.name!==name)break
            if(prev.stage===stage){
              trail[i].overlay=layer
              if(i!==index)travel(i)
              return
            }
          }
        }
        if(terminal||old.replace){current().overlay=layer;return}
      }
      visit({...capture(),base,overlay:layer})
    },
    previousStep(name){
      const route=current()
      return route?.overlay?.name===name&&index>route.base+1&&
        trail[index-1]?.overlay?.name===name&&travel(index-1)
    },
    close(name){
      if(current()?.overlay?.name===name)travel(current().base)
    },
    forgetWallet(){
      for(let i=1;i<trail.length;i++){
        if(trail[i]?.mode==='wallet')trail[i]={mode:'arena',y:0}
      }
    }
  }
}
