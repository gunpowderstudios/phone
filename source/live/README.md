# Current source of the live site (v2.101)

**`../../index.html` is the live site. This folder is the readable, editable version of it.**
The older `../src/` folder is STALE (v2.48). Do not build from it: it is missing the Scotty case, sharing, the lid chirp, the blueprint fixes and later edits.

- `script.js`: the app code, readable (names inside are shortened, e.g. `Hn` = phone width).
- `head.html`: the page HTML and CSS, with `@@JS@@` where the script goes.
- `build.mjs`: `npm i esbuild`, then `node build.mjs` rewrites `index.html`.

Rules: `git pull` first. Edit `script.js` / `head.html`, build, test (blueprint download, lid, Share), commit.
Avoid new top-level variable names that might clash with existing short names: search `script.js` first.
