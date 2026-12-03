import assert from 'node:assert/strict';
import test from 'node:test';
import { createSharePointWorkspace, normalizeSharePointSiteUrl } from '../src/sharepoint-workspace.mjs';

const graph = 'https://graph.microsoft.com/v1.0';
const host = 'contoso.sharepoint.com';
const siteUrl = `https://${host}/sites/OJT`;
const siteId = `${host},f2cb3657-812b-48f1-8e2d-3bebcdaa2338,41b6bc75-d54e-4de7-94a0-a252e2ca5dfc`;
const lookup = `/sites/${host}:/sites/OJT`;
const siteDrives = `/sites/${siteId}/drives`;
const driveId = 'b!project-drive';
const rootId = '01ROOT';
const root = `/drives/${driveId}/root`;
const children = `/drives/${driveId}/items/${rootId}/children`;
const siteData = { id: siteId, webUrl: siteUrl };
const documentDrive = { id: driveId, name: 'Documents', driveType: 'documentLibrary' };
const rootData = { id: rootId, name: 'root', folder: {} };

function mockedFetch(replies) {
  const calls = [];
  const workspace = createSharePointWorkspace({ fetchImpl: async (input, options) => {
    const url = new URL(input);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(options.method, 'GET');
    assert.equal(options.headers.Authorization, 'Bearer test-token');
    assert.equal(options.redirect, 'error');
    assert.ok(options.signal instanceof AbortSignal);
    const reply = replies[calls.length];
    assert.ok(reply, `Unexpected Graph request ${url.pathname}`);
    calls.push(url);
    assert.equal(url.pathname, '/v1.0' + reply.path);
    assert.equal(url.searchParams.get('$skiptoken'), reply.skip ?? null);
    return Response.json(reply.body, { status: reply.status ?? 200 });
  } });
  return { workspace, calls };
}

test('SharePoint site URLs canonicalize and reject non-site links before sending requests', async () => {
  assert.equal(normalizeSharePointSiteUrl(` https://${host.toUpperCase()}/teams/업무%20교육/ `), `https://${host}/teams/%EC%97%85%EB%AC%B4%20%EA%B5%90%EC%9C%A1`);
  assert.equal(normalizeSharePointSiteUrl(`https://${host}`), `https://${host}/`);
  const { workspace, calls } = mockedFetch([]);
  for (const input of [
    '', `http://${host}/sites/OJT`, `https://${host}.example.com/sites/OJT`, `https://${host}@example.com/sites/OJT`,
    `https://user@${host}/sites/OJT`, `https://${host}:443/sites/OJT`, `https://${host}/sites/OJT?e=123`,
    `https://${host}/sites/OJT#top`, `https://${host}/sites/../OJT`, `https://${host}/sites/%2e%2e/OJT`,
    `https://${host}/sites/OJT%2fOther`, `https://${host}/sites/OJT%5cOther`, `https://${host}/sites/%E0%A4`,
    `https://${host}/:w:/r/sites/OJT/file.docx`, `https://${host}/sites/OJT/_layouts/15`,
    `https://${host}/sites/OJT/SitePages/Home.aspx`, 'https://contoso-my.sharepoint.com/personal/user',
  ]) {
    await assert.rejects(workspace.list('test-token', input), { code: 'SHAREPOINT_SITE_URL' });
  }
  assert.deepEqual(calls, []);
});

test('site lookup resolves the explicit tenant root and returns its checked site ID', async () => {
  const { workspace, calls } = mockedFetch([
    { path: `/sites/${host}`, body: { id: siteId, webUrl: `https://${host}` } },
  ]);
  assert.deepEqual(await workspace.site('test-token', `https://${host}/`), { id: siteId, webUrl: `https://${host}/` });
  assert.equal(calls.length, 1);
});

