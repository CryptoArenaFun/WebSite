// Production release #99. Fail the full build before publication if any route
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
const expected='8bb67cba89fb6166695b41e0fa05391fb228ee40c968c056cedee65ff8f3cec9'
assert.equal(hash.digest('hex'),expected,'Protected output changed since #99. Inspect the diff before release.')
console.log('Verified '+paths.length+' protected files against release #99.')
