// Production release for Phase 6 (#127 first-tap promotion). Fail the full build before publication if any route
// outside /ver02/ and the standalone /effects/ lab changed, even via a transitive import or a public file.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {join,relative,sep} from 'node:path'
import assert from 'node:assert/strict'

const root='dist'
function files(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(item=>{
    if(dir===root && ['ver02','effects'].includes(item.name) && item.isDirectory())return []
    const path=join(dir,item.name)
    if(item.isDirectory())return files(path)
    assert.ok(item.isFile(),path)
    return [relative(root,path).split(sep).join('/')]
  })
}
const hash=createHash('sha256')
const paths=files(root).sort()
for(const path of paths){
  const digest=createHash('sha256').update(readFileSync(join(root,path))).digest('hex')
  hash.update(path+'\0'+digest+'\n')
}
const expected='8b1108f9ff54567cfb35772a2989ea21209b1f3c9749e557d2bb6b563323bab5'
assert.equal(hash.digest('hex'),expected,'Protected output changed since Phase 6 (#127 first-tap promotion). Inspect the diff before release.')
console.log('Verified '+paths.length+' protected files against Phase 6 (#127 first-tap promotion).')

// Preview releases must never inherit production storage or leak their routes into home.
const read=path=>readFileSync(join(root,path),'utf8')
const home=read('index.html')
assert.match(home,/rel="canonical" href="https:\/\/cryptoarena\.fun\/"/)
assert.doesNotMatch(home,/noindex/)
const manifest=JSON.parse(read('manifest.webmanifest'))
for(const key of ['id','start_url','scope'])assert.equal(manifest[key],'/')
const worker=read('sw.js')
assert.ok(worker.includes('ca-home-shell-'))
const js=readdirSync(join(root,'assets')).filter(path=>path.endsWith('.js')&&worker.includes('assets/'+path))
assert.ok(js.length)
const entry=js.map(path=>read('assets/'+path)).join('\n')
for(const token of ['ca.home.sample','ca.home.practice.v1','cryptoarena.home.wc','cryptoarena.fun/?ref=','caHome'])
  assert.ok(entry.includes(token),token)
assert.doesNotMatch(home+entry+worker,/ca\.ver0[12]\.|cryptoarena\.ver0[12]\.|\/ver0[12]\//)
console.log('Verified production identity, wallet and practice isolation.')
