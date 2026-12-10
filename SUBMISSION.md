# Submission

Fill this in and commit it. This is the first file we open.

## Links

- **GitHub repository:**[https://github.com/avtanshdixit/Hiring_pipeline]
- **Live application:** [https://hiring-pipeline-kappa.vercel.app]

## Notes for the reviewer
- The backend runs on Render's free tier and may spin down when idle, so the initial request or login can take up to a minute to wake up.
- All database URIs, JWT secrets, and client URLs are managed through environment variables on Render and Vercel rather than stored in the repository.
- The MongoDB Atlas database is seeded with sample openings, applications across pipeline stages (including >10-day stalled candidates), panel assignments, and timeline history so you can test all flows immediately.

<Anything we should know before opening the link — e.g. your host sleeps when idle and the first
request can take up to a minute.>

## Demo credentials

| Role | Email | Password |
|------|-------|----------|
| Recruiter | recruiter@pipeline.io | Recruiter@123 |
| Interviewer | rohan.interviewer@pipeline.io | Interviewer@123 |
| Interviewer | ananya.interviewer@pipeline.io | Interviewer@123 |

## Stack

| Layer | What you used | Why |
|-------|---------------|-----|
| Frontend | React (Vite) + custom CSS | Fast local dev/build workflow, straightforward routing/state, and full control over responsive UI and charts without heavy UI dependencies |
| Backend | Node.js, Express, Mongoose, JWT | Same language across the stack with explicit middleware control over authentication, role permissions, and stage transition rules |
| Database | MongoDB (MongoDB Atlas) | Flexible document modeling for openings, applications, and append-only timeline events with ObjectId references |
| Hosting | Vercel (frontend) + Render (backend) + MongoDB Atlas (database) | Free-tier hosting with Git-based continuous deployment and separate environment configuration |

## Goal checklist

Mark each honestly. Partial is fine — say what is partial.

# | Goal | Status | Notes |
|---|------|--------|-------|
| 1 | Roles & Permissions | Done | JWT auth with recruiter and interviewer roles enforced on backend routes and scoped in the UI |
| 2 | Job Openings & Archive | Done | Create, update, archive, and restore job openings while keeping linked applications intact |
| 3 | Applications Inside Openings | Done | Create, inspect, filter, and manage candidate applications starting in Applied |
| 4 | Pipeline with Rules | Done | Enforces one-step forward progression, rejection recording rejectedFromStage, and reinstatement back to that stage |
| 5 | Interview Panel | Done | Supports multi-interviewer panel assignments with role checks and a combined interviewer panel view |
| 6 | Search, Filter, Sort & Pagination | Done | Server-side search, opening/stage/source filters, logical stage and date sorting, and paginated results |
| 7 | Bulk Actions & CSV Export | Done | Bulk advance/reject returning per-candidate succeeded/refused outcomes, plus CSV export for active open applications |
| 8 | Dashboard | Done | Role-scoped KPIs, stage counts, per-opening summaries, and 13-week application counts |
| 9 | Immutable History Timeline | Done | Append-only timeline recording stage moves, rejections, reinstatements, and feedback with no edit or delete endpoints |
| 10 | Stalled-Application Alerts | Done | Flags active applications in a stage >10 days with dismissal tied to stageEnteredAt and reset on stage movement |

## How much time did you actually spend?
Roughly four days across focused sessions building and testing the backend routes and pipeline logic, building the React views, verifying recruiter and interviewer flows end-to-end, and completing the documentation and deployment.

## What would you do next, with another 12 hours?
-Move more dashboard counts and list filtering/sorting into indexed MongoDB aggregation pipelines for stronger performance on larger datasets, although i have not implemented it practically but can learn along building.
- Replace browser alert/prompt dialogs with clean inline confirmation modals for rejections, reinstatements, and error feedback.

## What are you least happy with in this codebase, and why?
 A few actions still rely on native browser prompts/alerts instead of custom modals. Under heavier data or stricter edge-case testing, cleaner decomposition and richer UI modals would improve maintainability and UX.
