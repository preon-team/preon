import { useState } from "react";
import { Campus } from "./Campus";
import { Action, Icon, Section, Status } from "./shared";
import { ProgressIndicator } from "./components/ui/progress-indicator";
import { Modal } from "./components/ui/modal";
import { go, type ScreenId } from "./catalog";

export type DocState = "미제출" | "검수 대기" | "승인" | "보완 요청";
type Props = {
  id: ScreenId;
  learned: boolean;
  onLearn: () => void;
  doc: DocState;
  onSubmit: () => void;
  space: boolean;
};
export function Employee({
  id,
  learned,
  onLearn,
  doc,
  onSubmit,
  space,
}: Props) {
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState("");
  const [sample, setSample] = useState(false);
  const [guide, setGuide] = useState(false);
  const [consent, setConsent] = useState(false);
  const [spot, setSpot] = useState(0);
  const done = 1 + Number(learned) + Number(doc === "승인");
  if (id === "EM-03")
    return (
      <>
        <div className="hero">
          <div>
            <span className="kicker">첫 주 여정</span>
            <h2>
              {done === 3
                ? "첫 주 여정을 마쳤어요"
                : learned
                  ? "다음 준비를 이어가요"
                  : "팀과 만나는 첫걸음"}
            </h2>
            <p>
              {done === 3
                ? "이수한 미션을 다시 열어 복습할 수 있어요."
                : learned
                  ? "입사 준비 서류와 검수 상태를 확인해요."
                  : "우리 팀이 일하는 방식을 짧은 미션으로 만나 봐요."}
            </p>
            <Action onClick={() => go(learned && done < 3 ? "EM-09" : "EM-13")}>
              {done === 3
                ? "학습 복습하기"
                : learned
                  ? "서류 확인하기"
                  : "다음 미션 시작"}
            </Action>
          </div>
          <Campus />
        </div>
        <div className="columns">
          <Section title="나의 여정 지도">
            <ol className="trail">
              {[
                ["오리엔테이션", "완료"],
                ["팀의 협업 방식", learned ? "완료" : "학습 가능"],
                ["입사 준비 서류", doc],
              ].map(([title, status], i) => (
                <li key={title}>
                  <span className="step">{i + 1}</span>
                  <div>
                    <strong>{title}</strong>
                    <small>{status}</small>
                  </div>
                  {i > 0 && (
                    <a
                      aria-label={title + " 열기"}
                      href={i === 1 ? "#EM-13" : "#EM-09"}
                    >
                      <Icon name="arrow" />
                    </a>
                  )}
                </li>
              ))}
            </ol>
          </Section>
          <Section title="필수 미션 진행률">
            <strong className="big">{done} / 3</strong>
            <ProgressIndicator
              progress={(done / 3) * 100}
              aria-label="필수 미션 진행률"
            />
            <p>서류는 담당자가 승인하면 완료돼요.</p>
            {space && <a href="#EM-05">가상 회사 둘러보기 →</a>}
          </Section>
        </div>
      </>
    );
  if (id === "EM-05")
    return space ? (
      <>
        <div className="world">
          <Campus destination={spot} guided={guide} />
        </div>
        <Section title={["오피스 입구", "팀 자료실", "공용 라운지"][spot]}>
          <p aria-live="polite">
            {guide
              ? "Guide가 팀 자료실까지 동행했어요."
              : "가고 싶은 장소를 선택해요."}
          </p>
          <div className="actions">
            <Action
              onClick={() => (guide ? setGuide(false) : setConsent(true))}
            >
              {guide ? "동행 중단" : "Guide 동행 요청"}
            </Action>
            {["팀 자료실", "공용 라운지"].map((s, i) => (
              <Action
                key={s}
                secondary
                onClick={() => {
                  setGuide(false);
                  setSpot(i + 1);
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
      <Section title="협업 요청을 어디에 남길까요?">
        <Status good={learned}>
          {learned ? "이수 완료 · 복습" : "필수 미션"}
        </Status>
        <p>
          다른 팀과 일정 조율이 필요해요. 팀원 모두가 진행 상황을 확인할 방법을
          골라요.
        </p>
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
                setFeedback("동료가 확인할 수 있는 방법을 다시 골라 봐요.");
            }}
          >
            답변 확인
          </Action>
          <a href="#EM-03">여정으로 돌아가기</a>
        </div>
        <p role="status">{feedback}</p>
      </Section>
    );
  return (
    <Section title="입사 준비 확인서">
      <Status good={doc === "승인"}>{doc}</Status>
      <p>
        가상 확인서로 제출부터 검수까지 연습해요. 개인 파일은 필요하지 않아요.
      </p>
      {doc === "보완 요청" && (
        <p>보완 사유 · 확인 항목을 다시 점검해 주세요.</p>
      )}
      <label className="filebox">
        <Icon name="file" />
        <input
          type="checkbox"
          checked={sample}
          disabled={doc === "승인" || doc === "검수 대기"}
          onChange={(e) => setSample(e.target.checked)}
        />{" "}
        샘플 확인서.pdf 선택
      </label>
      <Action
        disabled={!sample || doc === "검수 대기" || doc === "승인"}
        onClick={onSubmit}
      >
        {doc === "보완 요청" ? "다시 제출" : "검수 요청"}
      </Action>
    </Section>
  );
}
