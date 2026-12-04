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

**Demo:** not blocking. The demo runs anonymously on one local or staging instance; auth stays
deferred until public launch.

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

**Demo:** done; this is the first half of the demo flow. Polish pass only (empty states,
copy, loading states) during the demo rehearsal.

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

**Demo:** not blocking. The prepared demo clips are already 4–10 s, so the trim picker is not
needed on stage; longer uploads still work and keep their first 10 s. The mock renders its
looks from `processedUrl`, so the demo depends on this stage working as it does today.

## Stage 4 — Motion Transfer Engine 🚧

- ✅ Analyze the source video — done by the model; we send the normalized `processedUrl`
  (Stage 3), never the original upload
- ✅ Preserve original movement — Kling O1 Edit keeps motion and timing; output length equals
  the source length (it has no resolution, aspect or duration inputs)
- ✅ Process reference images — `POST /api/references`: PNG/JPEG/WebP, ≤10 MB, ≥300 px per
  side, aspect 2:5–5:2, checked from the file's own bytes. Each is tagged `style` /
  `character` / `product` / `clothing`; max 4; jobs refer to them by id, never by a
  client-supplied URL
- ✅ Apply visual transformations — prompt builder sends references in a fixed order (style
  first) and addresses them as `@ImageN` with one instruction per kind
- ✅ Generate the transformed video — `POST/GET /api/jobs`; one `generation` queue job per
  variation submits once, then re-polls through delayed jobs (no worker slot held while the
  model runs); the result is copied into Cloudinary under the variation id
- ✅ Handle generation errors — retries with backoff, permanent failures (rejected input,
  failed generation, 15-minute deadline) skip retries, partial results are kept (a job
  succeeds if at least one variation does), recovery sweep every 60 s
- ✅ Frontend on the real jobs and references API (no mock generation in the composer)
- ⬜ Real fal.ai run — `FalProvider` is written and tested against mocked HTTP but has never
  called fal.ai; needs `FAL_KEY` and budget (about $0.17 per second of output). **After the
  demo**, once there is a budget decision.
- ⬜ End-to-end browser test (upload → references → generate → compare) — **before the
  demo**: it is the same path as the demo script, so it doubles as the rehearsal

