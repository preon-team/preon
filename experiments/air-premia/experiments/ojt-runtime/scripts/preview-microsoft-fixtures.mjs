import { crc32 } from 'node:zlib';

const graphOrigin = 'https://graph.microsoft.com';
const siteHost = 'preview.sharepoint.com';
export const previewSharePointSite = `https://${siteHost}/sites/ojt`;

const modified = '2026-11-27T03:00:00Z';
const siteId = `${siteHost},11111111-1111-4111-8111-111111111111,22222222-2222-4222-8222-222222222222`;
const listId = '33333333-3333-4333-8333-333333333333';
const teamId = '44444444-4444-4444-8444-444444444444';
const learnerId = '55555555-5555-4555-8555-555555555555';
const mentorId = '66666666-6666-4666-8666-666666666666';
const channelId = '19:ojt-preview-training@thread.tacv2';
const teamMessageId = '1795748400000';

const workbookMimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const spreadsheetNamespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const packageRelationshipNamespace = 'http://schemas.openxmlformats.org/package/2006/relationships';
const relationshipNamespace = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';

function storedZip(entries) {
  const localRecords = [];
  const centralRecords = [];
  let offset = 0;
  let centralSize = 0;
  for (const [path, xml] of Object.entries(entries)) {
    const name = Buffer.from(path);
    const contents = Buffer.from(xml);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0021, 12); // 1980-01-01 in the ZIP date format.
    local.writeUInt32LE(crc32(contents), 14);
    local.writeUInt32LE(contents.length, 18);
    local.writeUInt32LE(contents.length, 22);
    local.writeUInt16LE(name.length, 26);
    localRecords.push(local, name, contents);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    local.copy(central, 6, 4, 30);
    central.writeUInt32LE(offset, 42);
    centralRecords.push(central, name);
    offset += local.length + name.length + contents.length;
    centralSize += central.length + name.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(centralRecords.length / 2, 8);
  end.writeUInt16LE(centralRecords.length / 2, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...localRecords, ...centralRecords, end]);
}

// A saved workbook lets the Forms probe use the same Office reader as other XLSX files.
const responses = [
  ['응답 번호', '교육 중 확인한 내용', '상태'],
  ['1', '첫 주 체크리스트를 확인했습니다.', '완료'],
  ['2', '멘토에게 질문을 공유했습니다.', '완료'],
];
const xmlText = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const rows = responses.map((cells, row) => `<row r="${row + 1}">${cells.map((cell, column) =>
  `<c r="${'ABC'[column]}${row + 1}" t="inlineStr"><is><t>${xmlText(cell)}</t></is></c>`).join('')}</row>`).join('');
const workbook = storedZip({
  '[Content_Types].xml': '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
  '_rels/.rels': `<Relationships xmlns="${packageRelationshipNamespace}">` +
    `<Relationship Id="rId1" Type="${relationshipNamespace}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml': `<workbook xmlns="${spreadsheetNamespace}" xmlns:r="${relationshipNamespace}">` +
    '<sheets><sheet name="응답" sheetId="1" r:id="rId1"/></sheets></workbook>',
  'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${packageRelationshipNamespace}">` +
    `<Relationship Id="rId1" Type="${relationshipNamespace}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`,
  'xl/worksheets/sheet1.xml': `<worksheet xmlns="${spreadsheetNamespace}"><sheetData>${rows}</sheetData></worksheet>`,
});

const oneDrive = 'preview-onedrive';
const sharePointDrive = 'preview-sharepoint-drive';
const sharePointRoot = 'preview-sharepoint-root';
const sharePointParent = { driveId: sharePointDrive, id: sharePointRoot };

function driveFile({ id, name, parentReference, webUrl, contents, mimeType = 'text/plain' }) {
  return {
    id, name, parentReference, webUrl, size: Buffer.byteLength(contents), file: { mimeType },
    eTag: `"${id}-v1"`, lastModifiedDateTime: modified,
  };
}

