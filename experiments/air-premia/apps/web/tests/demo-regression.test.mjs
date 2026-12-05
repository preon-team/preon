import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoSrcDir = path.resolve(__dirname, "../src/demo");
const componentsSrcDir = path.resolve(__dirname, "../src/components");

let tempDir = "";
let engineMod;
let seedMod;
let validateMod;
let helpersMod;
let adminOperationsMod;
let spaceMapMod;
let auditoriumMapMod;
let modalFocusMod;
let preboardingStatusMod;

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "preon-web-demo-test-"));
  fs.writeFileSync(
    path.join(tempDir, "package.json"),
    JSON.stringify({ type: "module" }),
  );

  const files = [
    "contracts.ts",
    "helpers.ts",
    "adminOperations.ts",
    "seed.ts",
    "validate.ts",
    "airPremiaMigration.ts",
    "engine.ts",
    "mockAi.ts",
    "spaceMap.ts",
    "airportMap.ts",
    "auditoriumMap.ts",
    "preboarding-status.ts",
    "onboarding-plan.ts",
    "onboarding-route.ts",
  ];
  for (const file of files) {
    const src = fs.readFileSync(path.join(demoSrcDir, file), "utf8");
    const stripped = stripTypeScriptTypes(src, { mode: "strip" });
    const rewritten = stripped.replace(
      /(from\s+["'])(\.\/[^"']+)(["'])/g,
      (_m, p1, spec, p3) =>
        spec.endsWith(".js") ? `${p1}${spec}${p3}` : `${p1}${spec}.js${p3}`,
    );
    fs.writeFileSync(
      path.join(tempDir, file.replace(/\.ts$/, ".js")),
      rewritten,
    );
  }

  engineMod = await import(pathToFileURL(path.join(tempDir, "engine.js")).href);
  seedMod = await import(pathToFileURL(path.join(tempDir, "seed.js")).href);
  validateMod = await import(
    pathToFileURL(path.join(tempDir, "validate.js")).href
  );
  helpersMod = await import(
    pathToFileURL(path.join(tempDir, "helpers.js")).href
  );
  adminOperationsMod = await import(pathToFileURL(path.join(tempDir, "adminOperations.js")).href);
  spaceMapMod = await import(
    pathToFileURL(path.join(tempDir, "spaceMap.js")).href
  );
  preboardingStatusMod = await import(
    pathToFileURL(path.join(tempDir, "preboarding-status.js")).href
  );
  auditoriumMapMod = await import(
    pathToFileURL(path.join(tempDir, "auditoriumMap.js")).href
  );

  const modalFocusSrc = fs.readFileSync(
    path.join(componentsSrcDir, "modalFocus.ts"),
    "utf8",
  );
  fs.writeFileSync(
    path.join(tempDir, "modalFocus.js"),
    stripTypeScriptTypes(modalFocusSrc, { mode: "strip" }),
  );
  modalFocusMod = await import(
    pathToFileURL(path.join(tempDir, "modalFocus.js")).href
  );
});

after(() => {
  if (tempDir && fs.existsSync(tempDir)) {
    for (const entry of fs.readdirSync(tempDir)) {
      fs.unlinkSync(path.join(tempDir, entry));
    }
    fs.rmdirSync(tempDir);
  }
});

