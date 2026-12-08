import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const webRoot = fileURLToPath(new URL('./', import.meta.url));
const workspaceRoot = fileURLToPath(new URL('../../', import.meta.url));

export default defineConfig(({ mode }) => {
  const { API_PROXY_TARGET = 'http://127.0.0.1:3000' } = {
    ...loadEnv(mode, workspaceRoot, 'API_PROXY_TARGET'),
    ...loadEnv(mode, webRoot, 'API_PROXY_TARGET'),
  };

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      proxy: {
        '/api': { target: API_PROXY_TARGET, changeOrigin: true },
        '/socket.io': { target: API_PROXY_TARGET, changeOrigin: true, ws: true },
      },
    },
    preview: { port: 5173, strictPort: true },
  };
});
