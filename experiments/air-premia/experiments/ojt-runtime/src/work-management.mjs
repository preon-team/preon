import { createHash } from 'node:crypto';

const atlassian = { family: 'atlassian', authorize: 'https://auth.atlassian.com/authorize', token: 'https://auth.atlassian.com/oauth/token' };
export const WORK_MANAGEMENT_PROVIDERS = Object.freeze({
  jira: { ...atlassian, prefix: 'JIRA', name: 'Jira', scope: 'read:jira-work offline_access' },
  'jira-service-management': { ...atlassian, prefix: 'JIRA_SERVICE_MANAGEMENT', name: 'Jira Service Management', scope: 'read:servicedesk-request read:jira-work offline_access' },
  confluence: { ...atlassian, prefix: 'CONFLUENCE', name: 'Confluence', scope: 'read:page:confluence offline_access' },
  asana: { prefix: 'ASANA', name: 'Asana', authorize: 'https://app.asana.com/-/oauth_authorize', token: 'https://app.asana.com/-/oauth_token', scope: 'tasks:read stories:read' },
});
const jiraService = 'jira-service-management';
const cloudId = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const issueKey = /^[A-Z][A-Z0-9_]{0,79}-[1-9]\d{0,19}$/;
const numericId = /^[1-9]\d{0,39}$/;
const atlassianHost = /^[a-z0-9][a-z0-9-]*\.atlassian\.net$/;
const maxPages = 20;
const unsuccessfulJiraOutcomes = new Set([
  'canceled', 'cancelled', 'declined', 'rejected', 'denied', 'duplicate', 'cannot reproduce', 'wont do', 'wont fix',
  'not done', 'not a bug', 'deferred', '취소', '반려', '거절', '중복', '보류', '미완료', '재현 불가',
]);
const jiraOutcome = value => typeof value === 'string' ? value.toLowerCase().trim().replace(/['’]/g, '').replace(/[-_\s]+/g, ' ') : '';
const fail = (message, code = 'WORK_MANAGEMENT_RESOURCE') => Object.assign(new Error(message), { status: 409, code });
const toEpoch = value => {
  const time = typeof value === 'number' ? value : Date.parse(value);
  const epoch = new Date(time).getTime();
  return Number.isFinite(epoch) ? epoch : null;
};
const withinPeriod = (value, period) => {
  if (!period) return true;
  const at = toEpoch(value);
  return at !== null && (period.from == null || at >= period.from) && (period.until == null || at < period.until);
};
const versionOf = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const scopes = provider => WORK_MANAGEMENT_PROVIDERS[provider]?.scope.split(' ').filter(scope => scope !== 'offline_access') || [];

function httpsUrl(value) {
  if (typeof value !== 'string' || value.length > 1500) return null;
  const url = URL.parse(value);
  return url?.protocol === 'https:' && !url.username && !url.password && !url.port ? url : null;
}

function asanaId(value, kind) {
  const input = String(value || '').trim();
  if (numericId.test(input)) return input;
  const url = httpsUrl(input);
  if (url?.hostname !== 'app.asana.com') return null;
  if (kind === 'project') {
    return /^\/1\/\d+\/project\/([1-9]\d{0,39})(?:\/(?:list|board|timeline|overview|calendar|dashboard|workflow))?\/?$/.exec(url.pathname)?.[1]
      || /^\/0\/([1-9]\d{0,39})(?:\/(?:list|board|timeline|overview|calendar|dashboard))?\/?$/.exec(url.pathname)?.[1];
  }
  return /^\/1\/\d+\/(?:project\/\d+\/)?task\/([1-9]\d{0,39})(?:\/comment\/\d+)?\/?$/.exec(url.pathname)?.[1]
    || /^\/0\/\d+\/([1-9]\d{0,39})(?:\/f)?\/?$/.exec(url.pathname)?.[1];
}

function atlassianItem(provider, url) {
  if (provider === 'confluence') {
    return /^\/wiki\/(?:spaces\/[^/]+\/pages|pages)\/([1-9]\d{0,39})(?:\/[^/]+)?\/?$/.exec(url.pathname)?.[1]
      || (url.pathname === '/wiki/pages/viewpage.action' && numericId.test(url.searchParams.get('pageId') || '') ? url.searchParams.get('pageId') : null);
  }
  return (/^\/browse\/([^/]+)\/?$/.exec(url.pathname)
    || /^\/jira\/servicedesk\/projects\/[^/]+\/(?:queues\/(?:custom\/)?\d+\/)?issue\/([^/]+)\/?$/.exec(url.pathname)
    || (provider === jiraService && /^\/servicedesk\/customer\/portal\/\d+\/([^/]+)\/?$/.exec(url.pathname)))?.[1];
}

export function workManagementResource(provider, value) {
  if (!Object.hasOwn(WORK_MANAGEMENT_PROVIDERS, provider)) throw fail('지원하는 업무앱을 선택해 주세요.');
  if (provider === 'asana') {
    const id = asanaId(value, 'task');
    if (id) return id;
  } else {
    const parts = String(value || '').trim().split(':');
    const [site, key] = parts;
    if (parts.length === 2 && cloudId.test(site) && (provider === 'confluence' ? numericId : issueKey).test(key || '')) {
      return site.toLowerCase() + ':' + key;
    }
  }
  throw fail(WORK_MANAGEMENT_PROVIDERS[provider].name + '에서 열 수 있는 업무 또는 페이지 링크를 선택해 주세요.');
}

function adfText(value) {
  if (typeof value === 'string') return value;
  if (!value || typeof value !== 'object') return '';
  if (value.type === 'text') return value.text || '';
  if (value.type === 'hardBreak') return '\n';
  const content = Array.isArray(value.content) ? value.content.map(adfText) : [];
  return ['paragraph', 'heading', 'tableCell', 'tableHeader', 'codeBlock'].includes(value.type) ? content.join('') + '\n' : content.join('');
}

function htmlText(value) {
  if (typeof value !== 'string') return '';
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return value.replace(/<(script|style)(?:\s[^>]*)?>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/(?:p|h[1-6]|div|li|tr|td)>|<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(#(?:x[a-f\d]+|\d+)|[a-z]+);/gi, (encoded, name) => {
      if (name[0] !== '#') return Object.hasOwn(entities, name.toLowerCase()) ? entities[name.toLowerCase()] : encoded;
      const points = /^#x/i.test(name) ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1));
      return points > 0 && points <= 0x10ffff && !(points >= 0xd800 && points <= 0xdfff) ? String.fromCodePoint(points) : encoded;
    }).trim();
}

export function createWorkManagement({ fetchImpl = fetch } = {}) {
  async function get(base, path, token, query) {
    const url = new URL(base + path);
    if (query) url.search = new URLSearchParams(query);
    let response;
    try {
      response = await fetchImpl(url.href, { headers: { Authorization: 'Bearer ' + token, Accept: 'application/json' },
        method: 'GET', redirect: 'error', signal: AbortSignal.timeout(15000) });
    } catch {
      throw fail('업무앱 API에 연결하지 못했어요.', 'WORK_MANAGEMENT_NETWORK');
    }
    if (!response.ok) throw fail(response.status === 429 ? '업무앱 호출 한도를 기다린 후 다시 시도해 주세요.' : '업무앱에서 선택한 자료를 읽을 수 없어요. 연결 권한과 위치를 확인해 주세요.', 'WORK_MANAGEMENT_HTTP_' + response.status);
    return await response.json().catch(() => { throw fail('업무앱 응답 형식을 확인해 주세요.', 'WORK_MANAGEMENT_RESPONSE'); });
  }

  async function sites(provider, token) {
    if (!Object.hasOwn(WORK_MANAGEMENT_PROVIDERS, provider) || provider === 'asana') return [];
    const data = await get('https://api.atlassian.com', '/oauth/token/accessible-resources', token);
    if (!Array.isArray(data) || data.some(site => !site || typeof site.id !== 'string' || !site.id ||
        !httpsUrl(site.url) || !Array.isArray(site.scopes) || site.scopes.some(scope => typeof scope !== 'string'))) {
      throw fail('Atlassian에서 승인한 사이트 목록을 확인할 수 없어요.', 'WORK_MANAGEMENT_RESPONSE');
    }
    const required = scopes(provider);
    return data.flatMap(site => {
      const url = httpsUrl(site.url);
      return atlassianHost.test(url.hostname) && cloudId.test(site.id)
        && required.every(scope => site.scopes.includes(scope)) ? [{ id: site.id.toLowerCase(), url: url.origin, name: site.name || url.hostname }] : [];
    });
  }

  async function resolve(provider, token, value, container) {
    if (provider === 'asana') return workManagementResource(provider, value);
    const input = String(value || '').trim();
    const url = httpsUrl(input);
    if (!url && input.includes(':')) return workManagementResource(provider, input);
    const siteUrl = url || httpsUrl(container);
    const item = url ? atlassianItem(provider, url) : input;
    const selectedId = !url && cloudId.test(container || '') ? container.toLowerCase() : null;
    if ((!selectedId && (!siteUrl || !atlassianHost.test(siteUrl.hostname))) || !(provider === 'confluence' ? numericId : issueKey).test(item || '')) {
      throw fail('승인한 Atlassian 사이트의 업무 또는 문서 링크를 입력해 주세요.');
    }
    const site = (await sites(provider, token)).find(entry => selectedId ? entry.id === selectedId : entry.url === siteUrl.origin);
    if (!site) throw fail('업무앱에서 이 사이트의 읽기 권한을 승인해 주세요.', 'WORK_MANAGEMENT_SCOPE');
    return workManagementResource(provider, site.id + ':' + item);
  }

  const jiraBase = site => 'https://api.atlassian.com/ex/jira/' + site.id;
  const wikiBase = site => 'https://api.atlassian.com/ex/confluence/' + site.id;
  const asanaBase = 'https://app.asana.com/api/1.0';

  async function list(provider, token, container) {
    if (provider === 'asana') {
      const project = asanaId(container, 'project');
      if (!project) throw fail('업무 목록을 보려면 Asana 프로젝트 링크를 입력해 주세요.');
      const data = await get(asanaBase, '/projects/' + project + '/tasks', token, { limit: '50', opt_fields: 'gid,name' });
      return (data.data || []).filter(row => numericId.test(row.gid || '')).map(row => ({ id: row.gid, name: row.name || row.gid }));
    }
    const candidates = await sites(provider, token);
    const origin = httpsUrl(container)?.origin;
    const site = container ? candidates.find(entry => entry.url === origin || entry.id === container) : candidates.length === 1 ? candidates[0] : null;
    if (!site) throw fail('자료 목록을 보려면 승인한 Atlassian 사이트를 선택해 주세요.');
    if (provider === 'confluence') {
      const data = await get(wikiBase(site), '/wiki/api/v2/pages', token, { limit: '50', status: 'current', sort: '-modified-date' });
      return (data.results || []).filter(row => numericId.test(row.id || '')).map(row => ({ id: site.id + ':' + row.id, name: row.title || row.id }));
    }
    if (provider === jiraService) {
      const data = await get(jiraBase(site), '/rest/servicedeskapi/request', token, { limit: '50' });
      return (data.values || []).filter(row => issueKey.test(row.issueKey || '')).map(row => ({ id: site.id + ':' + row.issueKey, name: row.issueKey + ' ' + (row.requestFieldValues?.find(field => field.fieldId === 'summary')?.value || row.issueKey) }));
    }
    const data = await get(jiraBase(site), '/rest/api/3/search/jql', token, { jql: 'updated >= -90d ORDER BY updated DESC', maxResults: '50', fields: 'summary' });
    return (data.issues || []).filter(row => issueKey.test(row.key || '')).map(row => ({ id: site.id + ':' + row.key, name: row.key + ' ' + (row.fields?.summary || row.key) }));
  }

  async function offsetPages(base, path, token, { jira = false, limit = 100, field = 'values', filters = {} } = {}) {
    const rows = [];
    let start = 0;
    for (let page = 0; page < maxPages; page++) {
      const query = jira ? { startAt: String(start), maxResults: String(limit) } : { start: String(start), limit: String(limit) };
      const data = await get(base, path, token, { ...query, ...filters });
      const batch = data[field];
      if (!Array.isArray(batch)) throw fail('업무앱에서 원본 이력을 확인할 수 없어요.', 'WORK_MANAGEMENT_RESPONSE');
      rows.push(...batch);
      start += batch.length;
      if (data.isLast === true || data.isLastPage === true || (Number.isInteger(data.total) && start >= data.total)
        || (data.isLast === undefined && data.isLastPage === undefined && data.total === undefined && batch.length < limit)) return rows;
      if (!batch.length) break;
    }
    throw fail('업무앱에서 원본 이력을 끝까지 확인할 수 없어요.', 'WORK_MANAGEMENT_SCOPE');
  }

  function jiraProgress(status, resolution, changes) {
    const transitions = changes.flatMap(change => (change.items || []).filter(item => item.fieldId === 'status' || item.field === 'status')
      .map(item => ({ id: String(change.id || ''), status: item.toString, statusId: item.to, from: item.fromString,
        actorId: change.author?.accountId || null, occurredAt: toEpoch(change.created) })));
    transitions.sort((a, b) => (b.occurredAt || 0) - (a.occurredAt || 0));
    const latest = transitions[0];
    const matches = latest?.statusId && String(latest.statusId) === String(status.id)
      && !transitions.some(row => row.occurredAt === latest.occurredAt && (row.statusId !== latest.statusId || row.actorId !== latest.actorId));
    const unsuccessful = [status.name, resolution?.name].some(value => unsuccessfulJiraOutcomes.has(jiraOutcome(value)));
    return { transitions, progress: { status: status.name, actorId: matches ? latest.actorId : null,
      occurredAt: matches ? latest.occurredAt : null,
      terminal: !unsuccessful && status.statusCategory?.key === 'done' && Boolean(matches && latest.actorId && latest.occurredAt) } };
  }

  async function jiraRead(provider, token, site, key, { statusOnly, period }) {
    const base = jiraBase(site);
    const path = '/rest/api/3/issue/' + key;
    const issue = await get(base, path, token, { fields: statusOnly ? 'summary,status,resolution,updated' : 'summary,status,resolution,updated,description' });
    const fields = issue.fields || {};
    if (issue.key !== key || !fields.status?.name) throw fail('선택한 Jira 업무와 원본 상태가 일치하지 않아요.', 'WORK_MANAGEMENT_RESPONSE');
    const changes = await offsetPages(base, path + '/changelog', token, { jira: true });
    const { transitions, progress } = jiraProgress(fields.status, fields.resolution, changes);
    let notes = [];
    let approvals = [];
    let portalUrl;
    if (provider === jiraService) {
      const request = '/rest/servicedeskapi/request/' + key;
      const result = await get(base, request, token);
      if (result.issueKey !== key) throw fail('이 업무는 승인된 Jira Service Management 요청에서 읽을 수 없어요.');
      const portal = httpsUrl(result._links?.web);
      if (portal && portal.origin === new URL(site.url).origin &&
        /^\/servicedesk\/customer\/portal\/\d+\//.test(portal.pathname) && atlassianItem(provider, portal) === key) {
        portalUrl = portal.origin + portal.pathname;
      }
      approvals = (await offsetPages(base, request + '/approval', token, { limit: 50 })).map(row => ({
        id: row.id, name: row.name, decision: row.finalDecision, occurredAt: toEpoch(row.completedDate?.epochMillis ?? row.completedDate?.iso8601),
      }));
      // Each returned approval may be a separate requirement of this request.
      if (approvals.some(row => row.decision !== 'approved' || row.occurredAt === null)) {
        progress.terminal = false;
      }
      if (!statusOnly) {
        const comments = await offsetPages(base, request + '/comment', token, { limit: 50, filters: { public: 'true', internal: 'false' } });
        notes = comments.filter(row => row.public === true).map(row => ({ at: row.created?.iso8601, text: adfText(row.body) }));
      }
    } else if (!statusOnly) {
      const comments = await offsetPages(base, path + '/comment', token, { jira: true, limit: 50, field: 'comments', filters: { orderBy: 'created' } });
      notes = comments.map(row => ({ at: row.created, text: adfText(row.body) }));
    }
    const title = fields.summary || key;
    const resolution = fields.resolution?.name || null;
    const relevantApprovals = approvals.filter(row => withinPeriod(row.occurredAt, period));
    const relevantTransitions = statusOnly ? transitions.filter(row => row.occurredAt === progress.occurredAt).slice(0, 1)
      : transitions.filter(row => withinPeriod(row.occurredAt, period));
    const text = [title, '상태: ' + progress.status, resolution && '처리 결과: ' + resolution, statusOnly ? '' : adfText(fields.description),
      ...relevantTransitions.map(row => (row.occurredAt ? new Date(row.occurredAt).toISOString() + ' ' : '') + '상태 변경: ' + (row.from || '—') + ' → ' + (row.status || '—')),
      ...relevantApprovals.map(row => '결재: ' + (statusOnly ? '' : (row.name || '승인 요청') + ' · ') + (row.decision || '미결정')),
      ...notes.filter(row => withinPeriod(row.at, period)).map(row => (row.at || '') + ' 댓글: ' + row.text)].filter(Boolean).join('\n');
    return { title, text, url: site.url + '/browse/' + key, version: versionOf([key, fields.updated, text, progress, relevantApprovals]),
      metadata: { status: progress.status, progress, modifiedAt: fields.updated || null, approvals: relevantApprovals, resolution, ...(portalUrl && { portalUrl }) } };
  }

  async function confluenceRead(token, site, id) {
    const data = await get(wikiBase(site), '/wiki/api/v2/pages/' + id, token, { 'body-format': 'storage', status: 'current', 'include-version': 'true' });
    if (data.id !== id || data.status !== 'current' || !Number.isSafeInteger(data.version?.number) || typeof data.body?.storage?.value !== 'string') {
      throw fail('선택한 Confluence 페이지의 게시 본문이나 버전을 확인할 수 없어요.', 'WORK_MANAGEMENT_RESPONSE');
    }
    const title = data.title || 'Confluence 페이지';
    const body = htmlText(data.body.storage.value);
    return { title, text: body ? title + '\n' + body : title, url: site.url + '/wiki/pages/viewpage.action?pageId=' + id,
      version: String(data.version.number), metadata: { status: data.status, modifiedAt: data.version.createdAt || null } };
  }

  async function asanaRead(token, id, { statusOnly, period }) {
    const path = '/tasks/' + id;
    const selected = 'gid,name,permalink_url,modified_at,resource_subtype,completed,completed_at,completed_by.gid,approval_status';
    const data = (await get(asanaBase, path, token, { opt_fields: selected + (statusOnly ? '' : ',notes') })).data;
    if (data?.gid !== id || typeof data.completed !== 'boolean') throw fail('선택한 Asana 업무와 원본 상태가 일치하지 않아요.', 'WORK_MANAGEMENT_RESPONSE');
    const approval = data.resource_subtype === 'approval';
    const terminal = data.completed && (!approval || data.approval_status === 'approved');
    const stories = [];
    if (!statusOnly) {
      let offset = '';
      for (let page = 0; page < maxPages; page++) {
        const result = await get(asanaBase, path + '/stories', token, { limit: '100',
          opt_fields: 'gid,created_at,text', ...(offset && { offset }) });
        if (!Array.isArray(result.data)) throw fail('Asana에서 원본 이력을 확인할 수 없어요.', 'WORK_MANAGEMENT_RESPONSE');
        stories.push(...result.data);
        offset = result.next_page?.offset;
        if (!offset) break;
        if (page === maxPages - 1) throw fail('Asana에서 원본 이력을 끝까지 확인할 수 없어요.', 'WORK_MANAGEMENT_SCOPE');
      }
    }
    const progress = {
      status: approval ? data.approval_status || 'pending' : data.completed ? 'completed' : 'in_progress',
      actorId: data.completed && numericId.test(data.completed_by?.gid || '') ? data.completed_by.gid : null,
      occurredAt: data.completed ? toEpoch(data.completed_at) : null,
      terminal,
    };
    progress.terminal &&= Boolean(progress.actorId && progress.occurredAt !== null);
    const title = data.name || 'Asana 업무';
    const text = [title, '상태: ' + progress.status, ...(statusOnly ? [] : [data.notes,
      ...stories.filter(row => withinPeriod(row.created_at, period)).map(row => row.text && (row.created_at || '') + ' ' + row.text)])].filter(Boolean).join('\n');
    const url = asanaId(data.permalink_url, 'task') === id ? data.permalink_url : 'https://app.asana.com/0/0/' + id;
    return { title, text, url, version: versionOf([id, data.modified_at, progress, text]),
      metadata: { status: progress.status, modifiedAt: data.modified_at || null, progress } };
  }

  async function read(provider, token, value, { statusOnly = false, period } = {}) {
    const resourceId = workManagementResource(provider, value);
    if (provider === 'asana') return { resourceId, ...await asanaRead(token, resourceId, { statusOnly, period }) };
    const [id, key] = resourceId.split(':');
    const site = (await sites(provider, token)).find(entry => entry.id === id);
    if (!site) throw fail('이 Atlassian 사이트의 읽기 권한을 다시 승인해 주세요.', 'WORK_MANAGEMENT_ACCESS_REVOKED');
    return { resourceId, ...await (provider === 'confluence' ? confluenceRead(token, site, key) : jiraRead(provider, token, site, key, { statusOnly, period })) };
  }

  return { sites, list, resolve, read };
}
