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
    } else {
      setStepIndex(0);
      setReplyBox(null);
      setAttempts(0);
      setSelectedChoiceId("");
      setFeedback(null);
      setResumedNotice(false);
      setJustCompleted(false);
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
      <section className="em-card">
        <h1>배정된 활동을 찾을 수 없습니다</h1>
        <p className="muted">
          현재 배정에 포함되지 않았거나 잘못된 학습 경로입니다.
        </p>
        <div className="hero-actions" style={{ marginTop: 14 }}>
          <Link className="btn btn-primary" to="/employee/journey">
            온보딩 여정으로 돌아가기
          </Link>
        </div>
      </section>
    );
  }

  const currentStep = content.steps[stepIndex];
  const totalSteps = content.steps.length;
  const nextUp = nextRecommendedActivity(activeHire);

  function handleSaveChoice() {
    if (!currentStep || !activity || !content) return;
    const chosen = currentStep.choices.find((c) => c.id === selectedChoiceId);
    if (!chosen) {
      setFeedback({ ok: false, text: "선택지를 먼저 골라 주세요." });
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
        const saved = saveLearningCheckpoint({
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
      setFeedback({ ok: true, text: chosen.feedback });
      return;
    }

    const res = completeActivity(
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
    <div className="em-stack">
      <section className="em-page-hero">
        <div>
          <p className="eyebrow">
            {stageLabel(activity.stageId)} · 유형 {content.kind}
            {activity.ojtCode ? ` · ${activity.ojtCode}` : ""} ·{" "}
            {channel === "space" ? "2.5D 가상 오피스" : "온보딩 여정"}
          </p>
          <h1>{content.title}</h1>
          <p className="muted">
            기준 자료: {content.sourceTitle} · 연결 구역:{" "}
            {zoneLabel(activity.zoneId)}
          </p>
        </div>
        <div className="hero-actions">
          <Link
            className="btn btn-secondary"
            to={channel === "space" ? "/employee/space" : "/employee/journey"}
          >
            {channel === "space" ? "가상 오피스로 돌아가기" : "여정 목록으로"}
          </Link>
        </div>
      </section>

      {existingCompletion && (
        <div className="alert-banner alert-success" role="status">
          <strong>
            <IconCheck size={15} /> 이수 완료됨 (
            {existingCompletion.completedAt}
            ):
          </strong>{" "}
          {existingCompletion.channel === "space"
            ? "2.5D 가상 오피스"
            : "일반 여정"}{" "}
          경로로 완료했습니다. 아래에서 자유롭게 복습해도 완료 횟수는 중복
          집계되지 않습니다.
        </div>
      )}

      {resumedNotice && !existingCompletion && (
        <div className="alert-banner alert-info" role="status">
          저장된 중간 진행 상태({stepIndex + 1}/{totalSteps} 단계 · 이전 시도{" "}
          {attempts}회)에서 이어서 진행합니다.
        </div>
      )}

      <section className="em-card">
        <h2>핵심 가이드 요약</h2>
        <ul className="summary-cards-list">
          {content.summaryCards.map((card, i) => (
            <li key={i} className="sub-panel">
              {card}
            </li>
          ))}
        </ul>
      </section>

      {currentStep && (
        <section className="em-card">
          <div className="card-header">
            <div>
              <span className="pill pill-brand">
                단계 {Math.min(stepIndex + 1, totalSteps)} / {totalSteps}
              </span>
              <h2 style={{ marginTop: 6 }}>실무 활동 수행</h2>
              <p className="muted">{currentStep.contextCard}</p>
            </div>
          </div>

          {replyBox && (
            <div
              className="alert-banner alert-info"
              style={{ marginBottom: 14 }}
            >
              {replyBox}
            </div>
          )}

          <p className="question-prompt">{currentStep.prompt}</p>

          <div
            className="choices-stack"
            role="radiogroup"
            aria-label={currentStep.prompt}
          >
            {currentStep.choices.map((choice) => (
              <label
                key={choice.id}
                className={`choice-card ${
                  selectedChoiceId === choice.id ? "choice-card-selected" : ""
                }`}
              >
                <input
                  type="radio"
                  name={`step-${currentStep.id}`}
                  value={choice.id}
                  checked={selectedChoiceId === choice.id}
                  onChange={() => setSelectedChoiceId(choice.id)}
                />
                <span>{choice.label}</span>
              </label>
            ))}
          </div>

          {feedback && (
            <div
              className={`alert-banner ${feedback.ok ? "alert-success" : "alert-warn"}`}
              role="status"
              style={{ marginTop: 14 }}
            >
              {feedback.text}
            </div>
          )}

          <div className="hero-actions" style={{ marginTop: 16 }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSaveChoice}
            >
              {stepIndex + 1 < totalSteps
                ? "선택 제출 및 다음 단계"
                : "저장하고 활동 완료"}
            </button>

            {existingCompletion && nextUp && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  navigate(`/employee/learn/${nextUp.id}?channel=${channel}`)
                }
              >
                다음 추천 활동: {nextUp.title} <IconArrowRight size={15} />
              </button>
            )}

            {existingCompletion && !nextUp && (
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
        </section>
      )}
    </div>
  );
}
