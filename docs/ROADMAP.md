# Roadmap

**Goal:** the team lead clones the repo, adds his Seedance 2.5 key to `backend/.env`, flips one
switch, and every feature works on the real model.

✅ done · 🚧 in progress · ⬜ not started

---

## Stage 0 — Foundation ✅

Upload, video processing, references, job queue, retries, compare viewer, download.  
Already built and tested.w

## Stage 1 — Studio panel UI ✅

Left panel with style picker, source video, settings, references, prompt, model, Generate.

## Stage 2 — Multi-style backend ✅

- ✅ Each variation stores its own style, intensity, prompt and style image
- ✅ `POST /api/jobs` accepts 1–4 variations
- ✅ Regenerate one variation: `POST /api/jobs/:id/variations/:variationId/regenerate`
- ✅ `GET /api/catalog`: provider (mock or real), models with what they support, style ids
  and names, intensities — the frontend reads these instead of hard-coding them
- ✅ Tests: 243 passing; routes checked with curl on mock

**Done when:** 4 styles in one request give 4 independent results on mock.

## Stage 3 — Multi-style frontend ⬜

- ⬜ Source video info: duration, resolution, aspect ratio, size
- ⬜ Variation count 1–4 (default 1)
- ⬜ One card per variation: style, intensity, optional prompt, optional style image
- ⬜ "Generate N Variations" button with a clear reason when it is blocked

**Done when:** a user picks 4 styles and gets 4 different results.

## Stage 4 — Result cards ⬜

- ⬜ Number, style, status (Queued / Processing / Completed / Failed)
- ⬜ Download, Regenerate, Change style + regenerate
- ⬜ Mock results clearly labelled as demo

**Done when:** every point of the multi-style spec works in the browser.

## Stage 5 — Seedance 2.5 🚧 (built on BytePlus ModelArk; not yet run with a real key)

- ⬜ Models describe what they support; the UI shows only those controls
- ✅ Seedance provider in the backend (Object swap = edit task, Motion transfer = reference task)
- ✅ `GENERATION_PROVIDER=seedance` + key in `.env`
- ✅ `npm run check:seedance` tells if the key works
- ✅ Object picks sent with the job and written into the prompt

**Done when:** with a valid key, a job runs on Seedance 2.5.

## Stage 6 — Handoff ready ⬜

- ⬜ README as step-by-step setup + "Connect Seedance in 3 steps"
- ⬜ One-command setup (`npm run setup`)
- ⬜ `AGENTS.md` for root, backend and frontend
- ⬜ End-to-end browser test
- ⬜ Merged to `main`

**Done when:** a fresh clone works by following only the README.

## Stage 7 — Real-model check ⬜

- ⬜ Test every style on real clips, drop the weak ones
- ⬜ Real prices instead of placeholder credits

**Done when:** the product works on the real model as the UI shows it.

---

## Bigger features 🚧 (UI done, backend not wired)

- ✅ **Pick the part of the clip to use.** Clicking the uploaded video reopens the trim window;
both edges drag, so the part is 3 s up to the model's maximum. The upload sends
`trimStartSeconds` + `trimLengthSeconds`. (Replaced the "change only part of the clip" timeline.)
- 🚧 **Click the object on the first frame.** In Object swap mode, show the first frame and let
the user click the object. Each pick becomes a labelled slot, e.g. "Car → Ref 1".
- 🚧 **"From library" in the references box.** Opens saved characters and products
(e.g. "Model Anna", "Phone case") so the same look carries across a campaign.
- 🚧 **Settings ×4 becomes a grid.** Rows are products or references, columns are styles or
places. Shows the total cost and a credit limit before generating.

Still to do: send the per-cell style/reference with the job (the backend ignores it today); the library lives in the browser until accounts exist.

## Later

Login, billing, monitoring.

## Open questions

1. Which platform does the team lead use for Seedance 2.5, and does it accept a source video?
2. Keep Kling (fal.ai) as a second model, or Seedance only?
