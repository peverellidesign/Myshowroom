import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Mount the same /api/preview handler used in production on the dev server.
function previewApi() {
  return {
    name: 'morethere-preview-api',
    async configureServer(server) {
      const { handlePreview, handlePreviewImage, handleWhere, handleContext, handlePlace, handlePlaces, handleTowns, handleSuggest, handleForYou, handleUpdates, handlePlacePhoto, handleSpot } = await import('./preview.mjs');
      server.middlewares.use('/api/spot', (req, res) => handleSpot(req, res));
      server.middlewares.use('/api/placephoto', (req, res) => handlePlacePhoto(req, res));
      server.middlewares.use('/api/foryou', (req, res) => handleForYou(req, res));
      server.middlewares.use('/api/updates', (req, res) => handleUpdates(req, res));
      // Connect strips the mount path; the handler only reads the query string.
      server.middlewares.use('/api/where', (req, res) => handleWhere(req, res));
      server.middlewares.use('/api/places', (req, res) => handlePlaces(req, res));
      server.middlewares.use('/api/towns', (req, res) => handleTowns(req, res));
      server.middlewares.use('/api/suggest', (req, res) => handleSuggest(req, res));
      server.middlewares.use('/api/place', (req, res) => handlePlace(req, res));
      server.middlewares.use('/api/context', (req, res) => handleContext(req, res));
      const { handlePush } = await import('./push.mjs'); server.middlewares.use('/api/push', (req, res) => handlePush(req, res));
      const { handleDigest, handleDigestStatus } = await import('./digest.mjs');
      server.middlewares.use('/api/digest', (req, res) => (req.method === 'POST' ? handleDigest(req, res) : handleDigestStatus(req, res)));
      const { handleFacts } = await import('./facts.mjs'); server.middlewares.use('/api/facts', (req, res) => handleFacts(req, res));
      server.middlewares.use('/api/preview-image', (req, res) => handlePreviewImage(req, res));
      server.middlewares.use('/api/preview', (req, res) => handlePreview(req, res));
    },
  };
}

// Open the connection to Supabase while the app is still loading.
function preconnectSupabase() {
  return {
    name: 'morethere-preconnect',
    transformIndexHtml(html) {
      const url = (process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
      if (!/^https?:\/\//.test(url)) return html;
      return html.replace('</head>', `    <link rel="preconnect" href="${url}" crossorigin />\n    <link rel="dns-prefetch" href="${url}" />\n  </head>`);
    },
  };
}

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), 'VITE_'));
  return {
    plugins: [react(), previewApi(), preconnectSupabase()],
    server: { host: '0.0.0.0', port: 5173 },
    optimizeDeps: { include: ['maplibre-gl/dist/maplibre-gl-csp'] }, // the streets, ready before the first city is opened
    preview: { host: '0.0.0.0', port: 4173 },
  };
});
