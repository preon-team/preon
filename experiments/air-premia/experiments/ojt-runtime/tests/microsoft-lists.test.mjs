import test from 'node:test';
import assert from 'node:assert/strict';
import { createMicrosoftLists, microsoftListResource } from '../src/microsoft-lists.mjs';

const site = 'edu.sharepoint.com,aaaaaaaa-1111-2222-3333-aaaaaaaaaaaa,bbbbbbbb-1111-2222-3333-bbbbbbbbbbbb';
const listId = 'cccccccc-1111-2222-3333-cccccccccccc';
const resource = `lists:${Buffer.from(site).toString('base64url')}:${listId}:1`;

test('Microsoft Lists selects a site-backed list and reads a versioned item with only allowed fields', async () => {
  const api = createMicrosoftLists({ resolveSite: async () => ({ id: site }), fetchImpl: async (target, request) => {
    const url = new URL(target);
    const path = decodeURIComponent(url.pathname);
    assert.equal(url.origin, 'https://graph.microsoft.com');
    assert.equal(request.headers.Authorization, 'Bearer fake-token');
    if (path.endsWith('/lists')) return Response.json({ value: [{ id: listId, displayName: '교육용 목록', list: { template: 'genericList' } }] });
    assert.equal(url.searchParams.get('$expand'), 'fields($select=Title,Status)');
    const item = { id: '1', eTag: '"v1"', fields: { Title: '새 요청', Status: '진행', Contact: 'do not collect' } };
    if (path.endsWith('/items')) return Response.json({ value: [item] });
    assert.equal(path, `/v1.0/sites/${site}/lists/${listId}/items/1`);
    return Response.json(item);
  } });
  assert.equal((await api.list('fake-token', 'ignored')).lists[0].id, listId);
  assert.equal((await api.list('fake-token', 'ignored', listId)).files[0].id, resource);
  const result = await api.read('fake-token', resource);
  assert.equal(result.version, '"v1"');
  assert.equal(result.metadata.record.status, '진행');
  assert.doesNotMatch(result.text, /Contact|do not collect/);
});

test('Microsoft Lists rejects invalid IDs and refuses pagination outside the chosen list', async () => {
  let calls = 0;
  const api = createMicrosoftLists({ resolveSite: async () => ({ id: site }), fetchImpl: async () => {
    calls++;
    return Response.json({ value: [], '@odata.nextLink': 'https://graph.microsoft.com/v1.0/sites/other/lists' });
  } });
  assert.throws(() => microsoftListResource(resource + '/..'));
  await assert.rejects(() => api.list('token', 'ignored'), /범위를 벗어났어요/);
  assert.equal(calls, 1);
});
