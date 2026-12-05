const graphOrigin = 'https://graph.microsoft.com';
const graphRoot = `${graphOrigin}/v1.0`;
const sharePointUrl = /^https:\/\/([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.sharepoint\.com)(\/[^?#]*)?$/i;
const graphId = /^[A-Za-z0-9!._-]{1,512}$/;
const guid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const supportedFile = /\.(docx|xlsx|txt|csv|tsv|md|json)$/i;
const fail = (message, code) => Object.assign(new Error(message), { code, status: 409 });
const validId = value => typeof value === 'string' && graphId.test(value) && value !== '.' && value !== '..';

export function normalizeSharePointSiteUrl(value) {
  const input = typeof value === 'string' ? value.trim() : '';
  const invalid = () => fail('SharePoint 사이트의 HTTPS 주소를 입력해 주세요.', 'SHAREPOINT_SITE_URL');
  const match = input.length <= 2048 && input.match(sharePointUrl);
  if (!match) throw invalid();

  const [, host, path = '/'] = match;
  if (host.toLowerCase().endsWith('-my.sharepoint.com')) throw invalid();
  const parts = path.slice(1).replace(/\/$/, '').split('/');
  if (path === '/') return `https://${host.toLowerCase()}/`;
  let names;
  try {
    names = parts.map(part => decodeURIComponent(part));
  } catch {
    throw invalid();
  }
  if (names.some(name => !name.trim() || /[\\/:%?#\u0000-\u001f\u007f]/.test(name)
    || name === '.' || name === '..' || /^_(layouts|api|vti_bin)$/i.test(name) || /\.aspx$/i.test(name))) throw invalid();

  let encodedPath;
  try {
    encodedPath = names.map(name => encodeURIComponent(name)).join('/');
  } catch {
    throw invalid();
  }
  return `https://${host.toLowerCase()}/${encodedPath}`;
}

export function createSharePointWorkspace({ fetchImpl = fetch } = {}) {
  async function get(url, token) {
    const response = await fetchImpl(url, {
      method: 'GET', headers: { Authorization: `Bearer ${token}` }, redirect: 'error', signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw fail(`SharePoint 자료를 읽을 수 없습니다 (${response.status}). 사이트 주소와 계정의 읽기 권한을 확인해 주세요.`, `SHAREPOINT_HTTP_${response.status}`);
    return response.json();
  }

  function graphUrl(path, select) {
    const url = new URL(graphRoot + path);
    url.searchParams.set('$select', select);
    return url;
  }

  async function pages(first, token, limit) {
    const values = [];
    const visited = new Set();
    let next = first;
    for (let page = 0; page < 20; page++) {
      if (visited.has(next.href)) break;
      visited.add(next.href);
      const data = await get(next, token);
      if (!Array.isArray(data?.value)) throw fail('SharePoint 목록 응답을 확인할 수 없습니다.', 'SHAREPOINT_FORMAT');
      if (values.length + data.value.length > limit) break;
      values.push(...data.value);
      const link = data['@odata.nextLink'];
      if (link == null) return values;
      next = typeof link === 'string' && URL.parse(link);
      const collection = next && next.pathname.replace(/%2c|%21/gi, decodeURIComponent);
      if (!next || next.origin !== graphOrigin || collection !== first.pathname || next.username || next.password || next.hash) {
        throw fail('SharePoint 목록이 요청한 조회 범위를 벗어났습니다.', 'SHAREPOINT_SCOPE');
      }
    }
    throw fail('SharePoint 목록이 너무 큽니다. 범위가 작은 SharePoint 사이트를 선택해 주세요.', 'SHAREPOINT_LIMIT');
  }

  async function site(token, siteUrl) {
    const canonical = normalizeSharePointSiteUrl(siteUrl);
    const { hostname, pathname } = new URL(canonical);
    const path = pathname === '/' ? hostname : `${hostname}:${pathname}`;
    const result = await get(graphUrl(`/sites/${path}`, 'id,webUrl'), token);
    const parts = typeof result?.id === 'string' ? result.id.split(',') : [];
    if (parts.length !== 3 || parts[0].toLowerCase() !== hostname || !guid.test(parts[1]) || !guid.test(parts[2])) {
      throw fail('SharePoint 사이트의 식별자를 확인할 수 없습니다.', 'SHAREPOINT_FORMAT');
    }
    let resolved;
    try {
      resolved = normalizeSharePointSiteUrl(result.webUrl);
    } catch {
      throw fail('SharePoint 사이트의 응답 주소를 확인할 수 없습니다.', 'SHAREPOINT_FORMAT');
    }
    if (resolved.toLowerCase() !== canonical.toLowerCase()) throw fail('요청한 SharePoint 사이트의 주소와 응답 주소가 다릅니다.', 'SHAREPOINT_SCOPE');
    return { id: result.id, webUrl: resolved };
  }

  async function list(token, siteUrl) {
    const { id } = await site(token, siteUrl);
    const drives = await pages(graphUrl(`/sites/${id}/drives`, 'id,name,driveType'), token, 50);
    const entries = new Map();
    let remaining = 2000;
    for (const drive of drives) {
      if (drive?.driveType !== 'documentLibrary' || !validId(drive.id)) continue;
      const path = `/drives/${encodeURIComponent(drive.id)}`;
      const root = await get(graphUrl(`${path}/root`, 'id,name,folder,remoteItem,parentReference'), token);
      if (!validId(root?.id) || !root.folder || root.remoteItem || (root.parentReference?.driveId && root.parentReference.driveId !== drive.id)) {
        throw fail('SharePoint 문서 라이브러리의 최상위 폴더를 확인할 수 없습니다.', 'SHAREPOINT_FORMAT');
      }
      const name = [drive.name, root.name, drive.id].find(value => typeof value === 'string' && value.trim());
      const rootId = `${drive.id}:${root.id}`;
      if (entries.has(rootId)) continue;
      entries.set(rootId, { id: rootId, name, type: 'folder' });
      const childrenUrl = graphUrl(`${path}/items/${encodeURIComponent(root.id)}/children`, 'id,name,folder,file,remoteItem,deleted,parentReference');
      const children = await pages(childrenUrl, token, remaining);
      remaining -= children.length;
      for (const item of children) {
        if (!validId(item?.id) || item.id === root.id || typeof item.name !== 'string' || !item.name || item.remoteItem || item.deleted) continue;
        const parent = item.parentReference;
        if ((parent?.driveId && parent.driveId !== drive.id) || (parent?.id && parent.id !== root.id)) continue;
        const type = item.folder ? 'folder' : 'file';
        if (type === 'file' && (!item.file || !supportedFile.test(item.name))) continue;
        const itemId = `${drive.id}:${item.id}`;
        entries.set(itemId, { id: itemId, name: `${name} / ${item.name}`, type });
      }
    }
    return [...entries.values()];
  }

  return { site, list };
}
