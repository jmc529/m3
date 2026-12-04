import { copyFileSync, cpSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vitest/config'

const root = dirname(fileURLToPath(import.meta.url))

const copyExtensionFiles = () => ({
  name: 'copy-extension-files',
  apply: 'build',
  closeBundle() {
    const outDir = resolve(root, 'dist')
    mkdirSync(outDir, { recursive: true })
    copyFileSync(
      resolve(root, 'manifest.json'),
      resolve(outDir, 'manifest.json'),
    )
    cpSync(resolve(root, 'resources'), resolve(outDir, 'resources'), {
      recursive: true,
    })
  },
})

export default defineConfig({
  root,
  appType: 'mpa',
  plugins: [svelte(), copyExtensionFiles()],
  publicDir: false,
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        background: resolve(root, 'background/background.html'),
        player: resolve(root, 'popup/player.html'),
        options: resolve(root, 'options/options.html'),
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
})
