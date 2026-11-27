import { useState } from "react";
import { Action, Section, Status } from "./shared";
import { Guide } from "./Studio";
export function JourneyEditor() {
  const missions = ["팀의 협업 방식", "라운지 둘러보기"];
  const [selected, select] = useState(0);
  const [required, setRequired] = useState([true, false]);
  const [published, publish] = useState(false);
  const valid = required.some(Boolean);
  return (
    <>
      <div className="versionbar">
        <span>
          진행 중인 입사자 <b>배정 v1</b>
        </span>
        <span>
          신규 배정 <b>v2 · {published ? "게시" : "초안"}</b>
        </span>
      </div>
      <div className="editorGrid">
        <Section title="단계와 미션">
          <small>첫 주 온보딩 / 팀 알아보기</small>
          {missions.map((m, i) => (
            <button
              className="pickRow"
              aria-pressed={i === selected}
              key={m}
              onClick={() => select(i)}
            >
              <span>
                <small>
                  미션 0{i + 1} · {required[i] ? "필수" : "선택"}
                </small>
                <strong>{m}</strong>
              </span>
            </button>
          ))}
        </Section>
        <Section title={missions[selected]}>
          <Status good={published}>{published ? "게시됨" : "편집 초안"}</Status>
          <label>
            <input
              type="checkbox"
              checked={required[selected]}
              onChange={(e) => {
                setRequired(
                  required.map((v, i) =>
                    i === selected ? e.target.checked : v,
                  ),
                );
                publish(false);
              }}
            />{" "}
            필수 미션
          </label>
          <dl>
            <dt>선행 조건</dt>
            <dd>{selected ? "공간 모듈 활성 배정" : "오리엔테이션 완료"}</dd>
            <dt>완료 기준</dt>
            <dd>{selected ? "라운지 안내 확인" : "협업 사례 정답 확인"}</dd>
          </dl>
          <p className={valid ? "" : "warning"} role="status">
            {valid
              ? "게시할 수 있습니다."
              : "필수 미션이 하나 이상 있어야 게시할 수 있습니다."}
          </p>
          <Action disabled={!valid || published} onClick={() => publish(true)}>
            여정 게시
          </Action>
        </Section>
        <Section title="입사자 미리보기">
          <div className="missionMini">
            <small>{required[selected] ? "필수" : "선택"} 미션</small>
            <h3>{missions[selected]}</h3>
            <p>
              {selected
                ? "열린 라운지로 이동해요."
                : "동료의 요청에 답해 봐요."}
            </p>
          </div>
          <small>현재 배정 v1의 이수 기록은 유지됩니다.</small>
        </Section>
      </div>
    </>
  );
}
const original = ["공유 작업 보드에 기록한다", "개인 메모에 기록한다"];
export function ContentEditor() {
  const [stage, setStage] = useState("준비");
  const [prompt, setPrompt] = useState("");
  const [options, setOptions] = useState(original);
  const [correct, setCorrect] = useState(0);
  const [feedback, setFeedback] = useState("");
  function generate() {
    setStage("초안");
    setPrompt("팀의 진행 상황은 어디에서 확인하나요?");
    setOptions(original);
    setCorrect(0);
    setFeedback("공유 보드는 동료가 다시 찾을 수 있는 기록을 남깁니다.");
  }
  const valid =
    prompt.trim() && options.every((s) => s.trim()) && feedback.trim();
  return (
    <>
      <div className="versionbar">
        <span>자료 선택 → 초안 편집 → 승인 → 게시</span>
        <Status good={stage === "게시"}>{stage}</Status>
      </div>
      <div className="editorGrid">
        <Section title="참조 자료">
          <small>가상 자료 · 협업 안내서 §2</small>
          <blockquote>
            팀의 진행 상황과 일정 변경은 공유 작업 보드에 기록합니다.
          </blockquote>
          <Action onClick={generate}>모의 초안 생성</Action>
        </Section>
        <Section title="문항 편집">
          {stage === "준비" ? (
            <p>자료에서 모의 초안을 생성하면 편집을 시작합니다.</p>
          ) : (
            <>
              <label className="vertical">
                검토 문항
                <textarea
                  value={prompt}
                  onChange={(e) => {
                    setPrompt(e.target.value);
                    setStage("초안");
                  }}
                />
              </label>
              {options.map((v, i) => (
                <div className="optionEdit" key={i}>
                  <label>
                    <input
                      type="radio"
                      name="correct"
                      checked={i === correct}
                      onChange={() => {
                        setCorrect(i);
                        setStage("초안");
                      }}
                    />{" "}
                    정답 {i + 1}
                  </label>
                  <input
                    aria-label={"선택지 " + (i + 1)}
                    value={v}
                    onChange={(e) => {
                      setOptions(
                        options.map((s, j) => (i === j ? e.target.value : s)),
                      );
                      setStage("초안");
                    }}
                  />
                </div>
              ))}
              <label className="vertical">
                피드백
                <textarea
                  value={feedback}
                  onChange={(e) => {
                    setFeedback(e.target.value);
                    setStage("초안");
                  }}
                />
              </label>
              <div className="actions">
                <Action
                  disabled={!valid || stage !== "초안"}
                  onClick={() => setStage("승인")}
                >
                  문항 승인
                </Action>
                <Action
                  secondary
                  disabled={stage !== "승인"}
                  onClick={() => setStage("게시")}
                >
                  콘텐츠 게시
                </Action>
              </div>
            </>
          )}
        </Section>
        <Section title="입사자 미리보기">
          {stage === "준비" ? (
            <p>생성할 문항과 선택지가 표시됩니다.</p>
          ) : (
            <div className="missionMini">
              <small>협업 시나리오 · 초안 미리보기</small>
              <h3>{prompt}</h3>
              <ol>
                {options.map((s, i) => (
                  <li key={i}>
                    {s}
                    {i === correct ? " ✓" : ""}
                  </li>
                ))}
              </ol>
              <Guide>{feedback}</Guide>
            </div>
          )}
        </Section>
      </div>
    </>
  );
}