const welcomeText = '# 첫 주 온보딩 안내\n\n1. 교육 자료를 읽습니다.\n2. 멘토에게 질문을 준비합니다.\n3. 첫 주 체크리스트를 확인합니다.\n';
const scheduleText = '교육 단계,담당,상태\n교육 자료 읽기,입사자,완료\n업무 사례 검토,멘토,예정\n';
const welcomeFile = driveFile({
  id: 'preview-welcome', name: '첫 주 온보딩 안내.md', parentReference: { driveId: oneDrive },
  webUrl: 'https://onedrive.preview.invalid/preview-welcome', contents: welcomeText, mimeType: 'text/markdown',
});
const formsFile = driveFile({
  id: 'preview-forms-responses', name: '온보딩 설문 응답.xlsx', parentReference: { driveId: oneDrive },
  webUrl: 'https://onedrive.preview.invalid/preview-forms-responses', contents: workbook, mimeType: workbookMimeType,
});
const scheduleFile = driveFile({
  id: 'preview-schedule', name: 'OJT 진행 현황.csv', parentReference: sharePointParent,
  webUrl: 'https://sharepoint.preview.invalid/ojt-schedule.csv', contents: scheduleText, mimeType: 'text/csv',
});
const sharePointFolder = { id: sharePointRoot, name: 'Documents', folder: { childCount: 1 }, parentReference: { driveId: sharePointDrive } };

const mentor = { emailAddress: { name: '미리보기 멘토', address: 'mentor@example.invalid' } };
const learner = { emailAddress: { name: '미리보기 입사자', address: 'learner@example.invalid' } };
const message = {
  id: 'preview-welcome-mail', subject: '첫 주 온보딩 준비 안내', from: mentor, toRecipients: [learner], ccRecipients: [],
  body: { contentType: 'text', content: '첫 미팅 전에 교육 자료를 읽고 질문 한 가지를 준비해 주세요.' },
  sentDateTime: modified, receivedDateTime: modified, lastModifiedDateTime: modified,
  conversationId: 'preview-welcome-conversation', internetMessageId: '<welcome@example.invalid>',
  isDraft: false, hasAttachments: false, changeKey: 'preview-mail-v1',
  webLink: 'https://outlook.preview.invalid/mail/preview-welcome-mail',
};
const event = {
  id: 'preview-mentor-meeting', subject: '신입 입사자 멘토 미팅', organizer: mentor,
  body: { contentType: 'text', content: '첫 주 학습 내용을 점검하고 다음 주 실습 과제를 정합니다.' },
  start: { dateTime: '2026-12-02T10:00:00', timeZone: 'Korea Standard Time' },
  end: { dateTime: '2026-12-02T10:30:00', timeZone: 'Korea Standard Time' },
  attendees: [{ ...learner, type: 'required', status: { response: 'accepted' } }],
  location: { displayName: 'OJT 교육실' }, responseStatus: { response: 'accepted' },
  isCancelled: false, lastModifiedDateTime: modified, changeKey: 'preview-event-v1',
  webLink: 'https://outlook.preview.invalid/calendar/preview-mentor-meeting',
};
const task = {
  id: 'preview-first-week-checklist', title: '첫 주 체크리스트 확인', planId: 'preview-ojt-plan', bucketId: 'preview-week-one',
  percentComplete: 50, assignments: { [learnerId]: { assignedDateTime: modified } },
  dueDateTime: '2026-12-04T08:00:00Z', checklistItemCount: 2, activeChecklistItemCount: 1, '@odata.etag': '"preview-task-v1"',
};
const taskDetails = {
  id: task.id, description: '업무 안내를 읽고 멘토 미팅에 질문을 준비합니다.',
  checklist: { guide: { title: '업무 안내 읽기', isChecked: true }, questions: { title: '멘토에게 물어볼 질문 준비', isChecked: false } },
  references: {}, '@odata.etag': '"preview-task-details-v1"',
};
const rootMessage = {
  id: teamMessageId, from: { user: { id: mentorId } }, createdDateTime: modified,
  body: { contentType: 'text', content: '교육 자료를 확인한 뒤 여기에 질문을 남겨 주세요.' }, attachments: [],
};
const reply = {
  id: '1795748700000', replyToId: teamMessageId, from: { user: { id: learnerId } }, createdDateTime: '2026-11-27T03:05:00Z',
  body: { contentType: 'text', content: '첫 실습의 제출 기준을 미팅에서 확인하고 싶습니다.' }, attachments: [],
};
const listItem = { id: '1', fields: { Title: '첫 주 교육 자료 읽기', Status: '완료' }, lastModifiedDateTime: modified, lastModifiedBy: { user: { id: learnerId } }, eTag: '"preview-list-item-v1"' };

