import assert from 'node:assert/strict';
import test from 'node:test';
import { createAirPremiaGoogle } from '../src/air-premia-google.mjs';
import { prepareAirPremiaNotion } from '../src/air-premia-notion.mjs';
import { AIR_PREMIA_LESSONS } from '../src/air-premia-course.mjs';

test('Google provisions the synthetic training hierarchy and reuses the files on retry', async () => {
  const files = new Map();
  const documents = new Map();
  const sheets = new Map();
  const permissions = new Map();
  const email = 'owner@example.invalid';
  const learner = 'learner@example.invalid';
  let account = email;
  const fetchImpl = async (url, request) => {
    assert.equal(request.headers.Authorization, 'Bearer synthetic-token');
    const parts = url.pathname.split('/');
    const body = request.body ? JSON.parse(request.body) : {};
    if (url.hostname === 'openidconnect.googleapis.com') return Response.json({ email: account, email_verified: true });
    if (url.pathname === '/drive/v3/files' && request.method === 'GET') {
      const mark = url.searchParams.get('q').match(/value='([^']+)'/)[1];
      return Response.json({ files: [...files.values()].filter(row => row.appProperties?.preonTraining === mark) });
    }
    if (url.pathname === '/drive/v3/files' && request.method === 'POST' || parts[5] === 'copy') {
      const source = files.get(parts[4]);
      const id = 'TrainingFile' + (files.size + 1);
      const row = { mimeType: source?.mimeType, ...body, id };
      files.set(id, row);
      permissions.set(id, [{ type: 'user', role: 'owner', emailAddress: email }]);
      if (source && documents.has(source.id)) documents.set(id, documents.get(source.id));
      if (source && sheets.has(source.id)) sheets.set(id, sheets.get(source.id));
      return Response.json(row);
    }
    if (url.hostname === 'docs.googleapis.com') {
      const id = parts[3].replace(':batchUpdate', '');
      if (request.method === 'POST') documents.set(id, body.requests[0].insertText.text);
      return Response.json({ revisionId: 'v1', body: { content: [{ paragraph: { elements: [{ textRun: { content: documents.get(id) || '\n' } }] } }] } });
    }
    if (url.hostname === 'sheets.googleapis.com') {
      if (request.method === 'PUT') sheets.set(parts[3], body.values);
      return Response.json({ values: sheets.get(parts[3]) || [] });
    }
    if (parts[5] === 'permissions') {
      const current = permissions.get(parts[4]);
      if (request.method === 'POST') current.push(body);
      return Response.json({ permissions: current });
    }
    if (url.hostname === 'www.googleapis.com') return Response.json(files.get(parts[4]));
    assert.fail('An unexpected provider was contacted.');
  };
  const google = createAirPremiaGoogle({ companyId: 'air-premia-training', trainingEmail: email, fetchImpl });
  const scope = ['google', 'google-docs', 'google-sheets'];
  const materials = await google.prepare('synthetic-token', scope);
  assert.equal(materials.folders.length, 6);
  assert.equal(files.size, 9);
  const space = await google.learnerSpace('synthetic-token', materials, learner);
  assert.equal(files.size, 12);
  assert.deepEqual(await google.prepare('synthetic-token', scope), materials);
  assert.deepEqual(await google.learnerSpace('synthetic-token', materials, learner), space);
  assert.equal(files.size, 12);
  assert.deepEqual((await google.inspect('synthetic-token', space, learner)).map(check => check.met), [true, true, false, false]);
  documents.set(space.doc, 'A synthetic learner report');
  sheets.set(space.sheet, [['=SUM(E2:E9)']]);
  assert.deepEqual((await google.inspect('synthetic-token', space, learner)).map(check => check.met), [true, true, true, true]);
  const first = AIR_PREMIA_LESSONS[0];
  const firstWorkspace = await google.lessonWorkspace('synthetic-token', materials, learner, 'course-assignment', {
    ...first, learnerBrief: first.scenario, starter: { template: first.starter }, practiceSteps: first.steps, lessonTools: first.tools,
  });
  assert.ok(firstWorkspace.doc);
  assert.equal(firstWorkspace.sheet, undefined);
  assert.match(documents.get(firstWorkspace.doc), /질문을 만들고/);
  assert.deepEqual(permissions.get(firstWorkspace.folderId).map(permission => permission.emailAddress), [email, learner]);
  assert.equal(await google.approvedLessonRecipient('synthetic-token', firstWorkspace.folderId), learner);
  await assert.rejects(() => google.approvedLessonRecipient('synthetic-token', materials.folders[4].id), { status: 409 });
  documents.set(firstWorkspace.doc, 'Learner edits');
  const sixteenth = AIR_PREMIA_LESSONS[15];
  const analysisTask = { ...sixteenth, learnerBrief: sixteenth.scenario, lessonTools: sixteenth.tools };
  const analysisWorkspace = await google.lessonWorkspace('synthetic-token', materials, learner, 'course-assignment', analysisTask);
  assert.equal(analysisWorkspace.folderId, firstWorkspace.folderId);
  assert.notEqual(analysisWorkspace.doc, firstWorkspace.doc);
  assert.equal(sheets.get(analysisWorkspace.sheet)[1][1], '수하물');
  await google.lessonWorkspace('synthetic-token', materials, learner, 'course-assignment', {
    ...first, learnerBrief: first.scenario, starter: { template: first.starter }, practiceSteps: first.steps, lessonTools: first.tools,
  });
  assert.equal(documents.get(firstWorkspace.doc), 'Learner edits');
  assert.equal(files.size, 16);
  permissions.get(firstWorkspace.folderId).push({ type: 'anyone', role: 'reader' });
  await assert.rejects(() => google.approvedLessonRecipient('synthetic-token', firstWorkspace.folderId), { status: 409 });
  await assert.rejects(() => google.lessonWorkspace('synthetic-token', materials, learner, 'course-assignment', analysisTask), /해당 입사자만/);
  account = 'unexpected@example.invalid';
  await assert.rejects(() => google.prepare('synthetic-token', scope), { status: 403 });
  assert.equal(files.size, 16);
});

