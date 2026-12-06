# Style picker: real previews, 12 styles, stronger backdrop

Date: 2026-12-06 · Size: small change · Status: approved

## Why
The Styles panel shows 27 colour-gradient tiles with an icon in a circle. They are hard to
tell apart and say nothing about what a style does to a video. The user wants real preview
videos per style, fewer styles (ones they can supply a video for), and the panel to stand
out more from what is behind it.

## Goals
- Each style tile shows a real preview: a still frame, and the video looping on hover.
- The picker offers 12 styles instead of 27.
- When the panel is open, everything behind it is dimmed so the panel comes forward.

## Non-goals
- No backend changes. Removed styles stay defined in `backend/src/generation/styles.ts`,
  so already-generated videos keep their style name and old jobs still work.
- No change to how a style is applied to a generation (prompt wording, intensity, tour).

## Anti-goals
- All 27 / 12 videos autoplaying at once (heavy and distracting).
- A tile that looks broken while its video is missing.

## Decisions

### The 12 styles (agreed)
Anime Cel, Clay Stop-Motion, Pixel Art, Watercolor, Comic Ink, Film Noir, Retro VHS,
Neon Cyberpunk, Golden Hour, Luxury Ad, Underwater, Opposite.
Removed from the picker: Snow Globe, Knitted World, Vinyl Toy, Studio Product, Oil Painting,
Pencil Sketch, Paper Cutout, Origami, Storybook, Wild West, Space Odyssey, Spooky.

### Time machine tile: kept (user decision)
The wide tile stays at the top of the grid. The three era presets (1920s, 1980s, 2080) stay
in the data because Time machine selects them, but they no longer appear as separate tiles.
Its preview is three side-by-side panels (1920s | 1980s | 2080), one video each, all playing
on hover; until the era videos exist it keeps today's gradient. Total videos: 15.

### Mood chips: removed (agreed)
Seven filters for 12 tiles is clutter; the grid fits with little scrolling.

### Previews
- Files live in `frontend/public/styles/`: `<id>.jpg` (still) and `<id>.mp4` (loop).
- A preset marks that its preview exists, so tiles never request missing files.
- Tile with a preview: the still fills the tile; on hover (and keyboard focus) the muted video
  plays in a loop, paused and reset on leave. Videos load only on first hover. With
  "reduce motion" turned on, the still stays.
- No circled icon on tiles that have a preview. Tiles without one keep today's gradient + icon.
- Name and tagline stay at the bottom of the tile, selection badge stays top right.
- The small style chip in the studio panel (`StyleSlot`) keeps the swatch + icon.

### Supplying the videos
The user sends a folder path. I rename each file to its style id, trim to a few seconds,
crop/scale for a 4:5 tile at small size, strip audio, and extract the still frame.

### Backdrop (agreed)
- Results area: darker than today plus a slight blur.
- Studio panel on the left: dimmed lightly (about half as dark).
- Clicking anywhere dimmed closes the panel, same as Done. On mobile the panel is full
  screen, as today.

## Approaches considered
1. **Still + video on hover (chosen):** light to load, looks alive where you look.
2. All videos autoplay: most lively, but 12 videos at once is heavy and noisy.
3. Stills only: lightest, but loses what makes a style preview convincing.

## Left to the builder
Exact dim/blur strengths, video size/bitrate, whether `moods` stays on the preset type,
how "Surprise me" picks among the 12.
