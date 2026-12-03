import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  build: {
    lib: {
      entry: resolve(__dirname, 'src/index.ts'),
      name: 'Banshee',
      fileName: 'banshee',
      formats: ['es', 'iife']
    },
    minify: false
  },
  test: {
    // Default environment is node; use // @vitest-environment jsdom at the top of files that need DOM
    include: ['test/**/*.test.ts'],
    // We could use environmentMatchGlobs, but per-file comment is more explicit
    // environmentMatchGlobs: [['test/**/*.dom.test.ts', 'jsdom']]
  }
});