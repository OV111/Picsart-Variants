# Demo clips

Prepared before/after videos for presenting the product without a real model.
With `GENERATION_PROVIDER=mock`, uploading a scenario's `source` clip makes every
variation come back as one of its `results`, in order. Everything else (upload,
processing, queue, progress, compare, download) is the real app.

## Add a scenario

1. Put the clips in `videos/` (`.mp4`, `.mov` or `.webm`; letters, digits, `-`, `_`, `.`).
   Keep sources 4–10 s: the app only processes the first 10 s.
2. Add an entry to `scenarios.json`:

```json
{
  "scenarios": [
    {
      "id": "motion-dancer",
      "feature": "Motion transfer",
      "prompt": "Turn the street into a neon cyberpunk city at night",
      "source": "dancer.mp4",
      "results": ["dancer-cyberpunk.mp4", "dancer-anime.mp4", "dancer-snow.mp4", "dancer-desert.mp4"]
    }
  ]
}
```

3. Restart the backend (`npm run demo` in `backend/` for the presentation: its own
   empty database and the mock model). It logs how many scenarios it loaded, and refuses
   to start if a listed clip is missing, so problems show up before the demo, not during it.

`feature` and `prompt` are notes for the presenter: what the scenario shows and what
to type. Matching is on the uploaded file name only (case-insensitive): upload the
source straight from this folder, or a file named in the scenario's optional `aliases`
list (e.g. the clip as it was downloaded, `"aliases": ["-4256291994196416191.mp4"]`). A scenario can have up to 4
results; uploading its source sets the variation count to match, and "More like this"
cycles through the list.

Suggested set: one scenario each for motion transfer, object swap and character
replacement.

## Cases

| Case | Upload | Mode | Reference (from `references/`) | Prompt |
|---|---|---|---|---|
| Motion transfer | `motion-shed.mp4` | Motion transfer | `motion-shed-jet-style.jpg` as **Style** | "Inspire me", or the `prompt` in `scenarios.json` |
| Object swap | `swap-car.mp4` | Object swap | `swap-car-ferrari-product.jpg` as **Product** | same |

Uploading a demo clip sets variations to its number of results (1 for each case today). With an empty prompt and a demo clip
uploaded, "Inspire me" writes the case's `prompt` (served by `GET /api/demo/scenarios`);
for any other upload it suggests its usual random ideas.

Reference images are stills cut from the result clips, so they match what comes back.
They are for the story on screen; the mock's result does not depend on them.

## Where clips come from

- Sources: your own footage or free-licence stock (Pexels, Pixabay).
- Results: ideally real model output, from one paid fal.ai run per result (about
  $0.17 per second of output). Clips taken from another company's showcase belong
  to that company: do not present them as this product's output.

Videos make the repo heavy. If the folder grows past a few tens of MB, move
`videos/*.mp4` to Git LFS.
