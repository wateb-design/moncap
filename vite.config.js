import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'icon-180.png'],
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,woff2}'] },
      manifest: {
        id: '/',
        name: 'MonCap',
        short_name: 'MonCap',
        description: 'Combien puis-je dépenser quand je ne sais pas quand l’argent rentrera ?',
        lang: 'fr',
        start_url: '/',
        display: 'standalone',
        background_color: '#1b2478',
        theme_color: '#1b2478',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
  // Pas de police intégrée au CSS : la politique de contenu n'accepte que des fichiers du site.
  build: { assetsInlineLimit: 0 },
  test: { environment: 'node' },
});
