import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { useGuide } from "../components/GuideContext";
import { IconArrowRight, IconCheck } from "../components/Icons";
import {
  checkpointKey,
  nextRecommendedActivity,
  stageLabel,
  zoneLabel,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeeLearningView() {
  const { activityId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, activeHire, saveLearningCheckpoint, completeActivity } =
    useDemo();
  const { setLearningBridge, triggerCelebration } = useGuide();

  const channel = searchParams.get("channel") === "space" ? "space" : "journey";
  const activity =
    activeHire.assignedActivities.find((a) => a.id === activityId) ?? null;
  const content = activity
    ? (state.contents.find((c) => c.id === activity.contentId) ?? null)
    : null;
  const existingCompletion = activity
    ? activeHire.completions[activity.id]
    : undefined;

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

  const [stepIndex, setStepIndex] = useState(validCheckpoint?.stepIndex ?? 0);
  const [selectedChoiceId, setSelectedChoiceId] = useState("");
  const [feedback, setFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [replyBox, setReplyBox] = useState<string | null>(
    validCheckpoint?.replyBox ?? null,
  );
  const [attempts, setAttempts] = useState(validCheckpoint?.attempts ?? 0);
  const [resumedNotice, setResumedNotice] = useState(Boolean(validCheckpoint));
  const [justCompleted, setJustCompleted] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const scopeSignature = `${activeHire.id}|${activity?.id ?? ""}|${activeHire.assignedJourneyVersion ?? "none"}|${content?.id ?? ""}|${content?.version ?? 0}|${state.resetEpoch}`;

  useEffect(() => {
    if (validCheckpoint) {
      setStepIndex(validCheckpoint.stepIndex);
      setReplyBox(validCheckpoint.replyBox);
      setAttempts(validCheckpoint.attempts);
      setSelectedChoiceId("");
      setFeedback(null);
      setResumedNotice(true);
      setJustCompleted(false);
      setShowHint(false);
    } else {
      setStepIndex(0);
      setReplyBox(null);
      setAttempts(0);
      setSelectedChoiceId("");
      setFeedback(null);
      setResumedNotice(false);
      setJustCompleted(false);
      setShowHint(false);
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
    });
    return () => setLearningBridge(null);
  }, [
    activity,
    content,
    stepIndex,
    existingCompletion,
    justCompleted,
    setLearningBridge,
  ]);

  if (!activity || !content) {
    return (
      <section className="pb-editorial-section">
        <div className="pb-section-header">
          <h1>배정된 활동을 찾을 수 없습니다</h1>
          <p>현재 배정에 포함되지 않았거나 잘못된 학습 경로입니다.</p>
          <div className="em-home-actions">
            <Link className="btn btn-primary" to="/employee/journey">
              온보딩 여정 지도로 돌아가기
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const currentStep = content.steps[stepIndex];
  const totalSteps = content.steps.length;
  const nextUp = nextRecommendedActivity(activeHire);

  // Match realistic colleague persona for workplace messenger context
  const members = state.preboardingConfig.teamMembers;
  const colleague =
    activity.ojtCode === "OJT-27"
      ? members.find((m) => m.id === "mem-buddy")
      : activity.ojtCode === "OJT-01" || activity.ojtCode === "OJT-16"
        ? members.find((m) => m.id === "mem-mentor")
        : content.kind === "B"
          ? members.find((m) => m.id === "mem-lead")
          : members.find((m) => m.id === "mem-hr");

  const isMessengerMode = content.kind === "C" || content.kind === "B";

  const stepHintText =
    content.kind === "A"
      ? "핵심 가이드를 읽고, 모든 구성원이 같은 맥락을 유지하는 기준을 골라 보세요."
      : content.kind === "B"
        ? "개인 메모나 구두 전달 대신 팀 전체가 확인 가능한 공유 기록 기준을 떠올려 보세요."
        : stepIndex === 0
          ? "추측으로 바로 착수하기 전에 목적·대상·산출물 형식·기한 4가지를 먼저 확인하는 질문이 정답이에요."
          : "요청자가 회신해 준 조건을 그대로 요약해 합의 메시지를 남기면 누락이나 재작업을 막을 수 있어요.";

  async function handleSaveChoice() {
    if (!currentStep || !activity || !content) return;
    const chosen = currentStep.choices.find((c) => c.id === selectedChoiceId);
    if (!chosen) {
      setFeedback({ ok: false, text: "응답 선택지를 먼저 골라 주세요." });
      return;
    }
    const nextAttempts = attempts + 1;

    if (!chosen.correct) {
      setAttempts(nextAttempts);
      setFeedback({ ok: false, text: chosen.feedback });
      return;
    }

    const nextReply = currentStep.requesterReply ?? replyBox;

    if (stepIndex + 1 < totalSteps) {
      const nextStepIdx = stepIndex + 1;
      if (!existingCompletion && activeHire.assignedJourneyVersion !== null) {
        const saved = await saveLearningCheckpoint({
          hireId: activeHire.id,
          activityId: activity.id,
          assignedJourneyVersion: activeHire.assignedJourneyVersion,
          contentId: content.id,
          contentVersion: content.version,
          stepIndex: nextStepIdx,
          attempts: nextAttempts,
          replyBox: nextReply,
        });
        if (!saved.ok) {
          setFeedback({ ok: false, text: saved.message });
          return;
        }
      }
      setAttempts(nextAttempts);
      setReplyBox(nextReply);
      setStepIndex(nextStepIdx);
      setSelectedChoiceId("");
      setResumedNotice(false);
      setShowHint(false);
      setFeedback({ ok: true, text: chosen.feedback });
      return;
    }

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
    setAttempts(nextAttempts);
    setReplyBox(nextReply);
    setResumedNotice(false);
    setJustCompleted(true);
    setFeedback({ ok: true, text: chosen.feedback });
    triggerCelebration();
  }

  return (
    <div className="ojt-page">
      {/* Editorial Top Header */}
      <header className="ojt-header">
        <div>
          <span className="pb-eyebrow">
            {stageLabel(activity.stageId)} ·{" "}
            {activity.ojtCode
              ? `${activity.ojtCode} 실무 미션`
              : `유형 ${content.kind} 교육`}{" "}
            · {channel === "space" ? "2.5D 가상 오피스" : "온보딩 여정"}
          </span>
          <h1>{content.title}</h1>
          <p className="ojt-sub">
            기준 자료: {content.sourceTitle} · 연결 공간:{" "}
            {zoneLabel(activity.zoneId)}
          </p>
        </div>
        <div className="ojt-header-actions">
          <Link
            className="btn btn-secondary btn-sm"
            to={channel === "space" ? "/employee/space" : "/employee/journey"}
          >
            {channel === "space"
              ? "← 가상 오피스로 돌아가기"
              : "← 여정 지도로 돌아가기"}
          </Link>
        </div>
      </header>

      {existingCompletion && (
        <div className="alert-banner alert-success" role="status">
          <strong>
            <IconCheck size={15} /> 이수 완료됨 (
            {existingCompletion.completedAt}):
          </strong>{" "}
          {existingCompletion.channel === "space"
            ? "2.5D 가상 오피스"
            : "온보딩 여정"}{" "}
          경로로 완료했습니다. 아래에서 다시 복습해도 완료 기록은 중복 집계되지
          않습니다.
        </div>
      )}

      {resumedNotice && !existingCompletion && (
        <div className="alert-banner alert-info" role="status">
          저장된 중간 진행 상태({stepIndex + 1}/{totalSteps}단계 · 이전 시도{" "}
          {attempts}회)에서 이어서 진행합니다.
        </div>
      )}

      {/* Two-Column Workplace Desk Layout */}
      <div className="ojt-desk-grid">
        {/* Left Column: Reference Guide & Colleague Context */}
        <aside className="ojt-ref-col">
          {colleague && (
            <div className="ojt-colleague-bar">
              <img
                src={colleague.photo}
                alt={colleague.name}
                className="ojt-colleague-photo"
              />
              <div>
                <div className="pb-doc-title-line">
                  <strong>{colleague.name}</strong>
                  <span className="pill pill-brand">{colleague.relation}</span>
                </div>
                <span>
                  {colleague.department} · {colleague.jobTitle}
                </span>
              </div>
            </div>
          )}

          <div className="ojt-guide-sheet">
            <span className="pb-eyebrow">REFERENCE GUIDE</span>
            <h2>핵심 업무 기준</h2>
            <ul className="ojt-guide-points">
              {content.summaryCards.map((card, i) => (
                <li key={i}>
                  <span className="ojt-point-num">0{i + 1}</span>
                  <span>{card}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="ojt-hint-panel">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowHint((prev) => !prev)}
            >
              {showHint ? "힌트 닫기" : "실무 판단 힌트 보기"}
            </button>
            {showHint && <p className="ojt-hint-text">{stepHintText}</p>}
          </div>
        </aside>

        {/* Right Column: Interactive Workplace Messenger / Scenario */}
        {currentStep && (
          <section className="ojt-chat-col" aria-label="실무 미션 수행 공간">
            <div className="ojt-chat-topbar">
              <div className="ojt-chat-channel">
                <span className="ojt-online-dot" aria-hidden="true" />
                <strong>
                  {isMessengerMode
                    ? `# ${colleague ? `${colleague.name} ${colleague.relation}` : "팀 협업"} 업무 메신저`
                    : "핵심 가이드 확인"}
                </strong>
              </div>
              <span className="pill pill-brand">
                단계 {Math.min(stepIndex + 1, totalSteps)} / {totalSteps}
              </span>
            </div>

            <div className="ojt-chat-feed">
              {/* Incoming Colleague Request Bubble */}
              <div className="ojt-msg-incoming">
                {colleague && (
                  <img
                    src={colleague.photo}
                    alt={colleague.name}
                    className="ojt-msg-avatar"
                  />
                )}
                <div className="ojt-msg-bubble">
                  <div className="ojt-msg-sender">
                    <strong>
                      {colleague
                        ? `${colleague.name} · ${colleague.relation}`
                        : "한빛테크 온보딩"}
                    </strong>
                    <span>방금 전</span>
                  </div>
                  <p>{currentStep.contextCard}</p>
                </div>
              </div>

              {/* Follow-up requester reply after Step 1 passes */}
              {replyBox && (
                <div className="ojt-msg-incoming ojt-msg-followup">
                  {colleague && (
                    <img
                      src={colleague.photo}
                      alt={colleague.name}
                      className="ojt-msg-avatar"
                    />
                  )}
                  <div className="ojt-msg-bubble ojt-msg-bubble-accent">
                    <div className="ojt-msg-sender">
                      <strong>
                        {colleague
                          ? `${colleague.name}의 추가 회신`
                          : "요청자 회신"}
                      </strong>
                      <span>확인됨</span>
                    </div>
                    <p>{replyBox}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Interactive Response Composer */}
            <div className="ojt-composer">
              <p className="ojt-question-prompt">{currentStep.prompt}</p>

              <div
                className="ojt-choices-list"
                role="radiogroup"
                aria-label={currentStep.prompt}
              >
                {currentStep.choices.map((choice, idx) => (
                  <label
                    key={choice.id}
                    className={`ojt-choice-item ${
                      selectedChoiceId === choice.id
                        ? "ojt-choice-item-selected"
                        : ""
                    }`}
                  >
                    <input
                      type="radio"
                      name={`step-${currentStep.id}`}
                      value={choice.id}
                      checked={selectedChoiceId === choice.id}
                      onChange={() => setSelectedChoiceId(choice.id)}
                    />
                    <span className="ojt-choice-badge" aria-hidden="true">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="ojt-choice-text">{choice.label}</span>
                  </label>
                ))}
              </div>

              {feedback && (
                <div
                  className={`ojt-feedback-box ${feedback.ok ? "ojt-feedback-ok" : "ojt-feedback-retry"}`}
                  role="status"
                >
                  <strong>
                    {feedback.ok
                      ? "정확한 실무 판단이에요"
                      : "다시 한번 생각해 볼까요?"}
                  </strong>
                  <p>{feedback.text}</p>
                </div>
              )}

              <div className="ojt-composer-foot">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSaveChoice}
                >
                  {stepIndex + 1 < totalSteps
                    ? "메시지 보내고 다음 단계 →"
                    : "응답 확정하고 미션 완료"}
                </button>

                {(existingCompletion || justCompleted) && nextUp && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      navigate(
                        `/employee/learn/${nextUp.id}?channel=${channel}`,
                      )
                    }
                  >
                    다음 추천 활동: {nextUp.title} <IconArrowRight size={15} />
                  </button>
                )}

                {(existingCompletion || justCompleted) && !nextUp && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() =>
                      navigate(
                        channel === "space"
                          ? "/employee/space"
                          : "/employee/journey",
                      )
                    }
                  >
                    완료 확인 · 돌아가기
                  </button>
                )}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
