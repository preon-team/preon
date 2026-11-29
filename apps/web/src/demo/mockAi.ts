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
  // Simulated local authoring delay; zero external AI API calls or customer data egress.
  await new Promise((resolve) => setTimeout(resolve, 420));

  const cleanTitle =
    customTitle.trim() || `${source.title} · ${kind}유형 학습 초안`;
  const id = `cnt-ai-${Date.now()}`;

  const summaryCards =
    kind === "A"
      ? [
          `핵심 기준 (${source.title}): ${source.excerpt}`,
          "출처 범위 · 승인된 교육자료 발췌만을 반영했으며 입사 서류 및 개인정보 원문은 제외됩니다.",
          "실무 적용 · 업무 기준이 불명확할 때는 팀 공유 보드의 최신 게시 문서를 우선 확인합니다.",
        ]
      : [
          `핵심 기준 (${source.title}): ${source.excerpt}`,
          "검수 안내 · 생성된 초안은 담당자 검토 및 승인 후 별도 게시를 거쳐 여정에 연결할 수 있습니다.",
        ];

  const steps =
    kind === "A"
      ? [
          {
            id: `${id}-s1`,
            prompt:
              "위 핵심 가이드 요약의 업무 기준을 확인하고 실무에 적용할 준비가 되었나요?",
            contextCard: `유형 A · 출처: ${source.title}`,
            choices: [
              {
                id: "confirm-a",
                label: "핵심 업무 기준을 모두 확인했고 실무에 적용하겠습니다.",
                correct: true,
                feedback: "확인 완료! 핵심 가이드 학습을 마쳤습니다.",
              },
            ],
          },
        ]
      : kind === "B"
        ? [
            {
              id: `${id}-s1`,
              prompt: `다음 상황 중 '${source.title}' 원칙에 가장 알맞은 행동은 무엇인가요?`,
              contextCard: `유형 B · 실무 상황 판단`,
              choices: [
                {
                  id: "follow-policy",
                  label:
                    "승인된 팀 공유 기준과 지정된 보안 경로를 먼저 확인한 뒤 진행한다",
                  correct: true,
                  feedback:
                    "정확합니다! 승인된 기준과 보안 경계를 지킨 올바른 판단입니다.",
                },
                {
                  id: "bypass-policy",
                  label:
                    "빠른 처리를 위해 개인 메신저나 임의 문서에 복사해 전달한다",
                  correct: false,
                  feedback:
                    "보안 및 기록 일관성 원칙에 어긋납니다. 팀 공유 기준을 다시 확인해 보세요.",
                },
              ],
            },
          ]
        : [
            {
              id: `${id}-s1`,
              prompt:
                "1단계 · 상황 확인: 팀 요청에 필수 조건이 빠져 있을 때 먼저 확인해야 할 행동은?",
              contextCard: `유형 C · 2단계 실무 시뮬레이션 · 출처: ${source.title}`,
              requesterReply:
                "요청자 회신: “목적은 신규 팀원 안내이며, 목요일 오후 3시까지 요약본 초안이 필요합니다.”",
              choices: [
                {
                  id: "clarify-first",
                  label: "목적·기한·전달 형식을 먼저 질문해 명확히 확인한다",
                  correct: true,
                  feedback:
                    "확인 질문이 정확해 요청자로부터 구체적인 조건을 회신받았습니다.",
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
                "확인 완료: 목요일 15:00 요약본 초안 · 사내 협업 기준 준수",
              choices: [
                {
                  id: "report-confirmed",
                  label:
                    "확인된 기한(목요일 15시)과 산출물 범위를 공유 보드에 기록해 회신한다",
                  correct: true,
                  feedback:
                    "완벽합니다! 확인된 조건을 명확히 공유해 실무 시뮬레이션을 완료했습니다.",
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
      editRevision: 1,
      summaryCards,
      steps,
      updatedAt: formatNow(),
    },
    disclaimer: "승인된 교육자료 발췌 기반 자동 초안 생성 완료",
  };
}
