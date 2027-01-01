import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createAskStreamEvents, handleAskRequest, validateAskInput } from './shared/askHandler.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const isProd = process.env.NODE_ENV === 'production';
  const port = Number(process.env.PORT) || 3000;

  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/ask', async (req, res) => {
    const wantsStream =
      req.body?.stream === true || String(req.headers.accept || '').includes('text/event-stream');

    if (wantsStream) {
      const check = validateAskInput(req.body, process.env.GEMINI_API_KEY);
      if (!check.ok) {
        res.setHeader('Cache-Control', 'no-store');
        res.status(check.result.status).json(check.result.body);
        return;
      }
      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      await createAskStreamEvents(req.body, process.env.GEMINI_API_KEY, (payload) => {
        if (!res.writableEnded) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      });
      if (!res.writableEnded) {
        res.end();
      }
      return;
    }

    const result = await handleAskRequest(req.body, process.env.GEMINI_API_KEY);
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.status).json(result.body);
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/.*/, (_req, res) => {
      const indexPath = path.resolve(distDir, 'index.html');
      if (fs.existsSync(indexPath) && indexPath.startsWith(distDir + path.sep)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build belum tersedia.');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Catatan BAB server running on http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
