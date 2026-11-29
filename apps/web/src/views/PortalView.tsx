import { Link } from "react-router-dom";
import { GuideCharacter } from "../components/GuideCharacter";
import { IconArrowRight, IconOffice, IconUsers } from "../components/Icons";
import { isHireAssigned, summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";

export function PortalView() {
  const {
    state,
    activeHire,
    lastNotice,
    clearNotice,
    resetDemo,
    setActiveHire,
    setReviewerAccessMode,
  } = useDemo();

  return (
    <div className="portal-shell">
      <div className="portal-container">
        <header className="portal-header">
          <div className="portal-brand">
            <span className="brand-mark-biz" aria-hidden="true">
              P
            </span>
            <div>
              <strong>PreOn</strong>
              <span>Interactive Product Experience Portal</span>
            </div>
          </div>
          <span className="pill pill-info">
            로컬 체험 환경 · 예시 데이터 · 브라우저 저장
          </span>
        </header>

        {lastNotice && (
          <div
            className={`toast-banner ${lastNotice.ok ? "alert-success" : "alert-warn"}`}
            role="status"
          >
            <span>{lastNotice.message}</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={clearNotice}
            >
              닫기
            </button>
          </div>
        )}

        <section className="portal-hero">
          <h1>PreOn의 두 가지 독립 서비스를 체험해 보세요</h1>
          <p className="muted">
            입사자 전용 서비스(<strong>PreOn for Employee</strong>)와 기업
            관리자 전용 서비스(<strong>PreOn for Business</strong>)는 서로
            독립된 URL과 사용자 경험으로 분리되어 있으며, 같은 브라우저의 두
            탭에서 나란히 열면 배정·학습·서류 검수 상태가 실시간으로
            동기화됩니다.
          </p>
        </section>

        <div className="portal-cards-grid">
          <article className="portal-service-card portal-card-em">
            <div className="portal-card-head">
              <GuideCharacter mood="guiding" size={56} />
              <div>
                <span className="pill pill-success">Playful Learning</span>
                <h2>PreOn for Employee</h2>
              </div>
            </div>
            <p className="muted">
              신규 입사자를 위한 개인화 홈, 입사 전 준비, 시각적 온보딩 여정,
              상시 동행 PreOn Guide, 2.5D 가상 회사 탐험과 실무 OJT 경험을
              제공합니다.
            </p>
            <div className="portal-url-line">
              접속 경로: <code>/employee</code> (현재 프로필: {activeHire.name})
            </div>
            <div className="hero-actions" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" to="/employee">
                <IconOffice size={16} /> 입사자 서비스 열기{" "}
                <IconArrowRight size={15} />
              </Link>
              <a
                className="btn btn-secondary"
                href="/employee"
                target="_blank"
                rel="noreferrer"
              >
                새 탭에서 열기
              </a>
            </div>
          </article>

          <article className="portal-service-card portal-card-biz">
            <div className="portal-card-head">
              <div className="portal-biz-emblem" aria-hidden="true">
                <IconUsers size={28} />
              </div>
              <div>
                <span className="pill pill-brand">Professional SaaS</span>
                <h2>PreOn for Business</h2>
              </div>
            </div>
            <p className="muted">
              HR 담당자를 위한 우선순위 운영 대시보드, 입사자 여정 최초 배정,
              3포인터 서류 검수, AI 교육 콘텐츠 제작·승인·게시 분리 워크플로를
              제공합니다.
            </p>
            <div className="portal-url-line">
              접속 경로: <code>/admin</code> (워크스페이스: {state.companyName})
            </div>
            <div className="hero-actions" style={{ marginTop: 14 }}>
              <Link className="btn btn-primary" to="/admin">
                기업 관리자 서비스 열기 <IconArrowRight size={15} />
              </Link>
              <a
                className="btn btn-secondary"
                href="/admin"
                target="_blank"
                rel="noreferrer"
              >
                새 탭에서 열기
              </a>
            </div>
          </article>
        </div>

        <section className="portal-presenter-panel">
          <div className="card-header">
            <div>
              <h2>발표자 · 체험자 도구</h2>
              <p className="muted">
                일반 입사자·관리자 화면에서는 아래 제어 도구가 노출되지
                않습니다. 발표 준비나 초기 상태 복원이 필요할 때만 이 포털을
                사용하세요.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={resetDemo}
            >
              체험 데이터 초기 상태로 복원
            </button>
          </div>

          <div className="two-col-grid">
            <div className="sub-panel">
              <h3>입사자 서비스 체험 프로필 선택</h3>
              <p className="muted" style={{ marginBottom: 10 }}>
                <code>/employee</code> 진입 시 표시할 예시 입사자 계정을
                선택합니다.
              </p>
              <div className="hire-selector-pills">
                {state.hires.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    className={`btn btn-sm ${h.id === activeHire.id ? "btn-primary" : "btn-secondary"}`}
                    onClick={() => setActiveHire(h.id)}
                  >
                    {h.name}{" "}
                    {isHireAssigned(h)
                      ? `(v${h.assignedJourneyVersion} · ${summarizeProgress(h).percent}%)`
                      : "(미배정)"}
                  </button>
                ))}
              </div>
            </div>

            <div className="sub-panel">
              <h3>서류 검수 권한 경계 확인</h3>
              <p className="muted" style={{ marginBottom: 10 }}>
                비지정 관리자 접근 시 403 차단 동작을 확인할 수 있습니다.
              </p>
              <div className="hero-actions">
                <button
                  type="button"
                  className={`btn btn-sm ${
                    state.reviewerAccessMode === "assigned"
                      ? "btn-primary"
                      : "btn-secondary"
                  }`}
                  onClick={() => setReviewerAccessMode("assigned")}
                >
                  지정 검수자
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${
                    state.reviewerAccessMode === "unassigned"
                      ? "btn-danger"
                      : "btn-secondary"
                  }`}
                  onClick={() => setReviewerAccessMode("unassigned")}
                >
                  비지정 관리자 (403 차단)
                </button>
              </div>
            </div>
          </div>

          <div className="portal-transparency-box">
            <strong>투명성 안내 (체험 환경 경계)</strong>
            <p className="muted">
              본 환경은 제품 UX 검증과 발표 시연을 위해 구성된 로컬 체험
              버전입니다. 모든 기업·인물·서류 데이터는 예시 데이터이며 브라우저{" "}
              <code>localStorage</code>에만 저장됩니다. AI 초안 생성은 외부 AI
              API를 호출하지 않는 사전 구성된 로컬 응답이며, 역할 분리는 UI 및
              로컬 체험 경계 수준으로 실제 서버 인증·인가를 대체하지 않습니다.
              실제 고객 개인정보나 실서류를 입력하지 마세요.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
