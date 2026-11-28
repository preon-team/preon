import { lazy, StrictMode, Suspense, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import {
  currentScreen,
  go,
  roles,
  screens,
  tenants,
  type Role,
  type Theme,
} from "./catalog";
import { Employee, type DocState } from "./Employee";
import { Admin } from "./Admin";
import { Gallery } from "./Gallery";
import { Icon } from "./shared";
import "./tokens.css";
import "./preview.css";
import "./concept.css";

type Workspace = {
  theme: Theme;
  module: boolean;
  assignedSpace: boolean;
  learned: boolean;
  states: DocState[];
};
function fixture(theme: Theme): Workspace {
  return {
    theme:
      previewParams.has("specimen") && theme === initialTenant
        ? previewParams.get("palette") === "green"
          ? "green"
          : "blue"
        : theme,
    module: theme === "blue",
    assignedSpace: theme === "blue",
    learned: false,
    states: ["미제출", "보완 요청", "승인", "검수 대기", "승인"],
  };
}
const previewParams = new URLSearchParams(location.search);
const initialTenant =
  previewParams.get("tenant") === "green" ? "green" : "blue";
function App() {
  const [screen, setScreen] = useState(currentScreen);
  const [tenant, setTenant] = useState<Theme>(initialTenant);
  const [data, setData] = useState({
    blue: fixture("blue"),
    green: fixture("green"),
  });
  const current = data[tenant];
  function patch(values: Partial<Workspace>) {
    setData((all) => ({ ...all, [tenant]: { ...all[tenant], ...values } }));
  }
  function changeDocument(index: number, state: DocState) {
    setData((all) => ({
      ...all,
      [tenant]: {
        ...all[tenant],
        states: all[tenant].states.map((s, i) => (i === index ? state : s)),
      },
    }));
  }
  const role: Role =
    screen.id === "gallery" ? "EM" : (screen.id.slice(0, 2) as Role);
  const gallery = screen.id === "gallery";
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    function change() {
      setScreen(currentScreen());
      requestAnimationFrame(() => {
        heading.current?.focus();
        window.scrollTo(0, 0);
      });
    }
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = screen.title + " · PreOn";
  }, [screen]);
  return (
    <div
      className="app"
      data-specimen={new URLSearchParams(location.search).has("specimen")}
      data-role={gallery ? "gallery" : role}
      data-theme={current.theme}
    >
      <a
        className="skip"
        href="#content"
        onClick={(e) => {
          e.preventDefault();
          heading.current?.focus();
        }}
      >
        본문으로 이동
      </a>
      <aside>
        <a className="logo" href="#EM-03" aria-label="PreOn 첫 화면">
          <span className="mark">P</span>PreOn
        </a>
        <nav aria-label="화면">
          {screens
            .filter(
              (s) =>
                s.id.startsWith(role) &&
                !gallery &&
                (s.id !== "EM-05" || current.assignedSpace),
            )
            .map((s) => (
              <a
                key={s.id}
                href={"#" + s.id}
                aria-current={screen.id === s.id ? "page" : undefined}
              >
                <Icon name={s.icon} />
                {s.name}
              </a>
            ))}
          <a href="#gallery" aria-current={gallery ? "page" : undefined}>
            <Icon name="palette" />
            디자인 갤러리
          </a>
        </nav>
        <div className="asideFoot">PreOn · 디자인 미리보기</div>
      </aside>
      <main id="content">
        <header className="top">
          <strong>디자인 리뷰</strong>
          <code>{gallery ? "ELI UI" : screen.id}</code>
          <label className="vertical rolePick">
            역할 미리보기
            <select
              value={gallery ? "gallery" : role}
              onChange={(e) =>
                go(screens.find((s) => s.id.startsWith(e.target.value))!.id)
              }
            >
              {Object.entries(roles).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
              <option value="gallery">Design System</option>
            </select>
          </label>
          <label>
            기업{" "}
            <select
              aria-label="기업"
              value={tenant}
              onChange={(e) => setTenant(e.target.value as Theme)}
            >
              {Object.entries(tenants).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </header>
        <div className="canvas">
          <div className="heading">
            <div>
              <small>
                {gallery
                  ? "COMPONENT LIBRARY"
                  : screen.id === "PA-01"
                    ? "플랫폼 운영 · 전체 기업"
                    : tenants[tenant]}
              </small>
              <h1 tabIndex={-1} ref={heading}>
                {screen.title}
              </h1>
            </div>
          </div>
          {gallery ? (
            <Gallery tenant={tenant} theme={current.theme} />
          ) : role === "EM" ? (
            <Employee
              key={tenant + screen.id}
              id={screen.id}
              learned={current.learned}
              onLearn={() => patch({ learned: true })}
              doc={current.states[0]}
              states={current.states}
              change={changeDocument}
              space={current.assignedSpace}
            />
          ) : (
            <Admin
              key={tenant + screen.id}
              id={screen.id}
              tenant={tenant}
              selectTenant={setTenant}
              theme={current.theme}
              setTheme={(theme) => patch({ theme })}
              states={current.states}
              change={changeDocument}
              module={current.module}
              setModule={(module) => patch({ module })}
            />
          )}
        </div>
      </main>
    </div>
  );
}
const ExperiencePreview = lazy(() =>
  import("./experience/ExperiencePreview").then(({ ExperiencePreview }) => ({
    default: ExperiencePreview,
  })),
);
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={<p role="status">미리보기를 여는 중이에요.</p>}>
      {previewParams.get("preview") === "experience" ? (
        <ExperiencePreview />
      ) : (
        <App />
      )}
    </Suspense>
  </StrictMode>,
);
