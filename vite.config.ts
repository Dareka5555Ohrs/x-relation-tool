import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  server: { host: true, port: 5173, allowedHosts: true },
  // react-force-graph-2d が依存する force-graph は CSS を import しており、
  // Vite の事前バンドル(esbuild)では処理できず白画面になる。そのため最適化から外し、
  // Vite の通常変換（CSS 含む）で配信する。
  optimizeDeps: {
    exclude: ['react-force-graph-2d', 'force-graph'],
  },
});
