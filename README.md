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
- **AI:** Seedance 2.5 (BytePlus ModelArk); Kling O1 Edit via fal.ai; a mock provider for demos
- **Storage:** Cloudinary
- **Video processing:** FFmpeg + FFprobe
- **HTTP:** Native Fetch API

## Prerequisites

- Node.js 20+ (tested on 22)
- Docker (for PostgreSQL)
- A Seedance (BytePlus ModelArk) API key — optional, the mock provider runs without one
- A [Cloudinary](https://cloudinary.com) account

## Quick Start

```bash
npm run install:all
npm run db:up
cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env
cd backend && npx prisma generate && npx prisma migrate deploy && cd ..
npm run dev:api    # terminal 1, http://localhost:3000
npm run dev:web    # terminal 2, http://localhost:5173
```

Fill the `CLOUDINARY_*` values first. **Full guide, including how to connect Seedance and
add a provider: [docs/SETUP.md](docs/SETUP.md).**

## Documentation

- [Product intro](docs/SHORT_INTRO.md)
- [Setup & connecting Seedance](docs/SETUP.md)
- [Roadmap](docs/ROADMAP.md)
- [Deployment plan](docs/DEPLOYMENT.md) (Vercel + Render + Neon; configs deferred)

## Status

Upload, processing, background generation jobs (retries, cancel, recovery) and the studio UI
are done and tested. Seedance 2.5 is wired but not yet run against the live API; see
[docs/SETUP.md](docs/SETUP.md#seedance-limits-to-confirm-on-the-first-real-runs).

> If `npm install` fails with `Cannot read properties of null (reading 'edgesOut')`,
> use `npm install --legacy-peer-deps` (npm 11 arborist bug with the Vitest peer set).
