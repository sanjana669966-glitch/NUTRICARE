import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');

  return {
    plugins: [react()],
    // Root deployment by default (Vercel/Netlify). Set VITE_BASE_PATH only for sub-path hosting.
    base: env.VITE_BASE_PATH || '/',
    server: {
      port: 5173,
      host: true,
      open: false,
    },
    preview: {
      port: 4173,
      host: true,
    },
    build: {
      outDir: 'dist',
      target: 'es2020',
      cssCodeSplit: true,
      chunkSizeWarningLimit: 800,
      // No manualChunks: dynamic imports for Firebase, OCR and PDF stay lazy-loaded.
    },
  };
});
