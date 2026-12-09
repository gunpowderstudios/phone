import opentype from 'opentype.js';
import fs from 'fs';
const buf = fs.readFileSync('node_modules/@fontsource/inter/files/inter-latin-700-normal.woff');
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const out = {};
const area = (p) => { let a = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; a += p[i] * p[j + 1] - p[j] * p[i + 1]; } return a / 2; };
for (const ch of 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,!?\'&-:()/+@') {
  const g = font.charToGlyph(ch);
  const path = g.getPath(0, 0, 1000);   // 1000 units per em, y down
  const rings = []; let cur = null, last = [0, 0];
  const push = (x, y) => { if (!cur.length || Math.hypot(cur[cur.length - 2] - x, cur[cur.length - 1] - y) > 0.5) cur.push(x, y); };
  for (const c of path.commands) {
    if (c.type === 'M') { if (cur && cur.length >= 6) rings.push(cur); cur = []; push(c.x, -c.y); last = [c.x, -c.y]; }
    else if (c.type === 'L') { push(c.x, -c.y); last = [c.x, -c.y]; }
    else if (c.type === 'Q') { for (let i = 1; i <= 10; i++) { const t = i / 10, u = 1 - t; push(u * u * last[0] + 2 * u * t * c.x1 + t * t * c.x, u * u * last[1] + 2 * u * t * -c.y1 + t * t * -c.y); } last = [c.x, -c.y]; }
    else if (c.type === 'C') { for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t; push(u ** 3 * last[0] + 3 * u * u * t * c.x1 + 3 * u * t * t * c.x2 + t ** 3 * c.x, u ** 3 * last[1] + 3 * u * u * t * -c.y1 + 3 * u * t * t * -c.y2 + t ** 3 * -c.y); } last = [c.x, -c.y]; }
    else if (c.type === 'Z') { if (cur && cur.length >= 6) rings.push(cur); cur = null; }
  }
  if (cur && cur.length >= 6) rings.push(cur);
  // drop a duplicated closing point
  const rs = rings.map((p) => { if (Math.hypot(p[0] - p[p.length - 2], p[1] - p[p.length - 1]) < 0.5) p = p.slice(0, -2); return p; });
  // y is now up. The largest ring is the outline; the others are holes (counters).
  const big = rs.length ? rs.reduce((a, b) => (Math.abs(area(b)) > Math.abs(area(a)) ? b : a)) : null;
  const sgn = big ? Math.sign(area(big)) : 1;   // rings turning the same way as the biggest are outlines, the others are holes
  out[ch] = { adv: g.advanceWidth, rings: rs.map((p) => ({ h: Math.sign(area(p)) === sgn ? 0 : 1, p: p.map((v) => Math.round(v)) })) };
}
out._ = { cap: font.tables.os2.sCapHeight, em: font.unitsPerEm };
fs.writeFileSync('src/bonefont.json', JSON.stringify(out));
console.log(Object.keys(out).map((k) => k + ':' + (out[k].rings ? out[k].rings.length + ' rings, adv ' + out[k].adv : JSON.stringify(out[k]))).join('  '), fs.statSync('src/bonefont.json').size + ' bytes');
