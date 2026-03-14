import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    port: 5000,
    host: '0.0.0.0',
    allowedHosts: true,
  },
  optimizeDeps: {
    include: ['cubejs'],
  },
  build: {
    commonjsOptions: {
      include: [/cubejs/, /node_modules/],
    },
  },
});
