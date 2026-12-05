import assert from "node:assert/strict";
import test from "node:test";
import { fileURLToPath, URL } from "node:url";
import { createServer } from "vite";

test("OJT opens only for an accepted onboarding hire with a published, scheduled OJT", async (t) => {
  const web = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: { middlewareMode: true, watch: null, ws: false },
  });
  t.after(() => web.close());
  const { earliestOjtStart, isOjtActivity, opensOjtPractice } =
    await web.ssrLoadModule("/src/ojt/integration.ts");
  const activity = {
    id: "ojt-16",
    contentId: "published-16",
    ojtCode: "OJT-16",
    activityType: "ojt_mission",
    stageId: "week1",
    dayOffset: 1,
    startTime: "14:00",
  };
  const hire = {
    startDate: "2026-12-07",
    onboardingPhase: "onboarding",
    offerAccepted: true,
    assignedActivities: [
      {
        ...activity,
        id: "other-activity",
        activityType: "online_learning",
        dayOffset: 0,
      },
      activity,
    ],
  };
  const published = {
    id: "published-16",
    ojtCode: "OJT-16",
    status: "published",
  };
  assert.equal(
    earliestOjtStart(hire, [published]),
    Date.parse("2026-12-08T05:00:00Z"),
  );
  assert.equal(
    earliestOjtStart(hire, [published], "ojt-16"),
    earliestOjtStart(hire, [published]),
  );
  const legacyQuiz = {
    ...published,
    ojtCode: undefined,
    steps: [{ id: "legacy-quiz" }],
  };
  const day2 = {
    ...activity,
    id: "act-2",
    ojtCode: undefined,
    kind: "B",
    activityType: "office_explore",
    completionPolicy: "office_visit_pass",
  };
  assert.equal(opensOjtPractice(day2, legacyQuiz), true);
  assert.equal(opensOjtPractice(activity, published), true);
  assert.equal(
    opensOjtPractice(
      {
        ...day2,
        activityType: "auditorium",
        completionPolicy: "auditorium_sessions",
      },
      legacyQuiz,
    ),
    false,
  );
  assert.equal(
    opensOjtPractice(
      {
        ...day2,
        activityType: "team_meeting",
        completionPolicy: "admin_attendance",
      },
      legacyQuiz,
    ),
    false,
  );
  assert.equal(opensOjtPractice(day2, { ...legacyQuiz, steps: [] }), false);

  const legacyActivity = {
    ...activity,
    ojtCode: undefined,
    activityType: undefined,
    kind: "C",
  };
  assert.equal(isOjtActivity(legacyActivity, published), true);
  assert.equal(isOjtActivity({ ...legacyActivity, kind: "A" }), false);
  assert.equal(
    earliestOjtStart({ ...hire, assignedActivities: [legacyActivity] }, [
      published,
    ]),
    Date.parse("2026-12-08T05:00:00Z"),
  );
  assert.equal(
    earliestOjtStart(hire, [{ ...published, ojtCode: "OJT-01" }]),
    null,
  );
  assert.equal(earliestOjtStart(hire, [published], "other-activity"), null);
  assert.equal(
    earliestOjtStart(hire, [{ ...published, status: "approved" }]),
    null,
  );
  assert.equal(earliestOjtStart(hire, []), null);
  assert.equal(
    earliestOjtStart({ ...hire, assignedActivities: [] }, [published]),
    null,
  );
  assert.equal(
    earliestOjtStart({ ...hire, onboardingPhase: "preboarding" }, [published]),
    null,
  );
  assert.equal(
    earliestOjtStart({ ...hire, offerAccepted: false }, [published]),
    null,
  );
  assert.equal(
    earliestOjtStart({ ...hire, startDate: "2026-02-30" }, [published]),
    null,
  );
});
