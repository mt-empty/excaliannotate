import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
  server: {
    host: true,
    port: 5173,
    // The browser only needs to reach this server; it passes API calls on
    proxy: {
      '/api': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
    },
    hmr: {
      clientPort: 5173,
    },
    watch: {
      usePolling: true,
    },
  },
});
