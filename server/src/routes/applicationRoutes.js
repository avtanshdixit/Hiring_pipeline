import express from "express";
import { Application } from "../models/Application.js";
import { JobOpening } from "../models/JobOpening.js";
import { TimelineEvent } from "../models/TimelineEvent.js";
import { APPLICATION_SOURCES, ROLES } from "../constants/pipeline.js";
import {
  requireAuth,
  requireRecruiter,
  requireApplicationAccess,
} from "../middleware/auth.js";
import {
  recordTimelineEvent,
  validateAndApplyAdvance,
  validateAndApplyReject,
  validateAndApplyReinstate,
} from "../services/pipelineService.js";

const router = express.Router();

// List applications inside a specific job opening
router.get("/opening/:openingId", requireAuth, async (req, res, next) => {
  try {
    const opening = await JobOpening.findById(req.params.openingId).lean();
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }

    const filter = { openingId: opening._id };
    if (req.user.role === ROLES.INTERVIEWER) {
      filter.assignedInterviewers = req.user._id;
    }

    const applications = await Application.find(filter)
      .populate("openingId", "title department status isArchived")
      .populate("assignedInterviewers", "name email role")
      .sort({ createdAt: -1 })
      .lean();

    res.json({ opening, applications });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid opening ID." });
    }
    next(err);
  }
});

// Get single application (enforces recruiter vs assigned interviewer access)
router.get(
  "/:id",
  requireAuth,
  requireApplicationAccess,
  async (req, res, next) => {
    try {
      const appDoc = await Application.findById(req.application._id)
        .populate("openingId", "title department status isArchived")
        .populate("assignedInterviewers", "name email role")
        .lean();

      res.json({ application: appDoc });
    } catch (err) {
      next(err);
    }
  }
);

// Create application inside a job opening (recruiter only)
router.post("/", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const openingId = req.body.openingId;
    const candidateName = (req.body.candidateName || "").trim();
    const email = (req.body.email || "").trim().toLowerCase();
    const source = req.body.source || "Job Board";
    const notes = (req.body.notes || "").trim();
    const interviewScheduledAt = req.body.interviewScheduledAt
      ? new Date(req.body.interviewScheduledAt)
      : null;

    if (!openingId || !candidateName || !email) {
      return res.status(400).json({
        error: "openingId, candidateName, and email are required.",
      });
    }

    if (!APPLICATION_SOURCES.includes(source)) {
      return res.status(400).json({
        error: `Invalid source. Allowed values: ${APPLICATION_SOURCES.join(", ")}`,
      });
    }

    const opening = await JobOpening.findById(openingId).lean();
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }

    const now = new Date();
    const application = await Application.create({
      openingId: opening._id,
      candidateName,
      email,
      source,
      notes,
      stage: "Applied",
      rejectedFromStage: null,
      assignedInterviewers: [],
      stageEnteredAt: now,
      dismissedForStageEnteredAt: null,
      interviewScheduledAt,
      createdBy: req.user._id,
    });

    await recordTimelineEvent({
      applicationId: application._id,
      type: "APPLICATION_CREATED",
      fromStage: null,
      toStage: "Applied",
      actorId: req.user._id,
      comment: `Application created for '${opening.title}' via ${source}.`,
      createdAt: now,
    });

    const populated = await Application.findById(application._id)
      .populate("openingId", "title department status isArchived")
      .lean();

    res.status(201).json({ application: populated });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid openingId format." });
    }
    next(err);
  }
});

// Edit application details (recruiter only)
router.patch("/:id", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ error: "Application not found." });
    }

    if (req.body.candidateName !== undefined) {
      const name = String(req.body.candidateName).trim();
      if (!name) {
        return res.status(400).json({ error: "candidateName cannot be empty." });
      }
      application.candidateName = name;
    }

    if (req.body.email !== undefined) {
      const email = String(req.body.email).trim().toLowerCase();
      if (!email) {
        return res.status(400).json({ error: "email cannot be empty." });
      }
      application.email = email;
    }

    if (req.body.source !== undefined) {
      if (!APPLICATION_SOURCES.includes(req.body.source)) {
        return res.status(400).json({
          error: `Invalid source. Allowed values: ${APPLICATION_SOURCES.join(", ")}`,
        });
      }
      application.source = req.body.source;
    }

    if (req.body.notes !== undefined) {
      application.notes = String(req.body.notes).trim();
    }

    if (req.body.interviewScheduledAt !== undefined) {
      application.interviewScheduledAt = req.body.interviewScheduledAt
        ? new Date(req.body.interviewScheduledAt)
        : null;
    }

    await application.save();

    const populated = await Application.findById(application._id)
      .populate("openingId", "title department status isArchived")
      .populate("assignedInterviewers", "name email role")
      .lean();

    res.json({ application: populated });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid application ID." });
    }
    next(err);
  }
});