describe("PR #72 DEMO72-01~07 regression tests", () => {
  it("preserves other onboarding activity dates and prior attendance when an administrator moves general orientation", () => {
    const state = seedMod.createInitialDemoState();
    const hire = state.hires.find((person) => person.id === "hire-jimin");
    assert.ok(hire?.assignedJourneyVersion);
    const entries = (snapshot) => helpersMod.buildOperationalScheduleItems(snapshot, null)
      .flatMap((item) => item.attendees.filter((person) => person.hire.id === hire.id));
    const oldEntries = entries(state);
    const general = oldEntries.find((entry) => entry.meta.completionPolicy === "admin_attendance");
    const onlineAct = oldEntries.find((entry) => entry.meta.completionPolicy === "learning_pass");
    assert.ok(general && onlineAct);
    const newDate = helpersMod.addDaysToIsoDate(general.dateIso, 3);
    const changed = adminOperationsMod.updateAdminOperations({...state, hires: state.hires.map((person) =>
      person.id === hire.id ? {...person, startDate: helpersMod.addDaysToIsoDate(person.startDate, 3)} : person)}, {
      hires: { [hire.id]: { siteId: "airport", status: "scheduled", documentDue: "", scheduleAnchor: hire.startDate,
        scheduleDates: { [general.activity.id]: newDate }, sessionOverrides: { [general.activity.id]: { owner: "QA 담당", location: "QA 교육장" } },
        arrivalOverride: { location: "QA 공항 집결", time: "08:30", contact: "" } } },
    }, "입사 정보 변경", "합성 데이터").next;
    assert.ok(validateMod.isValidDemoState(JSON.parse(JSON.stringify(changed))));
    assert.equal(adminOperationsMod.hireArrival(changed, changed.hires.find((person) => person.id === hire.id)).location, "QA 공항 집결");
    assert.equal(entries(changed).find((item) => item.activity.id === onlineAct.activity.id).dateIso, onlineAct.dateIso);
    const changedGeneral = entries(changed).find((item) => item.activity.id === general.activity.id);
    assert.equal(changedGeneral.dateIso, newDate);
    assert.equal(changedGeneral.meta.ownerName, "QA 담당");
    assert.deepEqual(changed.attendanceRecords, state.attendanceRecords);
    assert.equal(validateMod.isValidDemoState({ ...changed, adminOperations: { site: { worksites: [{}] } } }), false);
  });

  it("updates legacy company demo copy without resetting onboarding or submissions", () => {
    const previous = seedMod.createInitialDemoState();
    previous.companyName = "한빛테크";
    previous.preboardingConfig.companyIntro =
      "한빛테크는 일하는 사람들의 작은 불편을 해결하는 협업 도구와 프로덕트를 만드는 기술 기업입니다. 누구나 첫날부터 맥락을 이해하고 주도적으로 일할 수 있는 문화를 지향합니다.";
    previous.preboardingConfig.departments = [
      {
        name: "제품·디자인본부",
        teams: [{ name: "프로덕트 디자인팀", description: "디자인" }],
      },
    ];
    previous.preboardingConfig.welcomeHeadline = "관리자가 작성한 환영 문구";
    previous.hires[0].department = "프로덕트 디자인팀";
    previous.hires[0].preboardingStep = 2;
    const result = validateMod.migratePersistedDemoState(
      JSON.stringify(previous),
    );
    assert.equal(result.migrated, true);
    assert.equal(result.state.companyName, "에어프레미아");
    assert.equal(
      result.state.preboardingConfig.departments.length,
      seedMod.INITIAL_PREBOARDING_CONFIG.departments.length,
    );
    assert.equal(
      result.state.preboardingConfig.welcomeHeadline,
      "관리자가 작성한 환영 문구",
    );
    assert.equal(result.state.hires[0].department, "공항 여객서비스");
    assert.equal(result.state.hires[0].preboardingStep, 2);
    assert.deepEqual(result.state.documents, previous.documents);
    assert.deepEqual(
      result.state.hires.map((hire) => hire.completions),
      previous.hires.map((hire) => hire.completions),
    );
    assert.deepEqual(
      result.state.learningCheckpoints,
      previous.learningCheckpoints,
    );
    assert.equal(
      validateMod.migratePersistedDemoState(JSON.stringify(result.state))
        .migrated,
      false,
    );
  });

  it("DEMO72-01: blocks replacing an existing assigned hire snapshot while allowing initial assignment for unassigned hires", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Seed an additional published onboarding content and add it to v2 draft
    const withAddon = {
      ...s0,
      contents: [
        ...s0.contents,
        {
          ...s0.contents[1],
          id: "cnt-onboarding-extra",
          title: "추가 온보딩 기준 확인",
        },
      ],
    };
    const addRes = engineMod.commitDemoMutation(storage, withAddon, (prev) =>
      engineMod.buildAddActivityToDraftJourney(
        prev,
        "cnt-onboarding-extra",
        "week1",
        "team-library",
        true,
      ),
    );
    assert.equal(addRes.ok, true);

    const v2Published = {
      ...addRes.state,
      publishedJourneys: [
        {
          version: 2,
          title: "신규 입사자 표준 온보딩 v2",
          published: true,
          publishedAt: "2026-11-29 12:00",
          activities: addRes.state.draftJourney.activities.map((a) => ({
            ...a,
          })),
        },
        ...addRes.state.publishedJourneys,
      ],
    };
    storage.setItem(engineMod.STORAGE_KEY, JSON.stringify(v2Published));

    // Attempt to overwrite existing assigned hire (김서연 v1, 3 required) -> MUST BE BLOCKED
    const blocked = engineMod.commitDemoMutation(storage, v2Published, (prev) =>
      engineMod.buildAssignJourneyToHire(prev, "hire-seoyeon", 2, true),
    );
    assert.equal(blocked.ok, false);
    assert.equal(blocked.kind, "rejected");
    const seoyeonAfter = blocked.state.hires.find(
      (h) => h.id === "hire-seoyeon",
    );
    assert.equal(seoyeonAfter.assignedJourneyVersion, 1);
    assert.equal(helpersMod.summarizeProgress(seoyeonAfter).requiredCount, 3);

    // Initial assignment for unassigned hire (최민수) -> MUST SUCCEED with v2 (4 required)
    const assigned = engineMod.commitDemoMutation(
      storage,
      v2Published,
      (prev) => engineMod.buildAssignJourneyToHire(prev, "hire-minsu", 2, true),
    );
    assert.equal(assigned.ok, true);
    const minsuAfter = assigned.state.hires.find((h) => h.id === "hire-minsu");
    assert.equal(minsuAfter.assignedJourneyVersion, 2);
    assert.equal(helpersMod.summarizeProgress(minsuAfter).requiredCount, 4);
  });

  it("DEMO72-02: rejects stale tab snapshot overwrite and syncs latest revision instead of losing v2 submission", () => {
    const sharedStorage = createMemoryStorage();
    const { state: tabA } = engineMod.loadPersistedDemoState(sharedStorage);
    const tabB = JSON.parse(JSON.stringify(tabA));

    // Tab A submits normal file (v2)
    const resA = engineMod.commitDemoMutation(sharedStorage, tabA, (prev) =>
      engineMod.buildSubmitSyntheticDocument(
        prev,
        "doc-seoyeon-security",
        "tabA_v2.pdf",
        false,
        "김서연 (합성)",
      ),
    );
    assert.equal(resA.ok, true);
    const docAfterA = resA.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(docAfterA.latestReceivedVersion, 2);
    assert.equal(docAfterA.submissions.length, 2);

    // Tab B still holds stale revision 1 and attempts to submit -> MUST BE REJECTED & SYNCED to Tab A's v2
    const resBStale = engineMod.commitDemoMutation(
      sharedStorage,
      tabB,
      (prev) =>
        engineMod.buildSubmitSyntheticDocument(
          prev,
          "doc-seoyeon-security",
          "tabB_stale.pdf",
          false,
          "김서연 (합성)",
        ),
    );
    assert.equal(resBStale.ok, false);
    assert.equal(resBStale.kind, "conflict");
    const docAfterConflict = resBStale.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(docAfterConflict.latestReceivedVersion, 2);
    assert.equal(docAfterConflict.submissions.length, 2);

    // Retrying from synced state in Tab B now appends v3 cleanly
    const resBRetry = engineMod.commitDemoMutation(
      sharedStorage,
      resBStale.state,
      (prev) =>
        engineMod.buildSubmitSyntheticDocument(
          prev,
          "doc-seoyeon-security",
          "tabB_v3.pdf",
          false,
          "김서연 (합성)",
        ),
    );
    assert.equal(resBRetry.ok, true);
    const docAfterRetry = resBRetry.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(docAfterRetry.latestReceivedVersion, 3);
    assert.equal(docAfterRetry.submissions.length, 3);
  });

  it("DEMO72-03: returns explicit failure and preserves incomplete state on QuotaExceededError", () => {
    const seed = seedMod.createInitialDemoState();
    const rawSeed = JSON.stringify(seed);
    const failingStorage = {
      getItem(key) {
        return key === engineMod.STORAGE_KEY ? rawSeed : null;
      },
      setItem() {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      },
    };

    const res = engineMod.commitDemoMutation(failingStorage, seed, (prev) =>
      engineMod.buildCompleteActivity(
        prev,
        "hire-seoyeon",
        "act-2",
        "journey",
        1,
      ),
    );
    assert.equal(res.ok, false);
    assert.equal(res.kind, "storage_error");
    const seoyeon = res.state.hires.find((h) => h.id === "hire-seoyeon");
    assert.equal(seoyeon.completions["act-2"], undefined);
  });

  it("DEMO72-04: rejects partially corrupted localStorage payload and recovers safely to valid seed", () => {
    const partialCorrupt = JSON.stringify({
      version: 1,
      hires: [],
      contents: [],
      documents: [],
      publishedJourneys: [],
      draftJourney: {},
    });
    assert.equal(validateMod.parseDemoState(partialCorrupt), null);

    const storage = createMemoryStorage({
      [engineMod.STORAGE_KEY]: partialCorrupt,
    });
    const loaded = engineMod.loadPersistedDemoState(storage);
    assert.equal(loaded.recoveredFromCorruption, true);
    assert.equal(loaded.state.sources.length > 0, true);
    assert.equal(loaded.state.hires.length > 0, true);
    assert.equal(validateMod.isValidDemoState(loaded.state), true);
  });

  it("DEMO72-05: deduplicates resubmit notices per failed submission version and allows a new notice on a newer failed version", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Fail submission v2
    const failV2 = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildSubmitSyntheticDocument(
        prev,
        "doc-seoyeon-security",
        "eicar_v2.bin",
        true,
        "김서연 (합성)",
      ),
    );
    assert.equal(failV2.ok, true);

    // First notice for v2 -> count 1, audit appended
    const auditBefore = failV2.state.auditLogs.length;
    const notice1 = engineMod.commitDemoMutation(
      storage,
      failV2.state,
      (prev) => engineMod.buildSendResubmitNotice(prev, "doc-seoyeon-security"),
    );
    assert.equal(notice1.ok, true);
    assert.equal(notice1.idempotent, undefined);
    const doc1 = notice1.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(doc1.resubmitNoticeCount, 1);
    assert.equal(notice1.state.auditLogs.length, auditBefore + 1);

    // Second notice for same failed v2 -> idempotent, count stays 1, audit unchanged
    const notice2 = engineMod.commitDemoMutation(
      storage,
      notice1.state,
      (prev) => engineMod.buildSendResubmitNotice(prev, "doc-seoyeon-security"),
    );
    assert.equal(notice2.ok, true);
    assert.equal(notice2.idempotent, true);
    const doc2 = notice2.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(doc2.resubmitNoticeCount, 1);
    assert.equal(notice2.state.auditLogs.length, auditBefore + 1);

    // New failed submission v3 -> independent notice allowed, count becomes 2
    const failV3 = engineMod.commitDemoMutation(
      storage,
      notice2.state,
      (prev) =>
        engineMod.buildSubmitSyntheticDocument(
          prev,
          "doc-seoyeon-security",
          "eicar_v3.bin",
          true,
          "김서연 (합성)",
        ),
    );
    const notice3 = engineMod.commitDemoMutation(
      storage,
      failV3.state,
      (prev) => engineMod.buildSendResubmitNotice(prev, "doc-seoyeon-security"),
    );
    assert.equal(notice3.ok, true);
    assert.equal(notice3.idempotent, undefined);
    const doc3 = notice3.state.documents.find(
      (d) => d.id === "doc-seoyeon-security",
    );
    assert.equal(doc3.resubmitNoticeCount, 2);
  });

  it("DEMO72-06: persists intermediate onboarding learning checkpoint across reload and clears it on completion", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const cpRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildSaveLearningCheckpoint(prev, {
        hireId: "hire-seoyeon",
        activityId: "act-3",
        assignedJourneyVersion: 1,
        contentId: "cnt-security-basics",
        contentVersion: 1,
        stepIndex: 1,
        attempts: 1,
        replyBox: "사내 정보보안 기준 1단계 확인 완료",
      }),
    );
    assert.equal(cpRes.ok, true);

    // Reload from storage -> checkpoint must persist
    const reloaded = engineMod.loadPersistedDemoState(storage);
    assert.equal(reloaded.recoveredFromCorruption, false);
    const key = helpersMod.checkpointKey("hire-seoyeon", "act-3");
    assert.equal(reloaded.state.learningCheckpoints[key].stepIndex, 1);
    assert.equal(reloaded.state.learningCheckpoints[key].attempts, 1);

    // Complete act-3 -> checkpoint cleared, completion persisted
    const doneRes = engineMod.commitDemoMutation(
      storage,
      reloaded.state,
      (prev) =>
        engineMod.buildCompleteActivity(
          prev,
          "hire-seoyeon",
          "act-3",
          "space",
          2,
        ),
    );
    assert.equal(doneRes.ok, true);
    assert.equal(doneRes.state.learningCheckpoints[key], undefined);
    assert.ok(
      doneRes.state.hires.find((h) => h.id === "hire-seoyeon").completions[
        "act-3"
      ],
    );
  });

  it("DEMO72-07: discards stale mock AI draft result when demo reset occurred while in flight", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);
    const startedEpoch = s0.resetEpoch;

    // Reset happens while mock AI is in flight
    const resetRes = engineMod.commitDemoMutation(
      storage,
      s0,
      (prev) => ({
        ok: true,
        next: engineMod.buildResetState(
          prev,
          engineMod.readValidDiskState(storage),
        ),
        message: "reset",
      }),
      { forceReset: true },
    );
    assert.equal(resetRes.ok, true);
    assert.equal(resetRes.state.resetEpoch, startedEpoch + 1);

    // Late mock AI response arrives with old startedEpoch -> MUST BE DISCARDED
    const staleAiContent = {
      ...s0.contents[0],
      id: "cnt-ai-stale",
      title: "지연된 AI 초안",
      generatedByMockAi: true,
      status: "draft",
    };
    const appendRes = engineMod.commitDemoMutation(
      storage,
      resetRes.state,
      (prev) =>
        engineMod.buildAiDraftAppend(
          prev,
          staleAiContent,
          "B",
          startedEpoch,
          "mock",
        ),
    );
    assert.equal(appendRes.ok, false);
    assert.equal(appendRes.state.contents.length, s0.contents.length);
    assert.equal(
      appendRes.state.contents.some((c) => c.id === "cnt-ai-stale"),
      false,
    );
  });

  it("v2 onboarding: persists offer acceptance and discovered virtual office spaces cleanly", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const acceptRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAcceptOffer(prev, "hire-minsu"),
    );
    assert.equal(acceptRes.ok, true);
    const minsu = acceptRes.state.hires.find((h) => h.id === "hire-minsu");
    assert.equal(minsu.offerAccepted, true);
    assert.ok(minsu.offerAcceptedAt);

    const discRes = engineMod.commitDemoMutation(
      storage,
      acceptRes.state,
      (prev) => engineMod.buildDiscoverSpace(prev, "hire-seoyeon", "hr-office"),
    );
    assert.equal(discRes.ok, true);
    const reloaded = engineMod.loadPersistedDemoState(storage);
    assert.equal(reloaded.recoveredFromCorruption, false);
    assert.equal(
      reloaded.state.hires
        .find((h) => h.id === "hire-seoyeon")
        .discoveredSpaces.includes("hr-office"),
      true,
    );
  });

  it("v3 preboarding: completes 6-step flow, persists welcome kit choice, transitions cleanly to onboarding without faking doc approvals", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const jimin0 = s0.hires.find((h) => h.id === "hire-jimin");
    assert.equal(jimin0.onboardingPhase, "preboarding");
    assert.equal(jimin0.preboardingStep, 0);
    assert.equal(jimin0.offerAccepted, false);

    // Block finishing before offer acceptance
    const blockedFinish = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildFinishPreboarding(prev, "hire-jimin"),
    );
    assert.equal(blockedFinish.ok, false);

    // Accept offer with confirmation name (no biometric signature image)
    const offerRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAcceptOffer(prev, "hire-jimin", "강지우"),
    );
    assert.equal(offerRes.ok, true);
    const jiminOffer = offerRes.state.hires.find((h) => h.id === "hire-jimin");
    assert.equal(jiminOffer.offerAccepted, true);
    assert.equal(jiminOffer.offerSignatureName, "강지우");
    assert.equal(jiminOffer.preboardingStep, 2);

    // Select welcome kit & finish preboarding
    const kitRes = engineMod.commitDemoMutation(
      storage,
      offerRes.state,
      (prev) =>
        engineMod.buildSelectWelcomeKit(prev, "hire-jimin", "office_pickup"),
    );
    assert.equal(kitRes.ok, true);

    const finishRes = engineMod.commitDemoMutation(
      storage,
      kitRes.state,
      (prev) => engineMod.buildFinishPreboarding(prev, "hire-jimin"),
    );
    assert.equal(finishRes.ok, true);

    // Core docs remain unapproved until HR reviews them
    const jiminDocs = helpersMod.summarizePreboardingDocs(
      finishRes.state,
      "hire-jimin",
    );
    assert.equal(jiminDocs.coreApproved, 0);

    // Transition to onboarding phase & verify reload persistence
    const enterRes = engineMod.commitDemoMutation(
      storage,
      finishRes.state,
      (prev) => engineMod.buildStartOnboardingPhase(prev, "hire-jimin"),
    );
    assert.equal(enterRes.ok, true);

    const reloaded = engineMod.loadPersistedDemoState(storage);
    assert.equal(reloaded.recoveredFromCorruption, false);
    const jiminAfter = reloaded.state.hires.find((h) => h.id === "hire-jimin");
    assert.equal(jiminAfter.onboardingPhase, "onboarding");
    assert.equal(jiminAfter.preboardingFinished, true);
    assert.equal(jiminAfter.welcomeKitChoice, "office_pickup");
  });

  it("v3 admin preboarding config: updates welcome copy, first-day info, and welcome kit toggle cleanly across tabs", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const updateRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildUpdatePreboardingConfig(prev, {
        welcomeHeadline: "새로운 여정을 함께 열어요.",
        firstDayLocation: "한빛테크 본사 1층 라운지 A",
        firstDayTime: "오전 09:30",
        welcomeKitEnabled: false,
      }),
    );
    assert.equal(updateRes.ok, true);

    const reloaded = engineMod.loadPersistedDemoState(storage);
    assert.equal(reloaded.recoveredFromCorruption, false);
    assert.equal(
      reloaded.state.preboardingConfig.welcomeHeadline,
      "새로운 여정을 함께 열어요.",
    );
    assert.equal(
      reloaded.state.preboardingConfig.firstDayLocation,
      "한빛테크 본사 1층 라운지 A",
    );
    assert.equal(reloaded.state.preboardingConfig.welcomeKitEnabled, false);
  });

  it("v3 2.5D virtual office: corridor navigation graph finds valid multi-step paths between all 6 rooms", () => {
    const rooms = spaceMapMod.SPACE_ROOMS;
    assert.equal(rooms.length, 6);
    for (const from of rooms) {
      for (const to of rooms) {
        if (from.id === to.id) continue;
        const route = spaceMapMod.findWaypointPath(
          from.waypointId,
          to.waypointId,
        );
        assert.ok(
          route.length >= 2,
          `Expected corridor route from ${from.id} to ${to.id}`,
        );
        assert.equal(route[route.length - 1], to.waypointId);
      }
    }
  });

  it("DEMO72-V3-01: prevents A-read/B-read/B-write/A-write lost update, detects same-revision payload divergence, and serializes concurrent doc/completion & reset races", async () => {
    // 1. Exact Codex deterministic race: A reads rev 1 -> B reads & writes SYNTH_B -> A attempts SYNTH_A
    const backing = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(backing);
    const tabA = JSON.parse(JSON.stringify(s0));
    const tabB = JSON.parse(JSON.stringify(s0));

    let injectedB = false;
    let resB = null;
    const racingAdapterForA = {
      getItem(key) {
        const val = backing.getItem(key);
        if (!injectedB && key === engineMod.STORAGE_KEY) {
          injectedB = true;
          resB = engineMod.commitDemoMutation(backing, tabB, (prev) => ({
            ok: true,
            next: { ...prev, companyName: "SYNTH_B" },
            message: "B updated companyName",
          }));
        }
        return val;
      },
      setItem(key, value) {
        backing.setItem(key, value);
      },
    };

    const resA = engineMod.commitDemoMutation(
      racingAdapterForA,
      tabA,
      (prev) => ({
        ok: true,
        next: {
          ...prev,
          preboardingConfig: {
            ...prev.preboardingConfig,
            welcomeHeadline: "SYNTH_A",
          },
        },
        message: "A updated headline",
      }),
    );

    assert.equal(resB.ok, true);
    assert.equal(resA.ok, false);
    assert.equal(resA.kind, "conflict");
    assert.equal(resA.state.companyName, "SYNTH_B");
    const persisted = engineMod.readValidDiskState(backing);
    assert.equal(persisted.companyName, "SYNTH_B");
    assert.notEqual(persisted.preboardingConfig.welcomeHeadline, "SYNTH_A");

    // 2. Same-revision different-payload storage sync detection
    const sameRevA = {
      ...persisted,
      revision: 2,
      writeId: "w-r2-branchA",
      companyName: "BRANCH_A",
    };
    const sameRevB = {
      ...persisted,
      revision: 2,
      writeId: "w-r2-branchB",
      companyName: "BRANCH_B",
    };
    assert.equal(
      engineMod.shouldSyncIncomingState(
        sameRevA,
        sameRevB,
        JSON.stringify(sameRevB),
      ),
      true,
    );

    // 3. Concurrent two-tab doc submission + activity completion via commitDemoMutationLocked
    const shared2 = createMemoryStorage();
    const lockProvider = engineMod.createInMemoryLockProvider();
    const { state: base2 } = engineMod.loadPersistedDemoState(shared2);
    const snapDocTab = JSON.parse(JSON.stringify(base2));
    const snapLearnTab = JSON.parse(JSON.stringify(base2));

    const [docCommit, learnCommit] = await Promise.all([
      engineMod.commitDemoMutationLocked(
        shared2,
        snapDocTab,
        (prev) =>
          engineMod.buildSubmitSyntheticDocument(
            prev,
            "doc-seoyeon-security",
            "race_v2.pdf",
            false,
            "김서연",
          ),
        { lockProvider },
      ),
      engineMod.commitDemoMutationLocked(
        shared2,
        snapLearnTab,
        (prev) =>
          engineMod.buildCompleteActivity(
            prev,
            "hire-seoyeon",
            "act-2",
            "journey",
            1,
          ),
        { lockProvider },
      ),
    ]);

    assert.equal(docCommit.ok, true);
    assert.equal(learnCommit.ok, false);
    assert.equal(learnCommit.kind, "conflict");
    assert.equal(
      learnCommit.state.documents.find((d) => d.id === "doc-seoyeon-security")
        .latestReceivedVersion,
      2,
    );

    // Retrying conflicted tab on synced state preserves BOTH doc submission and completion
    const retryLearn = await engineMod.commitDemoMutationLocked(
      shared2,
      learnCommit.state,
      (prev) =>
        engineMod.buildCompleteActivity(
          prev,
          "hire-seoyeon",
          "act-2",
          "journey",
          1,
        ),
      { lockProvider },
    );
    assert.equal(retryLearn.ok, true);
    assert.equal(
      retryLearn.state.documents.find((d) => d.id === "doc-seoyeon-security")
        .latestReceivedVersion,
      2,
    );
    assert.ok(
      retryLearn.state.hires.find((h) => h.id === "hire-seoyeon").completions[
        "act-2"
      ],
    );

    // 4. Reset vs normal write race under exclusive lock
    const snapBeforeReset = JSON.parse(JSON.stringify(retryLearn.state));
    const [resetRes, staleWriteAfterReset] = await Promise.all([
      engineMod.commitDemoMutationLocked(
        shared2,
        snapBeforeReset,
        (prev) => ({
          ok: true,
          next: engineMod.buildResetState(
            prev,
            engineMod.readValidDiskState(shared2),
          ),
          message: "reset",
        }),
        { forceReset: true, lockProvider },
      ),
      engineMod.commitDemoMutationLocked(
        shared2,
        snapBeforeReset,
        (prev) =>
          engineMod.buildDiscoverSpace(prev, "hire-seoyeon", "hr-office"),
        { lockProvider },
      ),
    ]);
    assert.equal(resetRes.ok, true);
    assert.equal(staleWriteAfterReset.ok, false);
    assert.equal(staleWriteAfterReset.kind, "conflict");
    assert.equal(
      engineMod.readValidDiskState(shared2).resetEpoch,
      resetRes.state.resetEpoch,
    );
  });

  it("DEMO72-V3-02: blocks in-place edits once a draft is approved/published, permits valid draft edits, and forks new draft versions without mutating assigned completions", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const draftContent = {
      ...s0.contents[0],
      id: "cnt-audit-draft",
      title: "SYNTH_PUBLISHED_AUDIT",
      status: "draft",
      version: 1,
      editRevision: 1,
      summaryCards: ["원본 검토 문장"],
      updatedAt: "2026-11-30 01:00",
    };
    const addDraft = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAiDraftAppend(
        prev,
        draftContent,
        "B",
        prev.resetEpoch,
        "local",
      ),
    );
    assert.equal(addDraft.ok, true);

    // Normal draft edit succeeds and increments per-content editRevision
    const validEdit = engineMod.commitDemoMutation(
      storage,
      addDraft.state,
      (prev) =>
        engineMod.buildUpdateDraftSummary(
          prev,
          "cnt-audit-draft",
          "SYNTH_PUBLISHED_AUDIT",
          "검토 완료된 초안 문장",
          1,
          1,
        ),
    );
    assert.equal(validEdit.ok, true);
    assert.equal(
      validEdit.state.contents.find((c) => c.id === "cnt-audit-draft")
        .editRevision,
      2,
    );
    assert.deepEqual(
      validEdit.state.contents.find((c) => c.id === "cnt-audit-draft")
        .summaryCards,
      ["검토 완료된 초안 문장"],
    );

    // Tab B approves & publishes cnt-audit-draft
    const publishedState = {
      ...validEdit.state,
      contents: validEdit.state.contents.map((c) =>
        c.id === "cnt-audit-draft" ? { ...c, status: "published" } : c,
      ),
    };
    storage.setItem(engineMod.STORAGE_KEY, JSON.stringify(publishedState));

    // Tab A attempts to save unreviewed edit against now-published content -> MUST BE REJECTED
    const blockedEdit = engineMod.commitDemoMutation(
      storage,
      publishedState,
      (prev) =>
        engineMod.buildUpdateDraftSummary(
          prev,
          "cnt-audit-draft",
          "SYNTH_PUBLISHED_AUDIT",
          "SYNTH_UNREVIEWED_AFTER_PUBLICATION",
          1,
        ),
    );
    assert.equal(blockedEdit.ok, false);
    assert.equal(blockedEdit.kind, "rejected");
    const publishedAfter = blockedEdit.state.contents.find(
      (c) => c.id === "cnt-audit-draft",
    );
    assert.equal(publishedAfter.status, "published");
    assert.equal(publishedAfter.version, 1);
    assert.deepEqual(publishedAfter.summaryCards, ["검토 완료된 초안 문장"]);

    // Forking published content creates a separate v2 draft without touching existing published v1 or hire completions
    const seoyeonBefore = JSON.stringify(
      blockedEdit.state.hires.find((h) => h.id === "hire-seoyeon").completions,
    );
    const forkRes = engineMod.commitDemoMutation(
      storage,
      blockedEdit.state,
      (prev) => engineMod.buildForkContentAsNewDraft(prev, "cnt-welcome"),
    );
    assert.equal(forkRes.ok, true);
    const originalWelcome = forkRes.state.contents.find(
      (c) => c.id === "cnt-welcome",
    );
    assert.equal(originalWelcome.status, "published");
    assert.equal(originalWelcome.version, 1);
    const forkedDraft = forkRes.state.contents[0];
    assert.equal(forkedDraft.status, "draft");
    assert.equal(forkedDraft.version, 2);
    assert.equal(
      JSON.stringify(
        forkRes.state.hires.find((h) => h.id === "hire-seoyeon").completions,
      ),
      seoyeonBefore,
    );
  });

  it("DEMO72-V3-03: blocks onboarding phase transition before offer acceptance, allows transition after acceptance, and keeps preboarding phase on storage failure", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Unaccepted hire (강지우) attempting to enter onboarding -> MUST BE REJECTED
    const blockedStart = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildStartOnboardingPhase(prev, "hire-jimin"),
    );
    assert.equal(blockedStart.ok, false);
    assert.equal(blockedStart.kind, "rejected");
    const jiminBlocked = blockedStart.state.hires.find(
      (h) => h.id === "hire-jimin",
    );
    assert.equal(jiminBlocked.offerAccepted, false);
    assert.equal(jiminBlocked.onboardingPhase, "preboarding");

    // Accept offer first
    const accepted = engineMod.commitDemoMutation(
      storage,
      blockedStart.state,
      (prev) => engineMod.buildAcceptOffer(prev, "hire-jimin", "강지우"),
    );
    assert.equal(accepted.ok, true);

    // Storage failure during onboarding transition MUST keep onboardingPhase="preboarding"
    const rawAccepted = JSON.stringify(accepted.state);
    const quotaFailStorage = {
      getItem(key) {
        return key === engineMod.STORAGE_KEY ? rawAccepted : null;
      },
      setItem() {
        const err = new Error("QuotaExceededError");
        err.name = "QuotaExceededError";
        throw err;
      },
    };
    const failedStart = engineMod.commitDemoMutation(
      quotaFailStorage,
      accepted.state,
      (prev) => engineMod.buildStartOnboardingPhase(prev, "hire-jimin"),
    );
    assert.equal(failedStart.ok, false);
    assert.equal(failedStart.kind, "storage_error");
    assert.equal(
      failedStart.state.hires.find((h) => h.id === "hire-jimin")
        .onboardingPhase,
      "preboarding",
    );

    // Normal storage commit after acceptance transitions cleanly
    const okStart = engineMod.commitDemoMutation(
      storage,
      accepted.state,
      (prev) => engineMod.buildStartOnboardingPhase(prev, "hire-jimin"),
    );
    assert.equal(okStart.ok, true);
    assert.equal(
      okStart.state.hires.find((h) => h.id === "hire-jimin").onboardingPhase,
      "onboarding",
    );
  });

  it("DEMO72-V3-04: keeps preboardingConfig fingerprint unchanged on unrelated employee changes and detects config conflicts cleanly", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);
    const initialFp = engineMod.preboardingConfigFingerprint(
      s0.preboardingConfig,
    );

    // Unrelated employee preboarding step & doc submission MUST NOT alter config fingerprint
    const empStep = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildSetPreboardingStep(prev, "hire-jimin", 2),
    );
    assert.equal(empStep.ok, true);
    assert.equal(
      engineMod.preboardingConfigFingerprint(empStep.state.preboardingConfig),
      initialFp,
    );

    // Another admin updates preboardingConfig -> fingerprint changes
    const adminB = engineMod.commitDemoMutation(
      storage,
      empStep.state,
      (prev) =>
        engineMod.buildUpdatePreboardingConfig(prev, {
          welcomeHeadline: "관리자 B 저장 문구",
        }),
    );
    assert.equal(adminB.ok, true);
    assert.notEqual(
      engineMod.preboardingConfigFingerprint(adminB.state.preboardingConfig),
      initialFp,
    );

    // Admin A attempting save with stale expectedFingerprint is explicitly rejected unless forceOverwrite is true
    const staleConfigSave = engineMod.commitDemoMutation(
      storage,
      adminB.state,
      (prev) =>
        engineMod.buildUpdatePreboardingConfig(
          prev,
          { welcomeHeadline: "관리자 A 덮어쓰기" },
          { expectedFingerprint: initialFp },
        ),
    );
    assert.equal(staleConfigSave.ok, false);
    assert.equal(
      staleConfigSave.state.preboardingConfig.welcomeHeadline,
      "관리자 B 저장 문구",
    );

    const explicitOverwrite = engineMod.commitDemoMutation(
      storage,
      adminB.state,
      (prev) =>
        engineMod.buildUpdatePreboardingConfig(
          prev,
          { welcomeHeadline: "관리자 A 명시적 덮어쓰기" },
          { expectedFingerprint: initialFp, forceOverwrite: true },
        ),
    );
    assert.equal(explicitOverwrite.ok, true);
    assert.equal(
      explicitOverwrite.state.preboardingConfig.welcomeHeadline,
      "관리자 A 명시적 덮어쓰기",
    );
  });

  it("DEMO72-R2-01: rejects stale same-minute concurrent draft edits via monotonic editRevision and succeeds after reloading latest revision", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const draft = {
      ...s0.contents[0],
      id: "cnt-same-minute",
      title: "SYNTH_SAME_MINUTE",
      status: "draft",
      version: 1,
      editRevision: 1,
      summaryCards: ["초기 초안"],
      updatedAt: engineMod.nowFull(),
    };
    const added = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAiDraftAppend(prev, draft, "B", prev.resetEpoch, "local"),
    );
    assert.equal(added.ok, true);

    // Both Tab A and Tab B open editor at version=1, editRevision=1 within the SAME clock minute
    const openedEditRev = 1;

    // Tab A saves FIRST_EDIT -> editRevision advances 1 -> 2 (updatedAt string identical minute!)
    const saveA = engineMod.commitDemoMutation(storage, added.state, (prev) =>
      engineMod.buildUpdateDraftSummary(
        prev,
        "cnt-same-minute",
        "SYNTH_SAME_MINUTE",
        "FIRST_EDIT",
        1,
        openedEditRev,
      ),
    );
    assert.equal(saveA.ok, true);
    const afterA = saveA.state.contents.find((c) => c.id === "cnt-same-minute");
    assert.equal(afterA.editRevision, 2);
    assert.deepEqual(afterA.summaryCards, ["FIRST_EDIT"]);

    // Tab B received global state sync via storage event, still submits stale form with openedEditRev=1 -> MUST BE REJECTED!
    const staleSaveB = engineMod.commitDemoMutation(
      storage,
      saveA.state,
      (prev) =>
        engineMod.buildUpdateDraftSummary(
          prev,
          "cnt-same-minute",
          "SYNTH_SAME_MINUTE",
          "STALE_SECOND_EDIT",
          1,
          openedEditRev,
        ),
    );
    assert.equal(staleSaveB.ok, false);
    assert.equal(staleSaveB.kind, "rejected");
    assert.deepEqual(
      staleSaveB.state.contents.find((c) => c.id === "cnt-same-minute")
        .summaryCards,
      ["FIRST_EDIT"],
    );

    // Unrelated content edit does NOT invalidate cnt-same-minute's editRevision=2
    const unrelatedFork = engineMod.commitDemoMutation(
      storage,
      staleSaveB.state,
      (prev) => engineMod.buildForkContentAsNewDraft(prev, "cnt-welcome"),
    );
    assert.equal(unrelatedFork.ok, true);

    // After reloading latest editRevision=2, Tab B saves cleanly -> editRevision=3
    const freshSaveB = engineMod.commitDemoMutation(
      storage,
      unrelatedFork.state,
      (prev) =>
        engineMod.buildUpdateDraftSummary(
          prev,
          "cnt-same-minute",
          "SYNTH_SAME_MINUTE",
          "FIRST_EDIT\nRELOADED_SECOND_EDIT",
          1,
          2,
        ),
    );
    assert.equal(freshSaveB.ok, true);
    const afterB = freshSaveB.state.contents.find(
      (c) => c.id === "cnt-same-minute",
    );
    assert.equal(afterB.editRevision, 3);
    assert.deepEqual(afterB.summaryCards, [
      "FIRST_EDIT",
      "RELOADED_SECOND_EDIT",
    ]);
  });

  it("DEMO72-R2-02: fails closed with lock_unavailable when Web Locks is absent and catches re-entrant interleaving after final pre-write getItem", async () => {
    // 1. Without navigator.locks and without injected test lockProvider -> MUST FAIL CLOSED (no silent write!)
    const seedState = seedMod.createInitialDemoState();
    const storage = createMemoryStorage({
      [engineMod.STORAGE_KEY]: JSON.stringify(seedState),
    });
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);
    const navObj = globalThis.navigator;
    const prevLocksDesc = navObj
      ? Object.getOwnPropertyDescriptor(navObj, "locks")
      : undefined;

    try {
      if (navObj) {
        Object.defineProperty(navObj, "locks", {
          value: undefined,
          configurable: true,
        });
      }
      assert.equal(engineMod.isWebLocksSupported(), false);

      const [writer1, writer2] = await Promise.all([
        engineMod.commitDemoMutationLocked(storage, s0, (prev) => ({
          ok: true,
          next: { ...prev, companyName: "UNSAFE_WRITER_1" },
          message: "w1",
        })),
        engineMod.commitDemoMutationLocked(storage, s0, (prev) => ({
          ok: true,
          next: { ...prev, companyName: "UNSAFE_WRITER_2" },
          message: "w2",
        })),
      ]);
      assert.equal(writer1.ok, false);
      assert.equal(writer1.kind, "lock_unavailable");
      assert.equal(writer2.ok, false);
      assert.equal(writer2.kind, "lock_unavailable");
      assert.equal(
        engineMod.readValidDiskState(storage).companyName,
        s0.companyName,
      );
      assert.equal(engineMod.readValidDiskState(storage).revision, 1);
    } finally {
      if (navObj && prevLocksDesc) {
        Object.defineProperty(navObj, "locks", prevLocksDesc);
      }
    }

    // 2. Exact Codex second-getItem (final pre-write check) interleaving reproduction:
    //    B completes full read+write+verify right after A's SECOND getItem -> A MUST conflict & preserve B!
    const backing = createMemoryStorage();
    const { state: base } = engineMod.loadPersistedDemoState(backing);
    const tabA = JSON.parse(JSON.stringify(base));
    const tabB = JSON.parse(JSON.stringify(base));

    let aGetCalls = 0;
    let resB = null;
    const secondGetInterleaveAdapter = {
      getItem(key) {
        const val = backing.getItem(key);
        if (key === engineMod.STORAGE_KEY) {
          aGetCalls += 1;
          if (aGetCalls === 2) {
            resB = engineMod.commitDemoMutation(backing, tabB, (prev) => ({
              ok: true,
              next: { ...prev, companyName: "SYNTH_B_SECOND_GET" },
              message: "B wrote after A final pre-write getItem",
            }));
          }
        }
        return val;
      },
      setItem(key, value) {
        backing.setItem(key, value);
      },
    };

    const resA = engineMod.commitDemoMutation(
      secondGetInterleaveAdapter,
      tabA,
      (prev) => ({
        ok: true,
        next: {
          ...prev,
          preboardingConfig: {
            ...prev.preboardingConfig,
            welcomeHeadline: "SYNTH_A_OVERWRITE_ATTEMPT",
          },
        },
        message: "A attempted write",
      }),
    );

    assert.equal(resB.ok, true);
    assert.equal(resA.ok, false);
    assert.equal(resA.kind, "conflict");
    const finalDisk = engineMod.readValidDiskState(backing);
    assert.equal(finalDisk.companyName, "SYNTH_B_SECOND_GET");
    assert.notEqual(
      finalDisk.preboardingConfig.welcomeHeadline,
      "SYNTH_A_OVERWRITE_ATTEMPT",
    );
  });

  it("DEMO72-R3-01: deterministically migrates prior v3 (c48b08a) state preserving data, enforces 0 setItem without Web Locks, serializes boot vs write, and backs up corrupted storage before explicit recovery", async () => {
    const lockProvider = engineMod.createInMemoryLockProvider();

    // 1. Build a rich c48b08a-style v3 state (with submissions, completions, draft, assignment, custom companyName)
    //    and strip `editRevision` from every content item.
    const buildStorage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(buildStorage);
    const step1 = engineMod.commitDemoMutation(buildStorage, s0, (prev) =>
      engineMod.buildSubmitSyntheticDocument(
        prev,
        "doc-seoyeon-security",
        "preserved_v2.pdf",
        false,
        "김서연",
      ),
    );
    const step2 = engineMod.commitDemoMutation(
      buildStorage,
      step1.state,
      (prev) =>
        engineMod.buildCompleteActivity(
          prev,
          "hire-seoyeon",
          "act-2",
          "journey",
          1,
        ),
    );
    const step3 = engineMod.commitDemoMutation(
      buildStorage,
      step2.state,
      (prev) => engineMod.buildAssignJourneyToHire(prev, "hire-minsu", 1, true),
    );
    const step4 = engineMod.commitDemoMutation(
      buildStorage,
      step3.state,
      (prev) =>
        engineMod.buildAiDraftAppend(
          prev,
          {
            ...prev.contents[0],
            id: "cnt-preserved-draft",
            title: "PRESERVED_DRAFT",
            status: "draft",
            version: 1,
            editRevision: 1,
          },
          "B",
          prev.resetEpoch,
          "local",
        ),
    );
    const legacyC48 = JSON.parse(JSON.stringify(step4.state));
    legacyC48.companyName = "SYNTH_PRESERVE";
    for (const c of legacyC48.contents) {
      delete c.editRevision;
    }

    let spySetCalls = 0;
    const legacyBacking = createMemoryStorage({
      [engineMod.STORAGE_KEY]: JSON.stringify(legacyC48),
    });
    const spyStorage = {
      getItem: (k) => legacyBacking.getItem(k),
      setItem: (k, v) => {
        spySetCalls += 1;
        legacyBacking.setItem(k, v);
      },
    };

    // Read-only initial load MUST NOT write and MUST preserve all business data + add editRevision=1
    const hydrated = engineMod.loadPersistedDemoState(spyStorage);
    assert.equal(spySetCalls, 0);
    assert.equal(hydrated.recoveredFromCorruption, false);
    assert.equal(hydrated.migratedFromPriorV3, true);
    assert.equal(hydrated.state.companyName, "SYNTH_PRESERVE");
    assert.equal(
      hydrated.state.documents.find((d) => d.id === "doc-seoyeon-security")
        .latestReceivedVersion,
      2,
    );
    assert.ok(
      hydrated.state.hires.find((h) => h.id === "hire-seoyeon").completions[
        "act-2"
      ],
    );
    assert.equal(
      hydrated.state.hires.find((h) => h.id === "hire-minsu")
        .assignedJourneyVersion,
      1,
    );
    assert.ok(
      hydrated.state.contents.some((c) => c.id === "cnt-preserved-draft"),
    );
    assert.equal(
      hydrated.state.contents.every((c) => c.editRevision === 1),
      true,
    );

    // Locked bootstrap writes migrated payload atomically inside lock
    const initMigrated = await engineMod.initializePersistedDemoStateLocked(
      spyStorage,
      { lockProvider },
    );
    assert.equal(initMigrated.ok, true);
    assert.equal(initMigrated.kind, "migrated");
    assert.equal(initMigrated.didWrite, true);
    assert.equal(spySetCalls, 1);
    assert.equal(
      engineMod.readValidDiskState(spyStorage).companyName,
      "SYNTH_PRESERVE",
    );

    // 2. Without navigator.locks -> 0 setItem calls across empty, prior-v3, and corrupted storage
    const navObj = globalThis.navigator;
    const prevLocksDesc = navObj
      ? Object.getOwnPropertyDescriptor(navObj, "locks")
      : undefined;
    try {
      if (navObj) {
        Object.defineProperty(navObj, "locks", {
          value: undefined,
          configurable: true,
        });
      }
      for (const [label, initialRaw] of [
        ["empty", null],
        ["legacy-v3", JSON.stringify(legacyC48)],
        ["corrupted", '{"version":1,"hires":[]}'],
      ]) {
        let writes = 0;
        const backing = createMemoryStorage(
          initialRaw === null ? {} : { [engineMod.STORAGE_KEY]: initialRaw },
        );
        const tracked = {
          getItem: (k) => backing.getItem(k),
          setItem: (k, v) => {
            writes += 1;
            backing.setItem(k, v);
          },
        };
        const rLoad = engineMod.loadPersistedDemoState(tracked);
        const rInit =
          await engineMod.initializePersistedDemoStateLocked(tracked);
        const rRecover = await engineMod.recoverCorruptedStateLocked(
          tracked,
          rLoad.state,
        );
        assert.equal(
          writes,
          0,
          `Expected 0 setItem writes without Web Locks for case=${label}`,
        );
        assert.equal(rInit.kind, "lock_unavailable");
        assert.equal(rRecover.kind, "lock_unavailable");
        assert.equal(backing.getItem(engineMod.STORAGE_KEY), initialRaw);
      }
    } finally {
      if (navObj && prevLocksDesc) {
        Object.defineProperty(navObj, "locks", prevLocksDesc);
      }
    }

    // 3. Concurrent two-tab boot on empty storage & boot racing existing tab write
    const emptyShared = createMemoryStorage();
    const [bootA, bootB] = await Promise.all([
      engineMod.initializePersistedDemoStateLocked(emptyShared, {
        lockProvider,
      }),
      engineMod.initializePersistedDemoStateLocked(emptyShared, {
        lockProvider,
      }),
    ]);
    assert.equal(bootA.ok, true);
    assert.equal(bootB.ok, true);
    assert.equal(bootA.didWrite !== bootB.didWrite, true);
    assert.equal(bootA.state.writeId, bootB.state.writeId);

    const existingState = engineMod.readValidDiskState(emptyShared);
    const [existingWrite, lateBoot] = await Promise.all([
      engineMod.commitDemoMutationLocked(
        emptyShared,
        existingState,
        (prev) => ({
          ok: true,
          next: { ...prev, companyName: "EXISTING_TAB_WIN" },
          message: "saved",
        }),
        { lockProvider },
      ),
      engineMod.initializePersistedDemoStateLocked(emptyShared, {
        lockProvider,
      }),
    ]);
    assert.equal(existingWrite.ok, true);
    assert.equal(lateBoot.didWrite, false);
    assert.equal(
      engineMod.readValidDiskState(emptyShared).companyName,
      "EXISTING_TAB_WIN",
    );

    // 4. Corrupted storage: never auto-overwritten on boot, blocked on normal write,
    //    and safely backed up to STORAGE_CORRUPT_BACKUP_KEY upon explicit recovery
    const rawCorrupt = '{"version":1,"hires":[],"broken":true}';
    const corruptStore = createMemoryStorage({
      [engineMod.STORAGE_KEY]: rawCorrupt,
    });
    const bootCorrupt = await engineMod.initializePersistedDemoStateLocked(
      corruptStore,
      { lockProvider },
    );
    assert.equal(bootCorrupt.kind, "corrupted_pending_recovery");
    assert.equal(bootCorrupt.didWrite, false);
    assert.equal(corruptStore.getItem(engineMod.STORAGE_KEY), rawCorrupt);

    const blockedNormalWrite = await engineMod.commitDemoMutationLocked(
      corruptStore,
      bootCorrupt.state,
      (prev) => engineMod.buildDiscoverSpace(prev, "hire-seoyeon", "hr-office"),
      { lockProvider },
    );
    assert.equal(blockedNormalWrite.ok, false);
    assert.equal(corruptStore.getItem(engineMod.STORAGE_KEY), rawCorrupt);

    const recovered = await engineMod.recoverCorruptedStateLocked(
      corruptStore,
      bootCorrupt.state,
      { lockProvider },
    );
    assert.equal(recovered.ok, true);
    const backupEntry = JSON.parse(
      corruptStore.getItem(engineMod.STORAGE_CORRUPT_BACKUP_KEY),
    );
    assert.equal(backupEntry.raw, rawCorrupt);
    assert.equal(
      validateMod.isValidDemoState(engineMod.readValidDiskState(corruptStore)),
      true,
    );
  });

  it("DEMO72-V4-01: blocks unpublished/unassigned/self-completed offline activities and separates Admin attendance confirmation from online learning", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // 1. Unassigned hire (최민수) CANNOT complete any activity
    const unassignedComplete = engineMod.commitDemoMutation(
      storage,
      s0,
      (prev) =>
        engineMod.buildCompleteActivity(
          prev,
          "hire-minsu",
          "act-1",
          "journey",
          1,
        ),
    );
    assert.equal(unassignedComplete.ok, false);
    assert.equal(unassignedComplete.kind, "rejected");

    // 2. Employee CANNOT self-complete offline team meeting (act-5: admin_attendance)
    const selfOffline = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildCompleteActivity(
        prev,
        "hire-seoyeon",
        "act-5",
        "journey",
        1,
      ),
    );
    assert.equal(selfOffline.ok, false);
    assert.equal(selfOffline.kind, "rejected");
    assert.equal(
      selfOffline.state.hires.find((h) => h.id === "hire-seoyeon").completions[
        "act-5"
      ],
      undefined,
    );

    // 3. Admin CANNOT use offline attendance confirmation on online self-paced activity (act-2)
    const wrongOnlineAttend = engineMod.commitDemoMutation(
      storage,
      s0,
      (prev) =>
        engineMod.buildConfirmActivityAttendance(prev, {
          hireId: "hire-seoyeon",
          activityId: "act-2",
          status: "attended",
          confirmedBy: "정민호 (HR)",
        }),
    );
    assert.equal(wrongOnlineAttend.ok, false);

    // 4. Admin confirms offline attendance for act-5 -> records attendance, completion, and audit log
    const auditBefore = s0.auditLogs.length;
    const confirmed = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildConfirmActivityAttendance(prev, {
        hireId: "hire-seoyeon",
        activityId: "act-5",
        status: "attended",
        confirmedBy: "서유진 팀장",
      }),
    );
    assert.equal(confirmed.ok, true);
    const seoyeon = confirmed.state.hires.find((h) => h.id === "hire-seoyeon");
    assert.equal(seoyeon.completions["act-5"].channel, "admin_attendance");
    assert.equal(seoyeon.completions["act-5"].confirmedBy, "서유진 팀장");
    const attKey = helpersMod.attendanceKey("hire-seoyeon", 1, "act-5");
    assert.equal(confirmed.state.attendanceRecords[attKey].status, "attended");
    assert.equal(confirmed.state.auditLogs.length, auditBefore + 1);

    // 5. Unpublished content CANNOT be added to builder or completed
    const draftContent = {
      ...confirmed.state.contents[0],
      id: "cnt-unpub-test",
      title: "미게시 테스트 콘텐츠",
      status: "draft",
      version: 1,
      editRevision: 1,
    };
    const withDraft = engineMod.commitDemoMutation(
      storage,
      confirmed.state,
      (prev) =>
        engineMod.buildAiDraftAppend(
          prev,
          draftContent,
          "A",
          prev.resetEpoch,
          "local",
        ),
    );
    const blockedAddUnpub = engineMod.commitDemoMutation(
      storage,
      withDraft.state,
      (prev) =>
        engineMod.buildAddBuilderActivity(prev, {
          activityType: "online_learning",
          stageKey: prev.programs[0].stages[0].id,
          contentId: "cnt-unpub-test",
        }),
    );
    assert.equal(blockedAddUnpub.ok, false);
  });

  it("DEMO72-V4-02: snapshots edited auditorium sessions on program publish so v1 hires keep v1 sessions while v2 hires see custom sessions", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const originalV1Headline = helpersMod.resolveHireAuditoriumCourse(
      s0.hires.find((h) => h.id === "hire-seoyeon"),
      s0.hires
        .find((h) => h.id === "hire-seoyeon")
        .assignedActivities.find((a) => a.id === "act-1"),
      s0,
    ).sessions[0].headline;

    // Edit auditorium course draft headline
    const baseCourse = s0.virtualSpaces.draftCourses["course-welcome"];
    const editedCourse = {
      ...baseCourse,
      sessions: baseCourse.sessions.map((s, idx) =>
        idx === 0 ? { ...s, headline: "V2_CUSTOM_AUDITORIUM_HEADLINE" } : s,
      ),
    };
    const editRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildUpdateAuditoriumCourseDraft(prev, editedCourse),
    );
    assert.equal(editRes.ok, true);

    // Publish v2 program -> snapshots custom auditorium sessions into v2
    const pubRes = engineMod.commitDemoMutation(
      storage,
      editRes.state,
      (prev) => engineMod.buildPublishActiveProgram(prev, "맞춤형 온보딩 v2"),
    );
    assert.equal(pubRes.ok, true);

    // Assign v2 to unassigned hire (최민수)
    const assignRes = engineMod.commitDemoMutation(
      storage,
      pubRes.state,
      (prev) => engineMod.buildAssignJourneyToHire(prev, "hire-minsu", 2, true),
    );
    assert.equal(assignRes.ok, true);

    const seoyeon = assignRes.state.hires.find((h) => h.id === "hire-seoyeon");
    const minsu = assignRes.state.hires.find((h) => h.id === "hire-minsu");
    const seoyeonCourse = helpersMod.resolveHireAuditoriumCourse(
      seoyeon,
      seoyeon.assignedActivities.find((a) => a.id === "act-1"),
      assignRes.state,
    );
    const minsuCourse = helpersMod.resolveHireAuditoriumCourse(
      minsu,
      minsu.assignedActivities.find((a) => a.id === "act-1"),
      assignRes.state,
    );

    assert.equal(seoyeonCourse.sessions[0].headline, originalV1Headline);
    assert.equal(
      minsuCourse.sessions[0].headline,
      "V2_CUSTOM_AUDITORIUM_HEADLINE",
    );
  });

  it("DEMO72-V4-03: isolates checkpoints & completion records across multiple auditorium activities and prevents duplicate completion counting", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Add a 2nd auditorium activity to active program & publish v2
    const addAud2 = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAddBuilderActivity(prev, {
        activityType: "auditorium",
        stageKey: prev.programs[0].stages[1].id,
        title: "협업·보안 심화 대강의장",
        auditoriumCourseId: "course-collab-townhall",
      }),
    );
    assert.equal(addAud2.ok, true);

    const pubV2 = engineMod.commitDemoMutation(storage, addAud2.state, (prev) =>
      engineMod.buildPublishActiveProgram(prev, "멀티 대강의장 v2"),
    );
    assert.equal(pubV2.ok, true);

    const assignMinsu = engineMod.commitDemoMutation(
      storage,
      pubV2.state,
      (prev) => engineMod.buildAssignJourneyToHire(prev, "hire-minsu", 2, true),
    );
    assert.equal(assignMinsu.ok, true);

    const minsu = assignMinsu.state.hires.find((h) => h.id === "hire-minsu");
    const audActs = minsu.assignedActivities.filter(
      (a) => a.zoneId === "auditorium",
    );
    assert.equal(audActs.length, 2);

    // Save distinct checkpoints for audActs[0] and audActs[1]
    const cp1 = engineMod.commitDemoMutation(
      storage,
      assignMinsu.state,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: "hire-minsu",
          activityId: audActs[0].id,
          assignedJourneyVersion: 2,
          contentId: audActs[0].contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox: "auditorium:session=2|practice=0|seated=1|visited=0,1,2",
        }),
    );
    const cp2 = engineMod.commitDemoMutation(storage, cp1.state, (prev) =>
      engineMod.buildSaveLearningCheckpoint(prev, {
        hireId: "hire-minsu",
        activityId: audActs[1].id,
        assignedJourneyVersion: 2,
        contentId: audActs[1].contentId,
        contentVersion: 1,
        stepIndex: 0,
        attempts: 1,
        replyBox: "auditorium:session=1|practice=1|seated=1|visited=0,1",
      }),
    );
    assert.equal(cp2.ok, true);

    // Completing audActs[0] clears ONLY audActs[0]'s checkpoint & keeps audActs[1]'s checkpoint intact
    const done1 = engineMod.commitDemoMutation(storage, cp2.state, (prev) =>
      engineMod.buildCompleteActivity(
        prev,
        "hire-minsu",
        audActs[0].id,
        "space",
        1,
      ),
    );
    assert.equal(done1.ok, true);
    assert.equal(
      done1.state.learningCheckpoints[
        helpersMod.checkpointKey("hire-minsu", audActs[0].id)
      ],
      undefined,
    );
    assert.ok(
      done1.state.learningCheckpoints[
        helpersMod.checkpointKey("hire-minsu", audActs[1].id)
      ],
    );

    // Duplicate completion attempt on audActs[0] is idempotent and never double-counts
    const dupDone = engineMod.commitDemoMutation(storage, done1.state, (prev) =>
      engineMod.buildCompleteActivity(
        prev,
        "hire-minsu",
        audActs[0].id,
        "space",
        2,
      ),
    );
    assert.equal(dupDone.ok, true);
    assert.equal(dupDone.idempotent, true);
    assert.equal(
      helpersMod.summarizeProgress(
        dupDone.state.hires.find((h) => h.id === "hire-minsu"),
      ).completedRequired,
      1,
    );
  });

  it("DEMO72-V4-04: handles CSV validation/duplicates, bulk assign partial skips preserving snapshots, and collision-free 96-seat allocation", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // CSV import with 1 valid row, 1 duplicate of existing 김서연, and 1 empty name
    const csvRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildBulkImportHiresCsv(prev, "cohort-2026-12", [
        {
          name: "정다은",
          roleTitle: "운항관리 담당자",
          department: "운영센터(OCC)",
          startDate: "2026-12-08",
        },
        {
          name: "김서연",
          roleTitle: "여객서비스 담당자",
          department: "공항 여객서비스",
          startDate: "2026-12-01",
        },
        {
          name: "   ",
          roleTitle: "오류 행",
          department: "피플팀",
          startDate: "2026-12-08",
        },
      ]),
    );
    assert.equal(csvRes.ok, true);
    assert.equal(csvRes.state.hires.length, s0.hires.length + 1);
    const daeun = csvRes.state.hires.find((h) => h.name === "정다은");
    assert.ok(daeun);

    // Bulk assign mixed list: 김서연 (already assigned v1), 최민수 (unassigned), 정다은 (unassigned), ghost-id (invalid)
    const bulkRes = engineMod.commitDemoMutation(
      storage,
      csvRes.state,
      (prev) =>
        engineMod.buildBulkAssignCohortProgram(prev, {
          cohortId: "cohort-2026-12",
          hireIds: ["hire-seoyeon", "hire-minsu", daeun.id, "ghost-hire-id"],
          journeyVersion: 1,
          spaceEnabled: true,
          includeRoleAddons: true,
        }),
    );
    assert.equal(bulkRes.ok, true);
    assert.equal(
      bulkRes.state.hires.find((h) => h.id === "hire-minsu")
        .assignedJourneyVersion,
      1,
    );
    assert.equal(
      bulkRes.state.hires.find((h) => h.id === daeun.id).assignedJourneyVersion,
      1,
    );
    // Existing 김서연 completions strictly preserved
    assert.ok(
      bulkRes.state.hires.find((h) => h.id === "hire-seoyeon").completions[
        "act-1"
      ],
    );

    // Seat allocation uniqueness & 96-seat overflow cap test
    const fake100 = Array.from({ length: 100 }, (_, i) => `hire-bulk-${i + 1}`);
    const alloc = helpersMod.allocateSynchronousSeats(fake100, {});
    const assignedSeatValues = Object.values(alloc.seats);
    assert.equal(assignedSeatValues.length, 96);
    assert.equal(new Set(assignedSeatValues).size, 96);
    assert.equal(alloc.overflowHireIds.length, 4);
  });

  it("EMP73-01: modal focus trap wraps Tab/Shift+Tab inside dialog and reference-counts background inert lock", () => {
    const dialog = { id: "dialog" };
    const firstBtn = { id: "btn-first" };
    const midBtn = { id: "btn-mid" };
    const lastBtn = { id: "btn-last" };
    const outsideNav = { id: "outside-nav" };
    const focusables = [firstBtn, midBtn, lastBtn];
    const contains = (_parent, child) =>
      child === dialog || focusables.includes(child);

    // Shift+Tab from dialog or first focusable wraps to last
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        dialog,
        true,
        contains,
      ),
      lastBtn,
    );
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        firstBtn,
        true,
        contains,
      ),
      lastBtn,
    );

    // Tab from last focusable or dialog wraps to first
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        lastBtn,
        false,
        contains,
      ),
      firstBtn,
    );
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        dialog,
        false,
        contains,
      ),
      firstBtn,
    );

    // Middle element allows native movement (returns null)
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        midBtn,
        false,
        contains,
      ),
      null,
    );
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        midBtn,
        true,
        contains,
      ),
      null,
    );

    // Focus outside modal is clamped back inside
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        outsideNav,
        false,
        contains,
      ),
      firstBtn,
    );
    assert.equal(
      modalFocusMod.computeNextFocusTarget(
        dialog,
        focusables,
        outsideNav,
        true,
        contains,
      ),
      lastBtn,
    );

    // Empty focusables stays pinned to dialog container
    assert.equal(
      modalFocusMod.computeNextFocusTarget(dialog, [], dialog, false, contains),
      dialog,
    );

    // Background inert locking & reference-counted restoration
    function makeFakeEl(tagName, initialAttrs = {}, initialInert = false) {
      const attrs = new Map(Object.entries(initialAttrs));
      return {
        tagName,
        inert: initialInert,
        getAttribute(k) {
          return attrs.has(k) ? attrs.get(k) : null;
        },
        setAttribute(k, v) {
          attrs.set(k, String(v));
        },
        removeAttribute(k) {
          attrs.delete(k);
        },
      };
    }

    const appRoot = makeFakeEl("DIV");
    const existingHidden = makeFakeEl("DIV", { "aria-hidden": "true" }, false);
    const scriptNode = makeFakeEl("SCRIPT");
    const portalHost = makeFakeEl("DIV");
    const fakeBody = {
      children: [appRoot, existingHidden, scriptNode, portalHost],
    };

    const release1 = modalFocusMod.lockBackgroundInert(portalHost, fakeBody);
    assert.equal(appRoot.inert, true);
    assert.equal(appRoot.getAttribute("inert"), "");
    assert.equal(appRoot.getAttribute("aria-hidden"), "true");
    assert.equal(portalHost.inert, false);
    assert.equal(scriptNode.inert, false);

    // Nested lock keeps inert active until both release
    const release2 = modalFocusMod.lockBackgroundInert(portalHost, fakeBody);
    release1();
    assert.equal(appRoot.inert, true);
    release2();
    // Idempotent second call must not underflow
    release2();

    assert.equal(appRoot.inert, false);
    assert.equal(appRoot.getAttribute("inert"), null);
    assert.equal(appRoot.getAttribute("aria-hidden"), null);
    // Preserved prior aria-hidden on sibling
    assert.equal(existingHidden.inert, false);
    assert.equal(existingHidden.getAttribute("aria-hidden"), "true");
  });

  it("EMP74-01: auditorium deferred practice pass blocks confirmation on storage/lock failure, preserves prior checkpoint, and restores after retry + reload", async () => {
    const backing = createMemoryStorage();
    const lockProvider = engineMod.createInMemoryLockProvider();
    let failWrites = false;

    const flakyStorage = {
      getItem(key) {
        return backing.getItem(key);
      },
      setItem(key, value) {
        if (failWrites) {
          const err = new Error("Simulated QuotaExceededError");
          err.name = "QuotaExceededError";
          throw err;
        }
        backing.setItem(key, value);
      },
    };

    const boot = await engineMod.initializePersistedDemoStateLocked(
      flakyStorage,
      { lockProvider },
    );
    let currentState = boot.state;
    const targetHire = currentState.hires.find(
      (h) => h.id === currentState.activeHireId,
    );
    assert.ok(targetHire, "Active hire must exist in seed state");
    const audActivity = targetHire.assignedActivities.find(
      (a) => a.zoneId === "auditorium",
    );
    assert.ok(audActivity, "Assigned auditorium activity must exist");

    // 1. Save initial seated checkpoint at SESSION 04 (practiceDone=false)
    const initialAttempt = {
      sessionIndex: 3,
      practiceDone: false,
      seated: true,
      visitedIndices: [0, 1, 2, 3],
    };
    const cpSave1 = await engineMod.commitDemoMutationLocked(
      flakyStorage,
      currentState,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: targetHire.id,
          activityId: audActivity.id,
          assignedJourneyVersion: targetHire.assignedJourneyVersion,
          contentId: audActivity.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 0,
          replyBox: auditoriumMapMod.encodeAuditoriumCheckpoint(initialAttempt),
        }),
      { lockProvider },
    );
    assert.equal(cpSave1.ok, true);
    currentState = cpSave1.state;
    const persisted = auditoriumMapMod.resolveAuditoriumCheckpointSync(
      { sessionIndex: 0, practiceDone: false, seated: false },
      initialAttempt,
      cpSave1,
    );
    assert.equal(persisted.error, null);
    assert.deepEqual(persisted.persisted, initialAttempt);

    // 2. Inject QuotaExceededError during deferred practice pass -> must NOT confirm practiceDone
    failWrites = true;
    const practiceAttempt = {
      sessionIndex: 3,
      practiceDone: true,
      seated: true,
      visitedIndices: [0, 1, 2, 3],
    };
    const failedPass = await engineMod.commitDemoMutationLocked(
      flakyStorage,
      currentState,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: targetHire.id,
          activityId: audActivity.id,
          assignedJourneyVersion: targetHire.assignedJourneyVersion,
          contentId: audActivity.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox:
            auditoriumMapMod.encodeAuditoriumCheckpoint(practiceAttempt),
        }),
      { lockProvider },
    );
    assert.equal(failedPass.ok, false);
    assert.equal(failedPass.kind, "storage_error");

    const afterFail = auditoriumMapMod.resolveAuditoriumCheckpointSync(
      persisted.persisted,
      practiceAttempt,
      failedPass,
    );
    assert.equal(afterFail.persisted.practiceDone, false);
    assert.equal(afterFail.persisted.sessionIndex, 3);
    assert.ok(afterFail.error && afterFail.error.length > 0);

    // 3. Transient session navigation to SESSION 05 while storage fails preserves last saved resume position (SESSION 04)
    const navAttempt = {
      sessionIndex: 4,
      practiceDone: false,
      seated: true,
      visitedIndices: [0, 1, 2, 3, 4],
    };
    const failedNav = await engineMod.commitDemoMutationLocked(
      flakyStorage,
      currentState,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: targetHire.id,
          activityId: audActivity.id,
          assignedJourneyVersion: targetHire.assignedJourneyVersion,
          contentId: audActivity.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 0,
          replyBox: auditoriumMapMod.encodeAuditoriumCheckpoint(navAttempt),
        }),
      { lockProvider },
    );
    assert.equal(failedNav.ok, false);
    const afterFailedNav = auditoriumMapMod.resolveAuditoriumCheckpointSync(
      afterFail.persisted,
      navAttempt,
      failedNav,
    );
    assert.equal(afterFailedNav.persisted.sessionIndex, 3);
    assert.equal(afterFailedNav.persisted.practiceDone, false);

    // 4. Web Locks absent also fails closed without confirming practiceDone
    failWrites = false;
    const lockFail = await engineMod.commitDemoMutationLocked(
      flakyStorage,
      currentState,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: targetHire.id,
          activityId: audActivity.id,
          assignedJourneyVersion: targetHire.assignedJourneyVersion,
          contentId: audActivity.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox:
            auditoriumMapMod.encodeAuditoriumCheckpoint(practiceAttempt),
        }),
      { lockProvider: null },
    );
    assert.equal(lockFail.ok, false);
    assert.equal(lockFail.kind, "lock_unavailable");
    const afterLockFail = auditoriumMapMod.resolveAuditoriumCheckpointSync(
      afterFailedNav.persisted,
      practiceAttempt,
      lockFail,
    );
    assert.equal(afterLockFail.persisted.practiceDone, false);

    // 5. Retry succeeds -> confirms practiceDone and survives reload from storage
    const retryPass = await engineMod.commitDemoMutationLocked(
      flakyStorage,
      currentState,
      (prev) =>
        engineMod.buildSaveLearningCheckpoint(prev, {
          hireId: targetHire.id,
          activityId: audActivity.id,
          assignedJourneyVersion: targetHire.assignedJourneyVersion,
          contentId: audActivity.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox:
            auditoriumMapMod.encodeAuditoriumCheckpoint(practiceAttempt),
        }),
      { lockProvider },
    );
    assert.equal(retryPass.ok, true);
    const afterRetry = auditoriumMapMod.resolveAuditoriumCheckpointSync(
      afterLockFail.persisted,
      practiceAttempt,
      retryPass,
    );
    assert.equal(afterRetry.error, null);
    assert.equal(afterRetry.persisted.practiceDone, true);

    // Reload from disk and verify restored auditorium checkpoint
    const reloaded = engineMod.loadPersistedDemoState(flakyStorage);
    const key = helpersMod.checkpointKey(targetHire.id, audActivity.id);
    const restoredCp = auditoriumMapMod.parseAuditoriumCheckpoint(
      reloaded.state.learningCheckpoints[key]?.replyBox,
    );
    assert.deepEqual(restoredCp, {
      sessionIndex: 3,
      practiceDone: true,
      seated: true,
      visitedIndices: [0, 1, 2, 3],
    });
  });

  it("ADM75-01: operational schedule separates same activity across assigned versions, completion policies, cohorts, and hire start dates", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // 1. Default all-cohort view must NOT merge different cohorts or different hire startDates for same act-1
    const allItems = helpersMod.buildOperationalScheduleItems(s0, null);
    const act1Items = allItems.filter((it) => it.activity.id === "act-1");
    // cohort-2026-12 has hires starting 2026-12-07 (jimin) & 2026-12-01 (seoyeon, junho); cohort-2026-11 has 2026-11-25 (haeun)
    assert.ok(
      act1Items.length >= 3,
      `Expected >=3 distinct act-1 items across cohorts/startDates, got ${act1Items.length}`,
    );
    assert.ok(
      act1Items.some(
        (it) => it.cohortId === "cohort-2026-11" && it.dateIso === "2026-11-25",
      ),
    );
    assert.ok(
      act1Items.some(
        (it) => it.cohortId === "cohort-2026-12" && it.dateIso === "2026-12-01",
      ),
    );
    assert.ok(
      act1Items.some(
        (it) => it.cohortId === "cohort-2026-12" && it.dateIso === "2026-12-07",
      ),
    );

    // 2. Same act-1 modified from online 09:30 in v2 to +4d 16:00 admin_attendance in v3
    //    assigned to two hires in the same cohort with identical startDate must stay completely separate
    const draftV2 = engineMod.buildUpdateBuilderActivity(s0, "act-1", {
      activityType: "online_learning",
      deliveryMode: "online",
      dayOffset: 0,
      startTime: "09:30",
      durationMinutes: 45,
      completionPolicy: "learning_pass",
    });
    assert.equal(draftV2.ok, true);
    const pubV2 = engineMod.buildPublishActiveProgram(
      draftV2.next,
      "v2 online act-1",
    );
    assert.equal(pubV2.ok, true);
    const v2Ver = pubV2.next.publishedJourneys[0].version;
    assert.equal(v2Ver, 2);
    const assignV2 = engineMod.buildAssignJourneyToHire(
      pubV2.next,
      "hire-minsu",
      v2Ver,
      true,
    );
    assert.equal(assignV2.ok, true);

    // Register another hire in same cohort with same startDate as hire-minsu (2026-12-08)
    const regNew = engineMod.buildRegisterSyntheticHire(
      assignV2.next,
      "이도윤",
      "백엔드 엔지니어",
      "플랫폼개발팀",
      null,
      true,
    );
    assert.equal(regNew.ok, true);
    const newHire = regNew.next.hires.find((h) => h.name === "이도윤");
    assert.ok(newHire);
    const alignedState = {
      ...regNew.next,
      hires: regNew.next.hires.map((h) =>
        h.id === newHire.id ? { ...h, startDate: "2026-12-08" } : h,
      ),
      cohorts: regNew.next.cohorts.map((c) =>
        c.id === "cohort-2026-12"
          ? { ...c, hireIds: [...c.hireIds, newHire.id] }
          : c,
      ),
    };

    // Edit same act-1 to +4 days, 16:00, offline admin_attendance -> publish v3 -> assign to 이도윤
    const draftV3 = engineMod.buildUpdateBuilderActivity(
      alignedState,
      "act-1",
      {
        activityType: "offline_training",
        deliveryMode: "offline",
        dayOffset: 4,
        startTime: "16:00",
        durationMinutes: 60,
        completionPolicy: "admin_attendance",
        locationLabel: "본사 3층 대회의실",
      },
    );
    assert.equal(draftV3.ok, true);
    const pubV3 = engineMod.buildPublishActiveProgram(
      draftV3.next,
      "v3 offline act-1",
    );
    assert.equal(pubV3.ok, true);
    const v3Ver = pubV3.next.publishedJourneys[0].version;
    assert.equal(v3Ver, 3);
    const assignV3 = engineMod.buildAssignJourneyToHire(
      pubV3.next,
      newHire.id,
      v3Ver,
      true,
    );
    assert.equal(assignV3.ok, true);

    const cohort12Items = helpersMod.buildOperationalScheduleItems(
      assignV3.next,
      "cohort-2026-12",
    );
    const v2Item = cohort12Items.find(
      (it) =>
        it.activity.id === "act-1" &&
        it.assignedJourneyVersion === v2Ver &&
        it.attendees.some((a) => a.hire.id === "hire-minsu"),
    );
    const v3Item = cohort12Items.find(
      (it) =>
        it.activity.id === "act-1" &&
        it.assignedJourneyVersion === v3Ver &&
        it.attendees.some((a) => a.hire.id === newHire.id),
    );
    assert.ok(v2Item, "v2 operational schedule item must exist");
    assert.ok(v3Item, "v3 operational schedule item must exist");
    assert.notEqual(v2Item.id, v3Item.id);
    assert.equal(v2Item.dateIso, "2026-12-08");
    assert.equal(v2Item.meta.startTime, "09:30");
    assert.equal(v2Item.meta.completionPolicy, "learning_pass");
    assert.equal(validateMod.isValidDemoState(assignV3.next), true);
    assert.equal(v3Item.dateIso, "2026-12-12");
    assert.equal(v3Item.meta.startTime, "16:00");
    assert.equal(v3Item.meta.completionPolicy, "admin_attendance");
    assert.equal(
      helpersMod.isAdminConfirmedPolicy(
        v3Item.attendees[0].meta.completionPolicy,
      ),
      true,
    );
    assert.equal(
      helpersMod.isAdminConfirmedPolicy(
        v2Item.attendees[0].meta.completionPolicy,
      ),
      false,
    );
  });

  it("ADM75-02: exposes completion control on any last auditorium session after deleting/retyping/reordering summary and on slides-only courses", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);
    const hire = s0.hires.find((h) => h.id === "hire-minsu");
    const welcomeContent = s0.contents.find((c) => c.id === "cnt-welcome");
    const baseCourse = s0.virtualSpaces.draftCourses["course-welcome"];

    // Case 1: Single slides-only required session (no summary, no mission)
    const slidesOnlyCourse = {
      ...baseCourse,
      sessions: [
        {
          ...baseCourse.sessions[1],
          id: "sess-slide-only-1",
          code: "SESSION 01",
          title: "핵심 오리엔테이션 슬라이드",
          subtitle: "슬라이드 전용 과정",
          headline: "단일 슬라이드 과정 테스트",
          leadCopy: "슬라이드 1장만으로 구성된 과정입니다.",
          format: "slides",
          required: true,
          bullets: ["핵심 안내 1", "핵심 안내 2"],
          guideMessage: "단일 슬라이드 확인 후 이수 완료를 눌러 주세요.",
        },
      ],
    };
    const editSlidesOnly = engineMod.buildUpdateAuditoriumCourseDraft(
      s0,
      slidesOnlyCourse,
    );
    assert.equal(editSlidesOnly.ok, true);
    const pubSlidesOnly = engineMod.buildPublishActiveProgram(
      editSlidesOnly.next,
      "슬라이드 전용 과정 v2",
    );
    assert.equal(pubSlidesOnly.ok, true);
    const v2Ver = pubSlidesOnly.next.publishedJourneys[0].version;
    const assignSlidesOnly = engineMod.buildAssignJourneyToHire(
      pubSlidesOnly.next,
      "hire-minsu",
      v2Ver,
      true,
    );
    assert.equal(assignSlidesOnly.ok, true);

    const minsuAssigned = assignSlidesOnly.state
      ? assignSlidesOnly.state.hires.find((h) => h.id === "hire-minsu")
      : assignSlidesOnly.next.hires.find((h) => h.id === "hire-minsu");
    const minsuCourse = helpersMod.resolveHireAuditoriumCourse(
      minsuAssigned,
      minsuAssigned.assignedActivities.find((a) => a.id === "act-1"),
      assignSlidesOnly.next,
    );
    const slidesOnlySessions = auditoriumMapMod.buildAuditoriumSessions(
      assignSlidesOnly.next.companyName,
      assignSlidesOnly.next.preboardingConfig,
      welcomeContent,
      minsuAssigned,
      minsuCourse,
    );
    assert.equal(slidesOnlySessions.length, 1);
    const gateSlidesOnly = auditoriumMapMod.evaluateAuditoriumCompletionGate({
      sessions: slidesOnlySessions,
      sessionIndex: 0,
      visitedIndices: [0],
      completionRule: minsuCourse.completionRule,
      practiceDone: false,
      hasAssignedActivity: true,
      isContentPublished: true,
      isCompleted: false,
    });
    assert.equal(gateSlidesOnly.showCompletionControl, true);
    assert.equal(gateSlidesOnly.hasMissionSession, false);
    assert.equal(gateSlidesOnly.canComplete, true);
    assert.equal(gateSlidesOnly.blockedReason, null);

    // Case 2: Deleting summary session leaves non-summary last session completable once required sessions visited
    const noSummarySessions = auditoriumMapMod.buildAuditoriumSessions(
      s0.companyName,
      s0.preboardingConfig,
      welcomeContent,
      hire,
      {
        ...baseCourse,
        sessions: baseCourse.sessions.filter((s) => s.format !== "summary"),
      },
    );
    const lastIdxNoSummary = noSummarySessions.length - 1;
    assert.notEqual(noSummarySessions[lastIdxNoSummary].format, "summary");
    // Skipping earlier required sessions still blocks completion
    const gateSkipped = auditoriumMapMod.evaluateAuditoriumCompletionGate({
      sessions: noSummarySessions,
      sessionIndex: lastIdxNoSummary,
      visitedIndices: [0, lastIdxNoSummary],
      completionRule: "all_required_and_practice",
      practiceDone: true,
      hasAssignedActivity: true,
      isContentPublished: true,
      isCompleted: false,
    });
    assert.equal(gateSkipped.showCompletionControl, true);
    assert.equal(gateSkipped.canComplete, false);
    assert.ok(gateSkipped.firstMissingRequiredIndex !== null);

    // After visiting all required sessions & passing practice, last non-summary session unlocks completion
    const allVisitedNoSummary = noSummarySessions.map((s) => s.index);
    const gateReadyNoSummary =
      auditoriumMapMod.evaluateAuditoriumCompletionGate({
        sessions: noSummarySessions,
        sessionIndex: lastIdxNoSummary,
        visitedIndices: allVisitedNoSummary,
        completionRule: "all_required_and_practice",
        practiceDone: true,
        hasAssignedActivity: true,
        isContentPublished: true,
        isCompleted: false,
      });
    assert.equal(gateReadyNoSummary.showCompletionControl, true);
    assert.equal(gateReadyNoSummary.canComplete, true);

    // Case 3: Changing summary session format to slides
    const retypedSessions = auditoriumMapMod.buildAuditoriumSessions(
      s0.companyName,
      s0.preboardingConfig,
      welcomeContent,
      hire,
      {
        ...baseCourse,
        sessions: baseCourse.sessions.map((s) =>
          s.format === "summary" ? { ...s, format: "slides" } : s,
        ),
      },
    );
    const gateRetyped = auditoriumMapMod.evaluateAuditoriumCompletionGate({
      sessions: retypedSessions,
      sessionIndex: retypedSessions.length - 1,
      visitedIndices: retypedSessions.map((s) => s.index),
      completionRule: "all_required_and_practice",
      practiceDone: true,
      hasAssignedActivity: true,
      isContentPublished: true,
      isCompleted: false,
    });
    assert.equal(gateRetyped.showCompletionControl, true);
    assert.equal(gateRetyped.canComplete, true);

    // Case 4: Reordering summary to index 0 so a slides/video session becomes the last session
    const summaryItem = baseCourse.sessions.find((s) => s.format === "summary");
    const otherItems = baseCourse.sessions.filter(
      (s) => s.format !== "summary",
    );
    const reorderedSessions = auditoriumMapMod.buildAuditoriumSessions(
      s0.companyName,
      s0.preboardingConfig,
      welcomeContent,
      hire,
      {
        ...baseCourse,
        sessions: summaryItem ? [summaryItem, ...otherItems] : otherItems,
      },
    );
    const gateReorderedEnd = auditoriumMapMod.evaluateAuditoriumCompletionGate({
      sessions: reorderedSessions,
      sessionIndex: reorderedSessions.length - 1,
      visitedIndices: reorderedSessions.map((s) => s.index),
      completionRule: "all_required_and_practice",
      practiceDone: true,
      hasAssignedActivity: true,
      isContentPublished: true,
      isCompleted: false,
    });
    assert.equal(gateReorderedEnd.showCompletionControl, true);
    assert.equal(gateReorderedEnd.canComplete, true);
  });

  it("ADM75-03: blocks admin_review completion without a valid matching project submission, prevents cross-version/cross-activity reuse, and succeeds after valid submission", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Switch to hybrid program (which contains an admin_review project_task), publish v2, and assign to 최민수
    const switchHybrid = engineMod.buildSelectProgram(s0, "prog-hybrid");
    assert.equal(switchHybrid.ok, true);
    const pubHybrid = engineMod.buildPublishActiveProgram(
      switchHybrid.next,
      "하이브리드 프로그램 v2",
    );
    assert.equal(pubHybrid.ok, true);
    const hybridVer = pubHybrid.next.publishedJourneys[0].version;
    const assignMinsu = engineMod.buildAssignJourneyToHire(
      pubHybrid.next,
      "hire-minsu",
      hybridVer,
      true,
    );
    assert.equal(assignMinsu.ok, true);

    const stateAssigned = assignMinsu.next;
    const minsu = stateAssigned.hires.find((h) => h.id === "hire-minsu");
    const projectAct = minsu.assignedActivities.find(
      (a) =>
        helpersMod.resolveActivityMeta(a).completionPolicy === "admin_review",
    );
    assert.ok(
      projectAct,
      "Hybrid program must include an admin_review project activity",
    );

    // 1. Unsubmitted review attempt -> MUST be blocked with zero completion/attendance/audit
    assert.equal(
      helpersMod.getValidProjectSubmission(stateAssigned, minsu, projectAct),
      null,
    );
    const blockedReview = engineMod.buildConfirmActivityAttendance(
      stateAssigned,
      {
        hireId: "hire-minsu",
        activityId: projectAct.id,
        status: "reviewed",
        confirmedBy: "박준서 (팀장)",
      },
    );
    assert.equal(blockedReview.ok, false);

    const blockedAttend = engineMod.buildConfirmActivityAttendance(
      stateAssigned,
      {
        hireId: "hire-minsu",
        activityId: projectAct.id,
        status: "attended",
        confirmedBy: "박준서 (팀장)",
      },
    );
    assert.equal(blockedAttend.ok, false);

    // 2. Cross-version submission reuse MUST be rejected
    const staleVersionState = {
      ...stateAssigned,
      learningCheckpoints: {
        ...stateAssigned.learningCheckpoints,
        [helpersMod.checkpointKey("hire-minsu", projectAct.id)]: {
          hireId: "hire-minsu",
          activityId: projectAct.id,
          assignedJourneyVersion: hybridVer - 1,
          contentId: projectAct.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox: "project_submitted:구버전 제출본",
          updatedAt: "2026-12-01 10:00",
        },
      },
    };
    assert.equal(
      helpersMod.getValidProjectSubmission(
        staleVersionState,
        minsu,
        projectAct,
      ),
      null,
    );
    const blockedStaleVer = engineMod.buildConfirmActivityAttendance(
      staleVersionState,
      {
        hireId: "hire-minsu",
        activityId: projectAct.id,
        status: "reviewed",
        confirmedBy: "박준서 (팀장)",
      },
    );
    assert.equal(blockedStaleVer.ok, false);

    // 3. Cross-activity submission reuse (checkpoint stored under another activityId) MUST be rejected
    const otherActState = {
      ...stateAssigned,
      learningCheckpoints: {
        ...stateAssigned.learningCheckpoints,
        [helpersMod.checkpointKey("hire-minsu", "act-other-project")]: {
          hireId: "hire-minsu",
          activityId: "act-other-project",
          assignedJourneyVersion: hybridVer,
          contentId: projectAct.contentId,
          contentVersion: 1,
          stepIndex: 0,
          attempts: 1,
          replyBox: "project_submitted:다른 활동 제출본",
          updatedAt: "2026-12-01 10:05",
        },
      },
    };
    assert.equal(
      helpersMod.getValidProjectSubmission(otherActState, minsu, projectAct),
      null,
    );
    const blockedOtherAct = engineMod.buildConfirmActivityAttendance(
      otherActState,
      {
        hireId: "hire-minsu",
        activityId: projectAct.id,
        status: "reviewed",
        confirmedBy: "박준서 (팀장)",
      },
    );
    assert.equal(blockedOtherAct.ok, false);

    // 4. Valid employee submission -> getValidProjectSubmission returns note & admin review succeeds
    const submitted = engineMod.buildSubmitProjectTask(
      stateAssigned,
      "hire-minsu",
      projectAct.id,
      "첫 달 미니 프로젝트 정리본 제출합니다.",
    );
    assert.equal(submitted.ok, true);
    const minsuAfterSubmit = submitted.next.hires.find(
      (h) => h.id === "hire-minsu",
    );
    const validSub = helpersMod.getValidProjectSubmission(
      submitted.next,
      minsuAfterSubmit,
      projectAct,
    );
    assert.ok(validSub);
    assert.equal(validSub.note, "첫 달 미니 프로젝트 정리본 제출합니다.");

    const approvedReview = engineMod.buildConfirmActivityAttendance(
      submitted.next,
      {
        hireId: "hire-minsu",
        activityId: projectAct.id,
        status: "reviewed",
        confirmedBy: "박준서 (팀장)",
      },
    );
    assert.equal(approvedReview.ok, true);
    const minsuDone = approvedReview.next.hires.find(
      (h) => h.id === "hire-minsu",
    );
    assert.equal(minsuDone.completions[projectAct.id]?.channel, "admin_review");
    assert.equal(
      minsuDone.completions[projectAct.id]?.confirmedBy,
      "박준서 (팀장)",
    );
  });
  it("AIR-SPACE-01: preserves six HQ destinations and avoids the solid reception counter", () => {
    const { SPACE_ROOMS, OFFICE_EDGES, getWaypoint, findWaypointPath } =
      spaceMapMod;
    assert.equal(SPACE_ROOMS.length, 6);
    for (const from of SPACE_ROOMS)
      for (const to of SPACE_ROOMS) {
        if (from.id !== to.id)
          assert.ok(findWaypointPath(from.waypointId, to.waypointId).length);
      }
    for (const [from, to] of OFFICE_EDGES) {
      const a = getWaypoint(from),
        b = getWaypoint(to);
      for (let step = 0; step <= 100; step++) {
        const x = a.x + ((b.x - a.x) * step) / 100,
          y = a.y + ((b.y - a.y) * step) / 100;
        assert.equal(
          x > 37 && x < 63 && y > 50 && y < 69,
          false,
          `${from}->${to}`,
        );
      }
    }
  });

  it("AIR-SPACE-02: airport routes stay outside queue barriers and keep all destinations reachable", async () => {
    const { AIRPORT_POINTS, airportPath } = await import(
      pathToFileURL(path.join(tempDir, "airportMap.js")).href
    );
    for (const from of AIRPORT_POINTS)
      for (const to of AIRPORT_POINTS) {
        const route = airportPath(from.id, to.id);
        if (from.id === to.id) {
          assert.deepEqual(route, []);
          continue;
        }
        assert.equal(route.at(-1), to.id);
        let prev = from;
        for (const id of route) {
          const point = AIRPORT_POINTS.find((p) => p.id === id);
          assert.ok(prev.neighbors.includes(id));
          for (let step = 0; step <= 100; step++) {
            const x = prev.x + ((point.x - prev.x) * step) / 100,
              y = prev.y + ((point.y - prev.y) * step) / 100;
            assert.equal(
              x > 10 && x < 90 && y > 62 && y < 86,
              false,
              `${prev.id}->${id}`,
            );
          }
          prev = point;
        }
      }
  });
});

