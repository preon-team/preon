import type { PreboardingConfig } from "../demo/contracts";
import "./air-people.css";

export function AirCollegePeople({ config, department }: { config: PreboardingConfig; department: string }) {
  return (
    <section className="air-people" aria-labelledby="air-people-title">
      <header className="air-people-heading">
        <h2 id="air-people-title">함께 일하는 사람들</h2>
        <p>{department} 업무와 첫날 만나는 동료를 확인하세요.</p>
      </header>
      <section className="air-team-work" aria-labelledby="air-team-work-title">
        <h3 id="air-team-work-title">우리 팀의 주요 업무</h3>
        <ul>{config.teamDuties.map((duty) => (
          <li key={duty.title}><strong>{duty.title}</strong><p>{duty.detail}</p></li>
        ))}</ul>
      </section>
      <h3 className="air-people-grid-title">첫 출근에 만나는 동료</h3>
      <div className="air-people-grid">
        {config.teamMembers.map((person) => (
          <article key={person.id} className="air-person-card">
            <div className="air-person-portrait">
              <img src={person.photo} alt="" loading="lazy" width={320} height={320} />
              <span className="air-person-role">{person.relation}</span>
            </div>
            <header>
              <h4>{person.name}</h4>
              <p>{person.jobTitle}</p>
            </header>
            <dl>
              <div><dt>담당 업무</dt><dd>{person.workSummary}</dd></div>
              <div><dt>이럴 때 물어보세요</dt><dd>{person.helpWhen}</dd></div>
            </dl>
            <footer><strong>첫 만남 · {person.firstDayTime}</strong><span>{person.firstDayPlace}</span></footer>
          </article>
        ))}
      </div>
    </section>
  );
}
