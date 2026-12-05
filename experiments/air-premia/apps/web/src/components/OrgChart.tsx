import { useMemo, useState } from "react";
import type { OrgDepartment, TeamMemberProfile } from "../demo/contracts";

interface OrgChartProps {
  companyName: string;
  myTeamName: string;
  departments: OrgDepartment[];
  teamMembers: TeamMemberProfile[];
  teamDuties: { title: string; detail: string }[];
  onSelectMember?: (member: TeamMemberProfile) => void;
}

type OrgSelection =
  | { kind: "root" }
  | { kind: "department"; departmentName: string }
  | { kind: "team"; departmentName: string; teamName: string };

export function OrgChart({
  companyName,
  myTeamName,
  departments,
  teamMembers,
  teamDuties,
  onSelectMember,
}: OrgChartProps) {
  const myDeptName = useMemo(
    () =>
      departments.find((d) => d.teams.some((t) => t.name === myTeamName))
        ?.name ?? "",
    [departments, myTeamName],
  );

  const [selection, setSelection] = useState<OrgSelection>(() =>
    myDeptName
      ? { kind: "team", departmentName: myDeptName, teamName: myTeamName }
      : { kind: "root" },
  );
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
        eyebrow: "공개 자료",
        title: `${companyName} 주요 조직과 업무`,
        isMine: false,
        departmentName: `${departments.length}개 분야 · ${totalTeams}개 업무`,
        description: `공개 자료로 확인한 항공사 업무를 분야별로 묶었어요.`,
        members: [] as TeamMemberProfile[],
        duties: [] as { title: string; detail: string }[],
      };
    }

    const dep = departments.find((d) => d.name === selection.departmentName);
    if (!dep) return null;

    if (selection.kind === "department") {
      const isMyDept = dep.name === myDeptName;
      const depTeamNames = new Set(dep.teams.map((t) => t.name));
      const members = teamMembers.filter((m) => depTeamNames.has(m.department));

      return {
        eyebrow: "업무 분야",
        title: dep.name,
        isMine: isMyDept,
        departmentName: dep.name,
        description: `${dep.teams.map((t) => t.name).join(" · ")} 업무를 살펴보세요.`,
        members,
        duties: [] as { title: string; detail: string }[],
      };
    }

    const team = dep.teams.find((t) => t.name === selection.teamName);
    if (!team) return null;

    const isMine = team.name === myTeamName;
    const members = teamMembers.filter((m) => m.department === team.name);

    return {
      eyebrow: dep.name,
      title: team.name,
      isMine,
      departmentName: dep.name,
      description: team.description,
      members,
      duties: isMine ? teamDuties : [],
    };
  }, [
    companyName,
    departments,
    myDeptName,
    myTeamName,
    selection,
    teamDuties,
    teamMembers,
  ]);

  return (
    <div className="org-v31-shell" aria-label="에어프레미아 주요 조직과 업무">
      <div className="org-v31-topbar">
        <div>
          <h2>에어프레미아 주요 조직과 업무</h2>
          <p className="muted">
            공개 채용·회사 자료에 나온 조직과 직무를 교육용으로 묶었어요. 항목을
            누르면 하는 일을 볼 수 있어요.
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
            내 실습 직무 보기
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
          {/* Company overview */}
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
              <strong>조직과 업무</strong>
            </button>
          </div>

          {/* Vertical trunk from Root to horizontal bus */}
          <div className="org-trunk-down" aria-hidden="true" />

          {/* Work areas and roles from public sources */}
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
                        {isMyDept ? "내 실습 분야" : "업무 분야"}
                      </span>
                      <strong>{dep.name}</strong>
                    </button>
                    <button
                      type="button"
                      className="org-collapse-btn"
                      onClick={() => toggleDeptCollapse(dep.name)}
                      aria-expanded={!isCollapsed}
                      aria-label={`${dep.name} 업무 ${isCollapsed ? "펼치기" : "접기"}`}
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
                                    내 실습 직무
                                  </span>
                                )}
                              </div>
                              <span className="org-team-brief">
                                {team.description}
                              </span>
                              {countMembers > 0 && (
                                <span className="org-team-members-hint">
                                  예시 동료 {countMembers}명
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
                  <span className="pill pill-brand">내 실습 직무</span>
                )}
              </div>
              <h3>{detail.title}</h3>
              <p className="org-detail-desc">{detail.description}</p>
            </div>
          </div>

          <div className="org-detail-cell">
            <span className="org-cell-label">업무 분야</span>
            <strong>{detail.departmentName}</strong>
          </div>

          {detail.duties.length > 0 && (
            <div className="org-detail-section">
              <span className="org-cell-label">
                내 실습 직무 주요 담당 업무
              </span>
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
            <span className="org-cell-label">교육용 예시 동료</span>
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
                이 직무에 등록된 교육용 동료가 없어요.
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
