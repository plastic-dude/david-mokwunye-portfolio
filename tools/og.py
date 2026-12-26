#!/usr/bin/env python3
"""Share cards and share links.

Writes media/og/site.png and media/og/<exhibit>.png (1200x630, from the media already on the site and
the site's own typefaces), then x/<exhibit>.html: a tiny page per exhibit carrying its own og:title,
og:description and og:image, which sends a human straight on to that exhibit (meta refresh + JS).

    python3 tools/og.py [--base https://plastic-dude.github.io/david-mokwunye-portfolio/]

og:image must be absolute, so --base is the site's public address. Needs Pillow and fontTools with
brotli (to read the WOFF2 faces in fonts/).
"""
import argparse, html, io, math, os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W, H = 1200, 630
VOID, INK, DIM, LIME, CYAN, URA = (4, 5, 10), (232, 240, 238), (141, 154, 165), (198, 255, 61), (159, 227, 220), (143, 224, 214)

# exhibit → (anchor id, label, title, description, image)
EXHIBITS = {
    'duel': ('bench-duel', 'Bench 05', 'Flow Arena · the determinism trace', 'Fight for ten seconds. Then watch it happen again, exactly: 600 whole frames, one SHA-256 seal.', 'flow-fight.webp'),
    'chain': ('bench-chain', 'Bench 01', 'Dealer-seal · the audit chain', 'Forge one line. Watch the chain snap. A hash-chained audit trail, hashed in your browser.', 'dealer-d.webp'),
    'qa': ('bench-qa', 'Bench 03', 'AutoWood · QA and the critic pass', 'Twenty-four frames. Find what a human editor would catch: black, frozen and mistimed frames.', 'autowood-d1.webp'),
    'beanset': ('bench-bean', 'Bench 04', 'Shotcraft · the bean on set', 'Call the shot size. The camera walks to its mark, solved for the lens.', 'ss-hero-poster.webp'),
    'swatch': ('bench-swatch', 'Bench 06', 'Stitch & Scale · the swatch re-knits', 'Pick a size. Watch the front panel knit itself at the grader\'s gauge.', 'stitch-s2.webp'),
    'brain': ('bench-brain', 'Bench 07', 'GOLIATH · the brain', 'Give it a day. Let it sleep. See what it keeps: seven chunks, sleep at 03:00, nothing deleted.', 'gl-brain.webp'),
    'skyrush': ('bench-skyrush', 'Bench 08', 'Skyrush · the fairness proof', 'The round is decided before takeoff. Check it: SHA-256 commit, SHA-512 reveal, one flipped byte breaks it.', None),
    'terrafide': ('ex-terrafide', 'Artefact 06', 'Terrafide', 'Deforestation-free cocoa: walked plots and Farm Passports sealed with SHA-256.', 'tf-passport.webp'),
    'autowood': ('ex-autowood', 'Artefact 01', 'AutoWood Studio', 'A film studio an AI agent can run: script to render to QA, on a CPU.', 'autowood-d.webp'),
    'oldbrain': ('ex-oldbrain', 'Artefact 02', 'Old Brain · Coin Kit', 'Same brain, 40,000 years apart: Shorts engines from code.', 'ob-faces.webp'),
    'flow': ('ex-flow', 'Artefact 04', 'Flow Arena', 'An elemental 1v1 fighter for the browser, fair to the frame.', 'flow-title.webp'),
    'stitch': ('ex-stitch', 'Artefact 05', 'Stitch & Scale · EMLUX', 'Knitwear grading XS to 5XL from one gauge, exact to the stitch.', 'stitch-d.webp'),
    'goliath': ('ex-goliath', 'Artefact 07', 'GOLIATH III', 'A personal student OS with a brain-like memory.', 'gl-today.webp'),
    'campus': ('ex-campus', 'Artefact 08', 'Campus Market', 'A street, not a feed: numbered stalls and stamped order slips.', 'campus-d.webp'),
    'ocha': ('ex-ocha', 'Artefact 09', 'Ocha', 'A laundry OS for students in Uturu.', 'ocha-d.webp'),
    'festive': ('ex-festive', 'Artefact 10', 'Festive Greetings', 'Interactive greeting cards, sent on WhatsApp.', 'festive-d.webp'),
    'archive': ('ex-archive', 'Artefact 11', 'The Archive', 'An ebook storefront as a living bookshelf.', 'archive-d.webp'),
}

_fonts = {}
def font(name, size, wght=None):
    key = (name, size, wght)
    if key in _fonts: return _fonts[key]
    t = TTFont(os.path.join(ROOT, 'fonts', name + '.woff2')); t.flavor = None
    b = io.BytesIO(); t.save(b); b.seek(0)
    f = ImageFont.truetype(b, size)
    if wght is not None:
        try: f.set_variation_by_axes([wght])
        except Exception: pass
    _fonts[key] = f
    return f

def wrap(d, text, f, width):
    words, lines, cur = text.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if d.textlength(t, font=f) <= width: cur = t
        else: lines.append(cur); cur = w
    if cur: lines.append(cur)
    return lines

