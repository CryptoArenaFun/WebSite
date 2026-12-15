import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Build independently so / and /test* keep their original dependency graph and asset hashes.
export default defineConfig({
  root: 'src/theme',
  base: '/theme/',
  publicDir: false,
  plugins: [react()],
  build: { outDir: '../../dist/theme', emptyOutDir: false },
});
