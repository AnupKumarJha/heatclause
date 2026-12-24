import { resolve } from 'node:path';
import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  plugins: [preact()],
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    rollupOptions: {
      input: {
        index: resolve(import.meta.dirname, 'index.html'),
        rules: resolve(import.meta.dirname, 'rules.html'),
        proof: resolve(import.meta.dirname, 'proof.html'),
        sources: resolve(import.meta.dirname, 'sources.html'),
      },
    },
  },
  test: { include: ['tests/**/*.test.ts'], environment: 'node', pool: 'threads', maxWorkers: 2 },
} as import('vite').UserConfig);