describe("CLAUDE-APB preboarding status (independent redesign)", () => {
  function fresh() {
    const state = seedMod.createInitialDemoState();
    const hire = state.hires.find((h) => h.id === "hire-jimin");
    return { state, hire };
  }
  function setDoc(state, hireId, mutate) {
    state.documents = state.documents.map((d) =>
      d.hireId === hireId ? mutate(d) : d,
    );
  }

  it("APB-01: reading every information step never completes documents", () => {
    const { state, hire } = fresh();
    hire.offerAccepted = true;
    hire.preboardingCompletedSteps = [0, 1, 2, 3, 4, 5];
    hire.preboardingStep = 5;
    const status = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    const docs = status.steps.find((s) => s.key === "documents");
    assert.equal(docs.employeeDone, false);
    assert.equal(docs.tone, "todo");
    assert.equal(status.next.step, 3);
    assert.ok(status.tasksDone < status.tasksTotal);
  });

  it("APB-02: submitted-but-unreviewed documents are 'waiting', not 'approved'", () => {
    const { state, hire } = fresh();
    hire.offerAccepted = true;
    setDoc(state, hire.id, (d) => ({ ...d, latestReceivedVersion: 1, reviewStatus: "pending_review" }));
    const status = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    const docs = status.steps.find((s) => s.key === "documents");
    assert.equal(docs.tone, "waiting");
    assert.equal(docs.employeeDone, true);
    assert.equal(status.docs.allCoreApproved, false);
  });

  it("APB-03: a correction request becomes the next action with the reviewer's reason", () => {
    const { state, hire } = fresh();
    hire.offerAccepted = true;
    setDoc(state, hire.id, (d) =>
      d.category === "core" && d.title.includes("보안")
        ? { ...d, latestReceivedVersion: 1, reviewStatus: "changes_requested", revisionReason: "서명 누락" }
        : { ...d, latestReceivedVersion: 1, reviewStatus: "approved", latestApprovedVersion: 1 },
    );
    const status = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    assert.equal(status.steps.find((s) => s.key === "documents").tone, "action");
    assert.equal(status.next.step, 3);
    assert.match(status.next.detail, /서명 누락/);
  });

  it("APB-04: only approval of every core document reads as 승인 완료", () => {
    const { state, hire } = fresh();
    hire.offerAccepted = true;
    setDoc(state, hire.id, (d) => ({ ...d, latestReceivedVersion: 1, latestApprovedVersion: 1, reviewStatus: "approved" }));
    const status = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    const docs = status.steps.find((s) => s.key === "documents");
    assert.equal(docs.tone, "done");
    assert.equal(docs.state, "승인 완료");
  });

  it("APB-05: unsigned offer is always the first next action and D-day uses the workspace calendar", () => {
    const { state, hire } = fresh();
    const status = preboardingStatusMod.derivePreboardingStatus(state, hire);
    assert.equal(status.next.step, 1);
    assert.equal(
      status.daysUntilStart,
      preboardingStatusMod.daysUntil(hire.startDate, engineMod.DEMO_TODAY_ISO),
    );
    assert.equal(preboardingStatusMod.dDayLabel(2), "D-2");
    assert.equal(preboardingStatusMod.dDayLabel(0), "D-DAY");
  });

  it("APB-06: disabling the welcome kit removes it from the employee's task count", () => {
    const { state, hire } = fresh();
    const withKit = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    state.preboardingConfig.welcomeKitEnabled = false;
    const withoutKit = preboardingStatusMod.derivePreboardingStatus(state, hire, "2026-11-29");
    assert.equal(withoutKit.tasksTotal, withKit.tasksTotal - 1);
    assert.equal(withoutKit.steps.find((s) => s.key === "gift").label, "준비 완료");
  });
});


