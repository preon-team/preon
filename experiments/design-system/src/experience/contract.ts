export type Answer = "shared-board" | "private-note";

export type Assignment = {
  id: string;
  tenantId: string;
  activityId: string;
  contentVersion: number;
  spaceEnabled: boolean;
};

export type Activity = {
  title: string;
  prompt: string;
  choices: ReadonlyArray<{ id: Answer; label: string }>;
  checkpointRevision: number;
  completed: boolean;
  completedAt: string | null;
};

export type Attempt = {
  contentVersion: number;
  expectedRevision: number;
  answer: Answer;
};

// The preview consumes this port. A future approved integration can supply
// a different adapter without importing a transport into UI components.
// 이 실험은 assignmentId를 기업마다 전역 유일한 합성 ID로 생성한다.
// 실제 어댑터는 인증된 주체와 서버가 검증한 기업 문맥을 매 요청에 적용해야 한다.
export interface LearningPort {
  readActivity(assignmentId: string, activityId: string): Activity;
  submitAttempt(
    assignmentId: string,
    activityId: string,
    attempt: Attempt,
    idempotencyKey: string,
  ): Pick<Activity, "checkpointRevision" | "completed" | "completedAt">;
}
