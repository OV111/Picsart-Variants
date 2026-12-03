# Deployment Plan

> **Status: decided, not configured yet.** Configs (Dockerfile, `render.yaml`,
> `vercel.json`, CI) are intentionally deferred until the MVP is built.

## Target stack

| Piece | Service | Notes |
|---|---|---|
| Frontend | **Vercel** | Static Vite build (`npm run build` → `dist`) |
| Backend | **Render** | Always-on Node web service (Docker or native Node) |
| Database | **Neon** | Serverless PostgreSQL, Prisma-friendly |
| Storage | **Cloudinary** | Already integrated |
| AI | **fal.ai** | External API, called from the backend only |

## Why this shape

- The backend runs **FFmpeg/FFprobe**, accepts video uploads, and runs **long AI jobs**,
  so it must be an always-on process — not a serverless function.
- Vercel is a great fit for the static React frontend, not for the backend.
- Neon gives managed Postgres with a free tier; Prisma works well with it.
- Cloudinary and fal.ai stay external; no S3 or GPU infrastructure needed for the MVP.

## Required at deploy time (later)

1. **Backend Dockerfile** — Node 22. `ffmpeg-static` / `ffprobe-static` are bundled, so
   no system FFmpeg install is required.
2. **Prisma** — run `prisma generate` after install and `prisma migrate deploy` on release.
3. **Env vars (backend)** — `DATABASE_URL`, `FAL_KEY`, `CLOUDINARY_CLOUD_NAME`,
   `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`,
   `FRONTEND_ORIGIN`, `PORT`, `MAX_UPLOAD_MB`, `ALLOWED_VIDEO_MIME`.
4. **Env vars (frontend)** — `VITE_API_BASE_URL` pointing at the Render URL.
5. **CORS** — `FRONTEND_ORIGIN` set to the Vercel URL.
6. **Async generation** — in-process queue is acceptable for the MVP on Render; move to
   Redis + BullMQ when volume requires it.

## Rough MVP cost

- Vercel: free tier
- Render: free/starter tier (free instances sleep; use a paid instance for reliable jobs)
- Neon: free tier
- Cloudinary: free tier
- fal.ai: pay-per-use

## Deferred

- Dockerfile
- `render.yaml` / Render dashboard setup
- `vercel.json` / Vercel project setup
- CI/CD workflow
- Custom domains, monitoring, backups
