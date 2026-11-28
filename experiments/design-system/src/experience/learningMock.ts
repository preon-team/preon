import type { Activity, Assignment, LearningPort } from "./contract";

export const fixtures: ReadonlyArray<Assignment & { company: string }> = [
  {
    id: "mock-assignment-a",
    tenantId: "mock-tenant-a",
    activityId: "mock-team-collaboration",
    contentVersion: 1,
    spaceEnabled: true,
    company: "모의 기업 A",
  },
  {
    id: "mock-assignment-b",
    tenantId: "mock-tenant-b",
    activityId: "mock-team-collaboration",
    contentVersion: 1,
    spaceEnabled: false,
    company: "모의 기업 B",
  },
];

export function createLearningMock() {
  const records = new Map(
    fixtures.map(({ id }) => [
      id,
      {
        checkpointRevision: 0,
        completed: false,
        completedAt: null as string | null,
      },
    ]),
  );
  const responses = new Map<
    string,
    {
      fingerprint: string;
      result: ReturnType<LearningPort["submitAttempt"]>;
    }
  >();
  let failNextSave = false;
  let conflictNextSave = false;

  function find(assignmentId: string, activityId: string) {
    const assignment = fixtures.find(
      ({ id, activityId: activity }) =>
        id === assignmentId && activity === activityId,
    );
    if (!assignment) throw new Error("모의 활동을 찾을 수 없어요.");
    return assignment;
  }

  const port: LearningPort = {
    readActivity(assignmentId, activityId): Activity {
      const assignment = find(assignmentId, activityId);
      return {
        title: "팀의 협업 방식",
        prompt:
          "일정이 하루 밀렸어요. 관련 팀 모두가 변경 사항을 확인하려면 어디에 남기는 게 좋을까요?",
        choices: [
          { id: "shared-board", label: "공유 작업 보드" },
          { id: "private-note", label: "나만 보는 개인 메모" },
        ],
        ...records.get(assignment.id)!,
      };
    },
    submitAttempt(assignmentId, activityId, attempt, idempotencyKey) {
      const assignment = find(assignmentId, activityId);
      const record = records.get(assignment.id)!;
      const key = JSON.stringify([assignmentId, activityId, idempotencyKey]);
      const fingerprint = JSON.stringify([
        attempt.contentVersion,
        attempt.expectedRevision,
        attempt.answer,
      ]);
      const previous = responses.get(key);
      if (previous) {
        if (previous.fingerprint !== fingerprint)
          throw Object.assign(new Error("모의 409 idempotency_conflict"), {
            code: "idempotency_conflict",
          });
        return { ...previous.result };
      }
      if (conflictNextSave) {
        conflictNextSave = false;
        records.set(assignment.id, {
          ...record,
          checkpointRevision: record.checkpointRevision + 1,
        });
        throw Object.assign(new Error("모의 409 stale_version"), {
          code: "stale_version",
        });
      }
      if (
        attempt.contentVersion !== assignment.contentVersion ||
        attempt.expectedRevision !== record.checkpointRevision
      ) {
        throw Object.assign(new Error("모의 409 stale_version"), {
          code: "stale_version",
        });
      }
      if (failNextSave) {
        failNextSave = false;
        throw new Error("모의 저장 실패. 같은 답변을 다시 저장해 주세요.");
      }
      let result = record;
      if (!record.completed) {
        const completed = attempt.answer === "shared-board";
        result = {
          checkpointRevision: record.checkpointRevision + 1,
          completed,
          completedAt: completed ? new Date().toISOString() : null,
        };
        records.set(assignment.id, result);
      }
      responses.set(key, { fingerprint, result });
      return { ...result };
    },
  };

  return {
    port,
    simulateNextConflict: () => {
      conflictNextSave = true;
    },
    simulateNextSaveFailure: () => {
      failNextSave = true;
    },
  };
}
