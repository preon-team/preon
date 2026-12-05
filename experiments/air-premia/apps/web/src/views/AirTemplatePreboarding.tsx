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
import { summarizePreboardingDocs } from "../demo/helpers";
import { useDemo } from "../demo/store";
import { adminSite, hireArrival } from "../demo/adminOperations";

const nextGuide = [
  "환영 영상을 봤다면 입사 제안서를 함께 확인해요.",
  "근로조건을 읽고 문서 아래에 확인 서명을 남겨 주세요.",
  "같이 일할 부서와 동료를 살펴봤다면 서류를 준비해 볼까요?",
  "온라인 제출 서류와 첫날 지참할 준비물을 확인해요. 이제 어디로 출근하는지 알려드릴게요.",
  "첫 출근 장소와 일정을 확인했어요. 마지막으로 준비 상태를 살펴봐요.",
] as const;

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    setPreboardingStep,
    completePreboardingStep,
    acceptOffer,
    startOnboardingPhase,
    commitAdminOperations,
  } = useDemo();
  const navigate = useNavigate();
  const { setMinimized, setExpanded } = useGuide();

  const arrival = hireArrival(state, activeHire);
  const config = { ...state.preboardingConfig, firstDayLocation: arrival.location, firstDayTime: arrival.time };
  const firstDayLocation = arrival.location;
  const branding = adminSite(state);
  const notice = state.adminOperations?.hires?.[activeHire.id]?.notice;
  const availableStep =
    activeHire.onboardingPhase === "onboarding"
      ? 5
      : ([0, 1, 2, 3, 4].find((step) => !activeHire.preboardingCompletedSteps.includes(step)) ?? 5);
  const currentStep = Math.min(availableStep, activeHire.preboardingStep);
  const completedSteps = activeHire.preboardingCompletedSteps;

  const [videoPlaying, setVideoPlaying] = useState(false);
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
  const docSummary = useMemo(
    () => summarizePreboardingDocs(state, activeHire.id),
    [state, activeHire.id],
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
      const result = await acceptOffer(
        activeHire.id,
        activeHire.name,
      );
      if (!result.ok) setSignatureError(result.message);
    } finally {
      setAcceptingOffer(false);
    }
  }

  async function handleEnterOnboarding() {
    const res = await startOnboardingPhase(activeHire.id);
    if (res.ok) {
      setMinimized(false);
      setExpanded(false);
      navigate("/employee/journey", { state: { fromMoohan: true } });
    }
  }

  const isImmersiveWelcome = currentStep === 0;

  return (
    <div className="pb-root" data-step={currentStep}>
      <AirPreboardingPath
        current={currentStep}
        available={availableStep}
        completed={completedSteps}
        overlay={isImmersiveWelcome}
        showBrand={activeHire.onboardingPhase === "preboarding"}
        onSelect={goToStep}
      />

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
                <span>{firstName}님,</span>{" "}
                에어프레미아 입사를 축하합니다.
              </h1>
              <p>
                {config.welcomeSubcopy}
              </p>
            </div>
            <section className="gc-landing-video" aria-label="신규 입사자 환영 영상">
              <div className="gc-landing-video-player">
                {videoPlaying ? (
                  <video className="gc-video" title="에어프레미아 환영 인사" src="/media/welcome-air-premia.webm" controls autoPlay playsInline />
                ) : (
                  <button
                    type="button"
                    aria-label="에어프레미아 환영 영상 재생"
                    onClick={() => setVideoPlaying(true)}
                  >
                    <img src="/ojt-brand/wing-at-sunrise.webp" alt="" />
                    <span aria-hidden="true">
                      ▶ <b>환영 영상 재생</b>
                    </span>
                  </button>
                )}
              </div>
              <div className="gc-landing-video-caption">
                <div>
                  <strong>에어프레미아 환영 메시지</strong>
                  <small>신규 입사자 온보딩 시연 영상</small>
                </div>
              </div>
            </section>
          </div>
          <div className="gc-landing-tools gc-landing-guide-tools">
            <AirGuideNext
              action={
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  onClick={() => advanceFromStep(0)}
                >
                  입사 제안서 보기 <span aria-hidden="true">→</span>
                </button>
              }
            >
              {nextGuide[0]}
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
          {config.welcomeKitEnabled && <section className="pb-editorial-section" aria-label="환영 선물">
            <h2>환영 선물과 수령 방법</h2>
            <AirWelcomeGift key={`${state.resetEpoch}:${activeHire.id}`} />
          </section>}
        </section>
      )}

      {currentStep === 2 && (
        <section className="pb-editorial-section gc-organization-step">
          <AirOrganizationChart department={activeHire.department} config={config} />
          <AirCollegePeople config={config} department={activeHire.department} />

          <details className="gc-university-values">
            <summary>에어프레미아 미션과 비전</summary>
            <div className="pb-mv-strip">
              <div className="pb-mv-item">
                <span className="pb-eyebrow">미션</span>
                <p>{config.mission}</p>
              </div>
              <div className="pb-mv-item">
                <span className="pb-eyebrow">비전 · 핵심가치</span>
                <p>{config.vision}</p>
              </div>
            </div>
            <p className="gc-university-intro">{config.companyIntro}</p>
          </details>
        </section>
      )}

      {(branding.logoPath || branding.displayName !== state.companyName) && <div className="pb-editorial-section gc-admin-brand">
        {branding.logoPath && <img src={branding.logoPath} alt="" width={100} />}<strong>{branding.displayName}</strong>
      </div>}
      {notice?.status === "delivered" && <section className="pb-editorial-section gc-admin-notice" aria-label="입사 변경 안내">
        <strong>입사 변경 안내</strong><p>{notice.text}</p>
        {notice.acknowledgedAt ? <span role="status">변경 안내 확인 완료</span> : <button type="button" className="btn btn-secondary" onClick={() => void commitAdminOperations((current) => {
          const operation = current.adminOperations?.hires?.[activeHire.id];
          if (current.activeHireId !== activeHire.id || operation?.notice?.status !== "delivered" || operation.notice.recordedAt !== notice.recordedAt) {
            return { ok: false, message: "최신 안내를 확인해 주세요." };
          }
          return { ok: true, message: "변경 안내를 확인했어요.", next: { ...current, adminOperations: {
            ...current.adminOperations, hires: { ...current.adminOperations?.hires, [activeHire.id]: {
              ...operation, notice: { ...operation.notice, acknowledgedAt: new Date().toISOString() },
            } },
          } } };
        })}>변경 안내 확인</button>}
      </section>}

      {currentStep === 3 && (
        <section className="pb-editorial-section gc-documents-step">
          <AirPreboardingDocuments
            documents={hireDocs}
            firstDayLocation={firstDayLocation}
            firstDayPrepItems={config.firstDayPrepItems}
          />
        </section>
      )}

      {currentStep === 4 && (
        <section className="pb-editorial-section gc-arrival-step">
          <AirCampusGuide
            startDate={activeHire.startDate}
            config={config}
            contact={arrival.contact}
          />
          <AirOnboardingSchedule
            startDate={activeHire.startDate}
            firstDaySchedule={config.firstDaySchedule}
            firstDayLocation={firstDayLocation}
          />
        </section>
      )}

      {currentStep === 5 && (
        <section className="pb-editorial-section gc-gift-step">
          <div className="pb-section-header">
            <h1>첫 출근 준비 확인</h1>
          </div>

          {/* Compact Zero-Duplication Readiness Summary (INT-009) */}
          <div className="pb-status-strip" aria-label="입사 준비 핵심 현황">
            <div>
              <span>입사 제안 수락</span>
              <strong>
                {activeHire.offerAccepted ? "수락 완료" : "수락 필요"}
              </strong>
            </div>
            <div>
              <span>사전 서류 제출</span>
              <strong>
                {docSummary.coreTotal === 0
                  ? "별도 제출 요청 없음"
                  : docSummary.coreTotal - docSummary.coreSubmitted > 0
                    ? `필수 미제출 ${docSummary.coreTotal - docSummary.coreSubmitted}/${docSummary.coreTotal}건`
                    : docSummary.pendingReviewCount > 0
                      ? `검수 대기 ${docSummary.pendingReviewCount}건`
                      : `승인 완료 (${docSummary.coreApproved}/${docSummary.coreTotal})`}
              </strong>
            </div>
            <div>
              <span>첫 출근 안내</span>
              <strong>
                {activeHire.startDate} · {config.firstDayTime}
              </strong>
            </div>
            <div>
              <span>다음 온보딩 활동</span>
              <strong>
                {activeHire.assignedActivities[0]?.title ?? "여정 배정 대기"}
              </strong>
            </div>
          </div>

          <section
            className="gc-onboarding-handoff"
            aria-labelledby="gc-handoff-title"
          >
            <div>
              <h2 id="gc-handoff-title">에어프레미아 온보딩을 시작해요</h2>
              <p>
                공통교육에서 공항 여객서비스 실무까지, 온보딩 항로를 따라 진행해요.
              </p>
            </div>
            <AirGuideNext
              action={
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  onClick={() => void handleEnterOnboarding()}
                >
                  온보딩 항로 시작 <span aria-hidden="true">→</span>
                </button>
              }
            >
              항로에서 제가 안내할게요. 첫 활동부터 같이 시작해요!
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
          <AirGuideNext
            action={
              currentStep === 1 && !activeHire.offerAccepted ? (
                <a className="btn gc-guide-forward" href="#gc-offer-sign-title">
                  서명란으로 ↓
                </a>
              ) : (
                <button
                  type="button"
                  className="btn gc-guide-forward"
                  onClick={() => advanceFromStep(currentStep)}
                >
                  {preboardingSteps[currentStep + 1]}{" "}
                  <span aria-hidden="true">→</span>
                </button>
              )
            }
          >
            {currentStep === 1 && activeHire.offerAccepted
              ? "서명 확인을 마쳤어요. 에어프레미아에서 함께 일할 분들을 만나볼까요?"
              : nextGuide[currentStep]}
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
