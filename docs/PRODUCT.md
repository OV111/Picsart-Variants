# Picsart Variants — Product Spec

## Vision

**Picsart Variants** is an AI-powered video transformation and creative variation studio.

Users upload an existing video, transform selected visual elements with AI, and generate
multiple creative variations — **without reshooting the original footage**.

> Product principle: **One video. Multiple creative possibilities.**

## The Problem

Creating ad/campaign variants from a single shoot is expensive and slow. Teams either
reshoot or manually edit each variant. There is a commercial gap for a tool that keeps
the motion, camera angles, and timing of real footage while swapping the visual content.

## What Users Can Change

- Products and objects
- Clothing and appearance
- Backgrounds and environments
- Lighting, colors, and visual styles

The key constraint: **preserve the original video's motion and composition** while
changing its visual content.

## Core User Workflow

1. Upload a video.
2. Preview the original footage.
3. Choose a transformation and describe the desired changes.
4. Submit the transformation to an AI video model.
5. Generate and view multiple variations.
6. Compare the original video with generated results.
7. Export the selected result.

## Relationship to Higgsfield Genjutsu

Genjutsu is Higgsfield's video-to-video tool: it swaps characters/VFX while retaining
motion, camera angles, and lip sync. Genjutsu Lite targets 4–30s clips with up to 10
reference images at 720p/1080p, auto-selecting the change type, at roughly one third the
cost of the full model.

**Important:** release dates, pricing ($0.68/sec is a third-party figure), and
"best-in-class" quality claims are unverified and mostly sourced from marketing / SEO
pages. There are no independent benchmarks. Do not present them as established facts in
a proposal.

### The Picsart angle

Picsart already ships AI video and ad tooling. A proposal cannot simply be "Genjutsu
exists." It needs a **specific gap** — e.g. tighter integration with Picsart's editing
and template ecosystem, batch campaign workflows, or brand-consistent variation control.

## Scope: MVP

A functional MVP, not a UI prototype. Must include:

- Reliable video upload
- One working AI transformation
- Asynchronous generation
- Result previews
- Original vs. result comparison
- Export

## Out of Scope (MVP)

- Multiple AI providers
- Billing / subscriptions
- Collaboration / teams
- Mobile apps
- Advanced timeline editing
