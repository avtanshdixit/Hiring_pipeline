# AI prompts

# AI Prompts & Iteration Log

## 1. Sharing the README & Clarifying Requirements
- Prompt: Shared the project README and requirements with AI and asked it to break down all the pipeline rules, roles, endpoints, and edge cases so we had a shared checklist before writing code.
- Outcome: Helped map out the two roles (recruiter vs. interviewer), one-step stage progression, exact-stage reinstatement, append-only timeline history, bulk actions, CSV export, >10-day stalled alerts, and dashboard metrics.

## 2. Schemas, Auth & Role Scoping
- Prompt: "Using those requirements, help me set up the Mongoose schemas for User, JobOpening, Application, and append-only TimelineEvent, along with JWT auth and middleware so interviewers can only view assigned applications and add feedback."
- Outcome: Built the initial models and auth middleware, then tested recruiter vs. interviewer access and opening archival in Postman.

## 3. Stage Rules, Bulk Actions & CSV Export
- Prompt: "Help me implement one-step stage advancing, rejection with rejectedFromStage, reinstatement to that stage, bulk advance/reject with per-candidate results, and the /export.csv endpoint."
- What went wrong: AI placed /export.csv and /bulk below router.get("/:id", ...) so Express risked matching "export.csv" as an :id parameter, and the CSV filter initially included closed openings instead of only open roles.
- What I did about it: Moved /export.csv, /bulk, /stalled, and /my-panel above GET /:id in applicationRoutes.js, and narrowed the CSV filter to active stages under open, non-archived openings.

## 4. Stalled Alerts & Dashboard Metrics
- Prompt: "Help me add the >10-day stalled applications route, recruiter alert dismissal tied to stageEnteredAt, and the /api/dashboard endpoint for KPIs, stage counts, opening breakdowns, and 13-week application counts."
- Outcome: Tested all three endpoints in Postman and verified that advancing a dismissed candidate resets dismissedForStageEnteredAt so future stalls re-trigger alerts.

## 5. React Frontend & Timeline Label Polish
- Prompt: "Help me build the React frontend with Vite and plain CSS for login, dashboard, job openings, candidates with search/filter/sort/pagination/bulk/CSV, candidate detail with timeline, and stalled alerts."
- What went wrong: Running the app first threw a missing AuthContext.jsx import error in Vite, and feedback posted by a recruiter still showed an interviewer feedback label in the timeline.
- What I did about it: Added src/context/AuthContext.jsx to fix the import and updated the timeline label handling so recruiter feedback shows clearly while keeping the actor role visible.

## 6. End-to-End Verification & Demo Prep
- Prompt / Goal: Test all features across Recruiter and Interviewer roles, asked to create me different test cases based on the goals to test the web app
 understand how data and stalled dismissals are stored in MongoDB.
- What went wrong: After dismissing all >10-day stalled alerts during testing, none appeared in Stalled Alerts until reset.
- What I did about it: Tested all role and pipeline test cases end-to-end, inspected the collections in MongoDB,then re-run npm run seed ,running it resets all users, openings, applications, timeline events, and >10-day stalled candidates back to a clean, predictable starting state.