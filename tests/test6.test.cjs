const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const vm=require('node:vm');
const scope={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/fast/geometry.ts','utf8'),{
  compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
}).outputText,scope);
const {visibleRange,shouldDismiss,rowHeight}=scope.exports;
test('virtual history preserves height and covers the viewport without mounting old rows',()=>{
  for (const n of [0,3,17,153,10000]) for (const h of [294,650,820]){
    for (const offset of [0, 0.1, 0.53,1]){
      const top=Math.max(0,n*rowHeight-h)*offset;
      const {first,last,above,below}=visibleRange(n,top,h);
      assert.equal(above+(last-first)*rowHeight+below,n*rowHeight);
      assert.ok(first>=0 && last<=n && first<=last && last-first<=Math.ceil(h/rowHeight)+9);
      assert.ok(above<=top && last*rowHeight>=Math.min(n*rowHeight,top+h));
    }
  }
});
test('sheet handles cancellation, downward flick, reversal and slow release',()=>{
  assert.equal(shouldDismiss(81,1,10,true),false);
  assert.equal(shouldDismiss(81,-.65,10,false),false);
  assert.equal(shouldDismiss(31,.8,45,false),true);
  assert.equal(shouldDismiss(31,.8,200,false),false);
  assert.equal(shouldDismiss(80,0,500,false),true);
});
test('offline worker ignores wallet parameters, market requests, and other apps',()=>{
  const handlers={};
  const origin='https://cryptoarena.fun/test6/';
  const self={registration:{scope:origin},addEventListener:(name,fn)=>handlers[name]=fn};
  vm.runInNewContext(fs.readFileSync('src/fast/worker.js','utf8'),{self,URL,SHELL_FILES:['assets/main.js']});
  for (const url of [origin+'?wc=sample','https://cryptoarena.fun/test3/',origin+'assets/other.js','https://cryptoarena.fun/','https://data-api.binance.vision/api/v3/time']){
    handlers.fetch({request:{method:'GET',mode:'navigate',url},respondWith:()=>assert.fail(url)});
  }
});

test('installed app stays inside the test6 preview',()=>{
  const manifest=JSON.parse(fs.readFileSync('src/fast/public/manifest.webmanifest','utf8'));
  for(const field of ['id','start_url','scope'])assert.equal(manifest[field],'/test6/');
});

test('home worker leaves test routes, wallet links and market requests alone',()=>{
  const handlers={};
  const origin='https://cryptoarena.fun/';
  const self={registration:{scope:origin},addEventListener:(name,fn)=>handlers[name]=fn};
  vm.runInNewContext(fs.readFileSync('src/fast/worker.js','utf8'),{self,URL,SHELL_FILES:['assets/main.js']});
  for (const url of [origin+'test6/', origin+'test6/sw.js', origin+'?wc=sample', origin+'theme2/', 'https://data-api.binance.vision/api/v3/time']) {
    handlers.fetch({request:{method:'GET',mode:'navigate',url},respondWith:()=>assert.fail(url)});
  }
});
