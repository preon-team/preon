import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  addDaysToIsoDate,
  formatKoreanDate,
  isAdminConfirmedPolicy,
  isHireAssigned,
  nextRecommendedActivity,
  resolveActivityMeta,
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
    preboardingBridge,
    minimized,
    expanded,
    setMinimized,
    setExpanded,
    celebrationTrigger,
    spaceBridge,
    learningBridge,
    journeyBridge,
    auditoriumBridge,
  } = useGuide();
  const location = useLocation();
  const navigate = useNavigate();
  const [selectedFaq, setSelectedFaq] = useState<QuickFaq | null>(null);
  const [recentCelebrate, setRecentCelebrate] = useState(false);

  useEffect(() => {
    if (celebrationTrigger === 0) return;
    setRecentCelebrate(true);
    const timer = window.setTimeout(() => setRecentCelebrate(false), 4500);
    return () => window.clearTimeout(timer);
  }, [celebrationTrigger]);

  useEffect(() => {
    setSelectedFaq(null);
  }, [location.pathname, activeHire.preboardingStep, preboardingBridge?.step]);

  const firstName =
    activeHire.name.length >= 2 ? activeHire.name.slice(1) : activeHire.name;
  const assigned = isHireAssigned(activeHire);
  const prog = summarizeProgress(activeHire);
  const nextAct = nextRecommendedActivity(activeHire);
  const docSummary = summarizePreboardingDocs(state, activeHire.id);
  const hireDocs = state.documents.filter((d) => d.hireId === activeHire.id);
  const scanFailedDoc = hireDocs.find((d) => d.reviewStatus === "scan_failed");
  const revisionDoc = hireDocs.find(
    (d) => d.reviewStatus === "changes_requested",
  );
  const myDepartmentObj = state.preboardingConfig.departments.find((d) =>
    d.teams.some((t) => t.name === activeHire.department),
  );

  const path = location.pathname;
  const isAuditorium = path.startsWith("/employee/space/auditorium");
  const isSpace = path.startsWith("/employee/space") && !isAuditorium;
  const isLearning = path.startsWith("/employee/learn");
  const isJourney = path.startsWith("/employee/journey");
  const isProfile = path.startsWith("/employee/profile");
  const isPreboarding =
    path.startsWith("/employee/preboarding") ||
    (path === "/employee" && activeHire.onboardingPhase === "preboarding");

  // EMP-007 / EMP-008: When an in-office or in-auditorium mission popup is open,
  // the popup embeds the single unified PreOn Guide companion inside itself —
  // hide the external floating dock so Guide is NEVER duplicated.
  if (learningBridge?.inModal) {
    return null;
  }

  let mood: GuideMood = "idle";
  let greetingLine: string;
  let promptLine: string;
  let detailTitle: string;
  let detailBody: string;
  let ctaLabel: string | null = null;
  let ctaAction: (() => void) | null = null;
  let secondaryLabel: string | null = null;
  let secondaryAction: (() => void) | null = null;
  let faqs: QuickFaq[];

  if (
    recentCelebrate ||
    (isLearning && learningBridge?.completed) ||
    (isAuditorium && auditoriumBridge?.phase === "completed")
  ) {
    mood = "celebrating";
  } else if (
    (isSpace && spaceBridge?.isGuided) ||
    (isAuditorium && auditoriumBridge?.phase === "moving")
  ) {
    mood = "moving";
  } else if (
    nextAct ||
    scanFailedDoc ||
    !activeHire.offerAccepted ||
    isPreboarding ||
    isJourney ||
    isSpace ||
    isAuditorium
  ) {
    mood = "guiding";
  }

  if (isAuditorium && auditoriumBridge) {
    const ab = auditoriumBridge;
    if (ab.phase === "entry") {
      const displayProgram = ab.programTitle.startsWith(state.companyName)
        ? ab.programTitle
        : `${state.companyName} ${ab.programTitle}`;
      greetingLine = `${firstName}님, ${displayProgram}에 오신 것을 환영해요.`;
      promptLine = `${firstName}님의 좌석은 ${ab.seatId}이에요. 함께 자리로 이동해 볼까요?`;
      detailTitle = `가상 대강의장 입장 · 좌석 ${ab.seatId}`;
      detailBody = `오늘은 ${ab.programTitle}이 진행돼요. 지도에서 강조된 ${ab.seatId} 좌석을 누르거나 아래 버튼을 눌러 중앙 통로를 따라 자리로 이동해 보세요.`;
      if (ab.onWalkWithGuide) {
        ctaLabel = `${ab.seatId} 자리로 이동하기 →`;
        ctaAction = () => {
          setExpanded(false);
          ab.onWalkWithGuide?.();
        };
      }
    } else if (ab.phase === "moving") {
      mood = "moving";
      greetingLine = `${firstName}님의 자리(${ab.seatId})를 찾아 통로를 따라 이동하고 있어요.`;
      promptLine = "잠시만 기다려 주세요. 도착하면 착석할 수 있어요.";
      detailTitle = "지정 좌석으로 이동 중";
      detailBody =
        "중앙 통로를 따라 지정된 좌석으로 이동하고 있어요. 도착 후 직접 착석 버튼을 누르면 1인칭 강의 시점으로 전환돼요.";
    } else if (ab.phase === "arrived") {
      greetingLine = `지정 좌석 ${ab.seatId}에 도착했어요!`;
      promptLine =
        "착석하면 앞쪽 대형 스크린에서 환영식과 공통교육이 시작돼요.";
      detailTitle = `${ab.seatId} 좌석 도착 완료`;
      detailBody =
        "자리에 착석하기를 누르면 1인칭 강의 참여 시점으로 전환됩니다. 도착이나 착석만으로 교육이 완료 처리되지는 않아요.";
      if (ab.onSitDown) {
        ctaLabel = `${ab.seatId} 자리에 착석하기 →`;
        ctaAction = () => {
          setExpanded(false);
          ab.onSitDown?.();
        };
      }
    } else if (ab.phase === "completed") {
      mood = "celebrating";
      greetingLine =
        "공통교육을 마쳤어요! 이제 우리 팀의 업무 공간으로 이동해 볼까요?";
      promptLine = nextAct
        ? `다음 추천 활동은 ‘${nextAct.title}’이에요.`
        : "모든 필수 온보딩을 완주했어요! 오피스를 자유롭게 둘러보세요.";
      detailTitle = "대강의장 공통교육 수료";
      detailBody =
        "이수 기록이 온보딩 여정 지도와 기업 관리자 현황에 실시간 반영되었어요.";
      if (ab.onGoToVirtualOffice) {
        ctaLabel = "가상 오피스로 이동 →";
        ctaAction = () => {
          setExpanded(false);
          ab.onGoToVirtualOffice?.();
        };
      }
    } else if (ab.phase === "practice") {
      greetingLine =
        "방금 배운 에어프레미아 협업 방식을 실제 업무 상황에 적용해 볼까요?";
      promptLine = `${ab.sessionCode} · ${ab.sessionTitle} 실무 판단 활동을 진행해 보세요.`;
      detailTitle = `${ab.sessionCode} 실무 판단 안내`;
      detailBody = ab.sessionGuideMessage;
      if (ab.onOpenPractice) {
        ctaLabel = "실무 판단 미션 열기 →";
        ctaAction = () => {
          setExpanded(false);
          ab.onOpenPractice?.();
        };
      }
    } else {
      greetingLine = ab.sessionGuideMessage;
      promptLine = `${ab.sessionCode} · ${ab.sessionTitle} 진행 중이에요. 하단 조작바로 슬라이드와 자료를 확인해 보세요.`;
      detailTitle = `${ab.programTitle} (${ab.sessionCode})`;
      detailBody =
        "스크린을 크게 보려면 ‘스크린 확대’를, 영상 자막이나 전체 요약은 ‘자료 · 텍스트’를 눌러 확인하실 수 있어요.";
    }
    faqs = [
      {
        question: "좌석에 착석하면 자동으로 수료되나요?",
        answer:
          "아니요. 착석 후 대형 스크린의 세션을 확인하고 SESSION 04 실무 판단 활동과 SESSION 06 수료 확인을 마쳐야 완료 기록이 반영돼요.",
      },
      {
        question: "중간에 나가도 이어서 들을 수 있나요?",
        answer:
          "네! 현재 진행 중인 세션과 실무 판단 상태가 자동 저장되어 다시 입장하면 이어서 진행할 수 있어요.",
      },
    ];
  } else if (isSpace) {
    if (spaceBridge?.isGuided) {
      greetingLine = `‘${spaceBridge.recommendedRoomLabel ?? "목표 공간"}’으로 함께 이동하고 있어요.`;
      promptLine = "언제든 동행을 멈추고 자유롭게 둘러보실 수 있어요.";
      detailTitle = "가상 오피스 동행 중";
      detailBody =
        "열린 복도 경로를 따라 함께 이동하고 있어요. 도착 후 공간 미션을 시작할지 직접 선택하시면 됩니다.";
      secondaryLabel = "동행 중단하기";
      secondaryAction = spaceBridge.onStopGuide;
    } else if (recentCelebrate) {
      mood = "celebrating";
      greetingLine = `방금 미션을 멋지게 완료했어요! 필수 진행률 ${prog.completedRequired}/${prog.requiredCount} (${prog.percent}%) 달성!`;
      promptLine = nextAct
        ? `다음 추천 활동 ‘${nextAct.title}’이 있는 ‘${spaceBridge?.recommendedRoomLabel ?? zoneLabel(nextAct.zoneId)}’로 안내해 드릴까요?`
        : "모든 배정 온보딩 활동을 완주했어요! 오피스를 자유롭게 둘러보세요.";
      detailTitle = "가상 오피스 미션 완료 축하";
      detailBody =
        "방금 완료한 미션 기록이 여정 지도와 담당자 현황에 즉시 반영되었어요.";
      if (
        nextAct &&
        spaceBridge?.canRequestGuide &&
        spaceBridge.onRequestConsent
      ) {
        ctaLabel = "다음 미션 공간 동행 요청";
        ctaAction = () => {
          setExpanded(false);
          spaceBridge.onRequestConsent?.();
        };
      }
    } else if (spaceBridge?.isFirstVisit && spaceBridge.canRequestGuide) {
      greetingLine = `${firstName}님, ${state.companyName} 가상 오피스에 오신 걸 환영해요!`;
      promptLine = `지금 진행할 ‘${spaceBridge.recommendedMissionTitle ?? "첫 활동"}’이 있는 ‘${spaceBridge.recommendedRoomLabel}’로 안내해 드릴까요?`;
      detailTitle = "가상 오피스 첫 입장 안내";
      detailBody =
        "마우스 드래그로 오피스를 둘러보고 휠로 확대·축소할 수 있어요. 공간 핀을 누르면 동료와 미션을 바로 확인할 수 있어요.";
      ctaLabel = "Guide 동행 요청";
      ctaAction = () => {
        setExpanded(false);
        spaceBridge.onRequestConsent?.();
      };
    } else if (spaceBridge?.canRequestGuide && spaceBridge.onRequestConsent) {
      greetingLine = `현재 ‘${spaceBridge.currentRoomLabel ?? "중앙 복도"}’에 계세요.`;
      promptLine = `다음 활동이 있는 ‘${spaceBridge.recommendedRoomLabel}’로 함께 이동할까요?`;
      detailTitle = "다음 오피스 공간 추천";
      detailBody = `‘${spaceBridge.recommendedMissionTitle ?? "다음 활동"}’이 준비되어 있어요. 동행 요청을 누르면 이동 전 동의를 확인한 뒤 안내해 드릴게요.`;
      ctaLabel = "Guide 동행 요청";
      ctaAction = () => {
        setExpanded(false);
        spaceBridge.onRequestConsent?.();
      };
    } else if (!nextAct && assigned) {
      mood = "celebrating";
      greetingLine = "모든 오피스 미션을 완주했어요! 정말 멋져요!";
      promptLine = "이제 각 공간과 동료를 자유롭게 둘러보세요.";
      detailTitle = "가상 회사 탐험 완료";
      detailBody =
        "배정된 온보딩 활동을 모두 마쳤어요. 오피스에서 완료한 기록은 여정 지도에도 그대로 반영되어 있어요.";
    } else {
      greetingLine = `${state.companyName} 2.5D 가상 오피스를 자유롭게 둘러보세요.`;
      promptLine = "공간 핀이나 동료를 클릭하면 상세 정보와 미션이 열려요.";
      detailTitle = "2.5D 가상 오피스 조작 안내";
      detailBody =
        "드래그로 화면 이동, 휠로 확대·축소가 가능하며 상단 버튼으로 전체 보기나 내 위치로 바로 돌아올 수 있어요.";
    }
    faqs = [
      {
        question: "가상 오피스에서 완료해도 진도가 같나요?",
        answer:
          "네! 가상 오피스와 온보딩 여정 지도는 같은 학습 기록을 공유하므로 어느 쪽에서 완료해도 즉시 반영돼요.",
      },
      {
        question: "Guide 동행은 언제든 멈출 수 있나요?",
        answer:
          "동행 전 반드시 동의를 확인하며, 이동 중에도 ‘동행 중단하기’로 즉시 자유 탐험으로 전환할 수 있어요.",
      },
    ];
  } else if (isLearning && learningBridge) {
    if (learningBridge.completed) {
      mood = "celebrating";
      greetingLine = `‘${learningBridge.activityTitle}’ 완료를 축하드려요!`;
      promptLine = nextAct
        ? `다음 추천 활동인 ‘${nextAct.title}’로 이어가 볼까요?`
        : "모든 배정 활동을 완주했어요! 여정 지도에서 확인해 보세요.";
      detailTitle = "학습 완료 축하드려요";
      detailBody = `이수 기록이 안전하게 저장되었어요.${nextAct ? ` 다음 추천 활동은 ‘${nextAct.title}’예요.` : " 모든 필수 온보딩을 완주하셨습니다!"}`;
      if (nextAct) {
        ctaLabel = "다음 활동 이어서 하기 →";
        ctaAction = () => {
          setExpanded(false);
          navigate(`/employee/learn/${nextAct.id}?channel=journey`);
        };
      } else {
        ctaLabel = "온보딩 여정 지도로 이동 →";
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
              ? "추측으로 바로 시작하지 말고 목적·대상·산출물·기한 4가지를 먼저 확인해 보세요."
              : "요청자가 알려준 조건을 그대로 정리해 합의 회신을 남기면 실수를 막을 수 있어요.";
      greetingLine = `‘${learningBridge.activityTitle}’ (${learningBridge.stepIndex + 1}/${learningBridge.totalSteps}단계) 진행 중이에요.`;
      promptLine = kindHint;
      detailTitle = `${learningBridge.activityTitle} 실무 힌트`;
      detailBody = kindHint;
    }
    faqs = [
      {
        question: "중간에 페이지를 닫아도 진행 단계가 남나요?",
        answer:
          "네, 중간 단계를 통과하면 진행 상태가 자동 저장되어 새로고침해도 이어서 진행할 수 있어요.",
      },
      {
        question: "오답을 선택하면 불이익이 있나요?",
        answer:
          "전혀 없습니다. 왜 다른 선택이 더 안전한지 피드백을 확인하고 다시 선택하며 실무 감각을 익히는 과정이에요.",
      },
    ];
  } else if (isPreboarding) {
    const step = preboardingBridge?.step ?? activeHire.preboardingStep;
    if (step === 0) {
      greetingLine = `안녕하세요, ${firstName}님. 합격을 축하드려요! 앞으로 제가 입사 준비부터 회사 적응까지 함께할게요.`;
      promptLine = "먼저 입사 제안을 확인해 볼까요?";
      detailTitle = "1단계 · 합격 환영 안내";
      detailBody =
        "합격 축하 영상을 보시거나 바로 2단계 입사 제안 확인으로 넘어가실 수 있어요. 언제든 우측 하단에서 저를 불러주세요.";
      ctaLabel = "입사 제안 확인하기 →";
      ctaAction = () => {
        setExpanded(false);
        if (preboardingBridge) preboardingBridge.onNext();
        else void setPreboardingStep(activeHire.id, 1);
      };
    } else if (step === 1) {
      greetingLine = activeHire.offerAccepted
        ? `입사 제안 수락을 마쳤어요, ${firstName}님!`
        : "입사 제안 조건을 천천히 확인해 주세요.";
      promptLine = activeHire.offerAccepted
        ? "이제 함께 일할 회사 조직도와 팀원들을 만나볼까요?"
        : "성함을 입력하고 수락을 완료하면 다음 단계로 이어져요.";
      detailTitle = "2단계 · 입사 제안 확인";
      detailBody = activeHire.offerAccepted
        ? "입사 제안 수락이 담당자 화면에 반영되었어요. 다음 단계에서 계층형 조직도와 동료 4명을 만나보세요."
        : "입사 제안 수락은 합류 의사 확인 단계이며, 법적 효력이 있는 외부 전자근로계약은 4단계에서 별도로 진행됩니다.";
      if (activeHire.offerAccepted) {
        ctaLabel = "회사 · 팀 소개 보기 →";
        ctaAction = () => {
          setExpanded(false);
          if (preboardingBridge) preboardingBridge.onNext();
        else void setPreboardingStep(activeHire.id, 2);
        };
      }
    } else if (step === 2) {
      greetingLine = myDepartmentObj
        ? `${firstName}님이 합류할 곳은 ${myDepartmentObj.name}의 ‘${activeHire.department}’이에요!`
        : `${firstName}님이 합류할 ‘${activeHire.department}’과 조직 구조를 살펴보세요.`;
      promptLine =
        "조직도에서 다른 본부와 팀을 눌러 담당 업무와 동료를 확인해 보세요.";
      detailTitle = "3단계 · 회사 및 조직 구조 안내";
      detailBody =
        "계층형 조직도에서 강조된 내 소속 본부와 팀을 중심으로 협업 부서, 사내 위치, 첫날 만날 동료 4명의 상세 소개를 확인해 보세요.";
      ctaLabel = "입사 서류 준비로 이동 →";
      ctaAction = () => {
        setExpanded(false);
        if (preboardingBridge) preboardingBridge.onNext();
        else void setPreboardingStep(activeHire.id, 3);
      };
    } else if (step === 3) {
      if (scanFailedDoc) {
        greetingLine = `‘${scanFailedDoc.title}’ 보안 검사에서 파일이 격리되었어요.`;
        promptLine = "정상 예시 파일을 선택해 새 버전으로 재제출해 주세요.";
        detailTitle = "재제출 필요 서류";
        detailBody =
          "보안 검사에 실패한 파일은 검수되지 않습니다. 정상 파일을 선택해 다시 제출해 주세요.";
      } else if (revisionDoc) {
        greetingLine = `‘${revisionDoc.title}’에 담당자 보완 요청이 도착했어요.`;
        promptLine = `사유: “${revisionDoc.revisionReason ?? "보완 내용을 확인해 주세요."}”`;
        detailTitle = "서류 보완 요청 확인";
        detailBody = `담당자 보완 사유를 확인하고 새 버전으로 제출해 주세요.`;
      } else {
        greetingLine = `필수 서류 ${docSummary.coreSubmitted}/${docSummary.coreTotal}건 제출 상태예요.`;
        promptLine =
          "기본 서류와 해당 시 제출하는 조건부 서류를 확인해 보세요.";
        detailTitle = "4단계 · 입사 서류 준비";
        detailBody =
          "제출한 서류는 담당자 검수 화면에 즉시 연동됩니다. 외부 전자근로계약은 담당자 최종 확인 후 완료됩니다.";
      }
      ctaLabel = "첫 출근 안내 보기 →";
      ctaAction = () => {
        setExpanded(false);
        if (preboardingBridge) preboardingBridge.onNext();
        else void setPreboardingStep(activeHire.id, 4);
      };
    } else if (step === 4) {
      greetingLine = `첫 출근은 ${state.preboardingConfig.firstDayTime}, ‘${state.preboardingConfig.firstDayLocation}’에서 시작해요.`;
      promptLine =
        "시간대별 첫날 일정을 펼쳐 만날 동료들을 미리 확인해 보세요.";
      detailTitle = "5단계 · 첫 출근 안내";
      detailBody = `오시는 길과 09:00~14:00 타임라인을 미리 살펴두시면 첫날 훨씬 편안하게 적응하실 수 있어요.`;
      ctaLabel = "환영 선물·완료로 이동 →";
      ctaAction = () => {
        setExpanded(false);
        if (preboardingBridge) preboardingBridge.onNext();
        else void setPreboardingStep(activeHire.id, 5);
      };
    } else {
      mood = activeHire.preboardingFinished ? "celebrating" : "guiding";
      greetingLine = activeHire.preboardingFinished
        ? "입사 전 준비를 멋지게 마치셨어요!"
        : "거의 다 왔어요! 환영 선물 수령 방식을 골라 주세요.";
      promptLine = "이제 온보딩 여정 지도로 넘어가 볼까요?";
      detailTitle = "6단계 · 입사 전 준비 마무리";
      detailBody =
        "환영 선물을 고르고 온보딩 여정을 시작하면 앞으로의 성장 경로와 2.5D 가상 오피스가 열려요.";
    }
    faqs = [
      {
        question: "전자근로계약서와 입사 제안 수락은 다른가요?",
        answer:
          "네. 2단계 입사 제안 수락은 합류 의사 확인이며, 외부 전자근로계약은 4단계에서 링크 열람 후 인사 담당자의 최종 체결 확인을 거쳐 완료됩니다.",
      },
      {
        question: "완료한 단계를 나중에 다시 볼 수 있나요?",
        answer:
          "물론이에요! 상단 단계 레일이나 메뉴의 ‘입사 전 안내’에서 언제든 다시 열람할 수 있어요.",
      },
    ];
  } else if (isJourney) {
    if (!assigned) {
      greetingLine =
        "담당자가 맞춤 온보딩 여정을 배정하면 지도에 단계가 열려요.";
      promptLine = "그동안 입사 전 안내와 조직도를 먼저 살펴보실 수 있어요.";
      detailTitle = "여정 배정 대기";
      detailBody =
        "인사 담당자가 온보딩 여정을 배정하면 첫날부터 첫 달까지의 활동 경로가 자동으로 표시됩니다.";
    } else if (journeyBridge?.spaceEnabled && activeHire.spaceEnabled) {
      const nextMeta = nextAct ? resolveActivityMeta(nextAct) : null;
      const nextIsOffline =
        nextMeta && isAdminConfirmedPolicy(nextMeta.completionPolicy);
      const nextDateLabel =
        nextMeta && nextAct
          ? `${formatKoreanDate(addDaysToIsoDate(activeHire.startDate, nextMeta.dayOffset))} ${nextMeta.startTime}`
          : "";
      greetingLine = journeyBridge.hasViewedDetail
        ? "앞으로 어떤 경험을 하게 될지 확인했어요. 이제 우리가 함께 일할 회사로 들어가 볼까요?"
        : `${firstName}님의 온보딩 여정 지도예요! 각 단계를 눌러 세부 내용을 먼저 살펴보세요.`;
      promptLine = journeyBridge.hasViewedDetail
        ? "가상 오피스에서 동료와 미션을 직접 체험할 수 있어요."
        : nextAct
          ? nextIsOffline && nextMeta
            ? `다음 예정 일정은 ‘${nextAct.title}’(${nextDateLabel} · ${nextMeta.locationLabel})이에요.`
            : `지금 진행할 추천 활동은 ‘${nextAct.title}’이에요.`
          : "모든 필수 활동을 완주했어요! 가상 오피스도 자유롭게 둘러보세요.";
      detailTitle = "온보딩 여정 → 가상 오피스 안내";
      detailBody = `여정 지도에서 앞으로의 단계를 한눈에 확인하고, 준비되면 가상 오피스에 입장해 직접 경험을 이어가실 수 있어요.${nextAct ? ` 현재 연결 공간은 ‘${zoneLabel(nextAct.zoneId)}’입니다.` : ""}`;
      ctaLabel = "가상 오피스 입장하기 →";
      ctaAction = () => {
        setExpanded(false);
        if (journeyBridge.onEnterVirtualOffice) {
          journeyBridge.onEnterVirtualOffice();
        } else {
          navigate("/employee/space");
        }
      };
    } else if (nextAct) {
      greetingLine = `필수 활동 ${prog.completedRequired}/${prog.requiredCount} 완료! 다음은 ‘${nextAct.title}’이에요.`;
      promptLine = "지도에서 단계를 클릭하면 상세 내용과 시작 버튼이 열려요.";
      detailTitle = "온보딩 여정 지도 안내";
      detailBody = `각 단계를 눌러 목적과 활동 목록을 확인한 뒤 편한 속도로 시작해 보세요.`;
      ctaLabel = "추천 활동 시작하기 →";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
    } else {
      mood = "celebrating";
      greetingLine = "필수 온보딩 여정을 모두 완주했어요!";
      promptLine = "완료된 단계를 눌러 언제든 복습할 수 있어요.";
      detailTitle = "여정 완주 완료";
      detailBody =
        "모든 필수 활동을 마쳤어요. 필요한 내용은 언제든 다시 열어보실 수 있어요.";
    }
    faqs = [
      {
        question: "여정 지도와 가상 오피스는 어떻게 연결되나요?",
        answer:
          "여정 지도에서 전체 흐름과 단계별 상세를 확인하고, 가상 오피스에 입장해 동료와 함께 실제 미션을 수행하면 결과가 여정 지도에 그대로 반영돼요.",
      },
      {
        question: "필수 활동과 선택 활동은 어떻게 다른가요?",
        answer:
          "필수 활동은 전체 온보딩 진행률에 반영되며, 선택 활동은 심화 적응을 돕는 권장 활동이에요.",
      },
    ];
  } else if (isProfile) {
    greetingLine = `지금까지 필수 온보딩 ${prog.percent}%를 달성했어요!`;
    promptLine = `학습 ${prog.completedTotal}건 이수 · 가상 오피스 ${activeHire.discoveredSpaces.length}곳 탐험 중이에요.`;
    detailTitle = `${activeHire.name}님의 온보딩 기록`;
    detailBody = `학습 이수와 공간 탐험 기록이 한곳에 정리되어 있어요.`;
    if (nextAct) {
      ctaLabel = "남은 활동 이어서 하기 →";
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
      greetingLine = `반가워요, ${firstName}님! 오늘의 추천 활동은 ‘${nextAct.title}’이에요.`;
      promptLine = `필수 온보딩 ${prog.completedRequired}/${prog.requiredCount} (${prog.percent}%) 진행 중이에요.`;
      detailTitle = `${activeHire.name}님을 위한 다음 추천`;
      detailBody =
        "온보딩 여정 지도에서 전체 흐름을 보거나 2.5D 가상 오피스에 바로 입장해 활동을 이어갈 수 있어요.";
      ctaLabel = "추천 활동 바로 시작 →";
      ctaAction = () => {
        setExpanded(false);
        navigate(`/employee/learn/${nextAct.id}?channel=journey`);
      };
      if (activeHire.spaceEnabled) {
        secondaryLabel = "가상 오피스 입장";
        secondaryAction = () => {
          setExpanded(false);
          navigate("/employee/space");
        };
      }
    } else {
      mood = "celebrating";
      greetingLine = "모든 온보딩 미션을 완주했어요! 멋져요!";
      promptLine =
        "필요한 내용은 언제든 여정 지도나 가상 오피스에서 복습하세요.";
      detailTitle = "온보딩 완료";
      detailBody = `${state.companyName}의 주요 업무 기준과 실무 미션을 모두 익히셨습니다.`;
    }
    faqs = [
      {
        question: "입사 전 안내 내용을 다시 볼 수 있나요?",
        answer:
          "상단 메뉴의 ‘입사 전 안내’에서 회사·조직도, 팀원 프로필, 첫 출근 일정을 언제든 다시 확인할 수 있어요.",
      },
      {
        question: "가상 오피스 탐험은 필수인가요?",
        answer:
          "선택해서 즐길 수 있는 공간이에요. 온보딩 여정 지도에서도 동일한 교육을 모두 완료할 수 있어요.",
      },
    ];
  }

  if (minimized) {
    return (
      <div className="guide-dock guide-dock-minimized" aria-label="PreOn Guide">
        <button
          type="button"
          className="guide-fab guide-fab-v31"
          onClick={() => {
            setMinimized(false);
            setExpanded(false);
          }}
          aria-label="PreOn Guide 다시 열기"
          title="PreOn Guide 다시 열기"
        >
          <GuideCharacter mood={mood} size={64} />
          <span className="guide-fab-label">Guide</span>
        </button>
      </div>
    );
  }

  return (
    <aside
      className={`guide-dock guide-dock-v31 ${
        expanded ? "guide-dock-expanded" : "guide-dock-companion"
      } ${isJourney ? "guide-dock-on-journey" : ""} ${
        isSpace || isAuditorium ? "guide-dock-on-space" : ""
      } ${isAuditorium ? "guide-dock-on-auditorium" : ""}`}
      aria-label="PreOn Guide 상시 동행 도우미"
    >
      {expanded ? (
        <div className="guide-panel guide-panel-v31">
          <div className="guide-panel-header">
            <div className="guide-panel-identity">
              <GuideCharacter mood={mood} size={68} />
              <div>
                <strong>PreOn Guide</strong>
                <span className="guide-subtitle">상시 동행 온보딩 아바타</span>
              </div>
            </div>
            <div className="guide-panel-controls">
              <button
                type="button"
                className="guide-icon-btn"
                onClick={() => setExpanded(false)}
                aria-label="기본 말풍선 보기로 접기"
                title="말풍선 보기"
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
        <div className="guide-companion-shell" role="status" aria-live="polite">
          <div className="guide-speech-bubble">
            <div className="guide-bubble-head">
              <strong className="guide-bubble-name">PreOn Guide</strong>
              <div className="guide-bubble-tools">
                <button
                  type="button"
                  className="guide-text-btn"
                  onClick={() => setExpanded(true)}
                  aria-label="PreOn Guide 더 물어보기"
                >
                  더 보기
                </button>
                <button
                  type="button"
                  className="guide-icon-btn guide-icon-btn-sm"
                  onClick={() => setMinimized(true)}
                  aria-label="가이드 최소화"
                  title="최소화"
                >
                  ×
                </button>
              </div>
            </div>
            <p className="guide-bubble-greeting">{greetingLine}</p>
            <p className="guide-bubble-prompt">{promptLine}</p>
            {(ctaLabel || secondaryLabel) && (
              <div className="guide-bubble-actions">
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
          </div>

          <button
            type="button"
            className="guide-avatar-trigger"
            onClick={() => setExpanded(true)}
            aria-label="PreOn Guide 상세 안내 열기"
            title="클릭하여 더 물어보기"
          >
            <GuideCharacter mood={mood} size={80} />
          </button>
        </div>
      )}
    </aside>
  );
}
