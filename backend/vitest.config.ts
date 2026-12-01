import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
    globals: false,
    clearMocks: true,
    // Variables seguras de prueba para que los tests corran en CI sin archivo .env local
    env: {
      NODE_ENV: 'test',
      PORT: '4000',
      CORS_ORIGIN: 'http://localhost:5173',
      FRONTEND_URL: 'http://localhost:5173',
      DATABASE_URL: 'postgresql://postgres:postgres@localhost:5433/horizon_test?schema=public',
      JWT_SECRET: 'test-only-jwt-secret-key-with-at-least-32-chars',
      JWT_EXPIRES_IN: '1h',
    },
  },
});
