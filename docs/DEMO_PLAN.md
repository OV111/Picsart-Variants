# Demo plan — product team lead

Present the full product live, with the AI model replaced by prepared before/after clips.
Everything except the model call is the real app. Why and how the mock works:
[ROADMAP.md → Product demo](ROADMAP.md#product-demo--mocked-ai-). Clips, prompts and
references: [demo/README.md](../demo/README.md).

Legend: ✅ done · 🚧 in progress · ⬜ not started

## The cases

| # | Feature | Upload | Reference (`demo/references/`) | Prompt ("Inspire me" writes it) | Variations |
|---|---|---|---|---|---|
| 1 | Motion transfer | `motion-shed.mp4` — guy at a garden shed | `motion-shed-jet-style.jpg` as Style | "Move him from the backyard shed to a private jet on the airfield. Keep his movement, timing and camera exactly the same." | 1 (automatic) |
| 2 | Object swap | `swap-car.mp4` — silver VW Golf | `swap-car-ferrari-product.jpg` as Product | "Replace the silver hatchback with a red Ferrari sports car." | 1 (automatic) |
| 3 | Character | not found yet | Character still from the result | written once the clip is in | — |

## Stages

### 1. Mock engine ✅
- ✅ Mock provider returns prepared results for known source clips (matched on file name)
- ✅ `demo/` folder and `scenarios.json`; the backend refuses to start if a clip is missing
- ✅ Mock generations survive a backend restart

### 2. Demo clips 🚧 (presenter finds, engineering adds)
- ✅ Case 1 — motion transfer: shed → private jet
- ✅ Case 2 — object swap: VW Golf → Ferrari (both clips cut to 10 s to line up)
- ⬜ Case 3 — character: same scene and movement, a different person
- ⬜ Optional: up to 4 results per case, to demo with 4 variations

### 3. Reference images 🚧
- ✅ Case 1: style still (white jet on the runway)
- ✅ Case 2: product still (red Ferrari)
- ⬜ Case 3: character still, after stage 2

### 4. Prompts and "Inspire me" ✅
- ✅ One prompt per case in `scenarios.json`
- ✅ "Inspire me" writes the case prompt for a demo clip (`GET /api/demo/scenarios`); random
  ideas for anything else, and nothing at all on the real fal.ai provider

### 5. Demo polish ✅
- ✅ Results arrive one by one (each run takes 10–20 s) instead of all at the same second
- ✅ Variation count follows the clip: uploading a demo clip sets variations to its number
  of prepared results (1 for both cases today), so no card repeats a clip
- ✅ Aspect chip shows "1.89:1" for odd sizes instead of a raw fraction ("53:28")

### 6. End-to-end test 🚧 (engineering)
- ✅ Cases 1 and 2 in the browser (2026-12-04): upload → mode → reference → Inspire me →
  Generate → compare → More like this → Library / All generations all work; download URL
  fetches fine (not clicked, to avoid saving a file)
- ✅ Survived a backend restart mid-generation: the recovery sweep picked the variation up
  within a minute and it finished
- ✅ Fixed: the jet result was 20 MB (1080p60), so case 1 took ~50 s; re-encoded to 720p30
  (2 MB), the same size class as the other clips
- ✅ Re-checked after the fixes: case 1 from Generate to result in 22 s (was 51 s), variations
  set to ×1 automatically, aspect chip "1.89:1"
- ⬜ Case 3, once the clip exists

### 7. Rehearsal and backup ⬜ (presenter)
- ⬜ Run all cases start to finish (about 5–7 minutes)
- ⬜ Screen recording of the full flow, as the fallback if the live run fails: on Windows,
  focus the browser and press Win+Alt+R to start and stop (Xbox Game Bar; the file lands in
  Videos\Captures). Record on a fresh demo board, at the window size you will present at
- 🚧 Closing slide: copy, 30-second script and likely questions are in
  [DEMO_SLIDE.md](DEMO_SLIDE.md); turn it into the actual slide

### 8. Demo day ⬜ (presenter)
- ✅ `npm run demo` (in `backend/`): the mock model on its own database `variants_demo`, so
  the board and Library start empty and development data stays where it is
- ⬜ Follow the runbook below

## Demo-day runbook

Windows terminal, from the repository folder. Stop the normal dev backend first: both use
port 3000.

```
docker compose up -d            # database
cd backend
npm run demo                    # demo backend: empty board, mock model, prepared clips
# second terminal
cd frontend
npm run dev                     # http://localhost:5173
```

1. Before the meeting, if you rehearsed on the demo backend: stop it (Ctrl+C) and start it
   with `npm run demo -- --fresh`. This wipes **only** `variants_demo`, never the dev
   database, so the board and Library are empty again.
2. Check the backend log says `Loaded 2 demo scenario(s)` (3 once case 3 is in).
3. Open `demo/videos` and `demo/references` in Explorer next to the browser; keep the
   backup recording open in another tab.
4. Each case takes about 20 s from Generate to result; the first run of each case after a
   start is a few seconds slower because it uploads its prepared clip.

After the demo: Ctrl+C, then `npm run dev` brings the normal backend and its data back.

## Rules on stage
- Between cases: remove the video (× on the slot), remove the reference, and **clear the
  prompt** — with text in the box the button is "Enhance", not "Inspire me".
- Variations set themselves to the number of prepared results when a demo clip is uploaded.
- A result takes about 15–30 s; talk over the progress card.
- Upload only the **source** clips, with their names unchanged; the app recognises them by name.
- Any other video comes back unchanged.
- Keep the prompt in line with the result, or use "Inspire me".