describe("AIR-LOC Air Premia content localization v1.0", () => {
  it("AIR-LOC-01: aligns representative hire 강지우 to 인사팀 HR Operations while preserving ID, startDate, and onboarding activities", () => {
    const state = seedMod.createInitialDemoState();
    const hire = state.hires.find((h) => h.id === "hire-jimin");
    assert.ok(hire);
    assert.equal(hire.name, "강지우");
    assert.equal(hire.department, "인사팀");
    assert.equal(hire.roleTitle, "HR Operations 담당자");
    assert.equal(hire.startDate, "2026-12-07");
    assert.equal(hire.assignedActivities.length, 5);
    assert.equal(
      state.preboardingConfig.mission,
      "사람 중심의 HSC모델을 개척해 고객의 모든 여정을 혁신합니다.",
    );
    assert.equal(
      state.preboardingConfig.vision,
      "필요한 것만 담은 프리미엄 서비스로 사랑받는 항공사",
    );
    assert.equal(state.preboardingConfig.departments.length, 6);
    assert.equal(state.preboardingConfig.firstDaySchedule.length, 9);
    assert.ok(!state.preboardingConfig.welcomeKitDescription.includes("텀블러"));
  });

  it("AIR-LOC-02: structures 3 Core Values and 15 Work Codes (4-5-6), 2025 stats, and 10 work tools", async () => {
    const contentMod = await import("../src/demo/air-premia-content.ts");
    const groups = contentMod.AIR_PREMIA_CORE_VALUES_AND_WORK_CODE.groups;
    assert.deepEqual(
      groups.map((g) => g.workCodes.length),
      [4, 5, 6],
    );
    assert.equal(contentMod.AIR_PREMIA_PERFORMANCE_2025.basisLabel, "2025년 기준");
    assert.equal(contentMod.AIR_PREMIA_PERFORMANCE_2025.metrics.length, 5);
    assert.equal(contentMod.AIR_PREMIA_WORK_TOOLS.tools.length, 10);
    assert.equal(contentMod.AIR_PREMIA_CULTURE_VIDEO.videoId, "FKQSLafwY8E");
    assert.equal(
      contentMod.AIR_PREMIA_PRIVACY_NOTICE,
      "개인정보가 포함된 실제 서류는 제출하지 말아 주세요.",
    );
  });

  it("AIR-LOC-03: preserves core/conditional document workflow and synthetic presets without requiring real file uploads", () => {
    const state = seedMod.createInitialDemoState();
    const docs = state.documents.filter((d) => d.hireId === "hire-jimin");
    const core = docs.filter((d) => d.category === "core");
    const conditional = docs.filter((d) => d.category === "conditional");
    assert.equal(core.length, 2);
    assert.equal(conditional.length, 3);
    assert.deepEqual(
      core.map((d) => d.id),
      ["doc-jimin-security", "doc-jimin-bank"],
    );
  });
});