test('SharePoint discovery follows both paging collections and only returns selected-site library resources', async () => {
  const pages = [
    { path: lookup, body: siteData },
    { path: siteDrives, body: { value: [documentDrive, { id: 'personal-drive', driveType: 'business' }],
      '@odata.nextLink': `${graph}${siteDrives.replaceAll(',', '%2C')}?$skiptoken=drive-page` } },
    { path: siteDrives.replaceAll(',', '%2C'), skip: 'drive-page', body: { value: [{ id: 'b!second-drive', name: 'Reference', driveType: 'documentLibrary' }] } },
    { path: root, body: rootData },
    { path: children, body: { value: [
      { id: '01TEAM', name: 'Training', folder: { childCount: 4 }, parentReference: { driveId, id: rootId } },
      { id: '01SHORTCUT', name: 'Shortcut', folder: {}, remoteItem: { id: '01REMOTE' } },
      { id: '01VIDEO', name: 'Recording.mp4', file: {} },
      { id: '01NOTFILE', name: 'No file.docx' },
      { id: '01DELETED', name: 'Deleted.docx', file: {}, deleted: {} },
      { id: '01OTHERDRIVE', name: 'Other.docx', file: {}, parentReference: { driveId: 'b!other' } },
      { id: '01OTHERROOT', name: 'Nested.docx', file: {}, parentReference: { driveId, id: '01OTHER' } },
      { id: '../path', name: 'Invalid.docx', file: {} },
    ], '@odata.nextLink': `${graph}${children.replace('!', '%21')}?$skiptoken=child-page` } },
    { path: children.replace('!', '%21'), skip: 'child-page', body: { value: [
      { id: '01WORD', name: 'Guide.DOCX', file: {} }, { id: '01EXCEL', name: 'Plan.xlsx', file: {} },
    ] } },
    { path: '/drives/b!second-drive/root', body: { id: '01ROOT2', folder: {} } },
    { path: '/drives/b!second-drive/items/01ROOT2/children', body: { value: [] } },
  ];
  const { workspace, calls } = mockedFetch(pages);
  assert.deepEqual(await workspace.list('test-token', siteUrl + '/'), [
    { id: `${driveId}:${rootId}`, name: 'Documents', type: 'folder' },
    { id: `${driveId}:01TEAM`, name: 'Documents / Training', type: 'folder' },
    { id: `${driveId}:01WORD`, name: 'Documents / Guide.DOCX', type: 'file' },
    { id: `${driveId}:01EXCEL`, name: 'Documents / Plan.xlsx', type: 'file' },
    { id: 'b!second-drive:01ROOT2', name: 'Reference', type: 'folder' },
  ]);
  assert.equal(calls.length, pages.length);
});

test('SharePoint rejects a resolved site outside the URL requested by the user', async () => {
  const { workspace, calls } = mockedFetch([
    { path: lookup, body: { ...siteData, webUrl: `https://${host}/sites/Other` } },
  ]);
  await assert.rejects(workspace.list('test-token', siteUrl), { code: 'SHAREPOINT_SCOPE' });
  assert.equal(calls.length, 1);
});

test('SharePoint does not follow pagination off Graph or into a different site or root folder', async () => {
  for (const link of [
    `https://other.example/v1.0${siteDrives}?$skiptoken=abc`, `${graph}/sites/other/drives?$skiptoken=abc`,
    `${graph}/sites?$skiptoken=abc`, `https://user@graph.microsoft.com/v1.0${siteDrives}?$skiptoken=abc`,
  ]) {
    const { workspace, calls } = mockedFetch([
      { path: lookup, body: siteData },
      { path: siteDrives, body: { value: [], '@odata.nextLink': link } },
    ]);
    await assert.rejects(workspace.list('test-token', siteUrl), { code: 'SHAREPOINT_SCOPE' });
    assert.equal(calls.length, 2);
  }
  const { workspace, calls } = mockedFetch([
    { path: lookup, body: siteData },
    { path: siteDrives, body: { value: [documentDrive] } },
    { path: root, body: rootData },
    { path: children, body: { value: [], '@odata.nextLink': `${graph}${children.replace(rootId, '01OTHER')}?$skiptoken=abc` } },
  ]);
  await assert.rejects(workspace.list('test-token', siteUrl), { code: 'SHAREPOINT_SCOPE' });
  assert.equal(calls.length, 4);
});

test('SharePoint preserves the Graph authorization failure without reading another resource', async () => {
  const { workspace, calls } = mockedFetch([
    { path: lookup, body: { error: { code: 'accessDenied' } }, status: 403 },
  ]);
  await assert.rejects(workspace.list('test-token', siteUrl), { code: 'SHAREPOINT_HTTP_403', status: 409 });
  assert.equal(calls.length, 1);
});

test('SharePoint detects a repeated pagination URL and stops requesting the same page', async () => {
  const link = `${graph}${siteDrives}?$skiptoken=repeat`;
  const { workspace, calls } = mockedFetch([
    { path: lookup, body: siteData },
    { path: siteDrives, body: { value: [], '@odata.nextLink': link } },
    { path: siteDrives, skip: 'repeat', body: { value: [], '@odata.nextLink': link } },
  ]);
  await assert.rejects(workspace.list('test-token', siteUrl), { code: 'SHAREPOINT_LIMIT' });
  assert.equal(calls.length, 3);
});
