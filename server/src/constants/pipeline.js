export const ROLES = {
  RECRUITER: "recruiter",
  INTERVIEWER: "interviewer",
};

export const PIPELINE_STAGES = [
  "Applied",
  "Screening",
  "Interview",
  "Offer",
  "Hired",
];

export const REJECTED_STAGE = "Rejected";

export const ALL_STAGES = [...PIPELINE_STAGES, REJECTED_STAGE];

export const APPLICATION_SOURCES = [
  "Referral",
  "LinkedIn",
  "Job Board",
  "Careers Page",
  "Agency",
  "Other",
];

export const OPENING_STATUSES = ["Open", "Closed", "Draft"];

export function getNextStage(currentStage) {
  const idx = PIPELINE_STAGES.indexOf(currentStage);
  if (idx === -1 || idx >= PIPELINE_STAGES.length - 1) {
    return null;
  }
  return PIPELINE_STAGES[idx + 1];
}