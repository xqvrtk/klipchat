import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { createTtsMiddleware } from './server/ttsMiddleware';

function klipchatTtsPlugin(env: Record<string, string>): Plugin {
  const middleware = createTtsMiddleware({ ...process.env, ...env });
  return {
    name: 'klipchat-tts-proxy',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [react(), tailwindcss(), klipchatTtsPlugin(env)],
    server: {
      port: 5173,
      host: true,
    },
    build: {
      target: 'es2022',
    },
  };
});