describe("SEP-OJT Complete OJT separation from PreOn Onboarding", () => {
  it("SEP-OJT-01: seed state has zero OJT catalog, contents, activities, or room OJT links", () => {
    const state = seedMod.createInitialDemoState();
    assert.equal("ojtCatalog" in state, false);
    assert.equal(state.contents.some((c) => c.id.startsWith("cnt-ojt-") || "ojtCode" in c), false);
    const allActivities = [
      ...state.draftJourney.activities,
      ...state.publishedJourneys.flatMap((j) => j.activities),
      ...state.programs.flatMap((p) => p.draftActivities),
      ...state.hires.flatMap((h) => h.assignedActivities),
    ];
    assert.equal(
      allActivities.some(
        (a) =>
          "ojtCode" in a ||
          a.activityType === "ojt_mission" ||
          a.completionPolicy === "ojt_pass" ||
          a.contentId.startsWith("cnt-ojt-"),
      ),
      false,
    );
    const allRooms = [
      ...Object.values(state.virtualSpaces.draftRooms),
      ...Object.values(state.virtualSpaces.publishedRooms),
    ];
    assert.equal(allRooms.some((r) => "linkedOjtCode" in r), false);
    assert.equal(validateMod.isValidDemoState(state), true);
  });

  it("SEP-OJT-02: migrates legacy persisted state with OJT catalog/activities cleanly while preserving onboarding progress", () => {
    const base = seedMod.createInitialDemoState();
    const legacy = JSON.parse(JSON.stringify(base));
    legacy.ojtCatalog = [{ code: "OJT-01", title: "모호한 요청 접수", phase1Target: true, linkedContentId: "cnt-ojt-01" }];
    legacy.contents.push({
      ...base.contents[0],
      id: "cnt-ojt-01",
      title: "OJT-01 · 모호한 요청 접수",
      kind: "C",
      ojtCode: "OJT-01",
    });
    legacy.hires[1].assignedActivities.push({
      id: "act-legacy-ojt",
      stageId: "week1",
      contentId: "cnt-ojt-01",
      title: "OJT-01 · 모호한 요청 접수",
      kind: "C",
      ojtCode: "OJT-01",
      required: true,
      zoneId: "ops-board",
      activityType: "ojt_mission",
      completionPolicy: "ojt_pass",
    });
    legacy.hires[1].completions["act-legacy-ojt"] = {
      activityId: "act-legacy-ojt",
      completedAt: "2026-12-01 10:00",
      channel: "journey",
      attempts: 1,
    };
    legacy.virtualSpaces.publishedRooms["ops-board"].linkedOjtCode = "OJT-01";
    legacy.virtualSpaces.publishedRooms["ops-board"].linkedContentId = "cnt-ojt-01";

    assert.equal(validateMod.isValidDemoState(legacy), false);
    const migrated = validateMod.migratePersistedDemoState(JSON.stringify(legacy));
    assert.ok(migrated);
    assert.equal(migrated.migrated, true);
    assert.equal(validateMod.isValidDemoState(migrated.state), true);
    assert.equal("ojtCatalog" in migrated.state, false);
    assert.equal(
      migrated.state.hires[1].assignedActivities.some((a) => a.id === "act-legacy-ojt"),
      false,
    );
    assert.equal(migrated.state.hires[1].completions["act-legacy-ojt"], undefined);
    // Preserves non-OJT onboarding completion ("act-1")
    assert.ok(migrated.state.hires[1].completions["act-1"]);
    assert.equal(migrated.state.virtualSpaces.publishedRooms["ops-board"].linkedContentId, null);
  });
});

