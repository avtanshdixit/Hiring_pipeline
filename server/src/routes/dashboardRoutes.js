import express from "express";
import { JobOpening } from "../models/JobOpening.js";
import { Application } from "../models/Application.js";
import { ALL_STAGES, ROLES } from "../constants/pipeline.js";
import { requireAuth } from "../middleware/auth.js";

const router = express.Router();

function getStartOfWeekUTC(date) {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  );
  const day = d.getUTCDay(); // 0 = Sun, 1 = Mon
  const diff = day === 0 ? -6 : 1 - day; // Monday start
  d.setUTCDate(d.getUTCDate() + diff);
  return d;
}

router.get("/", requireAuth, async (req, res, next) => {
  try {
    const now = new Date();

    // Current week window (Monday 00:00 UTC -> next Monday 00:00 UTC)
    const weekStart = getStartOfWeekUTC(now);
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);

    // Current month window
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
    );
    const nextMonthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)
    );

    // Scope filter for interviewers vs recruiters
    const baseAppFilter = {};
    if (req.user.role === ROLES.INTERVIEWER) {
      baseAppFilter.assignedInterviewers = req.user._id;
    }

    const openingFilter = { isArchived: false };
    if (req.user.role === ROLES.INTERVIEWER) {
      const assignedOpeningIds = await Application.distinct(
        "openingId",
        baseAppFilter
      );
      openingFilter._id = { $in: assignedOpeningIds };
    }

    const openings = await JobOpening.find(openingFilter)
      .select("_id title department status")
      .sort({ createdAt: -1 })
      .lean();

    const activeOpeningIds = openings.map((o) => o._id);

    const visibleApps = await Application.find({
      ...baseAppFilter,
      openingId: { $in: activeOpeningIds },
    })
      .select(
        "openingId stage createdAt stageEnteredAt dismissedForStageEnteredAt interviewScheduledAt hiredAt"
      )
      .lean();

    // 1. KPI Summary Cards
    const openPositionsCount = openings.filter(
      (o) => o.status === "Open"
    ).length;

    const activeApplicationsCount = visibleApps.filter(
      (a) => !["Hired", "Rejected"].includes(a.stage)
    ).length;

    const interviewsThisWeekCount = visibleApps.filter((a) => {
      if (!a.interviewScheduledAt) return false;
      const t = new Date(a.interviewScheduledAt).getTime();
      return t >= weekStart.getTime() && t < weekEnd.getTime();
    }).length;

    const hiresThisMonthCount = visibleApps.filter((a) => {
      if (a.stage !== "Hired") return false;
      const refDate = a.hiredAt || a.stageEnteredAt;
      const t = new Date(refDate).getTime();
      return t >= monthStart.getTime() && t < nextMonthStart.getTime();
    }).length;

    // 2. Breakdown by Stage
    const stageCountsMap = Object.fromEntries(ALL_STAGES.map((s) => [s, 0]));
    for (const app of visibleApps) {
      if (stageCountsMap[app.stage] !== undefined) {
        stageCountsMap[app.stage] += 1;
      }
    }
    const byStage = ALL_STAGES.map((stage) => ({
      stage,
      count: stageCountsMap[stage],
    }));

    // 3. Breakdown by Opening
    const openingMap = new Map(
      openings.map((o) => [
        o._id.toString(),
        {
          openingId: o._id,
          title: o.title,
          department: o.department,
          status: o.status,
          total: 0,
          active: 0,
          stages: Object.fromEntries(ALL_STAGES.map((s) => [s, 0])),
        },
      ])
    );

    for (const app of visibleApps) {
      const entry = openingMap.get(app.openingId.toString());
      if (!entry) continue;
      entry.total += 1;
      if (!["Hired", "Rejected"].includes(app.stage)) {
        entry.active += 1;
      }
      if (entry.stages[app.stage] !== undefined) {
        entry.stages[app.stage] += 1;
      }
    }

    const byOpening = Array.from(openingMap.values());

    // 4. Weekly Applications Over Last Quarter (13 weeks)
    const WEEKS = 13;
    const currentWeekStart = getStartOfWeekUTC(now);
    const earliestWeekStart = new Date(
      currentWeekStart.getTime() - (WEEKS - 1) * 7 * 24 * 60 * 60 * 1000
    );

    const weekBuckets = [];
    const bucketIndexByKey = new Map();

    for (let i = 0; i < WEEKS; i++) {
      const ws = new Date(
        earliestWeekStart.getTime() + i * 7 * 24 * 60 * 60 * 1000
      );
      const key = ws.toISOString().split("T")[0];
      const label = ws.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        timeZone: "UTC",
      });
      bucketIndexByKey.set(key, i);
      weekBuckets.push({
        weekStart: key,
        label,
        count: 0,
      });
    }

    for (const app of visibleApps) {
      const createdWeekKey = getStartOfWeekUTC(new Date(app.createdAt))
        .toISOString()
        .split("T")[0];
      const idx = bucketIndexByKey.get(createdWeekKey);
      if (idx !== undefined) {
        weekBuckets[idx].count += 1;
      }
    }

    res.json({
      kpis: {
        openPositions: openPositionsCount,
        activeApplications: activeApplicationsCount,
        interviewsScheduledThisWeek: interviewsThisWeekCount,
        hiresThisMonth: hiresThisMonthCount,
      },
      byStage,
      byOpening,
      weeklyApplications: weekBuckets,
    });
  } catch (err) {
    next(err);
  }
});

export default router;