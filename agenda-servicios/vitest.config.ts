import { defineConfig } from 'vitest/config';
import { loadEnv } from 'vite';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unidad',
          include: ['src/**/*.test.ts'],
          environment: 'node',
          // Otra zona horaria a propósito: el código debe usar America/Bogota sin depender del equipo.
          env: { TZ: 'Europe/Madrid' },
        },
      },
      {
        test: {
          name: 'bd',
          include: ['tests/bd/**/*.test.ts'],
          environment: 'node',
          fileParallelism: false,
          testTimeout: 30_000,
          hookTimeout: 30_000,
          // Proyecto en la nube: llaves de .env.local y conexión directa SUPABASE_TEST_DB_URL.
          env: loadEnv('test', process.cwd(), ['VITE_SUPABASE_', 'SUPABASE_TEST_']),
        },
      },
    ],
  },
});
