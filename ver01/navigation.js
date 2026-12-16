// One entry per visit. Searches, filters, wallet data and dialog callbacks
// stay in this document and are never serialized into URLs or history.state.
export function navigation(win, capture, display) {
  let browser=win.history
  const trail=[]
  let index=0, pending=false
  const key='caVer01'
  const current=()=>trail[index]
  const remember=()=>{
    const route=current()
    if(!route?.overlay)trail[index]={...capture(),parent:route?.parent}
  }
  function write(replace=false){
    if(!browser)return
    const {mode,page,id,user}=current()
    const route={index,mode,page,parent:trail[index-1]?.page}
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
          const next=trail[to]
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
    pending=false
    const old=current()
    remember()
    index=to
    const next=trail[to]??fallback
    trail[to]=next
    if(old?.overlay&&(!next.overlay||old.base!==next.base))old.overlay.hide()
    // A dismissed overlay must not undo changes made in its underlying view.
    if(old?.overlay&&old.base===to&&!next.overlay)return
    if(!next.overlay||old?.base!==next.base)display(next)
    next.overlay?.show()
  }
  function start(preview){
    const saved=browser?.state?.[key]
    trail[0]=capture()
    if(browser){
      if('scrollRestoration' in browser)browser.scrollRestoration='manual'
      win.addEventListener('popstate',event=>{
        const route=event.state?.[key]
        if(!browser||!route)return
        arrive(route.index,route)
      })
    }
    if(saved){
      index=saved.index
      trail[index]=saved
      display(saved)
    }else{
      write(true)
      if(preview)preview()
    }
  }
  return {
    start,
    previous(){
      const pageIndex=current()?.base??index
      return trail[pageIndex-1]??(trail[pageIndex]?.parent?{page:trail[pageIndex].parent}:null)
    },
    visitPage(next,replace=false){
      if(pending)return
      visit(next,replace||!!current()?.overlay)
      display(next)
    },
    back:()=>travel(index-1),
    arena:()=>travel(0),
    overlay(name,show,hide){
      const layer={name,show,hide}
      if(current()?.overlay?.name===name){current().overlay=layer;return}
      const base=current()?.base??index
      visit({...capture(),base,overlay:layer})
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
