# Style Picker Previews Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Styles panel offers 12 styles plus Time machine, shows real preview stills that play their video on hover, and dims everything behind it.

**Architecture:** Style data stays in `frontend/src/lib/style-presets.ts`; dropped styles are marked `retired` (kept so old results still show their name) and filtered out of the picker. A preset with `preview: true` has `/styles/<id>.jpg` and `/styles/<id>.mp4` in `frontend/public/`; a new `StylePreview` component renders the still and plays the video on hover. Frontend only.

**Tech Stack:** React 19, Tailwind 4, Vite 8, TypeScript 7. The frontend has no test runner, so each task is checked with `npm run build`, `npm run lint` and a look in the browser.

**Spec:** `docs/superpowers/specs/2026-12-06-style-picker-previews-design.md`

## Global Constraints
- No backend changes.
- Picker styles, in this order: Time machine tile, then `anime`, `clay`, `pixel-art`, `watercolor`, `comic`, `noir`, `vhs`, `neon-cyberpunk`, `golden-hour`, `luxury`, `underwater`, `opposite`.
- Retired (kept in data, hidden from picker and Surprise me): `snow-globe`, `knitted`, `vinyl`, `studio`, `oil-painting`, `pencil-sketch`, `paper-cutout`, `origami`, `storybook`, `wild-west`, `space-odyssey`, `spooky`.
- `era-1920s`, `era-1980s`, `era-2080` stay in data, are not separate tiles, and are reached only through Time machine.
- Preview files: `frontend/public/styles/<id>.jpg` and `<id>.mp4`. Never request a file for a preset without `preview: true`.
- Video plays only on hover/focus, muted, looped, `preload="none"`; with `prefers-reduced-motion: reduce` it never plays.
- Comments only for non-obvious WHY (project memory).

## Review Focus
- A preset with `preview: true` whose mp4 fails to load: the still must stay visible, no broken-video icon.
- Fast hover in and out across many tiles: no stuck-playing videos (pause and reset to 0 on leave).
- Keyboard users: Tab onto a tile plays its preview like hover; Escape still closes the panel.
- An existing result made with a retired style (e.g. `spooky`): `VariationTile` still shows "Spooky", not the id.
- Style tour with 4 picks, then switching to One style: keeps the first pick, as today.

---

### Task 1: Trim the style list to 12 + Time machine, remove moods

**Files:**
- Modify: `frontend/src/lib/types/styles.ts`, `frontend/src/lib/style-presets.ts`, `frontend/src/hooks/useStyleChoice.ts`, `frontend/src/components/composer/StylePicker.tsx`

**Interfaces:**
- Produces: `StylePreset.retired?: boolean`; `export const PICKER_PRESETS: StylePreset[]` (non-retired, non-era, in the Global Constraints order). `StyleMood`, `STYLE_MOODS` and `StylePreset.moods` are deleted.

- [ ] **Step 1:** Add `retired?: boolean` to `StylePreset`, delete `moods` and `StyleMood`. Mark the 12 retired ids, delete every `moods:` line and `STYLE_MOODS`, reorder `STYLE_PRESETS` so the picker order holds, and export `PICKER_PRESETS`.
- [ ] **Step 2:** `useStyleChoice.surprise()` draws from `PICKER_PRESETS` instead of `STYLE_PRESETS`.
- [ ] **Step 3:** In `StylePicker`, remove the mood state, the `MoodChip` row and component; the grid maps `PICKER_PRESETS`; the Time machine tile always shows.
- [ ] **Step 4:** Run `cd frontend && npm run build && npm run lint`. Expected: both pass with no errors.
- [ ] **Step 5:** In the browser: panel shows Time machine + 12 tiles in order, no mood chips; Surprise me in tour mode never picks a retired or era style (click it 10 times); Time machine still selects the three eras.
- [ ] **Step 6: Commit** `feat(styles): trim picker to 12 styles plus Time machine`

### Task 2: Real preview tiles

