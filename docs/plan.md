# Plan

# Development Plan & Execution Log

## How I Split the Work into Sessions
I split the build into focused backend milestones (Steps 1-9) followed by frontend integration, verification, documentation, and deployment (Step 10):
- Auth, roles, and job openings (with archive/restore)
- Applications inside openings, linear stage progression, reject/reinstate, and interview panel assignment
- Immutable append-only timeline + feedback, and server-side search, filtering, sorting, and pagination
- Bulk actions with per-candidate results and CSV export
- Stalled-application alerts (>10 days with per-stage dismissal) and dashboard analytics
- React frontend build, end-to-end QA across both roles, documentation, and deployment

## Order of Implementation and Why
I built the backend foundation and domain rules first before building the React UI:
- Auth, roles, and openings/applications came first because every downstream feature (panels, timelines, filters, bulk actions, alerts, dashboard, and UI screens) depends on valid user roles, openings, and application stage state.
- Strict stage transitions and the append-only timeline were put in place early so every stage move, rejection, reinstatement, and feedback note consistently wrote audit records.
- Server-side filtering/pagination, bulk actions, CSV export, stalled alerts, and dashboard endpoints were layered on once core CRUD and transitions were stable.
- The React frontend came last so the UI could connect directly to verified API contracts and be tested end-to-end against real database state.

## Estimated vs. Actual Effort
- Backend core & pipeline rules: Estimated as a straightforward single-session pass; took slightly longer due to route registration order details and verifying edge cases like closed vs. open openings in CSV export.
- Bulk actions, CSV export, stalled alerts & dashboard: Matched expectations overall once exact route placement and dismissal/reset conditions were lined up.
- React frontend & end-to-end QA: Estimated as one focused build-and-test pass; took an extra quick fix for a missing AuthContext.jsx import path and a small semantic polish on recruiter feedback labels, after which all test cases passed.

## What I Cut When Time / Scope Was Tight
- Built custom responsive CSS and clean native/SVG stage and weekly bar visualizations instead of adding third-party UI kits or heavy chart libraries.
- Kept authentication focused on email/password JWT login with seeded demo accounts rather than building self-registration, password-reset flows, or external OAuth.
- Kept candidate profiles focused on structured fields, notes, interview dates, panel assignments, and timeline feedback rather than file upload storage or real-time notifications.
