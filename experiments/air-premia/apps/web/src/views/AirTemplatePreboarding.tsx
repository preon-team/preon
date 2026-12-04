import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useGuide } from "../components/GuideContext";
import { AirCampusGuide } from "../components/AirCampusGuide";
import { AirPreboardingDocuments } from "../components/AirPreboardingDocuments";
import {
  AirPreboardingPath,
  AirGuideNext,
  preboardingSteps,
} from "../components/AirPreboardingPath";
import { AirCollegePeople } from "../components/AirCollegePeople";
import { AirOrganizationChart } from "../components/AirUniversityOverview";
import "../styles-air-template-base.css";
import "../styles-air-template.css";
import { AirOfferLetter } from "../components/AirOfferLetter";
import { AirOnboardingSchedule } from "../components/AirOnboardingSchedule";
import { AirWelcomeConfetti } from "../components/AirWelcomeConfetti";
import { AirWelcomeGift } from "../components/AirWelcomeGift";
import { preboardingCopy, preboardingReadiness, preboardingResumeStep } from "../demo/preboarding";
import "../preboarding-improvements.css";
import { useDemo } from "../demo/store";

const nextGuide = [
  "환영 영상을 봤다면 입사 제안서를 함께 확인해요.",
  "근로조건을 읽고 문서 아래에 확인 서명을 남겨 주세요.",
  "같이 일할 부서와 동료를 살펴봤다면 서류를 준비해 볼까요?",
  "온라인 제출 서류와 첫날 지참할 준비물을 확인해요. 이제 어디로 출근하는지 알려드릴게요.",
  "첫 출근 장소와 일정을 확인했어요. 이제 환영 선물을 받아 볼까요?",
] as const;

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    completePreboardingStep,
    acceptOffer,
    startOnboardingPhase,
  } = useDemo();
  const navigate = useNavigate();
  const { setMinimized, setExpanded } = useGuide();

  const config = state.preboardingConfig;
  const availableStep = preboardingResumeStep(activeHire);
  const [view, setView] = useState<{ hireId: string; step: number } | null>(null);
  const currentStep = view?.hireId === activeHire.id ? Math.min(availableStep, view.step) : availableStep;

  const completedSteps = activeHire.preboardingCompletedSteps;

  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [acceptingOffer, setAcceptingOffer] = useState(false);
  const [signatureError, setSignatureError] = useState<string | null>(null);
  useEffect(() => setSignatureError(null), [activeHire.id, currentStep]);
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [currentStep]);

  const hireDocs = useMemo(
    () => state.documents.filter((doc) => doc.hireId === activeHire.id),
    [state.documents, activeHire.id],
  );
  const readiness = preboardingReadiness(activeHire, hireDocs);
  const [transitionError, setTransitionError] = useState("");
  const [transitionPending, setTransitionPending] = useState(false);

  const firstName =
    activeHire.name.length >= 3 ? activeHire.name.slice(1) : activeHire.name;

  function goToStep(step: number) {
    if (step !== 0) setVideoPlaying(false);
    if (step === currentStep) window.scrollTo({ top: 0, behavior: "instant" });
    setView({ hireId: activeHire.id, step });
  }

  async function advanceFromStep(step: number) {
    if (transitionPending) return;
    setTransitionPending(true);
    setTransitionError("");
    try {
      const result = await completePreboardingStep(activeHire.id, step, true);
      if (result.ok) { setView(currentStep < availableStep ? { hireId: activeHire.id, step: Math.min(5, step + 1) } : null); setVideoPlaying(false); }
      else setTransitionError(result.message);
    } finally { setTransitionPending(false); }
  }

  async function handleConfirmOffer() {
    if (acceptingOffer) return;
    setSignatureError(null);
    setAcceptingOffer(true);
    try {
      const result = await acceptOffer(
        activeHire.id,
        activeHire.name,
      );
      if (!result.ok) setSignatureError(result.message);
      else setView(null);
    } finally {
      setAcceptingOffer(false);
    }
  }

  async function handleEnterOnboarding() {
    if (transitionPending) return;
    setTransitionPending(true);
    setTransitionError("");
    const confirmed = await completePreboardingStep(activeHire.id, 5, false);
    if (!confirmed.ok) { setTransitionError(confirmed.message); setTransitionPending(false); return; }
    const res = await startOnboardingPhase(activeHire.id);
    setTransitionPending(false);
    if (!res.ok) setTransitionError(res.message);
    if (res.ok) {
      setMinimized(false);
      setExpanded(false);
      navigate("/employee/journey", { state: { fromMoohan: true } });
    }
  }

  const isImmersiveWelcome = currentStep === 0;

  return (
    <div className="pb-root air-preboarding" data-step={currentStep}>
      <AirPreboardingPath
        current={currentStep}
        available={availableStep}
        completed={completedSteps}
        giftEnabled={config.welcomeKitEnabled}
        overlay={isImmersiveWelcome}
        showBrand={activeHire.onboardingPhase === "preboarding"}
        onSelect={goToStep}
      />

      {currentStep < availableStep && <div className="preboarding-resume"><span>이전 안내를 확인하고 있어요.</span><button className="btn btn-secondary" onClick={() => setView(null)}>진행하던 단계로 돌아가기</button></div>}
      {transitionError && <p role="alert">{transitionError}</p>}
      {currentStep === 0 && (
        <section
          className={`gc-landing-hero gc-welcome-stack ${isImmersiveWelcome ? "gc-landing-hero-full" : ""}`}
          aria-label="합격 환영 안내"
        >
          <AirWelcomeConfetti key={`${activeHire.id}:${state.resetEpoch}`} />
          <img
            className="gc-landing-background"
            src="/ojt-brand/wing-at-sunrise.webp"
            alt="일출에 비친 항공기 날개"
            fetchPriority="high"
          />
          <div className="gc-landing-content">
            <div className="gc-landing-copy">
              <h1>
                <span>{activeHire.name}님,</span>{" "}
                에어프레미아의 새로운 시작을 함께해요.
              </h1>
              <p>
                {preboardingCopy(config.welcomeSubcopy)}
              </p>
              <p className="preboarding-hire-facts">{activeHire.department} · {activeHire.roleTitle} · 입사 예정일 {activeHire.startDate}</p>
            </div>
            <section className="gc-landing-video" aria-label="신규 입사자 환영 영상">
              <div className="gc-landing-video-player">
                {videoPlaying ? (
                  <video className="gc-video" title="에어프레미아 환영 인사" src="/media/welcome-air-premia.webm" controls autoPlay playsInline onError={() => setVideoError(true)} />
                ) : (
                  <button
                    type="button"
                    aria-label="에어프레미아 신규 입사자 환영 영상 재생"
                    onClick={() => setVideoPlaying(true)}
                  >
                    <img src="/ojt-brand/wing-at-sunrise.webp" alt="" />
                    <span aria-hidden="true">
                      ▶ <b>환영 영상 재생</b>
                    </span>
                  </button>
                )}
              </div>
              {videoError && <p role="status">영상을 재생하지 못했어요. 영상과 관계없이 입사 준비를 시작할 수 있습니다.</p>}
              <div className="gc-landing-video-caption">
                <div>
                  <strong>에어프레미아 환영 메시지</strong>
                  <small>새로운 여정의 시작</small>
                </div>
              </div>
            </section>
          </div>
          <div className="gc-landing-tools gc-landing-guide-tools">
            <AirGuideNext key={`${state.resetEpoch}:${activeHire.id}:${currentStep}`} step={currentStep}
              action={
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  disabled={transitionPending}
                  onClick={() => void advanceFromStep(0)}
                >
                  입사 준비 시작하기 <span aria-hidden="true">→</span>
                </button>
              }
            >
              안녕하세요, {activeHire.name}님. 입사 준비부터 첫 업무까지 함께할 가이드입니다. 영상과 관계없이 입사 준비를 시작할 수 있어요.
            </AirGuideNext>
          </div>
        </section>
      )}

      {currentStep === 1 && (
        <section className="pb-editorial-section gc-offer-step">
          <AirOfferLetter
            hire={activeHire}
            config={config}
            pending={acceptingOffer}
            error={signatureError}
            onSave={handleConfirmOffer}
          />
        </section>
      )}

      {currentStep === 2 && (
        <section className="pb-editorial-section gc-organization-step">
          <section className="preboarding-company-intro" aria-labelledby="air-company-intro">
            <span className="pb-eyebrow">AIR PREMIA</span>
            <h1 id="air-company-intro">우리가 함께할 에어프레미아</h1>
            <p>에어프레미아는 여객과 화물 운송을 제공하는 항공사입니다. HSC(Hybrid Service Carrier) 모델로 고객에게 필요한 서비스의 본질과 합리적인 프리미엄을 지향합니다.</p>
            <div className="pb-mv-strip"><div><h2>미션</h2><p>사람 중심의 HSC 모델로 고객의 모든 여정을 혁신합니다.</p></div><div><h2>비전</h2><p>필요한 것에 집중한 프리미엄 서비스로 사랑받는 항공사를 지향합니다.</p></div></div>
            <details><summary>Premian Ways · 함께 일하는 방식</summary><p>구성원이 함께 만든 일하는 방식과 의사결정 기준입니다. 공식 브랜드 스토리에서 확인해 보세요.</p><a href="https://company.airpremia.com/story" target="_blank" rel="noreferrer">에어프레미아 브랜드 스토리</a></details>
            <p><a href="https://company.airpremia.com/109" target="_blank" rel="noreferrer">회사 소개</a> · <a href="https://company.airpremia.com/108" target="_blank" rel="noreferrer">여객·화물 사업 소개</a></p>
            <p><strong>나의 소속팀: {activeHire.department}</strong> · {activeHire.roleTitle}</p>
          </section>
          <AirOrganizationChart key={activeHire.id} department={activeHire.department} config={config} />
          <AirCollegePeople config={config} department={activeHire.department} />


        </section>
      )}

      {currentStep === 3 && (
        <section className="pb-editorial-section gc-documents-step">
          <AirPreboardingDocuments
            documents={hireDocs}
            firstDayLocation={config.firstDayLocation}
            firstDayPrepItems={config.firstDayPrepItems}
          />
        </section>
      )}

      {currentStep === 4 && (
        <section className="pb-editorial-section gc-arrival-step">
          <AirCampusGuide
            startDate={activeHire.startDate}
            config={config}
          />
          <AirOnboardingSchedule
            startDate={activeHire.startDate}
            firstDaySchedule={config.firstDaySchedule}
            firstDayLocation={config.firstDayLocation}
          />
        </section>
      )}

      {/* STEP 5: Welcome Kit & Smooth Transition to Onboarding */}
      {currentStep === 5 && (
        <section className="pb-editorial-section gc-gift-step">
          <div className="pb-section-header">
            <h1>
              {config.welcomeKitEnabled
                ? `${firstName}님의 환영 선물`
                : "입사 준비 현황"}
            </h1>
          </div>

          {config.welcomeKitEnabled && (
            <AirWelcomeGift key={`${state.resetEpoch}:${activeHire.id}`} />
          )}

          <section className="preboarding-readiness" aria-label="입사 준비 핵심 현황">
            <h2>입사 준비 현황</h2>
            <p>입사 안내 확인 <strong>{readiness.confirmed}/6</strong> · 서류 검수와 선택 활동은 별도로 관리됩니다.</p>
            {readiness.confirmed < 6 && <button className="btn btn-secondary" disabled={transitionPending} onClick={() => void advanceFromStep(5)}>입사 안내 확인 완료</button>}
            <dl className="pb-status-strip">
              <div><dt>필수 서류 ({readiness.required.total}건)</dt><dd>미제출 {readiness.required.missing} · 검수 대기 {readiness.required.pending} · 보완 요청 {readiness.required.correction} · 승인 완료 {readiness.required.approved}</dd></div>
              <div><dt>조건부·선택 서류 ({readiness.conditional.total}건)</dt><dd>미제출 {readiness.conditional.missing} · 검수 대기 {readiness.conditional.pending} · 보완 요청 {readiness.conditional.correction} · 승인 완료 {readiness.conditional.approved}</dd></div>
              <div><dt>웰컴 키트 수령 방식</dt><dd>{!config.welcomeKitEnabled ? "별도 신청 없음" : readiness.kitSelected ? "선택 완료" : "미선택"}</dd></div>
              <div><dt>다음 여정</dt><dd>{activeHire.assignedActivities[0]?.title ?? "여정 배정 대기"}</dd></div>
            </dl>
            <button className="btn btn-secondary" onClick={() => goToStep(3)}>남은 입사 준비사항 확인하기</button>
          </section>

          <section
            className="gc-onboarding-handoff"
            aria-labelledby="gc-handoff-title"
          >
            <div>
              <h2 id="gc-handoff-title">{activeHire.name}님, 이제 첫 여정을 시작할 시간입니다.</h2>
              <p>
                {readiness.confirmed === 6 ? "입사 안내를 모두 확인했습니다. 남은 준비사항은 언제든 다시 확인할 수 있습니다." : "입사 안내를 확인한 뒤 온보딩으로 이어가세요. 남은 서류와 수령 방식은 나중에도 확인할 수 있습니다."}
              </p>
            </div>
            <AirGuideNext key={`${state.resetEpoch}:${activeHire.id}:${currentStep}`} step={currentStep}
              action={
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  disabled={transitionPending}
                  onClick={() => void handleEnterOnboarding()}
                >
                  온보딩 여정 시작하기 <span aria-hidden="true">→</span>
                </button>
              }
            >
              {readiness.required.missing + readiness.required.correction > 0 ? "남은 서류는 따로 준비할 수 있어요. 온보딩 여정으로 함께 이동해 볼까요?" : "입사 안내 확인과 교육 이수는 별도예요. 다음 여정에서 첫 활동을 확인하세요."}
            </AirGuideNext>
          </section>
          <div className="pb-step-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(4)}
            >
              ← 이전: 첫 출근 안내
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(0)}
            >
              처음 단계 다시 보기
            </button>
          </div>
        </section>
      )}
      {currentStep > 0 && currentStep < 5 && (
        <div className="gc-guided-footer">
          <AirGuideNext key={`${state.resetEpoch}:${activeHire.id}:${currentStep}`} step={currentStep}
            action={
              currentStep === 1 && !activeHire.offerAccepted ? (
                <a className="btn gc-guide-forward" href="#gc-offer-sign-title">
                  서명란으로 ↓
                </a>
              ) : (
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  disabled={transitionPending}
                  onClick={() => void advanceFromStep(currentStep)}
                >
                  {currentStep === 4 && !config.welcomeKitEnabled
                    ? "입사 준비 현황"
                    : preboardingSteps[currentStep + 1]}{" "}
                  <span aria-hidden="true">→</span>
                </button>
              )
            }
          >
            {currentStep === 1 && activeHire.offerAccepted
              ? "서명 확인을 마쳤어요. 에어프레미아에서 함께 일할 분들을 만나볼까요?"
              : currentStep === 4 && !config.welcomeKitEnabled
                ? "첫 출근 장소와 일정을 확인했어요. 마지막으로 준비 상태를 살펴봐요."
                : currentStep === 3 ? `필수 서류 미제출 ${readiness.required.missing}건, 검수 대기 ${readiness.required.pending}건, 보완 요청 ${readiness.required.correction}건이에요. 남은 서류는 나중에도 준비할 수 있어요.` : nextGuide[currentStep]}
          </AirGuideNext>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => goToStep(currentStep - 1)}
          >
            ← {preboardingSteps[currentStep - 1]}
          </button>
        </div>
      )}
    </div>
  );
}
