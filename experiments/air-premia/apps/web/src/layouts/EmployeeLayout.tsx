import { useEffect, useRef } from "react";
import { Link, Outlet, useLocation } from "react-router-dom";
import { GuideProvider, useGuide } from "../components/GuideContext";
import {
  IconBook,
  IconChecklist,
  IconJourney,
  IconOffice,
  IconUser,
} from "../components/Icons";
import { PreOnGuide } from "../components/PreOnGuide";
import { useDemo } from "../demo/store";
import { SpaceLocationBar } from "../components/SpaceLocationBar";
import { AirOjtLogo } from "../ojt/AirOjtBrand";
import { opensOjtPractice } from "../ojt/integration";

const EMPLOYEE_NAV = [
  {
    path: "/employee/preboarding",
    label: "입사 전 안내",
    exact: false,
    Icon: IconChecklist,
  },
  {
    path: "/employee/journey",
    label: "온보딩 여정",
    exact: false,
    Icon: IconJourney,
  },
  {
    path: "/employee/space",
    label: "가상 근무공간",
    exact: false,
    Icon: IconOffice,
  },
  {
    path: "/employee/profile",
    label: "내 정보",
    exact: false,
    Icon: IconUser,
  },
];

function EmployeeShellInner() {
  const { preboardingBridge } = useGuide();
  const {
    state,
    activeHire,
    lastNotice,
    corruptedPendingRecovery,
    recoverCorruptedStorage,
    clearNotice,
  } = useDemo();
  const location = useLocation();
  const prevPathRef = useRef(location.pathname);

  useEffect(() => {
    if (prevPathRef.current !== location.pathname) {
      prevPathRef.current = location.pathname;
      clearNotice();
    }
  }, [location.pathname, clearNotice]);

  useEffect(() => {
    if (!lastNotice?.ok) return;
    const timer = window.setTimeout(clearNotice, 3000);
    return () => window.clearTimeout(timer);
  }, [lastNotice, clearNotice]);

  const pagePath = location.pathname.replace(/\/$/, "");
  const isAirOjt =
    pagePath === "/employee/ojt" ||
    activeHire.assignedActivities.some(
      (activity) =>
        pagePath === `/employee/learn/${activity.id}` &&
        opensOjtPractice(
          activity,
          state.contents.find((item) => item.id === activity.contentId),
        ),
    );
  const employeeNav =
    activeHire.onboardingPhase === "onboarding"
      ? [
          ...EMPLOYEE_NAV,
          {
            path: "/employee/ojt",
            label: "내 OJT",
            exact: true,
            Icon: IconBook,
          },
        ]
      : EMPLOYEE_NAV;
  const initials = activeHire.name.slice(0, 1);
  const isPreboardingFocus = activeHire.onboardingPhase === "preboarding" &&
    (pagePath === "/employee/preboarding" || pagePath === "/employee");
  const isWelcomeStep =
    (location.pathname === "/employee/preboarding" ||
      (location.pathname === "/employee" &&
        activeHire.onboardingPhase === "preboarding")) &&
    (preboardingBridge?.step ?? activeHire.preboardingStep) === 0;
  const isFullscreenSpace =
    location.pathname.startsWith("/employee/space") && activeHire.spaceEnabled;
  const isFullBleedRoute =
    location.pathname === "/employee/preboarding" ||
    location.pathname.startsWith("/employee/space") ||
    location.pathname === "/employee/journey" ||
    (location.pathname === "/employee" &&
      activeHire.onboardingPhase === "preboarding");

  return (
    <div className={`em-shell ${isPreboardingFocus ? "em-shell-immersive" : ""}`} data-role="EM">
      {!isPreboardingFocus && <header className="em-header">
        <div className="em-header-inner">
          <div className="em-brand-group">
            <Link
              to="/"
              className="em-brand"
              aria-label="에어프레미아 · 이용자 및 관리자 선택"
            >
              <AirOjtLogo />
            </Link>
          </div>

          <nav className="em-top-nav" aria-label="입사자 주요 메뉴">
            {employeeNav.map(({ path, label, exact, Icon }) => {
              const active = exact
                ? location.pathname === path
                : location.pathname.startsWith(path);
              return (
                <Link
                  key={path}
                  to={path}
                  className={`em-nav-item ${active ? "em-nav-item-active" : ""}`}
                >
                  <Icon size={16} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          <Link to="/employee/profile" className="em-user-pill">
            <span className="em-avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="em-user-meta">
              <strong>{activeHire.name}</strong>
              <span>{activeHire.department}</span>
            </span>
          </Link>
        </div>
      </header>}

      <main
        className={`em-main ${isFullBleedRoute ? "em-main-wide" : ""} ${
          isWelcomeStep ? "em-main-welcome" : ""
        } ${isFullscreenSpace ? "em-main-fullscreen" : ""}`}
      >
        {corruptedPendingRecovery && (
          <div className="em-toast-wrap">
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
          </div>
        )}
        {lastNotice && (
          <div className="em-toast-wrap">
            <div
              className={`toast-banner ${lastNotice.ok ? "alert-success" : "alert-warn"}`}
              role="status"
            >
              <span>{lastNotice.message}</span>
              {!lastNotice.ok && <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={clearNotice}
              >
                닫기
              </button>}
            </div>
          </div>
        )}
        {location.pathname.startsWith("/employee/space") ? (
          <>
            <SpaceLocationBar />
            <div className="air-space-content">
              <Outlet />
            </div>
          </>
        ) : (
          <Outlet />
        )}
      </main>

      <nav className="em-bottom-nav" aria-label="모바일 하단 메뉴">
        {employeeNav.map(({ path, label, exact, Icon }) => {
          const active = exact
            ? location.pathname === path
            : location.pathname.startsWith(path);
          return (
            <Link
              key={path}
              to={path}
              className={`em-bottom-item ${active ? "em-bottom-item-active" : ""}`}
            >
              <Icon size={19} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>

      {!isAirOjt && location.pathname !== "/employee/space/airport" && (
        <PreOnGuide />
      )}
    </div>
  );
}

export function EmployeeLayout() {
  return (
    <GuideProvider>
      <EmployeeShellInner />
    </GuideProvider>
  );
}
