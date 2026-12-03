import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export const notionCallbackPath = '/api/document-oauth/notion/callback';
const validState = /^[A-Za-z0-9_-]{43}$/;

export function createNotionCallbackRelay(adminPort) {
  if (!Number.isInteger(adminPort) || adminPort < 1 || adminPort > 65535) throw new Error('관리자 포트를 확인해 주세요.');
  return createServer((req, res) => {
    const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' };
    if (req.method !== 'GET' || !req.url?.startsWith(notionCallbackPath + '?') || req.url.length > 2500) {
      res.writeHead(404, headers);
      return res.end();
    }
    const request = new URL(req.url, 'http://127.0.0.1');
    const state = request.searchParams.get('state');
    const code = request.searchParams.get('code');
    const error = request.searchParams.get('error');
    if (!validState.test(state || '') || ((code ? 1 : 0) + (error ? 1 : 0) !== 1) || (code || error).length > 2048) {
      res.writeHead(400, headers);
      return res.end();
    }
    const local = new URL(notionCallbackPath, `http://127.0.0.1:${adminPort}`);
    local.searchParams.set('state', state);
    local.searchParams.set(code ? 'code' : 'error', code || error);
    res.writeHead(303, { ...headers, Location: local.href });
    res.end();
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const relayPort = Number(process.argv[2] || 5190);
  const adminPort = Number(process.argv[3] || 5189);
  createNotionCallbackRelay(adminPort).listen(relayPort, '127.0.0.1', () => console.log(`Notion callback relay · 127.0.0.1:${relayPort}`));
}
