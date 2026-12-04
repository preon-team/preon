import { useMemo, useState } from "react";
import type { PreboardingConfig } from "../demo/contracts";
import "./air-organization-chart.css";

type FilterKey = "all" | "mine" | "hr" | "operations" | "safety" | "service";
type Topic = Exclude<FilterKey, "all" | "mine">;
const topics: readonly Topic[] = ["operations", "safety", "service", "hr"];
const FILTERS: readonly { key: FilterKey; label: string }[] = [
  { key: "all", label: "전체 보기" },
  { key: "mine", label: "내 소속" },
  { key: "operations", label: "운항 협업" },
  { key: "safety", label: "정비·안전" },
  { key: "service", label: "객실·공항" },
  { key: "hr", label: "사업·인사" },
];
const collaborationExamples: Record<string, string> = {
  운항본부: "운항 일정과 현장 안내의 기준이 달라졌을 때 확인해요.",
  "운영센터(OCC)": "출발 시각이나 탑승구 변경이 확정됐는지 확인해요.",
  정비본부: "정비로 지연될 때 고객에게 안내할 수 있는 범위를 확인해요.",
  안전보안실: "보안이나 안전 관련 이상 상황을 발견했을 때 정해진 보고 경로를 확인해요.",
  객실승무: "휠체어 지원이나 탑승 지원이 필요한 고객의 안내 사항을 인계해요.",
  "공항 여객서비스": "탑승구가 바뀌면 운영센터에서 확정 내용을 확인하고 안내 데스크와 탑승구에 같은 정보를 공유해요.",
  화물사업: "여객 업무 중 승객 수하물과 별도인 화물 문의를 받았을 때 담당 경로를 확인해요.",
  피플팀: "입사 서류, 출입증 발급, 첫 출근 일정이 궁금할 때 문의해요.",
};

export function AirOrganizationChart({ department, config }: { department: string; config: PreboardingConfig }) {
  if (!config.departments.some(({ teams }) => teams.length > 0)) return null;
  return <AirOrganizationTree department={department} config={config} />;
}

