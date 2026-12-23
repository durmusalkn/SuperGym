import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

// Tarayıcıdaki deneme sürümünün (npm run build:deneme) sayfa açıklaması.
const denemeSayfasi = {
  name: 'deneme-sayfasi',
  transformIndexHtml: {
    order: 'post',
    handler: (html) =>
      html.replaceAll(' crossorigin', '').replace(
        '<title>SuperGym</title>',
        `<title>SuperGym deneme</title>
    <meta name="claude:search" content="SuperGym antrenman takip uygulamasının tarayıcıda çalışan deneme sürümü. Set, kilo ve tekrar girilir; takvim, ilerleme, hareket listesi ve programlar görülür. Açık şeftali zeminli, kartlardan oluşan bir telefon arayüzü. Workout tracker, gym log." />`,
      ),
  },
}

export default defineConfig(({ mode }) => ({
  plugins: [tailwindcss(), mode === 'deneme' && denemeSayfasi],
  // Deneme sürümü herhangi bir adresin altından açılabilir.
  base: mode === 'deneme' ? './' : '/',
  build: {
    // Go sunucusu core/dist klasörünü uygulamanın içine gömer.
    outDir: mode === 'deneme' ? 'deneme-dist' : '../core/dist',
    emptyOutDir: true,
  },
  server: {
    // `npm run dev` sırasında API isteklerini Go sunucusuna yönlendir.
    // changeOrigin: Go sunucusu yalnızca kendi adresine gelen istekleri kabul eder.
    proxy: { '/api': { target: 'http://127.0.0.1:8080', changeOrigin: true } },
  },
}))
