import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** Runs the API inside the local web server, so one command starts everything. */
const localApi: Plugin = {
  name: 'local-api',
  apply: 'serve',
  async configureServer(server) {
    const file = fileURLToPath(new URL('../api/src/dev/local.ts', import.meta.url));
    const loaded = server.ssrLoadModule(file);
    server.middlewares.use('/api', async (request, response, next) => {
      try {
        await (await loaded).answer(request, response);
      } catch (error) {
        next(error);
      }
    });
  },
};

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react(), localApi],
  // Small files would otherwise become data addresses, which the site's security rules block.
  build: { assetsInlineLimit: 0 },
});
