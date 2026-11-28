import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { NavigationDrawer } from "./components/ui/navigation-drawer";
import { TextField } from "./components/ui/text-field";
import { Modal } from "./components/ui/modal";
import { Badge } from "./components/ui/badge";
import { ProgressIndicator } from "./components/ui/progress-indicator";
import { walls, stops, point, path } from "./map";
import "./style.css";

const cells = Array.from({ length: 36 }, (_, i) => i);
const companies = ["솔숲", "물결"];
function Sprite({ cell, guide }) {
  const [x, y] = point(cell);
  return (
    <g
      className="sprite"
      data-sprite={guide ? "guide" : "employee"}
      data-cell={cell}
      style={{
        transform: "translate(" + (x + (guide ? 9 : -6)) + "px," + y + "px)",
      }}
      aria-hidden="true"
    >
      <ellipse cy="3" rx="7" ry="3" fill="#38635855" />
      <rect
        x="-5"
        y="-13"
        width="10"
        height="15"
        rx="4"
        fill={guide ? "#c67a27" : "#294858"}
      />
      <circle cy="-16" r="5" fill={guide ? "#ffe3a6" : "#edbe99"} />
    </g>
  );
}
function Lab({ brand, setBrand }) {
  const [space, enable] = useState(true),
    [view, show] = useState("office"),
    [pos, move] = useState(0),
    [guide, guideTo] = useState(0);
  const [walking, walk] = useState(false),
    [dialog, ask] = useState(""),
    [note, say] = useState("목적지를 선택하세요."),
    [name, rename] = useState("");
  const key = "preon-study-v1-" + brand;
  const [done, finish] = useState(() => localStorage.getItem(key) === "done");
  const timer = useRef(null);
  useEffect(() => () => clearInterval(timer.current), []);
  function stop() {
    clearInterval(timer.current);
    walk(false);
  }
  function travel(to, escort = false) {
    stop();
    const steps = path(pos, to);
    if (!steps.length) {
      say(walls.has(to) ? "장애물입니다." : "이미 도착했습니다.");
      return;
    }
    walk(true);
    say(escort ? "Guide와 동행 중" : "이동 중");
    const approach = escort ? path(guide, pos) : [];
    timer.current = setInterval(() => {
      if (approach.length) {
        guideTo(approach.shift());
        return;
      }
      const next = steps.shift();
      move(next);
      if (escort) guideTo(next);
      if (!steps.length) {
        stop();
        say((stops[to] || "목적지") + " 도착");
      }
    }, 140);
  }
  function navigate(v) {
    stop();
    show(v);
  }
  function complete() {
    localStorage.setItem(key, "done");
    finish(true);
    ask("");
    say("환영 교육을 완료했습니다.");
  }
  return (
    <main data-brand={brand}>
      <aside>
        <header>
          <svg
            width="34"
            height="34"
            viewBox="0 0 32 32"
            aria-label={companies[brand] + " 로고"}
            role="img"
          >
            {brand ? (
              <path d="M2 18 Q10 4 17 15 T31 11 V24 Q22 31 15 22 T2 26Z" />
            ) : (
              <path d="M16 1 29 23H20V30H12V23H3Z" />
            )}
          </svg>
          <strong>{companies[brand]}</strong>
        </header>
        <NavigationDrawer aria-label="관리자 메뉴">
          <button onClick={() => navigate("journey")}>여정 지도</button>
          <button disabled={!space} onClick={() => navigate("office")}>
            가상 회사
          </button>
        </NavigationDrawer>
        <label>
          가상 기업{" "}
          <select
            value={brand}
            onChange={(e) => setBrand(Number(e.target.value))}
          >
            {companies.map((n, i) => (
              <option key={n} value={i}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </aside>
      <article>
        <h1>{view === "office" ? "가상 회사" : "여정 지도"}</h1>
        <div className="summary">
          <strong>환영 교육</strong>
          <Badge type={done ? "success" : "neutral"}>
            {done ? "완료" : "미완료"}
          </Badge>
        </div>
        <ProgressIndicator
          aria-label="환영 교육 진행률"
          progress={done ? 100 : 0}
        />
        <label>
          <input
            type="checkbox"
            checked={space}
            onChange={(e) => {
              enable(e.target.checked);
              navigate(e.target.checked ? "office" : "journey");
            }}
          />{" "}
          공간 사용
        </label>
        {view === "office" && space ? (
          <>
            <svg
              className="floor"
              viewBox="0 0 470 270"
              aria-label="가상 회사 평면도"
            >
              {cells.map((i) => {
                const [x, y] = point(i);
                return (
                  <g key={i} data-tile={i} onClick={() => travel(i)}>
                    <path
                      d={`M${x - 34} ${y}l34 -17 34 17 -34 17Z`}
                      fill={
                        walls.has(i) ? "#849a97" : i % 2 ? "#cce0cd" : "#d8e9dc"
                      }
                      stroke="#eef6ed"
                    />
                    {walls.has(i) && (
                      <g transform={`translate(${x} ${y})`}>
                        <path d="m-17 -12 14 -7 20 9 -14 7Z" fill="#d6b68d" />
                        <path d="m-17 -12 20 9v9l-20 -9Z" fill="#967e67" />
                        <path d="m3 -3 14 -7v9L3 6Z" fill="#ad9372" />
                        <rect
                          x="-5"
                          y="-27"
                          width="13"
                          height="12"
                          rx="2"
                          fill="#486269"
                        />
                      </g>
                    )}
                    {i === 5 && (
                      <g transform={`translate(${x} ${y - 5})`}>
                        <rect
                          x="-6"
                          y="-14"
                          width="12"
                          height="15"
                          rx="4"
                          fill="#755c87"
                        />
                        <circle cy="-18" r="5" fill="#dfb794" />
                      </g>
                    )}
                    {i === 35 && (
                      <g transform={`translate(${x} ${y - 4})`}>
                        <path
                          d="M-11 3v-22h22V3M-10 -5h20"
                          stroke="#77634d"
                          fill="#f2dfb4"
                          strokeWidth="3"
                        />
                        <path d="M-6 -14H6m-12 4h8" stroke="#927858" />
                      </g>
                    )}
                  </g>
                );
              })}
              <Sprite cell={pos} />
              <Sprite cell={guide} guide />
            </svg>
            <div className="actions">
              {Object.entries(stops).map(([id, label]) => (
                <button key={id} onClick={() => travel(Number(id))}>
                  {label} 이동
                </button>
              ))}
              <button onClick={() => ask("guide")}>Guide 동행 요청</button>
              <button
                disabled={!walking}
                onClick={() => {
                  stop();
                  say("이동 중단");
                }}
              >
                이동 중단
              </button>
              {stops[pos] && !walking && (
                <button onClick={() => ask(pos === 5 ? "npc" : "learn")}>
                  {pos === 5 ? "동료와 대화" : "게시판 열기"}
                </button>
              )}
            </div>
          </>
        ) : (
          <button onClick={() => ask("learn")}>
            일반 화면에서 환영 교육 열기
          </button>
        )}
        <p role="status">{note}</p>
        <TextField
          label="가상 입사자 메모"
          value={name}
          onChange={(e) => rename(e.target.value)}
        />
        {dialog && (
          <Modal
            title={
              {
                guide: "게시판까지 함께 갈까요?",
                learn: "환영 교육",
                npc: "동료 안내",
              }[dialog]
            }
            message={
              {
                guide:
                  "동행 중 언제든 중단하거나 다른 목적지를 선택할 수 있습니다.",
                learn: "첫날에는 동료에게 인사하고 교육 게시판을 확인하세요.",
                npc: "환영합니다. 교육 자료는 게시판에 있습니다.",
              }[dialog]
            }
            positiveAction={
              { guide: "동행 시작", learn: "학습 확인", npc: "확인" }[dialog]
            }
            secondaryAction="취소"
            onOpenChange={(open) => {
              if (!open) ask("");
            }}
            onPositiveAction={() => {
              if (dialog === "guide") travel(35, true);
              if (dialog === "learn") complete();
              ask("");
            }}
          />
        )}
      </article>
    </main>
  );
}
function App() {
  const [brand, setBrand] = useState(0);
  return <Lab key={brand} brand={brand} setBrand={setBrand} />;
}
createRoot(document.getElementById("root")).render(<App />);
