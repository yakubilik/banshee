import { defineConfig } from 'vite';

// BASE_PATH lets one build run under a sub-path (GitHub Pages serves the repo
// at /banshee/); Vercel and local dev use the default '/'.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        hauntedHouse: 'haunted-house/index.html'
      }
    }
  }
});
