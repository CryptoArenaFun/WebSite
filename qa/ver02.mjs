// Run against a full build, including the original account preview.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'

const read = path => readFileSync('dist/'+path,'utf8')
for (const version of ['ver01','ver02']) {
  const base = '/'+version+'/'
  const other = version==='ver01' ? /ver02/i : /ver01/i
  const html = read(version+'/index.html')
  const manifest = JSON.parse(read(version+'/manifest.webmanifest'))
  for (const prop of ['id','start_url','scope']) assert.equal(manifest[prop],base)
  assert.match(html,/name="robots" content="noindex,nofollow"/)
  const worker = read(version+'/sw.js')
  assert.ok(worker.includes('ca-'+version+'-shell-'))
  const assets = readdirSync('dist/'+version+'/assets')
  const scripts = assets.filter(f=>f.endsWith('.js')).map(f=>read(version+'/assets/'+f)).join('\n')
  for (const value of ['cryptoarena.'+version+'.wc','cryptoarena-'+version+'-app',
    'ca.'+version+'.sample','ca.'+version+'.practice.v1','caV'+version.slice(1),base+'?ref=']) {
    assert.ok(scripts.includes(value),value)
  }
  assert.doesNotMatch(html+scripts+worker,other)
  for(const [,asset] of html.matchAll(/(?:src|href)="\/(ver0\d\/[^"]+)"/g)) {
    assert.ok(asset.startsWith(version+'/'))
    assert.ok(read(asset).length)
    assert.ok(worker.includes(asset.slice(version.length+1)))
  }
  if(version==='ver02'){
    assert.ok(scripts.includes('ca.ver02.views.v1'))
    assert.doesNotMatch(scripts,/caHome|ca\.home\.|cryptoarena\.home\./)
  }
  if(version==='ver02') assert.ok(assets.every(name=>/-[\w-]{8}\.[^.]+$/.test(name)))
}
assert.match(read('_headers'),/^\/ver02\/assets\/\*\s+Cache-Control: public, max-age=31536000, immutable\s*$/)
console.log('Verified preview assets, PWA scope, storage keys, wallet return paths and cache policy.')
