import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Grafik parçası sonradan yüklenir; geliştirme sunucusu ilk açılışta sayfayı yenilemesin.
  optimizeDeps: { include: ['recharts'] },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      // `/__/` Firebase giriş yardımcılarıdır (vercel.json vekili); service worker index.html vermemeli.
      workbox: { navigateFallbackDenylist: [/^\/__\//], importScripts: ['push-sw.js'] },
      manifest: {
        name: 'Sürü Asistanı',
        short_name: 'Sürü',
        description: 'Ses ve fotoğrafla sürü ve çiftlik kaydı',
        lang: 'tr',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        // TODO(05a): token'lardan gelecek; şimdilik yer tutucu
        theme_color: '#F2C230',
        background_color: '#EEF1EF',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
});