function AirOrganizationTree({ department, config }: { department: string; config: PreboardingConfig }) {
  const myTeamName = department;
  const divisions = useMemo(() => config.departments.filter(({ teams }) => teams.length > 0).map((division) => ({
    ...division,
    summary: division.name,
  })), [config.departments]);
  const teamMeta = useMemo(() => Object.fromEntries(config.departments.flatMap((division, index) =>
    division.teams.map((team) => [team.name, {
      work: team.description,
      location: division.name,
      whenToContact: collaborationExamples[team.name],
      categories: [topics[index] ?? "operations"],
      badge: team.name === "피플팀",
    }]),
  )), [config.departments]);
  const [activeFilter, setActiveFilter] = useState<FilterKey>("all");
  const [query, setQuery] = useState("");
  const [selectedTeam, setSelectedTeam] = useState<string>(myTeamName);

  const normalizedQuery = query.trim().toLowerCase();

  const teamMatches = (teamName: string, divName: string): boolean => {
    const meta = teamMeta[teamName];
    const isMine = teamName === myTeamName;

    if (activeFilter === "mine" && !isMine) return false;
    if (
      activeFilter !== "all" &&
      activeFilter !== "mine" &&
      !(meta?.categories.includes(activeFilter) ?? false)
    ) {
      return false;
    }

    if (!normalizedQuery) return true;
    const haystack = [
      teamName,
      divName,
      meta?.work ?? "",
      meta?.location ?? "",
      meta?.whenToContact ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  };

  const selectedEntry = useMemo(() => {
    for (const div of divisions) {
      const found = div.teams.find((t) => t.name === selectedTeam);
      if (found) {
        return { division: div, team: found, meta: teamMeta[found.name] };
      }
    }
    const fallbackDiv = divisions[0]!;
    const fallbackTeam = fallbackDiv.teams[0]!;
    return {
      division: fallbackDiv,
      team: fallbackTeam,
      meta: teamMeta[fallbackTeam.name],
    };
  }, [divisions, selectedTeam, teamMeta]);

  const totalTeams = divisions.reduce((sum, div) => sum + div.teams.length, 0);
  const matchedTeamsCount = divisions.reduce(
    (sum, div) =>
      sum + div.teams.filter((t) => teamMatches(t.name, div.name)).length,
    0,
  );
  const isFiltering = activeFilter !== "all" || normalizedQuery !== "";

  return (
    <section
      className="gc-orgx air-org"
      aria-labelledby="gc-admin-org-title"
    >
      <header className="gc-orgx-header">
        <div>
          <img className="air-org-logo" src="/ojt-brand/air-premia-logo.png" alt="에어프레미아" width={477} height={57} />
          <h1 id="gc-admin-org-title">조직도와 협업 부서</h1>
          <p>
            <strong>{department}</strong>에서 함께 일하는 팀을 선택해 업무와 협업 상황을 확인하세요.
          </p>
        </div>
        <span className="air-org-scope">온보딩용 조직 안내</span>
      </header>

      {/* Interactive Filter + Search Bar */}
      <div className="gc-orgx-toolbar">
        <div className="gc-orgx-filters" role="group" aria-label="협업 주제별 필터">
          {FILTERS.map((filter) => (
            <button
              key={filter.key}
              type="button"
              aria-pressed={activeFilter === filter.key}
              className={`gc-orgx-chip${activeFilter === filter.key ? " is-active" : ""}`}
              onClick={() => setActiveFilter(filter.key)}
            >
              {filter.key === "mine" ? `★ 내 소속 (${department})` : filter.label}
            </button>
          ))}
        </div>
        <div className="gc-orgx-search-wrap">
          <input
            type="search"
            className="gc-orgx-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="부서·업무 검색 (예: 운항, 탑승, 여객, 피플팀)"
            aria-label="부서 또는 업무 키워드 검색"
          />
          {(query || activeFilter !== "all") && (
            <span className="gc-orgx-count">
              {matchedTeamsCount}/{totalTeams}개 팀
            </span>
          )}
        </div>
      </div>
      {isFiltering && matchedTeamsCount === 0 && (
        <p className="air-org-no-results" role="status">검색 조건에 맞는 팀이 없어요. 다른 업무나 팀 이름으로 검색해 보세요.</p>
      )}

      <div className="gc-orgx-canvas">
        <div className="gc-orgx-tree">
          <div className="gc-orgx-tree-root-col">
            <div className="gc-orgx-root">
              <span className="gc-orgx-root-sub">AIR PREMIA</span>
              <strong>본사</strong>
            </div>
          </div>

          <ul className="gc-orgx-rows" aria-label="업무 분야와 팀 계층 구조">
            {divisions.map((div) => {
              const isMyDiv =
                div.name === department ||
                div.teams.some((t) => t.name === myTeamName);
              const hasAnyMatch = div.teams.some((t) =>
                teamMatches(t.name, div.name),
              );
              const hasSelectedTeam = div.teams.some(
                (t) => t.name === selectedEntry.team.name,
              );

              return (
                <li
                  key={div.name}
                  className={`gc-orgx-row${isMyDiv ? " is-mine" : ""}${
                    hasSelectedTeam ? " is-active-row" : ""
                  }${isFiltering && !hasAnyMatch ? " is-dimmed" : ""}`}
                >
                  <button
                    type="button"
                    className="gc-orgx-div-node"
                    onClick={() => {
                      const firstMatch =
                        div.teams.find((t) => teamMatches(t.name, div.name)) ??
                        div.teams[0];
                      if (firstMatch) setSelectedTeam(firstMatch.name);
                    }}
                  >
                    <span className="gc-orgx-div-top">
                      <strong>{div.name}</strong>
                      {isMyDiv && (
                        <span className="gc-orgx-pill gc-orgx-pill-mine">
                          내 소속
                        </span>
                      )}
                    </span>
                  </button>
                  <ul className="gc-orgx-team-chips">
                    {div.teams.map((team) => {
                      const meta = teamMeta[team.name];
                      const isMyTeam = team.name === myTeamName;
                      const isSelected = selectedEntry.team.name === team.name;
                      const matched = teamMatches(team.name, div.name);

                      return (
                        <li key={team.name}>
                          <button
                            type="button"
                            className={`gc-orgx-team-chip${
                              isSelected ? " is-selected" : ""
                            }${isMyTeam ? " is-my-team" : ""}${
                              isFiltering && !matched ? " is-muted" : ""
                            }`}
                            aria-pressed={isSelected}
                            title={meta?.work ?? team.name}
                            onClick={() => setSelectedTeam(team.name)}
                          >
                            <span>{team.name}</span>
                            {isMyTeam && (
                              <em className="gc-orgx-chip-tag is-mine">★</em>
                            )}
                            {!isMyTeam && meta?.badge && (
                              <em className="gc-orgx-chip-tag">첫 출근</em>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      {/* Live Selected Team Collaboration Spotlight */}
      <aside
        className="gc-orgx-spotlight"
        aria-live="polite"
        aria-label="선택한 부서 협업 안내"
      >
        <div className="gc-orgx-spotlight-main">
          <div className="gc-orgx-spotlight-badges">
            <span className="gc-orgx-spot-div">
              {selectedEntry.division.name}
            </span>
            {selectedEntry.team.name === myTeamName ? (
              <span className="gc-orgx-pill gc-orgx-pill-mine">
                ★ 내 배정 부서
              </span>
            ) : (
              <span className="gc-orgx-pill gc-orgx-pill-collab">
                협업 부서
              </span>
            )}
          </div>
          <h3>{selectedEntry.team.name}</h3>
          <p className="gc-orgx-spot-work">
            {selectedEntry.meta?.work ?? selectedEntry.division.summary}
          </p>
          {selectedEntry.meta?.whenToContact && (
            <div className="gc-orgx-spot-when">
              <strong>이럴 때 협업해요</strong>
              <span>{selectedEntry.meta.whenToContact}</span>
            </div>
          )}
        </div>

      </aside>


    </section>
  );
}