test('Notion creates one synthetic guide only under the configured parent', async () => {
  const parent = '00000000000040008000000000000016';
  const child = '00000000-0000-4000-8000-000000000017';
  let created;
  const fetchImpl = async (request, options) => {
    if (options.method === 'GET') {
      assert.equal(new URL(request).pathname, '/v1/blocks/' + parent + '/children');
      return Response.json({ results: created ? [{ id: child, type: 'child_page', child_page: { title: created.properties.title.title[0].text.content } }] : [] });
    }
    assert.equal(request, 'https://api.notion.com/v1/pages');
    assert.equal(created, undefined);
    created = JSON.parse(options.body);
    assert.equal(created.parent.page_id, parent);
    return Response.json({ id: child });
  };
  const first = await prepareAirPremiaNotion('synthetic-token', parent, fetchImpl);
  assert.deepEqual(await prepareAirPremiaNotion('synthetic-token', parent, fetchImpl), first);
  await assert.rejects(() => prepareAirPremiaNotion('synthetic-token', 'unknown', fetchImpl));
});

test('Google communication uses a single training learner and checks actual sender, links, and attendees', async () => {
  const owner = 'owner@example.invalid';
  const learner = 'learner@example.invalid';
  const schedule = { startsAt: new Date(Date.now() - 60_000).toISOString(), dueAt: new Date(Date.now() + 24 * 3600_000).toISOString() };
  const assignment = { id: '00000000-0000-4000-8000-000000000005', schedule };
  const reportId = 'TrainingReportCheck';
  const tag = 'PREON-000000000000';
  let delivery;
  let slot;
  let externalInvite = false;
  const api = createAirPremiaGoogle({ companyId: 'air-premia-training', trainingEmail: owner, fetchImpl: async (url, request) => {
    if (url.hostname === 'openidconnect.googleapis.com') return Response.json({ email: owner, email_verified: true });
    if (url.pathname.endsWith('/messages/send')) {
      delivery = Buffer.from(JSON.parse(request.body).raw, 'base64url').toString('utf8');
      return Response.json({ id: '123456789abc' });
    }
    if (url.pathname.endsWith('/messages')) return Response.json({ messages: [{ id: '123456789abc' }] });
    if (url.pathname.endsWith('/123456789abc')) return Response.json({
      internalDate: String(Date.now()), payload: { mimeType: 'text/plain',
        headers: [{ name: 'From', value: learner }, { name: 'To', value: owner }, { name: 'Subject', value: tag }],
        body: { data: Buffer.from('https://docs.google.com/document/d/' + reportId + '/edit').toString('base64url') } },
    });
    if (request.method === 'POST' && url.pathname.endsWith('/events')) {
      slot = JSON.parse(request.body);
      return Response.json(slot);
    }
    if (url.pathname.endsWith('/events')) {
      const attendees = [{ email: owner }, ...(externalInvite ? [{ email: 'unexpected@example.invalid' }] : [])];
      return Response.json({ items: [{ status: 'confirmed', organizer: { email: learner }, summary: tag, attendees,
        start: { dateTime: new Date().toISOString() }, end: { dateTime: new Date(Date.now() + 30 * 60_000).toISOString() } }] });
    }
    assert.fail('Unexpected API route.');
  } });
  await api.sendTrainingMail('test', assignment, learner, 'https://drive.google.com/drive/folders/TrainingFolder');
  assert.match(delivery, /^From: owner@example\.invalid\r\nTo: learner@example\.invalid\r\n/);
  await api.reserveTrainingSlot('test', assignment);
  assert.equal(slot.id, 'preon00000000000040008000000000000005');
  assert.equal(slot.attendees, undefined);
  assert.deepEqual((await api.checkComms('test', assignment, learner, reportId)).map(check => check.met), [true, true]);
  externalInvite = true;
  assert.deepEqual((await api.checkComms('test', assignment, learner, reportId)).map(check => check.met), [true, false]);
});
