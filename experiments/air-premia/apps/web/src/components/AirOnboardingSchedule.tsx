import type { FirstDayEvent } from "../demo/contracts";
import { addDaysToIsoDate, formatKoreanDate } from "../demo/helpers";
import { onboardingPlan } from "../demo/air-first-day";

export function AirOnboardingSchedule({
  startDate,
  firstDaySchedule,
  firstDayLocation,
}: {
  startDate: string;
  firstDaySchedule?: readonly FirstDayEvent[] | undefined;
  firstDayLocation?: string | undefined;
}) {
  return (
    <section
      className="gc-onboarding-plan"
      aria-labelledby="gc-onboarding-plan-title"
    >
      <header>
        <div>
          <h2 id="gc-onboarding-plan-title">온보딩 일정</h2>
          <p>출근 등록부터 첫 업무 인계까지, 피플팀이 등록한 예정 일정이에요.</p>
        </div>
        <span className="pill pill-neutral">예정 일정</span>
      </header>
      <ol className="gc-onboarding-milestones">
        {onboardingPlan.map((phase) => {
          const date = addDaysToIsoDate(startDate, phase.dayOffset);
          const events =
            phase.dayOffset === 0 && firstDaySchedule && firstDaySchedule.length > 0
              ? firstDaySchedule.map((ev) => ({
                  key: ev.id,
                  time: ev.time,
                  name: `${ev.title} (${ev.place} · ${ev.personName})`,
                }))
              : phase.events.map((ev) => ({
                  key: `${ev.time}-${ev.name}`,
                  time: ev.time,
                  name: ev.name,
                }));
          const placeLabel =
            phase.dayOffset === 0 && firstDayLocation
              ? firstDayLocation
              : phase.place;
          return (
            <li key={phase.milestone}>
              <details open={phase.dayOffset === 0 ? true : undefined}>
                <summary>
                  <span className="gc-plan-date">
                    <strong>{phase.milestone}</strong>
                    <time dateTime={date}>{formatKoreanDate(date)}</time>
                  </span>
                  <span className="gc-plan-name">
                    <strong>{phase.title}</strong>
                    <small>{placeLabel}</small>
                  </span>
                  <span className="gc-plan-chevron" aria-hidden="true">
                    ⌄
                  </span>
                </summary>
                <div className="gc-plan-details">
                  <ul>
                    {events.map((event) => (
                      <li key={event.key}>
                        <time>{event.time}</time>
                        <span>{event.name}</span>
                      </li>
                    ))}
                  </ul>
                  <p>
                    <strong>마칠 일</strong> {phase.outcome}
                  </p>
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
