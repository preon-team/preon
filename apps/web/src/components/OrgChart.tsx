import { useMemo, useState } from "react";
import type {
  BuildingFloor,
  OrgDepartment,
  TeamMemberProfile,
} from "../demo/contracts";

interface OrgChartProps {
  companyName: string;
  myTeamName: string;
  departments: OrgDepartment[];
  teamMembers: TeamMemberProfile[];
  floors: BuildingFloor[];
  teamDuties: { title: string; detail: string }[];
  onSelectMember?: (member: TeamMemberProfile) => void;
}

type OrgSelection =
  | { kind: "root" }
  | { kind: "department"; departmentName: string }
  | { kind: "team"; departmentName: string; teamName: string };

function findFloorForTeam(
  floors: BuildingFloor[],
  teamName: string,
  departmentName: string,
  isMine: boolean,
): BuildingFloor | null {
  const exact = floors.find((f) => f.places.includes(teamName));
  if (exact) return exact;
  if (isMine) {
    const mineFloor = floors.find((f) => f.places.includes("소속팀"));
    if (mineFloor) return mineFloor;
  }
  const keyword = departmentName.split("·")[0]?.trim() ?? "";
  if (keyword) {
    const byKeyword = floors.find(
      (f) => f.title.includes(keyword) || f.places.includes(keyword),
    );
    if (byKeyword) return byKeyword;
  }
  return null;
}

