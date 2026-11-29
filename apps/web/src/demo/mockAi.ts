import type {
  ContentKind,
  LearningContent,
  SyntheticSource,
} from "./contracts";

function formatNow() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  return `2026-11-29 ${hh}:${mm}`;
}

export async function generateMockAiDraft(
  source: SyntheticSource,
  kind: ContentKind,
  customTitle: string,
): Promise<{ content: LearningContent; disclaimer: string }> {
  // Explicit simulated delay; zero external AI API calls or real customer data.
  await new Promise((resolve) => setTimeout(resolve, 450));

  const cleanTitle =
    customTitle.trim() ||
    `${source.title.replace(" (합성)", "")} · AI 초안 (${kind}유형)`;
  const id = `cnt-ai-${Date.now()}`;

  const summaryCards =
    kind === "A"
      ? [
          `출처 요약 (${source.title}): ${source.excerpt}`,
          "핵심 체크 · 교육 자료의 승인 발췌 범위만 반영했으며 HR 원문·개인정보는 제외되었습니다(BR-13).",
          "실무 적용 · 업무 중 불명확한 기준은 팀 공유 보드의 최신 게시본을 1차 근거로 참조합니다.",
        ]
      : [
          `출처 요약 (${source.title}): ${source.excerpt}`,
          "주의 사항 · 초안 생성 직후에는 ‘초안’ 상태이며 기업 검수 승인과 별도 게시가 완료되어야 배정할 수 있습니다.",
        ];

  const steps =
    kind === "A"
      ? [
          {
            id: `${id}-s1`,
            prompt:
              "위 모의 AI 요약 카드의 핵심 기준을 확인하고 실무 적용에 동의하나요?",
            contextCard: `유형 A · 출처: ${source.title} (모의 AI 생성 초안)`,
            choices: [
              {
                id: "confirm-a",
                label: "승인된 요약 기준을 확인했고 업무에 적용하겠습니다.",
                correct: true,
                feedback: "확인 완료! 유형 A 활동 이수가 기록되었습니다.",
              },
            ],
          },
        ]
      : kind === "B"
        ? [
            {
              id: `${id}-s1`,
              prompt: `다음 상황 중 '${source.title}' 원칙에 부합하는 행동은 무엇인가요?`,
              contextCard: `유형 B(상황 선택형) · 출처 기반 모의 시나리오`,
              choices: [
                {
                  id: "follow-policy",
                  label:
                    "승인된 팀 공유 기준과 지정된 보안 경로를 먼저 확인한 뒤 진행한다",
                  correct: true,
                  feedback:
                    "정확합니다! 승인 기준과 경계를 지킨 올바른 판단입니다.",
                },
                {
                  id: "bypass-policy",
                  label:
                    "빠른 처리를 위해 개인 메신저·임의 문서에 복사해 전달한다",
                  correct: false,
                  feedback:
                    "보안 및 기록 일관성 원칙에 어긋납니다. 다시 선택해 주세요.",
                },
              ],
            },
          ]
        : [
            {
              id: `${id}-s1`,
              prompt:
                "1단계 · 상황 확인: 팀 요청에 필수 조건이 빠져 있을 때 먼저 확인해야 할 행동은?",
              contextCard: `유형 C(대화·확인형) · 출처: ${source.title}`,
              requesterReply:
                "요청자 회신(모의): “목적은 신규 팀원 안내이며, 목요일 오후 3시까지 요약본 초안이 필요합니다.”",
              choices: [
                {
                  id: "clarify-first",
                  label: "목적·기한·전달 형식을 먼저 질문해 명확히 확인한다",
                  correct: true,
                  feedback:
                    "확인 질문이 정확해 요청자로부터 명확한 조건을 회신받았습니다.",
                },
                {
                  id: "assume-first",
                  label: "질문 없이 임의 기준으로 바로 초안을 작성한다",
                  correct: false,
                  feedback:
                    "임의 가정은 재작업을 유발합니다. 확인 질문부터 선택해 주세요.",
                },
              ],
            },
            {
              id: `${id}-s2`,
              prompt:
                "2단계 · 최종 보고: 확인된 조건을 어떻게 정리해 공유할까요?",
              contextCard:
                "확인 완료: 목요일 15:00 요약본 초안 · 출처 기준 준수",
              choices: [
                {
                  id: "report-confirmed",
                  label:
                    "확인된 기한(목요일 15시)과 산출물 범위를 공유 보드에 기록해 회신한다",
                  correct: true,
                  feedback:
                    "완벽합니다! 유형 C 2단계 시뮬레이션을 완료했습니다.",
                },
                {
                  id: "report-unverified",
                  label: "개인 메모에만 적어두고 별도 회신 없이 종료한다",
                  correct: false,
                  feedback:
                    "공유 보드 기록과 회신이 필요합니다. 다시 선택해 주세요.",
                },
              ],
            },
          ];

  return {
    content: {
      id,
      title: cleanTitle,
      kind,
      sourceId: source.id,
      sourceTitle: source.title,
      generatedByMockAi: true,
      status: "draft",
      version: 1,
      summaryCards,
      steps,
      updatedAt: formatNow(),
    },
    disclaimer:
      "모의 AI 응답 (외부 AI API 미호출 · 승인된 합성 교육자료 발췌 기반)",
  };
}