// Advance one stage at a time (recruiter only)
router.post(
  "/:id/advance",
  requireAuth,
  requireRecruiter,
  async (req, res, next) => {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) {
        return res.status(404).json({ error: "Application not found." });
      }

      const result = validateAndApplyAdvance(
        application,
        req.body?.targetStage || null
      );

      if (!result.ok) {
        return res.status(result.status).json({ error: result.reason });
      }

      await application.save();

      await recordTimelineEvent({
        applicationId: application._id,
        type: "STAGE_CHANGED",
        fromStage: result.fromStage,
        toStage: result.toStage,
        actorId: req.user._id,
        comment: result.comment,
        createdAt: result.createdAt,
      });

      const populated = await Application.findById(application._id)
        .populate("openingId", "title department status isArchived")
        .populate("assignedInterviewers", "name email role")
        .lean();

      res.json({ application: populated });
    } catch (err) {
      if (err.name === "CastError") {
        return res.status(400).json({ error: "Invalid application ID." });
      }
      next(err);
    }
  }
);

// Reject from any active stage (recruiter only)
router.post(
  "/:id/reject",
  requireAuth,
  requireRecruiter,
  async (req, res, next) => {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) {
        return res.status(404).json({ error: "Application not found." });
      }

      const result = validateAndApplyReject(
        application,
        (req.body?.reason || "").trim()
      );

      if (!result.ok) {
        return res.status(result.status).json({ error: result.reason });
      }

      await application.save();

      await recordTimelineEvent({
        applicationId: application._id,
        type: "APPLICATION_REJECTED",
        fromStage: result.fromStage,
        toStage: result.toStage,
        actorId: req.user._id,
        comment: result.comment,
        createdAt: result.createdAt,
      });

      const populated = await Application.findById(application._id)
        .populate("openingId", "title department status isArchived")
        .populate("assignedInterviewers", "name email role")
        .lean();

      res.json({ application: populated });
    } catch (err) {
      if (err.name === "CastError") {
        return res.status(400).json({ error: "Invalid application ID." });
      }
      next(err);
    }
  }
);

// Reinstate a rejected application to its exact prior stage (recruiter only)
router.post(
  "/:id/reinstate",
  requireAuth,
  requireRecruiter,
  async (req, res, next) => {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) {
        return res.status(404).json({ error: "Application not found." });
      }

      const result = validateAndApplyReinstate(
        application,
        (req.body?.reason || "").trim()
      );

      if (!result.ok) {
        return res.status(result.status).json({ error: result.reason });
      }

      await application.save();

      await recordTimelineEvent({
        applicationId: application._id,
        type: "APPLICATION_REINSTATED",
        fromStage: result.fromStage,
        toStage: result.toStage,
        actorId: req.user._id,
        comment: result.comment,
        createdAt: result.createdAt,
      });

      const populated = await Application.findById(application._id)
        .populate("openingId", "title department status isArchived")
        .populate("assignedInterviewers", "name email role")
        .lean();

      res.json({ application: populated });
    } catch (err) {
      if (err.name === "CastError") {
        return res.status(400).json({ error: "Invalid application ID." });
      }
      next(err);
    }
  }
);

// Read immutable timeline for an application (recruiter or assigned interviewer)
router.get(
  "/:id/timeline",
  requireAuth,
  requireApplicationAccess,
  async (req, res, next) => {
    try {
      const events = await TimelineEvent.find({
        applicationId: req.application._id,
      })
        .populate("actorId", "name email role")
        .sort({ createdAt: 1 })
        .lean();

      res.json({ timeline: events });
    } catch (err) {
      next(err);
    }
  }
);

export default router;