import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, loadEnv} from 'vite';

export default defineConfig(({mode}) => {
  const env = loadEnv(mode, '.', '');
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'skip-prebuilt-dist-transform',
        enforce: 'pre',
        resolveId(id, _importer, options) {
          if (!options?.scan && id.startsWith('/assets/') && id.includes('-dist/')) {
            return { id, external: true };
          }
        },
      },
      {
        name: 'static-dist-css-server',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const rawUrl = req.url || '';
            const urlPath = rawUrl.split('?')[0];

            // Serve built CSS files directly with text/css to prevent Vite from converting them into JS HMR modules
            if (urlPath.startsWith('/assets/') && urlPath.endsWith('.css')) {
              const filePath = path.resolve(__dirname, '.' + urlPath);
              if (fs.existsSync(filePath)) {
                res.writeHead(200, {
                  'Content-Type': 'text/css; charset=utf-8',
                  'Cache-Control': 'no-cache',
                });
                return fs.createReadStream(filePath).pipe(res);
              }
            }

            // Serve standalone static JS scripts directly to avoid Vite import-analysis parsing conflicts on dynamic URL imports
            if (urlPath.startsWith('/assets/') && urlPath.endsWith('.js')) {
              const filePath = path.resolve(__dirname, '.' + urlPath);
              if (fs.existsSync(filePath)) {
                res.writeHead(200, {
                  'Content-Type': 'application/javascript; charset=utf-8',
                  'Cache-Control': 'no-cache',
                });
                return fs.createReadStream(filePath).pipe(res);
              }
            }
            next();
          });
        },
      },
      {
        name: 'auth-api-handler',
        configureServer(server) {
          server.middlewares.use(async (req, res, next) => {
            const rawUrl = req.url || '';
            const urlPath = rawUrl.split('?')[0];
            if (urlPath.startsWith('/api')) {
              try {
                const { handleCanonicalAuth } = await import('./api/auth.js');
                await handleCanonicalAuth(req, res);
              } catch (err: any) {
                console.error('[AuthAPI Middleware Error]', err);
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ success: false, error: { message: err?.message || 'Server error' } }));
              }
              return;
            }
            next();
          });
        },
      },
      {
        name: 'trailing-slash-redirect',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            // Only redirect GET and HEAD navigation requests
            if (req.method !== 'GET' && req.method !== 'HEAD') {
              return next();
            }

            const rawUrl = req.url || '';
            const urlPath = rawUrl.split('?')[0];

            // Ignore internal Vite requests, API routes, or paths with extensions
            if (
              !urlPath ||
              urlPath.startsWith('/@') ||
              urlPath.startsWith('/__') ||
              urlPath.startsWith('/api') ||
              urlPath.includes('.') ||
              urlPath.endsWith('/')
            ) {
              return next();
            }

            // Rewrite dynamic route segments on localhost
            if (
              (urlPath === '/teacher/quiz' ||
                urlPath.startsWith('/teacher/quiz/') ||
                urlPath === '/teacher/proctoring' ||
                urlPath.startsWith('/teacher/proctoring/')) &&
              !urlPath.endsWith('.html')
            ) {
              req.url = '/teacher/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }
            if ((urlPath === '/quiz' || urlPath.startsWith('/quiz/')) && !urlPath.endsWith('.html')) {
              req.url = '/quiz/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }
            if (urlPath.startsWith('/edu/teacher/class/') && !urlPath.endsWith('.html')) {
              req.url = '/edu/teacher/class/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }
            if (urlPath.startsWith('/edu/class/') && !urlPath.endsWith('.html')) {
              req.url = '/edu/class/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }
            // Rewrite timetable dynamic routes: /edu/timetable/<id>/...
            if (urlPath.startsWith('/edu/timetable/') && !urlPath.endsWith('.html')) {
              req.url = '/edu/timetable/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }
            // Rewrite admin timetable routes
            if (urlPath.startsWith('/admin/edu/timetable/') && !urlPath.endsWith('.html')) {
              req.url = '/edu/timetable/index.html' + (rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '');
              return next();
            }

            // Only redirect recognized directory-based routes
            const KNOWN_DIRECTORIES = [
              '/edu',
              '/edu/teacher',
              '/edu/teacher/class',
              '/edu/teacher/exam',
              '/edu/class',
              '/edu/timetable',
              '/edu/timtable',
              '/psychology',
              '/admin',
              '/auth',
              '/chat',
              '/games',
              '/media',
              '/utils',
              '/morse',
              '/privacy',
              '/beta'
            ];

            const isKnownDir = KNOWN_DIRECTORIES.some(
              dir => urlPath === dir || urlPath.startsWith(`${dir}/`)
            );

            if (isKnownDir) {
              const query = rawUrl.includes('?') ? rawUrl.slice(rawUrl.indexOf('?')) : '';
              res.writeHead(301, { Location: `${urlPath}/${query}` });
              res.end();
              return;
            }

            next();
          });
        },
      },
    ],
    define: {
      'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
      proxy: {
        '/api': {
          target: 'https://nd-puce.vercel.app',
          changeOrigin: true,
        },
      },
    },
    build: {
      outDir: 'assets/mw-dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'src/miniworld/main.tsx')
        },
        output: {
          entryFileNames: 'bundle.js',
          assetFileNames: 'style.[ext]'
        }
      }
    }
  };
});
