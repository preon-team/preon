import { AIR_PREMIA_HQ_ARRIVAL } from "../demo/air-premia-content";
import { onboardingPlan } from "../demo/air-first-day";
import type { FirstDayEvent } from "../demo/contracts";
import { addDaysToIsoDate, formatKoreanDate } from "../demo/helpers";

export function AirOnboardingSchedule({
  startDate,
  firstDaySchedule,
  firstDayLocation,
}: {
  startDate: string;
  firstDaySchedule?: readonly FirstDayEvent[] | undefined;
  firstDayLocation?: string | undefined;
}) {
  const expectations = AIR_PREMIA_HQ_ARRIVAL.initialExpectations;

  return (
    <>
      <section
        className="gc-onboarding-plan"
        aria-labelledby="gc-onboarding-plan-title"
      >
        <header>
          <div>
            <h2 id="gc-onboarding-plan-title">첫 출근 예정 일정</h2>
            <p>
              본사 입사 첫날과 초기 적응 흐름입니다. 세부 일정은 담당자 안내에 따라 조정될 수 있습니다.
            </p>
          </div>
          <span className="pill pill-neutral">예정 일정</span>
        </header>
        <ol className="gc-onboarding-milestones">
          {onboardingPlan.map((phase) => {
            const date = addDaysToIsoDate(startDate, phase.dayOffset);
            const events =
              phase.dayOffset === 0 &&
              firstDaySchedule &&
              firstDaySchedule.length > 0
                ? firstDaySchedule.map((ev) => ({
                    key: ev.id,
                    time: ev.time,
                    name: ev.title,
                    place: ev.place,
                    person: ev.personName,
                  }))
                : phase.events.map((ev) => ({
                    key: `${ev.time}-${ev.name}`,
                    time: ev.time,
                    name: ev.name,
                    place: ev.place,
                    person: ev.person,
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
                    <ul className="apb-schedule-rows">
                      {events.map((event) => (
                        <li key={event.key} className="apb-schedule-row">
                          <time>{event.time}</time>
                          <div className="apb-schedule-body">
                            <strong>{event.name}</strong>
                            <span className="apb-schedule-meta">
                              <span>장소 · {event.place}</span>
                              <span>담당 · {event.person}</span>
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <p>
                      <strong>확인 포인트</strong> {phase.outcome}
                    </p>
                  </div>
                </details>
              </li>
            );
          })}
        </ol>
      </section>

      <section
        className="apb-card apb-expectations-card"
        aria-labelledby="apb-expectations-title"
      >
        <header>
          <span className="apb-eyebrow">FIRST WEEK DIALOGUE</span>
          <h2 id="apb-expectations-title">{expectations.title}</h2>
          <p>{expectations.intro}</p>
        </header>
        <ul className="apb-expectations-list">
          {expectations.topics.map((topic, index) => (
            <li key={topic}>
              <span>{String(index + 1).padStart(2, "0")}</span>
              <strong>{topic}</strong>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
