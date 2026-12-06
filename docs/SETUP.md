# Setup: run locally and connect Seedance

This is the guide for getting the app running on a new machine and generating real videos
with Seedance 2.5. A coding agent (Claude Code, Codex) can follow it step by step.

## 1. Prerequisites

- Node.js 20+ (tested on 22)
- Docker (Postgres runs in a container)
- A Cloudinary account: uploads and results are stored there, and Seedance downloads the
  source clip from its public URL. Uploads fail without it.
- A Seedance key (see step 4). Not needed to try the app on the mock provider.

FFmpeg/FFprobe come from npm (`ffmpeg-static`, `ffprobe-static`); nothing to install.

## 2. Install, database, env

From the repo root:

```bash
npm run install:all        # backend uses --legacy-peer-deps (npm 11 + Vitest peer bug)
npm run db:up              # Postgres 16 on localhost:5433, user/password/db: variants

cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

cd backend
npx prisma generate
npx prisma migrate deploy  # applies every migration in prisma/migrations
```

Fill `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` in `backend/.env`.

## 3. Run (mock first)

Leave `GENERATION_PROVIDER=mock` for the first run: it costs nothing and proves the
upload → processing → job → result loop works before any real key is involved.

```bash
npm run dev:api   # terminal 1, http://localhost:3000 (every route under /api)
npm run dev:web   # terminal 2, http://localhost:5173
```

Check: `curl http://localhost:3000/api/health` returns `{"status":"ok","database":"up",...}`.

## 4. Connect Seedance

The provider (`backend/src/providers/seedance/seedance.provider.ts`) talks to the official
**BytePlus ModelArk** API. In `backend/.env`:

```bash
GENERATION_PROVIDER=seedance
SEEDANCE_API_KEY=<your ModelArk API key>
SEEDANCE_BASE_URL=https://ark.ap-southeast.bytepluses.com/api/v3
# A model id, or your ModelArk endpoint id ("ep-...") if your account uses endpoints
SEEDANCE_MODEL_ID=dreamina-seedance-2-5-260628
```

Then:

1. `cd backend && npm run check:seedance`: checks the key without generating anything
   (it asks for a task that does not exist; "not found" means the key was accepted).
2. Restart `npm run dev:api`. The app refuses to start if `GENERATION_PROVIDER=seedance`
   and the key is empty, so a typo shows up at boot, not mid-job.
3. In the UI pick **Seedance 2.5** (the default), upload a 4–10 s clip, generate one
   variation. Watch the API logs: a failure includes Seedance's own error message.

On `seedance`, only models whose `provider` is `'seedance'` in
`backend/src/providers/generation-models.ts` can run; other models in the picker answer
"not available on this server". That is expected.

**Not yet verified against the live API.** The request shape was built from the ModelArk
docs. If the first real call is rejected, the fix lives in `toTaskBody()` (request body)
and `getStatus()` (status mapping) of the Seedance provider, plus its spec file.

### Seedance limits to confirm on the first real runs

The values below come from the ModelArk docs, not from real calls. A wrong limit fails
in one of two ways. Too loose: the provider rejects the job after upload. Too strict: the
UI blocks clips or settings that would have worked. Confirm each one. When one is wrong,
fix it in **both** `backend/src/providers/generation-models.ts` (`seedance-2.5`) and
`frontend/src/lib/options.ts` (the frontend mirror).

| Assumption | Value now | Where it lives | How to confirm |
|---|---|---|---|
| Shortest source clip (edit) | 4 s | `minSourceSeconds` | Generate on a 4 s clip; a 3 s clip should be refused by our UI |
| Longest source clip | 10 s (Seedance takes 30 s, we cap) | `maxSourceSeconds`, `TARGET_FORMAT.maxSeconds` in `media/normalization/normalization.ts` | Raise both only if longer clips are wanted (cost) |
| Reference images per request | 4 | `maxReferenceImages` | Send 4 images; if docs/errors allow more, raise it |
| Resolutions | 720p, 1080p | `resolution` in `jobs/jobs.schema.ts` | One job at each |
| Aspect ratios (motion transfer) | 16:9, 9:16, 1:1 | `aspect` in `jobs/jobs.schema.ts` | One motion-transfer job at each; object swap always sends `adaptive` |
| Durations (motion transfer) | 5 s, 10 s | `duration` in `jobs/jobs.schema.ts` | One job at each; object swap sends `-1` (keep source length) |
| Seed range | 0 – 2,147,483,647 | `MAX_SEED` in `jobs/jobs.schema.ts` | Same seed twice gives the same result |
| Audio | `generate_audio` on/off | `controls.audio` | One job each way |
| Request fields and task statuses | as in `toTaskBody()` / `getStatus()` | `providers/seedance/seedance.provider.ts` | First submit is accepted and reaches `succeeded` |
| Task type | `edit` (object swap), `auto` (motion transfer) | `omni_reference_task_type` in `toTaskBody()` | Seedance infers edit vs. reference from the prompt; `auto` avoids a mid-run `TaskTypeMismatch` (per third-party docs, Dec 2026) |
| Styles read as new video, not edit | style wording in `generation/styles.ts` | `PHRASING`, `STYLE_LOOKS` | One motion-transfer job with a style. If refused with "`ratio` must be `adaptive`, `duration` must be -1", Seedance read it as an edit: reword styles as a new shot, or send styled runs as edits |
| Prompt names the clip `@Video1` | `@Video1` | prefixes in `seedance.provider.ts` | Third-party docs write "video 1"; if the clip is ignored, try that |
| Style tour (4 styles → 4 variations) | one request per style | `generation/prompt-builder.ts` | After one styled run works, a 4-style tour on a 4–5 s clip; each video matches its card's style |

