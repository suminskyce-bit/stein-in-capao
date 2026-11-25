// Build alternativo: Three.js vem da CDN (import map) e as fontes do Google Fonts.
// Usado para publicar o jogo como página do Claude, onde só o código do jogo vai junto.
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const empty = fileURLToPath(new URL('./build/empty.css', import.meta.url));
const THREE_CDN = 'https://cdn.jsdelivr.net/npm/three@0.187.0';

export default defineConfig({
  base: './',
  resolve: {
    alias: [{ find: /^@fontsource\/.*\.css$/, replacement: empty }],
  },
  build: {
    outDir: 'dist-artifact',
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { external: (id) => id === 'three' || id.startsWith('three/') },
  },
  plugins: [
    {
      name: 'cdn-three',
      transformIndexHtml: () => [
        {
          tag: 'script',
          attrs: { type: 'importmap' },
          children: JSON.stringify({ imports: { three: `${THREE_CDN}/build/three.module.js`, 'three/examples/jsm/': `${THREE_CDN}/examples/jsm/` } }),
          injectTo: 'head-prepend',
        },
        { tag: 'link', attrs: { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' }, injectTo: 'head' },
        { tag: 'link', attrs: { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Lilita+One&family=Nunito:wght@600;700;800&display=swap' }, injectTo: 'head' },
      ],
    },
  ],
});
