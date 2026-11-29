import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import os from "node:os";
import path from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const demoSrcDir = path.resolve(__dirname, "../src/demo");

let tempDir = "";
let engineMod;
let seedMod;
let validateMod;
let helpersMod;
let spaceMapMod;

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
    "seed.ts",
    "validate.ts",
    "engine.ts",
    "mockAi.ts",
    "spaceMap.ts",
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
  spaceMapMod = await import(
    pathToFileURL(path.join(tempDir, "spaceMap.js")).href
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
  it("DEMO72-01: blocks replacing an existing assigned hire snapshot while allowing initial assignment for unassigned hires", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    // Publish v2 with extra required OJT-16
    const addRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildAddActivityToDraftJourney(
        prev,
        "cnt-ojt-16",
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

  it("DEMO72-06: persists intermediate OJT learning checkpoint across reload and clears it on completion", () => {
    const storage = createMemoryStorage();
    const { state: s0 } = engineMod.loadPersistedDemoState(storage);

    const cpRes = engineMod.commitDemoMutation(storage, s0, (prev) =>
      engineMod.buildSaveLearningCheckpoint(prev, {
        hireId: "hire-seoyeon",
        activityId: "act-3",
        assignedJourneyVersion: 1,
        contentId: "cnt-ojt-01",
        contentVersion: 1,
        stepIndex: 1,
        attempts: 1,
        replyBox: "요청자 회신(시뮬레이션): 목요일 15시 초안",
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
    assert.equal(appendRes.state.contents.length, 5);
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
});
