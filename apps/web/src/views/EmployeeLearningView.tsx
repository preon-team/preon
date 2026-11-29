import { useEffect, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { checkpointKey, stageLabel, zoneLabel } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function EmployeeLearningView() {
  const { activityId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { state, activeHire, saveLearningCheckpoint, completeActivity } =
    useDemo();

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

  const scopeSignature = `${activeHire.id}|${activity?.id ?? ""}|${activeHire.assignedJourneyVersion ?? "none"}|${content?.id ?? ""}|${content?.version ?? 0}|${state.resetEpoch}`;

  useEffect(() => {
    if (validCheckpoint) {
      setStepIndex(validCheckpoint.stepIndex);
      setReplyBox(validCheckpoint.replyBox);
      setAttempts(validCheckpoint.attempts);
      setSelectedChoiceId("");
      setFeedback(null);
      setResumedNotice(true);
    } else {
      setStepIndex(0);
      setReplyBox(null);
      setAttempts(0);
      setSelectedChoiceId("");
      setFeedback(null);
      setResumedNotice(false);
    }
  }, [scopeSignature]);

  if (!activity || !content) {
    return (
      <section className="card">
        <h1>404 · 배정된 미션을 찾을 수 없습니다</h1>
        <p className="muted">
          현재 배정에 포함되지 않았거나 잘못된 미션 경로입니다.
        </p>
        <Link className="btn btn-primary" to="/employee">
          온보딩 여정으로 돌아가기
        </Link>
      </section>
    );
  }

  const currentStep = content.steps[stepIndex];
  const totalSteps = content.steps.length;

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
    setFeedback({ ok: true, text: chosen.feedback });
  }

  return (
    <div className="view-stack">
      <section className="hero-banner hero-em">
        <div>
          <p className="eyebrow">
            {stageLabel(activity.stageId)} · 유형 {content.kind}
            {activity.ojtCode ? ` · ${activity.ojtCode}` : ""} · 진입 경로:{" "}
            {channel === "space" ? "2.5D 가상 회사" : "일반 여정"}
          </p>
          <h1>{content.title}</h1>
          <p className="muted">
            출처: {content.sourceTitle} · 구역: {zoneLabel(activity.zoneId)}
            {content.generatedByMockAi ? " · 모의 AI 생성 콘텐츠" : ""}
          </p>
        </div>
        <div className="hero-actions">
          <Link
            className="btn btn-secondary"
            to={channel === "space" ? "/employee/space" : "/employee"}
          >
            {channel === "space" ? "가상 회사로 돌아가기" : "여정 목록으로"}
          </Link>
        </div>
      </section>

      {existingCompletion && (
        <div className="alert-banner alert-success" role="status">
          <strong>이수 완료됨 ({existingCompletion.completedAt}):</strong> 진입
          경로{" "}
          {existingCompletion.channel === "space"
            ? "2.5D 가상 회사"
            : "일반 여정"}
          . 아래에서 복습해도 완료 수는 중복 증가하지 않습니다.
        </div>
      )}

      {resumedNotice && !existingCompletion && (
        <div className="alert-banner alert-info" role="status">
          저장된 중간 학습 상태({stepIndex + 1}/{totalSteps} 단계 · 이전 시도{" "}
          {attempts}회)에서 이어서 진행합니다.
        </div>
      )}

      <section className="card">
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
        <section className="card">
          <div className="card-header">
            <div>
              <h2>
                미션 수행 ({Math.min(stepIndex + 1, totalSteps)} / {totalSteps}{" "}
                단계)
              </h2>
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
                : "저장하고 미션 완료"}
            </button>
            {existingCompletion && (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  navigate(
                    channel === "space" ? "/employee/space" : "/employee",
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
