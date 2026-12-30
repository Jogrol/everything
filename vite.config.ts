import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vitest/config'
import { VitePWA } from 'vite-plugin-pwa'
import { apps, type AppId } from './apps.ts'

const root = (path: string) => fileURLToPath(new URL(path, import.meta.url))
const alias = { '@shared': root('./shared') }

// `--mode boodschappen` bouwt die ene app; `--mode start` de pagina op het hoofdadres.
export default defineConfig(({ mode }) => {
  if (mode === 'start') {
    return { root: root('./start'), publicDir: false, build: { outDir: root('./dist'), emptyOutDir: true } }
  }
  if (!(mode in apps)) return { resolve: { alias }, test: { include: ['tests/**/*.test.ts'] } }

  const id = mode as AppId
  const app = apps[id]
  const base = `/${id}/`
  return {
    root: root(`./apps/${id}`),
    base,
    envDir: root('.'),
    resolve: { alias },
    build: { outDir: root(`./dist/${id}`), emptyOutDir: true, assetsInlineLimit: 0 },
    plugins: [
      vue(),
      VitePWA({
        registerType: 'autoUpdate',
        manifest: {
          id: base,
          name: app.name,
          short_name: app.name,
          description: app.description,
          lang: 'nl',
          start_url: base,
          scope: base,
          display: 'standalone',
          orientation: 'portrait',
          background_color: app.background,
          theme_color: app.background,
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
          shortcuts: app.shortcuts.map((s) => ({ ...s, icons: [{ src: 'icon-192.png', sizes: '192x192' }] })),
        },
        workbox: {
          navigateFallback: `${base}index.html`,
          globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
          globIgnores: ['**/*-{vietnamese,cyrillic,cyrillic-ext,greek,greek-ext}-*'],
          cleanupOutdatedCaches: true,
          runtimeCaching: [
            {
              // Receptfoto's van andere sites, zodat ze ook zonder bereik zichtbaar zijn
              urlPattern: ({ request, sameOrigin }) => request.destination === 'image' && !sameOrigin,
              handler: 'StaleWhileRevalidate',
              options: { cacheName: `${id}-fotos`, expiration: { maxEntries: 80 }, cacheableResponse: { statuses: [0, 200] } },
            },
          ],
        },
      }),
    ],
  }
})
