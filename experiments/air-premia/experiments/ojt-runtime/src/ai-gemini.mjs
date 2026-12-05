export const DEFAULT_GEMINI_MODEL = 'gemini-3.1-flash-lite';

const fail = (code, message) => Object.assign(new Error(message), { code });
const badFormat = () => fail('AI_FORMAT', 'AI 응답 형식을 확인할 수 없어 보류했습니다.');

function providerSchema({ const: fixed, ...schema }) {
  if (schema.properties) schema.properties = Object.fromEntries(Object.entries(schema.properties).map(([key, field]) => [key, providerSchema(field)]));
  if (schema.items) schema.items = providerSchema(schema.items);
  // Gemini supports string enums. The original schema still checks boolean constants locally.
  if (typeof fixed === 'string') schema.enum = [fixed];
  return schema;
}

function matchesSchema(value, schema) {
  if (Object.hasOwn(schema, 'const') && value !== schema.const) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (schema.type === 'integer') return Number.isInteger(value);
  if (schema.type === 'array') {
    return Array.isArray(value) && value.length >= (schema.minItems ?? 0) && value.every(item => matchesSchema(item, schema.items));
  }
  if (schema.type === 'object') {
    return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
      && schema.required.every(key => Object.hasOwn(value, key))
      && Object.keys(value).every(key => Object.hasOwn(schema.properties, key) && matchesSchema(value[key], schema.properties[key]));
  }
  return typeof value === schema.type;
}

function evidencePayload(source, authoring) {
  const { id, evidenceId = id, resourceId, version, title, text, kind, url, sourceUrl, scope } = source;
  const ref = { evidenceId, resourceId, version };
  if (authoring) return { ...ref, id: evidenceId, title, text, kind, url: url || sourceUrl, scope };
  if (typeof evidenceId === 'string' && /^(work|rubric):/.test(evidenceId)) return { ...ref, title, text };
  return ref;
}

function requestData(name, input) {
  const authoring = name === 'ojt_authoring';
  const education = ['ojt_education_plan', 'ojt_education_unit', 'ojt_education_quiz'].includes(name);
  const sources = input.evidence || [];
  if (input.companyId && sources.some(source => source.companyId && source.companyId !== input.companyId)) {
    throw fail('AI_CITATION', '회사 범위에 속하지 않는 원문이 있어 검토를 보류했습니다.');
  }
  const evidence = sources.map(source => evidencePayload(source, authoring || education));
  if (education) return { evidence, topic: input.topic, title: input.title, design: input.design, scope: input.scope };
  if (authoring) {
    const { title, resourceId, sourceProvider, handoff, design } = input.project || {};
    return { catalog: input.catalog, evidence, project: { title, resourceId, sourceProvider, design, handoff: handoff && {
      action: handoff.action, pattern: handoff.pattern, receiver: handoff.receiver,
    } }, generationScope: input.generationScope };
  }
  const { code, title, learnerBrief, starter, rubric, exceptionRule } = input.task || {};
  const task = { code, title, learnerBrief, starter: starter && { template: starter.template }, rubric: rubric?.map(({ id, label }) => ({ id, label })) };
  if (name === 'ojt_review') {
    const { actorId, messageTs, occurredAt } = input.signal || {};
    return { task: { ...task, exceptionRule }, evidence, signal: { actorId, messageTs, occurredAt } };
  }
  return { task, evidence: evidence.filter(ref => typeof ref.evidenceId === 'string' && /^(work|rubric):/.test(ref.evidenceId)), progress: input.progress, conversation: input.conversation, question: input.question };
}

const citationKey = ({ evidenceId, resourceId, version }) => JSON.stringify([evidenceId, resourceId, version]);

function validateCitations(value, schema, allowed) {
  if (schema.type === 'array') value.forEach(item => validateCitations(item, schema.items, allowed));
  if (schema.type === 'object') {
    if (schema.properties.evidenceId && !allowed.has(citationKey(value))) {
      throw fail('AI_CITATION', 'AI가 인용한 원문 위치 또는 버전을 확인할 수 없어 보류했습니다.');
    }
    for (const [key, field] of Object.entries(schema.properties)) validateCitations(value[key], field, allowed);
  }
}

export async function runGemini({ fetchImpl, key, model, name, schema, prompt, data, maxOutputTokens }) {
  const input = requestData(name, data);
  let response;
  try {
    response = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      redirect: 'error',
      signal: AbortSignal.timeout(180000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: prompt }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
        generationConfig: { responseMimeType: 'application/json', responseJsonSchema: providerSchema(schema), maxOutputTokens },
      }),
    });
  } catch {
    throw fail('AI_API_ERROR', 'Gemini에 연결하지 못했습니다. 네트워크를 확인한 뒤 다시 시도해 주세요.');
  }
  if (!response.ok) throw fail('AI_API_ERROR', `Gemini 연결 오류 (${response.status}). 설정과 호출 한도를 확인해 주세요.`);

  const body = await response.json().catch(() => { throw badFormat(); });
  const candidate = body?.candidates?.[0];
  if (body?.promptFeedback?.blockReason || candidate?.finishReason !== 'STOP') {
    throw fail('AI_INCOMPLETE', 'AI 응답이 완성되지 않았습니다. 기존 근거를 유지하고 재시도해 주세요.');
  }
  const parts = candidate.content?.parts;
  if (!Array.isArray(parts)) throw badFormat();
  const output = parts.filter(part => part && !part.thought).map(part => part.text);
  if (!output.length || output.some(text => typeof text !== 'string')) throw badFormat();
  let result;
  try { result = JSON.parse(output.join('')); } catch { throw badFormat(); }
  if (!matchesSchema(result, schema)) throw badFormat();
  validateCitations(result, schema, new Set(input.evidence.map(citationKey)));
  return result;
}
