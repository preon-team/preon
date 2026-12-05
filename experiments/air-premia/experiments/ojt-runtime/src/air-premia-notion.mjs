const endpoint = 'https://api.notion.com/v1';
const title = '에어프레미아 공통 OJT · 고객 문의 개선 기록';
const guidance = [
  '에어프레미아의 항공 여객서비스 상황을 바탕으로 만든 공통 OJT 합성 자료입니다.',
  '배경 · 수하물, 온라인 체크인, 일정 변경 문의가 반복됩니다. 조사 기간과 포함한 문의를 먼저 적으세요.',
  '목표 · 다음 주 개선할 항목 한 가지를 고릅니다. 유형별 건수, 평균 처리 시간, 재문의율 중 수치 두 가지를 근거로 사용하세요.',
  '현재 상태와 대안 · 관찰한 사실과 추정을 나누고, 검토한 대안 중 우선순위를 정한 이유를 기록하세요.',
  '담당과 인계 · 공항 여객서비스 선임에게 Slack으로 검토를 요청하세요. 수정 위치와 남은 조치를 교육 담당자가 확인할 수 있게 최신 작업본을 넘기세요.',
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
