import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  isHireAssigned,
  nextRecommendedActivity,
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
  const { state, activeHire } = useDemo();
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
  }, [location.pathname]);

  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const scanFailedDoc = hireDocs.find((d) => d.reviewStatus === "scan_failed");
  const revisionDoc = hireDocs.find(
    (d) => d.reviewStatus === "changes_requested",
  );
  const missingDoc = hireDocs.find((d) => d.reviewStatus === "not_submitted");
  const openPrep = activeHire.checklist.find(
    (c) => c.kind === "prep" && !c.completed,
  );
  const contractItem = activeHire.checklist.find(
    (c) => c.kind === "external_contract",
  );

  const path = location.pathname;
  const isSpace = path.startsWith("/employee/space");
  const isLearning = path.startsWith("/employee/learn");
  const isPreboarding = path.startsWith("/employee/preboarding");
  const isJourney = path.startsWith("/employee/journey");
  const isProfile = path.startsWith("/employee/profile");

  // Determine mood and screen-aware contextual guidance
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
        "안내 경로를 따라 이동 중이에요. 원하시면 언제든 동행을 중단하고 자유롭게 둘러볼 수 있어요.";
      secondaryLabel = "동행 중단하기";
      secondaryAction = spaceBridge.onStopGuide;
    } else if (spaceBridge?.canRequestGuide && spaceBridge.onRequestConsent) {
      shortLine = `다음 미션이 있는 ‘${spaceBridge.recommendedRoomLabel}’로 안내할까요?`;
      detailTitle = "다음 오피스 구역 추천";
      detailBody = `현재 위치는 ‘${spaceBridge.currentRoomLabel ?? "오피스 통로"}’예요. ‘${spaceBridge.recommendedMissionTitle ?? "다음 활동"}’이 있는 구역까지 동행해 드릴 수 있어요.`;
      ctaLabel = "Guide 동행 요청";
      ctaAction = () => {
        setExpanded(false);
        spaceBridge.onRequestConsent?.();
      };
    } else if (!nextAct && assigned) {
      mood = "celebrating";
      shortLine = "모든 오피스 미션을 완료했어요! 자유롭게 둘러보세요.";
      detailTitle = "가상 회사 탐험 완료";
      detailBody =
        "배정된 온보딩 활동을 모두 마쳤어요. HR 오피스나 휴게 라운지를 클릭해 회사 문화 카드를 확인해 보세요.";
    } else {
      shortLine = "현재 구역의 미션을 바로 시작할 수 있어요.";
      detailTitle = "구역 미션 안내";
      detailBody =
        "가상 오피스에서 완료한 활동도 일반 온보딩 여정과 동일하게 기록됩니다.";
    }
    faqs = [
      {
        question: "가상 오피스에서 학습해도 진도가 같나요?",
        answer:
          "네! 2.5D 가상 오피스와 일반 여정 목록은 동일한 학습 기록을 공유하므로 편한 경로에서 완료하시면 됩니다.",
      },
      {
        question: "Guide 동행은 언제든 멈출 수 있나요?",
        answer:
          "이동 전 동의를 먼저 확인하며, 이동 중에도 ‘동행 중단’ 버튼으로 즉시 멈추고 직접 이동할 수 있습니다.",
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
        ctaLabel = "온보딩 여정으로 돌아가기";
        ctaAction = () => {
          setExpanded(false);
          navigate("/employee/journey");
        };
      }
    } else {
      mood = "guiding";
      const kindHint =
        learningBridge.contentKind === "A"
          ? "핵심 원칙 3가지를 읽고 확인을 선택하면 바로 이수됩니다."
          : learningBridge.contentKind === "B"
            ? "팀 전체가 최신 변경 사항을 놓치지 않는 방법을 기준으로 선택해 보세요."
            : learningBridge.stepIndex === 0
              ? "1단계 힌트: 추측으로 시작하기 전에 목적·대상·산출물·기한을 먼저 확인하는 것이 핵심이에요."
              : "2단계 힌트: 요청자가 알려준 조건을 그대로 요약 확인하고 합의 회신을 남기세요.";
      shortLine = `${learningBridge.ojtCode ? `${learningBridge.ojtCode} · ` : ""}${learningBridge.stepIndex + 1}/${learningBridge.totalSteps}단계 진행 중이에요. 힌트가 필요하면 열어보세요.`;
      detailTitle = `${learningBridge.activityTitle} 학습 도우미`;
      detailBody = kindHint;
    }
    faqs = [
      {
        question: "중간에 페이지를 닫아도 진행 단계가 남나요?",
        answer:
          "네, 2단계 OJT의 1단계를 통과하면 중간 상태가 자동 저장되어 다시 들어와도 이어서 풀 수 있습니다.",
      },
      {
        question: "오답을 선택하면 불이익이 있나요?",
        answer:
          "전혀 없습니다. 피드백을 확인한 뒤 다시 선택해 정확한 업무 기준을 익히는 것이 목적입니다.",
      },
    ];
  } else if (isPreboarding) {
    if (!activeHire.offerAccepted) {
      shortLine = "먼저 입사 제안 확인 및 수락을 완료해 주세요.";
      detailTitle = "입사 제안 확인 필요";
      detailBody =
        "입사 제안을 수락하면 첫 출근 안내와 필수 준비 체크리스트가 순차적으로 진행됩니다.";
    } else if (scanFailedDoc) {
      shortLine = `‘${scanFailedDoc.title}’ 보안 검사에 실패했어요. 정상 파일로 다시 제출해 주세요.`;
      detailTitle = "재제출 필요 서류 안내";
      detailBody =
        "보안 검사를 통과하지 못한 파일은 자동 격리됩니다. 정상 PDF 파일로 다시 업로드하면 담당자 검수가 진행됩니다.";
    } else if (revisionDoc) {
      shortLine = `‘${revisionDoc.title}’에 보완 요청이 도착했어요.`;
      detailTitle = "서류 보완 요청 확인";
      detailBody = `담당자 안내: “${revisionDoc.revisionReason ?? "보완 사유를 확인해 주세요."}”`;
    } else if (missingDoc) {
      shortLine = `아직 제출하지 않은 ‘${missingDoc.title}’을(를) 업로드해 보세요.`;
      detailTitle = "미제출 필수 서류 안내";
      detailBody = `‘${missingDoc.title}’의 기한은 ${missingDoc.dueLabel}입니다. 제출하면 HR 검수 데스크로 즉시 전달됩니다.`;
    } else if (openPrep) {
      shortLine = `체크리스트 ‘${openPrep.label}’ 확인이 남아 있어요.`;
      detailTitle = "입사 준비 체크리스트";
      detailBody =
        "입사 전 준비 항목을 미리 완료해 두시면 첫 출근 날 훨씬 수월하게 적응할 수 있어요.";
    } else if (contractItem && !contractItem.completed) {
      shortLine = contractItem.contractVisited
        ? "전자근로계약서를 열람했어요. HR 최종 체결 확인을 기다리는 중이에요."
        : "전자근로계약서 링크를 확인해 주세요.";
      detailTitle = "전자근로계약 확인";
      detailBody =
        "외부 계약 링크 방문 후에는 인사 담당자 확인을 거쳐 완료 상태로 전환됩니다.";
    } else {
      mood = "celebrating";
      shortLine = "입사 준비와 서류 제출이 순조롭게 진행 중이에요!";
      detailTitle = "입사 준비 현황 양호";
      detailBody = nextAct
        ? `이제 ‘${nextAct.title}’ 온보딩 학습을 이어서 진행해 볼까요?`
        : "모든 준비와 온보딩 활동을 완료하셨어요.";
      if (nextAct) {
        ctaLabel = "온보딩 여정 보러 가기";
        ctaAction = () => {
          setExpanded(false);
          navigate("/employee/journey");
        };
      }
    }
    faqs = [
      {
        question: "전자근로계약서 링크를 열었는데 왜 바로 완료가 안 되나요?",
        answer:
          "외부 전자계약은 실제 서명 체결 여부를 HR 담당자가 최종 확인한 뒤 완료 처리됩니다.",
      },
      {
        question: "서류 문의는 누구에게 하나요?",
        answer: `담당 인사 매니저(${activeHire.hrContactName})에게 언제든 문의하실 수 있습니다.`,
      },
    ];
  } else if (isJourney) {
    if (!assigned) {
      shortLine = "아직 온보딩 여정이 배정되기 전이에요.";
      detailTitle = "여정 배정 대기";
      detailBody =
        "인사 담당자가 맞춤 온보딩 여정을 배정하면 단계별 활동이 자동으로 표시됩니다.";
    } else if (nextAct) {
      shortLine = `현재 필수 ${prog.completedRequiredCount}/${prog.requiredCount} 완료! 다음은 ‘${nextAct.title}’이에요.`;
      detailTitle = "온보딩 여정 가이드";
      detailBody = `연결된 오피스 구역은 ‘${zoneLabel(nextAct.zoneId)}’입니다. 일반 화면이나 2.5D 가상 오피스 중 편한 곳에서 시작해 보세요.`;
      ctaLabel = `‘${nextAct.title}’ 시작하기`;
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
    } else {
      mood = "celebrating";
      shortLine = "필수·선택 온보딩 여정을 모두 완주했어요!";
      detailTitle = "여정 완주 완료";
      detailBody =
        "언제든 완료된 카드를 다시 열어 핵심 내용을 복습하실 수 있습니다.";
    }
    faqs = [
      {
        question: "필수 활동과 선택 활동의 차이는 무엇인가요?",
        answer:
          "필수 활동은 전체 온보딩 진행률에 반영되며, 선택 활동은 심화 적응을 돕는 권장 콘텐츠입니다.",
      },
    ];
  } else if (isProfile) {
    shortLine = `지금까지 필수 온보딩 ${prog.percent}%를 달성했어요.`;
    detailTitle = `${activeHire.name} 님의 온보딩 기록`;
    detailBody = `총 ${prog.completedTotalCount}개 학습 이수, 오피스 공간 ${activeHire.discoveredSpaces.length}곳 탐험을 완료했습니다.`;
    if (nextAct) {
      ctaLabel = "남은 활동 이어서 하기";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
    }
    faqs = [
      {
        question: "학습 이수 기록은 인사 평가에 반영되나요?",
        answer:
          "아니요. 온보딩 진도는 신규 입사자의 원활한 적응을 지원하기 위한 안내 지표로만 활용됩니다.",
      },
    ];
  } else {
    // Employee Home
    if (!activeHire.offerAccepted) {
      shortLine = "한빛테크 합류를 환영해요! 입사 제안 확인부터 시작해 볼까요?";
      detailTitle = "첫 번째 추천 행동";
      detailBody =
        "입사 준비 화면에서 입사 제안을 확인·수락하고 필수 준비를 시작하세요.";
      ctaLabel = "입사 준비로 이동";
      ctaAction = () => {
        setExpanded(false);
        navigate("/employee/preboarding");
      };
    } else if (scanFailedDoc) {
      shortLine = `‘${scanFailedDoc.title}’ 재제출이 필요해요.`;
      detailTitle = "우선 확인 사항";
      detailBody =
        "보안 검사를 통과하지 못한 서류가 있습니다. 입사 준비에서 정상 파일로 다시 제출해 주세요.";
      ctaLabel = "서류 재제출하러 가기";
      ctaAction = () => {
        setExpanded(false);
        navigate("/employee/preboarding");
      };
    } else if (nextAct) {
      shortLine = `오늘의 추천 활동: ‘${nextAct.title}’`;
      detailTitle = `${activeHire.name} 님을 위한 다음 추천`;
      detailBody = `현재 필수 온보딩 ${prog.completedRequiredCount}/${prog.requiredCount} (${prog.percent}%) 완료 상태예요. 지금 바로 다음 활동을 진행하거나 2.5D 가상 오피스를 탐험해 보세요.`;
      ctaLabel = "추천 활동 바로 시작";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
      if (activeHire.spaceEnabled) {
        secondaryLabel = "2.5D 회사 탐험하기";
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
        question: "오늘 무엇부터 하면 좋을까요?",
        answer: nextAct
          ? `가장 우선 추천하는 활동은 ‘${nextAct.title}’입니다. 약 2분 안에 완료할 수 있어요.`
          : "필수 학습은 모두 완료했습니다! 제출 서류 승인 상태나 오피스 공간을 둘러보세요.",
      },
      {
        question: "가상 회사 탐험은 꼭 해야 하나요?",
        answer:
          "선택해서 즐길 수 있는 공간이에요. 일반 여정 화면에서도 동일한 교육을 모두 완료할 수 있습니다.",
      },
    ];
  }

  if (minimized) {
    return (
      <div
        className="guide-dock guide-dock-minimized"
        aria-label="프리온 가이드"
      >
        <button
          type="button"
          className="guide-fab"
          onClick={() => {
            setMinimized(false);
            setExpanded(true);
          }}
          aria-label="프리온 가이드 열기"
          title="프리온 가이드 열기"
        >
          <GuideCharacter mood={mood} size={42} />
          <span className="guide-fab-badge" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`guide-dock ${expanded ? "guide-dock-expanded" : "guide-dock-compact"}`}
      aria-label="프리온 가이드 동행 도우미"
    >
      {expanded ? (
        <div className="guide-panel">
          <div className="guide-panel-header">
            <div className="guide-panel-identity">
              <GuideCharacter mood={mood} size={42} />
              <div>
                <strong>PreOn Guide</strong>
                <span className="guide-subtitle">상시 동행 온보딩 도우미</span>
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
              사전 구성된 온보딩 규칙 기반 문맥 안내입니다. 동의 없이 화면을
              이동하지 않아요.
            </p>
          </div>
        </div>
      ) : (
        <div className="guide-compact-pill">
          <button
            type="button"
            className="guide-compact-main"
            onClick={() => setExpanded(true)}
            aria-label="프리온 가이드 상세 도움말 열기"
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
