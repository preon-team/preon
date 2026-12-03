import test from 'node:test';
import assert from 'node:assert/strict';
import { createTypeform } from '../src/typeform.mjs';

test('Typeform reads the selected completed responses without contact or free-text answers', async () => {
  const api = createTypeform({ fetchImpl: async url => {
    const path = new URL(url);
    if (path.pathname.endsWith('/responses')) {
      assert.equal(path.searchParams.get('response_type'), 'completed');
      return Response.json({ total_items: 1, items: [{ hidden: { email: 'private' }, submitted_at: '2026-11-28T00:00:00Z',
        answers: [{ field: { id: 'score' }, type: 'number', number: 5 }, { field: { id: 'contact' }, type: 'email', email: 'private@example.com' }] }] });
    }
    return Response.json({ title: '교육 설문', fields: [{ id: 'score', title: '점수', type: 'number' }, { id: 'contact', title: '메일', type: 'email' }] });
  } });
  const evidence = await api.read('test', 'Form123');
  assert.equal(evidence.metadata.responseCount, 1);
  assert.deepEqual(JSON.parse(evidence.text).responses[0].answers, [{ field: 'score', value: 5 }]);
  assert.equal(evidence.text.includes('private'), false);
});
