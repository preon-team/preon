import { StrictMode, useEffect, useRef, useState } from "react";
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

type Workspace = {
  theme: Theme;
  module: boolean;
  assignedSpace: boolean;
  learned: boolean;
  doc: DocState;
};
function fixture(theme: Theme): Workspace {
  return {
    theme,
    module: theme === "blue",
    assignedSpace: theme === "blue",
    learned: false,
    doc: "미제출",
  };
}
function App() {
  const [screen, setScreen] = useState(currentScreen);
  const [tenant, setTenant] = useState<Theme>("blue");
  const [data, setData] = useState({
    blue: fixture("blue"),
    green: fixture("green"),
  });
  const current = data[tenant];
  function patch(values: Partial<Workspace>) {
    setData((all) => ({ ...all, [tenant]: { ...all[tenant], ...values } }));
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
          <span>
            {gallery ? "Design System" : roles[role]} <b>/</b> {screen.name}
          </span>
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
              <small>{gallery ? "COMPONENT LIBRARY" : tenants[tenant]}</small>
              <h1 tabIndex={-1} ref={heading}>
                {screen.title}
              </h1>
            </div>
            <code>{gallery ? "ELI UI" : screen.id}</code>
          </div>
          {gallery ? (
            <Gallery />
          ) : role === "EM" ? (
            <Employee
              key={tenant + screen.id}
              id={screen.id}
              learned={current.learned}
              onLearn={() => patch({ learned: true })}
              doc={current.doc}
              onSubmit={() => patch({ doc: "검수 대기" })}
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
              doc={current.doc}
              review={(doc) => patch({ doc })}
              module={current.module}
              setModule={(module) => patch({ module })}
            />
          )}
        </div>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