describe("AIR-ONB sky route map v1.1 (OJT-separated)", () => {
  const prepDone = [
    { id: "prep", title: "입사 준비", summary: "", done: true },
    { id: "documents", title: "서류 제출", summary: "", done: true },
    { id: "first-day", title: "첫 출근", summary: "", done: true },
  ];
  const load = async () => ({
    plan: await import(pathToFileURL(path.join(tempDir, "onboarding-plan.js")).href),
    route: await import(pathToFileURL(path.join(tempDir, "onboarding-route.js")).href),
  });
  const activeHire = (state) => state.hires.find((h) => h.id === state.activeHireId);
  const complete = (hire, ids) => ({
    ...hire,
    completions: {
      ...hire.completions,
      ...Object.fromEntries(
        ids.map((id) => [
          id,
          { activityId: id, completedAt: "2026-12-07T01:00:00Z", channel: "journey", attempts: 1 },
        ]),
      ),
    },
  });

  it("AIR-ONB-07: a hire who finished preparation flies from PRE to D1 across 5 pure onboarding waypoints", async () => {
    const { plan, route } = await load();
    const state = seedMod.createInitialDemoState();
    const r = route.buildOnboardingRoute(plan.buildOnboardingPlan(state, activeHire(state)), prepDone);
    assert.deepEqual(
      r.waypoints.map((w) => w.id),
      ["pre", "day1", "week1", "month1", "finish"],
    );
    assert.equal(r.currentId, "day1");
    assert.equal(r.waypoints[0].status, "done");
    assert.equal(r.waypoints[1].status, "current");
    assert.equal(r.waypoints[4].status, "upcoming");
  });

  it("AIR-ONB-08: completing act-1 finishes D1 (optional admin item may still be waiting) and moves to W1", async () => {
    const { plan, route } = await load();
    const state = seedMod.createInitialDemoState();
    const hire = complete(activeHire(state), ["act-1"]);
    const r = route.buildOnboardingRoute(plan.buildOnboardingPlan(state, hire), prepDone);
    assert.equal(r.waypoints.find((w) => w.id === "day1").status, "done");
    assert.equal(r.currentId, "week1");
  });

  it("AIR-ONB-09: HQ visits do not move the plane or complete a waypoint", async () => {
    const { plan, route } = await load();
    const state = seedMod.createInitialDemoState();
    const hire = activeHire(state);
    const before = route.buildOnboardingRoute(plan.buildOnboardingPlan(state, hire), prepDone);
    const visited = {
      ...hire,
      discoveredSpaces: [
        "lobby",
        "hr-office",
        "team-library",
        "ops-board",
        "break-lounge",
        "handoff-lounge",
      ],
    };
    const after = route.buildOnboardingRoute(plan.buildOnboardingPlan(state, visited), prepDone);
    assert.equal(after.currentId, before.currentId);
    assert.deepEqual(
      after.waypoints.map((w) => w.status),
      before.waypoints.map((w) => w.status),
    );
  });

  it("AIR-ONB-10: unfinished preparation is marked open behind the plane (or holds it without a next action); empty legs are omitted", async () => {
    const { plan, route } = await load();
    const state = seedMod.createInitialDemoState();
    const p = plan.buildOnboardingPlan(state, activeHire(state));
    const pending = prepDone.map((s, i) => (i === 1 ? { ...s, done: false } : s));
    const behind = route.buildOnboardingRoute(p, pending);
    assert.equal(behind.currentId, p.next.legId, "the plane follows the NOW BOARDING action");
    assert.equal(behind.waypoints[0].status, "open");
    assert.equal(behind.waypoints[0].doneCount, 2);
    assert.equal(route.buildOnboardingRoute({ ...p, next: null }, pending).currentId, "pre");
    const noMonth1 = {
      ...p,
      legs: p.legs.map((l) => (l.id === "month1" ? { ...l, items: [] } : l)),
    };
    assert.deepEqual(
      route.buildOnboardingRoute(noMonth1, prepDone).waypoints.map((w) => w.id),
      ["pre", "day1", "week1", "finish"],
    );
  });
});