const collection = (...value) => ({ value });
const sharePointSite = `/sites/${siteId}`;
const listsPath = `${sharePointSite}/lists`;
const listItemsPath = `${listsPath}/${listId}/items`;
const sharePointDrivePath = `/drives/${sharePointDrive}`;
const sharePointFolderPath = `${sharePointDrivePath}/items/${sharePointRoot}`;
const teamsChannelsPath = `/teams/${teamId}/channels`;
const teamsMessagesPath = `${teamsChannelsPath}/${channelId}/messages`;

const resources = new Map([
  ['/me/drive/root/children', collection(welcomeFile, formsFile)],
  [`/sites/${siteHost}:/sites/ojt`, { id: siteId, webUrl: previewSharePointSite }],
  [`${sharePointSite}/drives`, collection({ id: sharePointDrive, name: 'OJT 교육 문서', driveType: 'documentLibrary' })],
  [`${sharePointDrivePath}/root`, sharePointFolder],
  [sharePointFolderPath, sharePointFolder],
  [`${sharePointFolderPath}/children`, collection(scheduleFile)],
  [listsPath, collection({ id: listId, displayName: '온보딩 체크리스트', list: { template: 'genericList', hidden: false } })],
  [listItemsPath, collection(listItem)],
  [`${listItemsPath}/${listItem.id}`, listItem],
  ['/me/messages', collection(message)],
  [`/me/messages/${message.id}`, message],
  ['/me/calendarView', collection(event)],
  [`/me/events/${event.id}`, event],
  ['/me/joinedTeams', collection({ id: teamId, displayName: '미리보기 교육팀' })],
  [teamsChannelsPath, collection({ id: channelId, displayName: '신입 온보딩', membershipType: 'private' })],
  [teamsMessagesPath, collection(rootMessage)],
  [`${teamsMessagesPath}/${rootMessage.id}/replies`, collection(reply)],
  ['/me/planner/tasks', collection(task)],
  [`/planner/tasks/${task.id}`, task],
  [`/planner/tasks/${task.id}/details`, taskDetails],
]);
const fileContents = new Map();
for (const [item, bytes] of [[welcomeFile, welcomeText], [formsFile, workbook], [scheduleFile, scheduleText]]) {
  const path = `/drives/${item.parentReference.driveId}/items/${item.id}`;
  resources.set(path, item);
  fileContents.set(`${path}/content`, { bytes, mimeType: item.file.mimeType });
}

export async function microsoftPreviewResource(url, { method = 'GET' } = {}) {
  if (url.origin !== graphOrigin || !url.pathname.startsWith('/v1.0/') || method !== 'GET') return null;
  let path;
  try {
    path = decodeURIComponent(url.pathname.slice('/v1.0'.length));
  } catch {
    return null;
  }
  const file = fileContents.get(path);
  if (file) return new Response(file.bytes, { headers: { 'Content-Type': file.mimeType } });
  const data = resources.get(path);
  return data ? Response.json(data) : null;
}
