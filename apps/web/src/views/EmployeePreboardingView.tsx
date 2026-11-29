import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { TeamMemberProfile } from "../demo/contracts";
import {
  docStatusBadgeClass,
  docStatusLabel,
  summarizePreboardingDocs,
} from "../demo/helpers";
import { useDemo } from "../demo/store";

const PREBOARDING_STEPS = [
  { index: 0, code: "01", label: "합격 안내" },
  { index: 1, code: "02", label: "입사 제안" },
  { index: 2, code: "03", label: "회사 · 팀" },
  { index: 3, code: "04", label: "입사 서류" },
  { index: 4, code: "05", label: "첫 출근" },
  { index: 5, code: "06", label: "완료" },
] as const;

const CONDITIONAL_GUIDE_ROWS = [
  {
    title: "자격증 사본",
    condition: "직무 수행에 필요한 자격증을 보유한 경우",
    guide: "자격증 발급처 사본 안내 확인 (입사 후 HR 안내에 따라 제출)",
  },
  {
    title: "근로소득원천징수영수증",
    condition: "올해 이전 근무지 근로소득이 있는 경력 입사자",
    guide: "연말정산 합산용으로 입사 후 피플팀 요청 시 제출",
  },
  {
    title: "주민등록등본 · 채용검진 안내",
    condition: "부양가족 공제 또는 복리후생 신청 시",
    guide: "민감정보 마스킹 기준을 HR에서 별도 안내 후 처리",
  },
] as const;

