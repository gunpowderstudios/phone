> **STALE (v2.48). The current editable source is in `source/live/` (see its README). Do not build the live site from `src/`.**

# The Bone Phone: project brief (paste into Project instructions, or upload as knowledge)

## What it is
A just-for-fun, open-source learning project by Tim at Gunpowder Studios (London). A single-page Three.js site where people pick a 3D printed e-ink phone design, see it exploded, get a parts list, wiring diagram, STL case download and a kid-friendly blueprint PDF. Live: https://thebonephone.co.uk (GitHub Pages repo gunpowderstudios/phone, built output only). Version at time of writing: v2.25.
Tim is a visual person / graphic designer, not a programmer: explain simply, show screenshots, make the changes yourself.

## The phones (tab names, ids)
- The Funny Bone (id cheap): Pico 2, 2.7in e-ink, 15-key keypad, 4G modem. The only phone the Workshop designs on.
- The Foot Bone (id foot): square, burnt orange, screen left, keypad right, real cut-through vent slots.
- The Jaw Bone (standard): ESP32-S3, Wi-Fi/Bluetooth.
- The Hip Bone (touch): 2.9in touch e-ink.
- The Back Bone (vellum): 6in e-ink touch (Inkplate).
- The Skull (glossy): 4.3in colour touch.
- Build (build): "Your Own Bone Phone", pick parts.

## Features built so far
- Explode view (with a blueprint button), turntable, wiring view, parts list (friendly nicknames, e.g. Pico = "The Brain"), STL download, colour swatches, per-phone SEO.
- Case shapes (Classic/Cat/Dog/Castle/Rocket) on the Funny phone only. Workshop: draw/pen/circle/box, upload a sketch, back-of-case text, save/load JSON, autosave in the browser.
- Workshop "Openings" (v2.24): screen window Standard / custom size+position / none; keypad: printed keycaps (15 holes) / one big opening (for a bought pad, typed mm) / none. Keycaps leave the STL when not used.
- Printable keycaps are at the bottom of the STL; 4 mm stems go through holes onto 6x6 tactile switches.
- Kid-friendly blueprint PDF (jsPDF): cover, before you start, meet the parts, big picture, build steps, wiring wire by wire, test and fix.
- Share pages (v2.25): /foot/, /funny-bone/, /jaw-bone/, /hip-bone/, /back-bone/, /skull/, /build-your-own/ each with own og image (social sites ignore #hash links, so share these). `share.py` generates them from the SEO list in src/main.js; run after every build and tell Tim when a new model needs adding.
- YouTube Short (v12, 60 s) made with Playwright frame capture + ffmpeg.

## How it is built
- Source folder: paperphone/ (src/main.js ~4000 lines, src/template.html, build.mjs, share.py, package.json with three, jspdf, esbuild). `node build.mjs` -> dist/index.html (single file, ~1.2 MB). Copy to the phone/ repo as index.html, run `python3 share.py`, commit, push.
- Per-phone data tables keyed by id: PHONES/makeCfg, DOCS, SALES, PARTS, SEO, tooltips, THEMES. Add a new phone by adding to all of these.
- Front plate = shellGeometry(depth, windowHole, extraHoles); openings come from frontOpenings(cfg). STL export only includes meshes using bodyMat.
- Test with Playwright + swiftshader (screenshots, STL download, console errors) before every deploy. Bump VERSION each release.
- Commits end with:
  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>
  Claude-Session: <session url>

## Open ideas, not built
- Embossed digits on the keycaps (0.4 mm raised) in the STL.
- FM radio for the Foot Bone (TEA5767/Si4703 I2C module, headphone socket as antenna, Radio menu; free Pico pins exist but GP0,1,4,6,7,8-15 are used).
- Vents on/off option in Workshop (Foot only).
- Update hidden SEO/meta wording to the newest subtitle.

## How to rebuild
In this `source/` folder: `npm install`, `node build.mjs` (makes dist/index.html), copy it to the repo root as index.html, then `python3 share.py` (makes the share pages one level up) and commit.
