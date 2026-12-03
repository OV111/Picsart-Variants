# Picsart-Style UI/UX Guide — AI Video Transformation Studio

A design reference for building the studio in the visual language of Picsart.

> **Note:** the values below are close approximations of Picsart's look, not official
> brand tokens. Tune them by eye against picsart.com and the Picsart AI Playground.
>
> **Status:** adopted as the working UI direction for Picsart Variants. Subject to change.

---

## 1. Design Philosophy

Picsart feels like a creative playground, not a pro tool. Every choice follows from this:

- **Friendly and playful:** rounded shapes, bright accent color, casual copy.
- **Content first:** the user's media is the hero. UI stays quiet around it.
- **Low barrier:** one clear action per screen. A beginner should succeed in under a minute.
- **Fast feedback:** previews, hover states, instant visual responses.
- **Inspiration everywhere:** templates, examples and trending effects shown as visual
  cards, not text lists.

## 2. Color System

### Brand
- Primary purple/magenta: `#C209C1` (main brand)
- Primary violet: `#7A3CFF`
- Brand gradient: `linear-gradient(135deg, #C209C1 0%, #7A3CFF 100%)`
- Use the gradient for the main CTA, active states, and AI-related badges.

### Light mode (landing, dashboard, results)
- Background: `#FFFFFF`
- Soft surface: `#F5F5F7`
- Border: `#E8E8EC`
- Text primary: `#0F0F14`
- Text secondary: `#6B6B76`

### Dark mode (editor / workspace)
- Background: `#0F0F14`
- Panel: `#1A1A22`
- Elevated panel: `#23232D`
- Border: `#2E2E3A`
- Text primary: `#FFFFFF`
- Text secondary: `#9A9AA8`

### Status
- Success: `#1DB954`
- Warning: `#FFB020`
- Error: `#FF4D4F`
- Info: `#3B82F6`

> Rule: workspace pages are dark so the video pops; browsing pages are light and airy.

## 3. Typography

