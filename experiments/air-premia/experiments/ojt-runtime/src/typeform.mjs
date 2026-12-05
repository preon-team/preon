import { createHash } from 'node:crypto';

export function createTypeform({ fetchImpl = fetch } = {}) {
  async function get(path, token) {
    const response = await fetchImpl('https://api.typeform.com/' + path, {
      headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw Object.assign(new Error('Typeform 양식 또는 응답 읽기 권한을 확인해 주세요 (' + response.status + ').'), { code: 'TYPEFORM_READ' });
    return response.json();
  }
  async function list(token) {
    const result = [];
    for (let page = 1; page <= 10; page++) {
      const data = await get('forms?page_size=100&page=' + page, token);
      for (const form of data.items || []) result.push({ id: form.id, name: form.title });
      if (page >= Number(data.page_count || 1)) break;
    }
    return result;
  }
  async function read(token, id) {
    if (!/^[A-Za-z0-9_-]{3,100}$/.test(id)) throw new Error('Typeform 양식 ID를 확인해 주세요.');
    const form = await get('forms/' + id, token);
    const data = await get('forms/' + id + '/responses?page_size=200&response_type=completed', token);
    if (Number(data.total_items) > 200) throw Object.assign(new Error('완료 응답이 200개를 넘어요. 교육용 양식을 따로 선택해 주세요.'), { code: 'SCOPE_TOO_LARGE' });
    const fields = (form.fields || []).map(({ id, title, type }) => ({ id, title, type }));
    const fieldTypes = new Map(fields.map(field => [field.id, field.type]));
    const responses = (data.items || []).map(item => ({
      submittedAt: item.submitted_at,
      answers: (item.answers || []).filter(answer => ['choice', 'choices', 'number', 'boolean', 'date'].includes(answer.type) && fieldTypes.has(answer.field?.id))
        .map(answer => ({ field: answer.field.id, value: answer[answer.type] })),
    }));
    const text = JSON.stringify({ fields, responses });
    return { resourceId: id, title: form.title || 'Typeform 교육 설문', version: createHash('sha256').update(text).digest('hex'), text,
      metadata: { responseCount: responses.length, omitted: '자유 입력·연락처·숨김 필드와 추적 메타데이터 제외', modifiedAt: responses.map(r => r.submittedAt).filter(Boolean).sort().at(-1) } };
  }
  return { list, read };
}
