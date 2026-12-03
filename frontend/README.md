# Picsart Variants — Frontend

React 19 + Vite + TypeScript + Tailwind CSS 4 + shadcn/ui.

A dark, Picsart-style studio. The first page is **Create**: a template carousel, a
generation grid, and a composer pinned to the bottom. The backend owns uploads, storage,
and AI calls; this app never sees API keys.

## Requirements

- Node.js 20+ (tested on 22)
- The backend running at `http://localhost:3000`

## Setup

```bash
npm install --legacy-peer-deps   # npm 11 arborist bug workaround
cp .env.example .env
npm run dev
```

App: http://localhost:5173

## Environment

| Variable | Description |
|---|---|
| `VITE_API_BASE_URL` | Backend base URL (default `http://localhost:3000`) |

## Scripts

| Script | Description |
|---|---|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Type-check + production build to `dist/` |
| `npm run preview` | Preview the production build |
| `npm run lint` | oxlint |

## Structure

```
src/
├── components/
│   ├── composer/        # Source slot, prompt, mode switch, settings, generate
│   ├── layout/          # App shell, sidebar, top bar
│   └── ui/              # shadcn/ui primitives
├── pages/
│   └── create/          # Create page, empty state, templates, generation grid
├── hooks/
│   └── useComposer.ts   # Upload, prompt state and demo generation
├── lib/
│   ├── api/             # client.ts, videos.ts, index.ts
│   ├── types/           # video.ts, generation.ts, index.ts
│   ├── format.ts
│   ├── mock.ts
│   ├── options.ts
│   └── templates.ts
├── App.tsx
└── main.tsx
```

Each folder exposes its public surface through an `index.ts`.

## Notes

- Uploads are real: `POST /api/videos`, Cloudinary, then the video appears in the composer.
- Generation is simulated on the Create page until the jobs API lands. Variations are
  derived from the uploaded clip with Cloudinary effects.
- Reference images and the other pages (Board, Library, Result detail) are not wired yet.
