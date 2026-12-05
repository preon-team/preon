import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseEnv } from 'node:util';
import { previewPublicUrl, startIntegratedOjtPreview, syntheticNotionCode } from './preon-integration-fixture.mjs';
import { createApp } from '../src/server.mjs';
import { httpsPublicOrigin } from '../src/public-origin.mjs';
import { buildApp } from '../../../apps/api/dist/app.js';

const web = new URL('../../../apps/web/', import.meta.url);
const require = createRequire(new URL('package.json', web));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const port = process.argv[2] || '5481';
if (!/^\d{4,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error('Invalid PreOn preview port.');
const previewOrigin = 'http://127.0.0.1:' + port;
const localOrigins = new Set([previewOrigin, 'http://localhost:' + port]);
const removeLocalSecure = cookie => cookie.replace(/; Secure(?=;|$)/i, '');
const live = process.argv.includes('--live-ojt');
const localAdmin = process.argv.includes('--local-admin');
const liveEnv = live ? parseEnv(await readFile(new URL('../.env.air-premia.local', import.meta.url), 'utf8')) : null;
const publicOrigin = live ? (liveEnv.PUBLIC_URL && httpsPublicOrigin(liveEnv.PUBLIC_URL)) : previewPublicUrl;
if (liveEnv?.PUBLIC_URL && !publicOrigin) throw new Error('PUBLIC_URL must be an HTTPS origin.');
if (localAdmin && (!live || publicOrigin || !liveEnv.ADMIN_PASSWORD || liveEnv.OJT_SUPABASE_URL || liveEnv.OJT_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('Local password setup requires loopback-only live mode and a configured administrator password.');
}
if (live && !localAdmin && (!liveEnv.OJT_SUPABASE_URL || !liveEnv.OJT_SUPABASE_PUBLISHABLE_KEY)) {
  throw new Error('Configure the isolated training Supabase project before starting live OJT.');
}
const ojt = live ? await startLiveOjt() : await startIntegratedOjtPreview();
const coreApi = buildApp({ preonEnv: 'local' });
async function startLiveOjt() {
  const app = await createApp({ env: { ...liveEnv, HOST: '127.0.0.1', PORT: port,
    COMPANY_ID: 'air-premia-training', OJT_PREON_EMBEDDED: 'true', OJT_AIR_PREMIA: 'true', OJT_AIR_PREMIA_REAL: 'true',
    DATABASE_PATH: fileURLToPath(new URL('../.local/air-premia-training.sqlite', import.meta.url)),
    GOOGLE_LOCAL_ORIGIN: previewOrigin, JIRA_SERVICE_MANAGEMENT_LOCAL_ORIGIN: previewOrigin,
    OJT_LOCAL_MVP: String(localAdmin) } });
  try {
    const address = await app.start(0);
    return { origin: 'http://127.0.0.1:' + address.port, close: () => app.close() };
  } catch (error) { await app.close(); throw error; }
}
let core;
let closing;
const close = () => closing ??= Promise.allSettled([core?.close(), coreApi.close(), ojt.close()]);
try {
  const target = await coreApi.listen({ host: '127.0.0.1', port: 0 });
  process.env.VITE_PREON_EMBEDDED_OJT = 'true';
  process.env.VITE_PREON_OJT_SIMULATED = String(!live);
  core = await createServer({
    root: fileURLToPath(web),
    cacheDir: live ? 'node_modules/.vite-preon-live-ojt' : 'node_modules/.vite-preon-combined',
    plugins: live ? [] : [{
      name: 'preon-local-ojt-preview',
      configureServer(server) {
        server.middlewares.use('/ojt-runtime/demo/session', async (request, response) => {
          const role = request.url === '/admin' ? 'admin' : request.url === '/learner' ? 'learner' : null;
          const origin = 'http://' + request.headers.host;
          const headers = { 'Cache-Control': 'no-store' };
          if (!role || request.method !== 'POST' || !localOrigins.has(origin) || request.headers.origin !== origin) {
            response.writeHead(403, headers).end();
            return;
          }
          try {
            const cookies = await ojt.openSession(role, request.headers.cookie, previewOrigin);
            if (cookies.length) headers['Set-Cookie'] = cookies;
            response.writeHead(204, headers).end();
          } catch {
            response.writeHead(503, headers).end();
          }
        });
        server.middlewares.use((request, response, next) => {
          const url = new URL(request.url || '/', previewOrigin);
          if (url.pathname !== '/ojt-runtime/demo/notion-consent') return next();
          const state = url.searchParams.get('state') || '';
          if (request.method !== 'GET' || !/^[\w-]{43}$/.test(state)) {
            response.writeHead(400).end();
            return;
          }
          const callback = '/ojt-runtime/api/document-oauth/notion/callback?state=' + state;
          response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
            'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'" });
          response.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Notion 모의 권한 승인</title><style>body{font:16px system-ui;background:#f5f7fa;color:#172133}main{max-width:380px;margin:12vh auto;padding:32px;background:white;border-radius:20px}a{display:inline-block;margin-right:16px;padding:10px;color:#174c9e}</style><main><h1>Notion 모의 권한 승인</h1><p>합성 교육 페이지 1개를 읽도록 승인합니다.</p><a href="${callback}&amp;code=${syntheticNotionCode}">승인</a><a href="${callback}&amp;error=access_denied">취소</a></main></html>`);
        });
      },
    }],
    server: {
      host: '127.0.0.1',
      port: Number(port),
      strictPort: true,
      ...(live && publicOrigin ? { allowedHosts: [new URL(publicOrigin).hostname] } : {}),
      proxy: {
        '/api': { target },
        '^/ojt-runtime/(?:api|assets)/': {
          target: ojt.origin,
          rewrite: path => path.slice('/ojt-runtime'.length),
          configure(proxy) {
            proxy.on('proxyReq', (outgoing, request) => {
              if (publicOrigin) outgoing.setHeader('Host', new URL(publicOrigin).host);
              if (!live && localOrigins.has(request.headers.origin)) {
                outgoing.setHeader('Origin', previewPublicUrl);
              }
            });
            proxy.on('proxyRes', response => {
              const cookies = response.headers['set-cookie'];
              if (!live && cookies) response.headers['set-cookie'] = cookies.map(removeLocalSecure);
            });
          },
        },
      },
    },
  });
  await core.listen();
  console.log(`PreOn preview ${previewOrigin}/; OJT preview ${ojt.origin}`);
  if (process.platform === 'win32' && process.argv.includes('--open')) {
    execFile('rundll32.exe', ['url.dll,FileProtocolHandler', (live && publicOrigin ? publicOrigin : previewOrigin) + '/'], { windowsHide: true }, error => {
      if (error) console.error(`Open ${previewOrigin}/ in your browser.`);
    });
  }
} catch (error) {
  await close();
  throw error;
}
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => void close());
}
