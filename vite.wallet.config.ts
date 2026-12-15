import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Keep the wallet SDK out of the main site. Both wallet previews use the same app.
const previewEntry: Plugin = {
  name: 'wallet-tap-preview',
  transformIndexHtml: {
    order: 'pre',
    handler: html => html.replace('./main.tsx', './preview.ts').replace('Wallet test', 'Prediction preview'),
  },
  generateBundle() {
    this.emitFile({ type:'asset', fileName:'icon.png', source:readFileSync('test/public/icon.png') });
  },
};

export default defineConfig(({ mode }) => {
  const preview = mode === 'test2';
  const base = preview ? '/test2/' : '/test/';
  return {
    root: 'test',
    base,
    define: { __FAST_PREVIEW__: 'false', __TAP_PREVIEW__: JSON.stringify(preview) },
    plugins: [react(), preview && previewEntry],
    // The test-only TON manifest points to /test/ and should stay there.
    publicDir: preview ? false : 'public',
    build: { outDir: '../dist' + base, emptyOutDir: !preview, target: 'es2022' },
  };
});