Once all are confirmed, drop the "unconfirmed" line from the `seedance-2.5` comment.

### If Seedance comes from another platform (fal, WaveSpeed, Volcengine, an in-house gateway)

The request and auth differ, so write a provider for that platform (next section) instead
of bending the ModelArk one. Everything else stays the same.

## 5. Adding or replacing a provider

A provider turns one variation into a remote job and reports on it. The app owns
everything else: queueing, retries, timeouts, cancel, crash recovery, copying the result
into Cloudinary. The contract is `backend/src/providers/generation-provider.ts`:

```ts
submit(request: GenerationRequest): Promise<string>       // returns the provider's job id
getStatus(model: string, requestId: string): Promise<GenerationStatus>
```

Four places change; the type checker flags any you miss:

1. **The provider:** `backend/src/providers/<name>/<name>.provider.ts` implementing
   `GenerationProvider`. Copy `seedance/seedance.provider.ts`; keep its error rules:
   - Network failure, 408, 429, 5xx → `throw new ProviderError(msg, true)` (retried).
   - Any other rejection → `new ProviderError(msg, false)` (variation fails at once).
   - A `submit` whose answer can't be read is **not** retryable: the job may already exist
     and be billed, and a retry would pay twice.
   - Every `fetch` has `signal: AbortSignal.timeout(...)`.
   - A finished-but-failed generation is a return value `{ state: 'failed', error }`,
     not a throw.
2. **Config:** `backend/src/config/env.schema.ts`: add the name to the
   `GENERATION_PROVIDER` enum, its key/URL/timeout variables, and a `superRefine` check
   that the key is set when that provider is chosen. Mirror them in `backend/.env.example`.
3. **Wiring:** a `case` in `backend/src/providers/providers.module.ts`.
4. **Models:** in `backend/src/providers/generation-models.ts`, add the name to the
   `provider` union and set it on the model(s) it runs, with the platform's real limits
   (source length, reference images, which controls it accepts). Keep
   `frontend/src/lib/options.ts` in sync (same ids and limits).

Add `<name>.provider.spec.ts` beside it with a mocked `fetch` (see `seedance.provider.spec.ts`):
request body, each status mapping, and retryable vs. not for each error kind.

## 6. Verify

```bash
cd backend
npx tsc --noEmit
npm run lint
npm test
GENERATION_PROVIDER=mock npm run test:e2e   # needs the Postgres container
cd ../frontend && npm run build
```

## Troubleshooting

| Symptom | Cause |
|---|---|
| `Invalid environment configuration ... GENERATION_PROVIDER` at start | Value is not one of the enum names in `env.schema.ts` |
| `SEEDANCE_API_KEY is required when GENERATION_PROVIDER is "seedance"` | Key empty in `backend/.env` |
| Upload answers 503 "Cloudinary is not configured" | `CLOUDINARY_*` empty |
| "X is not available on this server" when generating | Picked model's `provider` doesn't match `GENERATION_PROVIDER` |
| `npm install` fails with `reading 'edgesOut'` | Use `npm install --legacy-peer-deps` |
| e2e fails with `database unavailable` | `npm run db:up`, then `npx prisma migrate deploy` |
| On mock, every style returns the same video | Expected: mock replays the source clip. Styles only show on Seedance |
| "`ratio` must be `adaptive`… `duration` must be -1" | Seedance read a motion-transfer prompt as an edit; see "Styles read as new video" above |
| `omni_reference_task_type … not valid` | Value not accepted for this model/request; check the ModelArk docs and fix `toTaskBody()` |
| "unknown task status" or "returned no video" | Reply shape differs: fix `getStatus()` (status names, `content.video_url`) |
