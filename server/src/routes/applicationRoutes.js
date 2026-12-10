import express from "express";
import mongoose from "mongoose";
import { Application } from "../models/Application.js";
import { JobOpening } from "../models/JobOpening.js";
import { TimelineEvent } from "../models/TimelineEvent.js";
import { User } from "../models/User.js";
import { APPLICATION_SOURCES, ROLES, ALL_STAGES,PIPELINE_STAGES } from "../constants/pipeline.js";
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

// Server-side search, filter, sort, and pagination across all visible applications (Goal 6)
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const {
      search = "",
      openingId = "",
      stage = "",
      source = "",
      sortBy = "appliedDate",
      sortDir = "desc",
      includeArchived = "false",
    } = req.query;

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const query = {};

    // Role scoping (Goal 1 & Goal 6)
    if (req.user.role === ROLES.INTERVIEWER) {
      query.assignedInterviewers = req.user._id;
    }

    // Exclude archived openings by default unless explicitly requested
    if (includeArchived !== "true") {
      const activeOpenings = await JobOpening.find({ isArchived: false })
        .select("_id")
        .lean();
      const activeIds = activeOpenings.map((o) => o._id);

      if (openingId) {
        if (!mongoose.Types.ObjectId.isValid(openingId)) {
          return res.status(400).json({ error: "Invalid openingId filter." });
        }
        const matchesActive = activeIds.some((id) => id.toString() === openingId);
        query.openingId = matchesActive ? openingId : { $in: [] };
      } else {
        query.openingId = { $in: activeIds };
      }
    } else if (openingId) {
      if (!mongoose.Types.ObjectId.isValid(openingId)) {
        return res.status(400).json({ error: "Invalid openingId filter." });
      }
      query.openingId = openingId;
    }

    // Stage filter
    if (stage) {
      if (!ALL_STAGES.includes(stage)) {
        return res.status(400).json({ error: `Invalid stage '${stage}'.` });
      }
      query.stage = stage;
    }

    // Source filter
    if (source) {
      if (!APPLICATION_SOURCES.includes(source)) {
        return res.status(400).json({ error: `Invalid source '${source}'.` });
      }
      query.source = source;
    }

    // Text search on candidateName and email
    const trimmedSearch = String(search).trim();
    if (trimmedSearch) {
      const escaped = trimmedSearch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      query.$or = [{ candidateName: regex }, { email: regex }];
    }

    // Sorting: appliedDate (createdAt), stage, or lastUpdate (updatedAt)
    const dir = sortDir === "asc" ? 1 : -1;

    if (sortBy === "stage") {
      // Custom logical stage order using aggregation
      const matchStage = { ...query };
      if (typeof matchStage.openingId === "string") {
        matchStage.openingId = new mongoose.Types.ObjectId(matchStage.openingId);
      }

      const stageOrder = [...PIPELINE_STAGES, "Rejected"];
      const [total, rawItems] = await Promise.all([
        Application.countDocuments(query),
        Application.aggregate([
          { $match: matchStage },
          {
            $addFields: {
              stageRank: { $indexOfArray: [stageOrder, "$stage"] },
            },
          },
          { $sort: { stageRank: dir, createdAt: -1 } },
          { $skip: skip },
          { $limit: limit },
        ]),
      ]);

      const populatedItems = await Application.populate(rawItems, [
        { path: "openingId", select: "title department status isArchived" },
        { path: "assignedInterviewers", select: "name email role" },
      ]);

      return res.json({
        items: populatedItems,
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      });
    }

    const sortFieldMap = {
      appliedDate: "createdAt",
      lastUpdate: "updatedAt",
    };
    const mongoSortField = sortFieldMap[sortBy] || "createdAt";

    const [total, items] = await Promise.all([
      Application.countDocuments(query),
      Application.find(query)
        .populate("openingId", "title department status isArchived")
        .populate("assignedInterviewers", "name email role")
        .sort({ [mongoSortField]: dir, _id: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    res.json({
      items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  } catch (err) {
    next(err);
  }
});

// Unified list of every application the logged-in interviewer is on the panel for
router.get("/my-panel", requireAuth, async (req, res, next) => {
  try {
    const filter =
      req.user.role === ROLES.INTERVIEWER
        ? { assignedInterviewers: req.user._id }
        : { "assignedInterviewers.0": { $exists: true } };

    const applications = await Application.find(filter)
      .populate("openingId", "title department status isArchived")
      .populate("assignedInterviewers", "name email role")
      .sort({ updatedAt: -1 })
      .lean();

    res.json({ applications });
  } catch (err) {
    next(err);
  }
});

// Replace/set interview panel on an application (recruiter only; validates role === "interviewer")
router.put("/:id/panel", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const application = await Application.findById(req.params.id);
    if (!application) {
      return res.status(404).json({ error: "Application not found." });
    }

    const rawIds = Array.isArray(req.body.interviewerIds)
      ? req.body.interviewerIds
      : null;

    if (!rawIds) {
      return res.status(400).json({
        error: "interviewerIds must be an array of user IDs.",
      });
    }

    // Deduplicate IDs
    const uniqueIds = [...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean))];

    if (uniqueIds.length > 0) {
      const users = await User.find({ _id: { $in: uniqueIds } })
        .select("_id name email role")
        .lean();

      if (users.length !== uniqueIds.length) {
        return res.status(400).json({
          error: "One or more selected user IDs do not exist.",
        });
      }

      const nonInterviewers = users.filter((u) => u.role !== ROLES.INTERVIEWER);
      if (nonInterviewers.length > 0) {
        return res.status(400).json({
          error: `Only users with the 'interviewer' role can be assigned to a panel. Invalid user(s): ${nonInterviewers
            .map((u) => u.email)
            .join(", ")}`,
        });
      }
    }

    application.assignedInterviewers = uniqueIds;
    await application.save();

    const populated = await Application.findById(application._id)
      .populate("openingId", "title department status isArchived")
      .populate("assignedInterviewers", "name email role")
      .lean();

    res.json({ application: populated });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid application or user ID format." });
    }
    next(err);
  }
});

