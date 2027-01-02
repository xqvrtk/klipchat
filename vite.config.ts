import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

function localTtsDevPlugin(): Plugin {
  return {
    name: 'klipchat-local-tts-dev',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), '');
      if (env.ELEVENLABS_API_KEY && !process.env.ELEVENLABS_API_KEY) {
        process.env.ELEVENLABS_API_KEY = env.ELEVENLABS_API_KEY;
      }
      server.middlewares.use('/api/tts', async (req, res, next) => {
        try {
          const mod = await import('./api/tts');
          await mod.default(req, res);
        } catch (err) {
          next(err as Error);
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localTtsDevPlugin()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
  },
});
