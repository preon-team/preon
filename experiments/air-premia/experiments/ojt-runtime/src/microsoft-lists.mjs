import { createHash } from 'node:crypto';

const graph = 'https://graph.microsoft.com';
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const numeric = /^\d{1,15}$/;
const fail = message => Object.assign(new Error(message), { status: 409, code: 'MICROSOFT_LISTS' });

function validate(site, list, item) {
  const [host, siteCollection, web, extra] = site.split(',');
  if (extra !== undefined || !/^[a-z0-9-]+\.sharepoint\.com$/i.test(host) || !guid.test(siteCollection || '') || !guid.test(web || '') || !guid.test(list) || (item != null && !numeric.test(item))) throw fail('승인된 Microsoft Lists 항목을 선택해 주세요.');
}

export function microsoftListResource(resourceId) {
  const raw = String(resourceId || '').trim();
  const match = /^lists:([A-Za-z0-9_-]{1,300}):([a-f0-9-]+):(\d+)$/i.exec(raw);
  if (!match) throw fail('승인된 Microsoft Lists 항목을 선택해 주세요.');
  const site = Buffer.from(match[1], 'base64url').toString('utf8');
  if (Buffer.from(site).toString('base64url') !== match[1]) throw fail('Microsoft Lists 사이트를 확인해 주세요.');
  validate(site, match[2], match[3]);
  return { id: raw, site, list: match[2], item: match[3] };
}

export function createMicrosoftLists({ fetchImpl = fetch, resolveSite }) {
  async function get(token, url) {
    const response = await fetchImpl(url, { method: 'GET', headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(10000) });
    if (!response.ok) throw fail(`Microsoft Lists에 접근하지 못했어요 (${response.status}).`);
    return response.json();
  }
  async function pages(token, path, params) {
    const first = new URL(graph + path);
    first.search = new URLSearchParams(params);
    const pathName = first.pathname;
    let url = first;
    const results = [];
    for (let count = 0; count < 8; count++) {
      const page = await get(token, url);
      if (!Array.isArray(page.value) || results.length + page.value.length > 200) throw fail('교육용 목록을 200개 이하로 좁혀 주세요.');
      results.push(...page.value);
      if (!page['@odata.nextLink']) return results;
      url = new URL(page['@odata.nextLink']);
      if (url.origin !== graph || url.pathname !== pathName || url.username || url.password || url.hash) throw fail('승인된 목록의 페이지 범위를 벗어났어요.');
    }
    throw fail('교육용 목록의 페이지 범위를 줄여 주세요.');
  }
  async function list(token, siteUrl, listId) {
    const site = (await resolveSite(token, siteUrl)).id;
    const sitePath = `/v1.0/sites/${encodeURIComponent(site)}/lists`;
    if (!listId) {
      validate(site, '00000000-0000-0000-0000-000000000000');
      const lists = await pages(token, sitePath, { '$select': 'id,displayName,list' });
      return { lists: lists.filter(row => guid.test(row.id || '') && row.list?.template === 'genericList' && !row.list.hidden).map(row => ({ id: row.id, name: row.displayName || row.id })) };
    }
    validate(site, listId);
    const path = `${sitePath}/${encodeURIComponent(listId)}/items`;
    const items = await pages(token, path, { '$top': '50', '$expand': 'fields($select=Title,Status)' });
    const scope = Buffer.from(site).toString('base64url');
    return { files: items.filter(item => numeric.test(item.id || '')).map(item => ({ id: `lists:${scope}:${listId}:${item.id}`, name: item.fields?.Title || `항목 ${item.id}` })) };
  }
  async function read(token, resourceId) {
    const { id, site, list: listId, item } = microsoftListResource(resourceId);
    const path = `/v1.0/sites/${encodeURIComponent(site)}/lists/${encodeURIComponent(listId)}/items/${item}`;
    const url = new URL(graph + path);
    url.search = new URLSearchParams({ '$expand': 'fields($select=Title,Status)' });
    const result = await get(token, url);
    if (String(result.id) !== item || !result.fields) throw fail('Microsoft Lists 원문을 확인할 수 없어요.');
    const record = { title: String(result.fields.Title || '').slice(0, 300), status: String(result.fields.Status || '').slice(0, 160), modifiedAt: result.lastModifiedDateTime || null, actorId: result.lastModifiedBy?.user?.id || null };
    const version = result.eTag || result['@odata.etag'] || createHash('sha256').update(JSON.stringify(record)).digest('hex');
    return { resourceId: id, title: record.title || 'Microsoft Lists 항목', version, text: JSON.stringify(record), metadata: { provider: 'microsoft-lists', record, externalLinksRead: false } };
  }
  return { list, read };
}
