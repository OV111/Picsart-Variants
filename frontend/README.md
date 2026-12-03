# Picsart Variants — Frontend

React 19 + Vite + TypeScript + Tailwind CSS 4 + shadcn/ui.

The studio flow: **upload → preview → describe a transformation → generate → compare →
export**. The backend owns uploads, storage, and AI calls; this app never sees API keys.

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
| `VITE_MOCK_GENERATION` | `true` simulates generation locally; `false` calls `/api/jobs` |

Demo mode is enabled in `.env.example` so the full flow works before the AI backend
(Stage 4) is wired. Set `VITE_MOCK_GENERATION=false` once the jobs API is live.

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
│   ├── studio/          # Upload, preview, transformation, progress, results, compare
│   └── ui/              # shadcn/ui primitives
├── hooks/
│   └── use-studio.ts    # Studio state machine + polling/mock generation
├── lib/
│   ├── api.ts           # Typed API client (native fetch + XHR upload progress)
│   ├── mock.ts          # Demo generation adapter
│   ├── format.ts        # Duration/size/date formatting
│   └── types.ts         # Shared API types
├── App.tsx
└── main.tsx
```

## Notes

- Upload progress uses `XMLHttpRequest`; the rest of the API uses native `fetch`.
- The video preview and compare view use the Cloudinary URLs returned by the backend.
- Export downloads the selected variation (falls back to opening the asset if the
  cross-origin fetch is blocked).
