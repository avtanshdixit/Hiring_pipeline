import jwt from "jsonwebtoken";
import { User } from "../models/User.js";
import { Application } from "../models/Application.js";
import { ROLES } from "../constants/pipeline.js";

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ")
      ? authHeader.slice(7).trim()
      : null;

    if (!token) {
      return res.status(401).json({ error: "Authentication required." });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.sub).select("-passwordHash").lean();

    if (!user) {
      return res.status(401).json({ error: "Invalid or expired session." });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token." });
  }
}

export function requireRecruiter(req, res, next) {
  if (!req.user || req.user.role !== ROLES.RECRUITER) {
    return res.status(403).json({
      error: "Access denied. Recruiter role required.",
    });
  }
  next();
}

export async function requireApplicationAccess(req, res, next) {
  try {
    const appId = req.params.id || req.params.applicationId;
    const application = await Application.findById(appId);

    if (!application) {
      return res.status(404).json({ error: "Application not found." });
    }

    if (req.user.role === ROLES.RECRUITER) {
      req.application = application;
      return next();
    }

    const isAssigned = application.assignedInterviewers.some(
      (id) => id.toString() === req.user._id.toString()
    );

    if (!isAssigned) {
      return res.status(403).json({
        error: "Access denied. You are not assigned to this application.",
      });
    }

    req.application = application;
    next();
  } catch (err) {
    if (err.name === "CastError") {
      return res.status(400).json({ error: "Invalid application ID." });
    }
    next(err);
  }
}