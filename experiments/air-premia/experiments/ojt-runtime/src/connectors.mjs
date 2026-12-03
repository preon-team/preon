import { createHash, createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { parseOffice } from './office-parser.mjs';
import { createStorageApps } from './storage-apps.mjs';
import { createTypeform } from './typeform.mjs';
import { createGoogleWorkspace } from './google-workspace.mjs';
import { createMicrosoftWorkspace, microsoftWorkspaceProviders } from './microsoft-workspace.mjs';
import { createTeamsExecution } from './teams-execution.mjs';
import { executionLocation } from './execution-location.mjs';
import { createMicrosoftLists } from './microsoft-lists.mjs';
import { createWorkManagement, WORK_MANAGEMENT_PROVIDERS } from './work-management.mjs';
import { createKoreanWorkApps, koreanWorkProviders } from './korean-work-apps.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const fail = (message, code = 'CONNECTOR_HOLD') => Object.assign(new Error(message), { code });
export function verifySlackSignature(raw, headers, secret, now = Date.now()) {
  const get = key => headers?.get ? headers.get(key) : headers?.[key];
  const ts = get('x-slack-request-timestamp'); const given = get('x-slack-signature');
  if (!secret || !/^\d+$/.test(ts || '') || Math.abs(now / 1000 - Number(ts)) > 300 || !given) return false;
  const expected = `v0=${createHmac('sha256', secret).update(`v0:${ts}:`).update(raw).digest('hex')}`;
  return expected.length === given.length && timingSafeEqual(Buffer.from(expected), Buffer.from(given));
}

export function isResourceAllowed(connection, resourceId) {
  if (typeof resourceId !== 'string') return false;
  const teams = connection?.provider === 'teams' && executionLocation('teams', resourceId);
  return (connection?.resourceIds || []).some(id => id === resourceId ||
    (connection.provider === 'slack' && !id.includes(':') && resourceId.startsWith(`${id}:`)) ||
    (teams?.thread && teams.channel === id && id === connection.teamsPilot?.resourceId));
}

export function createConnectors({ env = process.env, fetchImpl = fetch, slackToken, documentToken } = {}) {
  const storage = createStorageApps({ fetchImpl });
  const typeform = createTypeform({ fetchImpl });
  const googleWorkspace = createGoogleWorkspace({ fetchImpl });
  const microsoftWorkspace = createMicrosoftWorkspace({ fetchImpl });
  const teamsExecution = createTeamsExecution({ fetchImpl });
  const microsoftLists = createMicrosoftLists({ fetchImpl });
  const workManagement = createWorkManagement({ fetchImpl });
  const koreanWorkApps = createKoreanWorkApps({ fetchImpl });
  const usesGraphDrive = provider => ['graph', 'sharepoint', 'forms-workbook'].includes(provider);
  const isStorage = provider => provider === 'box' || provider === 'dropbox';
  function assert(connection, resourceId, purpose = 'read') {
    if (!connection || connection.status === 'revoked' || connection.status === 'disabled') throw fail('연결이 중지됐습니다.', 'PERMISSION');
    if (!connection.approved?.[purpose]) throw fail(`${purpose} 사용 승인이 필요합니다.`, 'PERMISSION');
    if (!isResourceAllowed(connection, resourceId)) throw fail('승인된 리소스 범위 밖입니다.', 'SCOPE');
  }
  async function token(connection, reading = true) {
    if (connection.documentInstallId && !connection.managedWorkApp) {
      const value = await documentToken?.(connection.documentInstallId);
      if (!value) throw fail('업무앱 연결을 다시 승인해 주세요.', 'CREDENTIALS');
      return value;
    }
    if (connection.slackInstallId) {
      const value = slackToken?.(connection.slackInstallId);
      if (!value) throw fail('Slack 연결을 다시 승인해 주세요.', 'CREDENTIALS');
      return value;
    }
    const key = reading && connection.readCredentialEnv ? connection.readCredentialEnv : connection.credentialEnv;
    if (!key || !/^[A-Z][A-Z0-9_]+$/.test(key) || !env[key]) throw fail('연결 계정의 서버 환경변수를 설정해 주세요.', 'CREDENTIALS');
    return env[key];
  }
  async function request(url, options = {}) {
    const response = await fetchImpl(url, { ...options, signal: AbortSignal.timeout(30000) });
    if (response.status === 403 && url.startsWith('https://www.googleapis.com/drive/v3/')) {
      const payload = await response.json().catch(() => null);
      if (payload?.error?.errors?.some(item => item.reason === 'accessNotConfigured') ||
        payload?.error?.details?.some(item => item.reason === 'SERVICE_DISABLED')) {
        throw fail('Google Cloud의 OJT 프로젝트에서 Google Drive API를 사용 설정해 주세요.', 'GOOGLE_DRIVE_API_DISABLED');
      }
    }
    if (!response.ok) throw fail(response.status === 429 ? '호출 제한입니다. 잠시 뒤 실패한 항목만 재시도해 주세요.' : `업무 앱 조회 실패 (${response.status}).`, `HTTP_${response.status}`);
    return response;
  }
  async function slack(connection, method, payload = {}, write = false) {
    const options = { headers: { Authorization: `Bearer ${await token(connection, !write)}`, 'Content-Type': 'application/json' } };
    let url = `https://slack.com/api/${method}`;
    if (write) { options.method = 'POST'; options.body = JSON.stringify(payload); }
    else url += `?${new URLSearchParams(Object.entries(payload).filter(([, value]) => value !== undefined))}`;
    const data = await (await request(url, options)).json();
    if (!data.ok) throw fail(`Slack 연결 확인이 필요합니다 (${String(data.error || 'unknown_error').replace(/[^a-z_]/g, '')}).`, 'SLACK_API');
    return data;
  }
  async function slackRead(connection, resourceId, period) {
    const [channel, ts] = resourceId.split(':');
    if (!/^[CGD][A-Z0-9]+$/.test(channel) || (ts && !/^\d+\.\d+$/.test(ts))) throw fail('Slack 채널 또는 스레드 ID를 확인해 주세요.', 'RESOURCE');
    const messages = []; let cursor; let pages = 0;
    do {
      const result = await slack(connection, ts ? 'conversations.replies' : 'conversations.history', { channel, ts, limit: 100, cursor,
        oldest: period?.from == null ? undefined : String(period.from / 1000), latest: period?.until == null ? undefined : String(period.until / 1000), inclusive: period ? true : undefined,
      });
      messages.push(...(result.messages || [])); cursor = result.response_metadata?.next_cursor;
      if (++pages >= 50 && cursor) throw fail('수집 범위가 큽니다. 프로젝트 스레드를 지정해 주세요.', 'SCOPE_TOO_LARGE');
    } while (cursor);
    const scoped = messages.filter(message => !period || ((period.from == null || Number(message.ts) * 1000 >= period.from) &&
      (period.until == null || Number(message.ts) * 1000 < period.until))).sort((a, b) => Number(a.ts) - Number(b.ts));
    const text = scoped.map(m => `[${m.ts} ${m.user || m.bot_id || 'unknown'}] ${m.text || ''}`).join('\n');
    return { resourceId, version: hash(JSON.stringify(scoped)), text, title: `Slack ${resourceId}`, url: `slack://channel?id=${channel}`, metadata: { provider: 'slack', channel, threadTs: ts, messages: scoped, modifiedAt: Number(scoped.at(-1)?.ts) * 1000 || null, externalLinksRead: false, readAt: new Date().toISOString() } };
  }
  async function notionRequest(connection, path, options = {}) {
    try {
      return await (await request(`https://api.notion.com/v1/${path}`, { ...options, headers: { Authorization: `Bearer ${await token(connection)}`, 'Notion-Version': connection.notionVersion || '2022-06-28', 'Content-Type': 'application/json' } })).json();
    } catch (error) {
      if (['HTTP_403', 'HTTP_404'].includes(error.code)) {
        throw fail('Notion에서 이 페이지를 현재 OJT 연결에 공유했는지 확인해 주세요.', error.code);
      }
      throw error;
    }
  }
  async function notionRead(connection, resourceId) {
    if (!/^[a-f0-9-]{32,36}$/i.test(resourceId)) throw fail('Notion 페이지 ID를 확인해 주세요.', 'RESOURCE');
    const page = await notionRequest(connection, `pages/${resourceId}`); const blocks = []; let visited = 0;
    async function walk(id, depth = 0) {
      if (depth > 12) throw fail('Notion 하위 페이지 깊이를 줄여 주세요.', 'SCOPE_TOO_LARGE');
      let cursor;
      do {
        const data = await notionRequest(connection, `blocks/${id}/children?page_size=100${cursor ? `&start_cursor=${encodeURIComponent(cursor)}` : ''}`);
        for (const block of data.results || []) {
          if (++visited > 3000) throw fail('Notion 페이지 범위를 줄여 주세요.', 'SCOPE_TOO_LARGE');
          const body = block[block.type] || {};
          blocks.push({ id: block.id, type: block.type, text: (body.rich_text || []).map(t => t.plain_text || t.text?.content || '').join(''), editedAt: block.last_edited_time });
          // Explicit child pages are separately approved; do not traverse arbitrary linked pages.
          if (block.has_children && block.type !== 'child_page' && block.type !== 'child_database') await walk(block.id, depth + 1);
        }
        cursor = data.has_more && data.next_cursor;
      } while (cursor);
    }
    await walk(resourceId);
    const after = await notionRequest(connection, `pages/${resourceId}`);
    if (after.last_edited_time !== page.last_edited_time) throw fail('조회 중 문서가 바뀌었습니다. 같은 위치를 다시 확인합니다.', 'VERSION_CHANGED');
    const title = Object.values(page.properties || {}).find(p => p.type === 'title')?.title?.map(t => t.plain_text).join('') || 'Notion 업무 페이지';
    return { resourceId, version: hash(JSON.stringify({ edited: after.last_edited_time, blocks })), title, text: blocks.map(b => `[${b.id}] ${b.text}`).join('\n'), url: page.url, metadata: { provider: 'notion', lastEditedTime: after.last_edited_time, properties: page.properties, blocks, externalLinksRead: false } };
  }
  async function graphRead(connection, resourceId) {
    const [driveId, itemId] = resourceId.split(':');
    if (!driveId || !itemId || !/^[a-zA-Z0-9!._-]+$/.test(driveId + itemId)) throw fail('Graph 리소스는 DRIVE_ID:ITEM_ID 형식입니다.', 'RESOURCE');
    const base = `https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`;
    const headers = { Authorization: `Bearer ${await token(connection)}` };
    const info = await (await request(base, { headers })).json();
    if (connection.provider === 'forms-workbook' && !/\.xlsx$/i.test(info.name || '')) throw fail('Forms 응답의 Excel 통합 문서를 선택해 주세요.', 'UNSUPPORTED_FORMAT');
    if (info.folder) throw fail('이 버전은 승인된 개별 파일 ID를 수집합니다. 폴더 일괄 탐색은 지원하지 않습니다.', 'UNSUPPORTED_FOLDER');
    if (info.size > 15 * 1024 * 1024) throw fail('파일 크기가 15MB를 넘습니다. 필요한 교육 자료만 연결해 주세요.', 'FILE_SIZE');
    const response = await request(`${base}/content`, { headers });
    const buffer = Buffer.from(await response.arrayBuffer());
    if (buffer.length > 15 * 1024 * 1024) throw fail('파일 크기 제한을 초과했습니다.', 'FILE_SIZE');
    let text; let parsed = {};
    if (/\.(docx|xlsx)$/i.test(info.name || '')) { const result = await parseOffice(buffer, info.name); text = result.text; parsed = result.metadata; }
    else if (/\.(txt|csv|tsv|md|json)$/i.test(info.name || '')) text = buffer.toString('utf8');
    else throw fail('직접 읽기를 지원하는 형식은 DOCX·XLSX·TXT·CSV·MD·JSON입니다.', 'UNSUPPORTED_FORMAT');
    const after = await (await request(base, { headers })).json();
    if (info.eTag !== after.eTag) throw fail('파일 읽기 도중 버전이 변경됐습니다.', 'VERSION_CHANGED');
    return { resourceId, version: info.eTag || hash(buffer), text, title: info.name, url: info.webUrl, metadata: { provider: 'graph', mimeType: info.file?.mimeType, contentHash: hash(buffer), modifiedAt: info.lastModifiedDateTime, ...parsed } };
  }
  const googleFolder = 'application/vnd.google-apps.folder';
  async function googleMeta(headers, id) {
    if (!/^[\w-]{10,180}$/.test(id)) throw fail('Google Drive 자료 ID를 확인해 주세요.', 'RESOURCE');
    return (await request(`https://www.googleapis.com/drive/v3/files/${id}?supportsAllDrives=true&fields=id,name,mimeType,version,modifiedTime,webViewLink,size,trashed`, { headers })).json();
  }
  async function googleRead(headers, id, info) {
    const meta = info || await googleMeta(headers, id);
    const exportType = { 'application/vnd.google-apps.document': 'text/plain', 'application/vnd.google-apps.spreadsheet': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }[meta.mimeType];
    if (meta.trashed || meta.size > 15 * 1024 * 1024 || (!exportType && !/\.(docx|xlsx|txt|csv|md)$/i.test(meta.name || ''))) throw fail('지원하는 Google 문서·표 또는 읽을 수 있는 파일을 지정해 주세요.', 'UNSUPPORTED_FORMAT');
    const base = `https://www.googleapis.com/drive/v3/files/${id}`;
    const url = exportType ? base + '/export?' + new URLSearchParams({ mimeType: exportType }) : base + '?alt=media&supportsAllDrives=true';
    const buffer = Buffer.from(await (await request(url, { headers })).arrayBuffer());
    if (buffer.length > 15 * 1024 * 1024) throw fail('파일이 너무 큽니다.', 'FILE_SIZE');
    const filename = meta.mimeType === 'application/vnd.google-apps.spreadsheet' ? 'sheet.xlsx' : meta.name;
    const parsed = /\.(docx|xlsx)$/i.test(filename) ? await parseOffice(buffer, filename) : { text: buffer.toString('utf8'), metadata: {} };
    const after = await googleMeta(headers, id);
    if (after.version !== meta.version || after.modifiedTime !== meta.modifiedTime) throw fail('조회 중 파일이 바뀌었어요.', 'VERSION_CHANGED');
    return { resourceId: id, version: String(meta.version || hash(buffer)), text: parsed.text, title: meta.name, url: meta.webViewLink, metadata: { ...parsed.metadata, modifiedAt: meta.modifiedTime } };
  }
  async function read(connection, resourceId, expectedVersion, options) {
    if (Object.hasOwn(WORK_MANAGEMENT_PROVIDERS, connection.provider)) {
      assert(connection, resourceId);
      const result = await workManagement.read(connection.provider, await token(connection), resourceId, options);
      if (expectedVersion && result.version !== expectedVersion) throw fail('업무앱의 원문 버전이 변경됐어요.', 'VERSION_CHANGED');
      return result;
    }
    if (Object.hasOwn(koreanWorkProviders, connection.provider)) {
      assert(connection, resourceId);
      const result = await koreanWorkApps.read(connection.provider, await token(connection), resourceId, options);
      if (expectedVersion && result.version !== expectedVersion) throw fail('업무앱의 원문 버전이 변경됐어요.', 'VERSION_CHANGED');
      return result;
    }
    if (connection.provider === 'microsoft-lists') {
      assert(connection, resourceId);
      const result = await microsoftLists.read(await token(connection), resourceId);
      if (expectedVersion && result.version !== expectedVersion) throw fail('Microsoft Lists 원문이 바뀌었어요.', 'VERSION_CHANGED');
      return result;
    }
    if (connection.provider === 'teams' && executionLocation('teams', resourceId).thread) {
      assert(connection, resourceId);
      const { channel, thread } = executionLocation('teams', resourceId);
      if (env.OJT_TEAMS_PILOT !== 'true' || channel !== connection.teamsPilot?.resourceId) throw fail('승인된 Teams 교육 스레드를 연결해 주세요.', 'SCOPE');
      const replies = await teamsExecution.replies(await token(connection), channel, thread);
      const messages = replies.filter(m => !m.deleted && /^\d+$/.test(m.ts || '')).map(m => ({
        ts: m.ts, user: m.user?.toLowerCase(), text: m.text, occurredAt: Date.parse(m.createdAt),
        ...(m.editedAt && { edited: { ts: String(Date.parse(m.editedAt)) } }),
      }));
      const version = hash(JSON.stringify(messages));
      if (expectedVersion && expectedVersion !== version) throw fail('자료 버전이 변경되었습니다.', 'VERSION_CHANGED');
      return { resourceId, version, title: 'Teams 교육 스레드', text: messages.map(m => m.text).join('\n'), metadata: { provider: 'teams', messages } };
    }
    if (microsoftWorkspaceProviders[connection.provider]) {
      assert(connection, resourceId);
      const result = await microsoftWorkspace.read(connection.provider, await token(connection), resourceId);
      if (expectedVersion && result.version !== expectedVersion) throw fail('조회한 Microsoft 원문의 버전이 인계 당시 버전과 다릅니다.', 'VERSION_CHANGED');
      return result;
    }
    assert(connection, resourceId);
    if (['gmail', 'google-calendar'].includes(connection.provider)) {
      const result = await googleWorkspace.read(connection.provider, await token(connection), resourceId);
      if (expectedVersion && result.version !== expectedVersion) throw fail('기록 버전이 달라졌습니다.', 'VERSION_MISMATCH');
      return result;
    }
    if (connection.provider === 'typeform') {
      const result = await typeform.read(await token(connection), resourceId);
      if (expectedVersion && result.version !== expectedVersion) throw fail('지정한 설문 응답 버전을 확인할 수 없어요.', 'VERSION_CHANGED');
      return result;
    }
    if (isStorage(connection.provider)) {
      const result = await storage.read(connection.provider, await token(connection), resourceId);
      if (expectedVersion && result.version !== expectedVersion) throw fail('저장된 버전과 일치하지 않아요.', 'VERSION_CHANGED');
      return result;
    }
    const result = connection.provider === 'slack' ? await slackRead(connection, resourceId) : connection.provider === 'notion' ? await notionRead(connection, resourceId) : usesGraphDrive(connection.provider) ? await graphRead(connection, resourceId) : connection.provider === 'google' ? await googleRead({ Authorization: `Bearer ${await token(connection)}` }, resourceId) : (() => { throw fail('아직 직접 읽기를 지원하지 않는 업무 앱입니다.', 'UNSUPPORTED_PROVIDER'); })();
    if (expectedVersion && result.version !== expectedVersion) throw fail('요청한 당시 버전과 현재 원문이 다릅니다.', 'VERSION_CHANGED');
    return result;
  }
  async function collect(connection, resourceId, options = {}) {
    if (isStorage(connection.provider)) {
      assert(connection, resourceId);
      return storage.collect(connection.provider, await token(connection), resourceId);
    }
    if (connection.provider === 'google') {
      assert(connection, resourceId);
      const headers = { Authorization: `Bearer ${await token(connection)}` };
      const root = await googleMeta(headers, resourceId);
      if (root.mimeType !== googleFolder) return [await googleRead(headers, resourceId, root)];
      const items = [], errors = [], folders = [resourceId];
      let seen = 0;
      for (const folder of folders) {
        let pageToken = '';
        do {
          const query = new URLSearchParams({ q: `'${folder}' in parents and trashed=false`, fields: 'nextPageToken,files(id,mimeType)', pageSize: '100', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true', ...(pageToken && { pageToken }) });
          const page = await (await request('https://www.googleapis.com/drive/v3/files?' + query, { headers })).json();
          for (const item of page.files || []) {
            if (++seen > 200) throw fail('교육 자료 폴더의 범위를 200개 이하로 줄여 주세요.', 'SCOPE_TOO_LARGE');
            if (item.mimeType === googleFolder) { if (/^[\w-]{10,180}$/.test(item.id)) folders.push(item.id); continue; }
            if (item.mimeType === 'application/vnd.google-apps.shortcut') continue;
            try { const doc = await googleRead(headers, item.id); items.push({ ...doc, metadata: { ...doc.metadata, approvedParent: resourceId } }); }
            catch (error) { errors.push({ resourceId: item.id, code: error.code, message: error.message }); }
          }
          pageToken = page.nextPageToken;
        } while (pageToken);
      }
      return { items, errors };
    }
    assert(connection, resourceId);
    if (connection.provider === 'slack' && options.period) return [await slackRead(connection, resourceId, options.period)];
    if(!usesGraphDrive(connection.provider) || connection.provider === 'forms-workbook')return[await read(connection,resourceId,undefined,{period:options.period})];
    const [driveId,itemId]=resourceId.split(':');
    if(!driveId||!itemId||!/^[a-zA-Z0-9!._-]+$/.test(driveId+itemId))throw fail('Graph 리소스는 DRIVE_ID:ITEM_ID 형식입니다.','RESOURCE');
    const headers={Authorization:`Bearer ${await token(connection)}`};
    const prefix=`https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/`;
    const root=await(await request(`${prefix}${encodeURIComponent(itemId)}`,{headers})).json();
    if(!root.folder)return[await graphRead(connection,resourceId)];
    const items=[];const errors=[];let count=0;
    async function walk(id,depth=0){
      if(depth>8)throw fail('프로젝트 폴더 깊이를 줄여 주세요.','SCOPE_TOO_LARGE');
      let url=`${prefix}${encodeURIComponent(id)}/children?$top=100`;
      do{
        if(!url.startsWith(prefix))throw fail('승인되지 않은 목록 조회 경로입니다.','SCOPE');
        const page=await(await request(url,{headers})).json();
        for(const file of page.value||[]){
          if(++count>1000)throw fail('완료 프로젝트 범위를 1,000개 이하로 줄여 주세요.','SCOPE_TOO_LARGE');
          const child=`${driveId}:${file.id}`;
          if(file.remoteItem){errors.push({resourceId:child,message:'다른 저장소로 연결된 항목은 별도 승인이 필요합니다.'});continue;}
          if(file.folder){await walk(file.id,depth+1);continue;}
          if(options.retryResourceIds?.length&&!options.retryResourceIds.includes(child))continue;
          if((options.known||[]).some(k=>k.resourceId===child&&k.version===file.eTag))continue;
          try{const item=await graphRead(connection,child);item.metadata.approvedParent=resourceId;items.push(item);}
          catch(error){errors.push({resourceId:child,message:error.message,code:error.code});}
        }
        url=page['@odata.nextLink'];
      }while(url);
    }
    await walk(itemId);return{items,errors};
  }
  async function post(connection, resourceId, message) {
    assert(connection, resourceId, 'disclose');
    const text = String(message.text || '');
    if (!text.startsWith('[교육용 AI') && !text.startsWith('[교육용 OJT')) throw fail('교육용 AI 또는 교육용 OJT 표시가 필요합니다.', 'AI_LABEL');
    if (connection.provider === 'teams') {
      const { channel, thread } = executionLocation('teams', resourceId);
      if (env.OJT_TEAMS_PILOT !== 'true' || channel !== connection.teamsPilot?.resourceId) throw fail('승인된 Teams 교육 위치만 게시할 수 있어요.', 'PERMISSION');
      return teamsExecution.post(await token(connection, false), channel, { text, card: Boolean(message.blocks), thread_ts: thread });
    }
    if (connection.provider !== 'slack') throw fail('승인된 Slack 또는 Teams 교육 위치가 필요합니다.', 'UNSUPPORTED_POST');
    const [channel, thread] = resourceId.split(':');
    return slack(connection, 'chat.postMessage', { channel, thread_ts: message.threadTs || thread, text, blocks: message.blocks, client_msg_id: message.idempotencyKey || randomUUID(), unfurl_links: false, unfurl_media: false }, true);
  }
  async function assertAudience(connection, resourceId, actorId) {
    assert(connection,resourceId);assert(connection,resourceId,'disclose');
    if (connection.provider === 'teams') {
      const { channel } = executionLocation('teams', resourceId);
      if (env.OJT_TEAMS_PILOT !== 'true' || connection.teamsPilot?.resourceId !== channel || connection.teamsPilot?.actorId !== actorId) throw fail('승인된 Teams 교육 채널과 입사자를 확인해 주세요.', 'AUDIENCE');
      const access = await token(connection);
      const [info, sender, members] = await Promise.all([teamsExecution.channelInfo(access, channel), teamsExecution.identity(access), teamsExecution.members(access, channel)]);
      const senderId = sender.id?.toLowerCase();
      const memberIds = members.map(member => member.id?.toLowerCase());
      if (info.membershipType !== 'private' || !senderId || senderId === actorId || memberIds.length !== 2 || !memberIds.includes(actorId) || !memberIds.includes(senderId)) throw fail('교육 발송 계정과 입사자 한 명만 있는 비공개 Teams 채널을 사용해 주세요.', 'AUDIENCE');
      return { channel, teamId: channel.split(':')[1], memberIds, botUserId: senderId, verifiedAt: new Date().toISOString() };
    }
    if(connection.provider!=='slack')throw fail('현재 학습자 공개 범위 검증은 Slack에서 제공합니다.','AUDIENCE_UNSUPPORTED');
    if(!/^[UW][A-Z0-9]+$/.test(actorId||''))throw fail('입사자의 실제 Slack 사용자 ID를 확인해 주세요.','AUDIENCE');
    const channel=resourceId.split(':')[0];
    const info=(await slack(connection,'conversations.info',{channel})).channel;
    if(!info||info.is_mpim||(!info.is_private&&!info.is_im)||info.is_ext_shared||info.is_pending_ext_shared)throw fail('입사자 한 명과 승인된 참관자만 있는 비공개 교육 채널 또는 AI와의 개인 대화를 사용해 주세요.','AUDIENCE');
    const auth=await slack(connection,'auth.test',{},true);
    if(!/^[UW][A-Z0-9]+$/.test(auth.user_id||''))throw fail('게시하는 AI 앱의 사용자 ID를 확인할 수 없습니다.','AUDIENCE');
    if(connection.slackTeamId&&auth.team_id!==connection.slackTeamId)throw fail('연결된 Slack 회사와 게시 계정의 회사가 다릅니다.','AUDIENCE');
    const observerIds=connection.observerIds||[];
    if(!Array.isArray(observerIds)||observerIds.length>50||observerIds.some(id=>!/^[UW][A-Z0-9]+$/.test(id)))throw fail('승인된 참관자 사용자 ID를 확인해 주세요.','AUDIENCE');
    const memberIds=[];let cursor;let pages=0;
    do{
      const page=await slack(connection,'conversations.members',{channel,limit:100,cursor});
      memberIds.push(...(page.members||[]));cursor=page.response_metadata?.next_cursor;
      if(++pages>10&&cursor)throw fail('교육 채널의 참여자 범위를 확인할 수 없어 보류했습니다.','AUDIENCE');
    }while(cursor);
    const allowed=new Set([actorId,auth.user_id,...observerIds]);
    if(!memberIds.includes(actorId)||!memberIds.includes(auth.user_id)||memberIds.some(id=>!allowed.has(id)))throw fail('교육 채널에 승인되지 않은 참여자가 있습니다. 입사자·AI·승인 참관자만 남긴 뒤 다시 확인해 주세요.','AUDIENCE');
    if(info.is_im&&info.user&&info.user!==actorId)throw fail('입사자 본인의 AI 개인 대화가 아닙니다.','AUDIENCE');
    return{channel,teamId:auth.team_id,memberIds:[...new Set(memberIds)],botUserId:auth.user_id,observerIds,verifiedAt:new Date().toISOString()};
  }
  async function probe(connection) {
    const result = { open: false, sourceRead: false, practiceRead: false, post: false, handoff: false, verifiedAt: new Date().toISOString(), resources: [], errors: [] };
    for (const resourceId of connection.resourceIds || []) {
      const item = { resourceId, sourceRead: false, practiceRead: false, post: false, handoff: false };
      try {
        if (isStorage(connection.provider)) {
          assert(connection, resourceId);
          const access = await token(connection);
          const info = await storage.metadata(connection.provider, access, resourceId);
          if (!info) throw fail('지원되는 파일이나 폴더를 선택해 주세요.', 'RESOURCE');
          if (info.kind === 'folder') await storage.list(connection.provider, access, resourceId);
          else { await storage.read(connection.provider, access, resourceId); item.practiceRead = true; }
          item.sourceRead = true; result.open = true;
        } else if (connection.provider === 'google') {
          const headers = { Authorization: `Bearer ${await token(connection)}` };
          assert(connection, resourceId);
          const info = await googleMeta(headers, resourceId);
          if (info.trashed) throw fail('삭제된 Google Drive 자료입니다.', 'RESOURCE');
          if (info.mimeType === googleFolder) {
            const query = new URLSearchParams({ q: `'${resourceId}' in parents and trashed=false`, pageSize: '1', fields: 'files(id)', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' });
            await (await request('https://www.googleapis.com/drive/v3/files?' + query, { headers })).json();
          } else { await googleRead(headers, resourceId, info); item.practiceRead = true; }
          item.sourceRead = true; result.open = true;
        } else if(usesGraphDrive(connection.provider)){
          assert(connection,resourceId);const[driveId,itemId]=resourceId.split(':');
          if(!driveId||!itemId||!/^[a-zA-Z0-9!._-]+$/.test(driveId+itemId))throw fail('Graph 리소스 형식을 확인해 주세요.','RESOURCE');
          const base=`https://graph.microsoft.com/v1.0/drives/${encodeURIComponent(driveId)}/items/${encodeURIComponent(itemId)}`;
          const headers={Authorization:`Bearer ${await token(connection)}`};const info=await(await request(base,{headers})).json();
          if(info.folder && connection.provider !== 'forms-workbook'){await(await request(`${base}/children?$top=1`,{headers})).json();item.sourceRead=true;item.practiceRead=false;result.open=true;}
          else {await read(connection,resourceId);item.sourceRead=true;item.practiceRead=true;result.open=true;}
        }else{await read(connection, resourceId); item.sourceRead = true; item.practiceRead = true; result.open = true;}
      }
      catch (error) { item.error = error.message; result.errors.push(error.message); }
      const training=connection.trainingResourceId;
      const trainingTarget=Boolean(training&&isResourceAllowed(connection,training)&&(resourceId===training||resourceId.startsWith(`${training}:`)));
      if (connection.provider === 'slack' && trainingTarget && connection.probePost === true && connection.approved?.disclose) {
        try { await post(connection, resourceId, { text: '[교육용 AI · 연결 확인] 교육 공간의 메시지 게시 연결을 확인했습니다.' }); item.post = true; }
        catch (error) { item.postError = error.message; result.errors.push(error.message); }
      }
      // Webhook receipt must be independently verified by an actual signed event.
      item.handoff = connection.provider === 'slack' && item.practiceRead && Boolean(connection.handoffVerifiedAt) && Boolean(connection.handoffVerifiedResourceId) && (resourceId===connection.handoffVerifiedResourceId||resourceId.startsWith(`${connection.handoffVerifiedResourceId}:`));
      result.resources.push(item);
    }
    for (const key of ['sourceRead', 'practiceRead']) result[key] = result.resources.length > 0 && result.resources.every(r => r[key]);
    for (const key of ['post', 'handoff']) result[key] = result.resources.some(r => r[key]);
    return result;
  }
  async function verifySlackTrainingChannel(connection, resourceId) {
    assert(connection, resourceId);
    const identity = await slack(connection, 'auth.test', {}, true);
    const { channel } = await slack(connection, 'conversations.info', { channel: resourceId });
    if (!channel?.is_private || !channel.is_member || channel.is_archived || channel.is_shared || channel.is_ext_shared) {
      throw fail('봇이 참여 중인 비공개 교육 채널을 확인해 주세요.', 'CHANNEL');
    }
    const history = await slack(connection, 'conversations.history', { channel: resourceId, limit: 15 });
    const ownMessage = history.messages?.find(message => message.user === identity.user_id && message.text?.startsWith('[교육용 AI · 연결 확인]'));
    let threadVerified = false;
    if (ownMessage) {
      const thread = await slack(connection, 'conversations.replies', { channel: resourceId, ts: ownMessage.ts, limit: 1 });
      threadVerified = Boolean(thread.messages?.some(message => message.ts === ownMessage.ts));
    }
    return { teamId: identity.team_id, name: channel.name, postVerified: Boolean(ownMessage), threadVerified };
  }
  async function demoLearner(connection, channel) {
    assert(connection, channel);
    const identity = await slack(connection, 'auth.test', {}, true);
    const members = await slack(connection, 'conversations.members', { channel, limit: 20 });
    const learners = (members.members || []).filter(id => id !== identity.user_id);
    if (members.response_metadata?.next_cursor || learners.length !== 1) throw fail('데모 채널에는 테스트 입사자 한 명과 봇만 있어야 해요.', 'AUDIENCE');
    await assertAudience(connection, channel, learners[0]);
    return learners[0];
  }
  return { read, collect, post, probe, assertAudience, verifySlackTrainingChannel, demoLearner };
}
