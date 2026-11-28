import { useState } from "react";
import { Campus } from "./Campus";
import { Action, Section, Status } from "./shared";
import { Journey } from "./Journey";
import { Documents, type FileProps } from "./Documents";
import { Guide, Studio, rooms } from "./Studio";
import { Modal } from "./components/ui/modal";
import { go, type ScreenId } from "./catalog";

export type DocState = "미제출" | "검수 대기" | "승인" | "보완 요청";
type Props = FileProps & {
  id: ScreenId;
  learned: boolean;
  onLearn: () => void;
  doc: DocState;

  space: boolean;
};
export function Employee({
  id,
  learned,
  onLearn,
  doc,
  states,
  change,
  space,
}: Props) {
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [overview, setOverview] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [guide, setGuide] = useState(false);
  const [consent, setConsent] = useState(false);
  const [spot, setSpot] = useState(0);
  function move(n: number) {
    setStopped(guide);
    setGuide(false);
    setSpot(n);
  }
  if (id === "EM-03")
    return <Journey learned={learned} doc={doc} space={space} />;
  if (id === "EM-05")
    return space ? (
      <>
        <div className="spaceboard">
          <div className="spaceHead">
            <div>
              <small>가상 회사 · 1층</small>
              <h2>{overview ? "공간 안내도" : "오픈 스튜디오"}</h2>
            </div>
            <button className="switcher" onClick={() => setOverview(!overview)}>
              {overview ? "실내로 돌아가기" : "전체 지도 보기"}
            </button>
          </div>
          {overview ? (
            <div className="overview">
              <Campus destination={spot} guided={guide} />
              <ol>
                {rooms.map((r, i) => (
                  <li key={r}>
                    <button
                      onClick={() => {
                        move(i);
                        setOverview(false);
                      }}
                    >
                      {r} · {["첫 방문 안내", "학습 미션", "자유 탐험"][i]}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <Studio spot={spot} guided={guide} onMove={move} />
          )}
          <p className="legend">현재 위치 · {rooms[spot]}　 ◆ 학습 미션</p>
        </div>
        <Section title={rooms[spot]}>
          <Guide>
            {
              [
                "로비의 안내 NPC가 첫 방문을 맞이해요.",
                "자료실에서 팀의 협업 사례를 열 수 있어요.",
                "라운지는 열린 휴식 공간이에요.",
              ][spot]
            }
          </Guide>
          <p aria-live="polite">
            {guide
              ? "Guide가 팀 자료실까지 동행했어요."
              : stopped
                ? "동행을 중단했어요. 직접 목적지를 선택해요."
                : "가고 싶은 장소를 선택해요."}
          </p>
          <div className="actions">
            <Action onClick={() => (guide ? move(spot) : setConsent(true))}>
              {guide ? "동행 중단" : "Guide 동행 요청"}
            </Action>
            {["팀 자료실", "공용 라운지"].map((s, i) => (
              <Action
                key={s}
                secondary
                onClick={() => {
                  move(i + 1);
                }}
              >
                {s} 이동
              </Action>
            ))}
            <a href="#EM-13">학습 미션 열기 →</a>
          </div>
        </Section>
        <Modal
          open={consent}
          onOpenChange={setConsent}
          title="Guide와 함께 이동할까요?"
          message="팀 자료실로 이동해요. 언제든 직접 이동할 수 있어요."
          positiveAction="함께 이동"
          secondaryAction="취소"
          onPositiveAction={() => {
            setConsent(false);
            setGuide(true);
            setSpot(1);
          }}
        />
      </>
    ) : (
      <Section title="일반 학습">
        <p>이 배정에서는 일반 화면으로 같은 미션을 진행해요.</p>
        <a href="#EM-13">학습 미션 열기</a>
      </Section>
    );
  if (id === "EM-13")
    return (
      <div className="lesson">
        <div className="brief">
          <small>학습 미션 · 협업 시나리오</small>
          <h2>첫 프로젝트의 일정이 바뀌었어요</h2>
          <div className="message">
            <strong>프로젝트 동료</strong>
            <p>
              “일정이 하루 밀렸어요. 다른 팀도 이 변경을 볼 수 있게 알려
              주실래요?”
            </p>
          </div>
          <Guide>
            {learned
              ? "동료가 나중에도 확인할 수 있는 기록이 남았어요."
              : "누가, 언제 이 기록을 다시 찾아볼지 생각해 봐요."}
          </Guide>
        </div>
        <Section title="협업 요청을 어디에 남길까요?">
          <Status good={learned}>
            {learned ? "이수 완료 · 복습" : "필수 미션"}
          </Status>
          <p>
            다른 팀과 일정 조율이 필요해요. 팀원 모두가 진행 상황을 확인할
            방법을 골라요.
          </p>
          <small>
            학습 진행 ·{" "}
            {learned
              ? "피드백 및 복습"
              : feedback
                ? "피드백 확인"
                : "상황 읽기 → 선택 → 피드백"}
          </small>
          <fieldset className="choices">
            <legend>답변 선택</legend>
            {["공유 작업 보드에 남긴다", "개인 메모에만 기록한다"].map((s) => (
              <label key={s}>
                <input
                  type="radio"
                  name="answer"
                  checked={answer === s}
                  onChange={() => {
                    setAnswer(s);
                    setFeedback("");
                  }}
                />
                {s}
              </label>
            ))}
          </fieldset>
          <div className="actions">
            <Action
              disabled={!answer}
              onClick={() => {
                if (answer.startsWith("공유")) {
                  onLearn();
                  setFeedback(
                    "정답이에요. 팀이 함께 진행 상황을 확인할 수 있어요.",
                  );
                } else
                  setFeedback(
                    "개인 메모는 나만 볼 수 있어요. 다른 팀도 확인할 수 있는 방법을 다시 골라 봐요.",
                  );
              }}
            >
              답변 확인
            </Action>
            <a href="#EM-03">여정으로 돌아가기</a>
          </div>
          <p role="status" className={feedback ? "feedback" : undefined}>
            {feedback}
          </p>
          {learned && <a href="#EM-09">다음 미션 · 서류 준비 →</a>}
        </Section>
      </div>
    );
  return <Documents states={states} change={change} />;
}
