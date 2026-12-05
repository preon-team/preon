import { sampleUrl } from './sample.mjs';

const api = 'https://api.github.com/repos/kubernetes/website';
const merge = '7a313b56005bb1b0cadcbf06e86cc9098e3d5840';

async function read(path) {
  const response = await fetch(api + path, {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'GCS9-OJT-Authoring' },
    redirect: 'error', signal: AbortSignal.timeout(6000)
  });
  if (!response.ok) throw new Error('HTTP ' + response.status);
  return response.json();
}

const line = (value) => typeof value === 'string' ? value.trim() : '';

function located(stage, visibility, locator, row, text) {
  return {
    stage, visibility, locator, resourceId: String(row.id),
    version: row.updated_at || row.created_at,
    url: row.html_url || sampleUrl, text, kind: 'original', approved: false
  };
}

export async function readPublicEvidence(get = read) {
  const sources = [
    ['request', '/pulls/55959', (row) => {
      const content = [row.title, row.body].map(line).filter(Boolean).join('\n');
      if (row.number !== 55959 || !/5004/.test(content) || !/\bGA\b/i.test(content)) return null;
      return located('request', 'staff', 'PR 본문의 변경 요청과 연결 이슈', row, content);
    }],
    ['review', '/pulls/55959/comments?per_page=100', (rows) => {
      const row = rows.find((item) => item.created_at?.startsWith('2026-06-14') &&
        /feature.state|shortcode|nothing to enable/i.test(line(item.body)));
      return row ? located('review', 'staff', '6월 14일 문서 검토 댓글', row, line(row.body)) : null;
    }],
    ['result', '/commits/' + merge, (row) => {
      const files = row.files?.filter((file) => typeof file.patch === 'string' &&
        /DRAExtendedResource\.md|dynamic-resource-allocation\.md/.test(file.filename)) || [];
      if (row.sha !== merge || !files.length) return null;
      return {
        stage: 'result', visibility: 'comparison', locator: 'dev-1.37 병합 커밋의 문서 변경분',
        resourceId: 'website-commit-' + row.sha, version: row.sha, url: row.html_url,
        text: '2026년 7월 15일 Kubernetes 문서 브랜치에 병합된 변경입니다.\n\n' +
          files.map((file) => file.filename + '\n' + file.patch).join('\n\n'),
        kind: 'original', approved: false
      };
    }],
    ['followup', '/issues/55959/comments?per_page=100', (rows) => {
      const row = rows.find((item) => item.created_at?.startsWith('2026-07-22') &&
        /Tracked for Docs Freeze/i.test(line(item.body)));
      return row ? located('followup', 'successor', '7월 22일 문서 동결 추적 댓글', row, line(row.body)) : null;
    }]
  ];
  const results = await Promise.allSettled(sources.map(async ([stage, path, select]) => {
    const item = select(await get(path));
    if (!item?.version || !item.resourceId || !item.text) throw new Error('대상 기록을 확인하지 못했어요.');
    return item;
  }));
  return {
    items: results.flatMap((result) => result.status === 'fulfilled' ? [result.value] : []),
    unavailable: results.flatMap((result, index) => result.status === 'rejected' ? [sources[index][0]] : [])
  };
}
