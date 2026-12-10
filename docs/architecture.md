# Architecture

# TalentFlow ATS — System Architecture

## Overview
I built TalentFlow as a full-stack MERN Applicant Tracking System focused on clear role separation between recruiters and interviewers, strict linear hiring stage rules, >10-day stalled candidate tracking, and an append-only audit trail.

## What Are the Moving Pieces, and How Do They Talk to Each Other?
- **React Client (`client/`):** Built with React and Vite using a custom responsive CSS framework. It manages session state (`AuthContext`), sends authenticated `fetch` requests (`src/api/client.js`) with a `Bearer <JWT>` token, handles authenticated CSV blob downloads, and renders role-aware screens for the Dashboard, Job Openings, Candidates, Candidate Detail/Timeline, and Stalled Alerts.
- **Express REST API (`server/`):** Organized around route modules (`/api/auth`, `/api/openings`, `/api/applications`, `/api/dashboard`), middleware (`requireAuth`, `requireRecruiter`, `requireApplicationAccess`), domain transition helpers, and Mongoose models. It validates roles, enforces one-step forward transitions and exact-stage reinstatements, computes dashboard metrics and CSV snapshots, and appends timeline records.
- **MongoDB Database:** Stores normalized collections (`users`, `jobopenings`, `applications`, and `timelineevents`) linked by `ObjectId` references (`openingId`, `assignedInterviewers`, `actorId`, `applicationId`, `createdBy`) and joined during reads via Mongoose `.populate()` and aggregation pipelines.

## Where Does Each Piece Run?
- **Browser (Client):** Runs in the user's web browser (served by the Vite dev server locally on `http://localhost:5173` or hosted on Vercel in production).
- **Node.js / Express Server:** Runs as a Node.js backend process (locally on `http://localhost:5000/api` or deployed as a web service on Render), connecting to the database via `MONGODB_URI` and signing/verifying JWTs with `JWT_SECRET`.
- **MongoDB:** Runs in MongoDB Atlas (or a local MongoDB instance) and stores the persistent collections and audit logs.

## End-to-End Request Path: Advancing a Candidate One Stage
1. **UI Trigger:** On the Candidate Detail view in React, the recruiter clicks **Advance to Screening ->** (or **Interview**, **Offer**, **Hired**).
2. **Authenticated Request:** The frontend client calls `POST /api/applications/:id/advance` with `Authorization: Bearer <token>` and `Content-Type: application/json`.
3. **Auth & Role Middleware:** `requireAuth` verifies the JWT and attaches `req.user`; `requireRecruiter` confirms `req.user.role === "recruiter"`, returning `403` otherwise.
4. **Domain Rule Validation:** Express loads the `Application` document and runs `validateAndApplyAdvance`, ensuring the candidate is not `Rejected` or already `Hired`, advancing strictly to the next stage in sequence, updating `stage` and `stageEnteredAt = new Date()`, and resetting `dismissedForStageEnteredAt = null`.
5. **Persistence & Immutable Audit Log:** Mongoose saves the updated `Application` and inserts a new `STAGE_CHANGED` document into `timelineevents` recording `fromStage`, `toStage`, `actorId`, and `createdAt`.
6. **UI Refresh:** The API returns the updated application, and React reloads the candidate profile, timeline, and sidebar stalled-alert count.

## What I Decided *Not* to Build, and Why?
- **Editing or Deleting Timeline Events:** The audit timeline is intentionally append-only so hiring history, stage moves, rejections, reinstatements, and interview feedback remain traceable without silent rewrites.
- **Arbitrary Stage Jumping or Reinstating to `Applied`:** Allowing recruiters to skip stages (`Applied` straight to `Offer`) or always reset rejected candidates to `Applied` would break pipeline discipline and lose where a candidate actually dropped off (`rejectedFromStage`).
- **Heavy Charting / UI Component Libraries:** I skipped external chart and CSS component packages in favor of a custom responsive CSS framework and lightweight stage/13-week visualizations so bundle size, styling control, and debugging stay simple.
- **Public Self-Signup / Resume File Uploads / Real-Time WebSockets:** For the scope of this ATS, role-managed accounts, structured candidate records/notes, and request-response CRUD + dashboard queries keep permissions and data consistency straightforward.