**Files:**
- Create: `frontend/src/components/composer/StylePreview.tsx`
- Modify: `frontend/src/lib/types/styles.ts`, `frontend/src/lib/style-presets.ts`, `frontend/src/components/composer/StylePicker.tsx`

**Interfaces:**
- Consumes: `PICKER_PRESETS`, `TIME_MACHINE_IDS` (Task 1).
- Produces: `StylePreset.preview?: boolean`; `stylePreviewSrc(id: string): { still: string; video: string }` in `style-presets.ts` returning `/styles/${id}.jpg` and `/styles/${id}.mp4`; `StylePreview({ id, playing, className }: { id: string; playing: boolean; className?: string })` default export.

- [ ] **Step 1:** Add `preview?: boolean` and `stylePreviewSrc`.
- [ ] **Step 2:** Build `StylePreview`: `<img>` of the still covering the box; a `<video muted loop playsInline preload="none">` stacked above it, rendered only after the first `playing`; plays when `playing`, pauses and sets `currentTime = 0` when not; on video `error` it hides itself so the still shows; never plays under reduced motion (`matchMedia('(prefers-reduced-motion: reduce)')`).
- [ ] **Step 3:** `PresetTile`: tracks hover/focus (`onPointerEnter/Leave`, `onFocus/Blur`); with `preset.preview` renders `StylePreview` (keep the hover scale), else `StyleSwatch` unchanged (icon stays). Name, tagline, NEW and selection badge unchanged.
- [ ] **Step 4:** `TimeMachineTile`: when all three era presets have `preview`, render three `StylePreview` panels side by side (1920s | 1980s | 2080) under the existing text and badge, all playing on tile hover/focus; otherwise today's gradient.
- [ ] **Step 5:** Temporary check: put any jpg + mp4 at `public/styles/anime.*`, set `preview: true` on `anime`, run `npm run dev:web`. Expected: still shows, video plays on hover and resets on leave; renaming the mp4 away leaves the still with no broken icon; other tiles unchanged with icon. Revert the temporary files and flag.
- [ ] **Step 6:** Run `npm run build && npm run lint`. Expected: pass.
- [ ] **Step 7: Commit** `feat(styles): preview stills with hover video on style tiles`

### Task 3: Stronger backdrop

**Files:**
- Modify: `frontend/src/components/composer/StylePicker.tsx` (the `aria-hidden` overlay)

- [ ] **Step 1:** Replace the single overlay with two, both `onClick={onClose}`: on `lg`, one over the studio panel (`left-0 w-[408px]`, `bg-black/30`) and one over the results (`left-[408px] right-0`, `bg-black/60 backdrop-blur-[2px]`). Below `lg` the panel is full screen, so one full overlay is enough.
- [ ] **Step 2:** Run `npm run build && npm run lint`. Expected: pass.
- [ ] **Step 3:** In the browser at ≥1024px: studio panel is lightly dimmed, results darker and blurred, clicking either closes the panel, Escape still closes, the upload dialog still works above it.
- [ ] **Step 4: Commit** `feat(styles): dim and blur behind the style picker`

### Task 4: Add the user's videos (when they send the folder)

**Files:**
- Create: `frontend/public/styles/<id>.mp4`, `<id>.jpg` for each video supplied
- Modify: `frontend/src/lib/style-presets.ts` (`preview: true` on each supplied id)

- [ ] **Step 1:** Map each file to a style id with the user; ask about any unclear name.
- [ ] **Step 2:** For each: trim to ≤5 s, center-crop to 4:5, scale to 480×600 (era clips for Time machine: crop to fit a third of the wide tile), H.264, no audio, `+faststart`; extract a jpg still from ~0.5 s. Use the `ffmpeg` the backend already depends on.
- [ ] **Step 3:** Set `preview: true` on those ids; `npm run build`; check in the browser.
- [ ] **Step 4: Commit** `feat(styles): add preview videos for <ids>`
