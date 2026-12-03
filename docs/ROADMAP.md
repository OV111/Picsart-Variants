# Roadmap

Eight implementation stages, foundation first, AI last. Each stage ends with something
runnable, and we do not move on until the stage works.

Legend: ✅ done · 🚧 in progress · ⬜ not started

## Architectural decisions (locked)

- **Keep the AI generation engine separate from the main backend.** The backend owns
  users, projects, uploads, jobs and results; the AI layer owns video analysis,
  transformation models and generation. Start as a module boundary behind an interface,
  split into its own service only when load demands it.
- **Do not build a video-generation model.** Integrate existing providers (fal.ai first)
  behind an internal `GenerationProvider` interface, so models can be swapped without
  touching the product.

## Stage 1 — Project Foundation & Architecture 🚧

- ✅ Repo structure (`frontend/`, `backend/`, `docs/`), `.gitignore`, env templates
- ✅ Docker Compose for PostgreSQL
- ✅ NestJS 12 scaffold (TypeScript, ESM), config module + Zod validation (env at boot,
  request params/bodies via `StandardSchemaValidationPipe`)
- ✅ Prisma connected to PostgreSQL; `Video` / `Job` / `Variation` schema + first migration
- ✅ File storage integration — Cloudinary behind a `StorageService` interface
- ✅ API structure — global `/api` prefix, CORS, health check (`GET /api/health`)
- ⬜ Authentication (deliberately deferred — see [Deferred](#deferred))

**Exit:** app boots, database reachable, `/api/health` green, secrets confined to the backend.

## Stage 2 — Main UI & Video Workspace ✅

- ✅ Upload interface (drag & drop, progress, recent uploads)
- ✅ Video preview player
- ✅ Transformation workspace + prompt editor (type, prompt, presets, variation count)
- ✅ Results grid, original/result comparison (synced playback), export
- ✅ Dashboard / project navigation (Create · Explore · Library · All generations, hash routes)
- ✅ Reference image uploader (up to 3 PNG/JPG/WebP, local preview; uploaded to storage in Stage 4)
- ✅ Generation settings panel (model, resolution, aspect ratio, duration, variation count, seed)

**Exit:** a user can upload a video, preview it and compose a transformation request.
Demo mode is acceptable here — no AI yet.

## Stage 3 — Video Processing Infrastructure 🚧

- ✅ Video validation (MIME allow-list, size limit, readable video track, 4–30 s duration;
  rejected with 400 before anything is stored)
- ✅ Metadata extraction (FFprobe: duration, display resolution incl. rotation, fps, codec,
  audio, size)
- ✅ Storage management (Cloudinary upload, persisted `Video` record)
- ✅ Background processing jobs: BullMQ on the Postgres backend (no Redis), `Video.status`
  lifecycle `UPLOADED → PROCESSING → READY / FAILED`, 3 retries with backoff, permanent
  failures skip retries, recovery sweep every 60 s for orphaned or stalled videos
- ✅ Video preprocessing to the Kling O1 Edit spec: H.264 .mp4, short side 720 px, 24–60 fps
  CFR, ≤10 s window from `trimStartSeconds`, output re-probed before READY → `processedUrl`
- ✅ Frame extraction (FFmpeg): poster plus 8 evenly spaced frames of the processed video →
  `posterUrl`, `frameUrls`
- 🚧 Trim window: pick a 3–10 s range from a longer upload (Kling O1 Edit's source limit) —
  replaces split-and-stitch, which drifts between chunks. Backend done: `POST /videos` takes
  `trimStartSeconds` (default 0 = first 10 s), validated up front. UI picker (chosen in the
  browser before upload) pending.

**Exit:** every upload becomes a normalized, frame-ready asset.

## Stage 4 — Motion Transfer Engine ⬜

- ⬜ Analyze the source video
- ⬜ Preserve original movement
- 🚧 Process reference images — UI tags each as Character / Product / Clothing; upload +
  storage of `{ url, kind }` pending in the backend
- ⬜ Apply visual transformations
- ⬜ Generate the transformed video
- ⬜ Handle generation errors

**Exit:** motion transfer works end to end on one fal.ai model.

## Stage 5 — Object Swap Engine ⬜

- ⬜ Identify objects and subjects
- ⬜ Select elements for replacement
- ⬜ Support object and character references
- ⬜ Replace selected elements
- ⬜ Preserve the rest of the scene
- ⬜ Maintain visual consistency

**Exit:** object swap works end to end and both engines share the same request shape.

## Stage 6 — AI Generation Orchestration ⬜

- ⬜ Prompt processing
- ⬜ Model/provider integration behind `GenerationProvider`
- ⬜ Generation job management
- 🚧 Queue and worker management — BullMQ on Postgres, retries, recovery sweep and graceful
  shutdown are in place (Stage 3 uses them); the generation queue plugs into the same setup
- ⬜ Progress tracking
- ⬜ Retry and failure handling
- ⬜ Generation history

**Exit:** both engines run through one job system with live status polling.

## Stage 7 — Results & Creative Tools 🚧

- ✅ Before/after comparison — full-screen drag slider, synced playback, variation switcher
- ✅ Video preview and export/download (download from the viewer)
- ✅ "More like this" (UI, mock generation): re-run a winning variation (same prompt, refs, settings, new seed) as
  a new `Job` on the same `Video`
- ⬜ Retry a single failed variation instead of the whole job (per-`Variation` rows already
  allow it) — the cheap stand-in for partial re-generation
- ⬜ Batch variants: one source × N prompt/reference sets in one submit (N `Job`s sharing a
  `videoId`) — "one shoot becomes 10 ads". No language/voice/lip-sync.
- ⬜ Video variations management
- ⬜ Generation history
- ⬜ Delete and manage projects

**Exit:** generated results are reusable, comparable assets rather than one-off outputs.

## Stage 8 — Optimization & Production ⬜

- ⬜ Performance optimization
- ⬜ GPU/API cost management
- 🚧 Usage limits and credits — UI prices per second (`seconds × resolution factor ×
  variations`, shown before Generate); enforce server-side against fal's per-second cost
- ⬜ Saved reference kits (character / product / brand sets, reusable across projects) —
  needs auth, since kits need an owner
- ⬜ Security hardening
- ⬜ Error monitoring
- ⬜ Deployment
- ⬜ Subscription and billing integration

**Exit:** the product is publicly launchable. (Billing is post-MVP; see
[PRODUCT.md](PRODUCT.md).)

## Milestones

| # | Name | Stages | Definition of done |
|---|---|---|---|
| 1 | **Working application** | 1–3 | Users can upload videos and prepare transformations. |
| 2 | **First AI capability** | 4 | Motion Transfer works end to end. |
| 3 | **Complete transformation product** | 5–7 | Both modes, generation management and exports work. |
| 4 | **Production-ready product** | 8 | Optimization, billing and deployment are in place. |

## Current position

Stages 1 and 2 are substantially complete. Stage 3 meets its exit criterion: every upload
becomes a normalized, frame-ready asset (`READY` with `processedUrl`, `posterUrl`,
`frameUrls`), and Milestone 1 (working application) is reached. The only open Stage 3 item is
the trim-window picker in the UI; the backend already accepts `trimStartSeconds`, and uploads
without one keep their first 10 s. Next up: Stage 4 on top of `processedUrl`.

## Deployment (decided, configs deferred)

- Frontend → Vercel (static Vite build)
- Backend → Render (always-on web service, not serverless)
- Database → Neon · Storage → Cloudinary · AI → fal.ai
- See [DEPLOYMENT.md](DEPLOYMENT.md)

## Deferred

- **Authentication** — anonymous usage until the generation flow is proven; add before
  public launch (User model, ownership on `Video`/`Job`, guards). Tracked in Stage 1.
- Deployment configs (`Dockerfile`, `render.yaml`, `vercel.json`, CI) — see
  [DEPLOYMENT.md](DEPLOYMENT.md).
- Billing / subscriptions — Stage 8, post-MVP.

## Provider-bound — deferred

These depend on what the fal.ai model supports, not on our product layer:

- **Masking / click-to-select:** Kling O1 Edit is prompt-only. Revisit in Stage 5 if a fal
  model accepts masks (SAM2 click-to-select then).
- **Partial re-generation:** no provider supports it; see per-variation retry in Stage 7.
- **4K / pro export:** provider-bound and off-target for casual creators.
- **Many reference images (e.g. 30):** Kling O1 Edit caps at 4; the UI follows the model cap.

## Open decisions

- ~~Which fal.ai video-to-video model to target~~ → Kling O1 Edit
  (`fal-ai/kling-video/o1/video-to-video/edit`); Stage 3's output format follows its limits
- Variation count per job (default 4?)
- Export format(s)
- When to split the AI engine out of the backend process (interface first, service later)
- Changing the trim window after upload: today it means re-uploading. Allowing it would
  re-process a READY video that a generation may already be using.
- Orphaned originals: if saving the `Video` row fails after the Cloudinary upload, the file
  stays in storage. Needs a periodic cleanup before launch (Stage 8).
