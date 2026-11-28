import { useState } from "react";
import { Action, Section, Status } from "./shared";
import { TextField } from "./components/ui/text-field";
import { ProgressIndicator } from "./components/ui/progress-indicator";
import { Modal } from "./components/ui/modal";
import { screens, type Theme } from "./catalog";

export function Gallery({ tenant, theme }: { tenant: Theme; theme: Theme }) {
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
        <small>Pretendard Variable · 제목 28–40 / 본문 16 / 레이블 14</small>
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
            {mode === "오류" && (
              <p id="mission-error" role="alert">
                미션 이름을 입력하세요.
              </p>
            )}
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
      <Section title="역할별 레이아웃 비교">
        <div className="specimens">
          {[
            ["EM-03", "Employee", "여정 노드 · Guide 패널"],
            ["CA-01", "Company Admin", "검수 대상 · 진행 단계"],
            ["PA-01", "PreOn Admin", "기업 행 · 설정 범위"],
          ].map(([id, role, parts]) => (
            <figure key={id}>
              <div className="frame" inert>
                <iframe
                  tabIndex={-1}
                  title={role + " 레이아웃 견본"}
                  src={
                    "/?specimen=1&tenant=" +
                    tenant +
                    "&palette=" +
                    theme +
                    "#" +
                    id
                  }
                />
              </div>
              <figcaption>
                <a href={"#" + id}>{role} ↗</a>
                <small>{parts}</small>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>
      <Section title="PreOn 전용 컴포넌트">
        <div className="directory">
          {[
            ["EM-03", "여정 노드와 Guide 패널"],
            ["EM-13", "상황 미션 카드"],
            ["CA-02", "서류 검수 행"],
            ["CA-16", "콘텐츠 편집기"],
          ].map(([id, n]) => (
            <a key={id} href={"#" + id}>
              {n} ↗
            </a>
          ))}
        </div>
        <small>
          공통 컴포넌트 버튼에 포인터를 올리거나 Tab으로 이동해 호버와 포커스를
          비교하세요.
        </small>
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
