const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')

test('ver02 detail window matches the original including tangent points and exact boundaries', () => {
  const compile = (file, load) => {
    const out = {}
    const {outputText} = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}
    })
    new Function('exports','require',outputText)(out,load)
    return out
  }
  const motion=compile('src/home/chart-motion.ts')
  const fast=compile('ver02/windowPoints.ts',()=>motion)
  for(const size of [0,1,2,20,900,4500]){
    const points=Array.from({length:size},(_,i)=>({time:i*.2,value:i%91}))
    for (const t of [-1,0,.2,1.3,5,50,100.21,889,891,910]){
      assert.deepEqual(fast.visiblePoints(points,t,t+10),motion.visiblePoints(points,t,t+10))
    }
  }
})

test('ver02 directory filters and sort orders preserve all wallet IDs, ties and aliases', async () => {
  const {makeSample,anchor}=await import('../ver01/sample.js')
  const {directoryRows}=await import('../ver02/directory.js')
  const {people}=makeSample()
  const who=p=>[p.id,p.address,p.i===0?'mina':''].join(' ').toLowerCase()
  const filters={
    Confirmed:p=>p.status!=='Pending', Active:p=>p.status==='Active',
    Inactive:p=>p.status==='Inactive', Pending:p=>p.status==='Pending',
    'New this week':p=>p.status!=='Pending' && p.t>=anchor-7*86400000,
    'No earnings':p=>p.status!=='Pending' && !p.earned,
    '100+ rounds':p=>p.status!=='Pending' && p.count>=100
  }
  for(const [filter,accept] of Object.entries(filters)){
    for(const [order,field] of Object.entries({'Highest earnings':'earned','Most rounds':'count','Newest first':'t','Last active':'last','Wallet ID':'id'})){
      const term=filter==='Confirmed' && order==='Last active'?'mina':''
      const expected=people.filter(p=>accept(p)&&who(p).includes(term))
        .sort((a,b)=>field==='id'?a.id.localeCompare(b.id):b[field]-a[field])
      assert.deepEqual(directoryRows(people,{filter,order},term,who),expected)
    }
  }
  assert.equal(people[0].i,0)
})

test('ver02 only delivers a completed tap to the matching incoming list row',async t=>{
  const {listInput}=await import('../ver02/listInput.js')
  const listeners={}
  const listen=(name,fn)=>(listeners[name]??=[]).push(fn)
  const before=Object.getOwnPropertyDescriptor(globalThis,'window')
  Object.defineProperty(globalThis,'window',{configurable:true,value:{addEventListener:listen}})
  t.after(()=>{if(before)Object.defineProperty(globalThis,'window',before);else delete globalThis.window})
  const button={dataset:{a:'round:128458'},textContent:'#128458',closest:()=>null,
    getBoundingClientRect:()=>({left:0,top:10,right:220,bottom:70}),getClientRects:()=>[{}]}
  const pane={dataset:{page:'rounds'},querySelectorAll:()=>[button]}
  const main={addEventListener:listen,querySelector:()=>pane,querySelectorAll:()=>[button],closest:()=>null}
  const fire=(name,params={})=>{
    const e={button:0,target:main,isPrimary:true,pointerId:5,clientX:24,clientY:38,detail:1,...params}
    for(const fn of listeners[name]||[])fn(e)
  }
  const actions=[]
  const input=listInput(main,(page,key)=>actions.push([page,key]))
  const tap=()=>{fire('pointerdown');fire('pointerup');fire('click')}
  // No pointerdown on the destination for the swipe itself.
  fire('pointerup');fire('click');input.arrived('rounds')
  for(const cancel of ['pointermove','pointercancel','wheel','blur']){
    fire('pointerdown');fire(cancel,{clientX:52});fire('pointerup');fire('click');input.arrived('rounds')
  }
  tap();input.arrived('refs')
  tap();button.textContent='changed';input.arrived('rounds')
  button.dataset.a='practiceConfirm';tap();input.arrived('rounds')
  assert.deepEqual(actions,[])
  button.dataset.a='round:128458'
  tap()
  assert.equal(actions.length,0)
  input.arrived('rounds');input.arrived('rounds')
  assert.deepEqual(actions,[['rounds','round:128458']])
  fire('pointerdown');input.arrived('rounds');fire('pointerup');fire('click')
  assert.equal(actions.length,2)
  let renders=0
  button.isConnected=true
  fire('pointerdown',{target:{closest:()=>button}})
  assert.equal(input.defer(()=>renders++),true)
  assert.equal(input.defer(()=>renders++),true)
  assert.equal(renders,0)
  fire('pointercancel')
  assert.equal(renders,1)
  assert.equal(input.defer(()=>renders++),false)
})
