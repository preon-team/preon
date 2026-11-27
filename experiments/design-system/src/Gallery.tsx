import { useState } from "react";
import { Action, Section, Status } from "./shared";
import { TextField } from "./components/ui/text-field";
import { ProgressIndicator } from "./components/ui/progress-indicator";
import { Modal } from "./components/ui/modal";
import { screens } from "./catalog";

export function Gallery() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState("기본");
  return (
    <>
      <Section title="색상과 타이포그래피">
        <div className="swatches">
          {[
            ["브랜드", "--brand"],
            ["주요 행동", "--action"],
            ["본문", "--ink"],
            ["보조 텍스트", "--muted"],
          ].map(([name, token]) => (
            <div key={token}>
              <i style={{ background: "var(" + token + ")" }} />
              <strong>{name}</strong>
              <code>{token}</code>
            </div>
          ))}
        </div>
        <p className="typeSample">함께 시작하는 첫날</p>
        <small>Pretendard Variable · 제목 32–44 / 본문 16 / 레이블 14</small>
      </Section>
      <Section title="공통 컴포넌트">
        <div className="actions">
          <Action onClick={() => setOpen(true)}>모달 열기</Action>
          <Action disabled onClick={() => {}}>
            비활성
          </Action>
          <Status good>승인</Status>
          <label>
            상태{" "}
            <select
              aria-label="상태"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              {["기본", "오류", "불러오는 중", "비어 있음"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
        </div>
        {mode === "불러오는 중" ? (
          <ProgressIndicator aria-label="목록 불러오는 중" />
        ) : mode === "비어 있음" ? (
          <p role="status">등록된 항목이 없습니다.</p>
        ) : (
          <>
            <TextField
              label="미션 이름"
              aria-describedby={mode === "오류" ? "mission-error" : undefined}
              state={mode === "오류" ? "error" : "default"}
            />
            {mode === "오류" && <p id="mission-error" role="alert">미션 이름을 입력하세요.</p>}
          </>
        )}
        <Modal
          open={open}
          onOpenChange={setOpen}
          title="상태 확인"
          message="키보드로 항목을 이동하고 Esc로 닫을 수 있어요."
          positiveAction="확인"
          onPositiveAction={() => setOpen(false)}
        />
      </Section>
      <Section title="역할별 표현">
        <div className="swatches">
          {[
            ["Employee", "22px · 지도와 다음 행동"],
            ["Company Admin", "12px · 운영 지표와 검수"],
            ["PreOn Admin", "6px · 기업 비교 표"],
          ].map(([name, detail]) => (
            <div key={name}>
              <strong>{name}</strong>
              <small>{detail}</small>
            </div>
          ))}
        </div>
      </Section>
      <Section title="대표 화면">
        <div className="directory">
          {screens.slice(0, 10).map((s) => (
            <a key={s.id} href={"#" + s.id}>
              <span>{s.id}</span>
              {s.title} ↗
            </a>
          ))}
        </div>
      </Section>
    </>
  );
}
