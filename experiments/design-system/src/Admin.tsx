import { useState } from "react";
import { Action, Section, Stat, Status } from "./shared";
import { TextField } from "./components/ui/text-field";
import { go, tenants, type Theme, type ScreenId } from "./catalog";
import { files, type FileProps } from "./Documents";
import { JourneyEditor, ContentEditor } from "./Editors";

type Props = FileProps & {
  id: ScreenId;
  tenant: Theme;
  selectTenant: (key: Theme) => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;

  module: boolean;
  setModule: (on: boolean) => void;
};
export function Admin({
  id,
  tenant,
  selectTenant,
  theme,
  setTheme,
  states,
  change,
  module,
  setModule,
}: Props) {
  const [search, setSearch] = useState("");
  const [detail, selectDetail] = useState<number | null>(null);
  const pending = states.filter((s) => s === "검수 대기").length;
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
              <small>우선 처리 · 서류 검수</small>
              <h2>검수 대기 {pending}건</h2>
              <p>제출 기한이 가까운 서류부터 확인하세요.</p>
            </div>
            <a href="#CA-02">대기 목록 열기 →</a>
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
                ["서류 검수", pending + "건", "담당자 확인 필요"],
                ["진행 과정", "1개", "첫 주 온보딩"],
              ]
          ).map(([label, value, detail]) => (
            <Stat key={label} {...{ label, value, detail }} />
          ))}
        </div>
        {platform ? (
          <Section title="전체 기업 워크스페이스">
            <p>기업을 선택하면 해당 기업의 설정으로 이동합니다.</p>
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
            <Section title="검수 대상">
              {files.map(
                (f, i) =>
                  states[i] === "검수 대기" && (
                    <div className="queue" key={i}>
                      <strong>{f.person}</strong>
                      <span>{f.title}</span>
                      <small>{f.due}까지</small>
                    </div>
                  ),
              )}
              <p>제출된 서류의 승인 또는 보완 여부를 확인하세요.</p>
              <Action onClick={() => go("CA-02")}>검수 목록 열기</Action>
            </Section>
          </div>
        )}
      </>
    );
  if (id === "CA-13") return <JourneyEditor />;
  if (id === "CA-16") return <ContentEditor />;
  if (id === "CA-02") {
    const rows = files
      .map((f, i) => ({ ...f, i }))
      .filter((f) => f.person.includes(search.trim()));
    return (
      <div className="reviewDesk">
        <Section title="서류 검수 목록">
          <TextField
            label="입사자 검색"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              selectDetail(null);
            }}
          />
          <table>
            <thead>
              <tr>
                <th>입사자 · 서류</th>
                <th>상태</th>
                <th>다음 행동</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.i}>
                  <td>
                    <strong>{f.person}</strong>
                    <small>{f.title}</small>
                  </td>
                  <td>
                    <Status good={states[f.i] === "승인"}>{states[f.i]}</Status>
                  </td>
                  <td>
                    <button
                      aria-label={f.person + " " + f.title + " 상세"}
                      onClick={() => selectDetail(f.i)}
                    >
                      {states[f.i] === "검수 대기" ? "검수하기" : "상세 보기"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!rows.length && <p role="status">검색 결과가 없습니다.</p>}
        </Section>
        <Section title="검수 상세">
          {detail === null ? (
            <p>목록에서 서류를 선택해 제출 상태와 처리할 항목을 확인하세요.</p>
          ) : (
            <>
              <small>
                {files[detail].person} · {files[detail].due}까지
              </small>
              <h3>{files[detail].title}</h3>
              <Status good={states[detail] === "승인"}>{states[detail]}</Status>
              {states[detail] === "검수 대기" ? (
                <>
                  <div className="paper">
                    <small>제출본 · 가상 자료</small>
                    <strong>{files[detail].sample}</strong>
                  </div>
                  <p>보완 요청 시 빈 확인 항목을 다시 점검하도록 안내합니다.</p>
                  <div className="actions">
                    <Action onClick={() => change(detail, "승인")}>승인</Action>
                    <Action
                      secondary
                      onClick={() => change(detail, "보완 요청")}
                    >
                      보완 요청
                    </Action>
                  </div>
                </>
              ) : (
                <p>
                  {states[detail] === "보완 요청"
                    ? "보완본 제출을 기다리고 있습니다."
                    : states[detail] === "승인"
                      ? "검수를 마쳤습니다."
                      : "입사자의 제출을 기다리고 있습니다."}
                </p>
              )}
            </>
          )}
        </Section>
      </div>
    );
  }
  return (
    <Section title={tenants[tenant] + " · 환경 설정"}>
      <div className="settingsGrid">
        <div className="setting">
          <h3>기업 브랜드</h3>
          <div className={"palette " + tenantDraft} aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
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
        </div>
        <div className="setting">
          <h3>여정 모듈</h3>
          <p>저장한 뒤 새로 배정하는 입사자에게 적용합니다.</p>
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
