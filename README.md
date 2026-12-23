# David Mokwunye · Field notes from Uranus

The portfolio of David Mokwunye (David the Alien / MOKDAVONY): AI agents, film and animation engines, browser games and tools for humans, built from Uturu.

Live: https://plastic-dude.github.io/david-mokwunye-portfolio/

## How it is built

- Static files, no build step, no framework, no third-party requests. Native ES modules plus three vendored scripts.
- The sky and Uranus are a small hand-written WebGL shader (no three.js). A GPU particle swarm morphs between David's alien avatar, words and dust as the chapters change.
- Motion is choreographed with GSAP 3.13 (core, ScrollTrigger and SplitText), bundled locally in `vendor/`.
- Every artefact is readable without JavaScript. Each interactive artefact is its own module in `js/ex/`, loaded only as it nears the screen and wired up on an idle moment.
- All paths are relative and routing is hash-only, so the same files work at any sub-path (GitHub Pages project site today, a custom domain later).

## Adaptive quality

`js/tier.js` picks a render tier from the device (cores, memory, GPU name) and a frame governor steps it down if real frames come in slow. `?tier=0..3` forces one; add `&hold` to stop the governor stepping it down (for testing).

- **0 · still**: reduced motion, Save-Data or no WebGL. No WebGL, no scrubbed scenes, every artefact complete and readable.
- **1 · lean** (low-end Android phones): the sky only, at about 0.4 resolution and 30 fps; no particle swarm and a type-only opening; one-shot reveals run through a single IntersectionObserver instead of ScrollTriggers; no clip-path wipes, font-weight scrubs, per-frame counters or idle face zooms; no large blurred shadows; off-screen artefacts use `content-visibility`.
- **2 · standard** and **3 · full**: the whole cinematic set, with more particles and a sharper sky on desktop GPUs.

Videos play only while at least half of them is on screen. Scroll work goes through one rAF-throttled handler (`onScroll` in `js/core.js`).

## The v2.2 wave

- **Benches**: working miniatures of a product's core rule. `js/ex/chain.js` (Dealer-seal's hash-chained audit trail, real WebCrypto SHA-256) and `js/ex/chunks.js` (Coin Kit's seeded chunk render, each chunk hashed twice).
- **Mission log** (`js/ex/mission.js`): repositories per month plus a language spectrum. The data in `js/wave-data.js` was read from the GitHub API on 22 December 2026 and baked in, so nothing is fetched at runtime. Private repos are counted, never linked.
- **Extras** (`js/extras.js`, loaded on an idle moment after the opening): a bean that walks the scroll rail and sleeps when you stop, phone tilt to steer the sky and shake to scatter the stars (behind the iOS permission prompt, with a CSS fallback without WebGL), the director's commentary toggle (✎ in the bar), and the credits roll with its "Transmission ends" card.
- **Field log** (`js/fieldlog.js`, `js/ex/observe.js`): a live log of the visit, built only from events the tab already receives. It lives in memory and is never stored or sent.

## The v2.3 wave

Five more benches, each a working miniature of the rule its product is built on, plus a seal and some surprises:

- **AutoWood · QA and the critic pass** (`js/ex/qa.js`): 24 grey-draft frames drawn on canvases; the checks read the pixels back (black frames by luma, frozen frames by frame difference, cut timing against the shot plan), then the critic re-renders only the three worst frames. Tap a frame to sabotage it.
- **Shotcraft · the bean on set** (`js/ex/beanset.js`): shot size solved to camera distance for the lens (36 mm gate, 16:9), a level pinhole projection so the backdrop compresses on long lenses, a rule-based frame critic, the eight arm gestures, and gold-dust touches with their why.
- **Flow Arena · the determinism trace** (`js/ex/duel.js`): a ten-second playable 2D duel (a miniature, not the game's code) stepped at a fixed 60 Hz in integers. Inputs are logged; replay must reproduce the same trace and SHA-256 seal, and delaying one input by one frame shows where the fight diverges.
- **Stitch & Scale · the swatch re-knits** (`js/ex/swatch.js`): the graded front panel knitted row by row at the grader's gauge, from the same grading module.
- **GOLIATH · the brain** (`js/ex/brain.js`): seven working-memory chunks by weight × recency, sleep at 03:00, salience fading below 0.22 but searchable, recall spaced to once per 6 h. Synthetic entries.
- **Terrafide /verify**: the passport hash drawn as a 16×16 bit glyph; verifying re-hashes the record, and moving one corner shows which bits flip.
- **Specimen certificate**: after the drawing is analysed, a 1080×1350 PNG keepsake made on the device.
- **Word spells** (`js/spells.js`): typed words the page reacts to, a `?` keyboard sheet and `g`-then-letter chapter jumps.

Benches wire on a reading pause on lean phones, draw at most 30 times a second there, and skip layout and paint off-screen (`content-visibility`).

## Editing content

Project facts live in `index.html` (artefact text) and `js/data.js` (repo galaxy, terminal). Everything on the site comes from the READMEs of David's repos; private repos are described but never linked.

## Run locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000/.

## Third-party code and fonts

- **GSAP 3.13.0** (`vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js`, `vendor/SplitText.min.js`), © GreenSock, used under the GSAP Standard License: https://gsap.com/standard-license. The files are unmodified and keep their licence headers.
- **Fonts** are self-hosted WOFF2 files in `fonts/` (declared in `css/fonts.css`): Unbounded, JetBrains Mono, Space Mono, Inter, Instrument Sans, Instrument Serif, Fraunces, Cormorant Garamond, DM Serif Display, Atkinson Hyperlegible, Nunito, Anybody, Barlow Condensed, Big Shoulders Display, Caveat and Shrikhand, all under the SIL Open Font License 1.1. No font CDN is contacted.

## Spoilers

Secrets are listed in `js/secrets.js` (ten of them now). Try the terminal first (press the backtick key, or tap the `>_` button).
