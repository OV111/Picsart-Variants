# Picsart Variants: run it and connect Seedance

You are helping someone run this app on their machine and generate real videos with their
Seedance key. Work through the steps in order. Run each check before moving to the next
step, and stop and report when a check fails. Details and troubleshooting are in
[docs/SETUP.md](docs/SETUP.md).

The app: React frontend (`frontend/`) and NestJS backend (`backend/`) with Postgres,
Cloudinary storage and a pluggable video model provider. Only the backend talks to Seedance.

## Rules
- Never commit `backend/.env` or print key values. Keys go only in `backend/.env`.
- Every real generation costs money. Until step 5 has passed, run **one variation at a
  time**, and ask before running more.
- Prove the app works on the mock provider (free) before switching to Seedance.
- Don't change code to get past an error until you've read it. Most first-run errors are
  config: see [Troubleshooting](docs/SETUP.md#troubleshooting).

## 1. Check prerequisites
Node.js 20+, Docker running, and from the user: Cloudinary credentials and a Seedance
API key. Ask **which platform the Seedance key is for**. This repo calls BytePlus
ModelArk (`ark.*.bytepluses.com`). A key from fal, WaveSpeed, Volcengine or an in-house
gateway needs its own provider: do step 6, then come back.

## 2. Install, database, env
```bash
npm run install:all
npm run db:up                       # Postgres on localhost:5433
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cd backend && npx prisma generate && npx prisma migrate deploy && cd ..
```
In `backend/.env`, fill `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`,
`CLOUDINARY_API_SECRET` and keep `GENERATION_PROVIDER=mock`.

## 3. Run on mock
```bash
npm run dev:api    # terminal 1, API on http://localhost:3000/api
npm run dev:web    # terminal 2, UI on http://localhost:5173
```
Check: `curl http://localhost:3000/api/health` shows `"status":"ok","database":"up"`.
Then ask the user to upload a 4–10 s clip in the UI and generate once. A result appearing
proves upload, processing, the job queue and storage all work.

## 4. Connect Seedance
In `backend/.env`:
```bash
GENERATION_PROVIDER=seedance
SEEDANCE_API_KEY=<the user's key>
SEEDANCE_BASE_URL=https://ark.ap-southeast.bytepluses.com/api/v3   # their region's URL
SEEDANCE_MODEL_ID=dreamina-seedance-2-5-260628                     # or their "ep-..." endpoint id
```
Check: `cd backend && npm run check:seedance` prints "Key accepted". It generates
nothing and costs nothing. Then restart `npm run dev:api`.

## 5. First real generation
In the UI: model **Seedance 2.5**, one variation, a 4–10 s clip. Do it once in
**Object Swap** and once in **Motion Transfer**. Watch the API terminal.
- Success: both finish and play in the UI.
- Rejected at submit (4xx): the request shape is wrong. It was built from the ModelArk
  docs and has never run live. Fix `toTaskBody()` in
  `backend/src/providers/seedance/seedance.provider.ts` and its spec, using the error text
  and the current ModelArk docs.
- Stuck or wrong status: fix the status mapping in `getStatus()` in the same file.

Then go through [Seedance limits to confirm](docs/SETUP.md#seedance-limits-to-confirm-on-the-first-real-runs)
with the user. Every limit (clip length, reference images, resolutions, aspects, durations) is unconfirmed.
Fix any wrong one in both `backend/src/providers/generation-models.ts` and
`frontend/src/lib/options.ts`.

## 6. Only if the key is for another platform
Add a provider following [Adding or replacing a provider](docs/SETUP.md#5-adding-or-replacing-a-provider).
It touches 4 places: the provider class, `env.schema.ts`, `providers.module.ts` and
`generation-models.ts`. Copy `seedance/seedance.provider.ts` and keep its retry/error rules.

## 7. Verify before calling it done
```bash
cd backend && npx tsc --noEmit && npm run lint && npm test
GENERATION_PROVIDER=mock npm run test:e2e
cd ../frontend && npm run build
```
Report what works, what was changed, and which limits are still unconfirmed.

Before changing backend code, read [backend/AGENTS.md](backend/AGENTS.md).