def stars(img, seed=7):
    import random
    r = random.Random(seed); d = ImageDraw.Draw(img)
    for _ in range(260):
        x, y, a = r.randrange(W), r.randrange(H), r.randrange(40, 200)
        d.point((x, y), fill=(a, a, min(255, a + 20)))

def uranus(img, cx, cy, rad):
    """The planet as the shader draws it: banded teal disc lit from the upper left, rings on edge."""
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0)); px = layer.load()
    ax = (0.957, 0.0997, 0.259); L = (-0.45, 0.55, 0.70); ln = math.sqrt(sum(v * v for v in L)); L = tuple(v / ln for v in L)
    for y in range(max(0, cy - rad), min(H, cy + rad)):
        for x in range(max(0, cx - rad), min(W, cx + rad)):
            qx, qy = (x - cx) / rad, -(y - cy) / rad; rr = qx * qx + qy * qy
            if rr >= 1: continue
            z = math.sqrt(1 - rr); lat = qx * ax[0] + qy * ax[1] + z * ax[2]
            band = .5 + .5 * math.sin(lat * 9)
            base = [.50 + .18 * band * .35, .84 + .09 * band * .35, .82 + .08 * band * .35]
            dif = max(0, qx * L[0] + qy * L[1] + z * L[2]); rim = (1 - z) ** 3
            c = [min(1, b * (.10 + .95 * dif) + k * rim * .6) for b, k in zip(base, (.35, .7, .75))]
            edge = min(1, (1 - rr) / .03)
            px[x, y] = (int(c[0] * 255), int(c[1] * 255), int(c[2] * 255), int(255 * edge))
    glow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse((cx - rad * 1.08, cy - rad * 1.08, cx + rad * 1.08, cy + rad * 1.08), fill=(64, 140, 153, 90))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(rad * .12)))
    img.alpha_composite(layer)
    S = 3; ring = Image.new('RGBA', (W * S, H * S), (0, 0, 0, 0)); rd = ImageDraw.Draw(ring)
    for k, a, wd in ((1.62, 120, 3), (1.72, 80, 2), (1.95, 170, 5)):
        rd.ellipse((S * (cx - rad * .42 * k), S * (cy - rad * k), S * (cx + rad * .42 * k), S * (cy + rad * k)), outline=(190, 242, 235, a), width=wd * S // 2)
    ring = ring.rotate(-14, center=(cx * S, cy * S), resample=Image.BICUBIC).resize((W, H), Image.LANCZOS)
    img.alpha_composite(ring)

def cover(im, w, h):
    im = im.convert('RGB'); s = max(w / im.width, h / im.height)
    im = im.resize((max(w, round(im.width * s)), max(h, round(im.height * s))), Image.LANCZOS)
    l, t = (im.width - w) // 2, max(0, (im.height - h) // 3)
    return im.crop((l, t, l + w, t + h))

def rounded(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    out = im.convert('RGBA'); out.putalpha(m); return out

def skyrush_art(w, h):
    """Skyrush has no screenshot on the site: draw its flight curve instead."""
    im = Image.new('RGBA', (w, h), (14, 14, 18, 255)); d = ImageDraw.Draw(im)
    for i in range(1, 6): d.line((0, h * i / 6, w, h * i / 6), fill=(30, 30, 37, 255))
    tmax, m = 40, math.exp(.06 * 36)
    pts = [(20 + (w - 40) * t / tmax, h - 20 - (h - 40) * (math.exp(.06 * t) - 1) / (m * 1.15 - 1)) for t in [i * 36 / 80 for i in range(81)]]
    d.polygon(pts + [(pts[-1][0], h - 20), (20, h - 20)], fill=(98, 10, 30, 255)); d.line(pts, fill=(255, 10, 67), width=7, joint='curve')
    f = font('unbounded-normal-200_900', 64, 800); d.text((w / 2, h * .42), '%.2f×' % (math.floor(math.exp(.06 * 36) * 100) / 100), font=f, fill=(255, 255, 255), anchor='mm')
    d.text((w / 2, h * .42 + 52), 'FLEW AWAY · VERIFIED', font=font('jetbrains-mono-normal-700', 18), fill=(198, 255, 61), anchor='mm')
    return im

def save(img, out):
    # 256 colours keep each card near 100 KB, which share scrapers fetch quickly
    img.convert('RGB').quantize(256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(out, optimize=True)

def card(label, title, desc, image, out):
    img = Image.new('RGBA', (W, H), VOID + (255,)); stars(img, hash(title) & 1023)
    d = ImageDraw.Draw(img)
    pw, ph = 520, 430; px, py = W - pw - 56, (H - ph) // 2 + 10
    art = skyrush_art(pw, ph) if image is None else cover(Image.open(os.path.join(ROOT, 'media', image)), pw, ph)
    shadow = Image.new('RGBA', (W, H), (0, 0, 0, 0)); ImageDraw.Draw(shadow).rounded_rectangle((px + 10, py + 18, px + pw + 10, py + ph + 18), 22, fill=(0, 0, 0, 170))
    img.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(16)))
    img.alpha_composite(rounded(art, 20), (px, py))
    d.rounded_rectangle((px, py, px + pw - 1, py + ph - 1), 20, outline=CYAN + (90,), width=2)
    x0, maxw = 64, W - pw - 56 - 64 - 40
    d.text((x0, 64), 'FIELD NOTES FROM URANUS', font=font('jetbrains-mono-normal-700', 19), fill=LIME)
    d.text((x0, 94), label.upper(), font=font('jetbrains-mono-normal-400', 19), fill=DIM)
    size = 50
    while True:
        tf = font('unbounded-normal-200_900', size, 800); lines = wrap(d, title, tf, maxw)
        if len(lines) <= 3 or size <= 34: break
        size -= 4
    y = 150
    for ln in lines: d.text((x0, y), ln, font=tf, fill=INK); y += int(size * 1.12)
    y += 18; df = font('instrument-sans-normal-400_700', 25, 400)
    for ln in wrap(d, desc, df, maxw)[:5]: d.text((x0, y), ln, font=df, fill=DIM); y += 34
    d.text((x0, H - 74), 'David Mokwunye', font=font('unbounded-normal-200_900', 22, 700), fill=INK)
    d.text((x0, H - 44), 'MOKDAVONY · plastic-dude', font=font('jetbrains-mono-normal-400', 17), fill=CYAN)
    save(img, out)

def site_card(out):
    img = Image.new('RGBA', (W, H), VOID + (255,)); stars(img, 3)
    uranus(img, 905, 270, 190)
    alien = Image.open(os.path.join(ROOT, 'media', 'david-alien.webp')).convert('RGBA').resize((150, 150), Image.LANCZOS)
    img.alpha_composite(alien, (1000, 430))
    d = ImageDraw.Draw(img)
    d.text((64, 70), 'INCOMING TRANSMISSION · URANUS TO EARTH', font=font('jetbrains-mono-normal-700', 20), fill=LIME)
    tf = font('unbounded-normal-200_900', 92, 800)
    d.text((60, 140), 'Field notes', font=tf, fill=INK)
    of = font('unbounded-normal-200_900', 92, 800)
    d.text((60, 248), 'from Uranus', font=of, fill=VOID, stroke_width=2, stroke_fill=INK)
    df = font('instrument-sans-normal-400_700', 27, 400); y = 392
    for ln in wrap(d, 'An alien came to study humans, so he built things they use: film engines, a fighting game, tools for Uturu and fleets of AI agents.', df, 640):
        d.text((64, y), ln, font=df, fill=DIM); y += 37
    d.text((64, H - 70), 'David Mokwunye', font=font('unbounded-normal-200_900', 24, 700), fill=INK)
    d.text((340, H - 66), 'MOKDAVONY · plastic-dude', font=font('jetbrains-mono-normal-400', 18), fill=CYAN)
    save(img, out)

STUB = '''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{t} · David Mokwunye</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="description" content="{d}">
<meta name="robots" content="noindex, follow">
<meta property="og:type" content="website">
<meta property="og:title" content="{t} · Field notes from Uranus">
<meta property="og:description" content="{d}">
<meta property="og:url" content="{base}x/{k}.html">
<meta property="og:image" content="{base}media/og/{k}.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{t} · Field notes from Uranus">
<meta name="twitter:description" content="{d}">
<meta name="twitter:image" content="{base}media/og/{k}.png">
<link rel="canonical" href="{base}#{a}">
<meta http-equiv="refresh" content="0; url=../#{a}">
<script>location.replace('../#{a}');</script>
<style>body{{background:#04050a;color:#e8f0ee;font:15px/1.6 ui-monospace,monospace;padding:2rem}}a{{color:#c6ff3d}}</style>
</head>
<body><p>Opening <a href="../#{a}">{t}</a> in the field station…</p></body>
</html>
'''

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--base', default='https://plastic-dude.github.io/david-mokwunye-portfolio/')
    ap.add_argument('--stubs-only', action='store_true'); a = ap.parse_args()
    base = a.base if a.base.endswith('/') else a.base + '/'
    og, x = os.path.join(ROOT, 'media', 'og'), os.path.join(ROOT, 'x')
    os.makedirs(og, exist_ok=True); os.makedirs(x, exist_ok=True)
    if not a.stubs_only:
        site_card(os.path.join(og, 'site.png'))
        for k, (anchor, label, title, desc, image) in EXHIBITS.items():
            card(label, title, desc, image, os.path.join(og, k + '.png'))
    for k, (anchor, label, title, desc, image) in EXHIBITS.items():
        with open(os.path.join(x, k + '.html'), 'w') as f:
            f.write(STUB.format(t=html.escape(title), d=html.escape(desc), base=base, k=k, a=anchor))
    print(f'{len(EXHIBITS)} cards and share links written for {base}')

if __name__ == '__main__':
    sys.exit(main())
