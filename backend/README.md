# Picsart Variants — Backend

NestJS 12 API for Picsart Variants. Owns uploads, AI provider calls, job tracking,
storage, and video processing. AI/API keys live here only and never reach the frontend.

## Requirements

- Node.js 20+ (tested on 22)
- PostgreSQL (via `docker compose up -d postgres` from the repo root)
- fal.ai and Cloudinary credentials (needed from Stage 4 onward)

## Setup

```bash
npm install --legacy-peer-deps   # npm 11 arborist bug workaround
cp .env.example .env             # then fill in FAL_KEY / CLOUDINARY_*
npm run prisma:migrate           # apply migrations
npm run dev                      # nodemon: rebuild + restart on change
```

API base: `http://localhost:3000/api`

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Watch-mode dev server (nodemon → `nest build` + `node dist/main.js`) |
| `npm run dev:nest` | Watch-mode dev server via the Nest CLI |
| `npm run start:dev` | Alias for `dev:nest` |
| `npm run build` | Compile to `dist/` |
| `npm run start:prod` | Run compiled server |
| `npm test` | Unit tests (Vitest) |
| `npm run test:e2e` | E2E tests |
| `npm run lint` | oxlint |
| `npm run prisma:migrate` | `prisma migrate dev` |
| `npm run prisma:generate` | Regenerate Prisma Client |
| `npm run prisma:studio` | Open Prisma Studio |

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/api` | Sample root route |
| GET | `/api/health` | Liveness + database check |
| POST | `/api/videos` | Upload a video (multipart field `file`) |
| GET | `/api/videos` | List uploaded videos |
| GET | `/api/videos/:id` | Get one video |

Upload constraints come from env: `MAX_UPLOAD_MB` (default 100) and
`ALLOWED_VIDEO_MIME` (default `video/mp4,video/quicktime,video/webm`). Videos are stored
in Cloudinary under `CLOUDINARY_FOLDER`; metadata is extracted locally with FFprobe.

## Data Model

- **Video** — uploaded source footage + Cloudinary URL and FFprobe metadata
- **Job** — a transformation request (`QUEUED` → `PROCESSING` → `SUCCEEDED`/`FAILED`)
- **Variation** — one generated result belonging to a job

See `prisma/schema.prisma`.

## Project Conventions

- ESM project: relative imports end in `.js`.
- `src/main.ts` bootstraps the app, sets the `/api` prefix and CORS.
- `src/app.module.ts` is the root module.
- Config is validated with Joi in `app.module.ts`; missing `DATABASE_URL` fails startup.
- Tests use Vitest (`vi.fn()`, not `jest.fn()`).
