import { defineConfig } from 'vite';
import { networkApi } from './server/network-api.js';

export default defineConfig({
  base: './',
  plugins: [networkApi()],
  server: {
    fs: { deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/.data/**', '**/*.sqlite*'] },
  },
});
