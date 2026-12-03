import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { googleWorkspaceResource } from './google-workspace.mjs';
import { microsoftWorkspaceProviders, microsoftWorkspaceResource } from './microsoft-workspace.mjs';
import { microsoftListResource } from './microsoft-lists.mjs';
import { httpsPublicOrigin, preonMountPath } from './public-origin.mjs';
import { WORK_MANAGEMENT_PROVIDERS } from './work-management.mjs';

const google = { prefix: 'GOOGLE', authorize: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token' };
const microsoft = { prefix: 'MICROSOFT', authorize: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize', token: 'https://login.microsoftonline.com/organizations/oauth2/v2.0/token' };
const naverWorks = { prefix: 'NAVER_WORKS', authorize: 'https://auth.worksmobile.com/oauth2/v2.0/authorize', token: 'https://auth.worksmobile.com/oauth2/v2.0/token' };
const googleIdentity = 'openid https://www.googleapis.com/auth/userinfo.email';

const providers = {
  notion: { prefix: 'NOTION', authorize: 'https://api.notion.com/v1/oauth/authorize', token: 'https://api.notion.com/v1/oauth/token' },
  graph: { ...microsoft, scope: 'offline_access Files.Read.All' },
  sharepoint: { ...microsoft, scope: 'offline_access Sites.Read.All' },
  'microsoft-lists': { ...microsoft, scope: 'offline_access Sites.Read.All' },
  'forms-workbook': { ...microsoft, scope: 'offline_access Files.Read.All' },
  ...Object.fromEntries(Object.entries(microsoftWorkspaceProviders).map(([id, config]) => [id, { ...microsoft, scope: config.scope }])),
  google: { ...google, scope: 'https://www.googleapis.com/auth/drive.readonly' },
  'google-training': { ...google, scope: googleIdentity + ' https://www.googleapis.com/auth/drive.file' },
  'google-training-comms': { ...google, scope: googleIdentity + ' https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.readonly https://www.googleapis.com/auth/calendar.events.owned' },
  gmail: { ...google, scope: 'https://www.googleapis.com/auth/gmail.readonly' },
  'google-calendar': { ...google, scope: 'https://www.googleapis.com/auth/calendar.events.readonly' },
  dropbox: { prefix: 'DROPBOX', authorize: 'https://www.dropbox.com/oauth2/authorize', token: 'https://api.dropboxapi.com/oauth2/token', scope: 'files.metadata.read files.content.read' },
  box: { prefix: 'BOX', authorize: 'https://account.box.com/api/oauth2/authorize', token: 'https://api.box.com/oauth2/token' },
  typeform: { prefix: 'TYPEFORM', authorize: 'https://api.typeform.com/oauth/authorize', token: 'https://api.typeform.com/oauth/token', scope: 'forms:read responses:read offline' },
  ...WORK_MANAGEMENT_PROVIDERS,
  'naver-works-approval': { ...naverWorks, scope: 'businessSupport.approval.read' },
  'naver-works-attendance': { ...naverWorks, scope: 'businessSupport.attendance.read' },
};
const isGoogle = provider => providers[provider]?.prefix === 'GOOGLE';
const isAtlassian = provider => providers[provider]?.family === 'atlassian';
const usesPkce = provider => isGoogle(provider) || providers[provider]?.prefix === 'MICROSOFT' || ['dropbox', 'asana'].includes(provider);
const offlineScopes = new Set(['offline_access', 'offline']);
export const trainingGoogleProviders = ['google-training', 'google-training-comms'];
export const documentProviders = Object.keys(providers).filter(provider => !trainingGoogleProviders.includes(provider));
const fail = message => Object.assign(new Error(message), { status: 409 });
const callbackSlug = provider => isAtlassian(provider) ? 'atlassian' : provider;
const callbackPath = provider => '/api/document-oauth/' + callbackSlug(provider) + '/callback';
export const documentCallbackProviders = new Set(Object.keys(providers).map(callbackSlug));

export function documentOAuthRegistration(provider, env = {}) {
  if (!Object.hasOwn(providers, provider)) return null;
  const config = providers[provider];
  let scope = config.scope;
  if (isGoogle(provider) && env.OJT_AIR_PREMIA === 'true' && !scope.includes('openid')) scope = googleIdentity + ' ' + scope;
  if (provider === 'teams' && env.OJT_TEAMS_PILOT === 'true') scope += ' ChannelMessage.Send ChannelMember.Read.All User.Read';
  if (provider === 'outlook-mail' && env.OJT_OUTLOOK_PILOT === 'true') scope += ' Mail.Send User.Read';
  return { service: config.prefix, callbackPath: preonMountPath(env) + callbackPath(provider), scope };
}

export function notionRedirectOverride(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && url.pathname === callbackPath('notion') &&
      !url.username && !url.password && !url.search && !url.hash) return url.href;
  } catch { /* No separate callback is configured. */ }
  return null;
}

