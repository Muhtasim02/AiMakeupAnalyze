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
  const { default: fs } = await import('node:fs');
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

  const resolvePublicBaseUrl = (req: import('express').Request) => {
    const protoHeader = req.headers['x-forwarded-proto'];
    const proto = typeof protoHeader === 'string' ? protoHeader.split(',')[0].trim() : req.protocol || 'https';
    const host = req.get('host');
    if (host && !host.includes('127.0.0.1') && !host.includes('localhost')) {
      return `${proto}://${host}`;
    }
    return (
      process.env.SHARED_APP_URL ||
      process.env.APP_URL ||
      'https://ais-pre-snb6di7xbia2hh6ntzrdw6-688994685670.asia-southeast1.run.app'
    ).replace(/\/+$/, '');
  };

  const injectSearchConsoleMeta = (html: string, baseUrl: string) => {
    let out = html.replace(
      /https:\/\/ais-pre-snb6di7xbia2hh6ntzrdw6-688994685670\.asia-southeast1\.run\.app/g,
      baseUrl
    );
    const rawToken = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    if (rawToken) {
      const cleanToken = rawToken.replace(/^google/, '').replace(/\.html$/, '').replace(/[^a-zA-Z0-9_-]/g, '');
      if (cleanToken && !out.includes('name="google-site-verification"')) {
        out = out.replace(
          '</head>',
          `  <meta name="google-site-verification" content="${cleanToken}" />\n  </head>`
        );
      }
    }
    return out;
  };

  // Search Engine Indexing & Google Search Console Verification Routes
  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /auth/\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolvePublicBaseUrl(req);
    const today = new Date().toISOString().split('T')[0];
    res.type('application/xml').send(
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${baseUrl}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n  <url>\n    <loc>${baseUrl}/?view=products</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>\n`
    );
  });

  app.get('/google1f7e2f4816c2ac74.html', (_req, res) => {
    return res.type('text/html').send('google-site-verification: google1f7e2f4816c2ac74.html');
  });

  app.get(/^\/google([a-zA-Z0-9_-]+)\.html$/, (req, res, next) => {
    const configured = (process.env.GOOGLE_SITE_VERIFICATION || '').trim();
    if (!configured) return next();
    const requestedFile = req.path.replace(/^\//, '');
    const expectedFile = configured.endsWith('.html')
      ? configured
      : configured.startsWith('google')
      ? `${configured}.html`
      : `google${configured}.html`;
    if (requestedFile === expectedFile) {
      return res.type('text/html').send(`google-site-verification: ${expectedFile}`);
    }
    return next();
  });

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

    if (process.env.GOOGLE_SITE_VERIFICATION) {
      app.get(['/', '/index.html'], async (req, res, next) => {
        try {
          const rawHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
          const transformed = await vite.transformIndexHtml(
            req.originalUrl,
            injectSearchConsoleMeta(rawHtml, resolvePublicBaseUrl(req))
          );
          return res.status(200).set({ 'Content-Type': 'text/html' }).send(transformed);
        } catch (err) {
          return next(err);
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      const indexPath = path.resolve(distPath, 'index.html');
      const rawHtml = fs.readFileSync(indexPath, 'utf-8');
      return res.status(200).set({ 'Content-Type': 'text/html' }).send(
        injectSearchConsoleMeta(rawHtml, resolvePublicBaseUrl(req))
      );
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