export function OrgChart({
  companyName,
  myTeamName,
  departments,
  teamMembers,
  floors,
  teamDuties,
  onSelectMember,
}: OrgChartProps) {
  const myDeptName = useMemo(
    () =>
      departments.find((d) => d.teams.some((t) => t.name === myTeamName))
        ?.name ??
      departments[0]?.name ??
      "",
    [departments, myTeamName],
  );

  const [selection, setSelection] = useState<OrgSelection>(() => ({
    kind: "team",
    departmentName: myDeptName,
    teamName: myTeamName,
  }));
  const [collapsedDepts, setCollapsedDepts] = useState<Record<string, boolean>>(
    {},
  );
  const [zoom, setZoom] = useState<number>(1);

  const toggleDeptCollapse = (deptName: string) => {
    setCollapsedDepts((prev) => ({ ...prev, [deptName]: !prev[deptName] }));
  };

  const anyCollapsed = Object.values(collapsedDepts).some(Boolean);

  // Build selected detail strictly from registered data
  const detail = useMemo(() => {
    if (selection.kind === "root") {
      const totalTeams = departments.reduce(
        (acc, d) => acc + d.teams.length,
        0,
      );
      return {
        eyebrow: "최상위 조직",
        title: `${companyName} 대표이사`,
        isMine: false,
        departmentName: `${departments.length}개 본부 · ${totalTeams}개 팀`,
        description: `${companyName}의 전체 조직은 ${departments.map((d) => d.name).join(", ")}로 구성되어 있어요.`,
        members: [] as TeamMemberProfile[],
        collaborators: departments.map((d) => d.name),
        floor: floors[0] ?? null,
        duties: [] as { title: string; detail: string }[],
      };
    }

    const dep = departments.find((d) => d.name === selection.departmentName);
    if (!dep) return null;

    if (selection.kind === "department") {
      const isMyDept = dep.name === myDeptName;
      const depTeamNames = new Set(dep.teams.map((t) => t.name));
      const members = teamMembers.filter((m) => depTeamNames.has(m.department));
      const otherDepts = departments
        .filter((d) => d.name !== dep.name)
        .map((d) => d.name);
      const floor = findFloorForTeam(floors, dep.name, dep.name, isMyDept);

      return {
        eyebrow: "본부 상세",
        title: dep.name,
        isMine: isMyDept,
        departmentName: dep.name,
        description: `${dep.teams.map((t) => t.name).join(" · ")}이 소속된 본부예요.`,
        members,
        collaborators: otherDepts,
        floor,
        duties: [] as { title: string; detail: string }[],
      };
    }

    const team = dep.teams.find((t) => t.name === selection.teamName);
    if (!team) return null;

    const isMine = team.name === myTeamName;
    const members = teamMembers.filter((m) => m.department === team.name);
    const siblingTeams = dep.teams
      .filter((t) => t.name !== team.name)
      .map((t) => t.name);
    const otherDepts = departments
      .filter((d) => d.name !== dep.name)
      .map((d) => d.name);
    const floor = findFloorForTeam(floors, team.name, dep.name, isMine);

    return {
      eyebrow: dep.name,
      title: team.name,
      isMine,
      departmentName: dep.name,
      description: team.description,
      members,
      collaborators: [...siblingTeams, ...otherDepts].slice(0, 3),
      floor,
      duties: isMine ? teamDuties : [],
    };
  }, [
    companyName,
    departments,
    floors,
    myDeptName,
    myTeamName,
    selection,
    teamDuties,
    teamMembers,
  ]);

  return (
    <div className="org-v31-shell" aria-label="계층형 인터랙티브 조직도">
      <div className="org-v31-topbar">
        <div>
          <span className="pb-eyebrow">INTERACTIVE ORG CHART</span>
          <h2>계층형 조직 구조와 내 소속 팀</h2>
          <p className="muted">
            대표이사부터 본부·팀으로 이어지는 구조를 한눈에 살펴보고, 각 본부나
            팀을 눌러 담당 업무와 동료를 확인해 보세요.
          </p>
        </div>

        <div className="org-v31-controls" aria-label="조직도 보기 조작">
          <div className="org-zoom-group">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setZoom((z) => Math.max(0.85, Number((z - 0.1).toFixed(2))))
              }
              aria-label="조직도 축소"
            >
              −
            </button>
            <span className="org-zoom-val">{Math.round(zoom * 100)}%</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() =>
                setZoom((z) => Math.min(1.15, Number((z + 0.1).toFixed(2))))
              }
              aria-label="조직도 확대"
            >
              +
            </button>
          </div>
          {anyCollapsed && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setCollapsedDepts({})}
            >
              전체 펼치기
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              setCollapsedDepts({});
              setSelection({
                kind: "team",
                departmentName: myDeptName,
                teamName: myTeamName,
              });
            }}
          >
            내 소속 팀 보기
          </button>
        </div>
      </div>

      {/* Main Architectural Tree Canvas */}
      <div className="org-tree-viewport">
        <div
          className="org-tree-canvas"
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: "top center",
          }}
        >
          {/* Level 0: CEO / Top Root */}
          <div className="org-root-row">
            <button
              type="button"
              className={`org-node org-node-root ${
                selection.kind === "root" ? "org-node-selected" : ""
              }`}
              onClick={() => setSelection({ kind: "root" })}
              aria-pressed={selection.kind === "root"}
            >
              <span className="org-node-kicker">{companyName}</span>
              <strong>대표이사</strong>
            </button>
          </div>

          {/* Vertical trunk from Root to horizontal bus */}
          <div className="org-trunk-down" aria-hidden="true" />

          {/* Level 1: Divisions (본부) + Level 2: Teams (팀) */}
          <div className="org-divisions-row">
            {departments.map((dep) => {
              const isMyDept = dep.name === myDeptName;
              const isCollapsed = Boolean(collapsedDepts[dep.name]);
              const isDeptSelected =
                selection.kind === "department" &&
                selection.departmentName === dep.name;

              return (
                <div
                  key={dep.name}
                  className={`org-branch ${isMyDept ? "org-branch-mine" : ""}`}
                >
                  <div className="org-branch-stem" aria-hidden="true" />

                  <div
                    className={`org-node org-node-dept ${
                      isMyDept ? "org-node-mine-dept" : ""
                    } ${isDeptSelected ? "org-node-selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="org-dept-main-btn"
                      onClick={() =>
                        setSelection({
                          kind: "department",
                          departmentName: dep.name,
                        })
                      }
                      aria-pressed={isDeptSelected}
                    >
                      <span className="org-node-kicker">
                        {isMyDept ? "내 소속 본부" : "본부"}
                      </span>
                      <strong>{dep.name}</strong>
                    </button>
                    <button
                      type="button"
                      className="org-collapse-btn"
                      onClick={() => toggleDeptCollapse(dep.name)}
                      aria-expanded={!isCollapsed}
                      aria-label={`${dep.name} 하위 팀 ${isCollapsed ? "펼치기" : "접기"}`}
                    >
                      {isCollapsed ? `+ ${dep.teams.length}` : "−"}
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="org-teams-branch">
                      {dep.teams.map((team) => {
                        const isMine = team.name === myTeamName;
                        const isTeamSelected =
                          selection.kind === "team" &&
                          selection.teamName === team.name;
                        const countMembers = teamMembers.filter(
                          (m) => m.department === team.name,
                        ).length;

                        return (
                          <div key={team.name} className="org-team-leaf">
                            <span
                              className="org-leaf-connector"
                              aria-hidden="true"
                            />
                            <button
                              type="button"
                              className={`org-node org-node-team ${
                                isMine ? "org-node-mine-team" : ""
                              } ${isTeamSelected ? "org-node-selected" : ""}`}
                              onClick={() =>
                                setSelection({
                                  kind: "team",
                                  departmentName: dep.name,
                                  teamName: team.name,
                                })
                              }
                              aria-pressed={isTeamSelected}
                            >
                              <div className="org-team-head">
                                <strong>{team.name}</strong>
                                {isMine && (
                                  <span className="pill pill-brand">
                                    내 소속 팀
                                  </span>
                                )}
                              </div>
                              <span className="org-team-brief">
                                {team.description}
                              </span>
                              {countMembers > 0 && (
                                <span className="org-team-members-hint">
                                  등록 동료 {countMembers}명
                                </span>
                              )}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Contextual Detail Inspector (Strictly Registered Data) */}
      {detail && (
        <section
          className="org-detail-panel"
          aria-label="선택한 조직 상세 정보"
        >
          <div className="org-detail-head">
            <div>
              <div className="pb-doc-title-line">
                <span className="pb-eyebrow">{detail.eyebrow}</span>
                {detail.isMine && (
                  <span className="pill pill-brand">입사자 본인 소속</span>
                )}
              </div>
              <h3>{detail.title}</h3>
              <p className="org-detail-desc">{detail.description}</p>
            </div>
            {detail.floor && (
              <div className="org-location-badge">
                <span>사내 위치</span>
                <strong>
                  {detail.floor.floor} · {detail.floor.title}
                </strong>
              </div>
            )}
          </div>

          <div className="org-detail-grid">
            <div className="org-detail-cell">
              <span className="org-cell-label">소속 본부</span>
              <strong>{detail.departmentName}</strong>
            </div>
            <div className="org-detail-cell">
              <span className="org-cell-label">주요 협업 부서</span>
              <strong>
                {detail.collaborators.length > 0
                  ? detail.collaborators.join(" · ")
                  : "전사 부서"}
              </strong>
            </div>
            <div className="org-detail-cell">
              <span className="org-cell-label">사내 공간 안내</span>
              <strong>
                {detail.floor
                  ? `${detail.floor.floor} (${detail.floor.places})`
                  : "등록된 층별 안내 없음"}
              </strong>
            </div>
          </div>

          {detail.duties.length > 0 && (
            <div className="org-detail-section">
              <span className="org-cell-label">내 소속 팀 주요 담당 업무</span>
              <ul className="org-duty-list">
                {detail.duties.map((d) => (
                  <li key={d.title}>
                    <strong>{d.title}:</strong> {d.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="org-detail-section">
            <span className="org-cell-label">팀장 및 등록된 구성원</span>
            {detail.members.length > 0 ? (
              <div className="org-member-chips">
                {detail.members.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="org-member-chip"
                    onClick={() => onSelectMember?.(m)}
                  >
                    <img src={m.photo} alt={m.name} />
                    <div>
                      <strong>
                        {m.name} ({m.relation})
                      </strong>
                      <span>{m.jobTitle}</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <p
                className="muted"
                style={{ margin: "6px 0 0", fontSize: "0.86rem" }}
              >
                현재 등록된 개별 구성원 프로필은 없어요. 입사 후 사내 조직도에서
                전체 구성원을 확인할 수 있어요.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
