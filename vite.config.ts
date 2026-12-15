// SPDX-License-Identifier: GPL-3.0-or-later
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages sirve el proyecto en /lab/
export default defineConfig({
  base: '/lab/',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Circuito Vivo Lab',
        short_name: 'CV Lab',
        description: 'Diseño y simulación de automatismos eléctricos cableados',
        lang: 'es',
        theme_color: '#1d3557',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/lab/',
        scope: '/lab/',
        icons: [{ src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,json}'] },
    }),
  ],
})
