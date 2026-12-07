/// <reference types='vitest' />
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/status/__tests__/setup.ts'],
    include: [
      'src/status/**/*.test.{ts,tsx}',
      'src/components/PhysicsLab/**/*.test.{ts,tsx}',
      'src/components/**/*.test.{ts,tsx}',
      'src/admin/edu/**/*.test.{ts,tsx}',
      'src/services/**/*.test.{ts,tsx}',
      'src/utils/**/*.test.{ts,tsx}',
    ],
    coverage: {
      provider: 'c8',
      reporter: ['text', 'json', 'html'],
    },
  },
});
