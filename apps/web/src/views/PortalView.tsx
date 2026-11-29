import { Link, useNavigate } from "react-router-dom";
import { GuideCharacter } from "../components/GuideCharacter";
import { IconArrowRight, IconOffice, IconUsers } from "../components/Icons";
import { isHireAssigned, summarizeProgress } from "../demo/helpers";
import { useDemo } from "../demo/store";

const PRESENTER_SCENARIOS = [
  {
    hireId: "hire-jimin",
    tag: "추천 · 5분 발표 시작점",
    title: "합격 직후 프리보딩부터 시작 (강지우)",
    desc: "풀블리드 환영 Hero → 축하 영상 → 입사 제안 수락 → 팀원 4인 → 첫 출근 → 온보딩 여정 & 가상 오피스까지 매끄럽게 이어집니다.",
    targetPath: "/employee",
  },
  {
    hireId: "hire-seoyeon",
    tag: "온보딩 진행 중 (33%)",
    title: "여정 지도 · 2.5D 오피스 · OJT 시연 (김서연)",
    desc: "프리보딩을 마친 입사자 시점으로 일러스트 여정 지도, 2.5D 가상 오피스, OJT-01 메신저 미션을 바로 보여줍니다.",
    targetPath: "/employee/journey",
  },
  {
    hireId: "hire-minsu",
    tag: "HR 배정 연동용 (미배정)",
    title: "미배정 입사자 · HR 최초 배정 검증 (최민수)",
    desc: "Business에서 여정 v2 게시 후 미배정 입사자에게 최초 배정하고 기존 스냅샷 보존 정책을 확인할 때 사용합니다.",
    targetPath: "/admin/hires",
  },
] as const;