export function createDocumentOAuth({ env, store, companyId, fetchImpl = fetch }) {
  const pending = new Map();
  let authorizationEpoch = 0;
  function cancelPending() { pending.clear(); authorizationEpoch++; }
  const refreshing = new Map();
  const secret = env.OAUTH_TOKEN_ENCRYPTION_KEY || env.SLACK_TOKEN_ENCRYPTION_KEY || '';
  const key = createHash('sha256').update(secret).digest();
  const microsoftTenant = env.MICROSOFT_TENANT_ID?.trim();
  const validMicrosoftTenant = !microsoftTenant || /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(microsoftTenant);
  const endpoint = (provider, type) => {
    const config = providers[provider];
    if (config.prefix !== 'MICROSOFT' || !microsoftTenant) return config[type];
    return config[type].replace('/organizations/', `/${microsoftTenant}/`);
  };
  const scopeFor = provider => {
    const scope = documentOAuthRegistration(provider, env).scope;
    if (env.OJT_AIR_PREMIA === 'true' && isGoogle(provider) && !trainingGoogleProviders.includes(provider)) {
      return googleIdentity + ' ' + scope;
    }
    return scope;
  };
  const publicOrigin = httpsPublicOrigin(env.PUBLIC_URL);
  const baseUrl = provider => {
    if (env.PUBLIC_URL) return publicOrigin;
    if (isGoogle(provider) && /^http:\/\/127\.0\.0\.1:\d+$/.test(env.GOOGLE_LOCAL_ORIGIN || '')) return env.GOOGLE_LOCAL_ORIGIN;
    if (providers[provider]?.prefix === 'MICROSOFT' && /^http:\/\/localhost:\d+$/.test(env.MICROSOFT_LOCAL_ORIGIN || '')) return env.MICROSOFT_LOCAL_ORIGIN;
    return null;
  };
  const redirect = provider => {
    if (provider === 'notion' && !env.PUBLIC_URL) {
      const override = notionRedirectOverride(env.NOTION_OAUTH_CALLBACK_URL);
      if (override) return override;
      if (/^http:\/\/localhost:\d+$/.test(env.NOTION_LOCAL_ORIGIN || '')) return new URL(documentOAuthRegistration(provider, env).callbackPath, env.NOTION_LOCAL_ORIGIN).href;
    }
    const base = baseUrl(provider);
    return base && new URL(documentOAuthRegistration(provider, env).callbackPath, base).href;
  };
  const enabled = provider => {
    const config = providers[provider];
    if (trainingGoogleProviders.includes(provider) && env.OJT_AIR_PREMIA !== 'true') return false;
    if (isGoogle(provider) && env.OJT_AIR_PREMIA === 'true' && !env.AIR_PREMIA_GOOGLE_TRAINING_EMAIL?.trim()) return false;
    if (config?.prefix === 'MICROSOFT' && !validMicrosoftTenant) return false;
    return Boolean(config?.prefix && redirect(provider) && secret.length >= 32 && env[config.prefix + '_CLIENT_ID'] && env[config.prefix + '_CLIENT_SECRET']);
  };
  function save(record, tokens) {
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', key, iv);
    const data = Buffer.concat([cipher.update(JSON.stringify(tokens)), cipher.final()]);
    store.put('documentInstalls', { ...record, sealed: Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64') });
  }
  function unseal(record) {
    const data = Buffer.from(record.sealed, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]));
  }
  async function exchange(provider, values) {
    const config = providers[provider];
    const clientId = env[config.prefix + '_CLIENT_ID'];
    const clientSecret = env[config.prefix + '_CLIENT_SECRET'];
    const notion = provider === 'notion';
    const serviceCredentials = { ...values, client_id: clientId, client_secret: clientSecret };
    const jsonExchange = notion || isAtlassian(provider);
    const response = await fetchImpl(endpoint(provider, 'token'), {
      method: 'POST',
      redirect: 'error',
      headers: notion
        ? { 'Content-Type': 'application/json', Authorization: 'Basic ' + Buffer.from(clientId + ':' + clientSecret).toString('base64'), 'Notion-Version': '2022-06-28' }
        : { 'Content-Type': jsonExchange ? 'application/json' : 'application/x-www-form-urlencoded' },
      body: jsonExchange ? JSON.stringify(notion ? values : serviceCredentials) : new URLSearchParams(serviceCredentials),
      signal: AbortSignal.timeout(12000),
    }).catch(() => { throw fail('앱 승인 서버에 연결하지 못했어요. 다시 연결해 주세요.'); });
    const data = await response.json().catch(() => null);
    if (!response.ok || typeof data?.access_token !== 'string' || !data.access_token.trim()) throw fail('앱 권한을 다시 승인해 주세요.');
    if (isGoogle(provider) && typeof data.scope === 'string') {
      const granted = new Set(data.scope.split(/\s+/).map(scope => scope === 'email' ? 'https://www.googleapis.com/auth/userinfo.email' : scope));
      if (!scopeFor(provider).split(/\s+/).every(scope => granted.has(scope))) {
        throw fail(trainingGoogleProviders.includes(provider) ? 'Google 교육 계정과 요청한 작업 권한을 승인해 주세요.' : '선택한 Google 앱의 읽기 권한을 승인해 주세요.');
      }
    }
    if (isGoogle(provider) && env.OJT_AIR_PREMIA === 'true' && values.grant_type === 'authorization_code') {
      const identity = await fetchImpl('https://openidconnect.googleapis.com/v1/userinfo', {
        headers: { Authorization: 'Bearer ' + data.access_token }, signal: AbortSignal.timeout(12000), redirect: 'error',
      }).catch(() => null);
      const user = identity?.ok && await identity.json().catch(() => null);
      if (user?.email_verified !== true || user.email?.toLowerCase() !== env.AIR_PREMIA_GOOGLE_TRAINING_EMAIL.trim().toLowerCase()) {
        throw fail('설정에 지정한 Google 교육 계정으로 다시 승인해 주세요.');
      }
    }
    if (config.prefix === 'MICROSOFT' && typeof data.scope === 'string') {
      const granted = new Set(data.scope.split(/\s+/).map(scope => scope.replace(/^https:\/\/graph\.microsoft\.com\//i, '').toLowerCase()));
      if (scopeFor(provider).split(/\s+/).filter(scope => scope !== 'offline_access').some(scope => !granted.has(scope.toLowerCase()))) throw fail(provider === 'teams' && env.OJT_TEAMS_PILOT === 'true' ? 'Teams 파일럿에 필요한 읽기·게시·멤버 확인 권한을 승인해 주세요.' : '선택한 Microsoft 앱의 읽기 권한이 승인되지 않았습니다. 해당 앱만 다시 연결해 주세요.');
    }
    if (config.scope && !isGoogle(provider) && config.prefix !== 'MICROSOFT' && typeof data.scope === 'string') {
      const granted = new Set(data.scope.split(/\s+/));
      if (scopeFor(provider).split(/\s+/).some(scope => !offlineScopes.has(scope) && !granted.has(scope))) {
        throw fail('선택한 업무앱의 읽기 권한을 승인해 주세요.');
      }
    }
    const lifetime = data.expires_in == null ? null : Number(data.expires_in);
    if (lifetime !== null && (!Number.isSafeInteger(lifetime) || lifetime < 0)) throw fail('앱 승인 정보를 확인하지 못했어요. 다시 연결해 주세요.');
    return {
      access: data.access_token,
      refresh: typeof data.refresh_token === 'string' && data.refresh_token.trim() ? data.refresh_token : undefined,
      expires: lifetime === null ? null : Date.now() + lifetime * 1000,
    };
  }
  function start(provider, sessionId) {
    if (!enabled(provider)) throw fail('서비스 운영자가 연결을 설정하는 중이에요.');
    const config = providers[provider]; const state = randomBytes(32).toString('base64url');
    for (const [id, value] of pending) if (value.expires < Date.now() || value.sessionId === sessionId && value.provider === provider) pending.delete(id);
    const verifier = randomBytes(32).toString('base64url');
    pending.set(state, { provider, sessionId, verifier, expires: Date.now() + 600000 });
    const url = new URL(endpoint(provider, 'authorize'));
    url.search = new URLSearchParams({
      client_id: env[config.prefix + '_CLIENT_ID'], redirect_uri: redirect(provider), state, response_type: 'code',
      ...(provider === 'notion' && { owner: 'user' }),
      ...(scopeFor(provider) && { scope: scopeFor(provider) }),
      ...(usesPkce(provider) && { code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') }),
      ...(isGoogle(provider) ? { access_type: 'offline', prompt: 'consent' } : {}),
      ...(provider === 'dropbox' && { token_access_type: 'offline' }),
      ...(isAtlassian(provider) && { audience: 'api.atlassian.com', prompt: 'consent' }),
    });
    return url.href;
  }
  async function finish(provider, sessionId, params) {
    const state = params.get('state'); const entry = pending.get(state);
    if (!enabled(provider) || !entry || entry.sessionId !== sessionId || entry.provider !== provider || entry.expires < Date.now()) throw fail('연결 요청이 만료됐어요.');
    pending.delete(state);
    const code = params.get('code');
    if (!code || params.has('error')) throw fail('앱 승인이 완료되지 않았어요.');
    const epoch = authorizationEpoch;
    const tokens = await exchange(provider, { grant_type: 'authorization_code', code, redirect_uri: redirect(provider), ...(usesPkce(provider) && { code_verifier: entry.verifier }) });
    if (epoch !== authorizationEpoch) throw fail('연결 해제 후 다시 승인해 주세요.');
    const id = randomBytes(18).toString('hex');
    save({ id, companyId, provider, scope: scopeFor(provider) || '' }, tokens);
    return id;
  }
  async function finishCallback(slug, sessionId, params) {
    const provider = pending.get(params.get('state'))?.provider;
    if (!provider || callbackSlug(provider) !== slug) throw fail('연결 요청이 만료됐어요.');
    return { provider, id: await finish(provider, sessionId, params) };
  }
  function installation(id) {
    const record = store.get('documentInstalls', id, companyId);
    if (!record?.sealed || record.revokedAt || !enabled(record.provider)) throw fail('업무앱을 다시 연결해 주세요.');
    return record;
  }
  async function token(id) {
    const record = installation(id); const tokens = unseal(record);
    if (!tokens.expires || tokens.expires > Date.now() + 60000) return tokens.access;
    if (!tokens.refresh) throw fail('앱 권한을 다시 승인해 주세요.');
    if (!refreshing.has(id)) {
      refreshing.set(id, exchange(record.provider, { grant_type: 'refresh_token', refresh_token: tokens.refresh })
        .then(next => { installation(id); save(record, { ...next, refresh: next.refresh || tokens.refresh }); return next.access; })
        .finally(() => refreshing.delete(id)));
    }
    return refreshing.get(id);
  }
  async function canReuse(id) {
    try {
      const record = installation(id);
      const requestedScope = scopeFor(record.provider) || '';
      const pilot = (record.provider === 'teams' && env.OJT_TEAMS_PILOT === 'true') ||
        (record.provider === 'outlook-mail' && env.OJT_OUTLOOK_PILOT === 'true');
      if (record.scope === undefined && pilot) return false;
      if (record.scope !== undefined && record.scope !== requestedScope) return false;
      return Boolean(await token(id));
    } catch {
      return false;
    }
  }
  async function graphFiles(id) {
    if (!['graph', 'forms-workbook'].includes(installation(id).provider)) throw fail('Microsoft 365 연결을 선택해 주세요.');
    const headers = { Authorization: 'Bearer ' + await token(id) };
    let next = 'https://graph.microsoft.com/v1.0/me/drive/root/children?$select=id,name,webUrl,parentReference,folder,file';
    const entries = [];
    for (let page = 0; next && page < 10; page++) {
      if (new URL(next).origin !== 'https://graph.microsoft.com') throw fail('Microsoft 자료 목록 주소를 확인해 주세요.');
      const response = await fetchImpl(next, { headers, signal: AbortSignal.timeout(12000) });
      const data = await response.json();
      if (!response.ok) throw fail('OneDrive 자료 목록을 읽을 수 없어요.');
      for (const item of data.value || []) {
        if (item.id && item.parentReference?.driveId && (item.folder || /\.(docx|xlsx|txt|csv|tsv|md|json)$/i.test(item.name))) {
          entries.push({ id: item.parentReference.driveId + ':' + item.id, name: item.name });
        }
      }
      next = data['@odata.nextLink'];
    }
    return entries;
  }
  async function notionPages(id) {
    if (installation(id).provider !== 'notion') throw fail('Notion 연결을 선택해 주세요.');
    const response = await fetchImpl('https://api.notion.com/v1/search', {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { Authorization: 'Bearer ' + await token(id), 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      body: JSON.stringify({ filter: { property: 'object', value: 'page' }, page_size: 100 }),
    });
    if (!response.ok) throw fail('Notion에서 앱에 공유한 페이지를 확인해 주세요.');
    const data = await response.json();
    return (data.results || []).filter(page => page.object === 'page' && !page.archived && !page.in_trash
      && /^[a-f0-9-]{36}$/i.test(page.id || '')).map(page => {
      const title = Object.values(page.properties || {}).find(property => property.type === 'title')?.title || [];
      return { id: documentResource('notion', page.id), name: title.map(span => span.plain_text || span.text?.content || '').join('') || '제목 없는 페이지' };
    });
  }
  return { enabled, start, finish, finishCallback, provider: id => installation(id).provider, token, canReuse, graphFiles, notionPages, cancelPending };
}

export function documentResource(provider, value) {
  const raw = String(value || '').trim();
  if (provider === 'microsoft-lists') return microsoftListResource(raw).id;
  if (microsoftWorkspaceProviders[provider]) return microsoftWorkspaceResource(provider, raw);
  if (provider === 'gmail' || provider === 'google-calendar') return googleWorkspaceResource(provider, raw);
  if (provider === 'notion') {
    const pageId = '[a-f0-9]{32}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}';
    if (new RegExp('^(?:' + pageId + ')$', 'i').test(raw)) return raw.replaceAll('-', '').toLowerCase();
    try {
      const url = new URL(raw);
      const notionHost = url.hostname === 'app.notion.com' || /(^|\.)(notion\.so|notion\.site)$/.test(url.hostname);
      if (url.protocol === 'https:' && notionHost && !url.username && !url.password) {
        const slug = url.pathname.split('/').filter(Boolean).at(-1) || '';
        const id = slug.match(new RegExp('(?:^|-)(' + pageId + ')$', 'i'))?.[1];
        if (id) return id.replaceAll('-', '').toLowerCase();
      }
    } catch { /* Invalid Notion link. */ }
    throw fail('Notion에서 복사한 페이지 링크 또는 페이지 ID를 입력해 주세요.');
  }
  if (['graph', 'sharepoint', 'forms-workbook'].includes(provider) && /^[\w!.\-]+:[\w!.\-]+$/.test(raw)) return raw;
  if (provider === 'dropbox' && /^id:[\w-]{4,180}$/.test(raw)) return raw;
  if (provider === 'box' && /^(file|folder):\d+$/.test(raw)) return raw;
  if (provider === 'typeform' && /^[A-Za-z0-9_-]{3,100}$/.test(raw)) return raw;
  if (provider === 'google') {
    const url = raw.startsWith('https://') ? new URL(raw) : null;
    if (url && !['drive.google.com', 'docs.google.com'].includes(url.hostname)) throw fail('Google Drive 링크를 입력해 주세요.');
    const id = url ? url.pathname.match(/\/(?:d|folders)\/([\w-]+)/)?.[1] || url.searchParams.get('id') : raw;
    if (/^[\w-]{10,180}$/.test(id || '')) return id;
  }
  throw fail(provider === 'graph' ? 'Microsoft 365 자료의 DRIVE_ID:ITEM_ID를 입력해 주세요.' : '지원하는 페이지 또는 파일 링크를 입력해 주세요.');
}
