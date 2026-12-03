# Picsart Variants — Pitch & Product Brief

> **Legend**
> - ✅ **Verified** — found in public/third-party sources during research (still worth re-checking before a proposal).
> - 🧠 **Reasoning** — our own analysis, not a verified fact.
> - ⚠️ **Unverified** — needs confirmation before presenting.

---

## 1. What the product is, in one line

One source ad clip plus references, and you get many finished variants (product, person,
outfit) from a batch job. The motion, camera, and timing stay the same. It is
**video-to-video editing, not text-to-video**.

## 2. Who pays and why

**Buyers**
- E-commerce brands
- Agencies
- Performance marketers
- Creators doing sponsored content

**Pain**
Reshoots and manual edits are slow and expensive when you need many colorways, products,
models, or regional versions.

**Picsart's angle** 🧠
Picsart's own blog already pitches the same scenario: one creator clip with the product
swapped to get a variant per colorway. So the demand story is one Picsart already tells.
We are not introducing a new idea — we are **extending an existing one to batch**.

## 3. Technical limits to know cold

- **Clip length is short.** Kling O1 Edit takes 3–10 second clips. Genjutsu Lite takes
  4–30 seconds and up to 10 reference images. ✅ Most ads are 15–30 seconds, so you would
  need to split and stitch — which is where consistency can break. 🧠
- **Quality varies by clip.** Fast motion, hands holding products, and text on packaging
  are the usual failure points. ⚠️ Not tested by us — run our own clip before claiming
  anything.
- **Generation takes minutes**, so the product has to be asynchronous (queue, progress,
  notifications). 🧠
- **Every result depends on a third-party model**, so we inherit its quality, price, and
  availability. 🧠

## 4. Economics (the part they will probe hardest)

- **Cost** ✅ (public list prices):
  - fal lists **Kling O1 Edit at $0.168 per second**.
  - **Runway Aleph 2.0** is 28 credits per second at $0.01 per credit.
  - Arithmetic 🧠: ~**$1.68 per 10-second variant on Kling**, ~**$2.80 on Runway**.
- **Margin depends on price per variant.** If Picsart charges credits, the key numbers are
  cost per variant, credits charged, and gross margin. We do **not** have Picsart's pricing
  or volumes — do not state revenue as fact. Show a **sensitivity table** instead.
- **Failed generations cost money.** Include a retry rate in the model (e.g. **20–30%
  re-runs**), clearly labeled as an assumption. 🧠
- Picsart may already get volume pricing from providers, so real costs could be lower. State
  that we used **public prices**. ✅

## 5. Competition and positioning

- **Single-clip editing tools:** Higgsfield Genjutsu, Runway Aleph, Kling/Seedance editing.
- **Picsart already offers single swaps**, so the pitch cannot be "we can swap things in
  video." It has to be **"batch campaigns, consistency, and workflow on top of what Picsart
  already has."** 🧠

## 6. Legal and trust issues to address before they ask

- **Likeness and consent.** Person-swapping can enable deepfakes. Require proof of rights
  for any face used, and add content-policy checks. Picsart's legal team will care about
  this more than the UI. 🧠
- **Disclosure.** Many platforms and regions require labeling AI-generated or altered ads.
  Check current rules for the target markets. ⚠️ Not verified.
- **Brand and IP.** Swapping in trademarked products or celebrity faces creates risk. 🧠
- **Third-party model terms** may restrict commercial use. Check each provider's license
  before saying it is usable in ads. ⚠️

## 7. Q&A — be able to answer these

1. Why would a brand use this instead of Picsart's existing swap?
2. What is the cost per variant, and the margin at our assumed price?
3. What happens when a generation fails or looks wrong?
4. How do we keep the product's logo and text from distorting?
5. What stops someone from misusing it with another person's face?
6. Why build on third-party models, and what is the plan if one gets worse or more
   expensive?

## 8. What is NOT verified

- Real output quality on our demo clip.
- Market size and revenue potential — find real reports and cite them.
- Whether Picsart is already building this.
- Current legal requirements in target markets.

---

## Implications for the MVP

| Brief insight | Product decision |
|---|---|
| Generation takes minutes | Async job queue + status polling/progress UI |
| Short clip limits | Accept short clips first; split/stitch later |
| Failure costs money | Track attempts, expose retry, cap retries |
| Batch is the differentiator | Job → many variations from one upload |
| Legal risk | Consent/rights checkbox, content-policy gate, AI-disclosure metadata |
| Third-party dependency | Provider abstraction so models can be swapped |
