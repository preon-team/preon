import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  isHireAssigned,
  nextRecommendedActivity,
  summarizePreboardingDocs,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";
import { GuideCharacter, type GuideMood } from "./GuideCharacter";
import { useGuide } from "./GuideContext";

interface QuickFaq {
  question: string;
  answer: string;
}

export function PreOnGuide() {
  const { state, activeHire, setPreboardingStep } = useDemo();
  const {
    minimized,
    expanded,
    setMinimized,
    setExpanded,
    celebrationTrigger,
    spaceBridge,
    learningBridge,
  } = useGuide();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedFaq, setSelectedFaq] = useState<QuickFaq | null>(null);
  const [recentCelebrate, setRecentCelebrate] = useState(false);

  useEffect(() => {
    if (celebrationTrigger === 0) return;
    setRecentCelebrate(true);
    const timer = window.setTimeout(() => setRecentCelebrate(false), 4000);
    return () => window.clearTimeout(timer);
  }, [celebrationTrigger]);

  useEffect(() => {
    setSelectedFaq(null);
  }, [location.pathname, activeHire.preboardingStep]);

  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);
  const docSummary = summarizePreboardingDocs(state, activeHire.id);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const scanFailedDoc = hireDocs.find((d) => d.reviewStatus === "scan_failed");
  const revisionDoc = hireDocs.find(
    (d) => d.reviewStatus === "changes_requested",
  );

  const path = location.pathname;
  const isSpace = path.startsWith("/employee/space");
  const isLearning = path.startsWith("/employee/learn");
  const isJourney = path.startsWith("/employee/journey");
  const isProfile = path.startsWith("/employee/profile");
  const isPreboarding =
    path.startsWith("/employee/preboarding") ||
    (path === "/employee" && activeHire.onboardingPhase === "preboarding");

  let mood: GuideMood = "idle";
  let shortLine: string;
  let detailTitle: string;
  let detailBody: string;
  let ctaLabel: string | null = null;
  let ctaAction: (() => void) | null = null;
  let secondaryLabel: string | null = null;
  let secondaryAction: (() => void) | null = null;
  let faqs: QuickFaq[];

  if (recentCelebrate || (isLearning && learningBridge?.completed)) {
    mood = "celebrating";
  } else if (isSpace && spaceBridge?.isGuided) {
    mood = "moving";
  } else if (nextAct || scanFailedDoc || !activeHire.offerAccepted) {
    mood = "guiding";
  }

  if (isSpace) {
    if (spaceBridge?.isGuided) {
      shortLine = `${spaceBridge.recommendedRoomLabel ?? "목표 구역"}으로 함께 이동하고 있어요.`;
      detailTitle = "가상 오피스 동행 중";
      detailBody =
        "열린 복도 경로를 따라 이동하고 있어요. 언제든 동행을 멈추고 직접 오피스를 둘러보실 수 있어요.";
      secondaryLabel = "동행 중단하기";
      secondaryAction = spaceBridge.onStopGuide;
    } else if (spaceBridge?.canRequestGuide && spaceBridge.onRequestConsent) {
      shortLine = `다음 미션이 있는 ‘${spaceBridge.recommendedRoomLabel}’로 안내할까요?`;
      detailTitle = "다음 오피스 공간 추천";
      detailBody = `현재 위치는 ‘${spaceBridge.currentRoomLabel ?? "중앙 복도"}’예요. ‘${spaceBridge.recommendedMissionTitle ?? "다음 활동"}’이 있는 공간까지 동행해 드릴 수 있어요.`;
      ctaLabel = "Guide 동행 요청";
      ctaAction = () => {
        setExpanded(false);
        spaceBridge.onRequestConsent?.();
      };
    } else if (!nextAct && assigned) {
      mood = "celebrating";
      shortLine = "모든 오피스 미션을 완주했어요! 자유롭게 둘러보세요.";
      detailTitle = "가상 회사 탐험 완료";
      detailBody =
        "배정된 온보딩 활동을 모두 마쳤어요. 각 방의 동료를 클릭해 인사말과 팀 문화 노트를 확인해 보세요.";
    } else {
      shortLine = "방 핀이나 동료를 클릭해 바로 이동해 보세요.";
      detailTitle = "2.5D 가상 오피스 안내";
      detailBody =
        "가상 오피스에서 완료한 활동도 온보딩 여정 지도와 동일하게 통합 기록됩니다.";
    }
    faqs = [
      {
        question: "가상 오피스에서 완료해도 진도가 같나요?",
        answer:
          "네! 가상 오피스와 여정 지도는 같은 학습 기록을 공유하므로 편한 경로에서 진행하시면 됩니다.",
      },
      {
        question: "Guide 동행은 언제든 멈출 수 있나요?",
        answer:
          "이동 전 동의를 먼저 확인하며, 동행 중에도 ‘동행 중단’ 버튼으로 즉시 직접 이동으로 전환할 수 있어요.",
      },
    ];
  } else if (isLearning && learningBridge) {
    if (learningBridge.completed) {
      mood = "celebrating";
      shortLine = "활동을 완료했어요! 다음 여정으로 이어갈까요?";
      detailTitle = "학습 완료 축하드려요";
      detailBody = `‘${learningBridge.activityTitle}’ 이수가 안전하게 저장되었습니다.${nextAct ? ` 다음 추천 활동은 ‘${nextAct.title}’예요.` : " 모든 배정 활동을 완주했어요!"}`;
      if (nextAct) {
        ctaLabel = `다음 활동: ${nextAct.title}`;
        ctaAction = () => {
          setExpanded(false);
          navigate(`/employee/learn/${nextAct.id}?channel=journey`);
        };
      } else {
        ctaLabel = "온보딩 여정 지도로 돌아가기";
        ctaAction = () => {
          setExpanded(false);
          navigate("/employee/journey");
        };
      }
    } else {
      mood = "guiding";
      const kindHint =
        learningBridge.contentKind === "A"
          ? "핵심 원칙을 읽고 실무에 적용할 기준을 확인해 보세요."
          : learningBridge.contentKind === "B"
            ? "팀 전체가 최신 변경 사항과 의사결정 근거를 놓치지 않는 방법을 고르시면 좋아요."
            : learningBridge.stepIndex === 0
              ? "1단계 힌트: 추측으로 바로 시작하지 말고 목적·대상·산출물·기한 4가지를 먼저 확인해 보세요."
              : "2단계 힌트: 요청자가 알려준 조건을 그대로 정리해 합의 회신을 남기면 실수를 막을 수 있어요.";
      shortLine = `${learningBridge.ojtCode ? `${learningBridge.ojtCode} · ` : ""}${learningBridge.stepIndex + 1}/${learningBridge.totalSteps}단계 진행 중이에요.`;
      detailTitle = `${learningBridge.activityTitle} 실무 힌트`;
      detailBody = kindHint;
    }
    faqs = [
      {
        question: "중간에 페이지를 닫아도 진행 단계가 남나요?",
        answer:
          "네, 2단계 OJT의 1단계를 통과하면 중간 상태가 자동 저장되어 새로고침해도 이어서 진행할 수 있어요.",
      },
      {
        question: "오답을 선택하면 불이익이 있나요?",
        answer:
          "전혀 없습니다. 왜 다른 선택이 더 안전한지 피드백을 확인하고 다시 선택해 실무 감각을 익히는 과정이에요.",
      },
    ];
  } else if (isPreboarding) {
    const step = activeHire.preboardingStep;
    if (step === 0) {
      shortLine =
        "합격을 축하드려요! 축하 영상을 보거나 입사 제안으로 이어가세요.";
      detailTitle = "1단계 · 합격 안내";
      detailBody =
        "합격 축하 영상과 합류할 팀의 주요 역할을 먼저 살펴본 뒤, 2단계 입사 제안 확인으로 이동해 보세요.";
      ctaLabel = "2단계 입사 제안으로 이동";
      ctaAction = () => {
        setExpanded(false);
        setPreboardingStep(activeHire.id, 1);
      };
    } else if (step === 1) {
      shortLine = activeHire.offerAccepted
        ? "입사 제안 수락을 마쳤어요! 함께할 회사·팀을 만나볼까요?"
        : "제안 조건을 확인하고 성함 입력 후 수락을 완료해 주세요.";
      detailTitle = "2단계 · 입사 제안 확인";
      detailBody = activeHire.offerAccepted
        ? "입사 제안 수락이 HR 화면에 반영되었습니다. 다음 단계에서 팀원 4명과 조직도를 살펴보세요."
        : "입사 제안 수락은 합류 의사 확인 단계이며, 법적 효력이 있는 외부 전자근로계약은 4단계에서 별도로 진행됩니다.";
      if (activeHire.offerAccepted) {
        ctaLabel = "3단계 회사·팀 소개 보기";
        ctaAction = () => {
          setExpanded(false);
          setPreboardingStep(activeHire.id, 2);
        };
      }
    } else if (step === 2) {
      shortLine =
        "첫날 함께할 동료 4명의 카드를 눌러 상세 소개를 확인해 보세요.";
      detailTitle = "3단계 · 회사 및 팀 소개";
      detailBody =
        "서유진 팀장, 박도현 사수, 윤하늘 버디, 정민호 인사 담당자 카드를 누르면 언제 도움을 요청하면 좋은지와 오피스 위치까지 바로 볼 수 있어요.";
      ctaLabel = "4단계 입사 서류로 이동";
      ctaAction = () => {
        setExpanded(false);
        setPreboardingStep(activeHire.id, 3);
      };
    } else if (step === 3) {
      if (scanFailedDoc) {
        shortLine = `‘${scanFailedDoc.title}’ 보안 검사 실패 — 정상 예시 파일로 재제출해 주세요.`;
        detailTitle = "재제출 필요 서류";
        detailBody =
          "보안 검사에서 격리된 파일은 검수되지 않습니다. 정상 예시 파일을 선택해 새 버전으로 제출해 주세요.";
      } else if (revisionDoc) {
        shortLine = `‘${revisionDoc.title}’에 HR 보완 요청이 도착했어요.`;
        detailTitle = "서류 보완 요청 확인";
        detailBody = `담당자 사유: “${revisionDoc.revisionReason ?? "보완 사유를 확인해 주세요."}”`;
      } else {
        shortLine = `필수 서류 ${docSummary.coreSubmitted}/${docSummary.coreTotal}건 제출됨 · 조건부 서류도 확인해 보세요.`;
        detailTitle = "4단계 · 입사 서류 준비";
        detailBody =
          "필수 서류를 예시 파일로 제출하면 HR 서류 검수 화면에 즉시 연동됩니다. 외부 전자근로계약은 HR 최종 확인 후 완료됩니다.";
      }
      ctaLabel = "5단계 첫 출근 안내 보기";
      ctaAction = () => {
        setExpanded(false);
        setPreboardingStep(activeHire.id, 4);
      };
    } else if (step === 4) {
      shortLine = "첫 출근 시간과 09:00~14:00 타임라인을 미리 확인해 두세요.";
      detailTitle = "5단계 · 첫 출근 안내";
      detailBody = `도착 장소는 ‘${state.preboardingConfig.firstDayLocation}’ (${state.preboardingConfig.firstDayTime})입니다. 각 일정을 펼치면 만나는 분과 세부 안내를 볼 수 있어요.`;
      ctaLabel = "6단계 환영 선물·완료로 이동";
      ctaAction = () => {
        setExpanded(false);
        setPreboardingStep(activeHire.id, 5);
      };
    } else {
      mood = activeHire.preboardingFinished ? "celebrating" : "guiding";
      shortLine =
        "환영 선물 수령 방식을 고르고 첫 출근 온보딩을 시작해 보세요!";
      detailTitle = "6단계 · 입사 전 준비 마무리";
      detailBody =
        "입사 전 준비를 마치면 온보딩 여정 지도와 2.5D 가상 오피스로 자연스럽게 이어집니다.";
    }
    faqs = [
      {
        question: "전자근로계약서와 입사 제안 수락은 다른가요?",
        answer:
          "네. 2단계 입사 제안 수락은 합류 의사 확인이며, 외부 전자근로계약은 4단계에서 링크 열람 후 HR 담당자의 최종 체결 확인을 거쳐 완료됩니다.",
      },
      {
        question: "완료한 단계를 나중에 다시 볼 수 있나요?",
        answer:
          "물론이에요! 상단 단계 레일이나 메뉴의 ‘입사 전 안내’에서 언제든 다시 열람할 수 있습니다.",
      },
    ];
  } else if (isJourney) {
    if (!assigned) {
      shortLine = "담당자가 온보딩 여정을 배정하면 지도에 활동이 열려요.";
      detailTitle = "여정 배정 대기";
      detailBody =
        "인사 담당자가 맞춤 온보딩 여정을 배정하면 Day 1~Month 1 노드가 자동으로 배치됩니다.";
    } else if (nextAct) {
      shortLine = `필수 ${prog.completedRequired}/${prog.requiredCount} 완료! 다음은 ‘${nextAct.title}’이에요.`;
      detailTitle = "온보딩 여정 지도 안내";
      detailBody = `지도 위 노드를 눌러 상세를 확인하거나 바로 시작해 보세요. 연결 공간은 ‘${zoneLabel(nextAct.zoneId)}’입니다.`;
      ctaLabel = `‘${nextAct.title}’ 시작하기`;
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
    } else {
      mood = "celebrating";
      shortLine = "필수 온보딩 여정을 모두 완주했어요!";
      detailTitle = "여정 완주 완료";
      detailBody =
        "모든 필수 활동을 마쳤어요. 완료된 노드를 눌러 언제든 복습하거나 가상 오피스를 둘러볼 수 있어요.";
    }
    faqs = [
      {
        question: "필수 활동과 선택 활동은 어떻게 다른가요?",
        answer:
          "필수 활동은 전체 온보딩 진행률에 반영되며, 선택 활동은 심화 적응을 돕는 권장 활동이에요.",
      },
    ];
  } else if (isProfile) {
    shortLine = `지금까지 필수 온보딩 ${prog.percent}%를 달성했어요.`;
    detailTitle = `${activeHire.name}님의 온보딩 기록`;
    detailBody = `학습 ${prog.completedTotal}건 이수, 가상 오피스 ${activeHire.discoveredSpaces.length}곳 탐험을 기록했습니다.`;
    if (nextAct) {
      ctaLabel = "남은 활동 이어서 하기";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
    }
    faqs = [
      {
        question: "이수 기록은 인사 평가에 쓰이나요?",
        answer:
          "아니요. 신규 입사자의 원활한 적응을 지원하기 위한 안내 지표로만 활용됩니다.",
      },
    ];
  } else {
    if (nextAct) {
      shortLine = `오늘의 추천 활동: ‘${nextAct.title}’`;
      detailTitle = `${activeHire.name}님을 위한 다음 추천`;
      detailBody = `현재 필수 온보딩 ${prog.completedRequired}/${prog.requiredCount} (${prog.percent}%) 완료 상태예요. 여정 지도나 2.5D 가상 오피스에서 바로 이어가 보세요.`;
      ctaLabel = "추천 활동 바로 시작";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
      if (activeHire.spaceEnabled) {
        secondaryLabel = "2.5D 가상 오피스 입장";
        secondaryAction = () => {
          setExpanded(false);
          navigate("/employee/space");
        };
      }
    } else {
      mood = "celebrating";
      shortLine = "모든 온보딩 미션을 완주했어요! 멋져요!";
      detailTitle = "온보딩 완료";
      detailBody =
        "한빛테크의 주요 업무 기준과 OJT를 모두 익히셨습니다. 필요한 내용은 언제든 복습할 수 있어요.";
    }
    faqs = [
      {
        question: "입사 전 안내 내용을 다시 볼 수 있나요?",
        answer:
          "상단 메뉴의 ‘입사 전 안내’에서 회사·팀 소개, 팀원 프로필, 첫 출근 일정을 언제든 다시 확인할 수 있어요.",
      },
      {
        question: "가상 오피스 탐험은 필수인가요?",
        answer:
          "선택해서 즐길 수 있는 공간이에요. 온보딩 여정 지도에서도 동일한 교육을 모두 완료할 수 있습니다.",
      },
    ];
  }

  if (minimized) {
    return (
      <div className="guide-dock guide-dock-minimized" aria-label="PreOn Guide">
        <button
          type="button"
          className="guide-fab"
          onClick={() => {
            setMinimized(false);
            setExpanded(true);
          }}
          aria-label="PreOn Guide 열기"
          title="PreOn Guide 열기"
        >
          <GuideCharacter mood={mood} size={46} />
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`guide-dock ${expanded ? "guide-dock-expanded" : "guide-dock-compact"}`}
      aria-label="PreOn Guide 상시 동행 도우미"
    >
      {expanded ? (
        <div className="guide-panel">
          <div className="guide-panel-header">
            <div className="guide-panel-identity">
              <GuideCharacter mood={mood} size={44} />
              <div>
                <strong>PreOn Guide</strong>
                <span className="guide-subtitle">상시 동행 온보딩 가이드</span>
              </div>
            </div>
            <div className="guide-panel-controls">
              <button
                type="button"
                className="guide-icon-btn"
                onClick={() => setExpanded(false)}
                aria-label="가이드 패널 접기"
                title="접기"
              >
                −
              </button>
              <button
                type="button"
                className="guide-icon-btn"
                onClick={() => {
                  setExpanded(false);
                  setMinimized(true);
                }}
                aria-label="가이드 최소화"
                title="최소화"
              >
                ×
              </button>
            </div>
          </div>

          <div className="guide-panel-body">
            <p className="guide-detail-title">{detailTitle}</p>
            <p className="guide-detail-copy">{detailBody}</p>

            {(ctaLabel || secondaryLabel) && (
              <div className="guide-panel-actions">
                {ctaLabel && ctaAction && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={ctaAction}
                  >
                    {ctaLabel}
                  </button>
                )}
                {secondaryLabel && secondaryAction && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={secondaryAction}
                  >
                    {secondaryLabel}
                  </button>
                )}
              </div>
            )}

            {faqs.length > 0 && (
              <div className="guide-faq-box">
                <span className="guide-faq-label">자주 묻는 질문</span>
                <div className="guide-faq-chips">
                  {faqs.map((faq) => (
                    <button
                      key={faq.question}
                      type="button"
                      className={`guide-faq-chip ${
                        selectedFaq?.question === faq.question
                          ? "guide-faq-chip-active"
                          : ""
                      }`}
                      onClick={() => setSelectedFaq(faq)}
                    >
                      {faq.question}
                    </button>
                  ))}
                </div>
                {selectedFaq && (
                  <div className="guide-faq-answer" role="status">
                    {selectedFaq.answer}
                  </div>
                )}
              </div>
            )}

            <p className="guide-footnote">
              현재 화면의 진행 상태에 맞춘 안내예요. 동의 없이 화면을 이동하지
              않아요.
            </p>
          </div>
        </div>
      ) : (
        <div className="guide-compact-pill">
          <button
            type="button"
            className="guide-compact-main"
            onClick={() => setExpanded(true)}
            aria-label="PreOn Guide 상세 도움말 열기"
          >
            <GuideCharacter mood={mood} size={40} />
            <span className="guide-compact-text">
              <strong className="guide-compact-name">PreOn Guide</strong>
              <span className="guide-compact-line">{shortLine}</span>
            </span>
          </button>
          <button
            type="button"
            className="guide-compact-min"
            onClick={() => setMinimized(true)}
            aria-label="가이드 최소화"
            title="최소화"
          >
            ×
          </button>
        </div>
      )}
    </aside>
  );
}
