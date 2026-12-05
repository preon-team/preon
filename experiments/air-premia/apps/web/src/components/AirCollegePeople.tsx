import { AIR_PREMIA_HR_TEAM_PROFILE } from "../demo/air-premia-content";
import type { PreboardingConfig } from "../demo/contracts";
import "./air-people.css";

export function AirCollegePeople({
  config,
  department,
}: {
  config: PreboardingConfig;
  department: string;
}) {
  const isHrTeam = department === "인사팀";

  return (
    <section className="air-people" aria-labelledby="air-people-title">
      <header className="air-people-heading">
        <h2 id="air-people-title">
          {config.teamIntroTitle || `함께 일하게 될 ${department}을 소개합니다.`}
        </h2>
        <p>
          {isHrTeam
            ? AIR_PREMIA_HR_TEAM_PROFILE.summary
            : config.teamIntroSummary || `${department} 업무와 협업 동료를 확인하세요.`}
        </p>
      </header>

      {isHrTeam && (
        <ul className="apb-tag-list" aria-label="인사팀 주요 업무 영역">
          {AIR_PREMIA_HR_TEAM_PROFILE.workAreas.map((area) => (
            <li key={area}>{area}</li>
          ))}
        </ul>
      )}

      <section className="air-team-work" aria-labelledby="air-team-work-title">
        <h3 id="air-team-work-title">우리 팀의 주요 업무</h3>
        <ul>
          {config.teamDuties.map((duty) => (
            <li key={duty.title}>
              <strong>{duty.title}</strong>
              <p>{duty.detail}</p>
            </li>
          ))}
        </ul>
      </section>

      <h3 className="air-people-grid-title">첫 출근에 만나는 동료</h3>
      <div className="air-people-grid">
        {config.teamMembers.map((person) => (
          <article key={person.id} className="air-person-card">
            <div className="air-person-portrait">
              <img
                src={person.photo}
                alt=""
                loading="lazy"
                width={320}
                height={320}
              />
              <span className="air-person-role">{person.relation}</span>
            </div>
            <header>
              <h4>{person.name}</h4>
              <p>{person.jobTitle}</p>
            </header>
            <dl>
              <div>
                <dt>담당 업무</dt>
                <dd>{person.workSummary}</dd>
              </div>
              <div>
                <dt>이럴 때 물어보세요</dt>
                <dd>{person.helpWhen}</dd>
              </div>
            </dl>
            <footer>
              <strong>첫 만남 · {person.firstDayTime}</strong>
              <span>{person.firstDayPlace}</span>
            </footer>
          </article>
        ))}
      </div>

      {isHrTeam && (
        <section
          className="apb-card apb-collab-matrix"
          aria-labelledby="apb-collab-title"
        >
          <header>
            <h3 id="apb-collab-title">주요 협업 관계 안내</h3>
            <p>입사 후 업무 상황에 따라 주로 소통하게 되는 협업 역할입니다.</p>
          </header>
          <dl className="apb-collab-list">
            {AIR_PREMIA_HR_TEAM_PROFILE.collaborators.map((item) => (
              <div key={item.target}>
                <dt>{item.target}</dt>
                <dd>
                  <strong>{item.role}</strong>
                  <span>문의 상황 · {item.when}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </section>
  );
}