export function EmployeePreboardingView() {
  const {
    state,
    activeHire,
    setPreboardingStep,
    completePreboardingStep,
    acceptOffer,
    selectWelcomeKit,
    finishPreboarding,
    startOnboardingPhase,
    submitSyntheticDocument,
    toggleChecklistItem,
    visitExternalContract,
  } = useDemo();
  const navigate = useNavigate();

  const config = state.preboardingConfig;
  const currentStep = activeHire.preboardingStep;
  const completedSteps = activeHire.preboardingCompletedSteps;

  const [videoOpen, setVideoOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [selectedMember, setSelectedMember] =
    useState<TeamMemberProfile | null>(null);
  const [selectedTeamKey, setSelectedTeamKey] = useState<string>(
    activeHire.department,
  );
  const [confirmName, setConfirmName] = useState<string>(
    activeHire.offerSignatureName ?? "",
  );
  const [offerAgreed, setOfferAgreed] = useState<boolean>(
    activeHire.offerAccepted,
  );
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [filePresetByDoc, setFilePresetByDoc] = useState<
    Record<string, string>
  >({});

  useEffect(() => {
    setConfirmName(activeHire.offerSignatureName ?? "");
    setOfferAgreed(activeHire.offerAccepted);
    setSelectedTeamKey(activeHire.department);
  }, [
    activeHire.id,
    activeHire.department,
    activeHire.offerAccepted,
    activeHire.offerSignatureName,
  ]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        if (videoOpen) {
          videoRef.current?.pause();
          setVideoOpen(false);
        }
        if (selectedMember) setSelectedMember(null);
        if (offerModalOpen) setOfferModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [videoOpen, selectedMember, offerModalOpen]);

  const hireDocs = useMemo(
    () => state.documents.filter((d) => d.hireId === activeHire.id),
    [state.documents, activeHire.id],
  );
  const coreDocs = useMemo(
    () => hireDocs.filter((d) => d.category === "core"),
    [hireDocs],
  );
  const conditionalDocs = useMemo(
    () => hireDocs.filter((d) => d.category === "conditional"),
    [hireDocs],
  );
  const docSummary = useMemo(
    () => summarizePreboardingDocs(state, activeHire.id),
    [state, activeHire.id],
  );

  const selectedTeamInfo = useMemo(() => {
    for (const dep of config.departments) {
      const found = dep.teams.find((t) => t.name === selectedTeamKey);
      if (found) return { departmentName: dep.name, ...found };
    }
    const fallbackDep = config.departments[0];
    const fallbackTeam = fallbackDep?.teams[0];
    return fallbackDep && fallbackTeam
      ? { departmentName: fallbackDep.name, ...fallbackTeam }
      : null;
  }, [config.departments, selectedTeamKey]);

  const firstName =
    activeHire.name.length >= 3 ? activeHire.name.slice(1) : activeHire.name;

  function goToStep(step: number) {
    setPreboardingStep(activeHire.id, step);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function advanceFromStep(step: number) {
    completePreboardingStep(activeHire.id, step, true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function closeVideoModal() {
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    setVideoOpen(false);
  }

  async function handleConfirmOffer() {
    const res = await acceptOffer(
      activeHire.id,
      confirmName || activeHire.name,
    );
    if (res.ok) {
      setOfferModalOpen(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  async function handleEnterOnboarding() {
    const res = await startOnboardingPhase(activeHire.id);
    if (res.ok) {
      navigate("/employee/journey");
    }
  }

  function getDocExampleFile(docId: string, docTitle: string, nextVer: number) {
    return (
      filePresetByDoc[docId] ||
      `${activeHire.name}_${docTitle.replace(/\s+/g, "")}_예시_v${nextVer}.pdf`
    );
  }

  const externalContractItem = activeHire.checklist.find(
    (c) => c.kind === "external_contract",
  );
  const prepChecklistItems = activeHire.checklist.filter(
    (c) => c.kind === "prep",
  );

  return (
    <div className="pb-root" data-step={currentStep}>
      {/* Sticky Editorial Step Rail */}
      <nav className="pb-rail" aria-label="입사 전 안내 단계">
        <div className="pb-rail-inner">
          {PREBOARDING_STEPS.map((st) => {
            const isActive = currentStep === st.index;
            const isDone =
              completedSteps.includes(st.index) ||
              (st.index === 1 && activeHire.offerAccepted) ||
              (st.index === 5 && activeHire.preboardingFinished);
            return (
              <button
                key={st.index}
                type="button"
                className={`pb-rail-step ${isActive ? "pb-rail-step-active" : ""} ${isDone ? "pb-rail-step-done" : ""}`}
                aria-current={isActive ? "step" : undefined}
                onClick={() => goToStep(st.index)}
              >
                <span className="pb-rail-num" aria-hidden="true">
                  {isDone ? "✓" : st.code}
                </span>
                <span>{st.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* STEP 0: Full-bleed Hero & Congratulatory Video */}
      {currentStep === 0 && (
        <div className="pb-stage">
          <section className="pb-hero" aria-label="합격 환영 안내">
            <img
              src="/media/preboarding-hero.png"
              alt="한빛테크 오피스 전경"
              className="pb-hero-media"
            />
            <div className="pb-hero-scrim" aria-hidden="true" />
            <div className="pb-hero-inner">
              <div className="pb-hero-kicker">
                <span>{state.companyName}</span>
                <span aria-hidden="true">·</span>
                <span>{activeHire.department}</span>
                <span aria-hidden="true">·</span>
                <span>입사 예정 {activeHire.startDate}</span>
              </div>
              <h1 className="pb-hero-title">
                {firstName}님,
                <br />
                {config.welcomeHeadline}
              </h1>
              <p className="pb-hero-sub">
                {activeHire.roleTitle} 포지션 합류를 환영해요.{" "}
                {config.welcomeSubcopy}
              </p>

              <div className="pb-hero-actions">
                <button
                  type="button"
                  className="pb-btn pb-btn-white"
                  onClick={() => advanceFromStep(0)}
                >
                  입사 제안 확인하기 →
                </button>
                <button
                  type="button"
                  className="pb-btn pb-btn-glass"
                  onClick={() => setVideoOpen(true)}
                >
                  ▶ 합격 축하 영상 보기
                </button>
              </div>

              <details className="pb-transcript-box">
                <summary>영상 내용 텍스트로 읽기</summary>
                <div className="pb-transcript-body">
                  <p>
                    “안녕하세요 {activeHire.name}님, {state.companyName} 팀에
                    합류하게 되신 것을 진심으로 축하드립니다.”
                  </p>
                  <p>
                    “앞으로 함께할 서유진 팀장, 박도현 사수, 윤하늘 버디, 그리고
                    피플·운영팀 정민호 매니저가 첫 출근까지 필요한 모든 준비를
                    차근차근 안내해 드릴게요. 입사 제안 확인부터 회사·팀 소개,
                    서류 준비, 첫날 일정까지 편한 속도로 살펴봐 주세요.”
                  </p>
                </div>
              </details>
            </div>
          </section>

          <section className="pb-editorial-section">
            <div className="pb-split">
              <div className="pb-split-head">
                <span className="pb-eyebrow">WELCOME TO THE TEAM</span>
                <h2>{config.teamIntroTitle}</h2>
                <p>{config.teamIntroSummary}</p>
              </div>
              <div className="pb-hairline-list">
                {config.teamDuties.map((duty, idx) => (
                  <div key={duty.title} className="pb-hairline-row">
                    <span className="pb-row-index">0{idx + 1}</span>
                    <div>
                      <h3>{duty.title}</h3>
                      <p>{duty.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pb-step-footer">
              <span className="pb-footer-note">
                1단계 합격 안내 · 준비된 순서대로 다음 단계로 이동할 수 있어요.
              </span>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => advanceFromStep(0)}
              >
                다음: 입사 제안 확인 →
              </button>
            </div>
          </section>
        </div>
      )}

      {/* STEP 1: Offer Confirmation & Acceptance */}
      {currentStep === 1 && (
        <section className="pb-editorial-section">
          <div className="pb-section-header">
            <span className="pb-eyebrow">STEP 02 · 입사 제안</span>
            <h1>입사 제안 확인 및 수락</h1>
            <p>
              합류하실 부서와 직무, 입사 예정일 및 주요 조건을 확인하고 합류
              의사를 알려주세요.
            </p>
          </div>

          <div className="pb-split">
            <div className="pb-split-head">
              <h2>제안 조건 요약</h2>
              <p>
                입사일이나 처우 조건에 대해 궁금한 점이 있다면 언제든 담당자에게
                먼저 문의하실 수 있어요.
              </p>
              <div className="pb-contact-note">
                <strong>담당 문의처</strong>
                <span>{activeHire.hrContactName}</span>
                <span className="pb-muted-line">
                  hr-onboarding@hanbit-example.kr · 평일 09:00~18:00
                </span>
              </div>
            </div>

            <div>
              <dl className="pb-fact-list">
                <div className="pb-fact-row">
                  <dt>회사명</dt>
                  <dd>{state.companyName}</dd>
                </div>
                <div className="pb-fact-row">
                  <dt>성명 · 사번(예정)</dt>
                  <dd>
                    {activeHire.name} ({activeHire.code})
                  </dd>
                </div>
                <div className="pb-fact-row">
                  <dt>소속 부서</dt>
                  <dd>{activeHire.department}</dd>
                </div>
                <div className="pb-fact-row">
                  <dt>직무</dt>
                  <dd>{activeHire.roleTitle}</dd>
                </div>
                <div className="pb-fact-row">
                  <dt>입사 예정일</dt>
                  <dd>{activeHire.startDate}</dd>
                </div>
                <div className="pb-fact-row">
                  <dt>제안 조건</dt>
                  <dd>{activeHire.offerSummary}</dd>
                </div>
              </dl>

              <div className="pb-policy-note">
                <strong>안내</strong>
                <p>
                  입사 제안 수락은 합류 의사 확인 단계이며, 법적 효력이 있는
                  외부 전자근로계약 체결은 4단계 입사 서류에서 별도로
                  진행됩니다. 생체 서명 이미지는 저장하지 않습니다.
                </p>
              </div>

              {activeHire.offerAccepted ? (
                <div className="pb-accepted-banner" role="status">
                  <div>
                    <strong>입사 제안 수락이 완료되었습니다</strong>
                    <p>
                      수락 일시: {activeHire.offerAcceptedAt} · 확인자:{" "}
                      {activeHire.offerSignatureName ?? activeHire.name}
                    </p>
                  </div>
                  <span className="pill pill-success">수락 완료</span>
                </div>
              ) : (
                <div className="pb-offer-form">
                  <label className="field-label" htmlFor="offer-confirm-name">
                    수락 확인 성함 입력
                  </label>
                  <input
                    id="offer-confirm-name"
                    type="text"
                    className="input"
                    placeholder={activeHire.name}
                    value={confirmName}
                    onChange={(e) => setConfirmName(e.target.value)}
                  />
                  <label className="pb-checkbox-row">
                    <input
                      type="checkbox"
                      checked={offerAgreed}
                      onChange={(e) => setOfferAgreed(e.target.checked)}
                    />
                    <span>
                      위 입사 제안 조건과 입사 예정일({activeHire.startDate})을
                      확인했으며 {state.companyName} 합류를 수락합니다.
                    </span>
                  </label>
                  <div className="pb-offer-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={!offerAgreed || !confirmName.trim()}
                      onClick={() => setOfferModalOpen(true)}
                    >
                      입사 제안 수락하기
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="pb-step-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(0)}
            >
              ← 이전: 합격 안내
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => goToStep(2)}
            >
              다음: 회사 및 팀 소개 →
            </button>
          </div>
        </section>
      )}

      {/* STEP 2: Company, Org Chart, Floors, and 4 Real-Photo Team Members */}
      {currentStep === 2 && (
        <section className="pb-editorial-section">
          <div className="pb-section-header">
            <span className="pb-eyebrow">STEP 03 · 회사 및 팀 소개</span>
            <h1>{state.companyName}와 함께할 동료들을 소개해요</h1>
            <p>{config.companyIntro}</p>
          </div>

          {/* Mission & Vision hairline pair */}
          <div className="pb-mv-strip">
            <div className="pb-mv-item">
              <span className="pb-eyebrow">MISSION</span>
              <p>{config.mission}</p>
            </div>
            <div className="pb-mv-item">
              <span className="pb-eyebrow">VISION</span>
              <p>{config.vision}</p>
            </div>
          </div>

          {/* Real-photo Team Members */}
          <div className="pb-block">
            <div className="pb-block-head">
              <h2>첫날부터 함께할 동료 4명</h2>
              <p>
                카드를 누르면 담당 업무와 언제 도움을 요청하면 좋은지 자세히
                확인할 수 있어요.
              </p>
            </div>
            <div className="pb-member-grid">
              {config.teamMembers.map((member) => (
                <button
                  key={member.id}
                  type="button"
                  className="pb-member-item"
                  onClick={() => setSelectedMember(member)}
                >
                  <div className="pb-member-photo-wrap">
                    <img
                      src={member.photo}
                      alt={`${member.name} ${member.relation}`}
                      className="pb-member-photo"
                    />
                  </div>
                  <div className="pb-member-meta">
                    <span className="pb-member-role">{member.relation}</span>
                    <strong>{member.name}</strong>
                    <span className="pb-member-job">{member.jobTitle}</span>
                    <span className="pb-member-time">
                      첫날 {member.firstDayTime} · {member.firstDayPlace}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Org Chart */}
          <div className="pb-block pb-split">
            <div className="pb-split-head">
              <h2>조직 구조와 내 소속 팀</h2>
              <p>
                팀을 선택하면 어떤 역할을 맡고 있는지 바로 확인할 수 있어요.
              </p>
              {selectedTeamInfo && (
                <div className="pb-selected-team-note">
                  <span className="pb-eyebrow">
                    {selectedTeamInfo.departmentName}
                  </span>
                  <h3>{selectedTeamInfo.name}</h3>
                  <p>{selectedTeamInfo.description}</p>
                </div>
              )}
            </div>

            <div className="pb-org-list">
              {config.departments.map((dep) => (
                <div key={dep.name} className="pb-org-group">
                  <div className="pb-org-dept">{dep.name}</div>
                  <div className="pb-org-teams">
                    {dep.teams.map((team) => {
                      const isMine = team.name === activeHire.department;
                      const isPicked = team.name === selectedTeamKey;
                      return (
                        <button
                          key={team.name}
                          type="button"
                          className={`pb-org-team-btn ${isPicked ? "pb-org-team-active" : ""}`}
                          onClick={() => setSelectedTeamKey(team.name)}
                        >
                          <span>{team.name}</span>
                          {isMine && (
                            <span className="pill pill-brand">내 소속 팀</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Building Floor Directory */}
          <div className="pb-block pb-split">
            <div className="pb-split-head">
              <h2>사옥 층별 공간 안내</h2>
              <p>
                1층 로비부터 4층 HR·교육 라운지까지 주요 공간 위치를 미리
                살펴보세요.
              </p>
            </div>
            <div className="pb-hairline-list">
              {config.floors.map((fl) => (
                <div key={fl.floor} className="pb-hairline-row">
                  <span className="pb-floor-tag">{fl.floor}</span>
                  <div>
                    <h3>{fl.title}</h3>
                    <p>{fl.places}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pb-step-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(1)}
            >
              ← 이전: 입사 제안
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => advanceFromStep(2)}
            >
              다음: 입사 서류 준비 →
            </button>
          </div>
        </section>
      )}

      {/* STEP 3: Preboarding Documents & Admin Prep */}
      {currentStep === 3 && (
        <section className="pb-editorial-section">
          <div className="pb-section-header">
            <span className="pb-eyebrow">STEP 04 · 입사 서류 및 행정 준비</span>
            <h1>입사 전 서류를 차근차근 준비해 주세요</h1>
            <p>
              필수 제출 항목과 해당 시 제출하는 조건부 서류를 구분해 두었어요.
              제출한 파일은 담당자 보안 검사와 검수를 거쳐 승인 여부가
              안내됩니다.
            </p>
          </div>

          {/* Honest status bar */}
          <div className="pb-status-strip">
            <div>
              <span>필수 서류 제출</span>
              <strong>
                {docSummary.coreSubmitted} / {docSummary.coreTotal}건
              </strong>
            </div>
            <div>
              <span>HR 검수 대기</span>
              <strong>{docSummary.pendingReviewCount}건</strong>
            </div>
            <div>
              <span>최종 승인 완료</span>
              <strong>{docSummary.coreApproved}건</strong>
            </div>
            <div>
              <span>보완 · 재제출 필요</span>
              <strong>{docSummary.actionRequiredCount}건</strong>
            </div>
          </div>

          {/* Core Required Documents */}
          <div className="pb-block">
            <div className="pb-block-head">
              <h2>기본 필수 제출 서류</h2>
              <p>
                안전한 체험을 위해 실제 개인정보 대신 준비된 예시 파일을 선택해
                제출해 주세요.
              </p>
            </div>
            <div className="pb-doc-list">
              {coreDocs.map((doc) => {
                const nextVer = doc.latestReceivedVersion + 1;
                const chosenFile = getDocExampleFile(
                  doc.id,
                  doc.title,
                  nextVer,
                );
                const latestFailedNotice =
                  doc.reviewStatus === "scan_failed"
                    ? doc.resubmitNotices[String(doc.latestReceivedVersion)]
                    : undefined;

                return (
                  <div key={doc.id} className="pb-doc-row">
                    <div className="pb-doc-main">
                      <div className="pb-doc-title-line">
                        <h3>{doc.title}</h3>
                        <span className="pill pill-brand">필수</span>
                        <span
                          className={`pill ${docStatusBadgeClass(doc.reviewStatus)}`}
                        >
                          {docStatusLabel(doc.reviewStatus)}
                        </span>
                      </div>
                      <p className="pb-doc-guide">{doc.materialGuide}</p>
                      <div className="pb-doc-meta">
                        <span>담당: {doc.ownerLabel}</span>
                        <span>기한: {doc.dueLabel}</span>
                        <span>
                          접수 이력: v{doc.latestReceivedVersion}
                          {doc.latestApprovedVersion
                            ? ` · 승인 v${doc.latestApprovedVersion}`
                            : ""}
                        </span>
                      </div>
                      {doc.revisionReason && (
                        <div className="pb-doc-alert pb-doc-alert-warn">
                          <strong>HR 보완 요청 사유:</strong>{" "}
                          {doc.revisionReason}
                        </div>
                      )}
                      {doc.reviewStatus === "scan_failed" && (
                        <div className="pb-doc-alert pb-doc-alert-danger">
                          <strong>보안 검사 격리:</strong> 최신 접수본 v
                          {doc.latestReceivedVersion}이 보안 검사를 통과하지
                          못했습니다. 정상 예시 파일로 다시 제출해 주세요.
                          {latestFailedNotice && (
                            <span>
                              {" "}
                              (HR 재제출 안내 발송: {latestFailedNotice.sentAt})
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="pb-doc-actions">
                      <label className="sr-only" htmlFor={`file-${doc.id}`}>
                        {doc.title} 예시 파일 선택
                      </label>
                      <select
                        id={`file-${doc.id}`}
                        className="select pb-doc-select"
                        value={chosenFile}
                        onChange={(e) =>
                          setFilePresetByDoc((prev) => ({
                            ...prev,
                            [doc.id]: e.target.value,
                          }))
                        }
                      >
                        <option
                          value={`${activeHire.name}_${doc.title.replace(/\s+/g, "")}_예시_v${nextVer}.pdf`}
                        >
                          {activeHire.name}_{doc.title.replace(/\s+/g, "")}
                          _예시_v{nextVer}.pdf
                        </option>
                        <option
                          value={`${activeHire.name}_${doc.title.replace(/\s+/g, "")}_수정본_v${nextVer}.pdf`}
                        >
                          {activeHire.name}_{doc.title.replace(/\s+/g, "")}
                          _수정본_v{nextVer}.pdf
                        </option>
                      </select>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() =>
                          submitSyntheticDocument(doc.id, chosenFile, false)
                        }
                      >
                        {doc.latestReceivedVersion > 0
                          ? "새 버전 제출"
                          : "예시 서류 제출"}
                      </button>

                      <details className="pb-scan-test">
                        <summary>보안 검사 예외 확인</summary>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            submitSyntheticDocument(
                              doc.id,
                              `손상된_${doc.title.replace(/\s+/g, "")}_v${nextVer}.bin`,
                              true,
                            )
                          }
                        >
                          보안 검사 실패 파일 제출
                        </button>
                      </details>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Administrative Checklist & Separate External Employment Contract */}
          <div className="pb-block pb-split">
            <div className="pb-split-head">
              <h2>행정 준비 &amp; 외부 전자근로계약</h2>
              <p>
                출입 카드·장비 확인과 외부 전자근로계약서 확인을 구분해
                관리해요.
              </p>
            </div>
            <div className="pb-hairline-list">
              {prepChecklistItems.map((item) => (
                <label
                  key={item.id}
                  className="pb-hairline-row pb-check-clickable"
                >
                  <input
                    type="checkbox"
                    checked={item.completed}
                    onChange={() => toggleChecklistItem(activeHire.id, item.id)}
                  />
                  <div>
                    <h3 className={item.completed ? "pb-check-done-text" : ""}>
                      {item.label}
                    </h3>
                    <p>
                      {item.completed
                        ? "준비 완료로 표시됨"
                        : "입사 전 확인 필요"}
                    </p>
                  </div>
                </label>
              ))}

              {externalContractItem && (
                <div className="pb-hairline-row pb-contract-row">
                  <span className="pb-row-index">계약</span>
                  <div className="pb-contract-body">
                    <div className="pb-doc-title-line">
                      <h3>{externalContractItem.label}</h3>
                      <span
                        className={`pill ${
                          externalContractItem.hrConfirmed
                            ? "pill-success"
                            : externalContractItem.contractVisited
                              ? "pill-warn"
                              : "pill-neutral"
                        }`}
                      >
                        {externalContractItem.hrConfirmed
                          ? "HR 체결 확인 완료"
                          : externalContractItem.contractVisited
                            ? "열람 완료 · HR 확인 대기"
                            : "열람 전"}
                      </span>
                    </div>
                    <p>
                      외부 전자근로계약 시스템에서 진행되며, 링크를 열람해도
                      인사 담당자의 최종 체결 확인 전에는 자동 완료되지
                      않습니다.
                    </p>
                    {!externalContractItem.hrConfirmed && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          visitExternalContract(
                            activeHire.id,
                            externalContractItem.id,
                          )
                        }
                      >
                        {externalContractItem.contractVisited
                          ? "외부 전자계약 링크 다시 확인"
                          : "외부 전자계약 링크 열람하기"}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Conditional Documents Accordion */}
          <details className="pb-accordion">
            <summary>
              <span>해당 시 제출하는 조건부 서류 보기</span>
              <span className="pill pill-neutral">
                {conditionalDocs.length + CONDITIONAL_GUIDE_ROWS.length}개 안내
              </span>
            </summary>
            <div className="pb-accordion-body">
              {conditionalDocs.map((doc) => {
                const nextVer = doc.latestReceivedVersion + 1;
                const chosenFile = getDocExampleFile(
                  doc.id,
                  doc.title,
                  nextVer,
                );
                return (
                  <div key={doc.id} className="pb-doc-row">
                    <div className="pb-doc-main">
                      <div className="pb-doc-title-line">
                        <h3>{doc.title}</h3>
                        <span className="pill pill-neutral">조건부</span>
                        <span
                          className={`pill ${docStatusBadgeClass(doc.reviewStatus)}`}
                        >
                          {docStatusLabel(doc.reviewStatus)}
                        </span>
                      </div>
                      <p className="pb-doc-guide">
                        {doc.triggerCondition
                          ? `대상: ${doc.triggerCondition} · `
                          : ""}
                        {doc.materialGuide}
                      </p>
                    </div>
                    <div className="pb-doc-actions">
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() =>
                          submitSyntheticDocument(doc.id, chosenFile, false)
                        }
                      >
                        예시 파일 제출
                      </button>
                    </div>
                  </div>
                );
              })}

              {CONDITIONAL_GUIDE_ROWS.map((row) => (
                <div key={row.title} className="pb-doc-row">
                  <div className="pb-doc-main">
                    <div className="pb-doc-title-line">
                      <h3>{row.title}</h3>
                      <span className="pill pill-neutral">해당 시 안내</span>
                    </div>
                    <p className="pb-doc-guide">
                      대상: {row.condition} · {row.guide}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </details>

          <div className="pb-step-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(2)}
            >
              ← 이전: 회사 및 팀 소개
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => advanceFromStep(3)}
            >
              다음: 첫 출근 안내 →
            </button>
          </div>
        </section>
      )}

      {/* STEP 4: First Day Guide & Expandable Schedule */}
      {currentStep === 4 && (
        <section className="pb-editorial-section">
          <div className="pb-section-header">
            <span className="pb-eyebrow">STEP 05 · 첫 출근 안내</span>
            <h1>첫 출근 날, 이렇게 시작해요</h1>
            <p>
              도착 시간과 장소, 오시는 길, 그리고 첫날 만날 분들과의 일정을 미리
              확인해 두세요.
            </p>
          </div>

          <div className="pb-split">
            <div className="pb-split-head">
              <h2>출근 기본 정보</h2>
              <p>
                궁금한 점이나 도착 시간 조정이 필요하면{" "}
                {activeHire.hrContactName}
                에게 편하게 연락해 주세요.
              </p>
            </div>
            <dl className="pb-fact-list">
              <div className="pb-fact-row">
                <dt>입사일</dt>
                <dd>{activeHire.startDate}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>출근 시간</dt>
                <dd>{config.firstDayTime}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>도착 장소</dt>
                <dd>{config.firstDayLocation}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>준비물</dt>
                <dd>{config.firstDayPrepItems}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>도착 시 맞이 담당</dt>
                <dd>{activeHire.hrContactName}</dd>
              </div>
            </dl>
          </div>

          {/* Directions */}
          <div className="pb-block pb-split">
            <div className="pb-split-head">
              <h2>오시는 길 안내</h2>
              <p>
                외부 지도 앱 없이도 건물 도착부터 리셉션 방문까지 바로 찾을 수
                있어요.
              </p>
            </div>
            <div className="pb-hairline-list">
              {config.firstDayDirections.map((stepText, idx) => (
                <div key={stepText} className="pb-hairline-row">
                  <span className="pb-row-index">0{idx + 1}</span>
                  <div>
                    <p>{stepText}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Expandable First-Day Schedule */}
          <div className="pb-block">
            <div className="pb-block-head">
              <h2>첫날 상세 타임라인</h2>
              <p>각 일정을 펼치면 진행 내용과 만나는 분을 확인할 수 있어요.</p>
            </div>
            <div className="pb-timeline-list">
              {config.firstDaySchedule.map((ev, idx) => {
                const matchedMember = config.teamMembers.find((m) =>
                  ev.personName.includes(m.name),
                );
                return (
                  <details
                    key={ev.id}
                    className="pb-timeline-item"
                    open={idx < 2}
                  >
                    <summary className="pb-timeline-summary">
                      <span className="pb-timeline-time">{ev.time}</span>
                      <div className="pb-timeline-title-wrap">
                        <strong>{ev.title}</strong>
                        <span>
                          {ev.place} · {ev.personName}
                        </span>
                      </div>
                      {matchedMember && (
                        <img
                          src={matchedMember.photo}
                          alt={matchedMember.name}
                          className="pb-timeline-avatar"
                        />
                      )}
                    </summary>
                    <ul className="pb-timeline-tasks">
                      {ev.tasks.map((task) => (
                        <li key={task}>{task}</li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
          </div>

          <div className="pb-step-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => goToStep(3)}
            >
              ← 이전: 입사 서류
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => advanceFromStep(4)}
            >
              다음: 환영 선물 및 완료 →
            </button>
          </div>
        </section>
      )}

      {/* STEP 5: Welcome Kit & Smooth Transition to Onboarding */}
      {currentStep === 5 && (
        <section className="pb-editorial-section">
          <div className="pb-section-header">
            <span className="pb-eyebrow">STEP 06 · 입사 전 준비 마무리</span>
            <h1>{firstName}님의 첫 출근을 기다리고 있어요</h1>
            <p>
              환영 선물 수령 방식을 선택하고, 지금까지의 입사 준비 현황을 확인한
              뒤 첫 출근 온보딩 여정으로 이어가 보세요.
            </p>
          </div>

          {/* Conditional Welcome Kit Showcase */}
          {config.welcomeKitEnabled && (
            <div className="pb-gift-showcase">
              <div className="pb-gift-visual">
                <img
                  src="/media/welcome-gift.png"
                  alt="한빛테크 신규 입사자 웰컴 키트"
                />
              </div>
              <div className="pb-gift-body">
                <span className="pb-eyebrow">WELCOME KIT</span>
                <h2>{config.welcomeKitTitle}</h2>
                <p>{config.welcomeKitDescription}</p>

                <div
                  className="pb-gift-choices"
                  role="radiogroup"
                  aria-label="환영 선물 수령 방식"
                >
                  <button
                    type="button"
                    className={`pb-choice-row ${activeHire.welcomeKitChoice === "office_pickup" ? "pb-choice-row-active" : ""}`}
                    onClick={() =>
                      selectWelcomeKit(activeHire.id, "office_pickup")
                    }
                  >
                    <div>
                      <strong>첫 출근 당일 1층 로비 현장 수령</strong>
                      <span>
                        도착 시 정민호 매니저가 출입증과 함께 바로 전달해
                        드려요.
                      </span>
                    </div>
                    <span className="pill pill-brand">
                      {activeHire.welcomeKitChoice === "office_pickup"
                        ? "선택됨"
                        : "선택"}
                    </span>
                  </button>

                  <button
                    type="button"
                    className={`pb-choice-row ${activeHire.welcomeKitChoice === "sample_delivery" ? "pb-choice-row-active" : ""}`}
                    onClick={() =>
                      selectWelcomeKit(activeHire.id, "sample_delivery")
                    }
                  >
                    <div>
                      <strong>사전 발송 안내 체험</strong>
                      <span>
                        실제 주소지나 개인 연락처는 입력·수집하지 않으며 발송
                        안내 흐름만 확인합니다.
                      </span>
                    </div>
                    <span className="pill pill-brand">
                      {activeHire.welcomeKitChoice === "sample_delivery"
                        ? "선택됨"
                        : "선택"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Honest Preboarding Summary */}
          <div className="pb-block pb-split">
            <div className="pb-split-head">
              <h2>준비 현황 최종 확인</h2>
              <p>
                제출한 서류는 담당자 검수 상태가 그대로 표시되며, 완료 후에도
                언제든 이전 단계로 돌아와 다시 확인할 수 있어요.
              </p>
            </div>
            <dl className="pb-fact-list">
              <div className="pb-fact-row">
                <dt>입사 제안 수락</dt>
                <dd>
                  {activeHire.offerAccepted ? (
                    <span className="pill pill-success">
                      수락 완료 ({activeHire.offerAcceptedAt})
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => goToStep(1)}
                    >
                      입사 제안 수락하러 가기
                    </button>
                  )}
                </dd>
              </div>
              <div className="pb-fact-row">
                <dt>필수 입사 서류</dt>
                <dd>
                  제출 {docSummary.coreSubmitted}/{docSummary.coreTotal}건 ·
                  승인 {docSummary.coreApproved}건 · 검수 대기{" "}
                  {docSummary.pendingReviewCount}건
                </dd>
              </div>
              <div className="pb-fact-row">
                <dt>외부 전자근로계약</dt>
                <dd>
                  {externalContractItem?.hrConfirmed
                    ? "HR 체결 확인 완료"
                    : externalContractItem?.contractVisited
                      ? "링크 열람 완료 · HR 확인 대기"
                      : "열람 전 (4단계에서 확인 가능)"}
                </dd>
              </div>
              {config.welcomeKitEnabled && (
                <div className="pb-fact-row">
                  <dt>환영 선물 수령</dt>
                  <dd>
                    {activeHire.welcomeKitChoice === "office_pickup"
                      ? "첫 출근 당일 1층 로비 현장 수령"
                      : activeHire.welcomeKitChoice === "sample_delivery"
                        ? "사전 발송 안내 체험 (실제 주소 미수집)"
                        : "아직 선택 전"}
                  </dd>
                </div>
              )}
            </dl>
          </div>

          <div className="pb-complete-cta-box">
            <div>
              <h2>첫 출근 온보딩으로 자연스럽게 이어가요</h2>
              <p>
                {activeHire.offerAccepted
                  ? "입사 전 준비를 마치면 온보딩 여정 지도와 2.5D 가상 오피스에서 우리 팀의 일하는 방식과 실무 OJT를 바로 체험할 수 있습니다."
                  : "온보딩 여정을 시작하려면 먼저 2단계 ‘입사 제안’에서 합류 수락을 완료해 주세요."}
              </p>
            </div>
            <div className="pb-complete-cta-actions">
              {!activeHire.offerAccepted && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void goToStep(1)}
                >
                  2단계 입사 제안 수락하러 가기
                </button>
              )}
              {!activeHire.preboardingFinished && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={!activeHire.offerAccepted}
                  onClick={() => void finishPreboarding(activeHire.id)}
                >
                  프리보딩 완료 저장
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                disabled={!activeHire.offerAccepted}
                onClick={() => void handleEnterOnboarding()}
              >
                첫 출근 · 나의 온보딩 여정 시작하기 →
              </button>
            </div>
          </div>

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

      {/* Video Modal */}
      {videoOpen && (
        <div
          className="pb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="합격 축하 영상"
          onClick={closeVideoModal}
        >
          <div
            className="pb-modal pb-modal-video"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pb-modal-head">
              <div>
                <span className="pb-eyebrow">{state.companyName}</span>
                <h3>{activeHire.name}님 합류를 진심으로 축하해요</h3>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={closeVideoModal}
              >
                닫기
              </button>
            </div>
            <video
              ref={videoRef}
              className="pb-video-player"
              src="/media/welcome-film.webm"
              controls
              autoPlay
              playsInline
            />
          </div>
        </div>
      )}

      {/* Team Member Detail Modal */}
      {selectedMember && (
        <div
          className="pb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label={`${selectedMember.name} 동료 상세`}
          onClick={() => setSelectedMember(null)}
        >
          <div className="pb-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pb-modal-head">
              <div className="pb-modal-person">
                <img
                  src={selectedMember.photo}
                  alt={selectedMember.name}
                  className="pb-modal-avatar"
                />
                <div>
                  <span className="pill pill-brand">
                    {selectedMember.relation}
                  </span>
                  <h3>
                    {selectedMember.name} · {selectedMember.level}
                  </h3>
                  <p>
                    {selectedMember.department} · {selectedMember.jobTitle}
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setSelectedMember(null)}
              >
                닫기
              </button>
            </div>

            <dl className="pb-fact-list">
              <div className="pb-fact-row">
                <dt>주요 담당 업무</dt>
                <dd>{selectedMember.workSummary}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>도움이 필요할 때</dt>
                <dd>{selectedMember.helpWhen}</dd>
              </div>
              <div className="pb-fact-row">
                <dt>첫 출근 만남 일정</dt>
                <dd>
                  {selectedMember.firstDayTime} · {selectedMember.firstDayPlace}
                </dd>
              </div>
            </dl>

            <div className="pb-modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setSelectedMember(null)}
              >
                닫기
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const spot = selectedMember.officeSpotId;
                  setSelectedMember(null);
                  navigate(`/employee/space?spot=${spot}`);
                }}
              >
                가상 오피스에서 자리 보기 →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Offer Dual Confirmation Modal */}
      {offerModalOpen && (
        <div
          className="pb-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="입사 제안 최종 수락 확인"
          onClick={() => setOfferModalOpen(false)}
        >
          <div
            className="pb-modal pb-modal-compact"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="pb-modal-head">
              <h3>입사 제안을 최종 수락할까요?</h3>
            </div>
            <p className="pb-modal-desc">
              확인자 성함 <strong>{confirmName.trim()}</strong>으로{" "}
              {state.companyName} {activeHire.department} (
              {activeHire.startDate} 입사 예정) 입사 제안 수락을 기록합니다. 이
              내역은 담당자 관리 화면에 즉시 반영되며, 외부 전자근로계약
              체결과는 별도로 관리됩니다.
            </p>
            <div className="pb-modal-foot">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setOfferModalOpen(false)}
              >
                다시 확인
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleConfirmOffer}
              >
                최종 수락 확정
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
