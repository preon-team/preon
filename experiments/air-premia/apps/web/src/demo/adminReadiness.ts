import type { AuditEvent, DemoState, HireDocument, SyntheticHire } from "./contracts";
import { adminSite, hireArrival } from "./adminOperations";
import { isHireAssigned, reviewStatusLabel, type OperationalScheduleItem } from "./helpers";

export function documentWork(doc: HireDocument) {
  const employee = doc.reviewStatus === "not_submitted" || doc.reviewStatus === "changes_requested";
  return {
    employee,
    label: doc.reviewStatus === "changes_requested" ? "입사자 재제출 대기" : reviewStatusLabel(doc.reviewStatus),
    href: "/admin/documents?" + new URLSearchParams({ document: doc.id, status: doc.reviewStatus }),
  };
}

export function hireReadiness(state: DemoState, hire: SyntheticHire) {
  const docs = state.documents.filter((doc) => doc.hireId === hire.id && doc.required);
  const pending = docs.filter((doc) => doc.reviewStatus !== "approved");
  const first = pending.find((doc) => !documentWork(doc).employee) ?? pending[0];
  const notice = state.adminOperations?.hires?.[hire.id]?.notice;
  const assigned = isHireAssigned(hire);
  return [
    { label: "필수 서류", status: first ? documentWork(first).label + " · " + pending.length + "건" : docs.length ? "승인 완료" : "필수 서류 없음",
      done: !first, href: first && documentWork(first).href },
    { label: "입사 준비", status: notice?.status === "pending" ? "변경 안내 대기" : hire.preboardingFinished ? "준비 완료" : "입사자 확인 대기",
      done: notice?.status !== "pending" && hire.preboardingFinished, href: "/admin/hires?" + new URLSearchParams({ hire: hire.id, task: "notice" }) },
    { label: "교육 배정", status: assigned ? "배정 v" + hire.assignedJourneyVersion : "프로그램 미배정", done: assigned,
      href: "/admin/hires?" + new URLSearchParams({ hire: hire.id, task: "assignment" }) },
  ];
}

export function arrivalSource(state: DemoState, hire: SyntheticHire) {
  const operation = state.adminOperations?.hires?.[hire.id];
  const worksite = adminSite(state).worksites.find((site) => site.id === operation?.siteId);
  return {
    location: hireArrival(state, hire).location,
    source: operation?.arrivalOverride?.location ? "입사자별 지정" : worksite?.location ? "근무지 기본값" :
      state.preboardingConfig.firstDayLocationsByDepartment?.some((entry) => entry.department === hire.department && entry.location)
        ? "소속별 안내" : "공통 기본값",
    href: operation?.arrivalOverride?.location ? undefined : worksite?.location ? "/admin/settings?tab=service" : "/admin/preboarding",
  };
}

export function documentHistory(events: AuditEvent[], doc: HireDocument) {
  return events.filter((event) => event.adminContext?.documentId === doc.id);
}

export function elapsedAdminMinutes(start: string, end: string) {
  const parse = (value: string) => {
    const iso = value.replace(" ", "T");
    return Date.parse(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/.test(iso) ? iso + "+09:00" : iso);
  };
  const minutes = (parse(end) - parse(start)) / 60_000;
  return Number.isFinite(minutes) && minutes >= 0 ? Math.round(minutes) : null;
}

export function findAdminScheduleConflicts(items: OperationalScheduleItem[], selected: OperationalScheduleItem,
  proposed: { date: string; owner: string; location: string; time?: string } = { date: selected.dateIso, owner: selected.meta.ownerName, location: selected.meta.locationLabel },
  attendeeIds = selected.attendees.map(({ hire }) => hire.id)) {
  const minutes = (time: string) => {
    const [hour = 0, minute = 0] = time.split(":").map(Number);
    return hour * 60 + minute;
  };
  const start = minutes(proposed.time || selected.meta.startTime);
  const people = (owner: string) => owner.split(/·|,|\//).map((name) => name.trim()).filter(Boolean);
  const assigned = new Set(people(proposed.owner));
  return items.flatMap((item) => {
    const nextStart = minutes(item.meta.startTime);
    if (item.id === selected.id || item.dateIso !== proposed.date ||
      nextStart >= start + selected.meta.durationMinutes || start >= nextStart + item.meta.durationMinutes) return [];
    const reasons = [
      proposed.location.trim() && item.meta.locationLabel === proposed.location && item.meta.deliveryMode !== "online" &&
        selected.meta.deliveryMode !== "online" ? "장소" : "",
      people(item.meta.ownerName).some((person) => assigned.has(person)) ? "담당자" : "",
      item.attendees.some(({ hire }) => attendeeIds.includes(hire.id)) ? "참석자" : "",
    ].filter(Boolean);
    return reasons.length ? [{ item, reasons }] : [];
  });
}
