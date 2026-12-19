/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// API local (npm run dev:api). O proxy fica na forma de objeto e sem changeOrigin: na forma de texto o
// Vite liga changeOrigin sozinho, o Host vira 127.0.0.1:3001 e a API, que confere a origem pelo Host do
// navegador, recusa todo POST e DELETE com 403.
const API_LOCAL = 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': { target: API_LOCAL } } },
  preview: { proxy: { '/api': { target: API_LOCAL } } },
  test: {
    globals: true,
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['./src/test/setup.ts'],
    // As regras de horário seguem São Paulo; os testes rodam no mesmo fuso em qualquer máquina.
    env: { TZ: 'America/Sao_Paulo' },
    // Só o CSS da home é processado, para os testes lerem a animação com ?raw.
    css: { include: [/HomePage\.css/] },
  },
});
