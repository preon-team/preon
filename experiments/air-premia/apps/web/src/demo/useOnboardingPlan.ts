import { useMemo } from "react";
import type { DemoState, SyntheticHire } from "./contracts";
import { buildOnboardingPlan } from "./onboarding-plan";

export function useOnboardingPlan(state: DemoState, hire: SyntheticHire) {
  return useMemo(() => buildOnboardingPlan(state, hire), [state, hire]);
}
