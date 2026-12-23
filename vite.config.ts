import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { readFileSync } from 'node:fs'

// Versão do app (package.json) e identificador único de cada build: o app compara o seu com o /version.json publicado
const { version } = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string }
const BUILD = String(Date.now())

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(version), __BUILD_ID__: JSON.stringify(BUILD) },
  plugins: [
    react(),
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, build: BUILD }) })
      }
    },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icons/favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'Estudo Banestes TI',
        short_name: 'Banestes TI',
        description: 'Questões para o concurso Banestes – Analista de TI (Desenvolvimento de Sistemas)',
        lang: 'pt-BR',
        theme_color: '#0b1530',
        background_color: '#0b1530',
        display: 'standalone',
        orientation: 'portrait-primary',
        id: '/',
        start_url: '/',
        scope: '/',
        prefer_related_applications: false,
        related_applications: [{ platform: 'webapp', url: 'https://estudo-banestes-ti.netlify.app/manifest.webmanifest' }],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        // version.json: sempre buscado na rede para saber se há versão nova.
        // Jogo do Banestes (Jogo-*, rtdb-*): baixado só por quem abre o jogo, não entra no cache offline
        globIgnores: ['version.json', '**/Jogo-*.js', '**/Jogo-*.css', '**/rtdb-*.js'],
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        navigateFallbackDenylist: [/^\/\.netlify\//]
      }
    })
  ]
})
