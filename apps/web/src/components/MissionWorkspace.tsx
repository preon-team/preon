import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type {
  JourneyActivity,
  LearningContent,
  TeamMemberProfile,
} from "../demo/contracts";
import {
  addDaysToIsoDate,
  checkpointKey,
  completionPolicyLabel,
  deliveryModeLabel,
  formatKoreanDate,
  isAdminConfirmedPolicy,
  nextRecommendedActivity,
  resolveActivityMeta,
  stageLabel,
  summarizeProgress,
  zoneLabel,
} from "../demo/helpers";
import { useDemo, type ActionFeedback } from "../demo/store";
import { GuideCharacter, type GuideMood } from "./GuideCharacter";
import { useGuide } from "./GuideContext";
import { IconArrowRight, IconCheck } from "./Icons";

export interface MissionWorkspaceProps {
  activityId: string;
  channel: "space" | "journey";
  mode: "modal" | "page";
  roomLabel?: string | undefined;
  expanded?: boolean | undefined;
  onToggleExpand?: (() => void) | undefined;
  onClose?: (() => void) | undefined;
  onNavigateActivity?: ((activityId: string) => void) | undefined;
  /** When used as an in-session practice check inside the Virtual Auditorium, defer final completion until Session 06. */
  deferCompletion?: boolean | undefined;
  onDeferredPass?:
    | ((attempts: number) => Promise<ActionFeedback> | ActionFeedback)
    | undefined;
  returnLabel?: string | undefined;
}

interface ChatMessage {
  id: string;
  sender: "colleague" | "me" | "system";
  authorName: string;
  text: string;
  time: string;
  tone?: "default" | "positive" | "clarify" | undefined;
}

function getMissionColleague(
  activity: JourneyActivity,
  content: LearningContent,
  members: TeamMemberProfile[],
): TeamMemberProfile | null {
  if (activity.ojtCode === "OJT-27") {
    return members.find((m) => m.id === "mem-buddy") ?? null;
  }
  if (activity.ojtCode === "OJT-01" || activity.ojtCode === "OJT-16") {
    return members.find((m) => m.id === "mem-mentor") ?? null;
  }
  if (content.kind === "B") {
    return members.find((m) => m.id === "mem-lead") ?? null;
  }
  return members.find((m) => m.id === "mem-hr") ?? null;
}

function getOpeningColleagueMessage(
  activity: JourneyActivity,
  content: LearningContent,
  firstName: string,
): string {
  if (activity.ojtCode === "OJT-01") {
    return `${firstName}님, 이번 주 금요일까지 신규 캠페인 관련 자료를 정리해 주세요.`;
  }
  if (activity.ojtCode === "OJT-27") {
    return `${firstName}님, 신규 입사 준비 문서 v3가 거의 마무리되었다고 들었어요. 내일 오전까지 ‘장소 확인’이 남아 있는데 인계 정리해 주실 수 있을까요?`;
  }
  if (activity.ojtCode === "OJT-16") {
    return `${firstName}님, 사내 행사 공지 초안 v1(09:00 표기) 확인 부탁드려요. 시간은 09:30으로 확정됐고 장소는 아직 재확인이 필요해요.`;
  }
  const firstStep = content.steps[0];
  return (
    firstStep?.contextCard ??
    content.summaryCards[0] ??
    `${firstName}님, 이번 업무 상황을 함께 확인해 볼까요?`
  );
}

function getColleagueIncorrectReply(
  activity: JourneyActivity,
  choiceId: string,
  fallbackFeedback: string,
): string {
  if (activity.ojtCode === "OJT-01") {
    if (choiceId === "start-guess") {
      return "바로 착수해 주시려는 건 감사한데, 이번 자료가 어떤 회의에서 쓰이고 어떤 형태로 정리되어야 하는지 아직 말씀드리지 못했어요. 작업 전에 어떤 점을 먼저 확인해 보면 좋을까요?";
    }
    if (choiceId === "ask-vague") {
      return "공유 폴더에 신규 캠페인 초안이 있긴 해요. 다만 파일 위치만 확인하면 어떤 목적으로 어떤 형식의 결과물을 만들어야 할지 엇갈릴 수 있어요. 어떤 기준을 함께 물어보면 좋을까요?";
    }
    if (choiceId === "reply-friday") {
      return "어, 목요일 오후 3시에 초안을 먼저 보기로 했잖아요! 중간 공유 시점이 늦어지면 금요일 주간 리뷰 준비가 빠듯해져요. 방금 합의한 조건을 다시 확인해 주실까요?";
    }
  }
  if (activity.ojtCode === "OJT-27") {
    if (choiceId === "handoff-link-only") {
      return "공유 드라이브에 파일이 올라온 건 보이는데, 어떤 버전이 최종본인지와 제가 내일 오전까지 챙겨야 할 남은 과제가 정리되어 있지 않아요. 다시 인계 내용을 정리해 주실까요?";
    }
    if (choiceId === "sent-only") {
      return "메시지를 보낸 것만으로는 제가 남은 일정과 책임을 정확히 확인했는지 알기 어려워요. 인계를 마무리할 때 꼭 확인해야 할 마지막 절차가 있을까요?";
    }
  }
  return fallbackFeedback;
}

function getColleagueClosingReply(
  activity: JourneyActivity,
  content: LearningContent,
  fallbackFeedback: string,
): string {
  if (activity.ojtCode === "OJT-01") {
    return "네, 목요일 오후 3시 초안 공유 기다리고 있을게요! 작업 전에 목적·형식·중간 일정을 먼저 맞춰 주셔서 정말 든든합니다.";
  }
  if (activity.ojtCode === "OJT-27") {
    return "v3 최종본과 내일 오전 장소 확인 일정 모두 명확히 인수했습니다! 깔끔하게 인계해 주셔서 감사해요.";
  }
  if (activity.ojtCode === "OJT-16") {
    return "확정된 시간과 확인 대기 중인 장소를 명확히 나눠 주셔서 바로 후속 확인이 가능하겠어요. 수고 많으셨어요!";
  }
  if (content.kind === "B") {
    return "공유 보드에 변경 사유와 일정을 남겨 주셔서 관련 팀 모두가 바로 확인했어요. 협업 기준을 정확히 지켜 주셨네요!";
  }
  return fallbackFeedback;
}

