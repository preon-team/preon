import { useMemo, useState } from "react";
import {
  AIR_PREMIA_AFFILIATE_LABS,
  AIR_PREMIA_ORG_COLLABORATION,
} from "../demo/air-premia-content";
import type { PreboardingConfig } from "../demo/contracts";
import "./air-organization-chart.css";

export function AirOrganizationChart({
  department,
  config,
}: {
  department: string;
  config: PreboardingConfig;
}) {
  if (!config.departments.some(({ teams }) => teams.length > 0)) return null;
  return <AirOrganizationTree department={department} config={config} />;
}

function AirOrganizationTree({
  department,
  config,
}: {
  department: string;
  config: PreboardingConfig;
}) {
  const myTeamName = department;
  const divisions = useMemo(
    () =>
      config.departments
        .filter(({ teams }) => teams.length > 0)
        .map((division) => ({
          ...division,
          summary: division.name,
        })),
    [config.departments],
  );

  const filters = useMemo(
    () => [
      { key: "all", label: "전체 보기" },
      { key: "mine", label: `★ 내 소속 (${department})` },
      ...divisions.map((div) => ({ key: div.name, label: div.name })),
    ],
    [department, divisions],
  );

  const teamMeta = useMemo(
    () =>
      Object.fromEntries(
        config.departments.flatMap((division) =>
          division.teams.map((team) => [
            team.name,
            {
              work: team.description,
              location: division.name,
              whenToContact: AIR_PREMIA_ORG_COLLABORATION[team.name],
              groupName: division.name,
              badge: team.name === "인사팀" || team.name === "피플팀",
            },
          ]),
        ),
      ),
    [config.departments],
  );

  const [activeFilter, setActiveFilter] = useState<string>("all");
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
      divName !== activeFilter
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
    <section className="gc-orgx air-org" aria-labelledby="gc-admin-org-title">
      <header className="gc-orgx-header">
        <div>
          <img
            className="air-org-logo"
            src="/ojt-brand/air-premia-logo.png"
            alt="에어프레미아"
            width={477}
            height={57}
          />
          <h1 id="gc-admin-org-title">에어프레미아의 조직과 주요 업무</h1>
          <p>
            <strong>{department}</strong>과 함께 협업하는 주요 조직·기능을 영역별로
            살펴보세요. 아래 분류는 기능별 탐색을 위한 안내이며 공식 보고 체계와는
            다를 수 있습니다.
          </p>
        </div>
        <span className="air-org-scope">기능별 조직 안내</span>
      </header>

      <div className="gc-orgx-toolbar">
        <div
          className="gc-orgx-filters"
          role="group"
          aria-label="업무 영역별 필터"
        >
          {filters.map((filter) => (
            <button
              key={filter.key}
              type="button"
              aria-pressed={activeFilter === filter.key}
              className={`gc-orgx-chip${activeFilter === filter.key ? " is-active" : ""}`}
              onClick={() => setActiveFilter(filter.key)}
            >
              {filter.label}
            </button>
          ))}
        </div>
        <div className="gc-orgx-search-wrap">
          <input
            type="search"
            className="gc-orgx-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="조직·업무 검색 (예: 인사, 보안, RM, 정비, 화물)"
            aria-label="조직 또는 업무 키워드 검색"
          />
          {(query || activeFilter !== "all") && (
            <span className="gc-orgx-count">
              {matchedTeamsCount}/{totalTeams}개 항목
            </span>
          )}
        </div>
      </div>

      {isFiltering && matchedTeamsCount === 0 && (
        <p className="air-org-no-results" role="status">
          검색 조건에 맞는 조직이 없어요. 다른 업무나 조직 이름으로 검색해 보세요.
        </p>
      )}

      <div className="gc-orgx-canvas">
        <div className="gc-orgx-tree">
          <div className="gc-orgx-tree-root-col">
            <div className="gc-orgx-root">
              <span className="gc-orgx-root-sub">AIR PREMIA</span>
              <strong>주요 기능</strong>
              <span className="gc-orgx-root-meta">
                {divisions.length}개 영역 · {totalTeams}개
              </span>
            </div>
          </div>

          <ul className="gc-orgx-rows" aria-label="기능별 조직과 주요 업무 안내">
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
                              <em className="gc-orgx-chip-tag">입사 안내</em>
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

      <aside
        className="gc-orgx-spotlight"
        aria-live="polite"
        aria-label="선택한 조직 협업 안내"
      >
        <div className="gc-orgx-spotlight-main">
          <div className="gc-orgx-spotlight-badges">
            <span className="gc-orgx-spot-div">
              {selectedEntry.division.name}
            </span>
            {selectedEntry.team.name === myTeamName ? (
              <span className="gc-orgx-pill gc-orgx-pill-mine">
                ★ 내 소속 조직
              </span>
            ) : (
              <span className="gc-orgx-pill gc-orgx-pill-collab">
                협업 조직 · 기능
              </span>
            )}
          </div>
          <h3>{selectedEntry.team.name}</h3>
          <p className="gc-orgx-spot-work">
            {selectedEntry.meta?.work ?? selectedEntry.division.summary}
          </p>
          {selectedEntry.meta?.whenToContact && (
            <div className="gc-orgx-spot-when">
              <strong>협업 맥락</strong>
              <span>{selectedEntry.meta.whenToContact}</span>
            </div>
          )}
        </div>
      </aside>

      <aside className="apb-affiliate-card" aria-label="별도 관계사 안내">
        <div>
          <span className="apb-pill apb-tone-waiting">
            {AIR_PREMIA_AFFILIATE_LABS.badge}
          </span>
          <h3>{AIR_PREMIA_AFFILIATE_LABS.name}</h3>
          <p>{AIR_PREMIA_AFFILIATE_LABS.description}</p>
        </div>
        <a
          className="apb-btn apb-btn-ghost apb-btn-sm"
          href={AIR_PREMIA_AFFILIATE_LABS.url}
          target="_blank"
          rel="noreferrer"
        >
          관계사 소개 보기 <span aria-hidden="true">↗</span>
        </a>
      </aside>
    </section>
  );
}
