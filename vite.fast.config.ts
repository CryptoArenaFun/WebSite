import { resolve } from 'node:path';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const icons = Object.fromEntries(['BitcoinBadge','CryptoArenaLogo','Notifications','PoolInfoIcon','WalletIcon',
  'LiveGreenDot','UpRightArrow','DownRightArrow','ChevronUp','FaintChartGrid'].map(name =>
  [name,'data:image/svg+xml;base64,'+readFileSync(name==='CryptoArenaLogo' ? 'src/fast/CryptoArena-CA-Compact.svg' : 'public/test4-assets/img'+name+'.svg').toString('base64')]));
export default defineConfig(({mode}) => {
  const home = mode === 'home';
  // Keep the published theme flags, but pin production to the approved #143 sources.
  const ui = home || mode === 'ver03' || mode === 'ver04' ? 'ver02' : mode;
  const source = home ? 'home-ui' : mode;
  const optimized = ui === 'ver02';
  const account = mode === 'ver01' || optimized;
  const base = home ? '/' : account ? '/'+mode+'/' : '/test6/';
  // Keep each deployment's wallet, navigation and practice state isolated.
  const accountScope: Plugin = {
    name: 'account-scope',
    enforce: 'pre',
    transform(code, id) {
      if (home && id.endsWith('/home-ui/market.js'))
        return code.replaceAll('ca.ver02.practice.', 'ca.home.practice.');
      if (home && id.endsWith('/home-ui/navigation.js'))
        return code.replaceAll('caVer02', 'caHome').replaceAll('ca.ver02.views.', 'ca.home.views.');
      if (home && id.endsWith('/home-ui/account.js'))
        return code.replace('cryptoarena.fun/ver02/', 'cryptoarena.fun/').replace('ca.ver02.sample', 'ca.home.sample');
      if (optimized && id.endsWith('/ver01/navigation.js'))
        return code.replaceAll('caVer01', home ? 'caHome' : mode === 'ver04' ? 'caVer04' : mode === 'ver03' ? 'caVer03' : 'caVer02');
      if (optimized && id.endsWith('/ver01/market.js'))
        return code.replaceAll('ca.ver01.', 'ca.'+mode+'.');
      if (/\/test\/(WalletButton\.tsx|native\.ts|relay\.ts|directory\.ts|return\.ts)$/.test(id))
        return code.replaceAll('/test6/', base).replaceAll('cryptoarena.test6.', 'cryptoarena.'+mode+'.').replaceAll('cryptoarena-test6','cryptoarena-'+mode);
    }
  };
  const out = 'dist'+base;
  // A new icon must have a new URL even when an older service worker still controls the page.
  const iconFiles = ['icon.png','icon-512.png'];
  const versioned = (name:string, data:Buffer|string) =>
    name.replace('.', '-'+createHash('sha256').update(data).digest('hex').slice(0,12)+'.');
  const appIcons = iconFiles.map(name => {
    const data = readFileSync('src/fast/public/'+name);
    return {name,data,url:versioned(name,data)};
  });
  const manifest = JSON.parse(readFileSync('src/fast/public/manifest.webmanifest','utf8'));
  const manifestData = JSON.stringify({...manifest,id:base,start_url:base,scope:base,
    icons:manifest.icons.map((icon:{src:string}) => ({
      ...icon,src:appIcons.find(item=>item.name===icon.src)?.url ?? icon.src
    }))});
  const manifestUrl = versioned('manifest.webmanifest',manifestData);
  const shell: Plugin = {
    name: 'installable-preview',
    transformIndexHtml: {
      order:'pre',
      handler: html => {
        let page = html.replace('BOOT_LOGO',icons.CryptoArenaLogo);
        if (home) page = page.replace('<meta name="robots" content="noindex,nofollow">','')
          .replace('CryptoArena — Predict</title>', 'CryptoArena — Crypto Predictions</title>');
        if (optimized) return page.replace('CryptoArena — a new arena for crypto price predictions.',
          'Preview 15-minute BTC/USDT predictions on CryptoArena with live Binance Spot prices and practice funds.')
          .replace('</title>', `</title>
<link rel="preconnect" href="https://data-api.binance.vision" crossorigin>
<link rel="canonical" href="https://cryptoarena.fun${base}">
<meta property="og:type" content="website">
<meta property="og:title" content="CryptoArena — BTC/USDT Prediction Preview">
<meta property="og:description" content="Explore 15-minute rounds with Binance Spot prices and practice funds.">
<meta property="og:url" content="https://cryptoarena.fun${base}">
<meta property="og:image" content="https://cryptoarena.fun${base}${appIcons[1].url}">
<meta name="twitter:card" content="summary">`);
        return page;
      },
    },
    generateBundle() {
      for (const {name,data,url} of appIcons) {
        this.emitFile({type:'asset',fileName:url,source:data});
        if (home) this.emitFile({type:'asset',fileName:name,source:data});
      }
      if (home) this.emitFile({type:'asset',fileName:'favicon.ico',source:readFileSync('src/fast/public/favicon.ico')});
      this.emitFile({type:'asset',fileName:manifestUrl,source:manifestData});
    },
    writeBundle(_, bundle) {
      const files = Object.keys(bundle);
      const font = files.find(f=>f.includes('inter-latin-wght-normal') && f.endsWith('.woff2'));
      if (!font) throw Error('Inter Latin not found');
      // Retain the original manifest URL for installed clients.
      writeFileSync(out+'manifest.webmanifest',manifestData);
      const page = readFileSync(out+'index.html','utf8')
        .replaceAll('href="./icon.png"', 'href="'+base+appIcons[0].url+'"')
        .replace('href="./manifest.webmanifest"', 'href="'+base+manifestUrl+'"')
        .replace('</head>',
        '<link rel="preload" href="'+base+font+'" as="font" type="font/woff2" crossorigin></head>');
      writeFileSync(out+'index.html',page);
      const shellFiles = [...appIcons.map(icon=>icon.url),manifestUrl,'favicon.ico',font,...files.filter(f=>f.endsWith('.css') ||
        (bundle[f].type==='chunk' && bundle[f].isEntry))];
      const version=createHash('sha256').update(page);
      for(const f of shellFiles) version.update(readFileSync(out+f));
      const sw=readFileSync('src/fast/worker.js','utf8')
        .replace('SHELL_FILES',JSON.stringify(shellFiles))
        .replace('CACHE_VERSION',version.digest('hex').slice(0,16));
      writeFileSync(out+'sw.js',account ? sw.replaceAll('ca-test6-shell-', 'ca-'+mode+'-shell-') : sw);
    }
  };
  return {
    root:optimized ? source+'/arena' : 'src/fast',base,
    publicDir:home ? false : resolve('src/fast/public'),plugins:[react(),shell,account && accountScope],
    resolve:account ? {alias:{
      '../../test/WalletButton':resolve(source+'/Wallet.jsx'),
      ...(optimized ? {'../home/chart-motion':resolve((mode === 'ver03' ? 'ver02' : source)+'/windowPoints.ts')} : {})
    }} : undefined,
    // Use the same interaction and sheet behavior as the selected UI.
    define:{'import.meta.env.MODE':JSON.stringify(ui),__FAST_HOME__:JSON.stringify(home),__TAP_PREVIEW__:'true',__FAST_PREVIEW__:'true',__FAST_WALLET_ICON__:JSON.stringify(icons.WalletIcon),
      __INLINE_ICONS__:JSON.stringify(icons)},
    build:{outDir:'../../'+out,emptyOutDir:mode==='ver02' || mode==='ver03' || mode==='ver04',target:'es2022'}
  };
});
