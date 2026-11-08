export type OnboardingTourStatus = "NOT_STARTED" | "COMPLETED" | "SKIPPED";

export interface OnboardingTourResponse {
  status: OnboardingTourStatus;
  updatedAt: string | null;
}

export interface UpdateOnboardingTourInput {
  status: OnboardingTourStatus;
}
