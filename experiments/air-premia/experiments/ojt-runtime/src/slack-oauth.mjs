import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { httpsPublicOrigin, preonMountPath } from './public-origin.mjs';

const botScopes = 'groups:read,groups:history,chat:write';
const userScopes = 'groups:read,groups:write.invites';
export const slackOAuthRegistration = {
  service: 'SLACK', callbackPath: '/api/slack/oauth/callback', scope: botScopes, userScopes,
  eventsPath: '/api/webhooks/slack',
};
const error = (message, status = 409) => Object.assign(new Error(message), { status });

export function createSlackOAuth({ env, store, companyId, fetchImpl = fetch }) {
  const pending = new Map();
  const approvedUserScopes = env.OJT_AIR_PREMIA === 'true' && env.AIR_PREMIA_SLACK_AUTO_CHANNEL === 'true'
    ? userScopes + ',groups:write' : userScopes;
  let authorizationEpoch = 0;
  function cancelPending() { pending.clear(); authorizationEpoch++; }
  const publicOrigin = httpsPublicOrigin(env.PUBLIC_URL);
  const configured = Boolean(publicOrigin && env.SLACK_CLIENT_ID && env.SLACK_CLIENT_SECRET && env.SLACK_SIGNING_SECRET &&
    env.SLACK_TOKEN_ENCRYPTION_KEY?.length >= 32 && (env.OJT_AIR_PREMIA_REAL !== 'true' || /^T[A-Z0-9]+$/.test(env.AIR_PREMIA_SLACK_TEAM_ID || '')));
  const key = createHash('sha256').update(env.SLACK_TOKEN_ENCRYPTION_KEY || '').digest();
  const redirectUri = configured ? new URL(preonMountPath(env) + slackOAuthRegistration.callbackPath, publicOrigin).href : '';
  function seal(value) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const encrypted = Buffer.concat([cipher.update(JSON.stringify(value)), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
  }
  function credentials(id) {
    const record = store.get('slackInstalls', id, companyId);
    if (!configured || !record?.sealed || record.revokedAt) return null;
    const bytes = Buffer.from(record.sealed, 'base64');
    const decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12));
    decipher.setAuthTag(bytes.subarray(12, 28));
    return JSON.parse(Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]));
  }
  async function call(method, { token, query, form } = {}) {
    const url = new URL('https://slack.com/api/' + method);
    if (query) url.search = new URLSearchParams(query);
    const response = await fetchImpl(url, {
      method: form ? 'POST' : 'GET',
      headers: { ...(token && { Authorization: 'Bearer ' + token }), ...(form && { 'Content-Type': 'application/x-www-form-urlencoded' }) },
      body: form ? new URLSearchParams(form) : undefined,
      signal: AbortSignal.timeout(12000),
    });
    const data = await response.json();
    if (!response.ok || !data.ok) {
      const code = /^[a-z_]+$/.test(data.error || '') ? data.error : 'unavailable';
      throw Object.assign(error('Slack 연결을 확인해 주세요 (' + code + ').'), { slackCode: code });
    }
    return data;
  }
  function start(sessionId) {
    if (!configured) throw error('서비스 운영자가 Slack 연결을 설정하는 중이에요.');
    for (const [state, entry] of pending) {
      if (entry.expires < Date.now() || entry.sessionId === sessionId) pending.delete(state);
    }
    const state = randomBytes(32).toString('base64url');
    pending.set(state, { sessionId, expires: Date.now() + 600000 });
    const url = new URL('https://slack.com/oauth/v2/authorize');
    url.search = new URLSearchParams({ client_id: env.SLACK_CLIENT_ID, scope: botScopes, user_scope: approvedUserScopes, redirect_uri: redirectUri, state });
    return url.href;
  }
  async function finish(sessionId, params) {
    const state = params.get('state');
    const entry = pending.get(state);
    if (!entry || entry.sessionId !== sessionId || entry.expires < Date.now()) throw error('연결 요청이 만료됐어요. Slack 연결을 다시 눌러 주세요.');
    pending.delete(state);
    if (params.has('error') || !params.get('code')) throw error('Slack 승인이 완료되지 않았어요.');
    const epoch = authorizationEpoch;
    const data = await call('oauth.v2.access', { form: { client_id: env.SLACK_CLIENT_ID, client_secret: env.SLACK_CLIENT_SECRET, redirect_uri: redirectUri, code: params.get('code') } });
    if (epoch !== authorizationEpoch) throw error('연결 해제 후 Slack을 다시 승인해 주세요.');
    if (!data.team?.id || !data.access_token || !data.authed_user?.access_token || !data.bot_user_id || data.is_enterprise_install || data.refresh_token || data.authed_user.refresh_token) {
      throw error('이 배포에는 워크스페이스 단위의 일반 Slack 토큰이 필요해요.');
    }
    if (env.AIR_PREMIA_SLACK_TEAM_ID && data.team.id !== env.AIR_PREMIA_SLACK_TEAM_ID) {
      throw error('등록된 교육용 Slack 워크스페이스를 승인해 주세요.');
    }
    const granted = new Set(String(data.scope || '').split(','));
    if (botScopes.split(',').some(scope => !granted.has(scope))) throw error('비공개 채널 읽기와 게시 권한을 승인해 주세요.');
    if (typeof data.authed_user.scope === 'string') {
      const userGranted = new Set(data.authed_user.scope.split(','));
      if (approvedUserScopes.split(',').some(scope => !userGranted.has(scope))) throw error('비공개 교육 채널의 연결 권한을 승인해 주세요.');
    }
    const id = randomBytes(18).toString('hex');
    store.put('slackInstalls', { id, companyId, teamId: data.team.id, teamName: data.team.name, sealed: seal({ bot: data.access_token, user: data.authed_user.access_token, botId: data.bot_user_id, installerId: data.authed_user.id }) });
    return id;
  }
  const eligible = c => c?.is_private && c.is_member && !c.is_archived && !c.is_shared && !c.is_ext_shared && !c.is_org_shared && !c.is_pending_ext_shared;
  async function channels(id) {
    const install = store.get('slackInstalls', id, companyId);
    const auth = credentials(id);
    if (!auth) throw error('Slack 연결을 다시 시작해 주세요.', 404);
    const result = [];
    let cursor = '';
    do {
      const page = await call('conversations.list', { token: auth.user, query: { types: 'private_channel', exclude_archived: 'true', limit: '200', cursor } });
      result.push(...(page.channels || []).filter(eligible).map(({ id, name }) => ({ id, name })));
      cursor = page.response_metadata?.next_cursor;
    } while (cursor);
    return { workspace: install.teamName, channels: result };
  }
  async function select(id, channelId) {
    const install = store.get('slackInstalls', id, companyId);
    const auth = credentials(id);
    if (!auth || !/^[CG][A-Z0-9]+$/.test(channelId || '')) throw error('비공개 채널을 선택해 주세요.', 400);
    const { channel } = await call('conversations.info', { token: auth.user, query: { channel: channelId } });
    if (!eligible(channel)) throw error('참여 중인 비공개 교육 채널을 선택해 주세요.');
    const readBotChannel = () => call('conversations.info', { token: auth.bot, query: { channel: channelId } });
    let existing;
    try { existing = await readBotChannel(); }
    catch (err) { if (err.slackCode !== 'channel_not_found' && err.slackCode !== 'not_in_channel') throw err; }
    if (!existing?.channel?.is_member) {
      try { await call('conversations.invite', { token: auth.user, form: { channel: channelId, users: auth.botId } }); }
      catch (err) { if (err.slackCode !== 'already_in_channel') throw err; }
    }
    const verified = await readBotChannel();
    if (!eligible(verified.channel)) throw error('Slack에서 봇의 비공개 채널 참여를 확인하지 못했어요.');
    await call('conversations.history', { token: auth.bot, query: { channel: channelId, limit: '1' } });
    if (!credentials(id)) throw error('Slack 연결을 다시 시작해 주세요.', 404);
    const previous = store.list('connections', companyId).find(c => c.status !== 'revoked' && c.provider === 'slack' &&
      c.slackInstallId && c.slackTeamId === install.teamId && c.trainingResourceId === channelId);
    const connection = store.put('connections', {
      ...previous, id: previous?.id || randomBytes(18).toString('hex'), companyId, provider: 'slack', status: 'active',
      name: (install.teamName || 'Slack') + ' / #' + channel.name, slackTeamId: install.teamId, slackInstallId: id,
      resourceIds: [...new Set([...(previous?.resourceIds || []), channelId])], trainingResourceId: channelId,
      approved: { read: true, transform: true, ai: true, disclose: true }, observerIds: previous?.observerIds || [],
    });
    const old = store.get('capabilities', connection.id, companyId);
    const scoped = { resourceId: channelId, sourceRead: true, practiceRead: true, post: true, postVerification: 'oauth_scope_and_membership', handoff: connection.handoffVerifiedResourceId === channelId };
    store.put('capabilities', { ...old, ...scoped, id: connection.id, companyId, connectionId: connection.id, verifiedAt: new Date().toISOString(), resources: [...(old?.resources || []).filter(r => r.resourceId !== channelId), scoped] });
    return connection;
  }
  async function canReuse(id) {
    try {
      const install = store.get('slackInstalls', id, companyId);
      const auth = credentials(id);
      if (!install || !auth?.bot) return false;
      const proof = await call('auth.test', { token: auth.bot });
      return proof.team_id === install.teamId && proof.user_id === auth.botId;
    } catch {
      return false;
    }
  }
  async function createTrainingChannel(id, name, learner, knownChannel) {
    const install = store.get('slackInstalls', id, companyId);
    const auth = credentials(id);
    if (env.OJT_AIR_PREMIA !== 'true' || env.AIR_PREMIA_SLACK_AUTO_CHANNEL !== 'true' || !auth ||
      install?.teamId !== env.AIR_PREMIA_SLACK_TEAM_ID || !/^[UW][A-Z0-9]{2,30}$/.test(learner || '') || learner !== env.AIR_PREMIA_SLACK_LEARNER_ID ||
      learner === auth.installerId || !/^preon-ap-[a-f0-9]{16}$/.test(name)) throw error('교육 워크스페이스와 입사자 설정을 확인해 주세요.');
    let channel;
    try {
      channel = knownChannel || (await call('conversations.create', { token: auth.user, form: { name, is_private: 'true' } })).channel?.id;
    } catch (err) {
      if (err.slackCode !== 'name_taken') throw err;
      channel = (await channels(id)).find(candidate => candidate.name === name)?.id;
    }
    if (!/^[CG][A-Z0-9]+$/.test(channel || '')) throw error('이전 생성 요청을 확인한 뒤 다시 시도해 주세요.');
    const proof = await call('conversations.info', { token: auth.user, query: { channel } });
    if (!eligible(proof.channel) || proof.channel.name !== name || proof.channel.creator !== auth.installerId) {
      throw error('이 연결로 생성한 비공개 교육 채널만 사용할 수 있어요.');
    }
    try { await call('conversations.invite', { token: auth.user, form: { channel, users: learner } }); }
    catch (err) { if (err.slackCode !== 'already_in_channel') throw err; }
    const connection = await select(id, channel);
    return store.put('connections', { ...connection, observerIds: [...new Set([...connection.observerIds, auth.installerId])] });
  }
  return { configured, start, finish, channels, select, canReuse, cancelPending, createTrainingChannel, token: id => credentials(id)?.bot };
}
