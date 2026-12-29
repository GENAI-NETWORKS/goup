# GoUp architecture

GoUp is a workspace with `apps/api` for the Express application and Prisma data model, and `apps/web` for the React application. PostgreSQL stores the interview configuration and attempt history. The browser handles the interview presentation, speech APIs and camera analysis. The API calculates deadlines, selects questions, records answers and computes scores.

## Data model

The Prisma schema in `apps/api/prisma/schema.prisma` defines users, profiles, domains, questions and options, tests and domain rules, assignments, attempts and their selected questions, answers, violations, content versions, settings and audit events. Published tests are validated against the available question bank. Attempts retain question snapshots so later edits do not change their history.

| Table | Main fields and relationships |
| --- | --- |
| User, StudentProfile | Email and role, with one profile containing name, register number, college and department |
| Domain, Question, Option | Domain name and enabled state, question type, prompt, answer, keywords, marks, difficulty and topic, ordered options |
| Test, TestDomainRule | Timing, pass percentage, marking, attempt limit and schedule, per-domain difficulty counts |
| Assignment | Links a student to a test |
| Attempt, AttemptQuestion, Answer | Status, phase, deadlines, consent and configuration snapshots, selected question snapshots and saved responses |
| Violation | Type, timestamp and optional image, linked to an attempt |
| ContentPage | Page kind, version and formatted body |
| Setting, AuditLog | Proctoring settings and retention, recorded administrative changes |

Primary keys, foreign keys, indexes and timestamps are defined in the Prisma schema and initial migration.

## API areas

The API exposes profile selection and updates, admin dashboard statistics, domain and question management, test publishing, student assignment, content versioning, proctoring settings, attempt progression, answer saving, violation recording, submission, result review and exports. See the route definitions in `apps/api/src` for request shapes.

## Planned routes

| Area | Routes under `/api` |
| --- | --- |
| Profiles | `GET /profiles`, `PATCH /profiles/:id` |
| Dashboard | `GET /dashboard` |
| Domains | `GET/POST /domains`, `PATCH/DELETE /domains/:id` |
| Questions | `GET/POST /questions`, `PATCH/DELETE /questions/:id`, `POST /questions/import`, `GET /questions/export` |
| Tests | `GET/POST /tests`, `PATCH /tests/:id`, `POST /tests/:id/publish` |
| Students | `GET/POST /students`, `POST /students/import`, `POST /assignments`, `POST /attempts/:id/reset` |
| Content | `GET/POST /content`, `GET /content/:kind/history` |
| Settings | `GET/PATCH /settings` |
| Student flow | `GET /assignments`, `POST /attempts`, `GET /attempts/:id`, `POST /attempts/:id/step`, `PUT /attempts/:id/answers/:questionId`, `POST /attempts/:id/position`, `POST /attempts/:id/heartbeat`, `POST /attempts/:id/violations`, `POST /attempts/:id/submit` |
| Results | `GET /results`, `GET/PATCH /results/:id`, `PATCH /results/:id/answers/:answerId`, `DELETE /results/:id/snapshots`, `GET /results/:id/export`, `GET /audit` |

## Folder layout

```text
apps/api/prisma/       schema, migrations and seed
apps/api/src/          HTTP routes and application services
apps/web/src/          pages, shared components and browser integrations
compose.yaml           local PostgreSQL and application services
```

## Delivery scope

The application workflows are implemented against PostgreSQL. Authentication and deployment security controls require a separate implementation before exposing the application to users. The local profile selector is intended for development only.
