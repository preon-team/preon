import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGuide } from "../components/GuideContext";
import { AirCampusGuide } from "../components/AirCampusGuide";
import {
  AirFirstDayBringList,
  AirPreboardingDocuments,
} from "../components/AirPreboardingDocuments";
import {
  AirBoardingPass,
  AirPreboardingShell,
  AirStepNav,
} from "../components/AirPreboardingShell";
import { AirCollegePeople } from "../components/AirCollegePeople";
import { AirOrganizationChart } from "../components/AirUniversityOverview";
import "../styles-air-template-base.css";
import "../styles-air-template.css";
import "../air-preboarding-v2.css";
import { AirOfferLetter } from "../components/AirOfferLetter";
import { AirOnboardingSchedule } from "../components/AirOnboardingSchedule";
import { AirWelcomeConfetti } from "../components/AirWelcomeConfetti";
import { AirWelcomeGift } from "../components/AirWelcomeGift";
import { AirBrand } from "../components/AirBrand";
import {
  derivePreboardingStatus,
  PREBOARDING_STEP_LABELS,
} from "../demo/preboarding-status";
import { useDemo } from "../demo/store";

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    setPreboardingStep,
    completePreboardingStep,
    acceptOffer,
    startOnboardingPhase,
    clearNotice,
  } = useDemo();
  const navigate = useNavigate();
  const { setMinimized, setExpanded } = useGuide();

  const config = state.preboardingConfig;
  // Reading steps are free to revisit once the offer is signed; before that,
  // only the welcome and the offer itself are open.
  const availableStep =
    activeHire.offerAccepted || activeHire.onboardingPhase === "onboarding" ? 5 : 1;
  const currentStep = Math.min(availableStep, activeHire.preboardingStep);
  const status = useMemo(
    () => derivePreboardingStatus(state, activeHire),
    [state, activeHire],
  );

  const [videoPlaying, setVideoPlaying] = useState(false);
  const [acceptingOffer, setAcceptingOffer] = useState(false);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  const [entering, setEntering] = useState(false);
  const [enterError, setEnterError] = useState<string | null>(null);
  const firstRender = useRef(true);

  useEffect(() => setSignatureError(null), [activeHire.id, currentStep]);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [currentStep]);
  // Success/notice toasts belong to the action that produced them; drop them
  // when the employee moves to another step (keeps the first render intact).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => clearNotice(), 2600);
    return () => window.clearTimeout(timer);
  }, [currentStep, clearNotice]);
  // Information steps count as "확인함" once opened.
  useEffect(() => {
    if (
      (currentStep === 2 || currentStep === 4) &&
      activeHire.offerAccepted &&
      !activeHire.preboardingCompletedSteps.includes(currentStep)
    ) {
      void completePreboardingStep(activeHire.id, currentStep, false);
    }
    // completePreboardingStep is recreated each render; the includes() guard keeps this idempotent.
  }, [currentStep, activeHire.id, activeHire.offerAccepted, activeHire.preboardingCompletedSteps]);

  const hireDocs = useMemo(
    () => state.documents.filter((doc) => doc.hireId === activeHire.id),
    [state.documents, activeHire.id],
  );

  const firstName =
    activeHire.name.length >= 3 ? activeHire.name.slice(1) : activeHire.name;

  function goToStep(step: number) {
    if (step !== 0) setVideoPlaying(false);
    if (step === currentStep) window.scrollTo({ top: 0, behavior: "instant" });
    void setPreboardingStep(activeHire.id, step);
  }

  function advanceFromStep(step: number) {
    if (step === 0) setVideoPlaying(false);
    void completePreboardingStep(activeHire.id, step, true);
  }

  async function handleConfirmOffer() {
    if (acceptingOffer) return;
    setSignatureError(null);
    setAcceptingOffer(true);
    try {
      const result = await acceptOffer(activeHire.id, activeHire.name);
      if (!result.ok) setSignatureError(result.message);
    } finally {
      setAcceptingOffer(false);
    }
  }

  async function handleEnterOnboarding() {
    if (entering) return;
    setEntering(true);
    setEnterError(null);
    try {
      const res = await startOnboardingPhase(activeHire.id);
      if (res.ok) {
        setMinimized(false);
        setExpanded(false);
        navigate("/employee/journey", { state: { fromMoohan: true } });
      } else {
        setEnterError(res.message);
      }
    } finally {
      setEntering(false);
    }
  }

  const giftLabel = config.welcomeKitEnabled ? PREBOARDING_STEP_LABELS[5] : "준비 완료";
  const stepLabel = (i: number) => (i === 5 ? giftLabel : PREBOARDING_STEP_LABELS[i]);
  const returning = activeHire.offerAccepted || activeHire.preboardingCompletedSteps.length > 0;

  /* ───────────── STEP 0 · Welcome (immersive, no shell) ───────────── */
  if (currentStep === 0) {
    return (
      <div className="apb-welcome" data-step={0}>
        <AirWelcomeConfetti key={`${activeHire.id}:${state.resetEpoch}`} />
        <img
          className="apb-welcome-bg"
          src="/ojt-brand/wing-at-sunrise.webp"
          alt=""
          fetchPriority="high"
        />
        <header className="apb-welcome-top">
          <AirBrand />
          <span>입사 준비</span>
        </header>
        <div className="apb-welcome-grid">
          <section className="apb-welcome-copy" aria-labelledby="apb-welcome-title">
            <span className="apb-eyebrow apb-eyebrow-light">최종 합격을 축하합니다</span>
            <h1 id="apb-welcome-title">
              <span>{firstName}님,</span> {config.welcomeHeadline || "에어프레미아에 오신 것을 환영해요."}
            </h1>
            <p>{config.welcomeSubcopy}</p>
            <AirBoardingPass hire={activeHire} config={config} status={status} variant="hero" />
            <div className="apb-welcome-cta">
              <button
                type="button"
                className="apb-btn apb-btn-primary apb-btn-lg"
                onClick={() =>
                  returning ? goToStep(status.next.step) : advanceFromStep(0)
                }
              >
                {returning ? "이어서 준비하기" : "입사 준비 시작하기"}{" "}
                <span aria-hidden="true">→</span>
              </button>
              <small>
                {returning
                  ? `다음 할 일 · ${status.next.title}`
                  : `입사 제안 서명부터 첫 출근 안내까지, 내 할 일 ${status.tasksTotal}가지를 함께 준비해요.`}
              </small>
            </div>
          </section>
          <section className="apb-welcome-video" aria-label="신규 입사자 환영 영상">
            <div className="apb-video-frame">
              {videoPlaying ? (
                <video
                  title="에어프레미아 환영 인사"
                  src="/media/welcome-air-premia.webm"
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                <button
                  type="button"
                  aria-label={`${firstName}님을 위한 환영 영상 재생`}
                  onClick={() => setVideoPlaying(true)}
                >
                  <img src="/ojt-brand/wing-at-sunrise.webp" alt="" />
                  <span aria-hidden="true" className="apb-video-play">▶</span>
                </button>
              )}
            </div>
            <div className="apb-video-caption">
              <strong>에어프레미아 환영 메시지</strong>
              <small>새로 합류하는 동료에게 전하는 인사</small>
            </div>
          </section>
        </div>
      </div>
    );
  }

  /* ───────────── STEPS 1–5 · Shell ───────────── */
  return (
    <AirPreboardingShell
      hire={activeHire}
      config={config}
      status={status}
      current={currentStep}
      available={availableStep}
      onSelect={goToStep}
      embedded={activeHire.onboardingPhase === "onboarding"}
    >
      <div className="apb-stage" key={currentStep} data-step={currentStep}>
        {currentStep === 1 && (
          <>
            <AirOfferLetter
              hire={activeHire}
              config={config}
              pending={acceptingOffer}
              error={signatureError}
              onSave={handleConfirmOffer}
            />
            <AirStepNav
              prevLabel={stepLabel(0)}
              onPrev={() => goToStep(0)}
              nextLabel={stepLabel(2)}
              onNext={() => advanceFromStep(1)}
              nextDisabledReason={
                activeHire.offerAccepted ? undefined : "서명하면 다음 단계가 열려요"
              }
            />
          </>
        )}

        {currentStep === 2 && (
          <>
            <section className="apb-company" aria-labelledby="apb-company-title">
              <div className="apb-company-hero">
                <img src="/ojt-brand/wing-at-sunrise.webp" alt="" loading="lazy" />
                <div>
                  <span className="apb-eyebrow apb-eyebrow-light">STEP 03 · 회사 이해</span>
                  <h1 id="apb-company-title">{state.companyName}를 소개해요</h1>
                  <p>{config.companyIntro}</p>
                </div>
              </div>
              <div className="apb-company-mv">
                <article>
                  <span>미션</span>
                  <p>{config.mission}</p>
                </article>
                <article>
                  <span>비전 · 지향점</span>
                  <p>{config.vision}</p>
                </article>
                <article className="apb-company-me">
                  <span>{firstName}님의 자리</span>
                  <p>
                    <strong>{activeHire.department}</strong> · {activeHire.roleTitle}
                  </p>
                  {config.teamIntroSummary && <small>{config.teamIntroSummary}</small>}
                </article>
              </div>
            </section>
            <div className="apb-org-wrap">
              <AirOrganizationChart department={activeHire.department} config={config} />
            </div>
            <AirCollegePeople config={config} department={activeHire.department} />
            <AirStepNav
              prevLabel={stepLabel(1)}
              onPrev={() => goToStep(1)}
              nextLabel={stepLabel(3)}
              onNext={() => advanceFromStep(2)}
            />
          </>
        )}

        {currentStep === 3 && (
          <>
            <AirPreboardingDocuments documents={hireDocs} />
            <AirStepNav
              prevLabel={stepLabel(2)}
              onPrev={() => goToStep(2)}
              nextLabel={stepLabel(4)}
              onNext={() => advanceFromStep(3)}
            />
          </>
        )}

        {currentStep === 4 && (
          <>
            <AirCampusGuide startDate={activeHire.startDate} config={config} />
            <AirFirstDayBringList prepItems={config.firstDayPrepItems} />
            <AirOnboardingSchedule
              startDate={activeHire.startDate}
              firstDaySchedule={config.firstDaySchedule}
              firstDayLocation={config.firstDayLocation}
            />
            <AirStepNav
              prevLabel={stepLabel(3)}
              onPrev={() => goToStep(3)}
              nextLabel={stepLabel(5)}
              onNext={() => advanceFromStep(4)}
            />
          </>
        )}

        {currentStep === 5 && (
          <>
            {config.welcomeKitEnabled && (
              <section className="apb-section" aria-labelledby="apb-gift-heading">
                <header className="apb-section-head">
                  <span className="apb-eyebrow">STEP 06 · 환영 선물</span>
                  <h1 id="apb-gift-heading">{firstName}님을 위한 웰컴 키트</h1>
                </header>
                <AirWelcomeGift key={`${state.resetEpoch}:${activeHire.id}`} />
              </section>
            )}

            <section className="apb-section apb-ready" aria-labelledby="apb-ready-title">
              <header className="apb-section-head">
                {!config.welcomeKitEnabled && <span className="apb-eyebrow">STEP 06 · 준비 현황</span>}
                <h2 id="apb-ready-title">입사 준비 현황</h2>
                <p>
                  내 할 일 {status.tasksTotal}건 중 {status.tasksDone}건을 마쳤어요.
                  {status.docs.pendingReviewCount > 0 &&
                    " 서류 검수는 피플팀이 진행하며, 결과는 ‘입사 전 안내’에서 계속 확인할 수 있어요."}
                </p>
              </header>
              <ul className="apb-ready-list">
                {status.steps
                  .filter((s) => s.index > 0)
                  .map((s) => (
                    <li key={s.key} className={`apb-tone-${s.tone}`}>
                      <span className="apb-ready-icon" aria-hidden="true">
                        {s.tone === "done" ? "✓" : s.tone === "action" ? "!" : s.tone === "waiting" ? "…" : "·"}
                      </span>
                      <div>
                        <strong>{s.label}</strong>
                        <small>{s.state}</small>
                      </div>
                      {s.index !== 5 && (
                        <button type="button" className="apb-link" onClick={() => goToStep(s.index)}>
                          {s.tone === "action" || s.tone === "todo" ? "처리하기" : "다시 보기"}
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </section>

            <section className="apb-handoff" aria-labelledby="apb-handoff-title">
              <div>
                <span className="apb-eyebrow apb-eyebrow-light">NEXT · 온보딩</span>
                <h2 id="apb-handoff-title">첫 출근부터 함께할 온보딩 여정</h2>
                <p>
                  {activeHire.assignedActivities[0]
                    ? `첫 활동은 ‘${activeHire.assignedActivities[0].title}’이에요. 공통교육에서 ${activeHire.department} 실무까지 항로를 따라 진행해요.`
                    : `피플팀이 여정을 배정하면 첫 활동이 표시돼요. 공통교육부터 ${activeHire.department} 실무까지 이어져요.`}
                </p>
              </div>
              <div className="apb-handoff-action">
                <button
                  type="button"
                  className="apb-btn apb-btn-accent apb-btn-lg"
                  onClick={() => void handleEnterOnboarding()}
                  disabled={!activeHire.offerAccepted || entering}
                >
                  {activeHire.onboardingPhase === "onboarding" ? "온보딩 여정으로 돌아가기" : "온보딩 여정 시작"}{" "}
                  <span aria-hidden="true">→</span>
                </button>
                {enterError && <p role="alert">{enterError}</p>}
              </div>
            </section>
            <AirStepNav prevLabel={stepLabel(4)} onPrev={() => goToStep(4)} />
          </>
        )}
      </div>
    </AirPreboardingShell>
  );
}