function getGuideSituationBrief(
  activity: JourneyActivity,
  content: LearningContent,
  stepIndex: number,
): string {
  if (activity.ojtCode === "OJT-01") {
    return stepIndex === 0
      ? "동료에게서 구체적인 범위가 비어 있는 요청이 도착했어요. 왼쪽 참고 자료를 살핀 뒤, 실제 업무라면 어떻게 첫 답장을 보낼지 골라 보세요."
      : "사수로부터 구체적인 목적·형식·중간 기한을 회신받았어요. 상대와 기준이 어긋나지 않도록 합의 답장을 보내 보세요.";
  }
  if (activity.ojtCode === "OJT-27") {
    return stepIndex === 0
      ? "업무를 다음 담당자에게 넘겨야 하는 상황이에요. 받는 사람이 곧바로 이어받을 수 있도록 어떤 정보를 담아야 할지 생각해 보세요."
      : "인계 메시지를 전송한 직후예요. 실무에서 인계가 정말 끝났다고 볼 수 있는 기준을 점검해 보세요.";
  }
  if (content.kind === "A") {
    return "한빛테크의 핵심 업무 원칙을 차분히 살펴보고 확인을 완료해 주세요.";
  }
  if (content.kind === "B") {
    return "팀 협업 상황에서 가장 혼선을 줄이는 실무 대응을 선택해 보세요.";
  }
  return "현재 업무 요청과 참고 자료를 확인하고 가장 안전한 실무 대응을 선택해 보세요.";
}

function getGuideHintText(
  activity: JourneyActivity,
  content: LearningContent,
  stepIndex: number,
): string {
  if (activity.ojtCode === "OJT-01") {
    return stepIndex === 0
      ? "추측으로 바로 작업하거나 단순히 파일 위치만 묻기보다, ‘사용 목적 · 결과물 형태 · 확인 일정’을 구체적으로 되묻는 질문이 재작업을 막아줘요."
      : "상대가 제시한 산출물 형태와 중간 공유 시각을 임의로 바꾸지 말고, 그대로 요약해 합의 회신을 남기는 것이 안전해요.";
  }
  if (activity.ojtCode === "OJT-27") {
    return stepIndex === 0
      ? "파일 링크만 공유하면 다음 담당자가 무엇이 남았는지 알 수 없어요. 최종본 버전과 남은 과제·기한을 함께 명시해 보세요."
      : "단순 전송 표시와 상대방의 ‘인수 확인 회신’은 다릅니다. 책임이 명확히 넘어갔는지 확인하는 기준을 떠올려 보세요.";
  }
  if (content.kind === "A") {
    return "3가지 핵심 원칙은 앞으로의 가상 오피스 실무 미션에서도 그대로 기준이 돼요.";
  }
  return "개인 메모나 구두 전달 대신, 관련 팀 전체가 최신 기준과 근거를 확인할 수 있는 방법을 떠올려 보세요.";
}

function getCompletionTakeaways(
  activity: JourneyActivity,
  content: LearningContent,
): string[] {
  if (activity.ojtCode === "OJT-01") {
    return [
      "모호한 요청을 받았을 때 추측 착수 대신 목적·결과물 형태·기한을 먼저 확인했습니다.",
      "요청자의 회신 조건(주간 리뷰용 1페이지 요약본, 목요일 15시 초안)을 그대로 요약해 합의 회신을 남겼습니다.",
    ];
  }
  if (activity.ojtCode === "OJT-27") {
    return [
      "최종본 버전(v3)과 함께 남은 후속 과제(장소 확인·익일 오전)를 누락 없이 인계했습니다.",
      "단순 전송과 수신자의 명시적 인수 확인을 구분해 안전한 업무 마무리를 연습했습니다.",
    ];
  }
  if (activity.ojtCode === "OJT-16") {
    return [
      "검토 요청 시 확인 범위와 희망 시점을 좁혀 왕복 커뮤니케이션을 줄였습니다.",
      "확정 사항(09:30)과 미결 사항(장소 확인 대기)을 명확히 분리해 최신본으로 보고했습니다.",
    ];
  }
  if (content.kind === "A") {
    return [
      "팀 공유 보드 기록, HR 보안 경로 준수, 선확인 후착수 3가지 핵심 원칙을 익혔습니다.",
    ];
  }
  return [
    "협업 중 발생하는 일정·기준 변경을 팀 전체가 추적할 수 있는 공유 위치에 기록하는 기준을 익혔습니다.",
  ];
}

function buildInitialChatLog(
  activity: JourneyActivity,
  content: LearningContent,
  colleague: TeamMemberProfile | null,
  hireName: string,
  firstName: string,
  resumeStepIndex: number,
  savedReplyBox: string | null,
): ChatMessage[] {
  const colleagueName = colleague
    ? `${colleague.name} · ${colleague.relation}`
    : "한빛테크 동료";

  const messages: ChatMessage[] = [
    {
      id: "msg-open",
      sender: "colleague",
      authorName: colleagueName,
      text: getOpeningColleagueMessage(activity, content, firstName),
      time: "방금 전",
    },
  ];

  // If resuming from saved checkpoint (stepIndex > 0), reconstruct prior turn cleanly
  if (resumeStepIndex > 0) {
    for (let idx = 0; idx < resumeStepIndex; idx += 1) {
      const prevStep = content.steps[idx];
      if (!prevStep) continue;
      const acceptedChoice = prevStep.choices.find((c) => c.correct);
      if (acceptedChoice) {
        messages.push({
          id: `msg-resume-me-${idx}`,
          sender: "me",
          authorName: `${hireName} (나)`,
          text: acceptedChoice.label,
          time: "저장됨",
        });
      }
      const replyText =
        (idx === resumeStepIndex - 1 && savedReplyBox) ||
        prevStep.requesterReply ||
        acceptedChoice?.feedback;
      if (replyText) {
        messages.push({
          id: `msg-resume-col-${idx}`,
          sender: "colleague",
          authorName: colleagueName,
          text: replyText.replace(/^[^:]+:\s*/, ""),
          time: "저장됨",
          tone: "positive",
        });
      }
    }
  }

  return messages;
}

