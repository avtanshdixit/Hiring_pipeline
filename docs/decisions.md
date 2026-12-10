# Decisions

# Key Engineering Decisions

## 1. Server-Enforced Two-Role Scoping (Recruiter vs. Interviewer)
- Chose: Enforcing recruiter and interviewer permissions in Express middleware (`requireAuth`, `requireRecruiter`, `requireApplicationAccess`) rather than only hiding UI buttons.
- Rejected: Frontend-only role checks or giving interviewers read access to all openings.
- Why: Prevents unauthorized API calls from reading unassigned candidates or mutating stages, openings, or panels.

## 2. Linear One-Step Progression + Exact-Stage Reinstatement
- Chose: Moving candidates strictly one stage forward (`Applied -> Screening -> Interview -> Offer -> Hired`), saving `rejectedFromStage` on rejection, and reinstating directly to `rejectedFromStage`.
- Rejected: Skipping stages or resetting reinstated candidates back to `Applied`.
- Why: Keeps pipeline progression consistent and preserves the exact stage where a candidate dropped off.

## 3. Soft Archiving Job Openings
- Chose: Toggling `isArchived` on `JobOpening` while keeping all linked `Application` and `TimelineEvent` records intact.
- Rejected: Hard-deleting openings and cascading deletes to candidates.
- Why: Keeps historical audit trails intact while hiding closed/archived roles from default active views.

## 4. Per-Candidate Results in Bulk Actions
- Chose: Evaluating each ID independently in `POST /api/applications/bulk` and returning `{ succeeded, refused }` with per-candidate reasons.
- Rejected: Failing the entire batch if one candidate is already `Hired` or `Rejected`.
- Why: Mixed selections are common; valid candidates advance while ineligible ones get clear feedback.

## 5. Stage-Scoped Stalled Alert Dismissal (Refined to Auto-Re-Trigger)
- Initial choice: Adding a simple dismissed flag for >10-day stalled candidates.
- Reversal / refinement: Replaced a permanent boolean with `dismissedForStageEnteredAt === stageEnteredAt`, resetting it to `null` whenever a candidate advances or reinstates.
- Why: A permanent flag would silence future stalls forever, whereas tying dismissal to `stageEnteredAt` silences the current wait but re-alerts if the candidate stalls again in a later stage.

## 6. Express Route Ordering & Open-Only CSV Scope (Refined)
- Initial choice: Registering named routes after `GET /:id` and exporting across all non-archived openings.
- Reversal / refinement: Moved `/export.csv`, `/stalled`, `/bulk`, and `/my-panel` above `GET /:id`, and scoped CSV export strictly to active stages under `Open` (non-archived) openings.
- Why: Prevents Express from matching `"export.csv"` or `"stalled"` as an `:id` parameter and keeps the CSV focused on active candidates in open roles.
