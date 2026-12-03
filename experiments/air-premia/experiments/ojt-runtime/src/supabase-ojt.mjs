function configUrl(value) {
  const url = new URL(value);
  const local = ['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname);
  if ((url.protocol !== 'https:' && !(local && url.protocol === 'http:')) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error('OJT_SUPABASE_URL에는 전용 프로젝트의 HTTPS 주소를 설정해 주세요.');
  }
  return url.origin;
}

const fail = (status, message) => Object.assign(new Error(message), { status });

export function createOjtSupabase(env, fetchImpl = fetch) {
  const { OJT_SUPABASE_URL: url, OJT_SUPABASE_PUBLISHABLE_KEY: key, OJT_SUPABASE_STORAGE_KEY: storageKey, OJT_SUPABASE_BUCKET: bucket } = env;
  if (!url && !key && !storageKey && !bucket) return null;
  if (!url || !key || Boolean(storageKey) !== Boolean(bucket) || (bucket && !/^[a-z0-9][a-z0-9-]{1,62}$/.test(bucket))) throw new Error('OJT 전용 Supabase 인증·저장소 설정을 확인해 주세요.');
  const base = configUrl(url);
  const auth = async (path, payload, accessToken) => {
    const headers = { apikey: key };
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    if (payload) headers['Content-Type'] = 'application/json';
    let response;
    try { response = await fetchImpl(`${base}/auth/v1/${path}`, { method: payload ? 'POST' : 'GET', headers, body: payload && JSON.stringify(payload), signal: AbortSignal.timeout(8000) }); }
    catch { throw fail(502, '로그인 서비스에 연결하지 못했어요.'); }
    return response;
  };
  const isAdmin = (user, companyId) => user?.app_metadata?.ojt_role === 'company_admin' && user.app_metadata.ojt_company_id === companyId;
  const learnerIdentity = (user, companyId) => {
    const metadata = user?.app_metadata;
    if (metadata?.ojt_role !== 'learner' || metadata.ojt_company_id !== companyId || typeof user.id !== 'string') return null;
    const slack = /^[UW][A-Z0-9]{2,30}$/.test(metadata.ojt_slack_user_id || '') ? metadata.ojt_slack_user_id : '';
    const teams = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(metadata.ojt_teams_user_id || '') ? metadata.ojt_teams_user_id.toLowerCase() : '';
    const email = Number.isFinite(Date.parse(user.email_confirmed_at)) && typeof user.email === 'string' ? user.email.trim().toLowerCase() : '';
    return slack || teams || email ? { subject: user.id, slack, teams, email } : null;
  };
  const objectUrl = (companyId, id) => `${base}/storage/v1/object/${encodeURIComponent(bucket)}/${encodeURIComponent(companyId)}/${id}`;
  const storage = async (companyId, id, options = {}) => {
    let response;
    const path = objectUrl(companyId, id).replace('/object/', options.method === 'POST' ? '/object/' : '/object/authenticated/');
    try { response = await fetchImpl(path, { ...options, headers: { apikey: storageKey, Authorization: `Bearer ${storageKey}`, ...options.headers }, signal: AbortSignal.timeout(10000) }); }
    catch { throw fail(502, '비공개 교육 파일 저장소에 연결하지 못했어요.'); }
    if (!response.ok) throw fail(response.status === 404 ? 404 : 502, '비공개 교육 파일을 처리하지 못했어요.');
    return response;
  };
  return {
    storageEnabled: Boolean(bucket),
    async sendCode(email) {
      const response = await auth('otp', { email, create_user: false });
      if (response.status >= 500) throw fail(502, '인증 메일 서비스에 연결하지 못했어요.');
      // Do not disclose whether an email is registered.
    },
    async verify(email, token, companyId) {
      const response = await auth('verify', { email, token, type: 'email' });
      if (response.status >= 500) throw fail(502, '인증 서비스에 연결하지 못했어요.');
      if (!response.ok) return null;
      const data = await response.json();
      if (!isAdmin(data.user, companyId) || !data.access_token || !(data.expires_in > 0)) return null;
      return { accessToken: data.access_token, expires: Date.now() + Math.min(data.expires_in, 28800) * 1000 };
    },
    async allowed(accessToken, companyId) {
      const response = await auth('user', null, accessToken);
      if (response.status >= 500) throw fail(502, '인증 서비스에 연결하지 못했어요.');
      return response.ok && isAdmin(await response.json(), companyId);
    },
    async verifyLearner(email, token, companyId) {
      const response = await auth('verify', { email, token, type: 'email' });
      if (response.status >= 500) throw fail(502, '인증 서비스에 연결하지 못했어요.');
      if (!response.ok) return null;
      const data = await response.json();
      const identity = learnerIdentity(data.user, companyId);
      if (!identity || !data.access_token || !(data.expires_in > 0)) return null;
      return { identity, accessToken: data.access_token, expires: Date.now() + Math.min(data.expires_in, 28800) * 1000 };
    },
    async currentLearner(accessToken, companyId) {
      const response = await auth('user', null, accessToken);
      if (response.status >= 500) throw fail(502, '인증 서비스에 연결하지 못했어요.');
      return response.ok ? learnerIdentity(await response.json(), companyId) : null;
    },
    async upload(companyId, id, content, type) { await storage(companyId, id, { method: 'POST', body: content, headers: { 'Content-Type': type, 'x-upsert': 'false' } }); },
    async download(companyId, id) { return storage(companyId, id); },
  };
}
