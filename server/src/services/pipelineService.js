import {
  PIPELINE_STAGES,
  REJECTED_STAGE,
  getNextStage,
} from "../constants/pipeline.js";
import { TimelineEvent } from "../models/TimelineEvent.js";

export async function recordTimelineEvent({
  applicationId,
  type,
  fromStage = null,
  toStage = null,
  actorId,
  comment = "",
  createdAt = new Date(),
}) {
  return TimelineEvent.create({
    applicationId,
    type,
    fromStage,
    toStage,
    actorId,
    comment,
    createdAt,
  });
}

export function validateAndApplyAdvance(application, targetStage = null) {
  if (application.stage === REJECTED_STAGE) {
    return {
      ok: false,
      status: 400,
      reason:
        "Rejected applications cannot be advanced directly. Reinstate the application to its previous stage first.",
    };
  }

  if (application.stage === "Hired") {
    return {
      ok: false,
      status: 400,
      reason: "Application is already at the final stage (Hired).",
    };
  }

  const expectedNext = getNextStage(application.stage);

  if (targetStage) {
    if (!PIPELINE_STAGES.includes(targetStage)) {
      return {
        ok: false,
        status: 400,
        reason: `Invalid target stage '${targetStage}'.`,
      };
    }

    const currentIdx = PIPELINE_STAGES.indexOf(application.stage);
    const targetIdx = PIPELINE_STAGES.indexOf(targetStage);

    if (targetIdx > currentIdx + 1) {
      return {
        ok: false,
        status: 400,
        reason: `Cannot skip stages from '${application.stage}' to '${targetStage}'. Candidates must advance one stage at a time ('${expectedNext}' is next).`,
      };
    }

    if (targetIdx < currentIdx) {
      return {
        ok: false,
        status: 400,
        reason: `Cannot move backward from '${application.stage}' to '${targetStage}'.`,
      };
    }

    if (targetIdx === currentIdx) {
      return {
        ok: false,
        status: 400,
        reason: `Application is already in stage '${application.stage}'.`,
      };
    }
  }

  const now = new Date();
  const fromStage = application.stage;
  const toStage = expectedNext;

  application.stage = toStage;
  application.stageEnteredAt = now;
  application.dismissedForStageEnteredAt = null;
  if (toStage === "Hired") {
    application.hiredAt = now;
  }

  return {
    ok: true,
    fromStage,
    toStage,
    comment: `Stage advanced from ${fromStage} to ${toStage}.`,
    createdAt: now,
  };
}

export function validateAndApplyReject(application, reasonNote = "") {
  if (application.stage === REJECTED_STAGE) {
    return {
      ok: false,
      status: 400,
      reason: "Application is already marked as Rejected.",
    };
  }

  if (application.stage === "Hired") {
    return {
      ok: false,
      status: 400,
      reason: "Cannot reject an application that is already Hired.",
    };
  }

  const now = new Date();
  const fromStage = application.stage;

  application.rejectedFromStage = fromStage;
  application.stage = REJECTED_STAGE;
  application.stageEnteredAt = now;
  application.dismissedForStageEnteredAt = null;

  return {
    ok: true,
    fromStage,
    toStage: REJECTED_STAGE,
    comment: reasonNote
      ? `Rejected from ${fromStage}: ${reasonNote}`
      : `Rejected from ${fromStage}.`,
    createdAt: now,
  };
}

export function validateAndApplyReinstate(application, note = "") {
  if (application.stage !== REJECTED_STAGE) {
    return {
      ok: false,
      status: 400,
      reason: `Only Rejected applications can be reinstated. Current stage is '${application.stage}'.`,
    };
  }

  if (!application.rejectedFromStage) {
    return {
      ok: false,
      status: 400,
      reason: "Cannot reinstate because no prior rejection stage was recorded.",
    };
  }

  const now = new Date();
  const targetStage = application.rejectedFromStage;

  application.stage = targetStage;
  application.rejectedFromStage = null;
  application.stageEnteredAt = now;
  application.dismissedForStageEnteredAt = null;

  return {
    ok: true,
    fromStage: REJECTED_STAGE,
    toStage: targetStage,
    comment: note
      ? `Reinstated to ${targetStage}: ${note}`
      : `Reinstated to ${targetStage} (exact stage before rejection).`,
    createdAt: now,
  };
}