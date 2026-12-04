/// <reference types="vite/client" />
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { LearningContent, SyntheticHire } from "../demo/contracts";
import { useDemo } from "../demo/store";
import { earliestOjtStart, opensOjtPractice } from "./integration";
import { AirOjtHero } from "./AirOjtBrand";

const enabled = import.meta.env.VITE_PREON_EMBEDDED_OJT === "true";
const moduleUrl = "/ojt-runtime/assets/preon-embed.js";

interface OjtModule {
  mountPreonOjt(
    host: HTMLElement,
    options: {
      variant: "admin" | "learner";
      ojtCode?: string | undefined;
      preview: boolean;
      practiceOnly?: boolean;
      signal: AbortSignal;
    },
  ): Promise<() => void>;
}
const descriptions = {
  "OJT-01":
    "업무 요청을 읽고 목적, 결과물 형식과 기한을 확인해요. 필요한 내용을 질문한 뒤 합의한 조건을 교육 스레드에 정리해요.",
  "OJT-16":
    "공항 여객서비스 선임의 요청을 받고 수하물·체크인·일정 변경 문의를 분석해요. 검토 의견을 반영한 최신 개선안을 교육 담당자에게 넘겨요.",
  "OJT-27":
    "최종본과 남은 일을 정리해 다음 담당자에게 인계하고, 전달받은 내용을 확인해요.",
};

function useOjtTime(startsAt: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (startsAt === null || startsAt <= now) return;
    const delay = Math.max(0, Math.min(2_147_483_647, startsAt - Date.now()));
    const timer = window.setTimeout(() => setNow(Date.now()), delay);
    return () => window.clearTimeout(timer);
  }, [startsAt, now]);
  return now;
}

export function OjtRuntimePane({
  variant,
  ojtCode,
  practiceOnly = false,
}: {
  variant: "admin" | "learner";
  ojtCode?: string | undefined;
  practiceOnly?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const host = ref.current;
    if (!enabled || !host) return;
    const lifetime = new AbortController();
    let dispose: (() => void) | undefined;
    void import(/* @vite-ignore */ moduleUrl)
      .then(({ mountPreonOjt }: OjtModule) =>
        mountPreonOjt(host, {
          variant,
          ojtCode,
          practiceOnly,
          signal: lifetime.signal,
          preview: import.meta.env.VITE_PREON_OJT_SIMULATED === "true",
        }),
      )
      .then((unmount) => {
        if (lifetime.signal.aborted) unmount();
        else dispose = unmount;
      })
      .catch(() => {
        if (!lifetime.signal.aborted) setError(true);
      });
    return () => {
      lifetime.abort();
      if (dispose) queueMicrotask(dispose);
    };
  }, [attempt, ojtCode, practiceOnly, variant]);

  if (!enabled)
    return <p className="muted">OJT 실행 서비스가 아직 설정되지 않았어요.</p>;
  return (
    <>
      {error && (
        <p role="alert">
          OJT 화면을 불러오지 못했어요.{" "}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setError(false);
              setAttempt((value) => value + 1);
            }}
          >
            다시 불러오기
          </button>
        </p>
      )}
      <div ref={ref} />
    </>
  );
}

export function EmployeeOjtInbox() {
  const { activeHire } = useDemo();
  if (
    activeHire.onboardingPhase !== "onboarding" ||
    !activeHire.offerAccepted
  ) {
    return (
      <section className="air-ojt-page">
        <AirOjtHero
          title="내 OJT"
          description="입사 전 안내를 마치고 온보딩을 시작하면 업무 실습을 열 수 있어요."
        />
        <Link className="btn btn-primary" to="/employee/preboarding">
          입사 전 안내 이어가기
        </Link>
      </section>
    );
  }
  return (
    <section className="air-ojt-page">
      <AirOjtHero
        title="내 OJT"
        description="배정된 교육을 확인하고, 지금 할 실습을 시작하세요."
      />
      <OjtRuntimePane variant="learner" />
    </section>
  );
}


export function EmployeeOjtEntry({
  hire,
  contents,
  toInbox = false,
}: {
  hire: SyntheticHire;
  contents: readonly LearningContent[];
  toInbox?: boolean;
}) {
  const startsAt = enabled ? earliestOjtStart(hire, contents) : null;
  const now = useOjtTime(startsAt);
  const next = hire.assignedActivities.find((activity) => {
    const time = earliestOjtStart(hire, contents, activity.id);
    return time !== null && time <= now;
  });
  if (startsAt === null || startsAt > now || !next) return null;
  return (
    <Link
      className="btn btn-secondary"
      to={
        toInbox ? "/employee/ojt" : `/employee/learn/${next.id}?channel=journey`
      }
    >
      내 OJT 실습 보기
    </Link>
  );
}

export function OjtActivity({
  activityId,
  onClose,
  returnUrl,
  returnLabel,
}: {
  activityId: string;
  onClose?: (() => void) | undefined;
  returnUrl?: string;
  returnLabel?: string;
}) {
  const { activeHire, state } = useDemo();
  const activity = activeHire.assignedActivities.find(
    (item) => item.id === activityId,
  );
  const content = state.contents.find(
    (item) => item.id === activity?.contentId,
  );
  const canPractice =
    activeHire.onboardingPhase === "onboarding" && activeHire.offerAccepted;
  if (!activity || !opensOjtPractice(activity, content))
    return <p className="muted">배정된 OJT 과제를 찾을 수 없어요.</p>;
  const code = activity.ojtCode ?? content?.ojtCode;
  return (
    <section className="biz-card air-ojt-activity" aria-label="OJT 과제 안내">
      <div className="card-header">
        <div>
          <h2 id={onClose ? "mission-modal-title" : undefined}>
            {activity.title}
          </h2>
          <p className="muted">
            {code
              ? descriptions[code]
              : "배정된 업무 실습을 열어 다음 할 일을 확인하세요."}
          </p>
        </div>
      </div>
      {(returnUrl || onClose) && (
        <div className="v4-actions-bar">
          {returnUrl ? (
            <Link className="btn btn-secondary" to={returnUrl}>
              {returnLabel}
            </Link>
          ) : (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
            >
              돌아가기
            </button>
          )}
        </div>
      )}
      {canPractice ? (
        <OjtRuntimePane variant="learner" ojtCode={code} practiceOnly />
      ) : (
        <p className="muted">
          입사 전 안내를 마치면 배정된 업무 실습을 열 수 있어요.{" "}
          <Link to="/employee/preboarding">입사 전 안내 이어가기</Link>
        </p>
      )}
    </section>
  );
}
