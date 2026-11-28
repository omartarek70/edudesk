# EduDesk

School and training center management: courses with capacity and weekly schedules, students, enrollment, installment payments, withdrawals with refunds, and class attendance.

**Live demo:** https://edudesk-one.vercel.app (demo data; runs on an in-browser mock of the API, see below)
**Stack:** React 18 + Vite + TypeScript, ASP.NET Core 8 Web API, EF Core, SQLite for local dev (PostgreSQL via `DATABASE_URL`), JWT auth.

![Dashboard](docs/screenshots/01-dashboard.png)

## What it does
- **Courses:** code, fee, capacity, date range, weekday and time, instructor. An instructor cannot be given two overlapping classes.
- **Enrollment:** admin only. Rejected when the course is full, already finished, the student is already enrolled, or the student has another active course at an overlapping time. An optional first payment cannot exceed the fee.
- **Payments:** pay in installments. A payment must be positive and cannot go above the remaining balance.
- **Withdrawal:** refund of everything paid before the course starts, half in the first 14 days, nothing after.
- **Attendance:** an instructor takes attendance only for their own courses, only on a real class day (the course weekday inside its date range) and never for a future class. Only actively enrolled students can be marked. Saving again overwrites. The roster shows each student's rate and flags under 70%.
- **Roles:** Admin sees all courses, money, enrollments and revenue. Instructors see only their own courses and no money.

## Demo accounts
Password for all: `Demo@12345`
`admin@edudesk.demo`, `instructor@edudesk.demo`, `instructor2@edudesk.demo`

## Run locally
```bash
cd backend/EduDesk.Api
ASPNETCORE_URLS=http://127.0.0.1:5060 dotnet run     # SQLite, seeds 8 courses, 16 students, payments and attendance
cd ../../web && npm install && npm run dev            # http://localhost:3107
```
Hosted: set `DATABASE_URL` and `JWT_KEY` on the API and `VITE_API_URL` on the web app.

## Tests
`docs/smoke.sh http://127.0.0.1:5060` runs 35 API checks on a freshly seeded API: roles, instructor scoping, duplicate students and course codes, finished and full courses, student and instructor schedule clashes, payment limits, the three refund tiers, attendance rules (non-class day, future class, wrong instructor, wrong course) and admin-only money. It is a smoke script, not a unit-test suite. The UI was checked in a browser at 1440 px and 390 px with no console errors.

| Courses | Roster and payments | Attendance |
|---|---|---|
| ![](docs/screenshots/02-courses.png) | ![](docs/screenshots/03-roster.png) | ![](docs/screenshots/04-attendance.png) |

## Honest limits
- Demo data is fake. Dates are UTC. Payments are recorded, not processed online.
- No grades, certificates, waiting lists, parent accounts, rooms or holidays. Each course meets once a week.
- Students do not log in. Only staff accounts exist.

## Live demo note

The hosted demo has no server: `web/src/mock.ts` is a TypeScript port of the API rules in `backend/`, seeded with demo data and kept in `sessionStorage` (it resets when the tab closes). Free hosting for .NET containers was not available without a card, so the real ASP.NET Core backend runs locally (`dotnet run`) and is covered by `docs/smoke.sh`. The mock is a separate port of the same rules and is not covered by that script.
