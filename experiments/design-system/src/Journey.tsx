import { useState } from "react";
import { Action, Section } from "./shared";
import { ProgressIndicator } from "./components/ui/progress-indicator";
import { Guide, Studio } from "./Studio";
import { go, type ScreenId } from "./catalog";
import type { DocState } from "./Employee";

type Stop = {
  name: string;
  state: string;
  required: boolean;
  target?: ScreenId;
  note: string;
};
export function Journey({
  learned,
  doc,
  space,
}: {
  learned: boolean;
  doc: DocState;
  space: boolean;
}) {
  const [list, setList] = useState(false);
  const stops: Stop[] = [
    {
      name: "첫 인사",
      state: "완료",
      required: true,
      note: "오리엔테이션 참석 확인",
    },
    {
      name: "팀의 협업 방식",
      state: learned ? "복습 가능" : "현재 미션",
      required: true,
      target: "EM-13",
      note: "팀의 요청에 응답해요",
    },
    {
      name: "입사 준비 서류",
      state: doc === "승인" ? "완료" : learned ? "현재 미션" : "선택 가능",
      required: true,
      target: "EM-09",
      note: doc,
    },
    ...(space
      ? [
          {
            name: "오피스 탐험",
            state: "선택 가능",
            required: false,
            target: "EM-05" as const,
            note: "열린 장소를 둘러봐요",
          },
        ]
      : []),
    {
      name: "협업 사례 다시 보기",
      state: learned ? "복습 가능" : "잠금",
      required: false,
      target: learned ? "EM-13" : undefined,
      note: learned ? "이수한 사례 복습" : "협업 미션 이수 후 열림",
    },
  ];
  const required = stops.filter((s) => s.required);
  const done = required.filter((s) =>
    ["완료", "복습 가능"].includes(s.state),
  ).length;
  const next = stops.find((s) => s.state === "현재 미션") ?? stops[1];
  return (
    <>
      <div className="atlasHero">
        <div>
          <small>
            첫 주 여정 · {done === required.length ? "완료" : "진행 중"}
          </small>
          <h2>{next.name}</h2>
          <p>{next.note}</p>
          <Action onClick={() => go(next.target!)}>
            {done === required.length
              ? "학습 복습하기"
              : learned
                ? "서류 확인하기"
                : "다음 미션 시작"}
          </Action>
        </div>
        <Studio />
      </div>
      <div className="journeyLayout">
        <Section title="나의 여정 지도">
          <button
            className="switcher"
            aria-pressed={list}
            onClick={() => setList(!list)}
          >
            {list ? "지도 보기" : "목록 보기"}
          </button>
          <ol className={list ? "stops list" : "stops map"}>
            {stops.map((s, i) => (
              <li key={s.name} data-state={s.state}>
                {!list && i < stops.length - 1 && (
                  <svg
                    className="road"
                    aria-hidden="true"
                    viewBox="0 0 100 80"
                    preserveAspectRatio="none"
                  >
                    <path
                      d={
                        i % 2
                          ? "M58 0 C58 43 15 37 15 80"
                          : "M15 0 C15 43 58 37 58 80"
                      }
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="3"
                      vectorEffect="non-scaling-stroke"
                      strokeDasharray="5 4"
                    />
                  </svg>
                )}
                <span className="node">
                  {s.state === "잠금"
                    ? "◇"
                    : s.state === "완료"
                      ? "✓"
                      : String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <small>
                    {s.required ? "필수" : "선택"} · {s.state}
                  </small>
                  {s.target ? (
                    <a href={"#" + s.target}>{s.name}</a>
                  ) : (
                    <strong>{s.name}</strong>
                  )}
                  <small>{s.note}</small>
                </div>
              </li>
            ))}
          </ol>
        </Section>
        <div className="stack">
          <Section title="필수 미션 진행률">
            <strong className="big">
              {done} / {required.length}
            </strong>
            <ProgressIndicator
              progress={(100 * done) / required.length}
              aria-label="필수 미션 진행률"
            />
            <p>선택 미션은 자유롭게 둘러봐요.</p>
          </Section>
          <Guide>
            {learned
              ? "완료한 학습은 다시 열어볼 수 있어요."
              : "지도에서 열린 장소부터 탐험해요. 잠긴 노드에는 열리는 조건이 적혀 있어요."}
          </Guide>
        </div>
      </div>
    </>
  );
}
