# Picsart Variants

AI-powered video transformation and creative variation studio.

Upload a video, transform products, clothing, backgrounds, lighting, or style with AI,
and generate multiple creative variations — while preserving the original motion and
composition.

> **One video. Multiple creative possibilities.**

## Repository Layout

```
Variants/
├── backend/          # NestJS API (uploads, AI, jobs, storage)
├── frontend/         # React 19 + Vite + Tailwind 4 + shadcn/ui
├── docs/             # product spec, architecture, roadmap
├── docker-compose.yml
└── package.json      # root helper scripts
```

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui
- **Backend:** NestJS, TypeScript
- **Database:** PostgreSQL + Prisma
- **AI:** fal.ai (video-to-video)
- **Storage:** Cloudinary
- **Video processing:** FFmpeg + FFprobe
- **HTTP:** Native Fetch API

## Prerequisites

- Node.js 20+ (tested on 22)
- Docker (for PostgreSQL)
- A [fal.ai](https://fal.ai) API key
- A [Cloudinary](https://cloudinary.com) account

## Quick Start

1. **Install dependencies**

   ```bash
   cd backend && npm install
   cd ../frontend && npm install
   ```

2. **Start PostgreSQL**

   ```bash
   npm run db:up
   ```

   Database is exposed on `localhost:5433` (user/password/db: `variants`).

3. **Configure environment**

   ```bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env
   ```

   Fill in `FAL_KEY` and the `CLOUDINARY_*` values in `backend/.env`.

4. **Run**

   ```bash
   cd backend && npm run start:dev
   cd frontend && npm run dev
   ```

   Frontend: http://localhost:5173 · API: http://localhost:3000

## Documentation

- [Product spec](docs/PRODUCT.md)
- [Pitch & product brief](docs/PITCH-BRIEF.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Roadmap](docs/ROADMAP.md)
- [Deployment plan](docs/DEPLOYMENT.md) (Vercel + Render + Neon; configs deferred)

## Status

**Stage 3 — Frontend Shell** complete. Next: AI transformation (fal.ai).

Frontend: http://localhost:5173 · API: http://localhost:3000

> The frontend runs in **demo generation mode** (`VITE_MOCK_GENERATION=true`) until the
> fal.ai jobs API lands in Stage 4. Uploads are real; variations are simulated locally.

## API (so far)

| Method | Path | Description |
|---|---|---|
| GET | `/api/health` | Liveness + database check |
| POST | `/api/videos` | Upload a video (multipart field `file`) |
| GET | `/api/videos` | List uploaded videos |
| GET | `/api/videos/:id` | Get one video |

> If `npm install` fails with `Cannot read properties of null (reading 'edgesOut')`,
> use `npm install --legacy-peer-deps` (npm 11 arborist bug with the Vitest peer set).