export function PortalView() {
  const {
    state,
    activeHire,
    lastNotice,
    corruptedPendingRecovery,
    recoverCorruptedStorage,
    clearNotice,
    resetDemo,
    setActiveHire,
    setReviewerAccessMode,
  } = useDemo();
  const navigate = useNavigate();

  async function launchScenario(hireId: string, path: string) {
    const res = await setActiveHire(hireId);
    if (res.ok) {
      navigate(path);
    }
  }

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
              <span>Interactive Product Experience Portal · v3</span>
            </div>
          </div>
          <span className="pill pill-info">
            로컬 체험 환경 · 예시 데이터 · 브라우저 저장
          </span>
        </header>

        {corruptedPendingRecovery && (
          <div className="toast-banner alert-warn" role="alert">
            <span>
              손상된 저장 데이터가 원본 그대로 보관되어 있습니다. 원본을
              백업하고 기본 상태로 복구할까요?
            </span>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => void recoverCorruptedStorage()}
            >
              원본 백업 후 기본 상태로 복구
            </button>
          </div>
        )}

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
            독립된 URL과 디자인 언어로 분리되어 있으며, 같은 브라우저의 두
            탭에서 나란히 열면 프리보딩 설정·입사 제안·서류 검수·학습 진도가
            실시간으로 동기화됩니다.
          </p>
        </section>

        <div className="portal-cards-grid">
          <article className="portal-service-card portal-card-em">
            <div className="portal-card-head">
              <GuideCharacter mood="guiding" size={56} />
              <div>
                <span className="pill pill-success">
                  Editorial Preboarding + 2.5D Learning
                </span>
                <h2>PreOn for Employee</h2>
              </div>
            </div>
            <p className="muted">
              합격 직후 풀블리드 6단계 프리보딩, 일러스트 온보딩 여정 지도, 상시
              동행 PreOn Guide, 세미 포토리얼 2.5D 가상 오피스, 실무 메신저
              OJT를 하나의 연속된 입사자 경험으로 제공합니다.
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
                <span className="pill pill-brand">Professional HR SaaS</span>
                <h2>PreOn for Business</h2>
              </div>
            </div>
            <p className="muted">
              HR 담당자를 위한 운영 대시보드, 프리보딩 환영 문구·첫 출근 일정
              실시간 설정, 입사자 여정 최초 배정, 3포인터 서류 검수, AI 교육
              스튜디오(초안·승인·게시 분리)를 제공합니다.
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

        {/* 1-Click Presentation Scenario Starters */}
        <section className="portal-presenter-panel">
          <div className="card-header">
            <div>
              <h2>발표자 · 체험자 빠른 시작 프리셋</h2>
              <p className="muted">
                일반 입사자·관리자 서비스 화면에는 아래 발표 제어 도구가
                노출되지 않습니다. 5분 발표 시연이나 상태 초기화 시 이 포털을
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

          <div className="portal-scenario-grid">
            {PRESENTER_SCENARIOS.map((sc) => (
              <button
                key={sc.hireId}
                type="button"
                className="portal-scenario-card"
                onClick={() => launchScenario(sc.hireId, sc.targetPath)}
              >
                <span className="pill pill-brand">{sc.tag}</span>
                <strong>{sc.title}</strong>
                <p>{sc.desc}</p>
                <span className="em-portal-link">바로 시작하기 →</span>
              </button>
            ))}
          </div>

          <div className="two-col-grid" style={{ marginTop: 16 }}>
            <div className="sub-panel">
              <h3>입사자 프로필 직접 전환</h3>
              <p className="muted" style={{ marginBottom: 10 }}>
                <code>/employee</code> 진입 시 활성화할 입사자 계정을 고릅니다.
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
                    {h.onboardingPhase === "preboarding" &&
                    !h.preboardingFinished
                      ? "(프리보딩)"
                      : isHireAssigned(h)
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

          <div className="portal-cue-card">
            <strong>5분 발표 추천 시연 순서</strong>
            <ol>
              <li>
                <strong>0:00~1:15 · 프리보딩 첫인상</strong> — 강지우 프로필로{" "}
                <code>/employee</code> 진입 → 풀블리드 환영 Hero &amp; 축하 영상
                → 입사 제안 수락 → 팀원 4인·첫 출근 일정 → 웰컴 키트
              </li>
              <li>
                <strong>1:15~2:15 · 온보딩 여정 지도</strong> — ‘온보딩 여정
                시작하기’ → 일러스트 여정 지도에서 Day 1~Month 1 배정 노드 확인
              </li>
              <li>
                <strong>2:15~3:45 · 2.5D 가상 오피스 &amp; OJT</strong> — 세미
                포토리얼 오피스 복도 이동 → PreOn Guide 동행 동의 → 박도현 사수
                프로젝트룸 → OJT-01 실무 메신저 완료
              </li>
              <li>
                <strong>3:45~5:00 · HR 실시간 운영 연동</strong> — 새 탭{" "}
                <code>/admin</code> → 프리보딩 문구 수정 즉시 반영 · 서류 검수 ·
                AI 스튜디오(초안→승인→게시) · 입사자 진도 확인
              </li>
            </ol>
          </div>

          <div className="portal-transparency-box">
            <strong>투명성 안내 (체험 환경 경계)</strong>
            <p className="muted">
              본 환경은 고객 검증과 발표 시연을 위한 로컬 체험 버전입니다. 모든
              기업·인물·서류 데이터는 예시 데이터이며 브라우저{" "}
              <code>localStorage</code>에만 저장됩니다. 다중 탭 동시 저장 보호를
              위해 Web Locks API 지원 브라우저(최신 Chrome · localhost)를
              요구하며 미지원 환경에서는 데이터 손실 방지를 위해 저장이
              차단됩니다. AI 초안 생성은 외부 AI API를 호출하지 않는 사전 구성된
              로컬 응답이며, 실제 근로계약 체결·배송·이메일 발송·서버 인증을
              수행하지 않습니다. 실제 개인정보나 실서류를 입력하지 마세요.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
