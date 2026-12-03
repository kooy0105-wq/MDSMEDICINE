import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // GitHub Pages 하위 경로(/MDSMEDICINE/) 및 로컬 WebView 모두에서 에셋 404 방지
  base: './',
  build: {
    outDir: 'dist',
    assetsInlineLimit: 0, // 큰 Animated WebP 파일이 깨지지 않고 dist에 그대로 복사되도록 보장
  },
});
