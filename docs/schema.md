# Schema

# Database Schema & Data Model

## Collections, Fields, and Types
TalentFlow uses Mongoose schemas across four MongoDB collections:

1. users
   - _id: ObjectId
   - name: String (required)
   - email: String (required, unique, lowercase)
   - passwordHash: String (required, bcrypt hash)
   - role: String (enum: ["recruiter", "interviewer"], required)
   - createdAt / updatedAt: Date (timestamps)

2. jobopenings
   - _id: ObjectId
   - title: String (required)
   - department: String (required)
   - description: String (required)
   - status: String (enum: ["Open", "Closed", "Draft"], default: "Open")
   - isArchived: Boolean (default: false)
   - createdBy: ObjectId (ref: "User", required)
   - createdAt / updatedAt: Date (timestamps)

3. applications
   - _id: ObjectId
   - openingId: ObjectId (ref: "JobOpening", required, indexed)
   - candidateName: String (required)
   - email: String (required, lowercase)
   - source: String (enum: ["Referral", "LinkedIn", "Job Board", "Careers Page", "Agency", "Other"], default: "Other")
   - notes: String (default: "")
   - stage: String (enum: ["Applied", "Screening", "Interview", "Offer", "Hired", "Rejected"], default: "Applied")
   - rejectedFromStage: String (enum: ["Applied", "Screening", "Interview", "Offer", null], default: null)
   - assignedInterviewers: [ObjectId] (ref: "User", default: [])
   - stageEnteredAt: Date (required, default: Date.now)
   - dismissedForStageEnteredAt: Date (default: null)
   - interviewScheduledAt: Date (default: null)
   - hiredAt: Date (default: null)
   - createdBy: ObjectId (ref: "User", required)
   - createdAt / updatedAt: Date (timestamps)

4. timelineevents
   - _id: ObjectId
   - applicationId: ObjectId (ref: "Application", required, indexed)
   - type: String (enum: ["APPLICATION_CREATED", "STAGE_CHANGED", "APPLICATION_REJECTED", "APPLICATION_REINSTATED", "INTERVIEWER_FEEDBACK", "RECRUITER_FEEDBACK", "PANEL_UPDATED"], required)
   - fromStage: String (default: null)
   - toStage: String (default: null)
   - actorId: ObjectId (ref: "User", required)
   - comment: String (default: "")
   - createdAt: Date (required, default: Date.now)

## One-to-Many vs. Many-to-Many Relationships
- One-to-Many:
  - User (createdBy) -> JobOpening (many openings created by one recruiter)
  - JobOpening -> Application (one opening has many applications; archiving sets isArchived: true instead of deleting applications)
  - Application -> TimelineEvent (one application has many append-only audit/feedback events)
  - User (actorId) -> TimelineEvent (one user can author many timeline/feedback entries)
- Many-to-Many:
  - Application <-> User (via assignedInterviewers array): one application can have multiple interviewers on its panel, and one interviewer can be assigned across multiple applications and job openings.

## Database Constraints vs. Application-Level Constraints
- Database (MongoDB / Mongoose) Constraints:
  - Required fields, unique index on User.email, enum restrictions on role, opening status, application source, and stage, plus ObjectId references and default timestamps.
- Application-Level Constraints (Express / Domain Helpers):
  - Enforcing strict one-step linear progression (Applied -> Screening -> Interview -> Offer -> Hired) and blocking skips or transitions from terminal states.
  - Recording and restoring exact rejectedFromStage on reject/reinstate.
  - Validating that every user ID in assignedInterviewers belongs to a user with role === "interviewer".
  - Enforcing interviewer read/feedback-only scoping and blocking interviewers from mutations or unassigned records.
  - Computing >10-day stalled eligibility, dismissal matching against stageEnteredAt, and automatic dismissal reset on stage movement.
  - Treating timelineevents as append-only without edit/delete endpoints.

## Deliberate Denormalisation / Snapshot Choices
- Stage and timing fields on Application (stageEnteredAt, dismissedForStageEnteredAt, rejectedFromStage, hiredAt, interviewScheduledAt): Instead of reconstructing current stage and duration purely by scanning all timeline events on every query, I store current state and key timestamps directly on Application while still appending every change to timelineevents.
- CSV export snapshot: /api/applications/export.csv generates a point-in-time CSV snapshot of active applications under open, non-archived openings, formatting multi-interviewer lists cleanly inside a single cell so the exported file is self-contained.

## What Would Break First at 100x the Data?
- Unindexed text/filter scans and full-collection loading in /api/dashboard: Fetching all visible applications into Node memory and filtering arrays in JavaScript for KPIs, opening breakdowns, and 13-week buckets would slow down and increase memory pressure at 100x scale unless moved to indexed MongoDB aggregation pipelines.

