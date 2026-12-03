import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createGeminiMentor } from '../src/gemini-mentor.mjs';

const loadDemo = async () => JSON.parse(await readFile(new URL('../docs/OJT-10-Codex-데모.json', import.meta.url), 'utf8'));
const reply = data => Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] } }] });

test('mentor needs a session-specific key and sends only the learner context to Gemini', async () => {
  const mentor = createGeminiMentor({ loadDemo, fetchImpl: async (url, options) => {
    assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
    assert.equal(options.headers['x-goog-api-key'], 'AQ.test-key-for-gemini-123456');
    const payload = JSON.parse(options.body);
    const { context } = JSON.parse(payload.contents[0].parts[0].text);
    assert.ok(context.sources.every(source => !['E03', 'E04'].includes(source.key)));
    assert.equal(context.criteria, undefined);
    return reply({ answer: '시행일은 2026-12-07입니다.', sources: ['D01', 'fake'] });
  } });
  mentor.setKey('one', 'AQ.test-key-for-gemini-123456');
  const question = { mode: 'question', text: '시행일은 언제인가요?', demoOnly: true };
  await assert.rejects(mentor.respond('another', question), /관리자가 Gemini를 연결/);
  await assert.rejects(mentor.respond('one', { ...question, demoOnly: false }), /공개·가상/);
  assert.deepEqual((await mentor.respond('one', question)).sources, ['D01']);
  mentor.clearKey('one');
  assert.equal(mentor.configured('one'), false);
});

test('handoff derives judgement from all criteria and holds on missing evidence', async () => {
  const demo = await loadDemo();
  const checks = demo.task.rubric.map((rule, i) => ({ id: rule.id, status: i ? 'met' : 'unknown', reason: '검토' }));
  const mentor = createGeminiMentor({ apiKey: 'test', loadDemo, fetchImpl: async () => reply({ feedback: '확인할 항목이 있어요.', checks }) });
  const result = await mentor.respond('one', { mode: 'handoff', text: '최종 인계 게시 담당', demoOnly: true });
  assert.equal(result.judgement, '판정 보류');
  assert.equal(result.checks.length, 5);
  checks.pop();
  await assert.rejects(mentor.respond('two', { mode: 'handoff', text: '최종 인계 게시 담당', demoOnly: true }), /판정이 빠졌어요/);
});
