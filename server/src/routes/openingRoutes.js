import express from "express";
import { JobOpening } from "../models/JobOpening.js";
import { Application } from "../models/Application.js";
import { OPENING_STATUSES, ROLES } from "../constants/pipeline.js";
import { requireAuth, requireRecruiter } from "../middleware/auth.js";

const router = express.Router();

// List job openings (excludes archived unless ?includeArchived=true; scoped for interviewers)
router.get("/", requireAuth, async (req, res, next) => {
  try {
    const includeArchived = req.query.includeArchived === "true";
    const filter = includeArchived ? {} : { isArchived: false };

    if (req.query.status && OPENING_STATUSES.includes(req.query.status)) {
      filter.status = req.query.status;
    }

    if (req.user.role === ROLES.INTERVIEWER) {
      const assignedOpeningIds = await Application.distinct("openingId", {
        assignedInterviewers: req.user._id,
      });
      filter._id = { $in: assignedOpeningIds };
    }

    const openings = await JobOpening.find(filter)
      .sort({ isArchived: 1, createdAt: -1 })
      .lean();

    const openingIds = openings.map((o) => o._id);
    const appMatch = { openingId: { $in: openingIds } };

    if (req.user.role === ROLES.INTERVIEWER) {
      appMatch.assignedInterviewers = req.user._id;
    }

    const counts = await Application.aggregate([
      { $match: appMatch },
      { $group: { _id: "$openingId", count: { $sum: 1 } } },
    ]);

    const countMap = new Map(
      counts.map((c) => [c._id.toString(), c.count])
    );

    const enriched = openings.map((o) => ({
      ...o,
      applicationCount: countMap.get(o._id.toString()) || 0,
    }));

    res.json({ openings: enriched });
  } catch (err) {
    next(err);
  }
});

// Get a single job opening by ID
router.get("/:id", requireAuth, async (req, res, next) => {
  try {
    const opening = await JobOpening.findById(req.params.id).lean();
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }
    res.json({ opening });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid opening ID." });
    }
    next(err);
  }
});

// Create job opening (recruiter only)
router.post("/", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const title = (req.body.title || "").trim();
    const department = (req.body.department || "").trim();
    const description = (req.body.description || "").trim();
    const status = req.body.status || "Open";

    if (!title || !department || !description) {
      return res.status(400).json({
        error: "Title, department, and description are required.",
      });
    }

    if (!OPENING_STATUSES.includes(status)) {
      return res.status(400).json({
        error: `Invalid status. Allowed values: ${OPENING_STATUSES.join(", ")}`,
      });
    }

    const opening = await JobOpening.create({
      title,
      department,
      description,
      status,
      isArchived: false,
      archivedAt: null,
      createdBy: req.user._id,
    });

    res.status(201).json({ opening });
  } catch (err) {
    next(err);
  }
});

// Edit job opening (recruiter only)
router.patch("/:id", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const opening = await JobOpening.findById(req.params.id);
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }

    if (req.body.title !== undefined) {
      const title = String(req.body.title).trim();
      if (!title) {
        return res.status(400).json({ error: "Title cannot be empty." });
      }
      opening.title = title;
    }

    if (req.body.department !== undefined) {
      const department = String(req.body.department).trim();
      if (!department) {
        return res.status(400).json({ error: "Department cannot be empty." });
      }
      opening.department = department;
    }

    if (req.body.description !== undefined) {
      const description = String(req.body.description).trim();
      if (!description) {
        return res.status(400).json({ error: "Description cannot be empty." });
      }
      opening.description = description;
    }

    if (req.body.status !== undefined) {
      if (!OPENING_STATUSES.includes(req.body.status)) {
        return res.status(400).json({
          error: `Invalid status. Allowed values: ${OPENING_STATUSES.join(", ")}`,
        });
      }
      opening.status = req.body.status;
    }

    await opening.save();
    res.json({ opening });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid opening ID." });
    }
    next(err);
  }
});

// Archive opening (hides from default views without deleting applications)
router.post("/:id/archive", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const opening = await JobOpening.findById(req.params.id);
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }

    opening.isArchived = true;
    opening.archivedAt = new Date();
    await opening.save();

    const applicationCount = await Application.countDocuments({
      openingId: opening._id,
    });

    res.json({ opening, applicationCount });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid opening ID." });
    }
    next(err);
  }
});

// Restore archived opening
router.post("/:id/restore", requireAuth, requireRecruiter, async (req, res, next) => {
  try {
    const opening = await JobOpening.findById(req.params.id);
    if (!opening) {
      return res.status(404).json({ error: "Job opening not found." });
    }

    opening.isArchived = false;
    opening.archivedAt = null;
    await opening.save();

    const applicationCount = await Application.countDocuments({
      openingId: opening._id,
    });

    res.json({ opening, applicationCount });
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid opening ID." });
    }
    next(err);
  }
});

export default router;