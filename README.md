# GoUp

GoUp is an interview workspace for Gen-AI Tech · Global Technology Partner. It includes an admin console, student assessment workflow, browser-based vision checks, scoring and reporting.

## Delivery status

This is a **local development build**. The portal uses a profile selector and has no login or role enforcement. The requested authentication and deployment-security controls are not implemented. Do not expose it to users or real student data until those controls have been implemented and independently reviewed. Browser proctoring is a client-side signal and can produce false positives. Provide human review for decisions that affect students.

## Run with Docker Compose

Install Docker with Compose, then run

```sh
docker compose up --build
```

Open [GoUp](http://localhost:3000). The compose project runs migrations and seeds an example student and test on startup. The database volume persists across restarts. The included database credentials are for local development.

## Run without Docker

Use Node.js 22.12 or newer and PostgreSQL 15 or newer.

```sh
cp .env.example .env
npm ci
npm run generate
npm run migrate
npm run seed
npm run assets
npm run dev
```

Set `DATABASE_URL` in `.env` to your local database before migrating. Open [the Vite client](http://localhost:5173). The API listens on port 3000. Camera, microphone, fullscreen and speech features require browser permissions. Use desktop Chrome or Edge on localhost. The assets command copies the MediaPipe WebAssembly runtime and downloads the two Google models if they are absent. The models are served from the application.

For a compiled local build, run `npm run build` and `npm start`. Run `npm test` for the scoring and shuffle unit tests.

## Hostinger with PostgreSQL

The application uses PostgreSQL throughout. The supplied Hostinger database at `srv1128.hstgr.io:3306` is MySQL and cannot be used as a PostgreSQL connection. The site address supplied for GoUp is [symbolic-springgreen-gerbil-27.hostingersite.com](https://symbolic-springgreen-gerbil-27.hostingersite.com/).

For Hostinger Web or Cloud hosting, create or connect a Supabase PostgreSQL project. For a Hostinger VPS, PostgreSQL can run on the VPS. See [Hostinger’s database support guide](https://www.hostinger.com/support/which-databases-and-data-tools-are-supported-at-hostinger/) and [Supabase connection guide](https://www.hostinger.com/support/connecting-a-supabase-database-to-a-hostinger-node-js-application/).

For a Node.js web app on Hostinger, use these project settings

| Setting | Value |
| --- | --- |
| Project root | Repository root |
| Node.js | 22.12 or newer |
| Build command | `npm run build` |
| Start command | `npm run start:hosted` |
| `DATABASE_URL` | The PostgreSQL connection string supplied by your provider |
| `DIRECT_URL` | Optional separate PostgreSQL connection string for migrations |

The build generates the Prisma client, prepares the vision assets and compiles both applications. The hosted start command applies the checked-in migrations before starting Express. Set `AI_PROVIDER`, `AI_API_KEY` and `AI_MODEL` if AI scoring is wanted. The server uses the hosting platform's `PORT` value.

The hosted start command does not seed sample students. For a disposable demonstration database, run `npm run seed` after migration. The sample profile selector and unimplemented login mean the current build must not be published for real students.

Hostinger documents request-duration and background-worker limits for managed Web and Cloud hosting. Review [the platform limits](https://www.hostinger.com/support/hostinger-node-js-limits-for-web-and-cloud-plans/) before using timed assessments or long AI scoring requests.

## Vercel with Neon PostgreSQL

The repository includes `vercel.json` and `api/handler.ts` for the Vite frontend and Express API. Import the repository root into Vercel with the Vite preset. Use `npm run build` and output directory `apps/web/dist`. Choose Node.js 22.12 or newer.

Create a Neon PostgreSQL database using the [Vercel Marketplace](https://vercel.com/marketplace/neon), connect it to the project and set `DATABASE_URL` in Vercel's environment variables. Optionally set `DIRECT_URL` to the provider's direct PostgreSQL URL for migrations. The Hostinger MySQL database is unrelated.

Before using the deployed app, apply the migrations to the intended database. On your computer, set the same PostgreSQL URL in the root `.env`, then run

```powershell
npm ci
npm run generate
npm run migrate
npm run seed
```

The seed command adds demonstration data. Use it only for a disposable test database. Redeploy after setting environment variables. Check `/api/health` and open the app.

Vercel does not run the local server's continuous maintenance timer. Expired attempts are settled on access, and dashboard/results requests also run cleanup. Reliable scheduled retention and long-running scoring need a separate durable job solution. The application still lacks login and role enforcement and is unsuitable for real student data or public use.

## Using the workspace

The seeded student is Alex Morgan. Select Student portal, choose the profile, confirm it and begin the assigned Foundations interview. Read the introduction to the end, give consent, enable devices and calibrate before starting. Leaving an active interview ends the attempt. An administrator can reset it from Results with a reason.

Use the admin navigation to manage domains, questions, tests, content, settings and students. Publishing checks the available question counts for every domain and difficulty. Editing a published test returns it to draft. Deleting a domain also deletes its questions and returns affected tests to draft. Existing attempts retain their question snapshots.

## Imports and exports

CSV and XLSX imports use the first worksheet and the first row as headers. Student columns are `Register Number,Name,Phone Number,Department`. College and email are optional. The Students page includes an Excel template. Format register and phone numbers as text to preserve leading zeros. Duplicate register numbers are rejected. The import creates student profiles automatically. Password generation and login are still unimplemented.

Question columns are `domain,type,prompt,modelAnswer,keywords,marks,difficulty,topic,options`. Domain names must already exist. Use `SINGLE`, `MULTIPLE`, `TEXT` or `SPOKEN` for type and `EASY`, `MEDIUM` or `HARD` for difficulty. Separate keywords with `|`. The options cell contains a JSON array of objects with `text` and `correct` fields. Export the question bank to obtain a compatible file.

Result details include question responses, feedback, domain totals and the violation timeline. PDF and Excel exports are available from the detail view. Snapshots expire according to the retention setting and can be deleted for an individual attempt.

## AI scoring

Set `AI_PROVIDER=openai`, `AI_API_KEY` and `AI_MODEL` in `.env` to enable server-side text scoring. Spoken responses use the same scoring path after transcription. Choice questions are scored locally. With AI disabled or unavailable, nonempty text answers are marked for manual review. Browser speech recognition availability and processing depend on the browser provider.

## Project layout

- `apps/api` contains Express routes, Prisma schema, migrations and seed data.
- `apps/web` contains the React client, styling and browser integrations.
- `scripts/vision-assets.mjs` prepares the locally served vision assets.
- `ARCHITECTURE.md` documents the data model and routes.

The project pins Prisma to the supported version 7 client API. The lockfile records the installed dependency versions. Production deployment, identity integration, privacy review and accessibility testing remain outstanding.