// Leave interview feedback on an assigned application (appends immutable timeline event)
router.post(
  "/:id/feedback",
  requireAuth,
  requireApplicationAccess,
  async (req, res, next) => {
    try {
      const comment = (req.body.comment || "").trim();
      if (!comment) {
        return res.status(400).json({
          error: "Feedback comment cannot be empty.",
        });
      }

      const event = await recordTimelineEvent({
        applicationId: req.application._id,
        type: "INTERVIEWER_FEEDBACK",
        fromStage: null,
        toStage: null,
        actorId: req.user._id,
        comment,
        createdAt: new Date(),
      });

      const populatedEvent = await TimelineEvent.findById(event._id)
        .populate("actorId", "name email role")
        .lean();

      res.status(201).json({ event: populatedEvent });
    } catch (err) {
      next(err);
    }
  }
);

function escapeCsvCell(value) {
  if (value === null || value === undefined) return "";
  const str = String(value);
  // Prevent CSV formula injection and escape quotes/commas/newlines
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (/[",\r\n]/.test(sanitized)) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

// Export snapshot of every open application and its current stage as CSV (Goal 7)
router.get(
  "/export.csv",
  requireAuth,
  requireRecruiter,
  async (req, res, next) => {
    try {
      const activeOpenings = await JobOpening.find({
        isArchived: false,
        status: "Open",
      })
        .select("_id")
        .lean();

      const activeOpeningIds = activeOpenings.map((o) => o._id);

      const openApplications = await Application.find({
        openingId: { $in: activeOpeningIds },
        stage: { $nin: ["Hired", "Rejected"] },
      })
        .populate("openingId", "title department")
        .populate("assignedInterviewers", "name")
        .sort({ createdAt: -1 })
        .lean();

      const headers = [
        "Application ID",
        "Candidate Name",
        "Email",
        "Job Opening",
        "Department",
        "Current Stage",
        "Source",
        "Assigned Interviewers",
        "Applied Date",
        "Stage Entered Date",
        "Days In Current Stage",
      ];

      const now = Date.now();
      const rows = openApplications.map((app) => {
        const interviewers = (app.assignedInterviewers || [])
          .map((u) => u.name)
          .join("; ");
        const daysInStage = Math.floor(
          (now - new Date(app.stageEnteredAt).getTime()) / (1000 * 60 * 60 * 24)
        );

        return [
          app._id.toString(),
          app.candidateName,
          app.email,
          app.openingId?.title || "",
          app.openingId?.department || "",
          app.stage,
          app.source,
          interviewers,
          new Date(app.createdAt).toISOString().split("T")[0],
          new Date(app.stageEnteredAt).toISOString().split("T")[0],
          daysInStage,
        ]
          .map(escapeCsvCell)
          .join(",");
      });

      const csvContent = [headers.join(","), ...rows].join("\r\n");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="pipeline-snapshot-${
          new Date().toISOString().split("T")[0]
        }.csv"`
      );
      res.status(200).send(csvContent);
    } catch (err) {
      next(err);
    }
  }
);

// Bulk advance or bulk reject selected applications with per-candidate report (Goal 7)
router.post("/bulk", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const action = req.body.action;
    const rawIds = Array.isArray(req.body.applicationIds)
      ? req.body.applicationIds
      : null;
    const reason = (req.body.reason || "").trim();

    if (!["advance", "reject"].includes(action)) {
      return res.status(400).json({
        error: "Invalid action. Allowed values: 'advance' or 'reject'.",
      });
    }

    if (!rawIds || rawIds.length === 0) {
      return res.status(400).json({
        error: "applicationIds must be a non-empty array.",
      });
    }

    const uniqueIds = [
      ...new Set(rawIds.map((id) => String(id).trim()).filter(Boolean)),
    ];

    const results = [];

    for (const id of uniqueIds) {
      if (!mongoose.Types.ObjectId.isValid(id)) {
        results.push({
          applicationId: id,
          candidateName: null,
          status: "refused",
          reason: "Invalid application ID format.",
        });
        continue;
      }

      const application = await Application.findById(id);
      if (!application) {
        results.push({
          applicationId: id,
          candidateName: null,
          status: "refused",
          reason: "Application not found.",
        });
        continue;
      }

      if (action === "advance") {
        const outcome = validateAndApplyAdvance(application, null);
        if (!outcome.ok) {
          results.push({
            applicationId: application._id.toString(),
            candidateName: application.candidateName,
            currentStage: application.stage,
            status: "refused",
            reason: outcome.reason,
          });
          continue;
        }

        await application.save();
        await recordTimelineEvent({
          applicationId: application._id,
          type: "STAGE_CHANGED",
          fromStage: outcome.fromStage,
          toStage: outcome.toStage,
          actorId: req.user._id,
          comment: `Bulk advance: ${outcome.fromStage} to ${outcome.toStage}.`,
          createdAt: outcome.createdAt,
        });

        results.push({
          applicationId: application._id.toString(),
          candidateName: application.candidateName,
          fromStage: outcome.fromStage,
          toStage: outcome.toStage,
          status: "succeeded",
        });
      } else {
        const outcome = validateAndApplyReject(application, reason);
        if (!outcome.ok) {
          results.push({
            applicationId: application._id.toString(),
            candidateName: application.candidateName,
            currentStage: application.stage,
            status: "refused",
            reason: outcome.reason,
          });
          continue;
        }

        await application.save();
        await recordTimelineEvent({
          applicationId: application._id,
          type: "APPLICATION_REJECTED",
          fromStage: outcome.fromStage,
          toStage: outcome.toStage,
          actorId: req.user._id,
          comment: reason
            ? `Bulk reject from ${outcome.fromStage}: ${reason}`
            : `Bulk reject from ${outcome.fromStage}.`,
          createdAt: outcome.createdAt,
        });

        results.push({
          applicationId: application._id.toString(),
          candidateName: application.candidateName,
          fromStage: outcome.fromStage,
          toStage: outcome.toStage,
          status: "succeeded",
        });
      }
    }

    const succeededCount = results.filter((r) => r.status === "succeeded").length;
    const refusedCount = results.length - succeededCount;

    res.json({
      action,
      summary: {
        total: results.length,
        succeeded: succeededCount,
        refused: refusedCount,
      },
      results,
    });
  } catch (err) {
    next(err);
  }
});

