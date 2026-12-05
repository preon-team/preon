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
              본사 입사 첫날과 초기 적응 흐름을 미리 살펴볼 수 있는 예정 일정입니다.
              실제 세부 일정은 소속팀 및 인사 담당자의 안내에 따라 달라질 수 있습니다.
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
                    name: `${ev.title} — ${ev.tasks[0] ?? ev.place}`,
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
