import { defineConfig } from 'vitest/config';

// Testes da API (server/**) contra um MySQL ou TiDB local e descartável:
// TEST_DATABASE_URL=mysql://root@127.0.0.1:3307/glam_teste npm run test:api
export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/**/*.test.ts'],
    globals: false,
    globalSetup: ['./server/test/global-setup.ts'],
    setupFiles: ['./server/test/setup.ts'],
    // Um arquivo por vez: todos dividem o mesmo banco de teste.
    fileParallelism: false,
    // Fuso bem longe de São Paulo e do UTC: pega conta de data que dependa do fuso da máquina.
    env: { TZ: 'Pacific/Kiritimati' },
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