export function MissionWorkspace({
  activityId,
  channel,
  mode,
  roomLabel,
  expanded = false,
  onToggleExpand,
  onClose,
  onNavigateActivity,
  deferCompletion = false,
  onDeferredPass,
  returnLabel,
}: MissionWorkspaceProps) {
  const {
    state,
    activeHire,
    saveLearningCheckpoint,
    completeActivity,
    submitProjectTask,
  } = useDemo();
  const [projectNote, setProjectNote] = useState("");
  const [projectNotice, setProjectNotice] = useState<string | null>(null);
  const { setLearningBridge, triggerCelebration } = useGuide();
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const activity =
    activeHire.assignedActivities.find((a) => a.id === activityId) ?? null;
  const content = activity
    ? (state.contents.find((c) => c.id === activity.contentId) ?? null)
    : null;
  const existingCompletion = activity
    ? activeHire.completions[activity.id]
    : undefined;
  const wasCompletedAtMountRef = useRef<boolean>(Boolean(existingCompletion));

  const cpKey = activity ? checkpointKey(activeHire.id, activity.id) : "";
  const rawCheckpoint = cpKey ? state.learningCheckpoints[cpKey] : undefined;
  const validCheckpoint =
    rawCheckpoint &&
    activity &&
    content &&
    !existingCompletion &&
    rawCheckpoint.hireId === activeHire.id &&
    rawCheckpoint.activityId === activity.id &&
    rawCheckpoint.assignedJourneyVersion ===
      (activeHire.assignedJourneyVersion ?? 0) &&
    rawCheckpoint.contentId === content.id &&
    rawCheckpoint.contentVersion === content.version &&
    rawCheckpoint.stepIndex > 0 &&
    rawCheckpoint.stepIndex < content.steps.length
      ? rawCheckpoint
      : null;

  const firstName =
    activeHire.name.length >= 2 ? activeHire.name.slice(1) : activeHire.name;
  const members = state.preboardingConfig.teamMembers;
  const colleague = useMemo(
    () =>
      activity && content
        ? getMissionColleague(activity, content, members)
        : null,
    [activity, content, members],
  );

  const initialStepIdx = validCheckpoint?.stepIndex ?? 0;
  const [stepIndex, setStepIndex] = useState<number>(initialStepIdx);
  const [selectedChoiceId, setSelectedChoiceId] = useState<string>("");
  const [attempts, setAttempts] = useState<number>(
    validCheckpoint?.attempts ?? 0,
  );
  const [resumedNotice, setResumedNotice] = useState<boolean>(
    Boolean(validCheckpoint),
  );
  const [justCompleted, setJustCompleted] = useState<boolean>(false);
  const [wasReviewRun, setWasReviewRun] = useState<boolean>(
    Boolean(existingCompletion),
  );
  const [showHint, setShowHint] = useState<boolean>(false);
  const [guideIntervention, setGuideIntervention] = useState<{
    tone: "info" | "retry" | "ok";
    text: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [deferredSaveError, setDeferredSaveError] = useState<string | null>(
    null,
  );
  const [chatLog, setChatLog] = useState<ChatMessage[]>(() =>
    activity && content
      ? buildInitialChatLog(
          activity,
          content,
          colleague,
          activeHire.name,
          firstName,
          initialStepIdx,
          validCheckpoint?.replyBox ?? null,
        )
      : [],
  );

  const scopeSignature = `${activeHire.id}|${activity?.id ?? ""}|${activeHire.assignedJourneyVersion ?? "none"}|${content?.id ?? ""}|${content?.version ?? 0}|${state.resetEpoch}`;

  useEffect(() => {
    wasCompletedAtMountRef.current = Boolean(existingCompletion);
    setWasReviewRun(Boolean(existingCompletion));
    if (activity && content) {
      const nextStep = validCheckpoint?.stepIndex ?? 0;
      setStepIndex(nextStep);
      setAttempts(validCheckpoint?.attempts ?? 0);
      setSelectedChoiceId("");
      setResumedNotice(Boolean(validCheckpoint));
      setJustCompleted(false);
      setShowHint(false);
      setGuideIntervention(null);
      setFeedback(null);
      setChatLog(
        buildInitialChatLog(
          activity,
          content,
          colleague,
          activeHire.name,
          firstName,
          nextStep,
          validCheckpoint?.replyBox ?? null,
        ),
      );
    }
  }, [scopeSignature]);

  useEffect(() => {
    if (!activity || !content) {
      setLearningBridge(null);
      return;
    }
    setLearningBridge({
      activityTitle: content.title,
      contentKind: content.kind,
      stepIndex,
      totalSteps: content.steps.length,
      completed: Boolean(existingCompletion) || justCompleted,
      ojtCode: activity.ojtCode,
      inModal: mode === "modal",
    });
    return () => setLearningBridge(null);
  }, [
    activity,
    content,
    stepIndex,
    existingCompletion,
    justCompleted,
    mode,
    setLearningBridge,
  ]);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      chatEndRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "end",
      });
    });
    return () => window.cancelAnimationFrame(id);
  }, [chatLog.length, stepIndex, justCompleted]);

  if (!activity || !content) {
    return (
      <div className="mw-empty">
        <h2>배정된 미션을 찾을 수 없습니다</h2>
        <p>현재 배정된 온보딩 활동에 포함되지 않은 항목입니다.</p>
        {mode === "modal" && onClose ? (
          <button type="button" className="btn btn-primary" onClick={onClose}>
            가상 오피스로 돌아가기
          </button>
        ) : (
          <Link className="btn btn-primary" to="/employee/journey">
            온보딩 여정 지도로 돌아가기
          </Link>
        )}
      </div>
    );
  }

  const activityMeta = resolveActivityMeta(activity);
  const isAdminConfirmed = isAdminConfirmedPolicy(
    activityMeta.completionPolicy,
  );
  const scheduledIso = addDaysToIsoDate(
    activeHire.startDate,
    activityMeta.dayOffset,
  );
  const scheduledLabel = `${formatKoreanDate(scheduledIso)} ${activityMeta.startTime} (${activityMeta.durationMinutes}분)`;
  const submittedProjectText = rawCheckpoint?.replyBox?.startsWith(
    "project_submitted:",
  )
    ? rawCheckpoint.replyBox.slice("project_submitted:".length)
    : null;

  // Offline Collective Training / Team-Buddy Meeting / Project Review View:
  // NEVER allows employee self-completion — completion requires Admin confirmation in /admin/schedule!
  if (isAdminConfirmed) {
    const isProject = activityMeta.completionPolicy === "admin_review";
    return (
      <div className={`mw-root mw-mode-${mode}`}>
        <header className="mw-topbar">
          <div className="mw-topbar-left">
            <div className="mw-context-tags">
              <span className="mw-space-pill">
                {activityMeta.locationLabel}
              </span>
              <span className="pill pill-success">
                {deliveryModeLabel(activityMeta.deliveryMode)}
              </span>
              <span
                className={`pill ${activity.required ? "pill-brand" : "pill-neutral"}`}
              >
                {activity.required ? "필수 활동" : "선택 활동"}
              </span>
              <span
                className={`pill ${existingCompletion ? "pill-success" : "pill-warn"}`}
              >
                {existingCompletion
                  ? isProject
                    ? "담당자 검토 완료"
                    : "출석 확인 완료"
                  : isProject
                    ? submittedProjectText
                      ? "제출 완료 · 검토 대기"
                      : "과제 제출 예정"
                    : "담당자 출석 확인 대기"}
              </span>
            </div>
            <h2 id="mission-modal-title" className="mw-title">
              {activity.title}
            </h2>
          </div>

          <div className="mw-topbar-actions">
            {mode === "modal" && onClose ? (
              <button
                type="button"
                className="guide-icon-btn mw-close-btn"
                onClick={onClose}
                aria-label="닫기"
              >
                ×
              </button>
            ) : (
              <Link
                className="btn btn-secondary btn-sm"
                to={
                  channel === "space" ? "/employee/space" : "/employee/journey"
                }
              >
                ← 여정 지도로 돌아가기
              </Link>
            )}
          </div>
        </header>

        <div style={{ padding: "22px 26px", display: "grid", gap: 16 }}>
          <div
            style={{
              background: "#f6f9fd",
              border: "1px solid #d7e3f1",
              borderRadius: 12,
              padding: "16px 18px",
              display: "grid",
              gap: 8,
            }}
          >
            <strong style={{ fontSize: 15 }}>일정 및 운영 안내</strong>
            <div style={{ fontSize: 13.5, color: "#34495f" }}>
              <div>
                <strong>진행 일시:</strong> {scheduledLabel}
              </div>
              <div>
                <strong>장소 · 공간:</strong> {activityMeta.locationLabel}
              </div>
              <div>
                <strong>담당자:</strong> {activityMeta.ownerName}
              </div>
              <div>
                <strong>완료 기준:</strong>{" "}
                {completionPolicyLabel(activityMeta.completionPolicy)}
              </div>
            </div>
            {activity.description && (
              <p
                style={{ margin: "4px 0 0", fontSize: 13.5, color: "#4b6177" }}
              >
                {activity.description}
              </p>
            )}
          </div>

          <div
            style={{
              background: "#ffffff",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: "16px 18px",
            }}
          >
            <strong style={{ display: "block", marginBottom: 8 }}>
              사전 참고 자료 ({content.sourceTitle})
            </strong>
            <ul className="mw-ref-list">
              {content.summaryCards.map((card, i) => (
                <li key={i}>
                  <span className="mw-ref-idx">0{i + 1}</span>
                  <span>{card}</span>
                </li>
              ))}
            </ul>
          </div>

          {existingCompletion ? (
            <div className="mw-status-strip mw-status-done" role="status">
              <IconCheck size={15} />
              <span>
                {isProject ? "담당자 과제 검토" : "담당자 오프라인 출석 확인"}이
                완료되었습니다 ({existingCompletion.completedAt}
                {existingCompletion.confirmedBy
                  ? ` · 확인: ${existingCompletion.confirmedBy}`
                  : ""}
                ).
              </span>
            </div>
          ) : isProject ? (
            <div
              style={{
                background: "#ffffff",
                border: "1px solid #d7e3f1",
                borderRadius: 12,
                padding: "16px 18px",
                display: "grid",
                gap: 10,
              }}
            >
              <strong>과제 제출 (담당자 검토 후 이수 반영)</strong>
              {submittedProjectText && (
                <div className="mw-status-strip mw-status-info" role="status">
                  이미 제출한 요약이 있습니다: “{submittedProjectText}” — 담당자
                  검토 확인을 기다리고 있어요.
                </div>
              )}
              <textarea
                className="v4-textarea"
                aria-label="과제 요약 내용 입력"
                placeholder="첫 달 학습 내용이나 프로젝트 핵심 정리 요약을 입력하고 제출하세요."
                value={projectNote}
                onChange={(e) => setProjectNote(e.target.value)}
              />
              {projectNotice && (
                <div className="mw-status-strip mw-status-info" role="status">
                  {projectNotice}
                </div>
              )}
              <div style={{ display: "flex", gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    const res = await submitProjectTask(
                      activeHire.id,
                      activity.id,
                      projectNote,
                    );
                    setProjectNotice(res.message);
                    if (res.ok) setProjectNote("");
                  }}
                >
                  과제 제출하기 (검토 요청)
                </button>
              </div>
            </div>
          ) : (
            <div className="mw-status-strip mw-status-info" role="status">
              안내 화면을 열람하는 것만으로는 이수 처리되지 않습니다. 일정에
              참석하시면 담당자({activityMeta.ownerName})가 ‘교육 일정 및 출석’
              화면에서 참석을 확인해 온보딩 여정에 완료를 반영합니다.
            </div>
          )}
        </div>
      </div>
    );
  }

  const currentStep = content.steps[stepIndex];
  const totalSteps = content.steps.length;
  const isMessengerSimulation =
    content.kind === "C" || Boolean(activity.ojtCode);
  const isHandbook = content.kind === "A";
  const nextUp = nextRecommendedActivity(activeHire);
  const progress = summarizeProgress(activeHire);
  const displayRoom = roomLabel ?? zoneLabel(activity.zoneId);
  const colleagueName = colleague
    ? `${colleague.name} · ${colleague.relation}`
    : "한빛테크 동료";

  const guideMood: GuideMood = justCompleted
    ? "celebrating"
    : guideIntervention?.tone === "retry"
      ? "guiding"
      : "idle";

  const guideCurrentMessage = justCompleted
    ? wasReviewRun
      ? "이미 이수한 미션을 깔끔하게 복습했어요! 기존 완료 기록은 중복 집계 없이 안전하게 유지됩니다."
      : `‘${content.title}’ 미션을 멋지게 완료했어요! 필수 온보딩 진행률이 ${progress.completedRequired}/${progress.requiredCount} (${progress.percent}%)로 올라갔어요.`
    : guideIntervention
      ? guideIntervention.text
      : showHint
        ? getGuideHintText(activity, content, stepIndex)
        : getGuideSituationBrief(activity, content, stepIndex);

  async function handleSendResponse() {
    if (submitting || !currentStep || !activity || !content) return;
    const chosen = currentStep.choices.find((c) => c.id === selectedChoiceId);
    if (!chosen) {
      setFeedback({
        ok: false,
        text: isMessengerSimulation
          ? "보낼 업무 답장을 먼저 선택해 주세요."
          : "응답 선택지를 먼저 골라 주세요.",
      });
      return;
    }

    const isRetryAfterSaveError = deferredSaveError !== null;
    const nextAttempts = isRetryAfterSaveError ? attempts : attempts + 1;
    const stamp = `msg-${Date.now()}-${nextAttempts}`;

    if (isMessengerSimulation && !isRetryAfterSaveError) {
      setChatLog((prev) => [
        ...prev,
        {
          id: `${stamp}-me`,
          sender: "me",
          authorName: `${activeHire.name} (나)`,
          text: chosen.label,
          time: "방금 전",
        },
      ]);
    }

    if (!chosen.correct) {
      setDeferredSaveError(null);
      setAttempts(nextAttempts);
      setFeedback({ ok: false, text: chosen.feedback });
      setGuideIntervention({
        tone: "retry",
        text: chosen.feedback,
      });

      if (isMessengerSimulation) {
        const reaction = getColleagueIncorrectReply(
          activity,
          chosen.id,
          chosen.feedback,
        );
        setChatLog((prev) => [
          ...prev,
          {
            id: `${stamp}-col`,
            sender: "colleague",
            authorName: colleagueName,
            text: reaction,
            time: "방금 전",
            tone: "clarify",
          },
        ]);
      }
      return;
    }

    // Correct choice!
    const cleanReply = currentStep.requesterReply
      ? currentStep.requesterReply.replace(/^[^:]+:\s*/, "")
      : null;

    setSubmitting(true);
    try {
      if (stepIndex + 1 < totalSteps) {
        const nextStepIdx = stepIndex + 1;
        const replyToStore =
          currentStep.requesterReply ?? cleanReply ?? chosen.feedback;

        if (!existingCompletion && activeHire.assignedJourneyVersion !== null) {
          const saved = await saveLearningCheckpoint({
            hireId: activeHire.id,
            activityId: activity.id,
            assignedJourneyVersion: activeHire.assignedJourneyVersion,
            contentId: content.id,
            contentVersion: content.version,
            stepIndex: nextStepIdx,
            attempts: nextAttempts,
            replyBox: replyToStore,
          });
          if (!saved.ok) {
            setFeedback({ ok: false, text: saved.message });
            return;
          }
        }

        if (isMessengerSimulation) {
          setChatLog((prev) => [
            ...prev,
            {
              id: `${stamp}-col-ok`,
              sender: "colleague",
              authorName: colleagueName,
              text: cleanReply ?? chosen.feedback,
              time: "방금 전",
              tone: "positive",
            },
          ]);
        }

        setDeferredSaveError(null);
        setAttempts(nextAttempts);
        setStepIndex(nextStepIdx);
        setSelectedChoiceId("");
        setResumedNotice(false);
        setShowHint(false);
        setFeedback({ ok: true, text: chosen.feedback });
        setGuideIntervention({
          tone: "ok",
          text: `${chosen.feedback} 이제 ${nextStepIdx + 1}단계 대화를 이어가 보세요.`,
        });
        return;
      }

      // Final step -> either defer completion to Auditorium Session 06 or complete activity immediately
      const wasAlreadyDone = Boolean(existingCompletion);
      if (deferCompletion && !wasAlreadyDone) {
        if (!onDeferredPass) {
          const missingMsg =
            "실습 통과 저장 핸들러가 연결되지 않아 통과 상태를 확정할 수 없습니다.";
          setDeferredSaveError(missingMsg);
          setFeedback({ ok: false, text: missingMsg });
          return;
        }
        const deferredRes = await onDeferredPass(nextAttempts);
        if (!deferredRes.ok) {
          const errMsg =
            deferredRes.message ||
            "실습 통과 기록을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
          setDeferredSaveError(errMsg);
          setFeedback({ ok: false, text: errMsg });
          setGuideIntervention({
            tone: "retry",
            text: "응답은 정확하지만 저장에 실패했어요. 브라우저 저장 공간을 확인한 뒤 ‘다시 저장하기’를 눌러 통과를 확정해 주세요.",
          });
          return;
        }
        setDeferredSaveError(null);
      } else {
        const res = await completeActivity(
          activeHire.id,
          activity.id,
          channel,
          nextAttempts,
        );
        if (!res.ok) {
          setFeedback({ ok: false, text: res.message });
          return;
        }
        triggerCelebration();
      }

      if (isMessengerSimulation) {
        setChatLog((prev) => [
          ...prev,
          {
            id: `${stamp}-col-final`,
            sender: "colleague",
            authorName: colleagueName,
            text: getColleagueClosingReply(activity, content, chosen.feedback),
            time: "방금 전",
            tone: "positive",
          },
        ]);
      }

      setAttempts(nextAttempts);
      setResumedNotice(false);
      setWasReviewRun(wasAlreadyDone);
      setJustCompleted(true);
      setFeedback({ ok: true, text: chosen.feedback });
      setGuideIntervention(null);
    } finally {
      setSubmitting(false);
    }
  }

  function handleRestartReview() {
    setStepIndex(0);
    setSelectedChoiceId("");
    setJustCompleted(false);
    setShowHint(false);
    setGuideIntervention(null);
    setFeedback(null);
    setDeferredSaveError(null);
    setChatLog(
      buildInitialChatLog(
        activity!,
        content!,
        colleague,
        activeHire.name,
        firstName,
        0,
        null,
      ),
    );
  }

  return (
    <div
      className={`mw-root mw-mode-${mode} ${isMessengerSimulation ? "mw-kind-messenger" : isHandbook ? "mw-kind-handbook" : "mw-kind-quiz"}`}
    >
      {/* Top Workplace Bar */}
      <header className="mw-topbar">
        <div className="mw-topbar-left">
          <div className="mw-context-tags">
            <span className="mw-space-pill">{displayRoom}</span>
            <span className="pill pill-neutral">
              {stageLabel(activity.stageId)}
            </span>
            <span
              className={`pill ${activity.required ? "pill-brand" : "pill-neutral"}`}
            >
              {activity.required ? "필수 미션" : "선택 미션"}
            </span>
            <span className="mw-step-pill" aria-label="현재 진행 단계">
              {justCompleted
                ? "미션 완료"
                : `${Math.min(stepIndex + 1, totalSteps)} / ${totalSteps}단계`}
            </span>
          </div>
          <h2 id="mission-modal-title" className="mw-title">
            {content.title}
          </h2>
        </div>

        <div className="mw-topbar-actions">
          {mode === "modal" && onToggleExpand && (
            <button
              type="button"
              className="btn btn-secondary btn-sm mw-expand-btn"
              onClick={onToggleExpand}
              aria-label={expanded ? "기본 팝업 크기로 축소" : "전체 화면 확장"}
              title={expanded ? "기본 크기" : "전체 화면 확장"}
            >
              {expanded ? "기본 크기" : "전체 화면"}
            </button>
          )}
          {mode === "modal" && onClose ? (
            <button
              type="button"
              className="guide-icon-btn mw-close-btn"
              onClick={onClose}
              aria-label="미션 팝업 닫기"
              title="닫기 (Esc · 진행 상태 보존)"
            >
              ×
            </button>
          ) : (
            <Link
              className="btn btn-secondary btn-sm"
              to={channel === "space" ? "/employee/space" : "/employee/journey"}
            >
              {channel === "space"
                ? "← 가상 오피스로 돌아가기"
                : "← 여정 지도로 돌아가기"}
            </Link>
          )}
        </div>
      </header>

      {/* Status Notices (Resume or Review) */}
      {resumedNotice && !existingCompletion && !justCompleted && (
        <div className="mw-status-strip mw-status-info" role="status">
          저장된 중간 진행 상태(
          <strong>
            {stepIndex + 1}/{totalSteps}단계
          </strong>
          )에서 이어서 진행하고 있어요.
        </div>
      )}

      {existingCompletion && !justCompleted && (
        <div className="mw-status-strip mw-status-done" role="status">
          <IconCheck size={14} />
          <span>
            이미 이수한 미션({existingCompletion.completedAt})이에요. 편하게
            복습하셔도 완료 기록은 중복 집계되지 않아요.
          </span>
        </div>
      )}

      {/* Main Workplace Body */}
      <div className="mw-body-grid">
        {/* Left Rail: Colleague Profile + Reference Material + Unified PreOn Guide */}
        <aside
          className="mw-side-rail"
          aria-label="담당 동료, 참고 자료 및 Guide"
        >
          {colleague && (
            <div className="mw-colleague-card">
              <img
                src={colleague.photo}
                alt={colleague.name}
                className="mw-colleague-avatar"
              />
              <div className="mw-colleague-meta">
                <div className="mw-colleague-name-row">
                  <strong>{colleague.name}</strong>
                  <span className="pill pill-brand">{colleague.relation}</span>
                </div>
                <span className="mw-colleague-role">
                  {colleague.department} · {colleague.jobTitle}
                </span>
              </div>
            </div>
          )}

          <div className="mw-ref-card">
            <div className="mw-ref-head">
              <span className="mw-label">참고 자료</span>
              <span className="mw-ref-source">{content.sourceTitle}</span>
            </div>
            <ul className="mw-ref-list">
              {content.summaryCards.map((card, i) => (
                <li key={i}>
                  <span className="mw-ref-idx">0{i + 1}</span>
                  <span>{card}</span>
                </li>
              ))}
            </ul>
            {currentStep && !justCompleted && (
              <div className="mw-context-chip">
                <strong>현재 상황</strong>
                <span>{currentStep.contextCard}</span>
              </div>
            )}
          </div>

          {/* Unified PreOn Guide inside Modal (Zero duplicate external Guide!) */}
          {mode === "modal" && (
            <section
              className={`mw-guide-dock ${
                justCompleted
                  ? "mw-guide-celebrate"
                  : guideIntervention?.tone === "retry"
                    ? "mw-guide-retry"
                    : ""
              }`}
              aria-label="PreOn Guide 미션 도우미"
            >
              <div className="mw-guide-row">
                <div className="mw-guide-avatar-wrap">
                  <GuideCharacter mood={guideMood} size={64} />
                </div>
                <div className="mw-guide-copy">
                  <div className="mw-guide-title-row">
                    <strong>PreOn Guide</strong>
                    {!justCompleted && (
                      <button
                        type="button"
                        className="mw-hint-toggle"
                        onClick={() => {
                          setGuideIntervention(null);
                          setShowHint((prev) => !prev);
                        }}
                      >
                        {showHint ? "힌트 닫기" : "힌트 요청"}
                      </button>
                    )}
                  </div>
                  <p>{guideCurrentMessage}</p>
                </div>
              </div>
            </section>
          )}
        </aside>

        {/* Right Primary Interactive Workspace */}
        <section
          className="mw-main-stage"
          aria-label={
            isMessengerSimulation ? "업무 메신저 대화 공간" : "미션 수행 공간"
          }
        >
          {justCompleted ? (
            /* Completion & Real-Work Feedback Screen */
            <div className="mw-complete-panel" role="status" aria-live="polite">
              <div className="mw-complete-hero">
                <span className="mw-complete-badge">
                  <IconCheck size={20} />
                </span>
                <div>
                  <span className="pb-eyebrow">
                    {wasReviewRun ? "REVIEW COMPLETE" : "MISSION COMPLETED"}
                  </span>
                  <h3>
                    {deferCompletion && !wasReviewRun
                      ? "실무 판단 활동을 마쳤어요!"
                      : wasReviewRun
                        ? "미션 복습을 마쳤어요!"
                        : "실무 미션을 완료했어요!"}
                  </h3>
                  <p>
                    {deferCompletion && !wasReviewRun
                      ? "대강의장 강의 화면으로 돌아가 남은 세션과 최종 수료 기록을 완료해 주세요."
                      : wasReviewRun
                        ? "기존 완료 기록을 그대로 유지하며 업무 흐름을 다시 확인했습니다 (중복 집계 없음)."
                        : "방금 완료한 기록이 온보딩 여정 지도와 담당자 현황에 즉시 반영되었습니다."}
                  </p>
                </div>
              </div>

              {isMessengerSimulation && chatLog.length > 0 && (
                <div className="mw-complete-last-reply">
                  <strong>{colleagueName}의 마무리 회신</strong>
                  <p>{chatLog[chatLog.length - 1]?.text}</p>
                </div>
              )}

              <div className="mw-takeaway-box">
                <span className="mw-label">실무 수행 피드백</span>
                <ul>
                  {getCompletionTakeaways(activity, content).map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>

              <div className="mw-progress-summary">
                <div>
                  <span className="mw-label">필수 온보딩 진행률</span>
                  <strong>
                    {progress.completedRequired} / {progress.requiredCount} 완료
                    ({progress.percent}%)
                  </strong>
                </div>
                <div className="mw-progress-bar" aria-hidden="true">
                  <div
                    className="mw-progress-fill"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              </div>

              <div className="mw-complete-actions">
                {mode === "modal" && onClose ? (
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={onClose}
                  >
                    {returnLabel ?? "가상 오피스로 돌아가기"}
                  </button>
                ) : (
                  <Link
                    to={
                      channel === "space"
                        ? "/employee/space"
                        : "/employee/journey"
                    }
                    className="btn btn-primary"
                  >
                    {channel === "space"
                      ? "가상 오피스로 돌아가기"
                      : "여정 지도로 돌아가기"}
                  </Link>
                )}

                {nextUp && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      if (onNavigateActivity) {
                        onNavigateActivity(nextUp.id);
                      } else if (onClose) {
                        onClose();
                      }
                    }}
                  >
                    다음 추천: {nextUp.title} <IconArrowRight size={15} />
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleRestartReview}
                >
                  대화 다시 살펴보기
                </button>
              </div>
            </div>
          ) : isMessengerSimulation ? (
            /* Workplace Messenger Conversation UI (OJT-01, OJT-27, OJT-16) */
            <div className="mw-messenger-shell">
              <div className="mw-messenger-head">
                <div className="mw-channel-title">
                  <span className="ojt-online-dot" aria-hidden="true" />
                  <strong>
                    {colleague
                      ? `${colleague.name} ${colleague.relation}님과의 업무 대화`
                      : "팀 실무 메신저"}
                  </strong>
                </div>
                <span className="mw-channel-sub">
                  단계 {stepIndex + 1} / {totalSteps}
                </span>
              </div>

              <div className="mw-chat-feed" aria-live="polite">
                {chatLog.map((msg) => (
                  <div
                    key={msg.id}
                    className={`mw-chat-row mw-chat-${msg.sender}`}
                  >
                    {msg.sender === "colleague" && colleague && (
                      <img
                        src={colleague.photo}
                        alt={colleague.name}
                        className="mw-chat-avatar"
                      />
                    )}
                    <div
                      className={`mw-chat-bubble mw-bubble-${msg.sender} ${
                        msg.tone === "positive"
                          ? "mw-bubble-positive"
                          : msg.tone === "clarify"
                            ? "mw-bubble-clarify"
                            : ""
                      }`}
                    >
                      <div className="mw-chat-meta">
                        <strong>{msg.authorName}</strong>
                        <span>{msg.time}</span>
                      </div>
                      <p>{msg.text}</p>
                    </div>
                  </div>
                ))}
                <div ref={chatEndRef} />
              </div>

              {currentStep && (
                <div className="mw-reply-composer">
                  <div className="mw-composer-prompt">
                    <span className="mw-label">답장 선택</span>
                    <p>{currentStep.prompt}</p>
                  </div>

                  <div
                    className="mw-reply-options"
                    role="radiogroup"
                    aria-label={currentStep.prompt}
                  >
                    {currentStep.choices.map((choice) => {
                      const active = selectedChoiceId === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`mw-reply-draft ojt-choice-item ${
                            active ? "mw-reply-draft-selected" : ""
                          }`}
                          onClick={() => setSelectedChoiceId(choice.id)}
                        >
                          <span className="mw-reply-dot" aria-hidden="true" />
                          <span className="mw-reply-text">{choice.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {deferredSaveError ? (
                    <div
                      className="mw-inline-guide-tip ojt-feedback-box ojt-feedback-retry"
                      role="alert"
                      data-deferred-save-error="true"
                    >
                      <strong>실습 통과 저장 실패</strong>
                      <p>{deferredSaveError}</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        data-deferred-retry="true"
                        disabled={submitting}
                        onClick={() => void handleSendResponse()}
                      >
                        {submitting ? "저장 재시도 중..." : "다시 저장하기"}
                      </button>
                    </div>
                  ) : feedback && !feedback.ok ? (
                    <div
                      className="mw-inline-guide-tip ojt-feedback-box ojt-feedback-retry"
                      role="status"
                    >
                      <strong>업무 판단 포인트</strong>
                      <p>{feedback.text}</p>
                    </div>
                  ) : null}

                  {feedback && feedback.ok && (
                    <div
                      className="mw-inline-guide-tip ojt-feedback-box ojt-feedback-ok"
                      role="status"
                    >
                      <strong>좋은 대응이에요</strong>
                      <p>{feedback.text}</p>
                    </div>
                  )}

                  <div className="mw-composer-footer ojt-composer-foot">
                    {mode === "page" && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowHint((prev) => !prev)}
                      >
                        {showHint ? "힌트 닫기" : "실무 힌트 보기"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submitting}
                      onClick={() => void handleSendResponse()}
                    >
                      {submitting
                        ? "저장 확인 중..."
                        : stepIndex + 1 < totalSteps
                          ? "답장 보내고 이어가기 →"
                          : "답장 보내고 미션 완료"}
                    </button>
                  </div>

                  {mode === "page" && showHint && (
                    <p className="mw-page-hint-box">
                      {getGuideHintText(activity, content, stepIndex)}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : (
            /* Culture Handbook (Kind A) & Interactive Judgment Card (Kind B) */
            <div className="mw-standard-panel">
              {currentStep && (
                <>
                  <div className="mw-standard-head">
                    <span className="pb-eyebrow">
                      {isHandbook ? "COMPANY HANDBOOK" : "WORKPLACE JUDGMENT"}
                    </span>
                    <h3>{currentStep.prompt}</h3>
                    <p>{currentStep.contextCard}</p>
                  </div>

                  <div
                    className="mw-reply-options"
                    role="radiogroup"
                    aria-label={currentStep.prompt}
                  >
                    {currentStep.choices.map((choice) => {
                      const active = selectedChoiceId === choice.id;
                      return (
                        <button
                          key={choice.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          className={`mw-reply-draft ojt-choice-item ${
                            active ? "mw-reply-draft-selected" : ""
                          }`}
                          onClick={() => setSelectedChoiceId(choice.id)}
                        >
                          <span className="mw-reply-dot" aria-hidden="true" />
                          <span className="mw-reply-text">{choice.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {deferredSaveError ? (
                    <div
                      className="mw-inline-guide-tip ojt-feedback-box ojt-feedback-retry"
                      role="alert"
                      data-deferred-save-error="true"
                    >
                      <strong>실습 통과 저장 실패</strong>
                      <p>{deferredSaveError}</p>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        data-deferred-retry="true"
                        disabled={submitting}
                        onClick={() => void handleSendResponse()}
                      >
                        {submitting ? "저장 재시도 중..." : "다시 저장하기"}
                      </button>
                    </div>
                  ) : feedback ? (
                    <div
                      className={`mw-inline-guide-tip ojt-feedback-box ${
                        feedback.ok ? "ojt-feedback-ok" : "ojt-feedback-retry"
                      }`}
                      role="status"
                    >
                      <strong>
                        {feedback.ok
                          ? "정확한 실무 기준이에요"
                          : "한 번 더 확인해 볼까요?"}
                      </strong>
                      <p>{feedback.text}</p>
                    </div>
                  ) : null}

                  <div className="mw-composer-footer ojt-composer-foot">
                    {mode === "page" && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setShowHint((prev) => !prev)}
                      >
                        {showHint ? "힌트 닫기" : "힌트 보기"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={submitting}
                      onClick={() => void handleSendResponse()}
                    >
                      {submitting
                        ? "저장 확인 중..."
                        : isHandbook
                          ? "내용 확인하고 완료하기"
                          : stepIndex + 1 < totalSteps
                            ? "선택 확정하고 다음 단계 →"
                            : "선택 확정하고 미션 완료"}
                    </button>
                  </div>

                  {mode === "page" && showHint && (
                    <p className="mw-page-hint-box">
                      {getGuideHintText(activity, content, stepIndex)}
                    </p>
                  )}
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
