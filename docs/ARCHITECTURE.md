# Architecture

## Overview

Two separate applications in one repository. The backend is the only thing that talks to
AI providers, storage, and the database. **AI keys never reach the frontend.**

```
┌─────────────────────┐        HTTP/JSON        ┌──────────────────────────┐
│  frontend (React)   │ ──────────────────────► │  backend (NestJS)        │
│  Vite + Tailwind 4  │ ◄────────────────────── │  REST API                │
│  shadcn/ui          │      poll job status    │                          │
└─────────────────────┘                         └───────────┬──────────────┘
                                                            │
                        ┌───────────────────────────────────┼──────────────────────────┐
                        │                                   │                          │
                        ▼                                   ▼                          ▼
                 ┌─────────────┐                    ┌────────────────┐         ┌──────────────┐
                 │ PostgreSQL  │                    │   Cloudinary   │         │   fal.ai     │
                 │  (Prisma)   │                    │  video storage │         │ video-to-video│
                 └─────────────┘                    └────────────────┘         └──────────────┘
                        │
                        ▼
                 ┌─────────────┐
                 │ FFmpeg/     │
                 │ FFprobe     │
                 │ (local)     │
                 └─────────────┘
```

## Responsibilities

### Frontend
- Upload UI and video preview
- Transformation form (type + prompt)
- Job status polling
- Results grid and original/result comparison
- Export/download

### Backend
- Video upload intake and validation
- Cloudinary storage
- AI provider communication (fal.ai)
- Transformation requests and job tracking
- Video processing / metadata (FFmpeg + FFprobe)

## Data Model (initial)

- **Video** — id, original filename, Cloudinary URL, duration, width, height, size, createdAt
- **Job** — id, videoId, status (`queued` | `processing` | `succeeded` | `failed`),
  transformationType, prompt, error, timestamps
- **Variation** — id, jobId, Cloudinary URL, status, provider metadata, createdAt

## Stack

| Layer | Choice |
|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS 4, shadcn/ui |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL + Prisma |
| AI | fal.ai video transformation models |
| Storage | Cloudinary |
| Video processing | FFmpeg + FFprobe (`ffmpeg-static` / `ffprobe-static`) |
| HTTP | Native Fetch API |

## Security Notes

- All provider credentials live in backend env only.
- Validate upload MIME types and size limits.
- Never trust client-provided URLs; derive storage URLs server-side.
