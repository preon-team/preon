import { useState } from "react";
import { Action, Section, Stat, Status } from "./shared";
import { TextField } from "./components/ui/text-field";
import { go, tenants, type Theme, type ScreenId } from "./catalog";
import type { DocState } from "./Employee";

type Props = {
  id: ScreenId;
  tenant: Theme;
  selectTenant: (key: Theme) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  doc: DocState;
  review: (doc: DocState) => void;
  module: boolean;
  setModule: (on: boolean) => void;
};
export function Admin({
  id,
  tenant,
  selectTenant,
  theme,
  setTheme,
  doc,
  review,
  module,
  setModule,
}: Props) {
  const [search, setSearch] = useState("");
  const [required, setRequired] = useState(true);
  const [published, setPublished] = useState(false);
  const [content, setContent] = useState<"준비" | "초안" | "승인">("준비");
  const [draft, setDraft] = useState("");
  const [tenantDraft, setTenantDraft] = useState(theme);
  const [moduleDraft, setModuleDraft] = useState(module);
  const [notice, setNotice] = useState("");
  const platform = id.startsWith("PA");
  if (id === "CA-01" || id === "PA-01")
    return (
      <>
        {!platform && (
          <div className="opsBand">
            <div>
              <small>운영 중인 여정</small>
              <h2>첫 주 온보딩</h2>
            </div>
            <a href="#CA-13">편집기 열기 →</a>
          </div>
        )}
        <div className="stats">
          {(platform
            ? [
                ["등록 기업", "2", "전체 워크스페이스"],
                ["운영 중", "1", "온보딩 운영"],
                ["설정 중", "1", "초기 구축 단계"],
              ]
            : [
                ["여정 참여", "3명", "현재 배정된 입사자"],
                [
                  "서류 검수",
                  doc === "검수 대기" ? "2건" : "1건",
                  "담당자 확인 필요",
                ],
                ["진행 과정", "1개", "첫 주 온보딩"],
              ]
          ).map(([label, value, detail]) => (
            <Stat key={label} {...{ label, value, detail }} />
          ))}
        </div>
        {platform ? (
          <Section title="기업 워크스페이스">
            <table>
              <thead>
                <tr>
                  <th>기업</th>
                  <th>구축 상태</th>
                  <th>설정</th>
                </tr>
              </thead>
              <tbody>
                {(Object.entries(tenants) as [Theme, string][]).map(
                  ([key, name]) => (
                    <tr key={key}>
                      <td>
                        <b>{name}</b>
                      </td>
                      <td>
                        <Status good={key === "blue"}>
                          {key === "blue" ? "운영 중" : "설정 중"}
                        </Status>
                      </td>
                      <td>
                        <button
                          onClick={() => {
                            selectTenant(key);
                            go("PA-03");
                          }}
                          aria-label={name + " 설정"}
                        >
                          설정 열기
                        </button>
                      </td>
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          </Section>
        ) : (
          <div className="columns">
            <Section title="단계별 진행 현황">
              {[
                ["입사 준비", 2],
                ["팀 알아보기", 1],
                ["여정 마무리", 0],
              ].map(([label, n]) => (
                <div className="barrow" key={label}>
                  <strong>{label}</strong>
                  <meter
                    aria-label={String(label)}
                    min={0}
                    max={3}
                    value={Number(n)}
                  />
                  <span>{n}명</span>
                </div>
              ))}
            </Section>
            <Section title="우선 조치">
              <p>제출된 서류의 승인 또는 보완 여부를 확인하세요.</p>
              <Action onClick={() => go("CA-02")}>검수 목록 열기</Action>
            </Section>
          </div>
        )}
      </>
    );
  if (id === "CA-13")
    return (
      <Section title="첫 주 온보딩">
        <Status good={published}>{published ? "게시됨" : "편집 초안"}</Status>
        <div className="editor">
          <div>
            <small>단계 01</small>
            <h3>팀 알아보기</h3>
            <p>팀의 협업 방식 · 인터랙티브 학습</p>
          </div>
          <label>
            <input
              type="checkbox"
              checked={required}
              onChange={(e) => {
                setRequired(e.target.checked);
                setPublished(false);
              }}
            />{" "}
            필수 미션
          </label>
        </div>
        <p role="status">
          {required
            ? "게시 조건을 충족합니다."
            : "필수 미션이 하나 이상 있어야 게시할 수 있습니다."}
        </p>
        <Action
          disabled={!required || published}
          onClick={() => setPublished(true)}
        >
          여정 게시
        </Action>
      </Section>
    );
  if (id === "CA-16")
    return (
      <div className="columns">
        <Section title="참조 자료">
          <Status>가상 자료</Status>
          <h3>첫 주 협업 안내서</h3>
          <p>
            팀의 진행 상황을 공유 보드에 기록합니다. 이 자료로 학습 문항 초안을
            미리 봅니다.
          </p>
          <Action
            onClick={() => {
              setContent("초안");
              setDraft("팀의 진행 상황은 어디에서 확인하나요?");
            }}
          >
            모의 초안 생성
          </Action>
        </Section>
        <Section title="콘텐츠 검수">
          <Status good={content === "승인"}>{content}</Status>
          {content === "준비" ? (
            <p>초안을 생성하면 검토할 문항이 표시됩니다.</p>
          ) : (
            <>
              <label className="vertical">
                검토 문항
                <textarea
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value);
                    setContent("초안");
                  }}
                />
              </label>
              <Action
                disabled={!draft.trim() || content === "승인"}
                onClick={() => setContent("승인")}
              >
                문항 승인
              </Action>
            </>
          )}
        </Section>
      </div>
    );
  if (id === "CA-02") {
    const rows = [
      ["입사자 A", doc],
      ["입사자 B", "검수 대기"],
      ["입사자 C", "승인"],
    ].filter(([name]) => name.includes(search.trim()));
    return (
      <Section title="입사 준비 서류">
        <TextField
          label="입사자 검색"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <table>
          <thead>
            <tr>
              <th>입사자</th>
              <th>서류 상태</th>
              <th>검수</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, status]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>
                  <Status good={status === "승인"}>{status}</Status>
                </td>
                <td>
                  {name === "입사자 A" && status === "검수 대기" ? (
                    <div className="actions">
                      <button onClick={() => review("승인")}>승인</button>
                      <button onClick={() => review("보완 요청")}>
                        보완 요청
                      </button>
                    </div>
                  ) : (
                    "조회 전용"
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && (
          <p role="status">검색 결과가 없습니다. 다른 식별자로 검색하세요.</p>
        )}
      </Section>
    );
  }
  return (
    <Section title={tenants[tenant] + " · 환경 설정"}>
      <div className="editor">
        <label className="vertical">
          브랜드 팔레트
          <select
            value={tenantDraft}
            onChange={(e) => {
              setTenantDraft(e.target.value as Theme);
              setNotice("");
            }}
          >
            <option value="blue">오르빗 블루</option>
            <option value="green">모스 그린</option>
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={moduleDraft}
            onChange={(e) => {
              setModuleDraft(e.target.checked);
              setNotice("");
            }}
          />{" "}
          신규 배정에 가상 회사 사용
        </label>
      </div>
      <p>
        진행 중인 여정은 기존 설정을 유지합니다. 미리보기의 입사자 A는 이미
        배정되어 있습니다.
      </p>
      <Action
        onClick={() => {
          setTheme(tenantDraft);
          setModule(moduleDraft);
          setNotice("신규 배정 설정을 저장했습니다.");
        }}
      >
        설정 저장
      </Action>
      <p role="status">{notice}</p>
    </Section>
  );
}