const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

// List applications stalled in their current stage for >10 days and not dismissed for that stage entry (Goal 10)
router.get("/stalled", requireAuth, async (req, res, next) => {
  try {
    const cutoff = new Date(Date.now() - TEN_DAYS_MS);

    const activeOpenings = await JobOpening.find({ isArchived: false })
      .select("_id")
      .lean();
    const activeOpeningIds = activeOpenings.map((o) => o._id);

    const filter = {
      openingId: { $in: activeOpeningIds },
      stage: { $nin: ["Hired", "Rejected"] },
      stageEnteredAt: { $lt: cutoff },
      $expr: {
        $ne: ["$dismissedForStageEnteredAt", "$stageEnteredAt"],
      },
    };

    if (req.user.role === ROLES.INTERVIEWER) {
      filter.assignedInterviewers = req.user._id;
    }

    const stalledApps = await Application.find(filter)
      .populate("openingId", "title department status")
      .populate("assignedInterviewers", "name email role")
      .sort({ stageEnteredAt: 1 })
      .lean();

    const now = Date.now();
    const enriched = stalledApps.map((app) => ({
      ...app,
      daysInStage: Math.floor(
        (now - new Date(app.stageEnteredAt).getTime()) / (1000 * 60 * 60 * 24)
      ),
    }));

    res.json({
      count: enriched.length,
      thresholdDays: 10,
      applications: enriched,
    });
  } catch (err) {
    next(err);
  }
});

// Dismiss stalled alert for the candidate's current stageEnteredAt (recruiter only; re-triggers if stalled in a future stage)
router.post(
  "/:id/dismiss-alert",
  requireAuth,
  requireRecruiter,
  async (req, res, next) => {
    try {
      const application = await Application.findById(req.params.id);
      if (!application) {
        return res.status(404).json({ error: "Application not found." });
      }

      application.dismissedForStageEnteredAt = application.stageEnteredAt;
      await application.save();

      res.json({
        message: "Stalled alert dismissed for current stage.",
        applicationId: application._id,
        dismissedForStageEnteredAt: application.dismissedForStageEnteredAt,
      });
    } catch (err) {
      if (err.name === "CastError") {
        return res.status(400).json({ error: "Invalid application ID." });
      }
      next(err);
    }
  }
);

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