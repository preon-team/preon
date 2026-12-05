import { createHash } from 'node:crypto';
import { parseOffice } from './office-parser.mjs';

const supported = /\.(docx|xlsx|txt|csv|tsv|md|json)$/i;
const maxSize = 15 * 1024 * 1024;
const validId = (provider, id) => provider === 'box' ? /^(file|folder):\d+$/.test(id) : /^id:[\w-]{4,180}$/.test(id);
const fail = message => Object.assign(new Error(message), { code: 'STORAGE_READ' });

export function createStorageApps({ fetchImpl = fetch } = {}) {
  async function request(url, token, body) {
    const response = await fetchImpl(url, {
      method: body ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, ...(body && { 'Content-Type': 'application/json' }) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw fail('저장소에서 자료를 읽지 못했어요 (' + response.status + ').');
    return response;
  }
  const drop = async (method, token, body) => (await request('https://api.dropboxapi.com/2/files/' + method, token, body)).json();
  const box = async (path, token) => (await request('https://api.box.com/2.0/' + path, token)).json();
  function normalize(provider, entry) {
    const kind = provider === 'box' ? entry.type : entry['.tag'];
    if (kind !== 'folder' && kind !== 'file') return null;
    const id = provider === 'box' ? kind + ':' + entry.id : entry.id;
    if (!validId(provider, id) || (kind === 'file' && !supported.test(entry.name || ''))) return null;
    return { id, kind, name: entry.name, size: entry.size, version: entry.rev || entry.file_version?.id || entry.etag, modifiedAt: entry.server_modified || entry.modified_at };
  }
  async function list(provider, token, folder) {
    const entries = [];
    if (provider === 'dropbox') {
      let page = await drop('list_folder', token, { path: folder || '', limit: 100 });
      for (let count = 0; ; count++) {
        entries.push(...(page.entries || []));
        if (!page.has_more) break;
        if (count >= 9) throw fail('폴더 범위를 줄여 주세요.');
        page = await drop('list_folder/continue', token, { cursor: page.cursor });
      }
    } else {
      const number = folder ? folder.split(':')[1] : '0';
      let marker;
      for (let count = 0; ; count++) {
        const params = new URLSearchParams({ limit: '100', usemarker: 'true', fields: 'id,type,name,size,file_version,etag,modified_at' });
        if (marker) params.set('marker', marker);
        const page = await box('folders/' + number + '/items?' + params, token);
        entries.push(...(page.entries || []));
        marker = page.next_marker;
        if (!marker) break;
        if (count >= 9) throw fail('폴더 범위를 줄여 주세요.');
      }
    }
    return entries.map(entry => normalize(provider, entry)).filter(Boolean);
  }
  async function metadata(provider, token, id) {
    if (!validId(provider, id)) throw fail('파일 또는 폴더를 다시 선택해 주세요.');
    if (provider === 'dropbox') return normalize(provider, await drop('get_metadata', token, { path: id }));
    const [kind, number] = id.split(':');
    return normalize(provider, await box(kind + 's/' + number + '?fields=id,type,name,size,file_version,etag,modified_at', token));
  }
  async function read(provider, token, id) {
    const before = await metadata(provider, token, id);
    if (before?.kind !== 'file' || before.size > maxSize) throw fail('지원하는 15MB 이하 파일을 선택해 주세요.');
    let response;
    if (provider === 'dropbox') {
      response = await fetchImpl('https://content.dropboxapi.com/2/files/download', {
        method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Dropbox-API-Arg': JSON.stringify({ path: id }) }, signal: AbortSignal.timeout(20000),
      });
    } else {
      response = await request('https://api.box.com/2.0/files/' + id.split(':')[1] + '/content', token);
    }
    if (!response.ok || Number(response.headers.get('content-length')) > maxSize) throw fail('파일을 읽지 못했어요.');
    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length > maxSize) throw fail('파일이 15MB를 넘어요.');
    const after = await metadata(provider, token, id);
    if (!after || before.version !== after.version || before.modifiedAt !== after.modifiedAt) throw fail('조회 중 파일 버전이 바뀌었어요.');
    const parsed = /\.(docx|xlsx)$/i.test(before.name) ? await parseOffice(bytes, before.name) : { text: bytes.toString('utf8'), metadata: {} };
    return { resourceId: id, version: String(before.version || createHash('sha256').update(bytes).digest('hex')), title: before.name, text: parsed.text, metadata: { ...parsed.metadata, modifiedAt: before.modifiedAt } };
  }
  async function collect(provider, token, id) {
    const root = await metadata(provider, token, id);
    if (root?.kind !== 'folder') return [await read(provider, token, id)];
    const files = [], errors = [], folders = [id], visited = new Set();
    let count = 0;
    for (const folder of folders) {
      if (visited.has(folder)) continue;
      visited.add(folder);
      for (const entry of await list(provider, token, folder)) {
        if (++count > 200) throw fail('교육 폴더의 자료를 200개 이하로 줄여 주세요.');
        if (entry.kind === 'folder') folders.push(entry.id);
        else {
          try { const file = await read(provider, token, entry.id); files.push({ ...file, metadata: { ...file.metadata, approvedParent: id } }); }
          catch (error) { errors.push({ resourceId: entry.id, code: error.code, message: error.message }); }
        }
      }
    }
    return { items: files, errors };
  }
  return { list, read, collect, metadata };
}
