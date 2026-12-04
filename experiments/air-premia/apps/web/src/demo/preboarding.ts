import type { HireDocument, SyntheticHire } from "./contracts";

/** Read-only projection: confirmation never implies document approval or learning completion. */
export function preboardingReadiness(hire: SyntheticHire, documents: readonly HireDocument[]) {
  const docs = documents.filter((doc) => doc.hireId === hire.id);
  const count = (items: readonly HireDocument[]) => ({
    missing: items.filter((doc) => doc.reviewStatus === "not_submitted").length,
    pending: items.filter((doc) => doc.reviewStatus === "pending_review").length,
    correction: items.filter((doc) => doc.reviewStatus === "changes_requested" || doc.reviewStatus === "scan_failed").length,
    approved: items.filter((doc) => doc.reviewStatus === "approved").length,
    total: items.length,
  });
  const confirmed = new Set(hire.preboardingCompletedSteps.filter((step) => Number.isInteger(step) && step >= 0 && step < 6)).size;
  return { confirmed, required: count(docs.filter((doc) => doc.required && doc.category === "core")),
    conditional: count(docs.filter((doc) => !(doc.required && doc.category === "core"))),
    kitSelected: hire.welcomeKitChoice !== "none" };
}
export function preboardingResumeStep(hire: SyntheticHire): number {
  const firstUnconfirmed = [0, 1, 2, 3, 4, 5].find((step) => !hire.preboardingCompletedSteps.includes(step)) ?? 5;
  return Math.min(firstUnconfirmed, hire.offerAccepted ? 5 : 1);
}
export const welcomeKitDescription = "노트, 러기지 태그, 사원증 스트랩과 환영 카드를 담았어요. 수령 방법을 선택해 주세요.";
export function giftDescription(value: string): string {
  return /텀블러|예시|시연/.test(value) ? welcomeKitDescription : value;
}
/** Presentation only; persisted originals remain intact. */
export function preboardingCopy(value: string): string {
  return value.replace(/테스트용|시연용|가상 데이터|프로토타입|모의|예시|Mock|Demo/gi, "").replace(/\s{2,}/g, " ").trim();
}
