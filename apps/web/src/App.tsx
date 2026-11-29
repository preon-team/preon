import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { HealthResponseSchema } from "@preon/shared";
import { DemoErrorBoundary } from "./components/DemoErrorBoundary";
import type { RoleMode } from "./demo/contracts";
import { isHireAssigned, summarizeProgress } from "./demo/helpers";
import { DemoProvider, useDemo } from "./demo/store";
import { AdminDashboardView } from "./views/AdminDashboardView";
import { AdminDocumentsView } from "./views/AdminDocumentsView";
import { AdminHiresView } from "./views/AdminHiresView";
import { AdminJourneyView } from "./views/AdminJourneyView";
import { AdminStudioView } from "./views/AdminStudioView";
import { EmployeeJourneyView } from "./views/EmployeeJourneyView";
import { EmployeeLearningView } from "./views/EmployeeLearningView";
import { EmployeePreboardingView } from "./views/EmployeePreboardingView";
import { EmployeeSpaceView } from "./views/EmployeeSpaceView";

const contractSample = HealthResponseSchema.parse({
  status: "ok",
  service: "preon-api",
  env: "local",
  timestamp: "2026-11-29T00:00:00.000Z",
});

const DEMO_CUE_STEPS = [
  { label: "1. AI 콘텐츠 제작", path: "/admin/studio", role: "CA" as RoleMode },
  {
    label: "2. 여정 편집·게시",
    path: "/admin/journey",
    role: "CA" as RoleMode,
  },
  { label: "3. 입사자 배정", path: "/admin/hires", role: "CA" as RoleMode },
  {
    label: "4. 준비·서류 제출",
    path: "/employee/preboarding",
    role: "EM" as RoleMode,
  },
  {
    label: "5. 2.5D·Guide·OJT",
    path: "/employee/space",
    role: "EM" as RoleMode,
  },
  {
    label: "6. HR 서류 검수",
    path: "/admin/documents",
    role: "CA" as RoleMode,
  },
  {
    label: "7. HR 결과 대시보드",
    path: "/admin",
    role: "CA" as RoleMode,
  },
];

function DemoShell() {
  const { state, activeHire, lastNotice, clearNotice, resetDemo } = useDemo();
  const location = useLocation();
  const navigate = useNavigate();
  const [guideOpen, setGuideOpen] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth > 980 : true,
  );

  const prevPathRef = useRef(location.pathname);
  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      clearNotice();
    }
  }, [location.pathname, clearNotice]);

  const role: RoleMode = location.pathname.startsWith("/employee")
    ? "EM"
    : "CA";
  const prog = summarizeProgress(activeHire);
  const hireBadgeText = isHireAssigned(activeHire)
    ? `${activeHire.name.replace(" (합성)", "")} ${prog.percent}%`
    : `${activeHire.name.replace(" (합성)", "")} 미배정`;

  const navItems =
    role === "CA"
      ? [
          { path: "/admin", label: "운영 대시보드" },
          { path: "/admin/studio", label: "AI 제작 · OJT 28" },
          { path: "/admin/journey", label: "여정 편집 · 게시" },
          { path: "/admin/hires", label: "입사자 · 배정 · 결과" },
          { path: "/admin/documents", label: "서류 검수 데스크" },
        ]
      : [
          { path: "/employee", label: "내 온보딩 여정" },
          { path: "/employee/preboarding", label: "입사 준비 · 서류" },
          { path: "/employee/space", label: "2.5D 가상 회사 · Guide" },
        ];

  return (
    <div className="app-frame" data-role={role}>
      <header className="topbar">
        <div className="topbar-left">
          <Link to="/admin" className="brand-mark">
            <span className="brand-dot" aria-hidden="true" />
            PreOn
          </Link>
          <span
            className="pill pill-info"
            title={`공유 계약 스키마 검증: @preon/shared (${contractSample.status})`}
          >
            합성 데모 · 브라우저 저장 · 모의 AI
          </span>
          <span className="muted hide-mobile">{state.companyName}</span>
        </div>

        <div className="topbar-right">
          <div
            className="role-switcher"
            role="group"
            aria-label="시연 역할 전환"
          >
            <button
              type="button"
              className={`btn btn-sm ${role === "CA" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => navigate("/admin")}
            >
              HR 관리자
            </button>
            <button
              type="button"
              className={`btn btn-sm ${role === "EM" ? "btn-primary" : "btn-secondary"}`}
              onClick={() => navigate("/employee")}
            >
              입사자 ({hireBadgeText})
            </button>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setGuideOpen((v) => !v)}
          >
            {guideOpen ? "시연 가이드 숨기기" : "시연 가이드"}
          </button>

          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={resetDemo}
          >
            데모 초기화
          </button>
        </div>
      </header>

      {guideOpen && (
        <div className="cue-strip" aria-label="발표 시연 흐름 바로가기">
          <span className="cue-title">통합 시연 순서:</span>
          <div className="cue-links">
            {DEMO_CUE_STEPS.map((step) => (
              <button
                key={step.path}
                type="button"
                className={`cue-pill ${location.pathname === step.path ? "cue-pill-active" : ""}`}
                onClick={() => navigate(step.path)}
              >
                {step.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="workspace-grid">
        <aside className="sidebar" aria-label="주요 메뉴">
          <p className="sidebar-heading">
            {role === "CA" ? "HR 관리자 메뉴" : `${activeHire.name} 메뉴`}
          </p>
          <nav className="sidebar-nav">
            {navItems.map((item) => {
              const active =
                item.path === "/admin" || item.path === "/employee"
                  ? location.pathname === item.path
                  : location.pathname.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`nav-link ${active ? "nav-link-active" : ""}`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="sidebar-boundary">
            <strong>데이터·백엔드 경계</strong>
            <p>
              실제 서버·결제·운영 DB·외부 AI API를 호출하지 않는 로컬 합성 시연
              목업입니다. 새로고침 시 브라우저에 상태가 보존됩니다.
            </p>
          </div>
        </aside>

        <main className="main-content">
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

          <Routes>
            <Route path="/" element={<Navigate to="/admin" replace />} />
            <Route path="/admin" element={<AdminDashboardView />} />
            <Route path="/admin/studio" element={<AdminStudioView />} />
            <Route path="/admin/journey" element={<AdminJourneyView />} />
            <Route path="/admin/hires" element={<AdminHiresView />} />
            <Route path="/admin/documents" element={<AdminDocumentsView />} />
            <Route path="/employee" element={<EmployeeJourneyView />} />
            <Route
              path="/employee/preboarding"
              element={<EmployeePreboardingView />}
            />
            <Route path="/employee/space" element={<EmployeeSpaceView />} />
            <Route
              path="/employee/learn/:activityId"
              element={<EmployeeLearningView />}
            />
            <Route path="*" element={<Navigate to="/admin" replace />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}

export function App() {
  return (
    <DemoErrorBoundary>
      <DemoProvider>
        <DemoShell />
      </DemoProvider>
    </DemoErrorBoundary>
  );
}
