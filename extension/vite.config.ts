import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function copyStaticFiles() {
  return {
    name: 'copy-extension-static',
    closeBundle() {
      const dist = path.join(__dirname, 'dist');
      fs.mkdirSync(dist, { recursive: true });
      fs.copyFileSync(path.join(__dirname, 'manifest.json'), path.join(dist, 'manifest.json'));
      fs.copyFileSync(path.join(__dirname, 'popup.html'), path.join(dist, 'popup.html'));
    }
  };
}

export default defineConfig({
  plugins: [copyStaticFiles()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        background: path.resolve(__dirname, 'src/background.ts'),
        content: path.resolve(__dirname, 'src/content.ts'),
        popup: path.resolve(__dirname, 'src/popup.ts')
      },
      output: {
        entryFileNames: '[name].js',
        format: 'es'
      }
    }
  },
  test: {
    include: ['src/**/*.test.ts']
  }
});
