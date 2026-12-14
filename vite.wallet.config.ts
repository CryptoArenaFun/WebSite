import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// A second build keeps all wallet dependencies out of the existing site's chunks.
export default defineConfig({
  root: 'test',
  base: '/test/',
  plugins: [react()],
  build: { outDir: '../dist/test', emptyOutDir: true, target: 'es2022' },
});
