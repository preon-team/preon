import { useEffect, useRef, useState } from "react";
import { ProgressIndicator } from "../components/ui/progress-indicator";
import { Action, Section, Status } from "../shared";
import type { Answer, Assignment, Attempt, LearningPort } from "./contract";
import { createLearningMock, fixtures } from "./learningMock";
import { Space } from "./Space";
import "./experience.css";

type View = "EM-03" | "EM-05" | "EM-13";
const screens: ReadonlyArray<{ id: View; label: string }> = [
  { id: "EM-03", label: "나의 여정" },
  { id: "EM-05", label: "가상 회사" },
  { id: "EM-13", label: "협업 미션" },
];
function readView(): View {
  return screens.find(({ id }) => location.hash === "#" + id)?.id ?? "EM-03";
}

export function ExperiencePreview() {
  const [view, setView] = useState(readView);
  const [tenantId, setTenantId] = useState(fixtures[0].tenantId);
  const [mock] = useState(createLearningMock);
  const heading = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(view);
  const assignment =
    fixtures.find((fixture) => fixture.tenantId === tenantId) ?? fixtures[0];
  const screen = screens.find(({ id }) => id === view)!;
  const theme = assignment === fixtures[0] ? "blue" : "green";

  useEffect(() => {
    function navigate() {
      setView(readView());
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);

  useEffect(() => {
    document.title = screen.label + " · PreOn Experience";
    if (previousView.current !== view) {
      heading.current?.focus();
      previousView.current = view;
    }
  }, [screen, view]);

  return (
    <div className="app experience" data-role="EM" data-theme={theme}>
      <a
        className="skip"
        href="#experience-heading"
        onClick={(event) => {
          event.preventDefault();
          heading.current?.focus();
        }}
      >
        본문으로 이동
      </a>
      <header className="experience-toolbar">
        <div>
          <a className="experience-wordmark" href="./#EM-03">
            PreOn
          </a>
          <Status>실험 · 계약 Mock · 합성 데이터</Status>
        </div>
        <label>
          미리보기 기업{" "}
          <select
            value={tenantId}
            onChange={(event) => setTenantId(event.target.value)}
          >
            {fixtures.map((fixture) => (
              <option key={fixture.tenantId} value={fixture.tenantId}>
                {fixture.company}
              </option>
            ))}
          </select>
        </label>
      </header>
      <main className="experience-shell">
        <nav aria-label="입사자 여정">
          {screens.map((item) => (
            <a
              key={item.id}
              href={"#" + item.id}
              aria-current={view === item.id ? "page" : undefined}
            >
              {item.label}
            </a>
          ))}
        </nav>
        <div className="experience-heading">
          <small>
            {assignment.company} · {screen.id}
          </small>
          <h1 id="experience-heading" tabIndex={-1} ref={heading}>
            {screen.label}
          </h1>
        </div>
        {view === "EM-03" && (
          <JourneyPreview assignment={assignment} learning={mock.port} />
        )}
        {view === "EM-05" && (
          <Space
            key={assignment.id}
            enabled={assignment.spaceEnabled}
            onOpenActivity={() => {
              location.hash = "EM-13";
            }}
          />
        )}
        {view === "EM-13" && (
          <Lesson
            key={assignment.id}
            assignment={assignment}
            learning={mock.port}
            onSimulateFailure={mock.simulateNextSaveFailure}
            onSimulateConflict={mock.simulateNextConflict}
          />
        )}
      </main>
    </div>
  );
}

function JourneyPreview({
  assignment,
  learning,
}: {
  assignment: Assignment;
  learning: LearningPort;
}) {
  const activity = learning.readActivity(assignment.id, assignment.activityId);
  return (
    <div className="experience-split">
      <Section title="필수 미션 진행률">
        <ProgressIndicator
          progress={activity.completed ? 100 : 0}
          aria-label="필수 미션 진행률"
        />
        <p>필수 미션 {activity.completed ? "1/1 완료" : "0/1 완료"}</p>
        <ul className="experience-missions">
          <li>
            <div>
              <strong>{activity.title}</strong>
              <p>필수 · 팀의 일정 변경을 공유해요.</p>
            </div>
            <a href="#EM-13">
              {activity.completed ? "협업 미션 복습" : "협업 미션 시작"}
            </a>
          </li>
          {assignment.spaceEnabled && (
            <li>
              <div>
                <strong>오피스 탐험</strong>
                <p>선택 · 열린 공간을 둘러봐요.</p>
              </div>
              <a href="#EM-05">가상 회사 열기</a>
            </li>
          )}
        </ul>
      </Section>
      <Section title="Guide 안내">
        <p>
          {activity.completed
            ? "필수 미션을 완료했어요. 복습에서 응답 결과를 다시 확인할 수 있어요."
            : "같은 협업 미션을 여정에서 바로 시작하거나 팀 자료실에서 열 수 있어요."}
        </p>
      </Section>
    </div>
  );
}

function Lesson({
  assignment,
  learning,
  onSimulateFailure,
  onSimulateConflict,
}: {
  assignment: Assignment;
  learning: LearningPort;
  onSimulateFailure: () => void;
  onSimulateConflict: () => void;
}) {
  const { id, activityId, contentVersion } = assignment;
  const [activity, setActivity] = useState(() =>
    learning.readActivity(id, activityId),
  );
  const [answer, setAnswer] = useState<Answer>();
  const [failed, setFailed] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [simulateConflict, setSimulateConflict] = useState(false);
  const request = useRef<{ attempt: Attempt; key: string } | null>(null);

  function submit() {
    if (!answer || activity.completed) return;
    const pending = request.current ?? {
      attempt: {
        contentVersion,
        expectedRevision: activity.checkpointRevision,
        answer,
      },
      key: crypto.randomUUID(),
    };
    request.current = pending;
    if (simulateFailure) {
      onSimulateFailure();
      setSimulateFailure(false);
    }
    if (simulateConflict) {
      onSimulateConflict();
      setSimulateConflict(false);
    }
    try {
      const result = learning.submitAttempt(
        id,
        activityId,
        pending.attempt,
        pending.key,
      );
      request.current = null;
      setActivity({ ...activity, ...result });
      setFailed(false);
      setFeedback(
        result.completed
          ? "팀원 모두가 확인할 수 있는 기록이 남았어요."
          : "개인 메모는 본인만 볼 수 있어요. 관련 팀이 확인할 수 있는 곳을 선택해 보세요.",
      );
    } catch (error) {
      if (
        error instanceof Error &&
        "code" in error &&
        (error.code === "stale_version" ||
          error.code === "idempotency_conflict")
      ) {
        request.current = null;
        setActivity(learning.readActivity(id, activityId));
        setFailed(false);
        setFeedback(
          "최신 진행 상태를 불러왔어요. 내용을 확인한 뒤 다시 저장해 주세요.",
        );
        return;
      }
      setFailed(true);
      setFeedback(
        error instanceof Error ? error.message : "모의 저장에 실패했어요.",
      );
    }
  }

  return (
    <div className="experience-split">
      <Section title={activity.title}>
        <Status good={activity.completed}>
          {activity.completed ? "이수 완료 · 복습" : "필수 미션"}
        </Status>
        <p>{activity.prompt}</p>
        {activity.completed ? (
          <p>
            공유 작업 보드에 변경 사항을 남기면 관련 팀이 같은 기록을 확인할 수
            있어요.
          </p>
        ) : (
          <>
            <fieldset className="experience-choices">
              <legend>답변 선택</legend>
              {activity.choices.map((choice) => (
                <label key={choice.id}>
                  <input
                    type="radio"
                    name="experience-answer"
                    checked={answer === choice.id}
                    onChange={() => {
                      request.current = null;
                      setAnswer(choice.id);
                      setFailed(false);
                      setFeedback("");
                    }}
                  />
                  {choice.label}
                </label>
              ))}
            </fieldset>
            <Action disabled={!answer} onClick={submit}>
              {failed ? "다시 저장" : "답변 저장"}
            </Action>
          </>
        )}
        <p role="status">{feedback}</p>
        <a href="#EM-03">여정에서 진행률 확인</a>
      </Section>
      <Section title="저장 테스트">
        <p>현재 모의 체크포인트 {activity.checkpointRevision}</p>
        <label>
          <input
            type="checkbox"
            checked={simulateFailure}
            disabled={activity.completed}
            onChange={(event) => setSimulateFailure(event.target.checked)}
          />
          다음 저장을 한 번 실패시키기
        </label>
        <label>
          <input
            type="checkbox"
            checked={simulateConflict}
            disabled={activity.completed}
            onChange={(event) => setSimulateConflict(event.target.checked)}
          />
          다른 경로의 저장 충돌 한 번 발생시키기
        </label>
      </Section>
    </div>
  );
}
