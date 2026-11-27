import { useState } from "react";
import { Action, Section, Status } from "./shared";
import type { DocState } from "./Employee";
export const files = [
  {
    person: "입사자 A",
    title: "입사 준비 확인서",
    due: "12월 4일",
    sample: "샘플 확인서.pdf",
  },
  {
    person: "입사자 A",
    title: "교육 일정 확인서",
    due: "12월 6일",
    sample: "샘플 일정표.pdf",
  },
  {
    person: "입사자 A",
    title: "장비 수령 확인서",
    due: "12월 7일",
    sample: "샘플 수령증.pdf",
  },
  {
    person: "입사자 B",
    title: "입사 준비 확인서",
    due: "12월 4일",
    sample: "샘플 확인서 B.pdf",
  },
  {
    person: "입사자 C",
    title: "입사 준비 확인서",
    due: "12월 4일",
    sample: "샘플 확인서 C.pdf",
  },
];
export type FileProps = {
  states: DocState[];
  change: (i: number, s: DocState) => void;
};
export function Documents({ states, change }: FileProps) {
  const [selected, select] = useState(0);
  const [attached, attach] = useState(false);
  const f = files[selected],
    state = states[selected],
    editable = state === "보완 요청" || state === "미제출";
  return (
    <div className="workbench">
      <Section title="제출할 서류">
        <small>입사자 A · 첫 주 준비</small>
        {files.map(
          (item, i) =>
            item.person === "입사자 A" && (
              <button
                className="pickRow"
                key={item.title}
                aria-pressed={selected === i}
                onClick={() => {
                  select(i);
                  attach(false);
                }}
              >
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {i === 0 ? "필수 미션 연결" : "추가 서류"} · 제출 기한{" "}
                    {item.due}
                  </small>
                </span>
                <Status good={states[i] === "승인"}>{states[i]}</Status>
              </button>
            ),
        )}
      </Section>
      <Section title={f.title}>
        <Status good={state === "승인"}>{state}</Status>
        <p>제출 기한 · {f.due}</p>
        {state === "보완 요청" && (
          <div className="warning">
            <strong>보완 사유</strong>
            <p>
              확인 항목이 비어 있습니다. 항목을 확인한 샘플로 다시 제출하세요.
            </p>
          </div>
        )}
        {editable ? (
          <>
            <label className="filebox">
              <input
                type="checkbox"
                checked={attached}
                onChange={(e) => attach(e.target.checked)}
              />
              {f.sample} 선택
            </label>
            <Action
              disabled={!attached}
              onClick={() => {
                change(selected, "검수 대기");
                attach(false);
              }}
            >
              {state === "보완 요청" ? "다시 제출" : "검수 요청"}
            </Action>
          </>
        ) : (
          <div className="paper">
            <strong>{f.sample}</strong>
            <p>
              {state === "검수 대기"
                ? "담당자가 제출 내용을 검토하고 있어요."
                : "담당자가 확인을 마쳤어요."}
            </p>
          </div>
        )}
      </Section>
    </div>
  );
}
