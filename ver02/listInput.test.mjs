// Run with node --test ver02/listInput.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {listInput} from './listInput.js'

function setup(t){
  t.mock.timers.enable({apis:['setTimeout']})
  const listeners={}
  const listen=(type,fn)=>(listeners[type]??=[]).push(fn)
  const win={addEventListener:listen,scrollX:0,scrollY:343}
  const prior=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{configurable:true,value:win})
  t.after(()=>{if(prior)Object.defineProperty(globalThis,'window',prior);else delete globalThis.window})
  const row={
    dataset:{a:'paid'},textContent:'Paid to wallet',isConnected:true,
    closest:sel=>sel.startsWith('button')?row:null,hasAttribute:()=>false,
    getClientRects:()=>[{}],getBoundingClientRect:()=>({left:10,right:380,top:410,bottom:460})
  }
  const pane={dataset:{page:'refs'},querySelectorAll:()=>[row]}
  const main={addEventListener:listen,closest:()=>null,setPointerCapture(){},
    querySelector:()=>pane,querySelectorAll:()=>[row]}
  const calls=[]
  const input=listInput(main,(page,key)=>calls.push([page,key]))
  input.arrived('refs')
  function fire(type,extra={}){
    const e={isTrusted:true,isPrimary:true,button:0,detail:1,pointerId:3,pointerType:'touch',
      target:row,timeStamp:50,clientX:90,clientY:430,preventDefault(){this.defaultPrevented=true},
      stopImmediatePropagation(){this.stopped=true},...extra}
    for(const fn of listeners[type]||[]){fn(e);if(e.stopped)break}
    return e
  }
  return {fire,row,main,input,calls,win,flush:()=>t.mock.timers.tick(100)}
}

test('one navigation for a completed touch without click and no duplicate on late click',t=>{
  const {fire,calls,flush}=setup(t)
  fire('pointerdown')
  fire('pointermove',{clientX:98})
  fire('pointerup',{clientX:98})
  flush()
  assert.deepEqual(calls,[['refs','paid']])
  assert.equal(fire('click').stopped,true)
  fire('pointerdown')
  fire('pointerup')
  assert.ok(!fire('click').stopped)
  flush()
  assert.equal(calls.length,1) // the native handler owns the second tap
})

test('fresh tap on a returning pane survives scroll restoration and either event order',t=>{
  const {fire,row,main,input,calls,flush,win}=setup(t)
  for(const early of [false,true]){
    input.arrived('ledger')
    row.dataset.a='pending'
    row.textContent='Pending · excluded'
    fire('pointerdown',{target:main})
    if(early)input.arrived('refs')
    win.scrollY+=343
    fire('scroll')
    fire('pointerup',{target:main})
    flush()
    if(!early)input.arrived('refs')
  }
  assert.deepEqual(calls,[['refs','pending'],['refs','pending']])
})

test('never recover canceled, stale, long, untrusted or non-navigation touches',t=>{
  const {fire,row,calls,flush,win,input}=setup(t)
  for(const interrupt of ['pointercancel','wheel','blur','contextmenu','pointermove','scroll']){
    fire('pointerdown')
    if(interrupt==='scroll')win.scrollY+=10
    fire(interrupt,{clientX:125})
    fire('pointerup')
    flush()
  }
  for(const change of [{isTrusted:false},{pointerType:'mouse'},{timeStamp:700},{defaultPrevented:true}]){
    fire('pointerdown')
    fire('pointerup',change)
    flush()
  }
  fire('pointerdown')
  fire('pointerup')
  input.arrived('xp')
  flush()
  fire('pointerdown')
  fire('pointerup')
  row.textContent='Changed'
  flush()
  for(const key of ['sign','practiceConfirm','connect','native','copy:link','save','disconnect']){
    row.dataset.a=key
    fire('pointerdown')
    fire('pointerup')
    flush()
  }
  assert.deepEqual(calls,[])
})
