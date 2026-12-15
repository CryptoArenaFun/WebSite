import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const icons = Object.fromEntries(['BitcoinBadge','CryptoArenaLogo','Notifications','PoolInfoIcon','WalletIcon',
  'LiveGreenDot','UpRightArrow','DownRightArrow','ChevronUp','FaintChartGrid'].map(name =>
  [name,'data:image/svg+xml;base64,'+readFileSync('public/test4-assets/img'+name+'.svg').toString('base64')]));
const out = 'dist/test3/';
const shell: Plugin = {
  name: 'installable-preview',
  transformIndexHtml: {
    order:'pre',
    handler: html => html.replace('BOOT_LOGO',icons.CryptoArenaLogo),
  },
  generateBundle() {
    this.emitFile({type:'asset',fileName:'icon.png',source:readFileSync('test/public/icon.png')});
  },
  writeBundle(_, bundle) {
    const files = Object.keys(bundle);
    const font = files.find(f=>f.includes('inter-latin-wght-normal') && f.endsWith('.woff2'));
    if (!font) throw Error('Inter Latin not found');
    const page = readFileSync(out+'index.html','utf8').replace('</head>',
      '<link rel="preload" href="/test3/'+font+'" as="font" type="font/woff2" crossorigin></head>');
    writeFileSync(out+'index.html',page);
    const shellFiles = ['icon.png','icon-512.png','manifest.webmanifest',font,...files.filter(f=>f.endsWith('.css') ||
      (bundle[f].type==='chunk' && bundle[f].isEntry))];
    const version=createHash('sha256').update(page);
    for(const f of shellFiles) version.update(readFileSync(out+f));
    const sw=readFileSync('src/fast/worker.js','utf8')
      .replace('SHELL_FILES',JSON.stringify(shellFiles))
      .replace('CACHE_VERSION',version.digest('hex').slice(0,16));
    writeFileSync(out+'sw.js',sw);
  }
};
export default defineConfig({
  root:'src/fast',base:'/test3/',plugins:[react(),shell],
  define:{__TAP_PREVIEW__:'true',__FAST_PREVIEW__:'true',__FAST_WALLET_ICON__:JSON.stringify(icons.WalletIcon),
    __INLINE_ICONS__:JSON.stringify(icons)},
  build:{outDir:'../../'+out,emptyOutDir:false,target:'es2022'}
});
