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
  AIR_PREMIA_BRAND,
  AIR_PREMIA_COMPANY_FACTS,
  AIR_PREMIA_CORE_VALUES_AND_WORK_CODE,
  AIR_PREMIA_CULTURE_VIDEO,
  AIR_PREMIA_GUIDE_COPY,
  AIR_PREMIA_HSC_MODEL,
  AIR_PREMIA_PERFORMANCE_2025,
  type CoreValueGroup,
} from "../demo/air-premia-content";
import {
  derivePreboardingStatus,
  PREBOARDING_STEP_LABELS,
} from "../demo/preboarding-status";
import { adminSite, hireArrival } from "../demo/adminOperations";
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
    commitAdminOperations,
  } = useDemo();
  const navigate = useNavigate();
  const { setMinimized, setExpanded } = useGuide();

  const arrival = hireArrival(state, activeHire);
  const config = {
    ...state.preboardingConfig,
    firstDayLocation: arrival.location,
    firstDayTime: arrival.time,
  };
  const branding = adminSite(state);
  const notice = state.adminOperations?.hires?.[activeHire.id]?.notice;
  const availableStep =
    activeHire.offerAccepted || activeHire.onboardingPhase === "onboarding"
      ? 5
      : 1;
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
  const [activeValueId, setActiveValueId] =
    useState<CoreValueGroup["id"] | "all">("authenticity");
  const firstRender = useRef(true);

  useEffect(() => setSignatureError(null), [activeHire.id, currentStep]);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [currentStep]);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const timer = window.setTimeout(() => clearNotice(), 2600);
    return () => window.clearTimeout(timer);
  }, [currentStep, clearNotice]);
  useEffect(() => {
    if (
      (currentStep === 2 || currentStep === 4) &&
      activeHire.offerAccepted &&
      !activeHire.preboardingCompletedSteps.includes(currentStep)
    ) {
      void completePreboardingStep(activeHire.id, currentStep, false);
    }
  }, [
    currentStep,
    activeHire.id,
    activeHire.offerAccepted,
    activeHire.preboardingCompletedSteps,
  ]);

  const hireDocs = useMemo(
    () => state.documents.filter((doc) => doc.hireId === activeHire.id),
    [state.documents, activeHire.id],
  );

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

  const giftLabel = config.welcomeKitEnabled
    ? PREBOARDING_STEP_LABELS[5]
    : "준비 완료";
  const stepLabel = (i: number) =>
    i === 5 ? giftLabel : PREBOARDING_STEP_LABELS[i];
  const returning =
    activeHire.offerAccepted || activeHire.preboardingCompletedSteps.length > 0;
  const allEmployeeTasksDone = status.tasksDone === status.tasksTotal;
  const visibleValueGroups =
    activeValueId === "all"
      ? AIR_PREMIA_CORE_VALUES_AND_WORK_CODE.groups
      : AIR_PREMIA_CORE_VALUES_AND_WORK_CODE.groups.filter(
          (g) => g.id === activeValueId,
        );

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
          <span>{AIR_PREMIA_BRAND.sloganEn}</span>
        </header>
        <div className="apb-welcome-grid">
          <section
            className="apb-welcome-copy"
            aria-labelledby="apb-welcome-title"
          >
            <span className="apb-eyebrow apb-eyebrow-light">
              {AIR_PREMIA_BRAND.sloganKo}
            </span>
            <h1 id="apb-welcome-title">
              <span>{activeHire.name}님,</span>{" "}
              {config.welcomeHeadline ||
                "새로운 프레미안이 되신 것을 축하합니다."}
            </h1>
            <p>{config.welcomeSubcopy}</p>
            <AirBoardingPass
              hire={activeHire}
              config={config}
              status={status}
              variant="hero"
            />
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
                  : AIR_PREMIA_GUIDE_COPY.welcome(activeHire.name)}
              </small>
            </div>
          </section>
          <section
            className="apb-welcome-video"
            aria-label="공식 기업문화 영상"
          >
            <div className="apb-video-frame">
              {videoPlaying ? (
                <iframe
                  title={AIR_PREMIA_CULTURE_VIDEO.title}
                  src={AIR_PREMIA_CULTURE_VIDEO.embedUrl}
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : (
                <button
                  type="button"
                  aria-label={`${AIR_PREMIA_CULTURE_VIDEO.title} 재생`}
                  onClick={() => setVideoPlaying(true)}
                >
                  <img src="/ojt-brand/wing-at-sunrise.webp" alt="" />
                  <span aria-hidden="true" className="apb-video-play">
                    ▶
                  </span>
                </button>
              )}
            </div>
            <div className="apb-video-caption">
              <div className="apb-video-caption-head">
                <div>
                  <strong>{AIR_PREMIA_CULTURE_VIDEO.title}</strong>
                  <small>
                    {AIR_PREMIA_CULTURE_VIDEO.channel} ·{" "}
                    {AIR_PREMIA_CULTURE_VIDEO.publishedAt}
                  </small>
                </div>
                <a
                  className="apb-video-ext-link"
                  href={AIR_PREMIA_CULTURE_VIDEO.watchUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  YouTube에서 보기 ↗
                </a>
              </div>
              <small>{AIR_PREMIA_CULTURE_VIDEO.description}</small>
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
        {(branding.logoPath || branding.displayName !== state.companyName) && (
          <div className="apb-card gc-admin-brand">
            {branding.logoPath && (
              <img src={branding.logoPath} alt="" width={100} />
            )}
            <strong>{branding.displayName}</strong>
          </div>
        )}
        {notice?.status === "delivered" && (
          <section
            className="apb-card gc-admin-notice"
            aria-label="입사 변경 안내"
          >
            <strong>입사 변경 안내</strong>
            <p>{notice.text}</p>
            {notice.acknowledgedAt ? (
              <span role="status">변경 안내 확인 완료</span>
            ) : (
              <button
                type="button"
                className="apb-btn apb-btn-secondary apb-btn-sm"
                onClick={() =>
                  void commitAdminOperations((current) => {
                    const operation =
                      current.adminOperations?.hires?.[activeHire.id];
                    if (
                      current.activeHireId !== activeHire.id ||
                      operation?.notice?.status !== "delivered" ||
                      operation.notice.recordedAt !== notice.recordedAt
                    ) {
                      return { ok: false, message: "최신 안내를 확인해 주세요." };
                    }
                    return {
                      ok: true,
                      message: "변경 안내를 확인했어요.",
                      next: {
                        ...current,
                        adminOperations: {
                          ...current.adminOperations,
                          hires: {
                            ...current.adminOperations?.hires,
                            [activeHire.id]: {
                              ...operation,
                              notice: {
                                ...operation.notice,
                                acknowledgedAt: new Date().toISOString(),
                              },
                            },
                          },
                        },
                      },
                    };
                  })
                }
              >
                변경 안내 확인
              </button>
            )}
          </section>
        )}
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
                activeHire.offerAccepted
                  ? undefined
                  : "입사 제안 확인을 완료하면 다음 단계가 열립니다"
              }
            />
          </>
        )}

        {currentStep === 2 && (
          <>
            {/* 5.1 & 5.2 & 5.4 Company Intro, Mission, Vision */}
            <section className="apb-company" aria-labelledby="apb-company-title">
              <div className="apb-company-hero">
                <img
                  src="/ojt-brand/wing-at-sunrise.webp"
                  alt=""
                  loading="lazy"
                />
                <div>
                  <span className="apb-eyebrow apb-eyebrow-light">
                    STEP 03 · {AIR_PREMIA_BRAND.sloganEn}
                  </span>
                  <h1 id="apb-company-title">
                    {AIR_PREMIA_COMPANY_FACTS.headingTitle}
                  </h1>
                  <p>{config.companyIntro}</p>
                </div>
              </div>

              <div className="apb-company-mv">
                <article>
                  <span>MISSION</span>
                  <p>{config.mission}</p>
                </article>
                <article>
                  <span>VISION</span>
                  <p>{config.vision}</p>
                </article>
                <article className="apb-company-me">
                  <span>{activeHire.name}님의 역할</span>
                  <p>
                    <strong>{activeHire.department}</strong> ·{" "}
                    {activeHire.roleTitle}
                  </p>
                  {config.teamIntroSummary && (
                    <small>{config.teamIntroSummary}</small>
                  )}
                </article>
              </div>
            </section>

            {/* 5.1 Company Basic Info + 5.3 HSC + 5.7 2025 Performance (Unified Card) */}
            <section
              className="apb-card apb-facts-section"
              aria-labelledby="apb-facts-title"
            >
              <header className="apb-card-head">
                <div>
                  <span className="apb-eyebrow">COMPANY AT A GLANCE</span>
                  <h2 id="apb-facts-title">한눈에 보는 에어프레미아</h2>
                </div>
                <a
                  className="apb-link"
                  href={AIR_PREMIA_BRAND.companyHomeUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  공식 홈페이지 ↗
                </a>
              </header>
              <dl className="apb-facts-grid">
                {AIR_PREMIA_COMPANY_FACTS.facts.map((fact) => (
                  <div key={fact.label}>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                ))}
              </dl>

              <div className="apb-perf-block">
                <div className="apb-perf-head">
                  <div>
                    <h3>2025년 주요 성과</h3>
                    <p>{AIR_PREMIA_PERFORMANCE_2025.summary}</p>
                  </div>
                  <span className="apb-pill apb-tone-waiting">
                    {AIR_PREMIA_PERFORMANCE_2025.basisLabel}
                  </span>
                </div>
                <dl className="apb-kpi-strip" aria-label="2025년 기준 항공운송 실적">
                  {AIR_PREMIA_PERFORMANCE_2025.metrics.map((metric) => (
                    <div key={metric.label}>
                      <dt>{metric.label}</dt>
                      <dd>{metric.value}</dd>
                      <small>{metric.detail}</small>
                    </div>
                  ))}
                </dl>
                <p className="apb-meta-caption">
                  {AIR_PREMIA_PERFORMANCE_2025.basisLabel} ·{" "}
                  {AIR_PREMIA_PERFORMANCE_2025.announcedAt}
                </p>
              </div>

              <div className="apb-hsc-inline" aria-label={AIR_PREMIA_HSC_MODEL.title}>
                <div className="apb-hsc-inline-head">
                  <strong>{AIR_PREMIA_HSC_MODEL.title}</strong>
                  <span>{AIR_PREMIA_HSC_MODEL.summary}</span>
                </div>
                <div className="apb-hsc-grid">
                  {AIR_PREMIA_HSC_MODEL.pillars.map((pillar, idx) => (
                    <article key={pillar.title} className="apb-hsc-pillar">
                      <span>{String(idx + 1).padStart(2, "0")}</span>
                      <h3>{pillar.title}</h3>
                      <p>{pillar.description}</p>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            {/* 5.5 Core Values & 5.6 Work Code 15 */}
            <section
              className="apb-card apb-workcode-section"
              aria-labelledby="apb-workcode-title"
            >
              <header className="apb-card-head">
                <div>
                  <span className="apb-eyebrow">CORE VALUES &amp; WORK CODE</span>
                  <h2 id="apb-workcode-title">핵심가치와 일하는 방식 (Work Code 15)</h2>
                </div>
                <a
                  className="apb-link"
                  href={AIR_PREMIA_BRAND.careerHomeUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  공식 채용 페이지 ↗
                </a>
              </header>

              <div className="apb-values-overview">
                {AIR_PREMIA_CORE_VALUES_AND_WORK_CODE.groups.map((group) => (
                  <button
                    key={group.id}
                    type="button"
                    className={`apb-value-tab${activeValueId === group.id ? " is-active" : ""}`}
                    aria-pressed={activeValueId === group.id}
                    onClick={() => setActiveValueId(group.id)}
                  >
                    <div className="apb-value-tab-top">
                      <span>{group.order}</span>
                      <small>{group.workCodes.length}가지</small>
                    </div>
                    <strong>{group.title}</strong>
                    <p>{group.description}</p>
                  </button>
                ))}
              </div>

              <div className="apb-workcode-toolbar">
                <strong>
                  {activeValueId === "all"
                    ? "Work Code 전체 15가지 (4 · 5 · 6 체계)"
                    : `${visibleValueGroups[0]?.order}. ${visibleValueGroups[0]?.title} (${visibleValueGroups[0]?.workCodes.length}가지)`}
                </strong>
                <button
                  type="button"
                  className="apb-btn apb-btn-ghost apb-btn-sm"
                  onClick={() =>
                    setActiveValueId((prev) =>
                      prev === "all" ? "authenticity" : "all",
                    )
                  }
                >
                  {activeValueId === "all" ? "그룹별로 보기" : "전체 15가지 펼치기"}
                </button>
              </div>

              <div className="apb-workcode-groups">
                {visibleValueGroups.map((group) => (
                  <div key={group.id} className="apb-workcode-group">
                    {activeValueId === "all" && (
                      <h3>
                        {group.order}. {group.title}{" "}
                        <span>{group.workCodes.length}가지</span>
                      </h3>
                    )}
                    <ol className="apb-workcode-grid">
                      {group.workCodes.map((code) => (
                        <li key={code.number}>
                          <span>{code.number}</span>
                          <div>
                            <strong>{code.title}</strong>
                            <p>{code.description}</p>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>
                ))}
              </div>
              <p className="apb-meta-caption">
                {AIR_PREMIA_CORE_VALUES_AND_WORK_CODE.note}
              </p>
            </section>

            {/* 5.8 Organization & Key Functions */}
            <div className="apb-org-wrap">
              <AirOrganizationChart
                department={activeHire.department}
                config={config}
              />
            </div>

            {/* 5.9 HR Team & Colleagues */}
            <AirCollegePeople
              config={config}
              department={activeHire.department}
            />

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
            <AirCampusGuide
              startDate={activeHire.startDate}
              config={config}
              contact={arrival.contact}
            />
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
              <section
                className="apb-section"
                aria-labelledby="apb-gift-heading"
              >
                <header className="apb-section-head">
                  <span className="apb-eyebrow">STEP 06 · 환영 선물</span>
                  <h1 id="apb-gift-heading">
                    {config.welcomeKitTitle || "새로운 여정을 위한 웰컴 키트"}
                  </h1>
                </header>
                <AirWelcomeGift key={`${state.resetEpoch}:${activeHire.id}`} />
              </section>
            )}

            <section
              className="apb-section apb-ready"
              aria-labelledby="apb-ready-title"
            >
              <header className="apb-section-head">
                {!config.welcomeKitEnabled && (
                  <span className="apb-eyebrow">STEP 06 · 준비 현황</span>
                )}
                <h2 id="apb-ready-title">입사 준비 현황</h2>
                <p>
                  내 할 일 {status.tasksTotal}건 중 {status.tasksDone}건을
                  완료했습니다.
                  {status.docs.pendingReviewCount > 0 &&
                    " 제출 서류는 인사팀이 확인하며, 진행 상태는 이 화면에서 계속 확인할 수 있습니다."}
                </p>
              </header>
              <ul className="apb-ready-list">
                {status.steps
                  .filter((s) => s.index > 0)
                  .map((s) => (
                    <li key={s.key} className={`apb-tone-${s.tone}`}>
                      <span className="apb-ready-icon" aria-hidden="true">
                        {s.tone === "done"
                          ? "✓"
                          : s.tone === "action"
                            ? "!"
                            : s.tone === "waiting"
                              ? "…"
                              : "·"}
                      </span>
                      <div>
                        <strong>{s.label}</strong>
                        <small>{s.state}</small>
                      </div>
                      {s.index !== 5 && (
                        <button
                          type="button"
                          className="apb-link"
                          onClick={() => goToStep(s.index)}
                        >
                          {s.tone === "action" || s.tone === "todo"
                            ? "처리하기"
                            : "다시 보기"}
                        </button>
                      )}
                    </li>
                  ))}
              </ul>
            </section>

            <section
              className="apb-handoff"
              aria-labelledby="apb-handoff-title"
            >
              <div>
                <span className="apb-eyebrow apb-eyebrow-light">
                  NEXT · 온보딩 여정
                </span>
                <h2 id="apb-handoff-title">
                  {allEmployeeTasksDone
                    ? "이제 프레미안으로서의 첫 여정을 시작합니다."
                    : "입사 안내 확인 후 온보딩 여정으로 이어집니다."}
                </h2>
                <p>
                  {allEmployeeTasksDone
                    ? "입사 안내를 확인하셨다면, 이제 에어프레미아의 조직과 업무 환경을 경험하며 함께할 여정을 시작해 보세요. 남은 입사 준비사항은 언제든 다시 확인하실 수 있습니다."
                    : `아직 완료하지 않은 항목(${status.next.title})이 있습니다. 남은 입사 준비사항을 확인한 뒤 온보딩 여정을 시작해 보세요.`}
                </p>
              </div>
              <div className="apb-handoff-action">
                <button
                  type="button"
                  className="apb-btn apb-btn-accent apb-btn-lg"
                  onClick={() => void handleEnterOnboarding()}
                  disabled={!activeHire.offerAccepted || entering}
                >
                  {activeHire.onboardingPhase === "onboarding"
                    ? "온보딩 여정으로 돌아가기"
                    : "온보딩 여정 시작하기"}{" "}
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
