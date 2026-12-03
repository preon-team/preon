const modifiedAt = '2026-01-15T09:00:00Z';
const welcome = '첫 주에는 교육 자료를 확인하고 멘토와 실습 일정을 정합니다.';
const guide = '미리보기 온보딩 안내.txt';
const guideBytes = Buffer.byteLength(welcome, 'utf8');

const notionPage = {
  object: 'page',
  id: '70100000-0000-4000-8000-000000000001',
  last_edited_time: modifiedAt,
  properties: { title: { type: 'title', title: [{ plain_text: '미리보기 온보딩 가이드' }] } },
};
const notionPageId = notionPage.id.replaceAll('-', '');
const notionBlock = {
  object: 'block',
  id: '70100000-0000-4000-8000-000000000002',
  type: 'paragraph',
  paragraph: { rich_text: [{ plain_text: welcome }] },
  has_children: false,
  last_edited_time: modifiedAt,
};

const dropboxFolder = { '.tag': 'folder', id: 'id:preview-dropbox-folder', name: '미리보기 온보딩 자료' };
const dropboxGuide = {
  '.tag': 'file', id: 'id:preview-dropbox-guide', name: guide,
  size: guideBytes, rev: '1', server_modified: modifiedAt,
};
const dropboxFolderGuide = { ...dropboxGuide, id: 'id:preview-dropbox-folder-guide' };
const dropboxEntries = new Map([dropboxGuide, dropboxFolder, dropboxFolderGuide].map(entry => [entry.id, entry]));

const boxFolder = { type: 'folder', id: '81002', name: '미리보기 온보딩 자료' };
const boxGuide = {
  type: 'file', id: '81001', name: guide,
  size: guideBytes, file_version: { id: '1' }, modified_at: modifiedAt,
};
const boxFolderGuide = { ...boxGuide, id: '81003' };
const boxEntries = new Map([boxGuide, boxFolder, boxFolderGuide].map(entry => [entry.id, entry]));

const typeform = {
  id: 'preview-onboarding-feedback',
  title: '미리보기 온보딩 만족도 설문',
  fields: [{ id: 'preview-rating', title: '첫 주 실습은 얼마나 도움이 되었나요?', type: 'opinion_scale' }],
};
const typeformResponse = {
  submitted_at: modifiedAt,
  answers: [{ type: 'number', field: { id: 'preview-rating', type: 'opinion_scale' }, number: 5 }],
};

const json = data => Response.json(data);
const textFile = () => new Response(welcome, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
const readPath = value => {
  try { return JSON.parse(value)?.path; } catch { return undefined; }
};

function notionResource(path, method) {
  if (method === 'POST' && path === '/v1/search') return json({ results: [notionPage], has_more: false });
  if (method !== 'GET') return null;
  if (path === '/v1/pages/' + notionPageId) return json(notionPage);
  if (path === '/v1/blocks/' + notionPageId + '/children') return json({ results: [notionBlock], has_more: false });
  return null;
}

function dropboxResource(path, body) {
  const id = readPath(body);
  if (path === '/2/files/list_folder') {
    if (id === '') return json({ entries: [dropboxGuide, dropboxFolder], has_more: false });
    if (id === dropboxFolder.id) return json({ entries: [dropboxFolderGuide], has_more: false });
  }
  if (path === '/2/files/get_metadata' && dropboxEntries.has(id)) return json(dropboxEntries.get(id));
  return null;
}

function boxResource(path) {
  if (path === '/2.0/folders/0/items') return json({ entries: [boxGuide, boxFolder] });
  if (path === '/2.0/folders/' + boxFolder.id + '/items') return json({ entries: [boxFolderGuide] });
  const match = /^\/2\.0\/(files|folders)\/(\d+)(\/content)?$/.exec(path);
  if (!match) return null;
  const [, collection, id, content] = match;
  const entry = boxEntries.get(id);
  if (!entry || collection !== entry.type + 's') return null;
  if (content) return entry.type === 'file' ? textFile() : null;
  return json(entry);
}

function typeformResource(path) {
  if (path === '/forms') return json({ items: [{ id: typeform.id, title: typeform.title }], page_count: 1 });
  if (path === '/forms/' + typeform.id) return json(typeform);
  if (path === '/forms/' + typeform.id + '/responses') return json({ items: [typeformResponse], total_items: 1 });
  return null;
}

export async function otherPreviewResource(url, { method = 'GET', headers, body } = {}) {
  const path = url.pathname;
  if (url.origin === 'https://api.notion.com') return notionResource(path, method);
  if (url.origin === 'https://api.dropboxapi.com' && method === 'POST') return dropboxResource(path, body);
  if (url.origin === 'https://content.dropboxapi.com' && method === 'POST' && path === '/2/files/download') {
    const id = readPath(new Headers(headers).get('Dropbox-API-Arg'));
    return dropboxEntries.get(id)?.['.tag'] === 'file' ? textFile() : null;
  }
  if (url.origin === 'https://api.box.com' && method === 'GET') return boxResource(path);
  if (url.origin === 'https://api.typeform.com' && method === 'GET') return typeformResource(path);
  return null;
}
