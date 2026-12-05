# Deployment

The current deploy is the **demo**: the real app with the mock provider, which returns the
prepared clips in `demo/` instead of calling fal.ai. Nothing in it costs per generation.

| Piece | Service | Config |
|---|---|---|
| Frontend | Vercel | root directory `frontend`, Vite preset |
| Backend | Render (Docker web service) | `render.yaml`, `backend/Dockerfile` |
| Database | Neon (Postgres; also holds the job queue in schema `bullmq`) | — |
| Storage | Cloudinary | — |

The backend runs FFmpeg and background workers, so it must be an always-on process, not
serverless. The image bundles `demo/` and runs `prisma migrate deploy` on every start.

## First deploy

1. **Push** the branch with `render.yaml`, `backend/Dockerfile` and `demo/` to GitHub.
2. **Neon**: create a project and copy the **direct** connection string (the host without
   `-pooler`). The queue keeps long-lived connections that the pooler breaks.
3. **Render**: New → Blueprint → pick the repo. It reads `render.yaml` and asks for:
   - `DATABASE_URL`: the Neon string from step 2
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `FRONTEND_ORIGIN`: put `https://example.com` for now, fixed in step 5

   When it is live, `https://<service>.onrender.com/api/health` returns `"status":"ok"`
   and `/api/demo/scenarios` lists the demo cases.
4. **Vercel**: Add New → Project → pick the repo, set **Root Directory** to `frontend`,
   and add `VITE_API_BASE_URL=https://<service>.onrender.com`. Deploy.
5. **Back on Render**: set `FRONTEND_ORIGIN` to the Vercel URL (no trailing slash). The
   browser blocks every API call until this matches. Render redeploys on save.

Every push to the connected branch redeploys both.

## Environment

`NODE_ENV=production` refuses to start unless `GENERATION_PROVIDER` is set explicitly:
`mock` for the demo, `seedance` (plus `SEEDANCE_API_KEY`) or `fal` (plus `FAL_KEY`) for
real generations. `render.yaml` sets `mock`. Full list and defaults: `backend/.env.example`.

## Connect Seedance

1. In `backend/.env`: `SEEDANCE_API_KEY=<ModelArk API key>`. If your account calls models
   through endpoints, also set `SEEDANCE_MODEL_ID=ep-...`; outside ap-southeast, set
   `SEEDANCE_BASE_URL`.
2. `npm run check:seedance` (from `backend/`) confirms the key without spending anything.
3. `GENERATION_PROVIDER=seedance`, restart the backend.

Object swap runs as Seedance's video edit (keeps the clip's frame and length; the picked
objects become words in the prompt). Motion transfer runs as a reference task that takes
only the motion and camera from the clip and uses the chosen aspect, length and resolution.
Seedance 2.5 rejects source clips and reference images that show real people's faces; such
a variation fails with ModelArk's reason.

## Before switching to a real provider

The API has no authentication or rate limiting. On the mock that only costs Cloudinary
storage; on Seedance or fal.ai anyone with the URL spends real money. Add both first.

## Not set up

CI, error tracking, database backups, custom domain.
