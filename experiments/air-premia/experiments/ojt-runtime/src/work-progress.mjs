import { microsoftHandoffActor, microsoftHandoffProviders } from './microsoft-native-handoff.mjs';

const board = ['jira', 'asana', 'planner', 'dooray'];
const approval = ['naver-works-approval', 'hiworks-approval'];
const support = ['jira-service-management'];
export const progressProviders = Object.freeze({
  'OJT-05': ['outlook-mail'],
  'OJT-07': ['outlook-calendar'],
  'OJT-08': ['outlook-mail', 'outlook-calendar'],
  'OJT-09': ['outlook-mail', ...board],
  'OJT-10': ['outlook-mail', 'planner'],
  'OJT-16': [...board],
  'OJT-18': [...support, ...approval],
  'OJT-19': [...support, ...board],
  'OJT-20': [...approval],
  'OJT-21': [...approval, 'hiworks-expense'],
  'OJT-22': [...approval, 'naver-works-attendance'],
  'OJT-23': [...board, ...support],
  'OJT-27': [...board, ...support, 'outlook-mail'],
  'OJT-28': [...board, ...support],
});

const providers = new Set(Object.values(progressProviders).flat());
export const supportsWorkProgress = provider => providers.has(provider);
export const workProgressProviderAllowed = (code, provider) => progressProviders[code]?.includes(provider) === true;

export function workProgressActor(provider, input) {
  if (microsoftHandoffProviders.has(provider)) return microsoftHandoffActor(provider, input);
  if (typeof input !== 'string') return null;
  const actor = input.trim();
  if (provider === 'asana') return /^[1-9]\d{0,39}$/.test(actor) ? actor : null;
  return /^[a-zA-Z0-9][a-zA-Z0-9._@:+-]{0,253}$/.test(actor) ? actor : null;
}

export function evaluateWorkProgress(original, binding, now = Date.now()) {
  const progress = original?.metadata?.progress;
  const at = typeof progress?.occurredAt === 'number' ? progress.occurredAt : Date.parse(progress?.occurredAt);
  const observedStatus = typeof progress?.status === 'string' ? progress.status.trim().slice(0, 80) : null;
  const awaiting = (reason, invalidated = true) => ({ status: 'awaiting', reason, observedStatus, invalidated });
  if (binding.provider === 'naver-works-attendance') return awaiting('WORK_APPLICATION_REQUIRED');
  if (typeof binding.resourceId !== 'string' || original?.resourceId !== binding.resourceId ||
      typeof original.version !== 'string' || !original.version.trim() || !observedStatus) {
    return awaiting('WORK_EVIDENCE_UNVERIFIED');
  }
  const submitted = binding.provider === 'naver-works-approval' && binding.code === 'OJT-20' && progress?.status === 'pending';
  if (!submitted && progress.terminal !== true) return awaiting('WORK_STATUS_PENDING');
  if (!binding.actorId || progress.actorId !== binding.actorId) return awaiting('WORK_ACTOR_UNVERIFIED');
  if (!Number.isFinite(binding.startsAt) || !Number.isFinite(at) || at < binding.startsAt || at > now) {
    return awaiting('WORK_DATE_UNVERIFIED');
  }
  if (binding.code === 'OJT-21' && progress.resubmitted !== true) return awaiting('WORK_RESUBMISSION_UNVERIFIED');
  return { status: 'received', original, occurredAt: at, version: original.version, observedStatus };
}
