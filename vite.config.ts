/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Só o CSS da home é processado, para os testes lerem a animação com ?raw.
    css: { include: [/HomePage\.css/] },
  },
});
