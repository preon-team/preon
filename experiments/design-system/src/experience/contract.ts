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
export interface LearningPort {
  readActivity(assignmentId: string, activityId: string): Activity;
  submitAttempt(
    assignmentId: string,
    activityId: string,
    attempt: Attempt,
    idempotencyKey: string,
  ): Pick<Activity, "checkpointRevision" | "completed" | "completedAt">;
}