- Font: a clean geometric sans. Use **Inter** or **Plus Jakarta Sans** (free, close to
  Picsart's feel).
- Headings: 700 weight, tight letter spacing (`-0.02em`).
- Body: 400–500 weight, 14–16px.
- Scale: 12 / 14 / 16 / 20 / 24 / 32 / 48 px.
- Hero headline: 48px bold, short and punchy (max 8 words).
- Never use more than 2 weights on one screen section.

## 4. Shape, Spacing, Depth

- Radius: buttons 12px or fully pill (999px); cards 16–20px; modals 24px; inputs 12px.
- Spacing scale (8px grid): 4, 8, 12, 16, 24, 32, 48, 64.
- Shadows: soft and diffuse on light mode, e.g. `0 8px 24px rgba(15,15,20,0.08)`. On dark
  mode use borders and lighter surfaces instead of shadows.
- Glow: AI actions may carry a subtle purple glow `0 0 24px rgba(194,9,193,0.35)`.
- Generous whitespace. Never crowd the media.

## 5. Components

- **Primary button:** gradient fill, white text, pill shape, 44–48px tall, bold label,
  lift + brighter on hover.
- **Secondary button:** soft gray fill (light) or `#23232D` (dark), no border, same radius.
- **Ghost button / icon button:** transparent, 40px circle, background appears on hover.
- **Cards:** media thumbnail on top (rounded), title below, small meta line. On hover:
  slight scale (1.02), shadow grows, a quick-action appears (Remix / Open).
- **Chips / tags:** pill shapes, soft fill, used for categories (Motion Transfer, Object
  Swap, Trending, New). Selected chip uses gradient or solid purple.
- **Toggle / segmented control:** pill track, selected segment white (light) or purple
  (dark) with smooth slide animation.
- **Sliders:** thin track, purple filled portion, large round thumb. Used for strength,
  motion intensity, similarity.
- **Inputs / prompt box:** large, rounded 16px, placeholder in gray, a small sparkle icon
  on the left, a gradient Generate button inside the right edge.
- **Upload dropzone:** big dashed border (2px, `#C209C1` at 40% opacity), centered icon,
  bold line "Drop your video here", small line with formats and size limit. On drag-over:
  border becomes solid, background tints purple.
- **Badges:** small "AI" badge with gradient, "PRO" badge in gold.
- **Toasts:** bottom-center, dark pill, icon + one short line, auto-dismiss 4s.
- **Modals:** centered, 24px radius, dimmed blurred backdrop.
- **Skeletons and loaders:** shimmer on cards; for AI generation use an animated gradient
  progress rather than a plain spinner.

## 6. Iconography and Imagery

- Rounded, 2px stroke line icons (Lucide or Phosphor fit well).
- Sparkle / magic-wand icon marks all AI features.
- Use real video thumbnails and before/after examples as imagery, not stock illustrations.
- Corners on every image and video are rounded.

## 7. Motion and Interaction

- Duration: 150–250ms for UI, 300–400ms for panels and modals.
- Easing: `cubic-bezier(0.22, 1, 0.36, 1)` (smooth out).
- Hover: lift, brighten, or scale slightly.
- Page and panel transitions: fade + 8px slide.
- AI generating state: gradient shimmer, pulsing glow, progress percentage, and a friendly
  status line.
- Respect `prefers-reduced-motion`.

## 8. Tone of Voice (Microcopy)

Short, warm, confident, a little playful. Verbs first.

- Buttons: "Create", "Generate", "Try it", "Remix", "Download".
- Empty state: "No videos yet. Upload one and make some magic."
- Loading: "Transforming your video...", "Almost there..."
- Errors: human and helpful. "That file is too big. Try a video under 100 MB."
- Avoid technical jargon in the UI (say "Keep original movement", not "motion vector
  preservation").

## 9. Layout Patterns

### Browsing pages (light)
- Top navbar: logo left, links center (Home, Create, My Projects), avatar + Upgrade button
  right. Height 64px, white, subtle bottom border.
- Content max width 1200px, centered.
- Card grids: 4 columns desktop, 2 tablet, 1–2 mobile, 20px gap.

### Editor pages (dark)
- Slim top bar: back arrow, project name, undo/redo, Export button right.
- Left rail (72px): icon tools with small labels.
- Center: large canvas with the video, centered on a darker backdrop.
- Right panel (320px): settings for the selected tool.
- Bottom: timeline or playback controls.
- Panels collapse on smaller screens into bottom sheets.

## 10. The Four Pages

### Page 1: Home / Dashboard (light)
Purpose: inspire and start.
- Hero: big headline "Transform any video with AI", short subtext, one gradient CTA
  "Create".
- Two large mode cards side by side: Motion Transfer and Object Swap, each with an
  animated before/after preview and a "Try it" button.
- "Trending effects" horizontal carousel of example cards.
- "Recent projects" grid with thumbnails, status chip, and hover actions.

### Page 2: Create / Upload (light to dark transition)
Purpose: get the source in.
- Step indicator at top (Upload, Customize, Generate).
- Large dropzone in the center, plus "or choose a sample video" row of thumbnails below.
- After upload: video preview with filename, duration, resolution, and a Replace button.
- Mode selector as a segmented control: Motion Transfer / Object Swap.
- Continue button (gradient, bottom right).

### Page 3: Workspace (dark)
Purpose: configure the transformation. This is the signature Picsart-editor page.
- Center: video player with playback controls and scrubber.
- Right panel: prompt box, reference image uploader (drag area with thumbnail), style
  chips, sliders (strength, consistency), duration or aspect ratio dropdown.
- For Object Swap: click on the video to select an object, a highlighted outline appears,
  then add the replacement reference.
- Left rail: Prompt, Reference, Settings, History.
- Bottom/top-right: large gradient Generate button with credit cost shown
  ("Generate · 5 credits").
- While generating: overlay with progress animation, percent, and a Cancel button. Page
  stays usable.

### Page 4: Results (dark or light, your choice)
Purpose: reward and export.
- Large result video, autoplay, looped, muted.
- Before / After toggle or draggable split slider.
- Row of variation thumbnails below (click to switch).
- Action bar: Download, Share, Remix (back to workspace with settings kept), Regenerate,
  Delete.
- Small details card: mode, prompt, settings used.
- "More like this" suggestions at the bottom.

## 11. Responsive Behavior

- Breakpoints: 640 / 1024 / 1280.
- Mobile: navbar becomes bottom tab bar; workspace right panel becomes a bottom sheet;
  dropzone becomes a large "Upload" button.
- Touch targets at least 44px.

## 12. Accessibility

- Text contrast at least 4.5:1 (check white on the purple gradient).
- Visible focus ring: 2px purple outline with 2px offset.
- Keyboard support for player, tabs, and modals.
- Alt text and ARIA labels on icon buttons.

## 13. Quick Build Checklist

- Define CSS variables for all colors, radii, and spacing first.
- Build 6 base components: Button, Card, Chip, Input, Slider, Modal.
- Use light mode for Pages 1–2, dark mode for Pages 3–4.
- Every page has exactly one primary gradient CTA.
- Use rounded corners everywhere, no sharp edges.
- Add loading, empty, and error states to each page.
- Test with a real video before polishing.

## 14. Suggested Tech for the UI

- React + Tailwind CSS (map tokens in the Tailwind config).
- shadcn/ui or Radix for accessible primitives.
- Framer Motion for transitions.
- Lucide icons.
- Plain HTML5 `<video>` with a custom control bar.

## 15. Exact Layout from the Picsart AI Playground (Video Mode)

This section comes from a real screenshot and **overrides the earlier guesses wherever they
differ**. The whole app is dark. Use this as the main reference.

### Overall look
- Near-black background (about `#0B0B0F`), panels slightly lighter (`#16161C`), 1px subtle
  borders.
- A thin bright magenta bar across the very top edge (about `#E85CF5`).
- Magenta is the accent for links and small actions (the "Try →" links). The big upgrade
  button is soft lavender (about `#C9A0FF`) with dark text.
- Rounded geometric sans font, white text, gray (`#8E8E99`) for secondary text.
- Very rounded shapes: cards 20px, composer 28px, buttons 12–14px.

### Left sidebar (about 250px)
- Top: Picsart logo left, collapse-sidebar icon right.
- Main nav, icon + label: Create, Explore, Library, All generations.
- Divider, then Your files with a search icon and a square "+" button.
- Collapsible Folders list (Main, Board 1). The active folder has a lighter rounded
  highlight and a filled folder icon. Small thumbnails show next to folders.
- Credits card: title "Available credits", thin progress bar, "0% of credits used" on the
  left and "210 credits left" on the right.
- Full-width Upgrade for more credits button (lavender, rounded, small icon).
- Bottom: round avatar + username.

### Top of the main area
- Board tabs as rounded dark pills: Main, Board 1 with an X to close. The active tab is
  lighter.
- Page title under the tabs: "Board 1".

### Empty state (centered)
- Big bold headline: **Board is empty.**
- Gray subtext: "Pick what you want to make — or just start typing in the prompt box
  below."
- A horizontal carousel of template cards, each with: rounded thumbnail on the left, bold
  title, gray one-line description, a small "Reference" chip, and a magenta `Try →` link
  at the bottom right. A round arrow button on the right edge scrolls the carousel.
- Example cards: "Promo for your product", "Shoot from a shot list", "Make a character
  speak", "Cinematic product reveal".

### The prompt composer (the signature element)
A large, very rounded dark card pinned at the bottom center, about 1700px wide on desktop.

**Top row**
- Start and End frame buttons joined by a small arrow (End is dimmed until Start is set).
  Square rounded tiles, icon above a small label.
- A thin divider, then three reference tiles: IMAGE, VIDEO, AUDIO.
- Far right: Inspire me (magic-wand icon) with a dropdown chevron.

**Middle**
- Large text area. Placeholder: "Describe the video you want to create... (↑ for previous
  prompt)".

**Bottom row**
- Left: a mode switch with three icon segments, Video / Image / Audio. The active one is a
  white pill with dark text and an icon plus label.
- Right, in order: Model dropdown ("Seedance 2.5" with a small bars icon), Draft toggle, a
  combined settings pill "1080p | 16:9 | 15s" with a chevron, a sound on/off button, and a
  mic button for voice input.

### What this means for our product
Picsart's idea: **one big composer is the whole product.** Everything else supports it.
Copy that.

- Mode switch becomes: **Motion Transfer / Object Swap**.
- Start / End frame becomes: **Source video and Reference image**.
- Model dropdown stays: our provider/model picker.
- Settings pill becomes: **resolution, aspect ratio, duration**.
- Draft toggle becomes: a cheap, fast preview mode that costs fewer credits.
- Inspire me stays: it fills the prompt with an example.
- Credits card in the sidebar: keep it, it fits our credits system.
- Template cards become example transformations ("Turn a dance into an anime", "Swap the
  car").

### Revised four pages (matching this layout)
All four pages share the same dark shell: left sidebar + top board tabs.

1. **Create (home):** empty state with template carousel and the composer at the bottom.
   After you upload a source video, it appears as a tile in the composer.
2. **Board:** the grid of generations in the current project. Cards show video thumbnails
   with status (queued, generating with a progress shimmer, done). The composer stays
   pinned at the bottom so users can keep generating.
3. **Library / All generations:** every video and upload, with search, filters (mode,
   date), and hover actions (Open, Remix, Download, Delete).
4. **Result detail:** opens as a large overlay or page with the video, a Before / After
   toggle, variations, the prompt and settings used, and actions: Download, Remix (loads
   settings back into the composer), Regenerate.

Explore, from the sidebar, can be a simple gallery of examples if there is time. Skip it if
not.

### Build notes for this look
- Build the shell once (sidebar + tabs + composer) and reuse it on all pages.
- The composer is the hardest component. Build it first: text area, tiles, dropdowns,
  toggle, and a disabled/loading state.
- Use CSS variables for the dark palette so colors can be tweaked fast.
- Keep animations light: hover lift on cards, shimmer on generating cards, smooth
  dropdowns.

---

## 16. Adoption Notes for Picsart Variants

Working direction: **4 pages on one shared dark shell**, not the earlier light
single-page wizard.

| # | Page | Route (proposed) | Roadmap items it covers |
|---|---|---|---|
| 1 | Create | `/` | Upload, template inspiration, source video tile |
| 2 | Board | `/boards/:boardId` | Workspace, prompt composer, generation grid, job progress |
| 3 | Library | `/library` | Generation history, all uploads, search/filter, delete |
| 4 | Result detail | `/results/:id` | Result preview, before/after, variations, export, remix |

### What changes from the current build
- The light single-page wizard becomes a **dark shell** with a left sidebar and board tabs.
- Upload, transformation form and results stay, but are re-housed: upload and prompt live
  in the **composer**; results live on the **Board** and **Result detail** pages.
- "Recent uploads" becomes the **Library**.
- The old `job-progress` state becomes **generating cards** on the Board plus a generation
  overlay.

### Build order
1. Shell: sidebar, board tabs, dark palette tokens, base components (Button, Card, Chip,
   Input, Slider, Modal).
2. Composer: source tile, prompt, reference tiles, model, settings pill, generate.
3. Create page: empty state + template carousel + composer.
4. Board page: generation cards, status shimmer, pinned composer.
5. Result detail: video, before/after, variations, action bar.
6. Library: search, filters, hover actions.

### Gaps to resolve before these pages are real
- **Boards/Projects:** there is no `Board`/`Project` model yet. A Job groups variations;
  a Board groups generations. Need a new model or an explicit decision to approximate a
  board as one Job.
- **Job settings:** `Job` has no `variationCount`, `model`, `aspectRatio`, `duration`, or
  `seed` yet. The composer's model/settings pill needs these.
- **Library data:** needs `GET /api/jobs` (list) and delete endpoints; only
  `GET /api/videos` exists today.
- **Result detail data:** needs `GET /api/jobs/:id`; the client already calls it but the
  backend route does not exist.
- **Credits:** the sidebar credits card belongs to the Stage 8 credits system. Show a
  static placeholder or hide it until then.
- **Auth:** sidebar avatar/user is deferred; show a placeholder or omit.
