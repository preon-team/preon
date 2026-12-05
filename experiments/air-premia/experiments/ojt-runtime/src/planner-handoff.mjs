import { createMicrosoftWorkspace, microsoftWorkspaceResource } from './microsoft-workspace.mjs';

const hasText = value => typeof value === 'string' && Boolean(value.trim());
const validDateTime = value => typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) &&
  Number.isFinite(Date.parse(value));

function freezeSnapshot(value) {
  if (value && typeof value === 'object') {
    for (const child of Object.values(value)) freezeSnapshot(child);
    Object.freeze(value);
  }
  return value;
}

function result(status, reason, resourceId, original = null, evidence = null) {
  return freezeSnapshot({ status, reason, resourceId, version: original?.version ?? null, evidence, original });
}

export function createPlannerHandoff({ fetchImpl = fetch } = {}) {
  const workspace = createMicrosoftWorkspace({ fetchImpl });

  async function check(token, requestedId, { actorId } = {}) {
    let resourceId;
    try {
      resourceId = microsoftWorkspaceResource('planner', requestedId);
    } catch {
      return result('held', 'MICROSOFT_RESOURCE', null);
    }
    if (!hasText(actorId)) return result('held', 'PLANNER_ACTOR_REQUIRED', resourceId);
    if (!hasText(token)) return result('held', 'PLANNER_TOKEN_REQUIRED', resourceId);

    let original;
    try {
      original = await workspace.read('planner', token, resourceId);
    } catch (error) {
      const code = error?.code;
      const known = typeof code === 'string' &&
        (code === 'VERSION_CHANGED' || /^MICROSOFT_(?:HTTP_\d{3}|EVIDENCE|FORMAT|SCOPE)$/.test(code));
      return result('held', known ? code : 'PLANNER_READ_FAILED', resourceId);
    }

    const { record, taskETag, detailsETag } = original.metadata;
    const { assignedTo, checklist, completedDateTime, percentComplete } = record;
    const completedById = hasText(record.completedBy?.user?.id) ? record.completedBy.user.id : null;
    const evidence = {
      actorId, completedById, completedDateTime: completedDateTime ?? null,
      percentComplete: percentComplete ?? null, assignedTo, checklist,
      taskETag: taskETag ?? null, detailsETag: detailsETag ?? null,
    };
    const withEvidence = (status, reason) => result(status, reason, resourceId, original, evidence);

    if (!assignedTo.includes(actorId)) return withEvidence('held', 'PLANNER_ASSIGNEE_MISMATCH');
    if (!Number.isInteger(percentComplete) || percentComplete < 0 || percentComplete > 100) {
      return withEvidence('held', 'PLANNER_PROGRESS_INVALID');
    }
    if (percentComplete < 100) return withEvidence('awaiting', 'PLANNER_TASK_INCOMPLETE');
    if (!completedById) return withEvidence('held', 'PLANNER_COMPLETER_MISSING');
    if (completedById !== actorId) return withEvidence('held', 'PLANNER_COMPLETER_MISMATCH');
    if (!validDateTime(completedDateTime)) return withEvidence('held', 'PLANNER_COMPLETION_TIME_INVALID');
    if (Number.isInteger(record.checklistItemCount) && record.checklistItemCount !== checklist.length) {
      return withEvidence('held', 'PLANNER_CHECKLIST_UNVERIFIED');
    }
    if (record.activeChecklistItemCount > 0 || checklist.some(item => item.checked !== true)) {
      return withEvidence('held', 'PLANNER_CHECKLIST_INCOMPLETE');
    }
    return withEvidence('received', null);
  }

  return { check };
}
