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
- **Mission log** (`js/ex/mission.js`): repositories per month plus a language spectrum. The data in `js/wave-data.js` is read from the GitHub API and baked in (nightly since v3), so nothing is fetched at runtime. Private repos are counted, never linked.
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

## The v3 wave

Ten features and a surprise layer, all under the same rules: static files, no framework, no third-party requests, every part degrading on the still and lean tiers and with reduced motion.

- **Real Uranus** (`js/ephem.js`): Uranus and the Earth from their J2000 mean orbital elements (JPL's table for 1800–2050) and a Kepler solve, Uranus's pole (IAU: RA 257.311°, Dec −15.175°, 97.77° to its orbit) turned into the ecliptic. The sky shader takes the real sub-solar latitude as a uniform (`SUN`), so the lit pole is the one the Sun lights on the day you read: in December 2026 it stands over 74° north. The same module gives the Earth–Uranus distance and light-time; TX-09 prints when your transmission reaches Uranus on your own clock. The terminal's `uranus` prints the whole readout. Tier 0 has no sky, so it gets the sentence only.
- **The site films itself** (`js/trailer.js`): `action` (after its slate), `trailer` in the terminal, or `#trailer` rolls a one-minute autopilot cut. Each scene opens on a slate (scene = its TX number, take = your visit), takes a shot size from Shotcraft's ladder (EWS → WS → MS → MCU → CU, never more than two rungs between cuts) solved to a scale on the chapter's hero, pushes in over the hold, then dollies down into the scene. It drives the CSS `scale` property, so it composes with the page's own scroll scenes instead of overwriting them. Any wheel, touch, key (`cut`, Esc, anything) or press cuts it. Reduced motion and tier 0: a polite toast instead.
- **Soundtrack** (`js/music.js`, `js/playlist.js`, `media/music/`): the music bed is two Juice WRLD instrumentals, "Forever (Left You)" (prod. TyMadeIt) then "Empty Out Your Pockets", AAC `.m4a` files served from this repository (metadata stripped), crossfading into each other and looping. It is **on by default**, but browsers only allow sound after a human gesture, so the page asks to play on the first wheel, scroll, touch, key or press, and if the browser refuses (a scroll does not always count as a user activation) it quietly asks again on every later gesture until one counts, then fades in over 2 s. `preload="none"`: nothing is downloaded before that first ask. The ♪ in the bar mutes and unmutes (remembered for this tab's session; reduced motion does not mute). A small `♪ RECEIVING` line under the bar names the track for a few seconds when each one starts (and when you hover the ♪). The tab going hidden pauses it; coming back resumes it unless muted. Terminal: `music` (or `np`) shows what is playing, `skip` goes to the next track, `music off` / `music on` mute and unmute.
  - **Adding a song is one line**: put the file in `media/music/` (AAC `.m4a` or `.mp3`; `ffmpeg -i in.m4a -map 0:a -map_metadata -1 -c copy media/music/name.m4a` strips the tags) and add `{ src: 'media/music/name.m4a', title: '…', artist: '…', producer: '…' },` to `TRACKS` in `js/playlist.js`. Tracks play in order, crossfading 1.5 s into the next, and loop back to the first after the last; with one track it simply loops. Add a credit line under Soundtrack in the credits (`index.html`), `lite.html` and `js/txt.js` (then `node tools/build-txt.mjs`).
- **In memory · 999**: directly under the Soundtrack credit sits a dedication to Jarad Anthony Higgins (Juice WRLD, December 2, 1998 — December 8, 2019), in the credits' own type and still (it travels with the roll; nothing else animates). The same words are in `lite.html`, `humans.txt`, `david.txt` (from `js/memorial.js` via `js/txt.js`; rebuild with `node tools/build-txt.mjs`) and behind the hidden terminal command `999` (or `juice`), which counts as a secret.
- **Generated sound** (`js/sound.js`): WebAudio, built once the soundtrack has been granted sound and muted with it. While a track plays only the interaction cues sound (audit tick and crack, duel hits on the 60 Hz frame grid, the brain's sigh, Skyrush, the sealed channel's ring, slates), and the music ducks about 40% under each one; the generated drum-and-pad score stays folded away so two scores never stack, and takes over as the music only if the track cannot play. The drums are David's commit history: `PULSE` in `js/wave-data.js` is commits per week over the last 16 weeks, and a week above the median kicks. Each chapter has its own scale and five-note figure. Cues: the audit chain ticks as /verify walks it and cracks at a forgery, duel hits land on the next 60 Hz frame boundary, the brain hums on recall and sighs when it sleeps, Skyrush climbs and whooshes, a sealed transmission rings. `sound on|off` in the terminal.
- **Bench 08 · Skyrush, the fairness proof** (`js/ex/skyrush.js`): Skyrush's own scheme, read from its `fair.js`: the SHA-256 of a secret server seed is shown before takeoff; the crash point is SHA-512(server seed + three client seeds), its first 13 hex characters h, and floor(97 × 2^52 ÷ (2^52 − h)) ÷ 100, never below 1.00× (so P(reaching x) = 0.97 ÷ x). The plane climbs on its real curve, e^(0.06 t), with the clock sped up and the speed printed. After the crash the seed is revealed and both checks run with WebCrypto; flipping one byte of the seed fails both. Free-to-play, no stakes. Skyrush is private: described, never linked.
- **Duel challenge links** (`js/ex/duel.js`): a bout is its input log, packed as runs (5-bit button mask + a 7-bit varint length) and base64url'd into `#duel=…`. "Send this fight" uses the Web Share API, or copies the link. Opening one replays that exact fight from the hash alone, shows its seal, then lets you fight the same seeded bot and compares outcomes and seals.
- **Share cards** (`tools/og.py`): `media/og/site.png` and one 1200×630 card per exhibit, drawn from the site's own media and typefaces (Pillow + fontTools), quantised to 256 colours. `x/<exhibit>.html` carries each exhibit's own `og:` and `twitter:` tags and sends people straight on to `../#<id>` (meta refresh + JS). `og:image` is absolute, so `--base` is the public address (`python3 tools/og.py --base <url>`).
- **A sealed channel** (`js/uturu-crypto.js`, `js/ex/channel.js`, `decode.html`, `js/decode.js`): TX-09 seals a visitor's message in the browser to David's public key (ECDH P-256 with a fresh key per message → HKDF-SHA-256 → AES-256-GCM) and hands the armoured `-----BEGIN UTURU TRANSMISSION-----` block to the visitor's own mail app (`mailto:`) or WhatsApp (`https://wa.me/?text=`). The page sends nothing. Only the public key is in this repository; the private key never is. `CONTACT_EMAIL` in `js/ex/channel.js` is David's inbox (davidthealien8@gmail.com), so the mail opens addressed to him with the block filled in. `decode.html` (not linked from the site, `noindex`, and its own CSP forbids any connection) is where David pastes his private JWK and a transmission to read it on his own device.
- **Curl the alien**: `curl -s https://plastic-dude.github.io/david-mokwunye-portfolio/david.txt` prints an ANSI-coloured transmission (art, every project on a line, public repositories only). It is written from `js/txt.js` by `node tools/build-txt.mjs`; the terminal's `curl` prints the same text without colour. `lite.html` is the whole portfolio as text and inline CSS in about 5 KB, no JavaScript, linked from the footer and from `<noscript>`.
- **Nightly rebake** (`.github/workflows/rebake.yml`, `tools/rebake.mjs`): every night at 03:17 in Uturu, and on demand, the workflow refreshes `js/wave-data.js` in the same format (plus the `PULSE` export), the no-JavaScript copy of the mission log in `index.html`, and `david.txt`, and commits only when something changed. It uses `GITHUB_TOKEN` (public repositories) unless a secret named `REBAKE_TOKEN` exists (a fine-grained PAT with read-only access to David's repositories, so private ones are counted too; without it they keep their last baked values). It only runs in this repository, not in forks or mirrors.

### Surprises (`js/wonder.js`)

Loaded on an idle moment after the extras, on tiers 2 and 3 only and never with reduced motion; it switches itself off if the governor drops the tier. Lean phones never download it.

- **Smear frames**: a fast fling smears the chapter titles into stacked, colour-offset multiple images, the way drawn animation smears a fast move, and they snap back with an elastic overshoot when the fling ends.
- **On twos**: typing `twos` steps every GSAP animation (titles, reveals, scrubs) and the bean's rig at 12 drawings a second while the WebGL sky keeps the screen's full rate.
- **Ben-Day plates**: in TX-09, David's halftone portrait printed as three CMY plates (screen-blended canvases) that slip out of register toward the pointer or the phone's tilt and settle back on springs.
- **Film transitions**: crossing into a chapter runs a luma-matte wipe keyed from that chapter's own picture (or its word, where it has none) in a 160-pixel-wide canvas stretched over the screen; a hard cut (a jump, a chapter link) gets two frames of film burn.
- **The bean, animated properly**: a rig inside its SVG adds anticipation when a walk starts, squash and stretch on landing (volume kept), follow-through that overshoots upright when it stops, a new antenna with overlapping action, eyes that follow the pointer, and a hop away from fast clicks.
- **Your human in the sky**: a human drawn at TX-08 is sampled into particles and takes the alien face's place in the swarm.
- **Time**: after midnight in Uturu (WAT, whatever your own zone) the night shift warms the palette and the bean sleeps; on 24–26 December (your calendar) the loose dust in the swarm snows; on 10 September the credits carry a card. `?wonder=night,snow,birthday` forces them for testing (`slow` holds the smear and the wipe long enough to photograph).
- **The director's slate**: hold the empty sky for three seconds. Every animation running on the page is gathered onto one NLE-style timeline; drag the scrubber and the whole page scrubs with it. Close resumes everything.

Checked with Playwright (360×800 at DPR 2 with a TECNO user agent, and 1440×900) on tiers 0, 1 and 3: no console errors and no request leaves the origin. On a lean phone emulation with the CPU slowed 4×, scrolling the whole page for ten seconds measured the same frame times as v2.3 (p50 16.7 ms, p95 33.4 ms).

## The v4 wave

Five features, under the same rules as every wave before: static files, no framework, no build step for the page, no third-party requests, every part complete without JavaScript and degrading on the still and lean tiers and with reduced motion.

- **Ask the alien** (`js/ask.js`, `js/mind.js`, `js/mind-text.js`, `js/mind-data.js`): a section right after the intake scan, the `?!` button in the bar, the `/` key, the hero's "Ask the alien" button, or `ask <question>` in the terminal. A visitor asks anything ("can he build multiplayer?", "what's his best AI work?") and the alien answers in its own voice with evidence cards that jump to the exact exhibit (or open the live product or public repo). There is no model and no API: `node tools/build-mind.mjs` reads `tools/mind-src.json` (a curated profile, a 24-skill lexicon and per-project facts lifted from each repository's README; private repos are described there, never linked), this page's own exhibits and field notes, the READMEs of the public repositories, and the repo list, and bakes about 330 passages into `js/mind-data.js` as BM25: a stemmed vocabulary, inverse document frequencies and a sparse term vector per passage. `js/mind-text.js` is the one tokenizer for the build and the page. At question time, intent rules (capability, best work, a project, contact, location, stats, open source, the alien itself) pick the kind of answer and a composer writes it from the passages that come back; when nothing supports a claim it says so ("Nothing about "kubernetes" in my logs, and I don't invent."). **Job descriptions**: paste one (or `match <text>` in the terminal) and it is split into requirements, each scored against the skill lexicon with proof (● proven, ◐ partly, ○ no proof, · a note), years and degrees answered honestly, nice-to-haves weighted half, and a **mission match** dial. The index (about 110 KB) is fetched from this site only when someone starts asking. Run `node tools/test-mind.mjs` to ask it questions in Node; rerun `node tools/build-mind.mjs` after editing exhibits or `tools/mind-src.json`.
- **The director** (`js/director.js`): the page reads its visitor and recuts itself. It watches which exhibit sits in the middle of the screen and for how long, what the alien was asked, and which bench buttons were pressed (the duel and Skyrush also emit an `act` event), in memory only. When one theme clearly leads, it splices that chapter in ahead of the next unseen one (only ever a chapter still entirely below the reader, on a scroll pause, followed by one ScrollTrigger refresh) and says why in a director's note; it marks that chapter's exhibits "for you", swaps the alien's suggestions, leaves a note on an exhibit that answers a question you asked, and tells you once when you have lingered. **Your cut** (TX-10b) and a line in the credits and on the last card are written from the visit you actually had ("You took the duel twice and watched it replay once…", "Your cut: TX-02 → TX-01 → …"). Nothing is stored or sent; close the tab and it is gone.
- **The arrival is printed by the swarm** (`js/arrival.js`, `paint()` in `js/void.js`): on the first visit of a session on tiers 2 and 3, after the alien's face and its true name, every particle flies to the exact pixel of the hero's real type (logo, chapter links, kicker, the headline, its outlined second line, the lede and the buttons), measured word by word with DOM Ranges and drawn into the particle sampler in each element's own computed font. A print head sweeps down and swaps the dots for the DOM element by element, then the dots lift off the words and become Uranus' ring, all inside about five seconds. Tier 3 now carries 12,000 particles. Lean phones keep the type-only opening, tier 0 the iris, reduced motion no opening at all; if any face is missing it falls back to the v3 opening.
- **Three new exhibits** from READMEs: **Artefact 12 · Monkey Post** (private: screens from its repo, and its pacing rule as a toy: a CPU captain shaves half a pace, you call *Ojoro!*), **Artefact 13 · Meridian Aces** (private: the Mission 1 briefing and its preset rule as a working miniature: one scene drawn at four costs, Low pixelated at 0.45 render scale), **Artefact 14 · MoneyWey** (public: the four lists by size and its search rule on synthetic names: titles dropped, word order ignored, the shard keys it would fetch). Alienus joins the hive. Unburden has no README yet, so it stays a text card. The Flow Arena note now reflects its README (online rooms with rollback netcode, twelve fighters across four elements).
- **Five more secrets** (twenty in all): ask the alien about Alienus; tell it "fight me"; type `nepa` (NEPA takes light, a generator bulb follows your pointer; `up nepa` brings it back); type `fox two` (a Kestrel streaks across the page and pops flares); call Ojoro on the captain. The keyboard ones can also be asked of the alien, so phones find them too (`js/discover.js`).

Checked with Playwright at 1440×900 and 360×800 (DPR 2, TECNO user agent) on tiers 0, 1, 2 and 3 and with reduced motion: no console errors, no request leaves the origin, all three new artefacts wake. The new artefacts wire on a reading pause on lean phones, and Meridian Aces draws at 15 fps there and not at all mid-scroll; in the same lean emulation with the CPU slowed 4× (in a sandbox much slower than the v3 measurement), v4 matched v3's frame times (p50 33.3 ms both) with fewer long tasks.

## Editing content

Project facts live in `index.html` (artefact text), `js/data.js` (repo galaxy, terminal) and `tools/mind-src.json` (what the alien knows; rebuild with `node tools/build-mind.mjs`). Everything on the site comes from the READMEs of David's repos; private repos are described but never linked.

## Run locally

```
python3 -m http.server 8000
```

Regenerate the share cards with `python3 tools/og.py`, `david.txt` with `node tools/build-txt.mjs`, and the mission data with `node tools/rebake.mjs` (set `REBAKE_TOKEN` to count private repositories).

Then open http://localhost:8000/.

## Third-party code and fonts

- **Music**: "Forever (Left You)" (instrumental, prod. TyMadeIt) and "Empty Out Your Pockets" (instrumental), Jarad Anthony Higgins (Juice WRLD), in `media/music/`. Used by David with the rights risk understood; it is not covered by this repository’s licence.

- **GSAP 3.13.0** (`vendor/gsap.min.js`, `vendor/ScrollTrigger.min.js`, `vendor/SplitText.min.js`), © GreenSock, used under the GSAP Standard License: https://gsap.com/standard-license. The files are unmodified and keep their licence headers.
- **Fonts** are self-hosted WOFF2 files in `fonts/` (declared in `css/fonts.css`): Unbounded, JetBrains Mono, Space Mono, Inter, Instrument Sans, Instrument Serif, Fraunces, Cormorant Garamond, DM Serif Display, Atkinson Hyperlegible, Nunito, Anybody, Barlow Condensed, Big Shoulders Display, Caveat and Shrikhand, all under the SIL Open Font License 1.1. No font CDN is contacted.

## Spoilers

Secrets are listed in `js/secrets.js` (twenty of them now, plus the v3 surprises). Try the terminal first (press the backtick key, or tap the `>_` button).
