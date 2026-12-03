import test from 'node:test';
import assert from 'node:assert/strict';
import { createStorageApps } from '../src/storage-apps.mjs';
import { createConnectors } from '../src/connectors.mjs';

test('Dropbox lists selectable files and confirms file revision across a download', async () => {
  const info = { '.tag': 'file', id: 'id:notice01', name: 'notice.txt', size: 7, rev: 'rev1' };
  const storage = createStorageApps({ fetchImpl: async (url, init) => {
    if (url.endsWith('/list_folder')) return Response.json({ entries: [info, { ...info, name: 'unsupported.exe' }], has_more: false });
    if (url.endsWith('/get_metadata')) return Response.json(info);
    assert.equal(JSON.parse(init.headers['Dropbox-API-Arg']).path, info.id);
    return new Response('notice');
  } });
  assert.deepEqual((await storage.list('dropbox', 'test-token')).map(item => item.id), [info.id]);
  const result = await storage.read('dropbox', 'test-token', info.id);
  assert.equal(result.version, 'rev1');
  assert.equal(result.text, 'notice');
});

test('Box collection uses the approved folder and preserves provenance on children', async () => {
  const info = { type: 'file', id: '42', name: 'notice.txt', size: 7, file_version: { id: '7' } };
  const connectors = createConnectors({ documentToken: async () => 'test-token', fetchImpl: async url => {
    const path = new URL(url).pathname;
    if (path.endsWith('/folders/10/items')) return Response.json({ entries: [info] });
    if (path.endsWith('/folders/10')) return Response.json({ type: 'folder', id: '10', name: 'OJT' });
    if (path.endsWith('/files/42/content')) return new Response('notice');
    if (path.endsWith('/files/42')) return Response.json(info);
    throw new Error('Unexpected provider request ' + path);
  } });
  const connection = { id: 'box', provider: 'box', status: 'active', approved: { read: true }, documentInstallId: 'install', resourceIds: ['folder:10'] };
  await assert.rejects(connectors.read(connection, 'file:42'), /승인/);
  const result = await connectors.collect(connection, 'folder:10');
  assert.deepEqual(result.items.map(item => [item.resourceId, item.version, item.metadata.approvedParent]), [['file:42', '7', 'folder:10']]);
});
