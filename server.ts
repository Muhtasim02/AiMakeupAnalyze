import { spawn } from 'node:child_process';

const isTsxActive = process.execArgv.some((arg) => arg.includes('tsx')) || process.env.TSX_SPAWNED === '1';

if (!isTsxActive) {
  // Self-bootstrap with tsx loader when invoked via standard 'node server.ts'
  const child = spawn(
    process.execPath,
    ['--import', 'tsx', ...process.argv.slice(1)],
    {
      stdio: 'inherit',
      env: { ...process.env, TSX_SPAWNED: '1' },
    }
  );
  child.on('exit', (code) => {
    process.exit(code ?? 0);
  });
} else {
  startAppServer();
}

async function startAppServer() {
  const { default: dotenv } = await import('dotenv');
  dotenv.config();

  const { default: express } = await import('express');
  const { default: cors } = await import('cors');
  const { default: path } = await import('node:path');
  const { fileURLToPath } = await import('node:url');

  const { default: apiRouter } = await import('./src/server/routes/index.ts');
  const { AuthController } = await import('./src/server/controllers/authController.ts');
  const { errorHandler } = await import('./src/server/middleware/auth.ts');
  const { checkDatabaseConnection } = await import('./src/server/config/db.ts');

  const __filename = fileURLToPath(import.meta.url);
  const __dirname = path.dirname(__filename);

  const app = express();
  const PORT = Number(process.env.PORT) || 3000;
  const isProduction = process.env.NODE_ENV === 'production';

  // Core Middlewares (Support base64 image uploads up to 20MB)
  app.use(cors());
  app.use(express.json({ limit: '20mb' }));
  app.use(express.urlencoded({ limit: '20mb', extended: true }));

  // Google OAuth Popup Callback (must be mounted before Vite SPA middleware)
  app.get(['/auth/google/callback', '/auth/google/callback/'], AuthController.handleGoogleCallback);

  // Mount API Router
  app.use('/api', apiRouter);

  // Global Error Handler
  app.use(errorHandler);

  // Static asset routes for direct reliable image delivery
  app.use('/images', express.static(path.resolve(__dirname, 'public/images')));
  app.use('/src/assets/images', (req, res, next) => {
    if ('import' in req.query || 'url' in req.query) return next();
    return express.static(path.resolve(__dirname, 'src/assets/images'))(req, res, next);
  });
  app.use('/public/images', express.static(path.resolve(__dirname, 'public/images')));

  // Vite Integration (Dev mode) or Static Dist (Production mode)
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });

    // Prevent Vite 8 @vite/client from opening failing HMR WebSockets behind Cloud Run / iframe proxies
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) return next();
        const patched = result.code.replace(
          'transport.connect(createHMRHandler(handleMessage));',
          '/* HMR WebSocket disabled in iframe/Cloud Run preview */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        return res.send(patched);
      } catch {
        return next();
      }
    });

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  // Cloud Run requires listening on PORT immediately
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[AI MakeupMatch Server] Running at http://0.0.0.0:${PORT} (ENV: ${process.env.NODE_ENV || 'development'})`);

    // Verify Database connection asynchronously without blocking container startup
    checkDatabaseConnection()
      .then((dbStatus) => {
        if (dbStatus.connected) {
          console.log(`[Database]: ${dbStatus.message} (Version: ${dbStatus.version})`);
        } else {
          console.warn(`[Database Notice]: ${dbStatus.message}`);
        }
      })
      .catch((err) => {
        console.warn(`[Database Warning]: ${err?.message || err}`);
      });
  });
}