**Provider modes:** `GENERATION_PROVIDER=mock` (default, free: after ~10 s returns the
prepared demo result for a demo clip, otherwise the source video back; see
[Product demo](#product-demo--mocked-ai-)) and `fal` (required in production; the app refuses
to boot in production on `mock`).

**Exit:** motion transfer works end to end on one fal.ai model. So far the flow is verified
on the mock provider only.

## Product demo — mocked AI 🚧

Stage-by-stage checklist and the cases: [DEMO_PLAN.md](DEMO_PLAN.md).

**Why:** the next milestone is showing the product to the product team lead, not proving a
model. The demo is about the product flow (upload → references → prompt → variations →
compare → export), so we do not pay for or depend on fal.ai for it. Today's mock "generates"
the source video back unchanged, which on screen looks like the product did nothing; the
demo needs results that visibly differ from the original and from each other.

**Approach:** prepared before/after clips, replayed by the mock. Keep `GenerationProvider` as
the seam and change only the mock. The rest of the system (upload, processing, queue,
retries, polling, progress, storage, compare viewer) runs for real, so the demo exercises the
same code production will. How to add clips: [demo/README.md](../demo/README.md).

- ✅ Demo scenarios: `demo/scenarios.json` maps a source clip to its prepared results
  (`demo/videos/`). Uploading that source (matched on file name) makes each variation return
  the next prepared result; "More like this" cycles on. Any other upload still gets its
  source back, as before.
- ✅ Prepared results go to storage once per process (key `demo/<scenario>/<clip>`), then
  through the normal store step like any provider output
- ✅ Fails at boot, not on stage: a broken manifest or a missing clip stops the backend
  with the scenario and file name; an absent `demo/` folder just means no scenarios
- ✅ Mock survives a restart: the request id carries the submit time and result URL, so a
  backend restart mid-demo no longer fails every in-flight variation
- ✅ Reference images per case in `demo/references/` (stills cut from the result clips), so
  the reference upload is part of the story
- ✅ "Inspire me" writes the case prompt for a demo clip (`GET /api/demo/scenarios`, empty
  unless the provider is `mock`); other uploads keep the random ideas
- 🚧 Clips, one scenario per feature, sources 4–10 s: motion transfer (shed → private jet) and
  object swap (VW Golf → Ferrari) are in, one result each (demo with 1 variation); character
  still to find. Results should be real model output or clearly labelled as illustrative
- ✅ Realistic pacing: each mock run takes 10–20 s, so the grid fills in one card at a time
- ✅ `npm run demo` (backend): mock model on its own `variants_demo` database, so the demo
  board starts empty without touching development data; `-- --fresh` resets it
- ✅ Demo clips set the variation count to their number of prepared results
- ⬜ Demo script and backup: the prompt to type per scenario (`prompt` in the manifest), a
  rehearsed click path, and a screen recording of the full flow in case the live run fails
- ⬜ What is real vs. simulated, stated in one slide: everything except the model call is
  production code; the model is Kling O1 Edit via fal.ai, ~$0.17 per output second, one
  env switch (`GENERATION_PROVIDER=fal`) away

**Not in scope:** no demo-only code paths in the frontend; the presenter uses the normal
app. Say in the deck that results are prepared clips and which model produces them for real.

**Exit:** a non-engineer can run the full flow in front of the team lead on mock for motion
transfer, object swap and character replacement, get 4 different results each, compare and
download them, with a recorded fallback ready.

## Stage 5 — Object Swap Engine 🚧

Object Swap runs through the same job system and the same Kling O1 Edit endpoint as Motion
Transfer; the mode only changes the prompt.

- ⬜ Identify objects and subjects — needs a vision step over `frameUrls`; deferred until
  prompt-only swaps prove too imprecise
- ⬜ Select elements for replacement — same: today the user names the object in the prompt
- ✅ Support object and character references — same reference upload and kinds as Stage 4;
  object mode defaults new references to `product`
- ✅ Replace selected elements — `mode: 'object'` is stored as `OBJECT_SWAP` and queued like
  any job; the composer's Object swap tab is enabled
- ✅ Preserve the rest of the scene — object-mode prompts end with a keep-everything-else
  instruction (the model has no masks, so it has to be said in words)
- 🚧 Maintain visual consistency — depends on how well the model honours that instruction;
  needs a real fal.ai run to judge

**Exit:** object swap works end to end and both engines share the same request shape.

Notes:
- No new backend module: Object Swap is a `mode` on the existing job, so retries, recovery
  and polling are shared with Motion Transfer.
- The only code difference between the modes is the prompt (`prompt-builder.ts`); providers
  take a finished prompt and never see the mode.
- Open until a real fal.ai run: the exit criterion is met on the mock provider only.
- **Demo:** show the Object swap tab with a prepared object-swap scenario; the
  real-vs-simulated slide says the results are prepared clips.
  Visual-consistency judgement waits for the real run, after the demo.

## Stage 6 — AI Generation Orchestration 🚧

- ✅ Prompt processing — prompt builder for Motion Transfer and Object Swap
- ✅ Model/provider integration behind `GenerationProvider` — fal.ai (Kling O1 Edit) and mock
- ✅ Generation job management — `Job` → N `Variation`, jobId = variation id (deduped enqueue)
- ✅ Queue and worker management — BullMQ on Postgres; `generation` queue with env-tuned
  concurrency, graceful shutdown, recovery sweep
- ✅ Progress tracking — job status and 0–100 progress rolled up from variations under a row lock
- ✅ Retry and failure handling — see Stage 4
- 🚧 Generation history — `GET /api/jobs` (cursor-paged) exists and the board loads from it

**Exit:** both engines run through one job system with live status polling.

**Demo:** done for the demo's needs; this is the part to point at when asked "is this real?".
The live progress and the Library page are on screen, so they run on the real job system
with only the model mocked.

## Stage 7 — Results & Creative Tools 🚧

- ✅ Before/after comparison — full-screen drag slider, synced playback, variation switcher
- ✅ Video preview and export/download (download from the viewer)
- ✅ "More like this": re-run a winning variation (same prompt, refs, settings, new seed) as
  a new `Job` on the same `Video`, through the jobs API
- ⬜ Retry a single failed variation instead of the whole job (per-`Variation` rows already
  allow it) — the cheap stand-in for partial re-generation
- ⬜ Batch variants: one source × N prompt/reference sets in one submit (N `Job`s sharing a
  `videoId`) — "one shoot becomes 10 ads". No language/voice/lip-sync.
- ⬜ Video variations management
- ⬜ Delete and manage projects (no delete endpoints exist yet)

Generation history is tracked in Stage 6.

**Exit:** generated results are reusable, comparable assets rather than one-off outputs.

**Demo:** compare, download and "More like this" are the closing beats and already work.
Batch variants is the strongest story for a product lead ("shoot once, transform endlessly")
and is a **stretch goal** for the demo: worth building first after the mock if time allows,
since it is N ordinary jobs and needs no provider work. If it is not built, show it as a
mockup slide. The rest of the stage waits until after the demo.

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

**Demo:** not blocking. The credit estimate shown before Generate is the cost talking point,
but its numbers are placeholders (1 credit per second); quote the real figure (~$0.17 per
output second on fal) from the slide, not from the UI. Deployment is only needed if the demo
is given remotely; otherwise run it locally.

## Milestones

| # | Name | Stages | Definition of done |
|---|---|---|---|
| 1 | **Working application** | 1–3 | Users can upload videos and prepare transformations. |
| 1.5 | **Product demo** | Demo (+ 4 e2e test) | Full flow shown to the product team lead on the mocked model, with a recorded fallback. |
| 2 | **First AI capability** | 4 | Motion Transfer works end to end. |
| 3 | **Complete transformation product** | 5–7 | Both modes, generation management and exports work. |
| 4 | **Production-ready product** | 8 | Optimization, billing and deployment are in place. |

## Current position

Stages 1 and 2 are substantially complete. Stage 3 meets its exit criterion: every upload
becomes a normalized, frame-ready asset (`READY` with `processedUrl`, `posterUrl`,
`frameUrls`), and Milestone 1 (working application) is reached. The only open Stage 3 item is
the trim-window picker in the UI; the backend already accepts `trimStartSeconds`, and uploads
without one keep their first 10 s.

Stage 4 is built and verified end to end on the mock provider: reference upload, jobs API,
the generation worker with retries and a recovery sweep, and the frontend wired to it. What
remains is a real fal.ai run (needs a key and budget) and the browser end-to-end test. Most
of Stage 6 landed with it, since the worker, provider interface and progress tracking are the
same code. Stage 5 reuses it: Object Swap differs only in the prompt, and its tab is
enabled. It has not yet been run against real fal.ai.

**Next:** the product demo for the product team lead, on a mocked model (see
[Product demo](#product-demo--mocked-ai-)). The real fal.ai run waits until after the demo
and a budget decision; nothing in the demo work blocks it, since it only changes the mock.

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

- **Masking / click-to-select:** Kling O1 Edit is prompt-only. Stage 5 shipped without it
  (the user names the object in the prompt). Revisit if real swaps prove too imprecise, or
  if a fal model accepts masks (SAM2 click-to-select then).
- **Partial re-generation:** no provider supports it; see per-variation retry in Stage 7.
- **4K / pro export:** provider-bound and off-target for casual creators.
- **Many reference images (e.g. 30):** Kling O1 Edit caps at 4; the UI follows the model cap.

## Open decisions

- ~~Which fal.ai video-to-video model to target~~ → Kling O1 Edit
  (`fal-ai/kling-video/o1/video-to-video/edit`); Stage 3's output format follows its limits
- Free generation path: Hugging Face Spaces were evaluated and rejected as the engine. The
  one video-to-video Space (Lightricks LTX) failed on its video-to-video endpoint, and the
  free ZeroGPU quota is about 1–2 short clips a day. Until there is a budget the app runs on
  the mock provider, and the product demo is built on it by design.
- Object Swap prompt wording: the keep-everything-else guard in `prompt-builder.ts` is
  untested against the real model. Judge it on the first real fal.ai run and tune the
  sentence there; if it still alters the scene, that is the signal to build detection and
  selection (a vision step over `frameUrls`) instead of tuning further.
- Variation count per job (default 4?)
- Export format(s)
- When to split the AI engine out of the backend process (interface first, service later)
- Changing the trim window after upload: today it means re-uploading. Allowing it would
  re-process a READY video that a generation may already be using.
- Orphaned originals: if saving the `Video` row fails after the Cloudinary upload, the file
  stays in storage. Needs a periodic cleanup before launch (Stage 8).
