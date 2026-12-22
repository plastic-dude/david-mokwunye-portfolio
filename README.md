# David Mokwunye · Field notes from Uranus

The portfolio of David Mokwunye (David the Alien / MOKDAVONY): AI agents, film and animation engines, browser games and tools for humans, built from Uturu.

Live: https://plastic-dude.github.io/david-mokwunye-portfolio/

## How it is built

- Static files, no build step, no framework, no third-party requests. Native ES modules.
- The sky and Uranus are a small hand-written WebGL shader (no three.js). It renders at reduced resolution on low-end phones, caps at 30 fps, pauses when hidden, and falls back to CSS when WebGL is missing, the battery is low, Save-Data is on, or reduced motion is requested.
- Every exhibit is readable without JavaScript. Each interactive toy is a separate module in `js/toys/`, loaded only when it scrolls into view.
- All paths are relative and routing is hash-only, so the same files work at any sub-path (GitHub Pages project site today, `/portfolio` on a custom domain later).

## Editing content

Project facts live in `index.html` (exhibit text) and `js/data.js` (repo galaxy, terminal). Everything on the site comes from the READMEs of David's repos; private repos are described but never linked.

## Run locally

```
python3 -m http.server 8000
```

Then open http://localhost:8000/.

## Spoilers

Secrets are listed in `js/secrets.js`. Try the terminal first (press the backtick key, or tap the `>_` button).
