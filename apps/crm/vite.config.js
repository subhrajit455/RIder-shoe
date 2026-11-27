import process from 'node:process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        // target: process.env.VITE_BACKEND_URL || 'http://localhost:5000',
        // target: process.env.VITE_BACKEND_URL || 'https://younora.onrender.com',
        target: process.env.VITE_BACKEND_URL || 'https://collage.vaisacademy.com/younora',
        changeOrigin: true,
      },
      '/uploads': {
        target: process.env.VITE_BACKEND_URL || 'http://localhost:5000',
        changeOrigin: true,
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});

