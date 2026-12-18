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
