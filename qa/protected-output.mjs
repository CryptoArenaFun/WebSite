// Production release for the #143 home promotion. Fail the full build before publication if any route
// outside /ver02/, /ver03/, /ver04/ and the standalone /effects/ lab changed, even via a transitive import or a public file.
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import {join,relative,sep} from 'node:path'
import assert from 'node:assert/strict'

const root='dist'
function files(dir){
  return readdirSync(dir,{withFileTypes:true}).flatMap(item=>{
    if(dir===root && ['ver02','ver03','ver04','effects'].includes(item.name) && item.isDirectory())return []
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
const expected='cc8e88923743d96f9ed7f897d4c3d6196ab331641b375111077a7089a97f55e2'
assert.equal(hash.digest('hex'),expected,'Protected output changed since the #143 home promotion. Inspect the diff before release.')
console.log('Verified '+paths.length+' protected files against the #143 home promotion.')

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
for(const token of ['ca.home.sample','ca.home.practice.v1','cryptoarena.home.wc','cryptoarena.fun/?ref=','caHome','ca.home.views.v1'])
  assert.ok(entry.includes(token),token)
assert.doesNotMatch(home+entry+worker,/caVer0[123]|ca\.ver0[123]\.|cryptoarena\.ver0[123]\.|\/ver0[123]\//)
console.log('Verified production identity, wallet and practice isolation.')

const preview=JSON.parse(read('ver03/manifest.webmanifest'))
for(const key of ['id','start_url','scope'])assert.equal(preview[key],'/ver03/')
const cache=read('ver03/sw.js')
assert.ok(cache.includes('ca-ver03-shell-'))
const bundles=readdirSync(join(root,'ver03/assets')).filter(path=>path.endsWith('.js')&&cache.includes('assets/'+path))
const app=bundles.map(path=>read('ver03/assets/'+path)).join('\n')
for(const token of ['ca.ver03.','caVer03','cryptoarena.ver03.wc','cryptoarena.fun/ver03/?ref=','btc-direction-15m','eip155:56'])
  assert.ok(app.includes(token),token)
assert.doesNotMatch(app+cache,/ca\.(?:home|ver0[12])\.|cryptoarena\.(?:home|ver0[12])\.wc|\/ver0[12]\//)
console.log('Verified ver03 install scope, storage, wallet and game identity.')

const performancePage=JSON.parse(read('ver04/manifest.webmanifest'))
for(const key of ['id','start_url','scope'])assert.equal(performancePage[key],'/ver04/')
const performanceCache=read('ver04/sw.js')
assert.ok(performanceCache.includes('ca-ver04-shell-'))
const performanceFiles=readdirSync(join(root,'ver04/assets')).filter(path=>path.endsWith('.js')&&performanceCache.includes('assets/'+path))
const performanceApp=performanceFiles.map(path=>read('ver04/assets/'+path)).join('\n')
for(const token of ['ca.ver04.','caVer04','cryptoarena.ver04.wc','cryptoarena.fun/ver04/?ref=','ca.ver04.sample','ca.ver04.views.v1','ca.ver04.practice.v1'])
  assert.ok(performanceApp.includes(token),token)
assert.doesNotMatch(performanceApp+performanceCache,/ca\.(?:home|ver0[123])\.|cryptoarena\.(?:home|ver0[123])\.wc|\/ver0[123]\//)
console.log('Verified ver04 install scope, storage, wallet identity.')
