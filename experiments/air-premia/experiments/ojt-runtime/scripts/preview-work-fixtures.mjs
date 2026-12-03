const tenantId = '00000000-0000-0000-0000-000000000017';
export const previewAtlassianSite = 'https://ojt-preview.atlassian.net';
const changed = '2026-11-15T04:00:00Z';
export function workPreviewResource(url) {
  const { origin, pathname } = url;
  if (origin === 'https://api.atlassian.com') {
    if (pathname === '/oauth/token/accessible-resources') return Response.json([{ id: tenantId, name: '교육용 Atlassian', url: previewAtlassianSite,
      scopes: ['read:jira-work', 'read:servicedesk-request', 'read:page:confluence'] }]);
    const path = pathname.replace(/^\/ex\/(?:jira|confluence)\/[^/]+/, '');
    if (path === '/rest/api/3/search/jql') return Response.json({ issues: [{ key: 'OJT-17', fields: { summary: '교육 Jira 업무' } }] });
    if (path === '/rest/api/3/issue/OJT-17') return Response.json({ key: 'OJT-17',
      fields: { summary: '교육 Jira 업무', status: { id: '1', name: '진행 중', statusCategory: { key: 'indeterminate' } }, updated: changed, description: '합성 교육 기록' } });
    if (path === '/rest/api/3/issue/OJT-17/changelog') return Response.json({ values: [], isLast: true });
    if (path === '/rest/api/3/issue/OJT-17/comment') return Response.json({ comments: [] });
    if (path === '/rest/servicedeskapi/request') return Response.json({ values: [{ issueKey: 'OJT-17' }] });
    if (path === '/rest/servicedeskapi/request/OJT-17') return Response.json({ issueKey: 'OJT-17' });
    if (/^\/rest\/servicedeskapi\/request\/OJT-17\/(?:approval|comment)$/.test(path)) return Response.json({ values: [], isLastPage: true });
    if (path === '/wiki/api/v2/pages') return Response.json({ results: [{ id: '777', title: '교육 Confluence 페이지' }] });
    if (path === '/wiki/api/v2/pages/777') return Response.json({ id: '777', title: '교육 Confluence 페이지', status: 'current',
      version: { number: 1, createdAt: changed }, body: { storage: { value: '<p>합성 교육 기록</p>' } } });
  }
  if (origin === 'https://app.asana.com') {
    if (pathname === '/api/1.0/projects/100/tasks') return Response.json({ data: [{ gid: '111', name: '교육 Asana 업무' }] });
    if (pathname === '/api/1.0/tasks/111') return Response.json({ data: { gid: '111', name: '교육 Asana 업무', completed: false, modified_at: changed, notes: '합성 업무' } });
    if (pathname === '/api/1.0/tasks/111/stories') return Response.json({ data: [] });
  }
  if (origin === 'https://www.worksapis.com') {
    if (pathname === '/v1.0/business-support/approval/documents/111') return Response.json({ approvalDocumentId: '111',
      title: '교육 결재 요청', status: 'IN-PROGRESS', userId: 'u-preview', createdTime: changed });
    if (pathname === '/v1.0/business-support/attendance/timecards/timecard-111') return Response.json({ timecardId: 'timecard-111',
      userId: 'u-preview', clockInTime: changed });
  }
  return null;
}
