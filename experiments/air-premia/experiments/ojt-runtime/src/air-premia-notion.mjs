const endpoint = 'https://api.notion.com/v1';
const title = 'PreOn 교육용 · 업무보고서 작성 가이드';
const guidance = [
  '공통 OJT용 가상 자료입니다. 운영 규정이나 실제 고객 정보가 포함되어 있지 않습니다.',
  '보고 목적과 조사한 기간을 먼저 적고, 사실과 추정을 구분하세요.',
  '문제를 제기할 때는 문의 유형, 빈도 또는 처리 시간처럼 확인한 근거와 개선 방향을 함께 적으세요.',
  '검토자가 최신 작업본을 찾을 수 있도록 링크와 변경 내용을 남겨 주세요.',
];
export const airPremiaGuideText = guidance.join('\n');

export async function prepareAirPremiaNotion(token, parent, fetchImpl = fetch) {
  if (!/^[a-f0-9]{32}$/i.test(parent || '')) throw new Error('승인된 교육용 Notion 상위 페이지가 필요해요.');
  const request = async (path, payload) => {
    const response = await fetchImpl(endpoint + path, {
      method: payload ? 'POST' : 'GET', redirect: 'error', signal: AbortSignal.timeout(12000),
      headers: { Authorization: 'Bearer ' + token, 'Notion-Version': '2022-06-28', 'Content-Type': 'application/json' },
      ...(payload && { body: JSON.stringify(payload) }),
    }).catch(() => { throw Object.assign(new Error('Notion 교육 페이지 연결을 확인해 주세요.'), { status: 503 }); });
    if (!response.ok) throw Object.assign(new Error(`Notion 교육 페이지 요청이 거절됐어요 (${response.status}). 교육 앱의 콘텐츠 읽기·삽입 권한을 확인해 주세요.`), { status: 409 });
    return response.json();
  };
  const existing = [];
  let cursor = '';
  do {
    const listing = await request('/blocks/' + parent + '/children?' + new URLSearchParams({ page_size: '100', ...(cursor && { start_cursor: cursor }) }));
    existing.push(...(listing.results || []).filter(row => row.type === 'child_page' && row.child_page?.title === title));
    if (existing.length > 1) throw Object.assign(new Error('같은 이름의 교육 가이드가 둘 이상 있어요.'), { status: 409 });
    cursor = listing.has_more ? listing.next_cursor : '';
  } while (cursor);
  const richText = text => [{ type: 'text', text: { content: text } }];
  const page = existing[0] || await request('/pages', {
    parent: { type: 'page_id', page_id: parent },
    properties: { title: { type: 'title', title: richText(title) } },
    children: guidance.map(text => ({ object: 'block', type: 'paragraph', paragraph: { rich_text: richText(text) } })),
  });
  const id = page?.id?.replaceAll('-', '');
  if (!/^[a-f0-9]{32}$/i.test(id || '')) throw Object.assign(new Error('생성된 Notion 가이드의 ID를 확인하지 못했어요.'), { status: 409 });
  return { id, url: 'https://www.notion.so/' + id };
}
