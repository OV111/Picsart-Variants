# Roadmap

Each stage ends with something runnable. We do not move on until the stage works.

## Stage 0 — Foundation ✅
- Repo skeleton (`frontend/`, `backend/`, `docs/`)
- `.gitignore`, env templates
- Docker Compose for PostgreSQL
- README + product / architecture docs

## Stage 1 — Backend Core ✅
- Scaffold NestJS 12 (TypeScript, ESM)
- Config module + env validation (Joi)
- Prisma connected to PostgreSQL
- `Video` / `Job` / `Variation` schema + first migration
- Health check endpoint (`GET /api/health`) + unit tests

## Stage 2 — Upload Pipeline ✅
- Multipart video upload endpoint (`POST /api/videos`)
- Validation (MIME allow-list, size limit)
- Cloudinary upload behind a `StorageService` interface
- FFprobe metadata extraction (duration, resolution, size)
- Persist `Video` record
- List + detail endpoints
- Unit + e2e tests (7 unit, 1 e2e passing)

## Stage 3 — Frontend Shell ✅
- Scaffold React 19 + Vite + Tailwind 4 + shadcn/ui
- Upload flow (drag & drop, progress, recent uploads) + video preview player
- Transformation form (type, prompt, presets, variation count)
- Job status polling wired for the real API, plus a local demo-generation mode
- Results grid + original/result comparison (synced playback) + export
- Production build passes

## Stage 4 — AI Transformation
- fal.ai video-to-video integration (one model)
- Async job execution
- Multiple variations per job
- Error handling + retry

## Stage 5 — MVP Hardening
- Progress/loading states
- Input validation and error UX
- Demo seed data
- Documentation pass

## Deployment (decided, configs deferred)
- Frontend → Vercel
- Backend → Render (always-on, not serverless)
- Database → Neon
- Storage → Cloudinary · AI → fal.ai
- See [DEPLOYMENT.md](DEPLOYMENT.md)

## Deferred for MVP
- **Authentication** — anonymous usage until the generation flow is proven; add before
  public launch (User model, ownership on Video/Job, guards).
- Deployment configs — see [DEPLOYMENT.md](DEPLOYMENT.md).

## Open Decisions
- Which fal.ai video-to-video model to target
- Variation count per job (default 4?)
- Export format(s)
