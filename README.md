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

Secrets are listed in `js/secrets.js`. Try the terminal first (press the backtick key, or tap the `>_` button).
