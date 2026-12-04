# Closing slide

Shown after the last case, before questions. Facts:
[ROADMAP.md → Product demo](ROADMAP.md#product-demo--mocked-ai-) and
[PITCH-BRIEF.md](PITCH-BRIEF.md).

## On the slide

**What you just saw is the real product, except for one step.**

- **Real:** upload, video processing, modes, references, prompts, queue, progress, compare,
  "More like this", download, Library
- **Prepared:** the generated clips. The model call was replaced with before/after clips made
  ahead of time
- **The real model:** Kling O1 Edit on fal.ai, about $0.17 per output second
  (about $1.70 per 10-second variation). Switching it on is one setting:
  `GENERATION_PROVIDER=fal`

## What to say (about 30 seconds)

> Everything you clicked through today is the working product: the upload, the processing,
> the job queue, the compare view and the Library. The one thing we swapped out is the AI
> model itself. The results were prepared clips, so the demo doesn't depend on a live model
> call or on budget. The real model is Kling O1 Edit on fal.ai. It costs about 17 cents per
> second of output, so a 10-second variation is about $1.70, and turning it on is one
> configuration setting.

## Likely questions

- **"Was that real AI output?"** Answer truthfully for each clip: say whether it came from a
  paid run of the model or is a stock clip that stands in for one. Don't describe a stand-in
  clip as output from this product.
- **"How long does a real run take?"** Minutes, not seconds. That's why the product runs
  jobs in the background, with a queue and progress, rather than making you wait on one
  request.
- **"What are the limits?"** Kling O1 Edit takes 3–10 s source clips and up to 4 reference
  images, and it edits by prompt only, with no masking.
