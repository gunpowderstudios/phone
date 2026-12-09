import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { STLExporter } from 'three/examples/jsm/exporters/STLExporter.js';
import polygonClipping from 'polygon-clipping';
import BONEFONT from './bonefont.json';
import BONELOGO from './bonelogo.json';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import STARTER_PICO_KEYPAD from './starter/pico-keypad.py';
import STARTER_PICO_TOUCH from './starter/pico-touch.py';
import STARTER_ESP32 from './starter/esp32.py';

// ---------------------------------------------------------------
// Change the name here and it updates everywhere (page, screen, back of phone)
const PROJECT_NAME = 'The Bone Phone';
const VERSION = 'v2.45';
// ---------------------------------------------------------------

document.title = PROJECT_NAME + ' \u00a9 - Design and build your own phone and print it at home';
document.getElementById('title').innerHTML = PROJECT_NAME + document.getElementById('boneSvg').innerHTML + '<span class="copy">\u00a9</span>';
document.getElementById('ver').textContent = VERSION;

const POUND = '£';
const SHOW_COSTS = false;   // costs are hidden for now; flip to true to bring them back

const THEMES = {
  paper:    { name: 'Paper',    body: '#e8e4d8', key: '#2a2a2c', keyText: '#efece2' },
  brown:    { name: 'Brown',    body: '#9a734c', key: '#2a2a2c', keyText: '#efece2' },
  black:    { name: 'Black',    body: '#1d1d1f', key: '#d9d6cb', keyText: '#222222' },
  graphite: { name: 'Graphite', body: '#3b3b3f', key: '#d9d6cb', keyText: '#222222' },
  pink:     { name: 'Pink',     body: '#f0a6c4', key: '#2a2a2c', keyText: '#efece2' },
  blue:     { name: 'Blue',     body: '#4f8fd6', key: '#2a2a2c', keyText: '#efece2' },
  orange:   { name: 'Orange',   body: '#e4572e', key: '#2a2a2c', keyText: '#efece2' },
  mint:     { name: 'Mint',     body: '#a7d8c6', key: '#2a2a2c', keyText: '#efece2' },
  yellow:   { name: 'Yellow',   body: '#f2c230', key: '#2a2a2c', keyText: '#efece2' },
  red:      { name: 'Red',      body: '#d63a32', key: '#2a2a2c', keyText: '#efece2' },
  burnt:    { name: 'Burnt orange', body: '#df8a2f', key: '#f1e7cf', keyText: '#2a2a2c' },
};
let theme = THEMES.paper;

// ---------- renderer / scene ----------
const stage = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
if ('environmentIntensity' in scene) scene.environmentIntensity = 0.62;
const sun = new THREE.DirectionalLight(0xffffff, 2.1);
sun.position.set(6, 10, 14);
scene.add(sun, new THREE.AmbientLight(0xffffff, 0.25));
// light, soft shadows: parts in front of the case drop a gentle shadow onto what is behind them
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -17; sun.shadow.camera.right = 17;
sun.shadow.camera.top = 17; sun.shadow.camera.bottom = -17;
sun.shadow.camera.near = 4; sun.shadow.camera.far = 60;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012;
sun.shadow.radius = 5;
sun.shadow.intensity = 0.8;
let shadowSweep = 0;
function sweepShadows() {
  phone.traverse((o) => {
    if (!o.isMesh) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    o.castShadow = !o.userData.noShadow && !(m && m.transparent && m.opacity < 0.6);
    o.receiveShadow = true;
  });
}

const camera = new THREE.PerspectiveCamera(35, 1, 1, 120);
const CAM_FRONT = new THREE.Vector3(3, 2, 27);
const CAM_EXPLODE = new THREE.Vector3(23, 8, 22);
const SHAPE_EXTRA = { custom: 0, classic: 0, cat: 2.4, dog: 0.4, castle: 1.2, rocket: 14 };
const camScale = () => Math.max(1, (H + (SHAPE_EXTRA[curShape] || 0)) / 12.4);
camera.position.copy(CAM_FRONT);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enablePan = true;   // right-drag, Shift-drag, or two fingers
controls.screenSpacePanning = true;
controls.addEventListener('change', () => { const t = controls.target, lim = 10; const cx = Math.max(-lim, Math.min(lim, t.x)), cy = Math.max(-lim, Math.min(lim, t.y)), cz = Math.max(-lim, Math.min(lim, t.z)); if (cx !== t.x || cy !== t.y || cz !== t.z) { camera.position.add(new THREE.Vector3(cx - t.x, cy - t.y, cz - t.z)); t.set(cx, cy, cz); } });
controls.enableDamping = true;
controls.minDistance = 4;
controls.maxDistance = 45;
controls.target.set(0, 0, 0.3);
controls.autoRotateSpeed = 1.4;

// ---------- helpers ----------
function rrPath(p, x, y, w, h, r) {
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  p.lineTo(x + w, y + h - r);
  p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  p.lineTo(x + r, y + h);
  p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  p.lineTo(x, y + r);
  p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return p;
}
function shellGeometry(depth, hole, extra) {
  const s = new THREE.Shape();
  rrPath(s, -W / 2, -H / 2, W, H, CORNER);
  if (hole) {
    const p = new THREE.Path();
    rrPath(p, hole.x - hole.w / 2, hole.y - hole.h / 2, hole.w, hole.h, hole.r || 0.15);
    s.holes.push(p);
  }
  (extra || []).forEach((v) => { const p = new THREE.Path(); rrPath(p, v.x - v.w / 2, v.y - v.h / 2, v.w, v.h, v.r != null ? v.r : Math.min(v.w, v.h) / 2 * 0.95); s.holes.push(p); });
  const geo = new THREE.ExtrudeGeometry(s, {
    depth, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02,
    bevelOffset: -0.02, bevelSegments: 3, curveSegments: 32,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}
function ringGeometry(depth, t = 0.2) {
  const sh = new THREE.Shape();
  rrPath(sh, -W / 2, -H / 2, W, H, CORNER);
  const p = new THREE.Path();
  rrPath(p, -W / 2 + t, -H / 2 + t, W - 2 * t, H - 2 * t, Math.max(0.1, CORNER - t));
  sh.holes.push(p);
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 32 });
  geo.translate(0, 0, -depth / 2);
  return geo;
}
function canvasTex(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return { c, g: c.getContext('2d'), t };
}
function labelPlane(w, h, draw, pxW = 256) {
  const px = Math.round(pxW * h / w);
  const cv = canvasTex(pxW, px);
  draw(cv.g, pxW, px);
  cv.t.needsUpdate = true;
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map: cv.t, transparent: true, toneMapped: false })
  );
}
function spaced(g, s, x, y, gap) {
  const total = [...s].reduce((a, ch) => a + g.measureText(ch).width + gap, -gap);
  let cx = x - total / 2;
  g.textAlign = 'left';
  for (const ch of s) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + gap; }
}
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, ...o });


// ---------- the two phones ----------
// 1 unit = 1 cm. Sizes of real parts come from the shop / Waveshare pages (see the parts list).
// Everything else (case, adapter boards, layout) is an estimate.
const STEM_HOLE = 0.44;   // cm. The keycap stem is 4.0 mm square, so the hole leaves 0.2 mm each side
const KEYSPEC = { cols: [-1.3, 0, 1.3], kw: 1.1, kh: 0.56, pitch: 0.8 };
function makeCfg(o) {
  const { modW, modH, actW, actH } = o;           // display module outline and visible area, portrait, cm
  const H = +(modH + (o.bottom || 5.81)).toFixed(2);
  const modBottom = H / 2 - 0.8 - modH;   // (top margin 0.8)
  const modCy = H / 2 - 0.8 - modH / 2;
  const first = modBottom - 0.35 - KEYSPEC.kh / 2;
  const lowC = (modBottom - 0.35 + (-H / 2 + 0.9)) / 2;
  return {
    ...o, H, W: o.W, CORNER: 0.8, modBottom, modCy, lowC,
    WIN: o.glass ? { x: 0, y: modCy, w: o.glass.w + 0.06, h: o.glass.h + 0.06, r: 0.5 } : { x: 0, y: modCy, w: actW + 0.12, h: actH + 0.12 },
    keys: { ...KEYSPEC, rows: [0, 1, 2, 3, 4].map((i) => first - i * KEYSPEC.pitch) },
  };
}
const SCREEN27 = { modW: 4.7, modH: 7.35, actW: 3.819, actH: 5.729,   // Pico-ePaper-2.7: 73.5 x 47.0 mm board, 57.288 x 38.192 mm display
  screen: { kind: 'wide27', w: 176, h: 264 }, modLabel: '2.7in e-paper module' };
// Case decoration outlines traced from Tim's Illustrator edits (cm, relative to the body centre, y up). Each piece reaches ~1.6 mm into the case wall so it is one printed piece with it.
const DECOR_POLY = {"castle":[[[-3.02,3.418],[-2.939,3.407],[-2.887,3.372],[-2.852,3.32],[-2.84,3.259],[-2.84,-5.779],[-2.821,-5.936],[-2.757,-6.095],[-2.653,-6.233],[-2.529,-6.329],[-2.386,-6.392],[-2.231,-6.419],[2.216,-6.42],[2.371,-6.397],[2.515,-6.337],[2.618,-6.265],[2.705,-6.174],[2.772,-6.068],[2.812,-5.966],[2.839,-5.811],[2.84,-5.236],[2.858,-5.162],[2.84,-5.089],[2.84,-4.177],[2.855,-4.109],[2.84,-4.041],[2.84,2.145],[2.851,2.203],[2.84,2.261],[2.84,3.509],[2.859,3.585],[2.84,3.661],[2.84,5.796],[2.824,5.92],[2.791,6.025],[2.741,6.122],[2.664,6.221],[2.569,6.303],[2.445,6.371],[2.34,6.404],[2.186,6.424],[2.144,6.441],[2.081,6.506],[2.062,6.593],[2.074,6.574],[2.219,6.574],[2.222,6.593],[2.324,6.589],[2.324,6.898],[2.351,6.906],[2.351,7.324],[2.848,7.324],[2.852,6.902],[3.344,6.902],[3.348,7.324],[3.849,7.324],[3.849,6.906],[3.872,6.902],[3.872,6.554],[3.696,6.546],[3.696,3.677],[3.024,3.677],[3.02,3.661],[2.997,3.657],[2.997,3.513],[3.02,3.509],[3.02,3.387],[3.204,3.384],[3.204,2.324],[3.024,2.324],[3.02,2.262],[2.997,2.258],[2.997,2.148],[3.223,2.144],[3.223,1.011],[3.024,1.011],[3.02,0.862],[2.997,0.858],[3.0,0.827],[3.219,0.827],[3.219,-0.283],[2.997,-0.287],[2.997,-0.334],[3.02,-0.342],[3.02,-0.463],[3.153,-0.467],[3.153,-1.66],[3.0,-1.663],[2.997,-1.734],[3.02,-1.742],[3.024,-1.843],[3.243,-1.843],[3.243,-2.785],[3.024,-2.785],[3.02,-2.961],[3.274,-2.965],[3.274,-3.997],[3.024,-3.997],[3.02,-4.036],[2.997,-4.044],[3.0,-4.177],[3.262,-4.177],[3.262,-5.08],[3.0,-5.088],[2.997,-5.233],[3.02,-5.241],[3.024,-5.284],[3.696,-5.284],[3.696,-6.429],[3.849,-6.433],[3.849,-6.73],[3.704,-6.73],[3.696,-6.781],[2.5,-6.781],[2.496,-6.73],[2.351,-6.73],[2.348,-6.589],[2.203,-6.597],[2.199,-6.581],[2.058,-6.581],[2.054,-6.597],[1.855,-6.597],[1.851,-6.581],[1.71,-6.581],[1.706,-6.597],[1.503,-6.597],[1.499,-6.581],[1.359,-6.581],[1.355,-6.597],[1.155,-6.597],[1.151,-6.581],[1.011,-6.581],[1.007,-6.597],[0.803,-6.597],[0.799,-6.581],[0.659,-6.581],[0.655,-6.597],[0.455,-6.597],[0.452,-6.581],[0.311,-6.581],[0.307,-6.597],[0.104,-6.597],[0.1,-6.581],[-0.041,-6.581],[-0.045,-6.597],[-0.244,-6.597],[-0.248,-6.581],[-0.389,-6.581],[-0.393,-6.597],[-0.596,-6.597],[-0.6,-6.581],[-0.741,-6.581],[-0.745,-6.597],[-0.944,-6.597],[-0.948,-6.581],[-1.089,-6.581],[-1.093,-6.597],[-1.296,-6.597],[-1.3,-6.581],[-1.441,-6.581],[-1.445,-6.597],[-1.644,-6.597],[-1.648,-6.581],[-1.789,-6.581],[-1.792,-6.597],[-1.996,-6.597],[-2.0,-6.581],[-2.14,-6.581],[-2.144,-6.597],[-2.348,-6.589],[-2.351,-6.73],[-2.496,-6.73],[-2.5,-6.781],[-3.696,-6.781],[-3.704,-6.73],[-3.849,-6.73],[-3.849,-6.433],[-3.696,-6.429],[-3.696,-5.284],[-3.024,-5.284],[-3.02,-5.147],[-2.997,-5.139],[-3.004,-5.08],[-3.262,-5.08],[-3.262,-4.197],[-3.024,-4.197],[-3.02,-4.095],[-2.997,-4.091],[-2.997,-4.021],[-3.282,-4.013],[-3.282,-2.879],[-3.02,-2.875],[-3.02,-2.703],[-3.172,-2.699],[-3.172,-1.558],[-3.0,-1.558],[-2.997,-1.499],[-3.02,-1.491],[-3.024,-1.378],[-3.266,-1.378],[-3.266,-0.393],[-3.024,-0.393],[-3.02,-0.244],[-2.997,-0.24],[-3.0,-0.209],[-3.188,-0.209],[-3.188,0.659],[-3.024,0.659],[-3.02,0.803],[-2.997,0.811],[-3.004,0.842],[-3.157,0.842],[-3.157,2.035],[-3.02,2.039],[-3.02,2.211],[-3.215,2.219],[-3.215,3.258],[-3.0,3.258],[-2.997,3.399],[-3.016,3.403]],[[1.608,6.593],[1.59,6.505],[1.55,6.456],[1.495,6.427],[1.448,6.42],[-1.628,6.42],[-1.689,6.432],[-1.741,6.467],[-1.776,6.519],[-1.788,6.593],[-1.777,6.593],[-1.773,6.574],[-1.632,6.574],[-1.624,6.597],[-1.448,6.597],[-1.448,7.074],[-0.549,7.074],[-0.545,6.593],[-0.448,6.597],[-0.448,7.074],[0.448,7.074],[0.452,6.578],[0.467,6.578],[0.471,6.593],[0.549,6.597],[0.549,7.074],[1.448,7.074],[1.448,6.578],[1.519,6.574],[1.523,6.593]],[[-1.965,6.597],[-1.992,6.491],[-2.064,6.432],[-2.371,6.397],[-2.488,6.352],[-2.581,6.294],[-2.664,6.221],[-2.723,6.149],[-2.779,6.054],[-2.812,5.966],[-2.84,5.796],[-2.84,3.676],[-2.859,3.601],[-2.925,3.535],[-3.02,3.517],[-3.02,3.602],[-2.997,3.61],[-3.0,3.677],[-3.696,3.677],[-3.696,6.546],[-3.872,6.554],[-3.872,6.902],[-3.849,6.906],[-3.849,7.324],[-3.348,7.324],[-3.344,6.902],[-2.852,6.902],[-2.848,7.324],[-2.351,7.324],[-2.351,6.906],[-2.324,6.898],[-2.324,6.589],[-2.129,6.597],[-2.121,6.574],[-1.98,6.574],[-1.976,6.597]]],"cat":[[[2.986,5.935],[2.908,5.931],[2.838,5.963],[2.806,5.997],[2.723,6.149],[2.653,6.233],[2.542,6.321],[2.43,6.377],[2.34,6.404],[2.231,6.419],[1.491,6.423],[1.409,6.467],[1.365,6.549],[1.363,6.593],[1.377,6.593],[1.382,6.578],[1.52,6.578],[1.525,6.593],[1.622,6.599],[2.5,8.078],[2.836,6.308],[2.949,6.114],[2.938,6.078],[2.969,6.012],[2.974,5.966],[3.005,5.951]],[[-1.261,6.599],[-1.267,6.534],[-1.296,6.478],[-1.345,6.439],[-1.389,6.423],[-2.216,6.42],[-2.386,6.392],[-2.502,6.344],[-2.606,6.275],[-2.685,6.198],[-2.772,6.075],[-2.808,6.045],[-2.896,6.021],[-2.974,6.043],[-2.969,6.058],[-2.943,6.063],[-2.892,6.165],[-2.898,6.206],[-2.836,6.298],[-2.5,8.078],[-1.622,6.604],[-1.423,6.599],[-1.418,6.578],[-1.28,6.578],[-1.275,6.599]],[[-2.999,1.257],[-2.943,1.115],[-2.892,0.931],[-2.859,0.889],[-2.841,0.829],[-2.843,-0.477],[-2.887,-0.559],[-2.967,-0.602],[-3.02,-0.779],[-3.02,-0.594],[-3.0,-0.584],[-3.0,-0.446],[-3.02,-0.441],[-3.02,-0.253],[-3.046,-0.247],[-3.148,-0.656],[-3.25,-0.951],[-3.454,-1.431],[-3.933,-2.415],[-4.112,-2.87],[-4.173,-3.074],[-4.234,-3.395],[-4.244,-3.681],[-4.229,-3.936],[-4.168,-4.267],[-4.056,-4.614],[-3.918,-4.9],[-3.831,-5.038],[-3.704,-5.196],[-3.566,-5.328],[-3.449,-5.415],[-3.316,-5.481],[-3.193,-5.517],[-3.025,-5.522],[-3.02,-5.492],[-3.0,-5.487],[-3.0,-5.349],[-3.02,-5.328],[-2.969,-5.33],[-2.911,-5.354],[-2.867,-5.398],[-2.843,-5.456],[-2.839,-5.811],[-2.812,-5.966],[-2.749,-6.109],[-2.641,-6.244],[-2.502,-6.344],[-2.325,-6.408],[-2.216,-6.42],[-1.746,-6.427],[-1.703,-6.447],[-1.659,-6.491],[-1.635,-6.549],[-1.634,-6.599],[-1.648,-6.578],[-1.791,-6.578],[-1.796,-6.599],[-1.995,-6.599],[-2.0,-6.583],[-2.285,-6.599],[-2.382,-6.573],[-2.591,-6.634],[-2.775,-6.665],[-2.974,-6.675],[-3.178,-6.665],[-3.341,-6.639],[-3.556,-6.578],[-3.719,-6.517],[-3.984,-6.369],[-4.204,-6.201],[-4.438,-5.966],[-4.617,-5.736],[-4.785,-5.461],[-4.943,-5.119],[-5.015,-4.92],[-5.086,-4.675],[-5.142,-4.41],[-5.188,-4.028],[-5.193,-3.609],[-5.168,-3.334],[-5.127,-3.104],[-5.02,-2.727],[-4.846,-2.293],[-4.622,-1.844],[-4.158,-0.997],[-4.02,-0.707],[-3.877,-0.36],[-3.811,-0.14],[-3.739,0.247],[-3.729,0.502],[-3.755,0.758],[-3.857,1.13],[-3.852,1.273],[-3.826,1.395],[-3.739,1.507],[-3.642,1.553],[-3.449,1.558],[-3.336,1.497],[-3.26,1.411],[-3.153,1.212],[-3.097,1.069],[-3.025,0.809],[-3.0,0.814],[-3.0,0.957],[-3.02,0.962],[-3.02,1.155],[-3.0,1.166]]]};
DECOR_POLY.rocket = [[[4.3,-0.43],[4.46,-0.52],[4.61,-0.61],[4.76,-0.71],[4.91,-0.81],[5.06,-0.91],[5.2,-1.02],[5.34,-1.13],[5.48,-1.24],[5.62,-1.36],[5.75,-1.48],[5.87,-1.6],[6,-1.72],[6.12,-1.85],[6.24,-1.98],[6.35,-2.11],[6.46,-2.25],[6.57,-2.39],[6.68,-2.53],[6.78,-2.67],[6.87,-2.81],[6.97,-2.96],[7.05,-3.11],[7.14,-3.26],[7.22,-3.41],[7.3,-3.57],[7.37,-3.73],[7.44,-3.88],[7.51,-4.05],[7.57,-4.21],[7.62,-4.37],[7.67,-4.54],[7.72,-4.7],[7.77,-4.87],[7.8,-5.04],[7.84,-5.21],[7.87,-5.39],[7.89,-5.56],[7.91,-5.74],[7.93,-5.91],[7.94,-6.09],[7.94,-6.27],[7.94,-6.44],[7.94,-6.62],[7.93,-6.8],[7.92,-6.98],[7.9,-7.17],[7.87,-7.35],[7.84,-7.53],[7.83,-7.59],[7.81,-7.66],[7.79,-7.74],[7.77,-7.82],[7.75,-7.91],[7.72,-8],[7.69,-8.09],[7.66,-8.19],[7.63,-8.3],[7.59,-8.4],[7.55,-8.51],[7.51,-8.62],[7.47,-8.73],[7.43,-8.85],[7.38,-8.96],[7.33,-9.08],[7.28,-9.2],[7.23,-9.32],[7.17,-9.44],[7.12,-9.55],[7.06,-9.67],[7,-9.79],[6.94,-9.9],[6.88,-10.02],[6.81,-10.13],[6.75,-10.24],[6.68,-10.34],[6.61,-10.45],[6.54,-10.54],[6.47,-10.64],[6.4,-10.73],[6.33,-10.82],[6.26,-10.9],[6.18,-10.98],[6.11,-11.05],[6.03,-11.11],[5.96,-11.17],[5.88,-11.23],[5.81,-11.27],[5.73,-11.31],[5.65,-11.34],[5.57,-11.36],[5.49,-11.38],[5.42,-11.38],[5.34,-11.38],[5.26,-11.37],[5.18,-11.34],[5.1,-11.31],[5.08,-11.19],[5.07,-11.07],[5.05,-10.95],[5.04,-10.84],[5.02,-10.72],[5,-10.6],[4.98,-10.49],[4.96,-10.37],[4.94,-10.26],[4.92,-10.15],[4.9,-10.04],[4.87,-9.93],[4.85,-9.82],[4.82,-9.71],[4.8,-9.6],[4.77,-9.49],[4.74,-9.38],[4.7,-9.28],[4.67,-9.17],[4.64,-9.06],[4.6,-8.96],[4.56,-8.86],[4.52,-8.75],[4.48,-8.65],[4.43,-8.55],[4.39,-8.45],[4.34,-8.35],[4.29,-8.25],[4.23,-8.15],[4.18,-8.05],[4.12,-7.96],[4.06,-7.86],[4,-7.77],[3.93,-7.67],[3.87,-7.58],[3.79,-7.48],[3.72,-7.39],[3.65,-7.3],[3.57,-7.21],[3.48,-7.12],[3.4,-7.03],[3.31,-6.94],[3.25,-7.05],[3.2,-7.16],[3.15,-7.26],[3.11,-7.35],[3.07,-7.44],[3.04,-7.53],[3.01,-7.61],[2.98,-7.68],[2.96,-7.75],[2.93,-7.81],[2.9,-7.87],[2.87,-7.93],[2.83,-7.98],[2.79,-8.03],[2.74,-8.07],[2.69,-8.11],[2.63,-8.15],[2.56,-8.18],[2.48,-8.21],[2.39,-8.23],[2.28,-8.26],[2.17,-8.28],[2.04,-8.3],[1.89,-8.31],[1.9,-8.38],[1.91,-8.46],[1.93,-8.55],[1.95,-8.65],[1.98,-8.75],[2.01,-8.87],[2.05,-8.98],[2.09,-9.11],[2.13,-9.23],[2.17,-9.36],[2.22,-9.5],[2.26,-9.63],[2.3,-9.76],[2.35,-9.9],[2.39,-10.03],[2.43,-10.17],[2.47,-10.3],[2.51,-10.43],[2.54,-10.55],[2.57,-10.67],[2.6,-10.78],[2.62,-10.89],[2.64,-10.98],[2.65,-11.08],[2.65,-11.16],[2.65,-11.23],[2.64,-11.29],[2.62,-11.34],[2.56,-11.42],[2.49,-11.49],[2.41,-11.54],[2.32,-11.57],[2.22,-11.6],[2.11,-11.61],[2,-11.61],[1.89,-11.61],[1.77,-11.6],[1.67,-11.6],[1.56,-11.59],[1.47,-11.59],[1.41,-11.59],[1.34,-11.59],[1.27,-11.59],[1.18,-11.59],[1.08,-11.6],[0.97,-11.6],[0.86,-11.6],[0.74,-11.6],[0.61,-11.61],[0.47,-11.61],[0.34,-11.61],[0.19,-11.62],[0.05,-11.62],[-0.1,-11.62],[-0.25,-11.62],[-0.41,-11.62],[-0.56,-11.62],[-0.71,-11.62],[-0.86,-11.62],[-1.01,-11.62],[-1.16,-11.61],[-1.31,-11.61],[-1.45,-11.6],[-1.58,-11.59],[-1.71,-11.59],[-1.84,-11.58],[-1.96,-11.56],[-2.07,-11.55],[-2.17,-11.54],[-2.26,-11.52],[-2.35,-11.5],[-2.42,-11.48],[-2.49,-11.46],[-2.54,-11.44],[-2.57,-11.41],[-2.6,-11.38],[-2.62,-11.33],[-2.63,-11.27],[-2.64,-11.2],[-2.64,-11.12],[-2.63,-11.03],[-2.62,-10.93],[-2.6,-10.82],[-2.57,-10.71],[-2.55,-10.59],[-2.51,-10.46],[-2.48,-10.33],[-2.44,-10.2],[-2.4,-10.06],[-2.36,-9.92],[-2.31,-9.79],[-2.27,-9.65],[-2.23,-9.51],[-2.18,-9.37],[-2.14,-9.24],[-2.1,-9.11],[-2.06,-8.99],[-2.02,-8.87],[-1.99,-8.75],[-1.96,-8.65],[-1.94,-8.55],[-1.91,-8.46],[-1.9,-8.38],[-1.89,-8.31],[-2.04,-8.29],[-2.17,-8.28],[-2.29,-8.26],[-2.39,-8.23],[-2.49,-8.2],[-2.57,-8.17],[-2.64,-8.14],[-2.7,-8.1],[-2.76,-8.06],[-2.8,-8.01],[-2.85,-7.96],[-2.88,-7.91],[-2.92,-7.85],[-2.95,-7.78],[-2.98,-7.71],[-3.01,-7.64],[-3.04,-7.56],[-3.08,-7.47],[-3.11,-7.38],[-3.15,-7.28],[-3.2,-7.17],[-3.25,-7.06],[-3.31,-6.94],[-3.4,-7.03],[-3.48,-7.12],[-3.57,-7.21],[-3.65,-7.3],[-3.72,-7.39],[-3.8,-7.48],[-3.87,-7.58],[-3.93,-7.67],[-4,-7.77],[-4.06,-7.86],[-4.12,-7.96],[-4.18,-8.05],[-4.24,-8.15],[-4.29,-8.25],[-4.34,-8.35],[-4.39,-8.45],[-4.44,-8.55],[-4.48,-8.65],[-4.52,-8.75],[-4.56,-8.86],[-4.6,-8.96],[-4.64,-9.06],[-4.67,-9.17],[-4.71,-9.28],[-4.74,-9.38],[-4.77,-9.49],[-4.8,-9.6],[-4.83,-9.71],[-4.85,-9.82],[-4.88,-9.93],[-4.9,-10.04],[-4.92,-10.15],[-4.95,-10.26],[-4.97,-10.37],[-4.99,-10.49],[-5,-10.6],[-5.02,-10.72],[-5.04,-10.84],[-5.05,-10.95],[-5.07,-11.07],[-5.09,-11.19],[-5.1,-11.31],[-5.17,-11.34],[-5.24,-11.38],[-5.31,-11.42],[-5.39,-11.45],[-5.46,-11.46],[-5.54,-11.46],[-5.61,-11.44],[-5.68,-11.42],[-5.75,-11.38],[-5.83,-11.34],[-5.9,-11.29],[-5.97,-11.23],[-6.04,-11.17],[-6.12,-11.1],[-6.19,-11.02],[-6.26,-10.94],[-6.33,-10.86],[-6.4,-10.76],[-6.48,-10.67],[-6.55,-10.57],[-6.61,-10.46],[-6.68,-10.35],[-6.75,-10.24],[-6.82,-10.13],[-6.88,-10.01],[-6.95,-9.89],[-7.01,-9.77],[-7.07,-9.65],[-7.13,-9.53],[-7.19,-9.41],[-7.25,-9.29],[-7.3,-9.16],[-7.35,-9.04],[-7.4,-8.92],[-7.45,-8.8],[-7.5,-8.68],[-7.54,-8.57],[-7.59,-8.45],[-7.62,-8.34],[-7.66,-8.24],[-7.7,-8.13],[-7.73,-8.03],[-7.76,-7.94],[-7.78,-7.85],[-7.8,-7.76],[-7.82,-7.68],[-7.84,-7.61],[-7.85,-7.54],[-7.88,-7.36],[-7.9,-7.18],[-7.92,-6.99],[-7.93,-6.81],[-7.94,-6.63],[-7.94,-6.45],[-7.94,-6.27],[-7.94,-6.1],[-7.93,-5.92],[-7.91,-5.74],[-7.89,-5.57],[-7.86,-5.39],[-7.84,-5.22],[-7.8,-5.05],[-7.76,-4.88],[-7.72,-4.71],[-7.67,-4.54],[-7.62,-4.38],[-7.57,-4.21],[-7.51,-4.05],[-7.44,-3.89],[-7.37,-3.73],[-7.3,-3.57],[-7.23,-3.41],[-7.15,-3.26],[-7.06,-3.11],[-6.97,-2.96],[-6.88,-2.81],[-6.79,-2.67],[-6.69,-2.52],[-6.58,-2.38],[-6.48,-2.25],[-6.37,-2.11],[-6.25,-1.98],[-6.13,-1.85],[-6.01,-1.72],[-5.89,-1.6],[-5.76,-1.47],[-5.63,-1.36],[-5.49,-1.24],[-5.35,-1.13],[-5.21,-1.02],[-5.07,-0.91],[-4.92,-0.81],[-4.77,-0.71],[-4.62,-0.61],[-4.46,-0.52],[-4.3,-0.43],[-4.29,-0.22],[-4.29,-0.01],[-4.28,0.19],[-4.27,0.4],[-4.25,0.61],[-4.24,0.82],[-4.23,1.02],[-4.21,1.23],[-4.19,1.44],[-4.17,1.64],[-4.15,1.85],[-4.13,2.05],[-4.1,2.26],[-4.08,2.46],[-4.05,2.66],[-4.02,2.87],[-3.99,3.07],[-3.95,3.27],[-3.92,3.48],[-3.88,3.68],[-3.84,3.88],[-3.8,4.08],[-3.76,4.28],[-3.71,4.48],[-3.67,4.68],[-3.62,4.88],[-3.57,5.08],[-3.52,5.27],[-3.46,5.47],[-3.4,5.67],[-3.35,5.86],[-3.28,6.06],[-3.22,6.25],[-3.16,6.45],[-3.09,6.64],[-3.02,6.84],[-2.95,7.03],[-2.87,7.22],[-2.79,7.41],[-2.71,7.6],[-2.63,7.79],[-2.55,7.98],[-2.46,8.17],[-2.37,8.36],[-2.28,8.55],[-2.19,8.74],[-2.09,8.92],[-1.99,9.11],[-1.96,9.17],[-1.92,9.23],[-1.88,9.31],[-1.83,9.39],[-1.78,9.49],[-1.72,9.58],[-1.66,9.69],[-1.59,9.79],[-1.52,9.91],[-1.45,10.02],[-1.38,10.14],[-1.3,10.26],[-1.22,10.38],[-1.14,10.49],[-1.06,10.61],[-0.98,10.73],[-0.89,10.84],[-0.81,10.94],[-0.73,11.05],[-0.65,11.14],[-0.56,11.24],[-0.49,11.32],[-0.41,11.39],[-0.33,11.46],[-0.26,11.51],[-0.19,11.56],[-0.12,11.59],[-0.06,11.61],[0,11.62],[0.06,11.61],[0.13,11.59],[0.2,11.56],[0.27,11.51],[0.34,11.45],[0.42,11.39],[0.5,11.31],[0.58,11.23],[0.66,11.13],[0.74,11.03],[0.82,10.93],[0.9,10.82],[0.99,10.71],[1.07,10.59],[1.15,10.47],[1.23,10.36],[1.3,10.24],[1.38,10.12],[1.45,10],[1.52,9.89],[1.59,9.78],[1.65,9.68],[1.71,9.58],[1.77,9.48],[1.82,9.4],[1.86,9.32],[1.9,9.25],[1.94,9.19],[2.05,9.01],[2.15,8.83],[2.25,8.64],[2.34,8.46],[2.44,8.27],[2.53,8.08],[2.62,7.89],[2.7,7.7],[2.79,7.51],[2.87,7.32],[2.94,7.13],[3.02,6.93],[3.09,6.74],[3.16,6.54],[3.23,6.34],[3.29,6.14],[3.35,5.95],[3.41,5.75],[3.47,5.55],[3.53,5.34],[3.58,5.14],[3.63,4.94],[3.68,4.74],[3.73,4.53],[3.77,4.33],[3.81,4.12],[3.86,3.92],[3.89,3.71],[3.93,3.51],[3.96,3.3],[4,3.1],[4.03,2.89],[4.06,2.68],[4.08,2.47],[4.11,2.27],[4.13,2.06],[4.16,1.85],[4.18,1.64],[4.2,1.44],[4.21,1.23],[4.23,1.02],[4.24,0.81],[4.26,0.6],[4.27,0.4],[4.28,0.19],[4.29,-0.02],[4.29,-0.22]]];
// The Foot: a square phone (the cuboid is the squarest bone in the body). Screen on the left, keypad on the right, 70s slot vents.
const FOOT = (() => {
  const c = makeCfg({
    id: 'foot', tab: 'Foot', theme: 'burnt', sq: true, W: 9.4, bottom: 2.05, ...SCREEN27,
    brain: { tag: 'Pico 2', name: 'Raspberry Pi Pico 2', cost: 5.8 },
    about: ['Brain  Pico 2', 'Modem  A7682E 4G', 'Screen 2.7in'],
    blurb: 'Square 9.4cm body: Pico 2 + 2.7in screen on the left, keypad on the right',
  });
  c.WIN = { ...c.WIN, x: -1.85 };
  const top = c.WIN.y + c.WIN.h / 2 - KEYSPEC.kh / 2;   // the top of the keypad lines up with the top of the screen
  c.keys = { ...KEYSPEC, kw: 1.0, cols: [1.35, 2.55, 3.75], rows: [0, 1, 2, 3, 4].map((i) => top - i * KEYSPEC.pitch) };
  c.shift = { display: [-1.85, 0], pico: [-1.85, 0], bat: [-1.85, 0], modem: [1.4, 2.0], spk: [1.4, 2.0], mic: [1.4, 2.0], amigo: [1.4, 2.0], glue: [2.4, 0] };
  return c;
})();
const PHONES = {
  cheap: makeCfg({
    id: 'cheap', tab: 'Funny', theme: 'yellow', W: 6.0, ...SCREEN27,
    brain: { tag: 'Pico 2', name: 'Raspberry Pi Pico 2', cost: 5.8 },
    about: ['Brain  Pico 2', 'Modem  A7682E 4G', 'Screen 2.7in'],
    blurb: 'Pico 2 + 2.7in screen + keypad',
  }),
  foot: FOOT,
  standard: makeCfg({
    id: 'standard', tab: 'Jaw', theme: 'brown', W: 6.0, ...SCREEN27,
    brain: { tag: 'ESP32-S3', name: 'ESP32-S3-Pico', cost: 9.2 },
    about: ['Brain  ESP32-S3', 'Modem  A7682E 4G', 'Screen 2.7in'],
    blurb: 'ESP32-S3 (Wi-Fi, Bluetooth, more memory) + 2.7in screen + keypad',
  }),
};
PHONES.touch = makeCfg({
  id: 'touch', tab: 'Hip', theme: 'black', touch: true, W: 6.0,
  modW: 3.8, modH: 8.2, actW: 2.905, actH: 6.689,           // Pico-CapTouch-ePaper-2.9: 82.0 x 38.0 mm board, 66.89 x 29.05 mm display, stood upright
  screen: { kind: 'touch', w: 128, h: 296 }, modLabel: '2.9in touch e-paper module',
  brain: { tag: 'Pico 2', name: 'Raspberry Pi Pico 2', cost: 5.8 },
  about: ['Brain  Pico 2', 'Modem  A7682E 4G', 'Screen 2.9in touch'],
  blurb: 'Pico 2 + 2.9in touch screen, on-screen keyboard',
});
// Vellum: Inkplate 6PLUS (6in e-paper, touch, ESP32 all on one board). Board outline is NOT published: sizes here are estimates.
PHONES.vellum = makeCfg({
  id: 'vellum', tab: 'Back', theme: 'mint', touch: true, integrated: true, W: 11.2, bottom: 4.6,
  modW: 10.0, modH: 13.6, actW: 9.14, actH: 12.19, modColor: '#23262b',
  screen: { kind: 'touch', w: 219, h: 296 }, modLabel: 'Inkplate 6PLUS (6in touch e-paper + ESP32)',
  brain: { tag: 'ESP32', name: 'Inkplate 6PLUS', cost: 0 }, boardTag: 'Inkplate 6PLUS',
  about: ['Brain  ESP32 (on board)', 'Modem  A7682E 4G', 'Screen 6in touch'],
  blurb: 'Inkplate 6PLUS: 6in touch e-paper + ESP32 on one board (size estimated)',
});
// Glossy: Waveshare ESP32-S3-Touch-LCD-4.3, full colour. Board 112.4 x 75.1 mm (Waveshare), stood upright.
PHONES.glossy = makeCfg({
  id: 'glossy', tab: 'Skull', theme: 'blue', touch: true, integrated: true, colour: true, W: 8.2, bottom: 4.6, glass: { w: 6.72, h: 10.55 },   // glass 105.5 x 67.2 mm is an estimate for the 4.3in panel
  modW: 7.51, modH: 11.24, actW: 5.386, actH: 9.504, modColor: '#050608',
  screen: { kind: 'touch', w: 168, h: 296 }, modLabel: 'Waveshare ESP32-S3-Touch-LCD-4.3',
  brain: { tag: 'ESP32-S3', name: 'ESP32-S3-Touch-LCD-4.3', cost: 0 }, boardTag: 'ESP32-S3 + 4.3in',
  about: ['Brain  ESP32-S3 (on board)', 'Modem  A7682E 4G', 'Screen 4.3in colour'],
  blurb: 'Waveshare ESP32-S3 4.3in full colour touch LCD (800x480) + ESP32-S3 on one board',
});

// ---------- Build: mix and match. Every part is optional, so the phone starts as an empty case ----------
const B_SCREENS = {
  e27: { base: 'cheap', name: '2.7in paper + keypad', sub: 'small paper-style screen with a keypad', minW: 6.0 },
  e29: { base: 'touch', name: '2.9in touch paper', sub: 'narrow and tall', minW: 6.0 },
  e6: { base: 'vellum', name: '6in touch paper', sub: 'brain is on the board', minW: 11.2 },
  lcd: { base: 'glossy', name: '4.3in colour touch', sub: 'brain is on the board', minW: 8.2 },
  lcd5: { cfg: 'LCD5', name: '5in colour touch', sub: 'bigger screen, brain is on the board', minW: 9.4 },
};
const B_CASES = [[6.0, 'Small case', '6 cm wide'], [8.2, 'Medium case', '8.2 cm wide'], [9.4, 'Large case', '9.4 cm wide'], [11.2, 'Extra large case', '11.2 cm wide']];
const BKEY = 'bonephone.build.v1';
// "What do you want it to do?": tick what you want and the parts pick themselves. [id, label, what it adds]
const B_WISHES = [
  ['text', 'Send texts and use mobile data', '4G modem and battery'],
  ['calls', 'Make phone calls', 'adds speaker and mic'],
  ['wifi', 'Wi-Fi and Bluetooth', 'an ESP32 brain'],
  ['video', 'Watch videos', 'colour screen, sound and Wi-Fi'],
  ['music', 'Play music and sounds', 'speaker and mic'],
  ['games', 'Play games', 'colour touch screen'],
  ['books', 'Read books and long articles', '6in paper screen'],
  ['big', 'A big screen', '6in paper or 5in colour'],
  ['keys', 'Real buttons to type on', 'keypad on the 2.7in screen'],
  ['touch', 'Tap and swipe on a touch screen', 'a touch screen'],
  ['longlife', 'Battery that lasts for days', 'paper screen'],
];
const B0 = () => ({ wants: [], screen: null, brain: null, keypad: false, modem: false, glue: false, audio: false, battery: false, buttons: false, caseW: 6.0 });
let B = B0();
let bNote = '';
const bIntegrated = () => B.screen === 'e6' || B.screen === 'lcd' || B.screen === 'lcd5';
const bTouch = () => !!B.screen && B.screen !== 'e27';
function bNormalise() {
  bNote = '';
  if (B.screen && !B_SCREENS[B.screen]) B.screen = null;
  if (B.brain !== 'pico' && B.brain !== 'esp') B.brain = null;
  if (bIntegrated() && B.brain) { B.brain = null; bNote = 'That screen has its own brain on the board, so the separate brain came out.'; }
  if (bTouch() && B.keypad) { B.keypad = false; bNote = 'A touch screen types for itself, so the keypad came out.'; }
  const min = B.screen ? B_SCREENS[B.screen].minW : 6.0;
  if (!B_CASES.some((c) => c[0] === B.caseW)) B.caseW = 6.0;
  if (B.caseW < min) { B.caseW = min; bNote = bNote || 'That screen needs a bigger case, so the case grew to fit.'; }
}
const B_VERSION = 2;   // v1 saves (no "v" field) are read the same way, so nobody's saved build is lost on upgrade
const lsBackup = (key, raw) => { try { if (raw != null && localStorage.getItem(key + '.backup') == null) localStorage.setItem(key + '.backup', raw); } catch (e) { /* ignore */ } };
// Accepts anything that was ever saved (or hand-edited, or corrupted) and returns a safe Build object. Unknown or invalid fields fall back to the empty-case defaults.
function bSanitise(s) {
  const o = B0();
  if (!s || typeof s !== 'object' || Array.isArray(s)) return o;
  if (Array.isArray(s.wants)) o.wants = B_WISHES.map((w) => w[0]).filter((id) => s.wants.includes(id));
  if (typeof s.screen === 'string' && Object.prototype.hasOwnProperty.call(B_SCREENS, s.screen)) o.screen = s.screen;
  if (s.brain === 'pico' || s.brain === 'esp') o.brain = s.brain;
  ['keypad', 'modem', 'glue', 'audio', 'battery', 'buttons'].forEach((k) => { o[k] = s[k] === true; });
  const cw = Number(s.caseW);
  if (B_CASES.some((c) => c[0] === cw)) o.caseW = cw;
  return o;
}
try {
  const raw = localStorage.getItem(BKEY);
  if (raw != null) { try { B = bSanitise(JSON.parse(raw)); } catch (e) { lsBackup(BKEY, raw); B = B0(); } }   // unreadable save: keep a copy, start with an empty case
} catch (e) { /* storage may be unavailable */ }
function makeBuildCfg() {
  bNormalise();
  const sc = B_SCREENS[B.screen || 'e27'];
  const base = sc.cfg ? LCD5 : PHONES[sc.base];
  const integ = bIntegrated();
  const brain = integ ? base.brain : (B.brain === 'esp' ? PHONES.standard.brain : PHONES.cheap.brain);
  const about = [];
  const blurb = B.screen ? 'Your build: ' + B_SCREENS[B.screen].name + (integ ? '' : (B.brain ? ' + ' + brain.tag : '')) : 'Your build: an empty case, add some parts';
  return makeCfg({
    ...base, id: 'build', tab: 'Build', W: Math.max(B.caseW, base.W), brain, about, blurb,
    picoColor: B.brain === 'esp' ? '#1a1a1c' : '#1f6b4a',
    installed: { screen: !!B.screen, brain: !!B.brain, keypad: !!B.keypad, modem: !!B.modem, glue: !!B.glue, audio: !!B.audio, battery: !!B.battery, buttons: !!B.buttons },
  });
}
// (PHONES.build is created below, after LCD5, because a saved 5in build needs it)
// Waveshare ESP32-S3-Touch-LCD-5 (800x480): board 127.7 x 87.45 mm is published; the picture area and glass sizes are estimates for a standard 5in panel. Only offered on the Build tab.
const LCD5 = makeCfg({
  id: 'lcd5', tab: '5in', theme: 'blue', touch: true, integrated: true, colour: true, W: 9.4, bottom: 4.6, glass: { w: 7.58, h: 12.07 },
  modW: 8.745, modH: 12.77, actW: 6.48, actH: 10.8, modColor: '#050608',
  screen: { kind: 'touch', w: 178, h: 296 }, modLabel: 'Waveshare ESP32-S3-Touch-LCD-5',
  brain: { tag: 'ESP32-S3', name: 'ESP32-S3-Touch-LCD-5', cost: 0 }, boardTag: 'ESP32-S3 + 5in',
  about: ['Brain  ESP32-S3 (on board)', 'Modem  A7682E 4G', 'Screen 5in colour'],
  blurb: 'Waveshare ESP32-S3 5in colour touch LCD + ESP32-S3 on one board',
});
try { PHONES.build = makeBuildCfg(); }
catch (e) { console.warn('Saved build could not be used, starting with an empty case', e); lsBackup(BKEY, (() => { try { return localStorage.getItem(BKEY); } catch (e2) { return null; } })()); B = B0(); PHONES.build = makeBuildCfg(); }
let CUR = PHONES.cheap;
let W = CUR.W, H = CUR.H, CORNER = CUR.CORNER, WIN = CUR.WIN;
let SW = 200, SH = 240, sg, tex;
let G = {};
let curKeyCaps = null;   // { K, defs } of the keypad on screen, used to add the printable keycaps to the STL
function pin(g, name, x, y, z) { (g.userData.pins = g.userData.pins || {})[name] = [x, y, z]; }
let parts = [], keyObjs = [], keyMeshes = [], activeArea = null;
let backGroup = null, frontGroup = null, wordmark = null;
let curShape = 'classic';
let custom = { name: 'My shape', pieces: [], open: null };   // Workshop shape: pieces are 2D outlines in cm from the phone centre, y up
let phone = null;
const baseTotal = () => Math.round(parts.reduce((a, p) => a + p.cost, 0));

function addPart(group, asm, exp, label, anchor, cost) {
  group.position.z = asm;
  phone.add(group);
  parts.push({ group, asm, exp, label, anchor, cost, on: true });
}

const KEY_DEFS = [
  { id: 'call', main: 'CALL', col: 0, row: 0, color: '#3a9a5b', text: '#ffffff', size: 28 },
  { id: 'ok',   main: 'OK',   col: 1, row: 0, themed: true, size: 32 },
  { id: 'end',  main: 'END',  col: 2, row: 0, color: '#c4403a', text: '#ffffff', size: 28 },
  { id: '1', main: '1', sub: '',     col: 0, row: 1, themed: true },
  { id: '2', main: '2', sub: 'ABC',  col: 1, row: 1, themed: true },
  { id: '3', main: '3', sub: 'DEF',  col: 2, row: 1, themed: true },
  { id: '4', main: '4', sub: 'GHI',  col: 0, row: 2, themed: true },
  { id: '5', main: '5', sub: 'JKL',  col: 1, row: 2, themed: true },
  { id: '6', main: '6', sub: 'MNO',  col: 2, row: 2, themed: true },
  { id: '7', main: '7', sub: 'PQRS', col: 0, row: 3, themed: true },
  { id: '8', main: '8', sub: 'TUV',  col: 1, row: 3, themed: true },
  { id: '9', main: '9', sub: 'WXYZ', col: 2, row: 3, themed: true },
  { id: '*', main: '*', sub: '',     col: 0, row: 4, themed: true },
  { id: '0', main: '0', sub: '+',    col: 1, row: 4, themed: true },
  { id: '#', main: '#', sub: '',     col: 2, row: 4, themed: true },
];
function drawKeyLabel(k) {
  const { g } = k.cv, d = k.def;
  g.clearRect(0, 0, 160, 80);
  g.fillStyle = d.text || theme.keyText;
  g.textBaseline = 'middle';
  if (d.sub !== undefined) {
    g.font = 'bold 40px Arial, sans-serif'; g.textAlign = d.sub ? 'right' : 'center';
    g.fillText(d.main, d.sub ? 76 : 80, 42);
    if (d.sub) { g.font = '19px Arial, sans-serif'; g.textAlign = 'left'; g.fillText(d.sub, 86, 46); }
    // scroll arrows on 2 (up) and 8 (down)
    if (d.id === '2' || d.id === '8') {
      const up = d.id === '2', cx = 118, cy = 15;
      g.beginPath();
      if (up) { g.moveTo(cx, cy - 7); g.lineTo(cx + 8, cy + 6); g.lineTo(cx - 8, cy + 6); }
      else { g.moveTo(cx, cy + 7); g.lineTo(cx + 8, cy - 6); g.lineTo(cx - 8, cy - 6); }
      g.closePath(); g.fill();
    }
  } else {
    g.font = `bold ${d.size || 30}px Arial, sans-serif`; g.textAlign = 'center';
    g.fillText(d.main, 80, 42);
  }
  k.cv.t.needsUpdate = true;
}
function applyTheme(t) {
  theme = t;
  bodyMat.color.set(t.body);
  keyObjs.forEach((k) => { if (k.def.themed) k.mat.color.set(t.key); drawKeyLabel(k); });
  drawWordmark();
}

const bodyMat = new THREE.MeshPhysicalMaterial({
  color: theme.body, roughness: 0.62, metalness: 0, clearcoat: 0.15, clearcoatRoughness: 0.6,
});
const silver = std('#b9bcc0', { metalness: 0.85, roughness: 0.35 });
const dark = std('#2c3036');
const dotMat = new THREE.MeshBasicMaterial({ color: '#2b2b2b', toneMapped: false });


// ---------- the name on the back of the case: BONE / PHONE, engraved or raised ----------
const EMB = 0.1;   // how deep the engraving is, in cm (1.0 mm)
const RAISE = 0.11;   // how tall raised lettering stands, in cm (1.1 mm)
let backText = 'engrave';   // the logo is always on the back: engraved or raised. (An older saved 'off' now means engraved.)
try { const v = localStorage.getItem('bonephone.backtext'); if (v === 'engrave' || v === 'raise') backText = v; } catch (e) { /* storage may be unavailable */ }
const BACK_MSG_MAX = 16;
const cleanMsg = (s) => [...String(s || '').replace(/\s+/g, ' ').trim()].filter((c) => BONEFONT[c]).join('').slice(0, BACK_MSG_MAX).trim();
let backMsg = '';
try { backMsg = cleanMsg(localStorage.getItem('bonephone.backmsg')); } catch (e) { /* ignore */ }
const LOGO_SCALE = 0.84;   // the whole logo (30% smaller, then 20% bigger again)
function backLetters() {   // outlines in cm, centred on the middle of the lettering, not yet mirrored
  const em = BONEFONT._.em, u = 1000 / em, gap = 40, capH = BONEFONT._.cap * u, step = capH + 260;
  const lines = ['BONE', 'PHONE'];
  const widthOf = (s) => [...s].reduce((a, c) => a + BONEFONT[c].adv * u, 0) + gap * (s.length - 1);
  const k = LOGO_SCALE * Math.min(W - 1.8, 4.8) / widthOf('PHONE');
  const boneW = widthOf('PHONE') * 0.62, bs = boneW / BONELOGO.w, boneH = BONELOGO.h * bs, boneGap = 330;
  const blockTop = step / 2 + capH / 2, blockBot = -step / 2 - capH / 2 - boneGap - boneH;
  const shiftY = -(blockTop + blockBot) / 2;   // centre text and bone together
  const out = [];
  const by = blockBot + shiftY;
  out.push({ outer: [BONELOGO.p.map(([x, y]) => [(x * bs - boneW / 2) * k, (y * bs + by) * k])], counters: [] });
  lines.forEach((s, li) => {
    let ox = -widthOf(s) / 2;
    const oy = (li === 0 ? 1 : -1) * step / 2 - capH / 2 + shiftY;
    [...s].forEach((c) => {
      const g = BONEFONT[c], rings = g.rings.map((r) => ({ hole: !!r.h, pts: r.p.reduce((a, v, i) => { if (i % 2 === 0) a.push([(ox + v) * k, (oy + r.p[i + 1]) * k]); return a; }, []) }));
      out.push({ outer: rings.filter((r) => !r.hole).map((r) => r.pts), counters: rings.filter((r) => r.hole).map((r) => r.pts) });
      ox += g.adv * u + gap;
    });
  });
  if (backMsg) {   // one line of the person's own words under the logo, as big as fits (but never bigger than a modest size)
    const mw = widthOf(backMsg), km = Math.min(Math.min(W - 1.2, 5.76) / mw, 0.744 / capH);
    const gapCm = 0.5, capCm = capH * km, logoBot = by * k - 0 /* bone bottom, cm */;
    const my = logoBot - gapCm - capCm;   // baseline of the message
    let ox = -mw / 2;
    const msg = [];
    [...backMsg].forEach((c) => {
      const g = BONEFONT[c];
      const rings = g.rings.map((r) => ({ hole: !!r.h, pts: r.p.reduce((a, v, i) => { if (i % 2 === 0) a.push([(ox + v) * km, my + r.p[i + 1] * km]); return a; }, []) }));
      if (rings.length) msg.push({ outer: rings.filter((r) => !r.hole).map((r) => r.pts), counters: rings.filter((r) => r.hole).map((r) => r.pts) });
      ox += g.adv * u + gap;
    });
    const lift = (gapCm + capCm) / 2;   // keep the logo and message together, centred
    out.forEach((l) => { l.outer = l.outer.map((o) => o.map(([x, y]) => [x, y + lift])); l.counters = l.counters.map((o) => o.map(([x, y]) => [x, y + lift])); });
    msg.forEach((l) => { l.outer = l.outer.map((o) => o.map(([x, y]) => [x, y + lift])); l.counters = l.counters.map((o) => o.map(([x, y]) => [x, y + lift])); out.push(l); });
  }
  return out;
}
function buildBackFace() {
  if (!backGroup) return;
  backGroup.children.filter((c) => c.userData.backface).forEach((c) => { backGroup.remove(c); c.geometry.dispose(); });
  const add = (geo, z) => { const mesh = new THREE.Mesh(geo, bodyMat); mesh.position.z = z; mesh.userData.backface = true; backGroup.add(mesh); };
  const plate = (d, holes) => {
    const s = new THREE.Shape(); rrPath(s, -W / 2, -H / 2, W, H, CORNER);
    (holes || []).forEach((h) => s.holes.push(new THREE.Path(h)));
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 32 }); g.translate(0, 0, -d / 2); return g;
  };
  const y0 = -H * 0.22;
  // viewed from behind the case, so mirror left-to-right; read the same way up
  const mir = (pts) => pts.map(([x, y]) => new THREE.Vector2(-x, y + y0));
  const letters = backLetters();
  if (backText === 'raise') {
    add(shellGeometry(0.15), -0.325);
    letters.forEach((l) => l.outer.forEach((o) => {
      const sh = new THREE.Shape(mir(o)); l.counters.forEach((c) => sh.holes.push(new THREE.Path(mir(c))));
      const d = RAISE + 0.03, g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -d);
      add(g, -0.4 + 0.03);
    }));
  } else {
    const holes = []; letters.forEach((l) => l.outer.forEach((o) => holes.push(mir(o))));
    add(plate(0.15 - EMB), (-0.4 + EMB - 0.25) / 2);                      // the main plate, inner side
    add(plate(EMB, holes), -0.4 + EMB / 2);                              // the outer skin, with the letters cut out
    letters.forEach((l) => l.counters.forEach((c) => {                    // the middles of B, O and P stay solid
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(mir(c)), { depth: EMB, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, -EMB / 2);
      add(g, -0.4 + EMB / 2);
    }));
  }
}
function setBackMsg(v) {
  backMsg = cleanMsg(v);
  try { localStorage.setItem('bonephone.backmsg', backMsg); } catch (e) { /* ignore */ }
  buildBackFace();
}
function setBackText(v) {
  backText = v;
  try { localStorage.setItem('bonephone.backtext', v); } catch (e) { /* ignore */ }
  buildBackFace();
}
function drawWordmark() { /* the name is now real lettering on the back: see buildBackFace() */ }

function disposeTree(o) {
  o.traverse((c) => {
    if (c.geometry) c.geometry.dispose();
    if (c.material) {
      const m = Array.isArray(c.material) ? c.material : [c.material];
      m.forEach((x) => { if (x.map) x.map.dispose(); if (x !== bodyMat) x.dispose(); });
    }
  });
}

function scatterParts(group, avoid, cx, cy, ww, hh, count) {
  let s = 11;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const a = std('#2a2a2a'), b = std('#b8a77a');
  let n = 0, guard = 0;
  while (n < count && guard++ < 2000) {
    const x = cx + (rnd() - 0.5) * ww, y = cy + (rnd() - 0.5) * hh;
    if (avoid.some(([ax, ay, aw, ah]) => Math.abs(x - ax) < aw / 2 + 0.15 && Math.abs(y - ay) < ah / 2 + 0.15)) continue;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.05), rnd() > 0.5 ? a : b);
    m.position.set(x, y, 0.065);
    if (rnd() > 0.5) m.rotation.z = Math.PI / 2;
    group.add(m); n++;
  }
}

// ---------- fun case shapes: extra printed pieces added to both shell halves, the parts inside stay the same ----------
const SHAPES = { classic: 'Classic', cat: 'Cat', dog: 'Dog', castle: 'Castle', rocket: 'Rocket' };
function rrPoly(hw, hh, r) {   // the phone's outline as an ordered list of points
  const out = [];
  [[hw - r, hh - r, 0], [-hw + r, hh - r, 1], [-hw + r, -hh + r, 2], [hw - r, -hh + r, 3]].forEach(([cx, cy, q]) => {
    for (let i = 0; i <= 8; i++) { const a = (q + i / 8) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  });
  return out;
}
// a decor piece, with the phone's own space cut out of it so it never covers the screen, keys or parts
function pieceShapes(p, sx) {
  const plain = [pieceShape(p, sx)];
  try {
    let ring;
    if (p.t === 'circle') { ring = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; ring.push([p.c[0] * sx + Math.cos(a) * p.r, p.c[1] + Math.sin(a) * p.r]); } }
    else ring = p.pts.map(([x, y]) => [x * sx, y]);
    const xs = ring.map((q) => q[0]), ys = ring.map((q) => q[1]);
    if (Math.max(...xs) < -W / 2 + 0.1 || Math.min(...xs) > W / 2 - 0.1 || Math.max(...ys) < -H / 2 + 0.1 || Math.min(...ys) > H / 2 - 0.1) return plain;   // clear of the phone
    const cut = rrPoly(W / 2 - 0.1, H / 2 - 0.1, Math.max(0.1, CORNER - 0.1));
    const res = polygonClipping.difference([ring], [cut]);
    if (!res.length) return [];
    const toPts = (r) => r.slice(0, -1).map(([x, y]) => new THREE.Vector2(x, y));
    return res.map((poly) => { const sh = new THREE.Shape(toPts(poly[0])); poly.slice(1).forEach((h) => sh.holes.push(new THREE.Path(toPts(h)))); return sh; });
  } catch (e) { return plain; }
}
function pieceShape(p, sx) {
  const sh = new THREE.Shape();
  if (p.t === 'circle') sh.absarc(p.c[0] * sx, p.c[1], p.r, 0, Math.PI * 2, false);
  else { p.pts.forEach(([x, y], i) => (i ? sh.lineTo(x * sx, y) : sh.moveTo(x * sx, y))); sh.closePath(); }
  return sh;
}
function applyShape() {
  [backGroup, frontGroup].forEach((g) => {
    if (!g) return;
    g.children.filter((c) => c.userData.decor).forEach((c) => {
      g.remove(c);
      c.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== bodyMat) o.material.dispose(); });
    });
  });
  const mark = (o) => { o.userData.decor = true; return o; };
  const extrude = (shape, depth, z = 0, mat = bodyMat) => {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 28 });
    geo.translate(0, 0, -depth / 2 + z);
    return mark(new THREE.Mesh(geo, mat));
  };
  const both = (fn) => [backGroup, frontGroup].forEach((g) => { const m = fn(); g.add(m); });
  const tri = (pts) => { const sh = new THREE.Shape(); sh.moveTo(...pts[0]); pts.slice(1).forEach((p) => sh.lineTo(...p)); sh.closePath(); return sh; };
  const hw = W / 2, hh = H / 2;
  const wheelsAt = (ys, r, w) => ys.forEach((y) => [-1, 1].forEach((sx) => {
    const wm = mark(new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 28), bodyMat));
    wm.rotation.z = Math.PI / 2;
    wm.position.set(sx * (hw + w / 2 - 0.15), y, 0.4);   // back shell local z 0.4 = the seam
    backGroup.add(wm);
  }));
  switch (curShape) {
    case 'cat': {
      DECOR_POLY.cat.forEach((ring) => both(() => { const g = new THREE.Group(); g.userData.decor = true; g.add(extrude(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))), 0.8)); return g; }));
      break;
    }
    case 'dog': {
      [-1, 1].forEach((sx) => {
        const sh = new THREE.Shape();
        sh.absellipse(0, 0, 0.65, 1.05, 0, Math.PI * 2, false, sx * 0.25);
        const ear = extrude(sh, 0.55, 0);
        ear.position.set(sx * (hw + 0.3), hh - 1.5, 0);
        frontGroup.add(ear);
      });
      const t = new THREE.Shape(); rrPath(t, -0.7, -1.1, 1.4, 1.2, 0.55);
      const tongue = extrude(t, 0.5, 0);
      tongue.position.set(0, -hh - 0.05, 0.4);
      backGroup.add(tongue);
      break;
    }
    case 'castle': {
      DECOR_POLY.castle.forEach((ring) => both(() => { const g = new THREE.Group(); g.userData.decor = true; g.add(extrude(new THREE.Shape(ring.map(([x, y]) => new THREE.Vector2(x, y))), 0.8)); return g; }));
      break;
    }
    case 'custom': {
      custom.pieces.forEach((p) => {
        (p.mirror ? [1, -1] : [1]).forEach((sx) => {
          const mk = () => {
            const grp = new THREE.Group(); grp.userData.decor = true;
            pieceShapes(p, sx).forEach((sh) => grp.add(extrude(sh, p.depth)));
            return grp;
          };
          if (p.on === 'front') frontGroup.add(mk());
          else if (p.on === 'back') backGroup.add(mk());
          else both(mk);
        });
      });
      break;
    }
    case 'rocket': {   // the same builder as the Workshop shapes, so the screen and keys stay clear
      const rp = { t: 'poly', pts: DECOR_POLY.rocket[0], depth: 0.8, on: 'both', mirror: false };
      both(() => { const grp = new THREE.Group(); grp.userData.decor = true; pieceShapes(rp, 1).forEach((sh) => grp.add(extrude(sh, rp.depth))); return grp; });
      break;
    }
  }
}
function box(w, h, d, color, x, y, z, o = {}) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(0.05, d / 2.1)), std(color, o));
  m.position.set(x, y, z);
  return m;
}

// the openings in the front plate: the screen window, the keypad holes and (on the Foot) the vents.
// The Funny phone's openings can be changed in the Workshop (custom.open, all sizes in mm).
const OPEN_BASE = { screen: 'standard', sw: 0, sh: 0, sx: 0, sy: 0, keys: 'caps', kw: 0, kh: 0, kx: 0, ky: 0 };
function keyBlock(cfg) {   // the box round all the keys, in mm, as a starting size for "one big opening"
  const K = cfg.keys, xs = KEY_DEFS.map((d) => K.cols[d.col]), ys = KEY_DEFS.map((d) => K.rows[d.row]);
  return { kw: Math.round((Math.max(...xs) - Math.min(...xs) + K.kw + 0.2) * 10), kh: Math.round((Math.max(...ys) - Math.min(...ys) + K.kh + 0.2) * 10), kx: Math.round((Math.max(...xs) + Math.min(...xs)) * 5), ky: Math.round((Math.max(...ys) + Math.min(...ys)) * 5) };
}
function frontOpenings(cfg) {
  const o = cfg.id === 'cheap' && custom.open ? custom.open : null;
  const vents = !cfg.sq ? [] : [-3.2, -3.58, -3.96].map((y) => ({ x: -1.85, y, w: 3.5, h: 0.16 }))
    .concat([2.9, 2.4, 2.9, 2.4, 2.9, 2.4, 2.9, 2.4].map((hh, i) => ({ x: 1.2 + i * 0.37, y: -2.45, w: 0.16, h: hh })));   // real cut-through slots, so they are in the STL
  let win = cfg.WIN, winCut = true;
  if (o && o.screen === 'none') winCut = false;
  else if (o && o.screen === 'custom' && o.sw > 0) win = { ...cfg.WIN, x: cfg.WIN.x + o.sx / 10, y: cfg.WIN.y + o.sy / 10, w: o.sw / 10, h: o.sh / 10 };
  let keyMode = cfg.touch || !cfg.keys ? 'none' : (o ? o.keys : 'caps'), holes = [];
  if (keyMode === 'caps') holes = KEY_DEFS.map((def) => ({ x: cfg.keys.cols[def.col], y: cfg.keys.rows[def.row], w: STEM_HOLE, h: STEM_HOLE, r: 0.03 }));   // each printed keycap has a 4 mm stem that goes through its hole and presses a tactile switch
  else if (keyMode === 'big' && o.kw > 0) holes = [{ x: o.kx / 10, y: o.ky / 10, w: o.kw / 10, h: o.kh / 10, r: 0.15 }];
  return { win, winCut, holes: vents.concat(holes), keyMode };
}
let frontPlateMesh = null, lastOpenSig = '';
function refreshOpenings() {   // the Workshop changed an opening: cut the front plate again without rebuilding the whole phone
  if (CUR.id !== 'cheap' || !frontPlateMesh) return;
  const OP = frontOpenings(CUR), sig = JSON.stringify([OP.win, OP.winCut, OP.holes, OP.keyMode]);
  if (sig === lastOpenSig) return;
  lastOpenSig = sig; WIN = OP.win;
  frontPlateMesh.geometry.dispose(); frontPlateMesh.geometry = shellGeometry(0.15, OP.winCut ? WIN : null, OP.holes);
  if (G.keys) G.keys.visible = OP.keyMode === 'caps';
  curKeyCaps = OP.keyMode === 'caps' ? { K: CUR.keys, defs: KEY_DEFS } : null;
  if (typeof buildWirePanel === 'function') buildWirePanel();
}
function buildPhone(cfg) {
  if (phone) { scene.remove(phone); disposeTree(phone); }
  setPalette(cfg);
  CUR = cfg; W = cfg.W; H = cfg.H; CORNER = cfg.CORNER; WIN = cfg.WIN;
  SW = cfg.screen.w; SH = cfg.screen.h;
  inspecting = null; inspectHidden = []; savedInspectView = null;
  { const ib = document.getElementById('inspectBack'); if (ib) ib.hidden = true; document.body.classList.remove('inspecting'); }
  parts = []; keyObjs = []; keyMeshes = []; G = {}; curKeyCaps = null;
  phone = new THREE.Group();
  scene.add(phone);

  // back shell
  backGroup = new THREE.Group();
  backGroup.add(new THREE.Mesh(ringGeometry(0.8), bodyMat));
  buildBackFace();
  G.back = backGroup;
  addPart(backGroup, -0.4, -4.0, 'Back shell - 3D printed', [W / 2 + 0.1, -H * 0.46], 0.3);

  // LiPo 1200mAh: 62 x 35 x 5 mm, with LiPo Amigo charger: 26 x 21 mm
  const bat = new THREE.Group();
  const batY = cfg.modBottom + 3.5;
  bat.add(box(3.5, 6.2, 0.5, '#5d6f93', 0, batY, 0));
  const bl = labelPlane(3.0, 1.5, (g, w, h) => {
    g.fillStyle = '#eef1f7'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 30px Arial, sans-serif'; g.fillText('LiPo 3.7V', w / 2, h * 0.32);
    g.font = '26px Arial, sans-serif'; g.fillText('1200 mAh', w / 2, h * 0.68);
  });
  bl.position.set(0, batY, 0.255);
  bat.add(bl);
  pin(bat, 'plus', 0.45, batY - 3.2, 0.25); pin(bat, 'minus', -0.45, batY - 3.2, 0.25);
  G.bat = bat;
  addPart(bat, -0.38, -3.0, 'LiPo battery 1200mAh', [1.8, batY], 8);

  const amigo = new THREE.Group();
  amigo.add(box(2.6, 2.1, 0.1, '#2b6cb0', 0, cfg.lowC, 0));
  amigo.add(box(0.9, 0.7, 0.3, '#b9bcc0', 0, cfg.lowC - 0.95, 0.12, { metalness: 0.85, roughness: 0.35 }));
  pin(amigo, 'bat', 0, cfg.lowC + 1.1, 0.1);
  G.amigo = amigo;
  addPart(amigo, -0.4, -2.2, 'LiPo Amigo charger', [1.4, cfg.lowC], 6);

  // Pico 2: 51 x 21 mm, plugged into the back of the display module (USB end flush with the module's lower end)
  const pico = new THREE.Group();
  const pCy = cfg.modBottom + 2.55;
  if (!cfg.integrated) {
  pico.add(box(2.1, 5.1, 0.09, cfg.picoColor || (cfg.id === 'cheap' ? '#1f6b4a' : '#1a1a1c'), 0, pCy, 0, { metalness: 0.1 }));
  pico.add(box(0.75, 0.75, 0.1, '#16181b', 0, pCy + 0.4, 0.095));
  pico.add(box(0.8, 0.55, 0.25, '#b9bcc0', 0, cfg.modBottom + 0.05, 0.17, { metalness: 0.85, roughness: 0.35 }));
  const pl = labelPlane(1.6, 0.4, (g, w, h) => {
    g.fillStyle = '#f2f2ee'; g.font = 'bold 40px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(cfg.brain.tag, w / 2, h / 2);
  });
  pl.position.set(0, pCy + 1.5, 0.092);
  pico.add(pl);
  }
  {
    const pB = cfg.modBottom, pT = pB + 5.1, st = 5.1 / 20;
    const R = (n) => [0.95, pB + (n - 0.5) * st, 0.07];          // pins 1-20 (right edge, USB end at the bottom)
    const L = (n) => [-0.95, pT - (n - 20 - 0.5) * st, 0.07];    // pins 21-40 (left edge)
    [['gp0', R(1)], ['gp1', R(2)], ['gp4', R(6)], ['gp6', R(9)], ['gp7', R(10)], ['gp14', R(19)], ['gp15', R(20)],
     ['v33', L(36)], ['gnd', L(38)], ['vsys', L(39)], ['keys', L(25)]].forEach(([k, v]) => pin(pico, k, ...v));
  }
  G.pico = pico;
  if (cfg.integrated) addPart(pico, 0.58, 1.8, '', [0, 0], 0);   // the board IS the brain: invisible pin holder that moves with the screen
  else addPart(pico, 0.2, 0.6, cfg.brain.name, [1.1, pCy], cfg.brain.cost);

  // A7682E: 19.6 x 19.6 mm module on a small adapter board (adapter size is a guess)
  const modem = new THREE.Group();
  const mx = -1.45, my = cfg.lowC;
  modem.add(box(2.5, 2.7, 0.08, '#17407a', mx, my, 0, { metalness: 0.1, roughness: 0.45 }));
  modem.add(box(1.96, 1.96, 0.24, '#2c3036', mx, my + 0.15, 0.16));
  const ml = labelPlane(1.8, 0.6, (g, w, h) => {
    g.fillStyle = '#e8e8e8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 40px Arial'; g.fillText('A7682E', w / 2, h * 0.35);
    g.font = '30px Arial'; g.fillText('4G CAT-1', w / 2, h * 0.75);
  });
  ml.position.set(mx, my + 0.15, 0.285);
  modem.add(ml);
  modem.add(box(0.8, 0.5, 0.1, '#c9ccd0', mx, my - 1.0, 0.09, { metalness: 0.8, roughness: 0.4 }));
  [['vbat', -2.5, my + 1.4], ['gnd', -2.1, my + 1.4], ['vdd_ext', -1.75, my + 1.4], ['pwrkey', -1.4, my + 1.4],
   ['rxd', -1.05, my + 1.4], ['txd', -0.7, my + 1.4], ['spk_p', -0.15, my + 0.35], ['spk_n', -0.15, my - 0.05],
   ['micp', -1.8, my - 1.4], ['micn', -1.1, my - 1.4]].forEach(([k, x, y]) => pin(modem, k, x, y, 0.1));
  G.modem = modem;
  addPart(modem, 0.0, -1.4, 'A7682E 4G module + antenna', [mx + 1.3, my + 1.3], 7.6);

  // speaker: 28 mm dia x 4.5 mm
  const spk = new THREE.Group();
  const sc = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.45, 40), std('#9aa0a6', { metalness: 0.8, roughness: 0.4 }));
  sc.rotation.x = Math.PI / 2;
  sc.position.set(1.3, cfg.lowC, 0);
  spk.add(sc);
  const mc = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 24), std('#222'));
  mc.rotation.x = Math.PI / 2;
  mc.position.set(1.3, cfg.lowC, 0.05);
  spk.add(mc);
  pin(spk, 'plus', -0.05, cfg.lowC + 0.3, 0.1); pin(spk, 'minus', -0.05, cfg.lowC - 0.3, 0.1);
  G.spk = spk;
  addPart(spk, 0.1, -0.9, 'Speaker 28mm', [2.7, cfg.lowC - 0.4], 2);

  // microphone breakout (size is a guess)
  const micG = new THREE.Group();
  micG.add(box(1.3, 1.0, 0.06, '#17407a', -1.45, cfg.lowC - 2.0 + 0.2, 0));
  micG.add(box(0.3, 0.3, 0.1, '#111', -1.45, cfg.lowC - 1.8, 0.07));
  pin(micG, 'vcc', -2.05, cfg.lowC - 1.55, 0.06); pin(micG, 'gnd', -2.05, cfg.lowC - 1.85, 0.06); pin(micG, 'out', -0.85, cfg.lowC - 1.8, 0.06);
  G.mic = micG;
  addPart(micG, 0.05, -0.5, 'MEMS microphone', [-0.6, cfg.lowC - 1.8], 3.8);

  // side switch strip: 1 latching power switch + 2 tactile volume switches, behind the side buttons
  const sw = new THREE.Group();
  const yP = H * 0.26, yU = H * 0.13, yD = H * 0.03;
  sw.add(box(0.5, 4.6, 0.06, '#17407a', 2.45, 1.85, 0));
  sw.add(box(0.36, 1.0, 0.3, '#2b2b2b', 2.55, yP, 0.18));
  sw.add(box(0.2, 0.4, 0.16, '#d0d0d0', 2.7, yP, 0.18, { metalness: 0.8, roughness: 0.4 }));
  [yU, yD].forEach((y) => {
    sw.add(box(0.32, 0.5, 0.2, '#2b2b2b', 2.55, y, 0.13));
    sw.add(box(0.14, 0.26, 0.12, '#d0d0d0', 2.7, y, 0.13, { metalness: 0.8, roughness: 0.4 }));
  });
  pin(sw, 'pwr_in', 2.28, yP - 0.5, 0.05); pin(sw, 'pwr_out', 2.28, yP + 0.5, 0.05);
  pin(sw, 'vu', 2.28, yU, 0.05); pin(sw, 'vd', 2.28, yD, 0.05); pin(sw, 'gnd', 2.28, -0.3, 0.05);
  { const dx = W / 2 - 3; if (dx) { sw.children.forEach((c) => { c.position.x += dx; }); Object.values(sw.userData.pins).forEach((p) => { p[0] += dx; }); } }
  G.sw = sw;
  addPart(sw, 0.4, 0.05, 'Side switches (power, volume)', [2.0, 4.3], 0.6);

  // small-parts board: Schottky diode, bulk capacitor, level shifter, NPN transistor, joins all grounds
  const glue = new THREE.Group();
  glue.add(box(0.95, 2.5, 0.06, '#1f6b4a', -2.3, 2.0, 0));
  glue.add(box(0.5, 0.3, 0.1, '#16181b', -2.3, 2.3, 0.08));
  glue.add(box(0.18, 0.18, 0.09, '#16181b', -2.5, 1.55, 0.08));
  glue.add(box(0.3, 0.12, 0.09, '#8b6a3a', -2.0, 2.85, 0.08));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.45, 20), std('#2f4f8f'));
  cap.rotation.x = Math.PI / 2; cap.position.set(-2.3, 2.95, 0.25);
  glue.add(cap);
  [['rail', -2.05, 3.15], ['vsys', -2.5, 3.15], ['v18', -2.55, 1.95], ['v33', -2.05, 1.95], ['gnd', -2.3, 0.85],
   ['ls_h_tx', -2.0, 2.5], ['ls_h_rx', -2.0, 2.2], ['ls_l_tx', -2.6, 2.5], ['ls_l_rx', -2.6, 2.2],
   ['npn_b', -2.0, 1.55], ['npn_c', -2.6, 1.55]].forEach(([k, x, y]) => pin(glue, k, x, y, 0.06));
  G.glue = glue;
  addPart(glue, -0.3, -1.8, 'Level shifter + small parts', [-2.0, 0.65], 2.0);

  // e-paper module for Pico
  const display = new THREE.Group();
  display.add(box(cfg.modW, cfg.modH, 0.1, cfg.modColor || '#bfbdb2', 0, cfg.modCy, 0, { roughness: 0.6 }));
  setScreenTexture(display, cfg.actW, cfg.actH);
  G.display = display;
  addPart(display, 0.58, 1.8, cfg.modLabel, [cfg.modW / 2 + 0.2, cfg.modCy + 1.2], cfg.touch ? 24 : 18.8);

  // front shell
  const front = new THREE.Group();
  frontGroup = front;
  front.add(new THREE.Mesh(ringGeometry(0.8), bodyMat));
  const OP = frontOpenings(cfg); WIN = OP.win;
  const frontPlate = new THREE.Mesh(shellGeometry(0.15, OP.winCut ? WIN : null, OP.holes), bodyMat);
  frontPlateMesh = frontPlate; lastOpenSig = JSON.stringify([OP.win, OP.winCut, OP.holes, OP.keyMode]);
  frontPlate.position.z = 0.325;
  front.add(frontPlate);
  for (let i = 0; i < (cfg.sq ? 0 : 7); i++) {
    const d = new THREE.Mesh(new THREE.CircleGeometry(0.055, 14), dotMat);
    d.position.set(0.55 + i * 0.22, -H / 2 + 0.42, 0.43);
    front.add(d);
  }
  const mic = new THREE.Mesh(new THREE.CircleGeometry(0.075, 16), dotMat);
  mic.position.set(-1.45, -H / 2 + 0.42, 0.43);
  if (!cfg.sq) front.add(mic);
  [[H * 0.26, 1.1], [H * 0.13, 0.8], [H * 0.03, 0.8]].forEach(([y, len]) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.14, len, 0.26, 2, 0.05), bodyMat);
    b.position.set(W / 2 + 0.02, y, 0.0);
    front.add(b);
  });
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.24), new THREE.MeshBasicMaterial({ color: '#1a1a1a', toneMapped: false }));
  slot.position.set(cfg.sq ? -1.85 : 0, -H / 2 + 0.01, 0);
  front.add(slot);
  if (cfg.sq) {
    // 70s slot vents under the screen and under the keypad
    const slotMat = new THREE.MeshBasicMaterial({ color: '#4a2208', toneMapped: false });
    [-3.2, -3.58, -3.96].forEach((y) => {
      const v = new THREE.Mesh(new RoundedBoxGeometry(3.5, 0.16, 0.05, 2, 0.07), slotMat);
      v.position.set(-1.85, y, 0.43); front.add(v);
    });
    [2.9, 2.4, 2.9, 2.4, 2.9, 2.4, 2.9, 2.4].forEach((hh, i) => {
      const v = new THREE.Mesh(new RoundedBoxGeometry(0.16, hh, 0.05, 2, 0.07), slotMat);
      v.position.set(1.2 + i * 0.37, -2.45, 0.43); front.add(v);
    });
  }
  G.front = front;
  addPart(front, 0.4, 3.2, 'Front shell + sound holes', [W / 2 + 0.1, H * 0.48], 0.3);

  // keypad (not on the touch phone)
  if (!cfg.touch) {
  // keypad
    const keysGroup = new THREE.Group();
    const K = cfg.keys;
    const keyGeo = new RoundedBoxGeometry(K.kw, K.kh, 0.14, 3, 0.1);
    // a soft contact shadow under every key, so the buttons sit on the case instead of floating on it
    const ksCv = canvasTex(128, 128);
    ksCv.g.filter = 'blur(7px)'; ksCv.g.fillStyle = 'rgba(0,0,0,0.9)';
    ksCv.g.beginPath(); (ksCv.g.roundRect ? ksCv.g.roundRect(26, 30, 76, 68, 14) : ksCv.g.rect(26, 30, 76, 68)); ksCv.g.fill();
    ksCv.t.needsUpdate = true;
    const ksGeo = new THREE.PlaneGeometry(K.kw * 1.7, K.kh * 1.7);
    const ksMat = new THREE.MeshBasicMaterial({ map: ksCv.t, transparent: true, depthWrite: false, toneMapped: false, opacity: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    KEY_DEFS.forEach((def) => {
      const ks = new THREE.Mesh(ksGeo, ksMat);
      ks.position.set(K.cols[def.col] - 0.07, K.rows[def.row] - 0.12, 0.006);
      ks.renderOrder = 1; ks.userData.noShadow = true;
      keysGroup.add(ks);
      const kg = new THREE.Group();
      kg.position.set(K.cols[def.col], K.rows[def.row], 0);
      const mat = new THREE.MeshStandardMaterial({ color: def.color || theme.key, roughness: 0.5 });
      const mesh = new THREE.Mesh(keyGeo, mat);
      mesh.position.z = 0.07;
      mesh.userData.keyId = def.id;
      kg.add(mesh);
      const cv = canvasTex(160, 80);
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(K.kw * 0.89, K.kw * 0.89 / 2), new THREE.MeshBasicMaterial({ map: cv.t, transparent: true, toneMapped: false }));
      lab.position.z = 0.1415;
      kg.add(lab);
      keysGroup.add(kg);
      keyMeshes.push(mesh);
      const ko = { def, kg, mat, cv, pressT: 0 };
      keyObjs.push(ko);
      drawKeyLabel(ko);
    });
    curKeyCaps = OP.keyMode === 'caps' ? { K, defs: KEY_DEFS } : null;
    keysGroup.visible = OP.keyMode === 'caps';
    pin(keysGroup, 'rib', cfg.sq ? 0.75 : -2.05, K.rows[2], -0.02);
    G.keys = keysGroup;
    addPart(keysGroup, 0.82, 4.6, 'Keypad (15 buttons)', [W / 2 - 0.9, K.rows[3]], 3.9);
  }

  if (cfg.shift) {
    Object.entries(cfg.shift).forEach(([k, [dx, dy]]) => {
      const g = G[k]; if (!g) return;
      g.children.forEach((c) => { c.position.x += dx; c.position.y += dy; });
      Object.values(g.userData.pins || {}).forEach((pp) => { pp[0] += dx; pp[1] += dy; });
      const pt = parts.find((q) => q.group === g);
      if (pt) pt.anchor = [pt.anchor[0] + dx, pt.anchor[1] + dy];
    });
  }
  if (cfg.installed) {
    const I = cfg.installed, vis = (k, on) => { if (G[k]) G[k].visible = !!on; };
    vis('display', I.screen); vis('pico', cfg.integrated ? I.screen : I.brain); vis('keys', I.keypad); vis('modem', I.modem);
    vis('spk', I.audio); vis('mic', I.audio); vis('bat', I.battery); vis('amigo', I.battery); vis('sw', I.buttons); vis('glue', I.glue);
    parts = parts.filter((p) => p.group.visible);
    if (!I.keypad) keyMeshes.length = 0;
  }
  applyShape();
  buildWires();
  refreshTotals();
  buildLabels();
  S.screen = 'boot'; S.sel = 0; S.num = ''; S.msgSel = 0;
  clearInterval(S.callTimer);
  drawScreen();
  clearTimeout(bootT);
  bootT = setTimeout(() => go('home'), 1200);
}
let bootT = 0;

function setScreenTexture(display, w, h) {
  const cv = canvasTex(SW * 2, SH * 2);
  sg = cv.g;
  sg.setTransform(2, 0, 0, 2, 0, 0);
  tex = cv.t;
  activeArea = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  activeArea.position.set(0, WIN.y, 0.052);
  display.add(activeArea);
}

// ---------- soft shadow ----------
const shCv = canvasTex(128, 128);
{
  const gr = shCv.g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(0,0,0,0.32)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  shCv.g.fillStyle = gr; shCv.g.fillRect(0, 0, 128, 128);
  shCv.t.needsUpdate = true;
}
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial({ map: shCv.t, transparent: true, depthWrite: false, toneMapped: false }));
shadow.rotation.x = -Math.PI / 2;
shadow.position.y = -8.2;
let shadowY = -8.2, shadowK = 1;   // the floor shadow follows the bottom (and width) of whatever case is showing
function placeShadow() {
  if (!backGroup || !frontGroup) return;
  const b = new THREE.Box3().setFromObject(backGroup).union(new THREE.Box3().setFromObject(frontGroup));
  if (b.isEmpty()) return;
  shadowY = Math.min(-8.2, b.min.y - 1.8);
  shadowK = Math.max(1, (b.max.x - b.min.x) / 9.5);
}
scene.add(shadow);

// ---------- e-ink screen simulation ----------
let PAPER = '#d9d8cd', INK = '#1b1b19', MID = '#7f7e75', ACC = '#1b1b19';
function setPalette(c) {
  if (c.colour) { PAPER = '#0d1424'; INK = '#eef2ff'; MID = '#8d9bbd'; ACC = '#3b82f6'; }
  else { PAPER = '#d9d8cd'; INK = '#1b1b19'; MID = '#7f7e75'; ACC = '#1b1b19'; }
}
let LH = 240;
function clearScreen() { sg.fillStyle = PAPER; sg.fillRect(0, 0, SW, SH); }
function font(px, bold = true) { sg.font = CUR.colour ? `${bold ? '600 ' : ''}${px}px Inter, "Helvetica Neue", Arial, sans-serif` : `${bold ? 'bold ' : ''}${px}px "Courier New", ui-monospace, Menlo, monospace`; }
function txt(s, x, y, px = 12, o = {}) {
  const { align = 'left', color = INK, bold = true } = o;
  font(px, bold); sg.fillStyle = color; sg.textAlign = align; sg.textBaseline = 'alphabetic';
  sg.fillText(s, x, y);
}
function wrap(s, maxW, px) {
  font(px);
  const lines = []; let cur = '';
  for (const w of s.split(' ')) {
    const t = cur ? cur + ' ' + w : w;
    if (sg.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}
function statusBar() {
  for (let i = 0; i < 4; i++) { const h = 3 + i * 2; sg.fillStyle = i < 3 ? INK : MID; sg.fillRect(8 + i * 5, 17 - h, 3, h); }
  txt('4G', 32, 16, 11);
  sg.strokeStyle = INK; sg.lineWidth = 1; sg.strokeRect(165.5, 6.5, 22, 10);
  sg.fillStyle = INK; sg.fillRect(188, 9, 2, 4); sg.fillRect(167, 8, 15, 6);
  txt('82%', 162, 16, 11, { align: 'right' });
  sg.fillStyle = INK; sg.fillRect(0, 22, 200, 1);
}
function hint(s) { txt(s, 100, LH - 8, 10, { align: 'center', color: MID }); }

const MENU = ['Phone', 'Messages', 'Settings', 'About'];
const MESSAGES = [
  { from: 'Alex', time: '12:31', body: 'See you at 7? I booked the table by the window.' },
  { from: 'Sam', time: 'Yesterday', body: 'Battery still at 40% after three days. This thing is wild.' },
  { from: 'Jo', time: 'Sun', body: 'Love the paper white one. Can you make it in orange?' },
];
const S = { screen: 'boot', sel: 0, num: '', msgSel: 0, info: 'about', callSecs: 0, callTimer: null };

function drawWide() {
  clearScreen();
  switch (S.screen) {
    case 'boot': {
      txt(PROJECT_NAME.toUpperCase(), 100, 112, 15, { align: 'center' });
      sg.fillStyle = INK; sg.fillRect(40, 122, 120, 2);
      txt('booting...', 100, 144, 11, { align: 'center', color: MID });
      break;
    }
    case 'home': {
      statusBar();
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
      txt(`${hh}:${mm}`, 100, 70, 40, { align: 'center' });
      txt(d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), 100, 88, 12, { align: 'center', color: MID });
      sg.fillStyle = INK; sg.fillRect(8, 96, 184, 1);
      MENU.forEach((m, i) => {
        const top = 102 + i * 29, sel = i === S.sel;
        if (sel) { sg.fillStyle = INK; sg.fillRect(8, top, 184, 26); }
        txt(m, 16, top + 18, 14, { color: sel ? PAPER : INK });
        txt('>', 184, top + 18, 14, { align: 'right', color: sel ? PAPER : MID });
      });
      hint('2/8 move   OK select');
      break;
    }
    case 'dialer': {
      statusBar();
      txt('DIAL', 8, 44, 12, { color: MID });
      txt(S.num || '', 192, 108, 22, { align: 'right' });
      sg.fillStyle = INK; sg.fillRect(8, 120, 184, 2);
      hint('CALL ring   END delete');
      break;
    }
    case 'calling': {
      statusBar();
      const ok = S.callSecs >= 3;
      txt(ok ? 'CONNECTED' : 'CALLING' + '.'.repeat(1 + (S.callSecs % 3)), 100, 60, 12, { align: 'center', color: MID });
      txt(S.num, 100, 100, 18, { align: 'center' });
      const m = String(Math.floor(S.callSecs / 60)).padStart(2, '0'), s = String(S.callSecs % 60).padStart(2, '0');
      txt(ok ? `${m}:${s}` : '--:--', 100, 158, 34, { align: 'center' });
      txt('VoLTE  4G', 100, 186, 11, { align: 'center', color: MID });
      hint('END: hang up');
      break;
    }
    case 'messages': {
      statusBar();
      txt('MESSAGES', 8, 38, 11, { color: MID });
      MESSAGES.forEach((m, i) => {
        const top = 44 + i * 61, sel = i === S.msgSel;
        if (sel) { sg.fillStyle = INK; sg.fillRect(4, top, 192, 57); }
        const c = sel ? PAPER : INK;
        txt(m.from, 12, top + 17, 14, { color: c });
        txt(m.time, 188, top + 16, 10, { align: 'right', color: sel ? PAPER : MID });
        const ls = wrap(m.body, 176, 11);
        txt(ls[0] || '', 12, top + 34, 11, { color: c, bold: false });
        if (ls[1]) txt(ls[1] + (ls.length > 2 ? '...' : ''), 12, top + 48, 11, { color: c, bold: false });
      });
      hint('OK open   END back');
      break;
    }
    case 'message': {
      statusBar();
      const m = MESSAGES[S.msgSel];
      txt(m.from, 8, 46, 16);
      txt(m.time, 192, 44, 10, { align: 'right', color: MID });
      sg.fillStyle = INK; sg.fillRect(8, 54, 184, 1);
      wrap(m.body, 184, 13).forEach((l, i) => txt(l, 8, 76 + i * 18, 13, { bold: false }));
      hint('END: back');
      break;
    }
    case 'info': {
      statusBar();
      const rows = S.info === 'settings'
        ? ['SETTINGS', '', 'Network   4G VoLTE', 'Signal    3 of 4', 'Battery   82%', 'Refresh   Partial', 'Ringtone  Beep']
        : ['ABOUT', '', PROJECT_NAME, 'Open-source phone', '', ...CUR.about];
      rows.forEach((r, k) => txt(r, 8, 46 + k * 22, 12, { color: k === 0 ? MID : INK, bold: k !== 0 }));
      hint('END: back');
      break;
    }
  }
}

function drawTall(scale) {
  const SW = 122, HH = SH / scale;
  const sb = () => {
    for (let i = 0; i < 4; i++) { const h = 3 + i * 2; sg.fillStyle = i < 3 ? INK : MID; sg.fillRect(5 + i * 4, 14 - h, 3, h); }
    txt('4G', 23, 13, 10);
    sg.strokeStyle = INK; sg.lineWidth = 1; sg.strokeRect(93.5, 4.5, 20, 9);
    sg.fillStyle = INK; sg.fillRect(114, 7, 2, 4); sg.fillRect(95, 6, 14, 6);
    txt('82%', 90, 13, 10, { align: 'right' });
    sg.fillStyle = INK; sg.fillRect(0, 19, SW, 1);
  };
  const hnt = (t) => txt(t, 61, HH - 7, 9, { align: 'center', color: MID });
  switch (S.screen) {
    case 'boot':
      txt(PROJECT_NAME.toUpperCase(), 61, 118, 11, { align: 'center' });
      sg.fillStyle = INK; sg.fillRect(20, 128, 82, 2);
      txt('booting...', 61, 148, 10, { align: 'center', color: MID });
      break;
    case 'home': {
      sb();
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
      txt(`${hh}:${mm}`, 61, 74, 34, { align: 'center' });
      txt(d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), 61, 92, 11, { align: 'center', color: MID });
      sg.fillStyle = INK; sg.fillRect(6, 100, 110, 1);
      MENU.forEach((m, k) => {
        const top = 106 + k * 31, sel = k === S.sel;
        if (sel) { sg.fillStyle = INK; sg.fillRect(6, top, 110, 27); }
        txt(m, 12, top + 18, 13, { color: sel ? PAPER : INK });
        txt('>', 112, top + 18, 13, { align: 'right', color: sel ? PAPER : MID });
      });
      hnt('2/8 move  OK select');
      break;
    }
    case 'dialer':
      sb();
      txt('DIAL', 6, 42, 11, { color: MID });
      txt(S.num || '', 116, 100, 16, { align: 'right' });
      sg.fillStyle = INK; sg.fillRect(6, 110, 110, 2);
      hnt('CALL ring  END del');
      break;
    case 'calling': {
      sb();
      const ok = S.callSecs >= 3;
      txt(ok ? 'CONNECTED' : 'CALLING' + '.'.repeat(1 + (S.callSecs % 3)), 61, 58, 11, { align: 'center', color: MID });
      txt(S.num, 61, 100, 14, { align: 'center' });
      const m = String(Math.floor(S.callSecs / 60)).padStart(2, '0'), s2 = String(S.callSecs % 60).padStart(2, '0');
      txt(ok ? `${m}:${s2}` : '--:--', 61, 160, 28, { align: 'center' });
      txt('VoLTE  4G', 61, 186, 10, { align: 'center', color: MID });
      hnt('END: hang up');
      break;
    }
    case 'messages':
      sb();
      txt('MESSAGES', 6, 36, 10, { color: MID });
      MESSAGES.forEach((m, k) => {
        const top = 42 + k * 62, sel = k === S.msgSel;
        if (sel) { sg.fillStyle = INK; sg.fillRect(4, top, 114, 58); }
        const c = sel ? PAPER : INK;
        txt(m.from, 10, top + 17, 13, { color: c });
        txt(m.time, 112, top + 16, 9, { align: 'right', color: sel ? PAPER : MID });
        const ls = wrap(m.body, 100, 10);
        txt(ls[0] || '', 10, top + 34, 10, { color: c, bold: false });
        if (ls[1]) txt(ls[1] + (ls.length > 2 ? '...' : ''), 10, top + 48, 10, { color: c, bold: false });
      });
      hnt('OK open  END back');
      break;
    case 'message': {
      sb();
      const m = MESSAGES[S.msgSel];
      txt(m.from, 6, 42, 14);
      txt(m.time, 116, 40, 9, { align: 'right', color: MID });
      sg.fillStyle = INK; sg.fillRect(6, 50, 110, 1);
      wrap(m.body, 108, 11).forEach((l, k) => txt(l, 6, 70 + k * 16, 11, { bold: false }));
      hnt('END: back');
      break;
    }
    case 'info': {
      sb();
      const rows = S.info === 'settings'
        ? ['SETTINGS', '', 'Network 4G VoLTE', 'Signal  3 of 4', 'Battery 82%', 'Refresh Partial', 'Ringtone Beep']
        : ['ABOUT', '', PROJECT_NAME, 'Open-source phone', '', ...CUR.about];
      rows.forEach((r, k) => txt(r, 6, 42 + k * 20, 10, { color: k === 0 ? MID : INK, bold: k !== 0 }));
      hnt('END: back');
      break;
    }
  }
}

// ---- touch phone screen (128 x 296), tappable ----

function rpath(x, y, w, h, r) { sg.beginPath(); sg.moveTo(x + r, y); sg.arcTo(x + w, y, x + w, y + h, r); sg.arcTo(x + w, y + h, x, y + h, r); sg.arcTo(x, y + h, x, y, r); sg.arcTo(x, y, x + w, y, r); sg.closePath(); }
// made-up app icons for the colour phone (simple shapes, no real brands)
const APPS = [
  ['Files', '#f2a93b', 'folder'], ['Notes', '#f5d547', 'notes'], ['Music', '#e0457b', 'music'], ['Maps', '#3aa676', 'pin'],
  ['Weather', '#4aa3ea', 'sun'], ['Clock', '#444c5e', 'clock'], ['Calc', '#ff8a3d', 'calc'], ['Web', '#2f7de1', 'globe'],
  ['Terminal', '#1a1d24', 'term'], ['Store', '#7a5af8', 'bag'], ['Camera', '#5b6272', 'cam'], ['About', '#20a4b8', 'info'],
];
const DOCK = [['Phone', '#2fb35f', 'phone'], ['Messages', '#3b82f6', 'chat'], ['Contacts', '#f08a3c', 'person'], ['Settings', '#6b7385', 'gear']];
function appIcon(x, y, s, bg, kind) {
  rpath(x, y, s, s, s * 0.26); sg.fillStyle = bg; sg.fill();
  const cx = x + s / 2, cy = y + s / 2, u = s / 30;
  sg.fillStyle = '#fff'; sg.strokeStyle = '#fff'; sg.lineWidth = 2 * u; sg.lineCap = 'round'; sg.lineJoin = 'round';
  const circ = (px, py, r, fill) => { sg.beginPath(); sg.arc(px, py, r, 0, Math.PI * 2); fill ? sg.fill() : sg.stroke(); };
  switch (kind) {
    case 'folder': rpath(cx - 9 * u, cy - 5 * u, 18 * u, 12 * u, 2 * u); sg.fill(); rpath(cx - 9 * u, cy - 8 * u, 8 * u, 5 * u, 1.5 * u); sg.fill(); break;
    case 'notes': for (let i = 0; i < 3; i++) { sg.beginPath(); sg.moveTo(cx - 8 * u, cy - 6 * u + i * 6 * u); sg.lineTo(cx + 8 * u, cy - 6 * u + i * 6 * u); sg.stroke(); } break;
    case 'music': circ(cx - 3 * u, cy + 6 * u, 3.2 * u, true); sg.beginPath(); sg.moveTo(cx, cy + 6 * u); sg.lineTo(cx, cy - 8 * u); sg.lineTo(cx + 7 * u, cy - 5 * u); sg.stroke(); break;
    case 'pin': circ(cx, cy - 2 * u, 6 * u, true); sg.beginPath(); sg.moveTo(cx - 5 * u, cy + 1 * u); sg.lineTo(cx, cy + 9 * u); sg.lineTo(cx + 5 * u, cy + 1 * u); sg.fill(); sg.fillStyle = bg; circ(cx, cy - 2 * u, 2.2 * u, true); break;
    case 'sun': circ(cx, cy, 4.5 * u, true); for (let a = 0; a < 8; a++) { sg.beginPath(); sg.moveTo(cx + Math.cos(a * Math.PI / 4) * 7 * u, cy + Math.sin(a * Math.PI / 4) * 7 * u); sg.lineTo(cx + Math.cos(a * Math.PI / 4) * 10 * u, cy + Math.sin(a * Math.PI / 4) * 10 * u); sg.stroke(); } break;
    case 'clock': circ(cx, cy, 9 * u, false); sg.beginPath(); sg.moveTo(cx, cy - 6 * u); sg.lineTo(cx, cy); sg.lineTo(cx + 4 * u, cy + 3 * u); sg.stroke(); break;
    case 'calc': for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { rpath(cx - 9 * u + c * 6.5 * u, cy - 9 * u + r * 6.5 * u, 5 * u, 5 * u, 1 * u); sg.fill(); } break;
    case 'globe': circ(cx, cy, 9 * u, false); sg.beginPath(); sg.ellipse(cx, cy, 4 * u, 9 * u, 0, 0, Math.PI * 2); sg.stroke(); sg.beginPath(); sg.moveTo(cx - 9 * u, cy); sg.lineTo(cx + 9 * u, cy); sg.stroke(); break;
    case 'term': sg.beginPath(); sg.moveTo(cx - 8 * u, cy - 5 * u); sg.lineTo(cx - 2 * u, cy); sg.lineTo(cx - 8 * u, cy + 5 * u); sg.stroke(); sg.beginPath(); sg.moveTo(cx + 1 * u, cy + 6 * u); sg.lineTo(cx + 8 * u, cy + 6 * u); sg.stroke(); break;
    case 'bag': rpath(cx - 8 * u, cy - 3 * u, 16 * u, 12 * u, 2 * u); sg.fill(); sg.beginPath(); sg.arc(cx, cy - 3 * u, 4.5 * u, Math.PI, 0); sg.stroke(); break;
    case 'cam': rpath(cx - 9 * u, cy - 5 * u, 18 * u, 13 * u, 3 * u); sg.fill(); sg.fillStyle = bg; circ(cx, cy + 1.5 * u, 4 * u, true); sg.fillStyle = '#fff'; circ(cx, cy + 1.5 * u, 2 * u, true); break;
    case 'info': circ(cx, cy - 6 * u, 1.8 * u, true); sg.beginPath(); sg.moveTo(cx, cy - 1 * u); sg.lineTo(cx, cy + 8 * u); sg.stroke(); break;
    case 'phone': sg.lineWidth = 4 * u; sg.beginPath(); sg.moveTo(cx - 6 * u, cy - 6 * u); sg.quadraticCurveTo(cx - 8 * u, cy + 8 * u, cx + 6 * u, cy + 6 * u); sg.stroke(); break;
    case 'chat': rpath(cx - 9 * u, cy - 8 * u, 18 * u, 13 * u, 4 * u); sg.fill(); sg.beginPath(); sg.moveTo(cx - 4 * u, cy + 4 * u); sg.lineTo(cx - 6 * u, cy + 9 * u); sg.lineTo(cx + 1 * u, cy + 4 * u); sg.fill(); break;
    case 'person': circ(cx, cy - 4 * u, 4 * u, true); sg.beginPath(); sg.arc(cx, cy + 9 * u, 8 * u, Math.PI * 1.15, Math.PI * 1.85); sg.lineWidth = 3 * u; sg.stroke(); break;
    case 'gear': circ(cx, cy, 6 * u, false); for (let a = 0; a < 8; a++) { sg.beginPath(); sg.moveTo(cx + Math.cos(a * Math.PI / 4) * 6 * u, cy + Math.sin(a * Math.PI / 4) * 6 * u); sg.lineTo(cx + Math.cos(a * Math.PI / 4) * 9.5 * u, cy + Math.sin(a * Math.PI / 4) * 9.5 * u); sg.lineWidth = 3 * u; sg.stroke(); } break;
  }
}
function drawColourHome(sb) {
  const g = sg.createLinearGradient(0, 0, SW * 0.4, SH);
  g.addColorStop(0, '#1b2f6b'); g.addColorStop(0.55, '#4b2a86'); g.addColorStop(1, '#0d1424');
  sg.fillStyle = g; sg.fillRect(0, 0, SW, SH);
  sg.fillStyle = 'rgba(120,170,255,.16)'; sg.beginPath(); sg.arc(SW * 0.85, 70, 62, 0, Math.PI * 2); sg.fill();
  sb();
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
  sg.font = `300 38px Inter, "Helvetica Neue", Arial, sans-serif`; sg.textAlign = 'center'; sg.fillStyle = '#fff'; sg.fillText(`${hh}:${mm}`, SW / 2, 62);
  txt(d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }), SW / 2, 80, 9, { align: 'center', color: '#c9d4f5', bold: false });
  const goApp = { Phone: () => go('dialer'), Messages: () => go('messages'), Settings: () => { S.info = 'settings'; go('info'); }, About: () => { S.info = 'about'; go('info'); } };
  const place = (arr, cols, y0, rowH, s, labels) => arr.forEach(([n, bg, kind], i) => {
    const cx = SW / cols * (i % cols + 0.5), y = y0 + Math.floor(i / cols) * rowH, x = cx - s / 2;
    appIcon(x, y, s, bg, kind);
    if (labels) txt(n, cx, y + s + 9, 7.5, { align: 'center', color: '#e3e9fb', bold: false });
    S.hits.push({ x: x - 4, y: y - 2, w: s + 8, h: s + (labels ? 14 : 4), act: goApp[n] || (() => { S.toast = n + ' - bring your own app'; drawScreen(); clearTimeout(S.toastT); S.toastT = setTimeout(() => { S.toast = ''; if (S.screen === 'home') drawScreen(); }, 1400); }) });
  });
  place(APPS, 4, 100, 46, 30, true);
  rpath(8, 246, SW - 16, 42, 14); sg.fillStyle = 'rgba(255,255,255,.16)'; sg.fill();
  place(DOCK, 4, 252, 0, 30, false);
  if (S.toast) { rpath(14, 224, SW - 28, 18, 9); sg.fillStyle = 'rgba(10,14,28,.86)'; sg.fill(); txt(S.toast, SW / 2, 236, 8, { align: 'center', color: '#fff', bold: false }); }
}
function drawTouch() {
  clearScreen();
  S.hits = [];
  const cx = SW / 2, cw = SW - 12, col = !!CUR.colour;
  const fillC = ACC, edge = col ? ACC : INK;
  const sb = () => {
    for (let i = 0; i < 4; i++) { const h = 3 + i * 2; sg.fillStyle = i < 3 ? INK : MID; sg.fillRect(5 + i * 4, 14 - h, 3, h); }
    txt('4G', 23, 13, 10);
    sg.strokeStyle = INK; sg.lineWidth = 1; sg.strokeRect(SW - 25.5, 4.5, 20, 9);
    sg.fillStyle = INK; sg.fillRect(SW - 5, 7, 2, 4); sg.fillRect(SW - 24, 6, 14, 6);
    txt('82%', SW - 29, 13, 10, { align: 'right' });
    sg.fillStyle = col ? ACC : INK; sg.fillRect(0, 19, SW, 1);
  };
  const btn = (x, y, w, h, label, act, o = {}) => {
    const { fill = false, size = 13, align = 'center', arrow = false } = o;
    if (col) { rpath(x + 1, y + 1, w - 2, h - 2, 9); sg.fillStyle = fill ? fillC : '#1b2745'; sg.fill(); }
    else if (fill) { sg.fillStyle = fillC; sg.fillRect(x, y, w, h); } else { sg.strokeStyle = edge; sg.lineWidth = 2; sg.strokeRect(x + 1, y + 1, w - 2, h - 2); }
    const c = fill ? (col ? '#ffffff' : PAPER) : INK;
    if (align === 'center') txt(label, x + w / 2, y + h / 2 + size * 0.35, size, { align: 'center', color: c });
    else txt(label, x + 8, y + h / 2 + size * 0.35, size, { color: c });
    if (arrow) txt('>', x + w - 8, y + h / 2 + size * 0.35, size, { align: 'right', color: fill ? (col ? '#ffffff' : PAPER) : MID });
    S.hits.push({ x, y, w, h, act });
  };
  const back = (to) => btn(6, 258, cw, 30, 'Back', () => go(to), { size: 12 });
  switch (S.screen) {
    case 'boot':
      txt(PROJECT_NAME.toUpperCase(), cx, 140, 12, { align: 'center' });
      sg.fillStyle = col ? ACC : INK; sg.fillRect(cx - 44, 150, 88, 2);
      txt('booting...', cx, 170, 10, { align: 'center', color: MID });
      break;
    case 'home': {
      if (col) { drawColourHome(sb); break; }
      sb();
      const d = new Date();
      const hh = String(d.getHours()).padStart(2, '0'), mm = String(d.getMinutes()).padStart(2, '0');
      txt(`${hh}:${mm}`, cx, 74, 34, { align: 'center' });
      txt(d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', ''), cx, 92, 11, { align: 'center', color: MID });
      sg.fillStyle = col ? ACC : INK; sg.fillRect(6, 102, cw, 1);
      MENU.forEach((m, k) => btn(6, 112 + k * 42, cw, 38, m, () => {
        S.sel = k;
        if (k === 0) go('dialer'); else if (k === 1) go('messages'); else { S.info = k === 2 ? 'settings' : 'about'; go('info'); }
      }, { align: 'left', arrow: true, size: 13 }));
      txt('tap to choose', cx, 286, 9, { align: 'center', color: MID });
      break;
    }
    case 'dialer': {
      sb();
      txt(S.num || '', SW - 6, 50, 20, { align: 'right' });
      sg.fillStyle = col ? ACC : INK; sg.fillRect(6, 58, cw, 2);
      const kw = (cw - 8) / 3;
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].forEach((k, i) =>
        btn(6 + (i % 3) * (kw + 4), 66 + Math.floor(i / 3) * 38, kw, 34, k, () => handleKey(k), { size: 16 }));
      btn(6, 222, kw, 32, 'Back', () => go('home'), { size: 10 });
      btn(6 + kw + 4, 222, kw, 32, 'Del', () => { if (S.num.length) { S.num = S.num.slice(0, -1); drawScreen(); } }, { size: 11 });
      btn(6 + 2 * (kw + 4), 222, kw, 32, 'Call', () => { if (S.num.length) startCall(); }, { fill: true, size: 12 });
      break;
    }
    case 'calling': {
      sb();
      const ok = S.callSecs >= 3;
      txt(ok ? 'CONNECTED' : 'CALLING' + '.'.repeat(1 + (S.callSecs % 3)), cx, 58, 11, { align: 'center', color: MID });
      txt(S.num, cx, 100, 14, { align: 'center' });
      const m = String(Math.floor(S.callSecs / 60)).padStart(2, '0'), s2 = String(S.callSecs % 60).padStart(2, '0');
      txt(ok ? `${m}:${s2}` : '--:--', cx, 160, 28, { align: 'center' });
      txt('VoLTE  4G', cx, 186, 10, { align: 'center', color: MID });
      btn(6, 230, cw, 40, 'End call', () => endCall(), { fill: true, size: 14 });
      break;
    }
    case 'messages':
      sb();
      txt('MESSAGES', 6, 36, 10, { color: MID });
      MESSAGES.forEach((m, k) => {
        const top = 42 + k * 70;
        if (col) { rpath(7, top + 1, cw - 2, 64, 10); sg.fillStyle = '#1b2745'; sg.fill(); } else { sg.strokeStyle = edge; sg.lineWidth = 2; sg.strokeRect(7, top + 1, cw - 2, 64); }
        txt(m.from, 12, top + 18, 13);
        txt(m.time, SW - 12, top + 17, 9, { align: 'right', color: MID });
        const ls = wrap(m.body, cw - 12, 10);
        txt(ls[0] || '', 12, top + 36, 10, { bold: false });
        if (ls[1]) txt(ls[1] + (ls.length > 2 ? '...' : ''), 12, top + 50, 10, { bold: false });
        S.hits.push({ x: 6, y: top, w: cw, h: 66, act: () => { S.msgSel = k; go('message'); } });
      });
      back('home');
      break;
    case 'message': {
      sb();
      const m = MESSAGES[S.msgSel];
      txt(m.from, 6, 42, 14);
      txt(m.time, SW - 6, 40, 9, { align: 'right', color: MID });
      sg.fillStyle = col ? ACC : INK; sg.fillRect(6, 50, cw, 1);
      const bl = wrap(m.body, cw - 4, 11);
      bl.forEach((l, k) => txt(l, 6, 70 + k * 16, 11, { bold: false }));
      if (m.reply) {
        const ry = 70 + bl.length * 16 + 12;
        sg.fillStyle = col ? ACC : INK; sg.fillRect(6, ry - 8, cw, 1);
        txt('You:', 6, ry + 6, 9, { color: MID });
        wrap(m.reply, cw - 4, 11).forEach((l, k) => txt(l, 6, ry + 22 + k * 16, 11, { bold: false }));
      }
      btn(6, 222, cw, 32, 'Reply', () => { S.draft = ''; go('reply'); }, { fill: true, size: 13 });
      back('messages');
      break;
    }
    case 'reply': {
      sb();
      txt('To ' + MESSAGES[S.msgSel].from, 6, 34, 10, { color: MID });
      sg.fillStyle = col ? ACC : INK; sg.fillRect(6, 40, cw, 2);
      const dl = wrap(S.draft + '_', cw - 4, 12);
      dl.slice(-5).forEach((l, k) => txt(l, 6, 58 + k * 17, 12, { bold: false }));
      const rows = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
      const kw = cw / 10;
      rows.forEach((r, ri) => {
        const x0 = 6 + (10 - r.length) * kw / 2;
        [...r].forEach((c, ci) => btn(x0 + ci * kw, 150 + ri * 30, kw, 28, c, () => { S.draft += c; drawScreen(); }, { size: 12 }));
      });
      const u = cw / 116;   // bottom row laid out on the original 116-wide grid
      btn(6, 242, 30 * u, 30, 'Back', () => go('message'), { size: 9 });
      btn(6 + 32 * u, 242, 36 * u, 30, 'space', () => { S.draft += ' '; drawScreen(); }, { size: 9 });
      btn(6 + 70 * u, 242, 20 * u, 30, '<', () => { S.draft = S.draft.slice(0, -1); drawScreen(); }, { size: 12 });
      btn(6 + 92 * u, 242, 24 * u, 30, 'Send', () => { if (S.draft.trim()) { MESSAGES[S.msgSel].reply = S.draft.trim(); go('message'); } }, { fill: true, size: 9 });
      break;
    }
    case 'info': {
      sb();
      const rows = S.info === 'settings'
        ? ['SETTINGS', '', 'Network 4G VoLTE', 'Signal  3 of 4', 'Battery 82%', CUR.colour ? 'Screen  Colour LCD' : 'Refresh Partial', 'Touch   On']
        : ['ABOUT', '', PROJECT_NAME, 'Open-source phone', '', ...CUR.about];
      rows.forEach((r, k) => txt(r, 6, 42 + k * 20, 10, { color: k === 0 ? MID : INK, bold: k !== 0 }));
      back('home');
      break;
    }
  }
}
function pickScreen(e) {
  if (!CUR.touch || !activeArea || (G.display && !G.display.visible)) return null;
  setRay(e);
  const hit = ray.intersectObject(activeArea, false)[0];
  if (!hit) return null;
  const x = hit.uv.x * SW, y = (1 - hit.uv.y) * SH;
  const h = (S.hits || []).find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
  return h ? h.act : null;
}
function tapScreen(act) { sndTap(); act(); }
function drawScreen() {
  clearScreen();
  sg.save();
  if (CUR.touch) drawTouch();
  else { const sc = SW / 200; sg.scale(sc, sc); LH = SH / sc; drawWide(); }
  sg.restore();
  tex.needsUpdate = true;
}
let refreshId = 0;
function fullRefresh() {
  const id = ++refreshId;
  sg.fillStyle = '#121211'; sg.fillRect(0, 0, SW, SH); tex.needsUpdate = true;
  setTimeout(() => {
    if (id !== refreshId) return;
    sg.fillStyle = '#e6e5da'; sg.fillRect(0, 0, SW, SH); tex.needsUpdate = true;
    setTimeout(() => { if (id === refreshId) drawScreen(); }, 90);
  }, 90);
}
function go(screen) { S.screen = screen; if (CUR.colour) drawScreen(); else fullRefresh(); }
function startCall() {
  S.callSecs = 0;
  sndRing();
  go('calling');
  clearInterval(S.callTimer);
  S.callTimer = setInterval(() => { S.callSecs++; if (S.callSecs === 3) sndConnected(); drawScreen(); }, 1000);
}
function endCall() { granStop(); sndEnd(); clearInterval(S.callTimer); S.num = ''; go('home'); }

// ---------- sounds (made in the browser, nothing to load) ----------
let soundOn = true, audioCtx = null;
function ac() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { return null; }
  return audioCtx;
}
function tone(freqs, dur = 0.1, o = {}) {
  if (!soundOn) return;
  const c = ac(); if (!c) return;
  const t0 = c.currentTime + (o.at || 0), v = o.vol || 0.07;
  const g = c.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(v, t0 + 0.005);
  g.gain.setValueAtTime(v, t0 + Math.max(0.006, dur - 0.02));
  g.gain.linearRampToValueAtTime(0, t0 + dur);
  g.connect(c.destination);
  freqs.forEach((f) => { const os = c.createOscillator(); os.type = o.type || 'sine'; os.frequency.value = f; os.connect(g); os.start(t0); os.stop(t0 + dur + 0.02); });
}
const DTMF = { '1': [697, 1209], '2': [697, 1336], '3': [697, 1477], '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
  '7': [852, 1209], '8': [852, 1336], '9': [852, 1477], '*': [941, 1209], '0': [941, 1336], '#': [941, 1477] };
const sndClick = () => tone([1800], 0.03, { type: 'square', vol: 0.035 });
const sndTap = () => tone([900], 0.04, { vol: 0.05 });
const sndDial = (k) => DTMF[k] && tone(DTMF[k], 0.13, { vol: 0.045 });
const sndRing = () => { tone([400, 450], 0.4, { vol: 0.05 }); tone([400, 450], 0.4, { at: 0.6, vol: 0.05 }); };
const sndConnected = () => { tone([1000], 0.07); tone([1400], 0.09, { at: 0.09 }); setTimeout(granChat, 250); };
// just for fun: when a call connects, Gran chatters away for about 5 seconds, then fades out
const GRAN_MP3 = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAA1QAAbWIABQcKDA4RExcZGx4gIyUnKy0wMjU3OTw/QkRGSUtOUVRWWFtdX2JlaGptb3F0dnp8f4GDhoiMjpCTlZianKCipaeqrK6xtLe5u77Aw8bJy83Q0tXX2t3f4uTm6evv8fT2+Pv9AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQDRQAAAAAAAG1iMtyOYAAAAAAAAAAAAAAAAAD/81DEAAAAA0gAAAAA+ACgBmP/ABSEznO856N536nOhznkIQigAhlOf/RqkJ5GkJnOd0OeQn/879CZM9CEUhJ3QhFIRlf/nO85////856BAAQoAAMpzndDvI1XnejdDuhJwMWgGLSAAhUAikGID10wMHP7I6H7H161mhm/Ws+SBqS7//NSxHUW07GsAUEQAfMJfMB3JkoNfy4aLJNyGXx6hb3b8vDkL5gxuS5am5TSLRKP9y4FURGHErHuFvLwnhJD+MAOMcg4xAy1D//TMmOmqSJgUJIGgjFAnuShw0HuVj3Lqf//rOqZNBaa3PJGk7PoGBkOwuHA5g4DQnGDGBdN/+napv3/81LEjy48Fkwzi2gA3UaGZgpahvKi+tR0rLVIKLgJ2WrHiM49xGxwDkC6F0suJuB7hvDwYijqz/mHHpEy81vPXZB0vpWaby3k7FvHGzGgI2EXCRiCBcC+FYBRB2gnAXA8cRL5Jj3Jc0qPEmPclzdNkzMvuggYMmX1NUaIVLTppny4dP/zUMRMK0wSoAHPaADRlIIIVpsswWmm6jRVa1aFrrfq1M/dbmCHpmi3QYzdCgtNPUgh7KQapBqkfW9X/0GU1fQWaP90HRToIIIIKNEzg9DyakS4ifUeL490lnk01pppEgUDAzL6RgugzJqMDycuVdt7W5HI3HIHn0hLJSD47AiQwpD/81LEEx2xBvZeY9CSI4pC0SgCsXmLVhi16mQ6eDMmBDjPMgWotpbXZ+uPUVqihWrAVqCoZVnhrkcKsDQgTVSdcNCc7kZXSAQMfPipTtOcv3LNS4DHONkRxcCIHhwGFDSGaa4gJmf//W4go0SPKXUiSYiGIAIjzP4QwQaVtnvd2eTIIf/zUsQSHcKq0powxawREREW9/nk9h97NEcw9MmDplAhBA9O7s9MnZhAgERnYYWmmjbnkFQYXQNzekhoayKTu+7vU4UKIhv0yLvyJkgI7OJtvemLDm4QQiRCn52QPA4fNUrhcoIwuJz5+kEHfghp9ZtP6amoNKVAnfDGP6km5LNfOYAK//NQxBEb27Le9EPFCFEmoLMzQ1KWNJDIwFUrlawvWGta5zvFsoo4r1ri1rGd+WUBKUuVrcxYUBKUpd/S8KiGNQ3fzMZDGMYxisUrSsooU/1+pQEv/+qGMUpf/ob//Q3/9WMUpf/mQGAf4bIqqJgiGAqWDcW3yYPzsSh8O/q7hyExlf/zUsQWGgEuwtLDDByvNIY1jeRLycBURCcqOY693Lk4DUcRRl4x/WHoa5GXv/1tv8TpZATxOsPIkCYIMINYNL+oUZ4PvxO0Dn9MH/2a3hGADG3/iDspW2IHRA4/fqRpdphRoHr5VSa9dUQqR190nFRBmeeVTqrdnORAIO/MsokI0+k///NQxCQZ23bO1EjFGG36kUs/9v5H705QR/n6kzvQzkbM6Dm5mXr8LsnqrSzuyVpqbZP/7oirZqej6L9/vv9L5TESx6aCXA0BDVjSWeUcus3VaIcjh28JvmsNWqa0m7wvhqKgOMrIEaE+t8WtnyNiiHECBu07u8ssiNa6GGDQQz1W2v/zUsQxGbkWwsp+CwBRZnHRO9BnKhcMJWJ3tSMb2MKpYTCApSuQeBu2n+9CXdFHWLmNddbRhZHUeDUJgm5yyIvMAZSpu4S2yyW3aAdelHjPCJRLPnsfTMstKJPOZNYnCPrGjXfyMjscZsuGZ+jjOZNBkK8vtoW2nxZuy7a9S9L+a027//NSxEAaWp7q/hjMuWbJNt1aDPbGWVlmdzphNz0eSI2djctZh60UkIJtEppXF/MwP019+BtWVamIhoRDKkM2eo48DJn65bwBk+MJ5RvhmVMSMgqBnIkiM75RyCchD5hx0OU6I45FL/cp3RImplZ0LqjKZun8qUfZk9aLOQRbokixxyT/81DETBoSPtcTRigARGUlhUFBOKIhm6Bkw2To2qeJpRuvdtoczowGulWarMh5KGWFZTWFshIpQzModzh9hhssFKKBJYlhzKcmySHIBch6Qm8T+TxsQQbpAVEVFcmBuS5cJwi4jggYuQdostAyMjY4Wi+aGxiTwXMCgziQamHNSQRM//NSxFgu2vbfHYyIAE7QRL5IH1jNoInWlMW55si6zqkkjpsigdKReOmHTGTdWzNW+pTsgswW7OkgiiZHTEwJI9exXKh+igR63VTtSo00rIFIsmBkutT28lqdSzb6GC5GWXFzqmqS6DIiiQ+o1LPpxKq7m6OWbGgkB1hQOKM0jBBabOb/81DEEhpSpt7/0FAAVzVa45Bs7Opk9j3SPCWE8dHyuZOKWO9Z4ejiiyak05zps1GKk4hSI7/+YLAXYhSImf/+QEJKa3/884hHpv/8whJhVFk3/9R+caS/yA/+tf+RAR36z/+Eaoy9cig0cYDYdQ+ooc5ncyb5wn1Qzl+W+WAc6Cz1//NSxB0Zo8LfHivVALMjInyMGwNmnGTTVMOOomMQLX//6D4mb/2rKiqE0eOb/1aaMwxIDlbpor9XH3//qMS01c1jaX542CmHtvqn92//9U//9yI7/NmaeJpTnsgbdskm/S8FVUR+WwaB3N197yJVfmX0h3ZSBgaTxNl8QmAOhwE+zs//81LELBn6lwL/TIACeg31pPtvr31Oo2//+ZL/qZezTUyJI8maJq6mXZjNZqTxVN0E1WWzrpLPGJqkjTV/+ovB7/f//9H+Cv/bAu/0v7cU0jTrcChlUD9em1AeYPIUpiPVbFaA+ImqdJD4RBMT0jY8cJiyLFWE+qPFY6zAwJRswsuo2P/zUMQ6J/PWzl+NWAHKcblBMmGpTVrbCiYqkz5ufPtrg+6+vqV/rm85LzQ5Xz33P3O3m/Y6bn3wcJ7z7SefZL2J/NVXfHzzXUzZv1PM/5PVXNFCY81XNC80OSbvlnHzfxz/////////5LXYgcLhGbToDsGgbaXIGAACGaoCCCnoNIT/81LEDx068uZVh1AACi4RzRs7KaIARaBQCGQbnAWj4F/EqeNQK7zyV0EQ5ADYaTpKnup5IdOFlplWZknpvV6I+rnJdFeY+m+jG5vU26//2XT++jJRklDHsevNVT3Os3+YzqSHP9b7kHGAmx3vpQz7rCgsv5OmUJDethbis1aBNz36Pf/zUsQQHjvK4v/GOAAT4hD3pgcRu+JiniStr1KDgTDVk7qyiNm0SccOks47PIlRa7KrNqNC7aTjji5tddRqY6HTrJc1zvqaUT9EMdtPdd+ppqOz3zlUsTIt7TjX/qYn7Wdq/rp0Wzmze043RZ0iOlFdMiICayucaYaVqWW2tETLLKN+//NQxA0aGYLW/jDQoJxEYa9IFJArWB2FBcIw+mMnRaR7lQ6RDkqmtVmswXcu7rle+67qxVlu7WKQ+tKrnvY0i0wTGnzoq+tDxkcCpwLAYJFR3tq8iM/e3ZQpjLhgDSq1JQ+avfKB//1Ki9m2qmRHG5GAO2GFicJbMNiTFKw4ciW8cP/zUsQZGcC+2x42UlByYtE1ehbAK4pbFCAcMkPKiFYnQhYcKeLqWyU3xwfUKQjOWpaFBAxJxbVlC3hWeAdbZd5ccCgsxbd7gIkxSA0O//+8QO/MIau5fSpWP+gKmJiHh33//+o/DqDS2sGHU+EpdZ1RiKKrUg1o8pZbEx5cnIWgMUaE//NQxCgY+gMzH0MYApzfAAjEZlunKWyk4NoR0RKNR4RHwo1sP0pGqhmUSbgCSPEkCxISzSUEQ4TDh0YTeo/eNXAqkrGB1Z7/LWdoeFh27cWyWHQ8rg2GDtaadmcVZ5WDTLaV0MCcWDXedtAj5Y7WpusZ/H3i0j20tqbgMi3/Iy1xmP/zUsQ5JyMG0v+MeADzbpccCgiZm91uW3x0yzVyWOPeI81/XWM7r/nyo6+bfEOOyOHV7PHpp9muvJT219MX3/ZuWM7/xSke/ea1l/H1eJmufXf+vb2r4n3///////e/ve7ynjnynZKx2v/y8EEh+X6V2GA22c0JWCXYIh+blB3wcgJL//NSxBIe6YbqU4d4ACCxG40wwuv50k84ep3Nmz+R9Z9Bvi2YGKLlfUNXFWRrakLy73c3zULlP3cWu66XF9fO9Hdb+ufnVMfGo31IFFkbLR4otcVdrq0W2LBo2Gg8DBkRvTIWyVPJSSkBWLKCD1rQp99y/I28nIp8iXaqMFN4W/9xoVP/81DEDBmTNtL1z1AAO8KwnwzHHO95f3eVlGym4/mqiujhgJdvygvEALV+bqwTQKoXIiR8PjuzBUETu/7HP/zv/lSb/y5K3+5Kj/6ob+70MHz/WynL/0V2/6mt/0Jn+Jn+t3UGj3WIas/nmIeSEXG3QTqxQnCSIe0+IwakU1EsG4Jg//NSxBoZ8a7i/mGHAA55Vctoue+b3OBILFNeR64/+Tv8QtwAnjHzc93P45p5X/+JESCLen+iOwwGYXPoQoPi4fKBk4+kgUlw9zhdAfcwmrrEDQh/6IcBNGP2JmmXY5QOgvVdmsgswzKikyVHQNkDHhn9/1JZERYKkyAjWJBQYnO4xVT/81DEKBj5ytbKGkycJCCK4IigTCUiJScUNCAAhJCUiSVBR6JxZlwU6ZxjXZZyZEwkRFFnVNqecxiMJGqOFnhNwifrcJtYBs/Tv+zfhK25LuzkWxdfymtTqXK5ac0HwRPVNf55Ox3U1KngJMif2sbvY0sCGv0mf0oNDrKBjGZe+vQx//NSxDkaC77iNmKK8sq4MZHv/+homX/9N6Uq0697OzHe/d6pN29krVWOidfv9Z11t/V8xXFCRtZ1t9Tkqo3Zhj6gH8GH7Jbfbfs5z3/m0v+UYFgZkosGBhUxo29abzA8MOG6UFM31dtBjAtHgI0f6lN6dbtMDw4ycaJunUzVbV3cDND/81LERhlSOtr2Y0b4obv//04AAAAAHT4ifzSEHP//h0o5n/v//+OvgbrfcqqKuoMOgAErRqo9TK2KGHtQIxIcHpFdm0nejKwqEpTbf2tdQyl0f0ZQ5+5UbSXUiuRvlapVb0+mhn6OiIvTeoUQFQ2GaiDpXkI1CGLoOICMWIBcTr2I3//zUMRWF4Ka4vY4jVT///HD0rV26o3KgQ2pm0GvOlXiOzdFggMh9/Df/8uWU5YqtXTJHxaM4qsRmkKGP9fzqJwcJzCyIkaSS3/vEECznZ55yXnP7h9zuz5Prz+0NnmnZ8lq3IUfq4uak62NMJiSIOFkDwUkacWYnJUJNpt1rv1yfTb/81LEbRnakt7sQk1FFAGEX96Far10u9GL5unjggFWQ39xcYETPUV/HohASm1H9f9S5InD03//4REMLlf//0SnZa7//gXPtFFlNiv/d3qbVm/+K9E0eimfBAEDjzBH7DQh/0DSbRAw1cJDhihntUnSjchhvNIFAy7ftXMS8kHOWcC8a//zUMR7GfpW5x4JkDR0nVINdaz5z8kVbYmZ3x0kq8knXVF0VKiQ0AQK6k/0MoCiqG/ThAIxnL/qhiLa2zPoMEI//mcKUpWMjl+Vwokszt/hY7y4mTt4a/WipPStK8uUYGH11Xq5AYwQMMHN2wiKRmO2WX5iPttsqcQ1qIBGR8z/4Jb/81LEiBoKrtr2WUVINY4zLHNYYQHhaOf537IAMCAyj43N/zRYDChockbWduzmAgQTQTVXnP/yCiYsQeQDkZ/7FpmIrUtct/+5PAsLN4YV/NPSjdSlSs37e/XkISiZsYmdfNYuY3mbMkzNcDQnBXsVTi0ZYcDq+OnpIGIodR/H/9kFmv/zUsSVGdpG2uxYzLRl68XNuQHg4C9P6hgEMP/6Azif/MwEYU/+QMDAQEv9ZBYCV/1OUcQK+lwa+n5MwdygEWcMa6h/nwiz0LqA5lzQgAvVw2/KA7FU0DMGkN4Mw8A5JEJISxypgRCbX/9+gYB4L27Ymr+MtJ611/eFFFLvRPIqP/0Z//NQxKMaInbi/noEnPp9DnMVv+525W/rL/6HZDX/2T/+qP/7GKav6EQKGKimbqc4QTHMTicBp8pVvPlY7xIQjTjYlKY9aOVo3xU/z2cpr22+nSNvShfBwqjes1/6LCYAKaw2//QUFFa/+LeQ7Y0pv5CfyWOdyAAsBSrmhjXWD4erWP/zUsSvGUt61vRqxJix/xAXD98IAgGQ/5cP/Q/3f/7RVjdaRUaZJksVx6p5cgUiABWM2Lv0h0j2/hmDXsvh0vZg31MGahKefx9Vv5K4P8sJovIWT+/zeGxiHFhiQq2jaz7traCdUpYa/V16zIKkC2onvoss1JQhmKP9FhgjQ2Sv9xik//NSxL8ZiXLe/noFDENU3VXlaAlQYh0IZsmykpeLx0co9DyKlejmMZQKJGlt3UReUvuyGE2LVDtymZVb9qX/pKS1DZtVfRSm5hcRdz2WRTr/NXmhAowISRDaZ3tygq83LyNp3O9Zgajv0w3tTCURYoLfBnr/8XYx6WTbCNCS+W5ohDP/81DEzicryrrke0uNCXhcL25WVCzVbddLkERRD/dbQ8PYlE0I8VU7/4iKkM1zzXUJAEDLXpaUoqRD0IyEKKnV3TqyIKDEXvq3G44afQUlBOXh+KVficADHCc010+Ll4WVntYTBXNkjWU6FUs0Qz2rTAKdHUKuRNorWl6ib1mEk4Tp//NSxKYhEpq6zHpLKHVy+4UTJmrQRCzsupiexqcKMdMIhMyXdAy0wj58M0mpF3QfdOuMelNLYcStsc1pI21plXMonPmL1txPHt+1tJvUbBOlqjpNq8GvCqozO8YOposdcDZ7iVdBUUPpBmCkg5jiBBFjlF88TFjTRUc5A6+UMLNvuUX/81DElyi0FqogSZEc66qzpGPylVR+ph45BYtzqSIszMzsNa2XXfUiykl1aB5c6dTZwwUBpGVTCpUQjmDo4eQy2IJs7kQ40rbILuBwQPB4xjCJUt6ChjlquUpvRGYuvro79UOQ8oiL7I7I9flZGKPIoDO1EVh8O+pRBtVqwSYhBDWo//NSxGkd+lqu60woAMIWl6k0lbYRUgkssoidIhKioVAhCAffWdUiQIt8VRaFUWDaEq6QkU+K9Riw5MyBO104r0fats2E+dwFx24zHTacYnp9sN7qR+wQY2KuNk+H8WBLuUOUVxrrG+zAS1k5vWy/RIkladYhRX0PfZHtc0lit/WrYhz/81LEZy97TpWLj3gBSC4yRr2kf4kmiR48n+9LzzXzOob59NSzQb5lcJokFue7Y7VpX2fZi43XavhQtfFvjf3fOYNt01jVNamz/v11b7rb4g4hU7qy/gx8D78/n51raMyUZwcp/H38fk7WkijBpEAgGYpHsyRVlcH48F5QDQTDw0cIJ//zUMQfIPp+9l+HQACzH70xnjSQjID8lhUkTG0tvIvZbmC44aDwjXl3TuetIjLFs4eC6zg3HxTh4NPNd+j7T2X+aur0l1fp7ouJn++vT+5/jiPPl3SXMkPXIMhkPvfwZJRGewAkIh5pxDXIJji68gpz0g79kXqmAbJm/ZCSpTNHFUX/81LEEB3bwtr3yzgBNKHJAIB4bJWaU96ntq2Co+PjcoYz0OO2mmgKJlSZjP1+iFBK/+mhw6ROonsnR8dGrxzO1NY00004RibLu/a+imsdv3/VY1IPQz/mnHKRT/X0RDjaK/a/mtO0+2bceUqWO+f+1udLjRUL7KBSl4EClJe7F5A0Sf/zUMQOHJOy1v5pT5QzU0FiUNySCRmsySZkEUknZ9SJiHJGUSyzVB+5iecvEmPwlQuhIQJNF0/9HRZhYChtP/5nKP//8rH3/a7UKUYKB85yo/9HKhUO//6tQyv//zHFQ8Ujnf+cqoNwWEf/7XU4mv+J1XvqS4CDUZAL1kF0Aoy1KlT/81LEEB0DXtZWG85yP1RjPy31fe3h6LTnHq33xQGBkmRb/z2lAhBc6f/eqngSFz+jvns+qBcMm5n7ttlAWoovNE42IIcioP6CITEkHQyPEF57mGZp6qLwzNdEUxnob9Dzf//dDTf/9TmLjU7/EwLf6Hq4UTQCl2lNSj0FFX8K5AWgHf/zUsQSGUn+wsphhwyko7PLez374SD90QwbiOrUkiRIiiFbEg63QzY73mS7cblNjtvbdkPKhyh//c75Hc6fciiScvLWwVOvn+IAZZSPAhFa+geCphP/6zDPVgKv/7/FyCoe9DoeIsOd2H0IDgDnvntpeKFgrgmAkmH07szMzccAoHsS//NQxCIZMUrSKgBYBAflil52OKNghhWXyovk96vdWBKbkyFi85/z/zz9yPiYynyYFCtkiQNAyVASU0mbioEDxNxrBwVR7v//5B3lDP1O+GKL0jfjPxZxykFnxs1ATfkwGt5emi6NnuJADIMD6hS6V99jwAeOk5nkVs1pz9MwUyZNYv/zUsQyGTHm0v5bzyTGommpoAotePLHqxqQYu/+jniS22vVDTVnu/nopF121v+SQ6VGaaq/YdBqgP//8RfnflpYkQOAAGXArOJj0HCRdjC20giQfmEgCFXprZZih0rMj6M6Ms7//PecQK5iToZj5kbYD7U5GwJgeb+ePmiZJ40i6yyl//NQxEMYKy7K7ChNrDf2Co/zYh+3zfG/s7Tvb+EBaxBuelJObEbhC9TYrYzJhrG1QUhQZz0GZ+vMAauL4YSpfCMgh/vi0EZ73HIgoyrWadEqcBETA7ojnXr4Myy7f2Laa7X7kVMjOkjr9NSzTIr2EVgMwsgV2CouWWh1YhWTc5mn/v/zUsRXGen+zvQTBgxsGhdPntNlCuVnVhJdmQOuUoypl5pFNW+zFZOLpaLDzry7gBeIBGE5LY8o42sEBFOBzEQLRCK5V6c4j9KmlnHN4RxXCKMHinC5+dQ0OF5Cll0eq8of2jk9xGKtYaVqlV9c1dbzD0Zm9SxWyu8648TEdCt6v30J//NSxGUY6YLS7GJGiJmHiId99ttAOenPsoQIB8UnG1VDZKVPNKuRfNWjqH7FZ6KbpW6U3ISwjUbc0hLMGkKhMKSj0J1wWAkmvP/8T+UKDotVGRWT91GCKWsZWMsyOVDiC5lbmVlRyjA+HBcx/HfFC0VSDNyBJ4N36JF3/JoWEO2TyyD/81DEdxlqYzseCkq//YsKX8s3nEwIGioDRy4sgIS7VM35gw5SCGmsxryHDAxnHKmZze9HUQBHZ27ZWaUyTPX6crTUM/p/dDAxJjnKGAqnrQWf//5VDS3ofqPREIoiHBRmWY00Bame3bxoZaZ0NYXWNJK1E2r0pAxCRiISqYUeUqpE//NSxIYaQnLTF0YQAD1BCEgTV3h+E4MgSVxgOTxaONgVFUSf8Oj/Kvu/ZAby1huk1EX/ragxtcF/BUmS/fTZ8Olpbx2ff6vV8Ziv/Li0fECHu37yJrOPlgb5Yvlf0g409jari+9f6+K58e1f9RKf0ri1tbeP7wf/jGd71v41rdPj/N//81LEkzBjzuMfj3gB/59KZ+s13SbGJNYn3l/aXWKa9//jO96v///TO/8Xpq+//9a/33s3AwJ5cfdUBXqt2nP6QkFRJqOTl7QBwTR2gYPaxtWtZyj7dOtzIspVYpQpHOJL+hnmSiIWVUFGgSwx0crxIUEc3sulWdZF8VUQ50Ndk0RV+//zUMRHGhqq5v/MEABP7dP339pTPWy1lR5FBEaCSBgJskNlop2Ubb6PUfa+vbJ1namHpZAFhCrabLTaRtRC4E+IUgwAd1FO7gYGOgYQ8/rgCP//6JbkfS9Ed7ezr4uCM/9CdkS2SIEETCJpLppab8Lyd3pnll0xZnf9A6BxZqCtYyL/81LEUxvimtbkS8ZgBgARIn6qShAiQeEnlLPNXf0autubA63kckWH3MVpp0QxgAgAA5rbtuzlePCbhvE3VKzmsb5fVlYRt3a0JZXKfKl+pWTW2/FreuYRMiaPp9xnDFI0JTFUoI0+P8X866BNEnZYuN/+1USOlPxYuLb+PBJSP1P6xf/zUMRZKwv+vxR7FeR/+9dEnS8v61/+ILUISi8zuVll1glRbM2mWTkSTQQi1R7q5WrJkJ46i88/La8us8VUoDZMz7zp5o8b6TWQk3+pqN/qyP/Scqf6EykTJ1Nzip5ddKpaiRQCoZJNrsnveBNZBi6JuvzS2M40/mGtEkTlK33Bsbj/81LEISBSprrqeU2oLAZLHPvNMfeohtigh7zvWZ7zK4YaMlv/87o4tYupjV1nH+9ZwxA30ZTECQNJRnJF4QBXnRXIo4geHPU/VCuz+qTIpTn79niLCS8rd//o1AKdbeCPYg89HDvz3zvw16SaKq+n2IBlO2NxwXOsu58Y1bSZJEIou//zUsQVG0IG5x55hURnx7vG+Iq4jlP//vWILWUROEHPin/zc51t4Ej07ZCDTiABA5jrjEyFkyCUbortIT+k7v/OhGTVGOjHbZyaIwcHCfEBN/B8B+H69VP////KBghnBOffW8QOv7NYrSDe1j91Wl6q8DdaTK1S2ZjcsWNz5UYjdwM0//NQxB4Z8Xbi/mDKqKiIDP+NYOh0Fm36CQkMq/vDodHnE0EGUpru/WxBap7JIEhzHQaIpKZcNN4CBr1g15UJqemInzqYaNpYhn1fb2JeKKJJSBl7kAqiCoWWNB4AUJ1rd0+kXiVIAAmgwSbu+zXSjarJEXbnP//+MY2hSIygocu3e//zUsQrGapu2taSRPD2SVISh42KFZBQwBnoQiWRSEY7kb/9CK//6HdP085zup/8inkYO4d6Cgu8oIP////80B2OAbTgP2mScB29p1JpRgLllYFXFjGla9fkYHQjiregSikN/ueNo7Ccdnj///kknHNr/59raHohgcl5gda775a7RDyG//NQxDoaEm7rHUhYAEG40ypDuoY50QbEsmj0UpNv/lrdJqVopNuv//pI1UXWXZP/9NROlSxsJvhUZ/tVFf0TnasfYzBIKIrHvvtlSQbxDzZQPTziAYEgFyaPZDnwTgJB8KyK6loG4EwkjUTSmnMVSRHeXghlgXNjYnsYeNUyHHQTgP/zUsRGKivGwl2LWAGANKNj9zSV0vUUwHa67KeaIne51YcYd3vWnWmINC9hxdzuW7j0REtrfTK2/d35pL6u6NDjjRrW//x//bf3026/+Tj5tqb6/ZXH88XPe2vv+POTzFX7JfX9xVZ8P2kIYAefT9KRwAEqMAksFS0kTmtne4TjAWSM//NSxBMfCfrKU4p4AAFMW2JW96oqRMN548+YLxGzwZTlO230v3xAPID8+s4K4SsSs2mWNvTCFGoLa3lmJ7643js2tZrjO9+y6gvZrzb17Vnrvf+/n/PlxvOMW/t8+MpT+xgujDcsercjZ6WW7MjWdl2Kb56WyNVnlzKMoJf+CazXcsD/81DEDBgiuu71zygDGOaoQKZXXzRtUkXVYX1iDEvnUSHDxU1ymX8QGgw52Xr6uf+r+JoV+p3vZDjFHt/7oU7V9fVxxNXVeazkO7LVz+5yCI9nV1Jdr0IH2RROrSsHgslQ5amZVJY3FBuNJ0iW/tAg2XBNqNUjpGbQ5QS+/zLaB66F//NSxCAZybrfHjCHKJ99FKEAgbHaiPTSVy/MdlYotI339ERN33bK3MPQXoFYBoLrHIlhW5VZgKk2eMLLiikBJLP6vKN/Fa9wveDjhQMLhdBBT0jEqleFRPXDIH/lazU1bHv5hp1zknnDwfBKim3qqvSOTLb5ftjIDDvNPu1DEdWdKGv/81LELhkipsLyWYbsheX2YyWMdLpcaqvtxy75+cY/LXm0/Nef57ZbNFn+1JUY9jy77YoeJWa3Zbs/9XxLFlgqsNUZOmeSERAxBGVEsKREQgEUqIjWJLbpjwuYnFzxAhgusxFcTEJMYaRkm0gf7f00LbFztL5Kr871A2xK4AORLnwTWP/zUMQ/GdpuuupIRYzlWMBuXJEclI/VoZsYH9Eh+yKTV1GluCZH/9v+QL6Fmvm6XX4WcGKyFci4uZl2aywSANqCjkBUL8y8YNgIgsdiUalMNZw714AQgioGTJgAdQi0yp5chKSAIIJAVIRuYrHoXxOQF7V6X/5xjYc516uTM3X78Uj/81LETBjJMu8eHhhQJmZNjdz///3L/oZ93/////gD0h8Cd4sqz8V3+gFmtsjcZzUQo13x/AUSaspCEZ0uQAaEYiVlsdKARH/wokAHVpOswEBWHn6eO4IGRaTILhgoYDQMABZ8UYyz4YICg8y/F1XU99bVex7az/T6f9kVS2wqx1QdEv/zUMReGHEi5v5IhuikiSBWCJdFtkbcscYBQ+CMhEd6RrPpYjhFMz5xtRc+0yusNrw0M1rDnV/81/W2qyO8mpgn/scJhAEJxKLHirByhAbBSLmkwMGmOtqqWsP2v/2v87ass/+VJVyox1R5q4VL/JGWHSpg0srwVYewFWinY62xCuH/81LEcRpqmvr+AlAS2DyKYkmOyxgGhHLRdiETQ8iwBXVAcQKdV89A7Fg4wUw/N/hWRjh0WQsmFoqWEADeRKWrDzj7Tjij0GC9xPA6ElN5dM2sCBBoxy3agGb5g08WQpys4fIErz+8grKCdbZddKqKl4aEVDbqBsqT0LJFP/Fjidphcv/zUsR9Ggk2vvAwhujIoRL1W7FwScE3gWPPckKOaCaVc+pWU2UHlIfbkh9z1jfPL1h8Pf0qlZJO0v1Po1qnuTRVf6exadqrt/tbS/pf7dK3T9af/0Oq2oDuLqNfTrn2zlm4VPEmt0JZ+76CHKK5iOmGkbOrQVFnkvfrDuDZDzp1cESO//NQxIoZs6rPFEjE/U2fVXqLsk1nSXDEZbRecmzS/+w5GTXq2beak6xjntY3/v5lByp2VdY999dIlW4fPFos9wOuFj0qzYMgtq9BYsaYgVRgYkPM1QC2ZI3CGC/qQCRAdZ15t03tr3kfQWQwwLTYGBQqg3lczE3Ss4gUxCDnwyqVYf/zUsSYGoouvvVGGAAWxN12cIWlIjUK6zvmJsEgMdcJ0GSp5YMc9lEq1fiAM2A1OpE1BiajVpNDZfVYh31FxLAtBlll38w8ff1jes0xq9tQr5h+/zTGLZfb1m0SNi0KmoeL6vF9oNppt73q8Le80+MZt60iV+843e2sVzu2Kbr66v87//NQxKMvQy6WVY94AcY/ru9ZMUAshuNzzbPdu8r/7rcd0T3N2EnbiFiIh0ldxkrCkJAYEQthytvvMZtNlkDjyDM53BoEzJOFiT4mxtY46FO7fEqBTfwEebhkEwNtqQ5cqSNttLYhDJSjwU0lr1h0uT7/Q800LQ9nvrK5LoM6ebH68f/zUsRbL8t22vePeACpv7pEZMx1BNvEJPvH1vDPyL2Evzr7oxLl5EfwmSPn33vPi+rw51O/17uDBE/+4LU55+rXQEesOPEzulKUpqlNa/nj7/x4n/rjX9cM+//jP/8f+Pf538Z+v9f/9/lYqGFI9ZzNKgqpYRWD/R6kTp214TYd3yAH//NSxBEc8zbC4ctQAC1ipq5Y7VWQohx4Vzxww11Z6pRCRBAg2iFEATFpuu0wiVBAADgLh6Zv+hznMaIkL0l/+9TypqP/77ucPib/9kQYCsXIddJvzSAhESYNnu+37nnkz7v/rPcmC7vy5L+CJJv4ggq8cFeoNK64l/spiZ95faByt+D/81DEEx4zytL+W0uEo+fTPvexZiNQohgqtXB6556/lyhWBmZqF+JpXOmzFm5KglRtb+1VM3Ok4XBvTVVp90IzC7hJy/yEUTEzijKPL/0S1mLf/3OS6OZyl6/mSZ1KUz5S1+Vv/+dgFHGM3/0YeBTP/HB6zq2TSJRwZLW1wTflk798//NSxA8d4h7nHksQWPmiUYrW7j2IxjMzhTcPlyJ2NfwoCQuk175867XuRaQ7D/KZf//8gUW5FRUWOr/+Q7H1c8Xt/UuHYAQICFS5Vea9MgPBc8wYtDzjk25ksXPE4WDDcuUAY1/hELfk2flP6nfyxyGyTx9Wqm//3B8XX7fq41It9vr/81DEDR0jVswAOUeghGGAAgdElO16KCwOAOAFANIHPO2rNB+EJYl/zjAABXAV1Uv+eiIOQEOwE1VVz9L0KQZdm7hElZ0AhYCMFJmQQAKOKEhgYmMpIjuyOEDuMxr/4cDBCRQlgupf79NHCOCQmy4WDhoK+TqZylKINg6SIrg5OVFu//NSxA0cqr7XHFqNrHtbDUPeYnmLtl6rDI4zno0fByW1//ymTh3JOKSadJY//wxwLlJOu/+Kbb3HA8BsTm3f7ReFGASEIXzv6SIYu3/nkZomkP/zxmKw0fv+eSiCHp5j/+z0Coyd+kGiX5X//BQRP9BYjYzaof1TAAlTJtatdz+7HEj/81LEEBjCttb2QJVoiBwtGOWtwZE9QUASuDz12+5oORwiGW9oi3NIZQoUM3/LMBBnP/6hQEBZ/+6uNjv/3DIXMi/+pYWSEmPeabRrGlTiJ2e356DMqdu6nI//p/Wc/UlquTHUsB0AEeUxXFBZWXd1Yct+Y6WIVhVjK37FDgsUs3a+wf/zUMQjGYru2uYp16kBMWKX/qFgEIjkb/QRAyGjf/mECJz2/6DQSh8bK3+eNxoSGpw2iP8/I7wOAqCUmyZZ/sOIAKBAE9R0z/73pm660FaNKpvLAvnVCQB6Cwt2vBCW8+XY+leUm6ydyCae/Sf6DA6Aphz1q5WZVYOsdzuv6HMLKzP/81LEMRjjGtL8QUc8P61gMBk/yTTGv/9S0f/zSy/0aSjqWm3R3FARx58Thr0SnqIr14UECjNAsoaH6ejHjX66esAC9NfAkaI4ccn1DgOwqYp5E6iZx0jMc3XoUCgsLC6P966ngyCCgsEABN3+Z/4IIE6Rqf//EZeC1hk4//MIEEHuoP/zUsRDGmm62vAqTSGizulwwiWA5PH+vnALKmeH8MPSeP9fBmQunHpFJJ7SZh/mXa///+2++HWJhjIEAqARnhVmBT7vBAhsyuVohDiMEERChiXTacWczG/qo8RKxv2IAgqMKVkf8QFTP/XGjzPoaXqJjyzP1zuIAUj4OBIqR0iIFgKG//NQxE8YQfrnFkJK4JHAoM6ORGuhrWV//6iR9lXZ7777d5hWeJNiW09XdrcaU/LL/u2Snvu+Ec/+SDCQACkZz97xlaWRMsrI2P++ClK5Sf8KJMr398olit9Hsjra35gw5NmJTv+RrUKBq2p0Qg/4eJrStJcgycaxxxSftKVOcGBL6f/zUsRjGPm+4x5hhNDQz8lVpmVqEuUmKTgYD+CGvw7Zy7Bg6mMBbD5QocGWyK5nIP98yZtndIeqYvZWN6rhP36vqc53c5z/voRmkRCITkEN/6nP/+c53+p3oEABAWOcEE/D7Pvm/9v2/+f7rQuoVvwQY5NswDXwIN4JqGyFZJfUZjbq//NQxHUZOfrjDmPEsG3KwUv/VaIb6vhhIEEJ/RBIXBBEajvlKURAYIjh36yiI4PX/5Wf/0M5S/+ZS+V/8kRQVC5zrXXzJJAnHWOt66n2kiC5B7pIRJFtG/8f3Z5i82tfvSi89ErtUetJGwGo1v01WkpM51wajQVx81+t5vjpmA4FTv/zUsSFGTra7vYRUXHNSoxRQAn+Nfc4DARvzQ+GoYCAjuCOIj3RLB3pPrBXip0cCvUKtBriQJCURHmCUFUg0JhQ+eO63RZ6F2/JFk/iV3wV/EWc5QOBEQlZyAsER+hDlMmVwqd5k/hD8Z5iEi3G6iHq6ceOcUeLq7mHq1D/AACCca01//NSxJYZOSLW9mFG6HVw+8grOMr/4VDnUDMxv+RDkVFb0yEZc6f5GPYgsG+uNDzKG4oDXixlf/0O///453QTu+lA2GEHuuQLsZbvUdMkUalE2TndClVS6xhy/e62sfkoAMNhz345iKWA+IQx//+CFAgAQr+252IIJ/zOzuogn8w5BYv/81DEpxjB+tMWegTUU4ZC5Jc+p1oSOjC4MVleQ/hj7Cjrb31VkkJRkVlQVFtoiPEnKqzZUnSximlY0Q2v3XcuaVpvF3p2w3+qe949rY/2wrO1ZE//x/bfgm6hBJVGf95Mxo8Bu/kYlGl5L5/+N/ecMTGcK08+v+goCBgAcyf7BRYC//NSxLkaCfbW9oIEuGK/6OpSo4cIQ5zujJqxg5Ewk6EqzblMUlBOGAuWU2vX3eKi7TmmPuZ6v0ieSjmP90IqDep/9BcZZbf+rjau+iOEBxAkACITvyy2XbZLj4/wvk5HWHmV/Hh3zf//7fC1whilYKAgoxCWK5znM0yseIAGHzn0Qp3/81DExiMy6tb+eJOpaIQggKGJ+3Oc55w46P8Hw914YB9+WNGQi9AJ0GPAAZ/yjv63//8oRVkCFRiO74FoVRIcackZ7D1v3NtLYp2YjlI99JOfuSu7VgvDUlJGzv/tzu4JAsGD6b/rZlkmP4JEapfqdI0MSeTx9Gse55NH+9JSCCy6//NSxK4ZQW7bFn4LAK+r6kjJSjz3/1coYl1/w1VVL8qLX89LMX/I1zTg9pVqpZ5thhCliMDoYPTnTRKtoGEMh1f97y9u7DKILZ8XQISNaJdTjabLIMaz9sbaL6TzwOyWJYA5IMdvffDk7IIOmQLyiU9vlnhZQWIANFwkkSxs6NspEnv/81LEvyJrsuMeW1FwFFhgLCUMoUNZPUGSY1uLSeJB0u8+kYRGGxEPmighdX/////+9LkKa8whYdNSSvzTD7DfuYpXiGOREjpazl/Ox1p9AqQtuFph1q6KSup1vlMXjwRQNAVHVSSljdlQ2acbpTpbNGpZtr3ycvgZAIVZITLDQoaDWP/zUMSrGlle7vRhkpoqYadDW/UHcruHma7oGnkpVahP9nvUHcrLXVCWS/a0q5m06g8maLNEdTKI5ILECxKoKwSq6rwCPGYUGCr0x7VWxqj00nPJRTKez9grdKZURf0+2npvmhnXimp1PyrumZE8t5bHYSJO+R+TvhM/cGHIIKckoUD/81LEthlxMt7s0waKSDRSxDISFTACSEhMA9utTHlunuVvt1V1WLlShDMDD1zJCBTSySyFyUNTZxGijYgg0UUagxBhUDjH4T1Ysy2BuoK5f62MGMTukUjWLGLPzEqc/CqJi0YgS4lyzyy3NqeEjwrjTqNRYNUXzRosSUtin64VGEkuAv/zUMTGGdoywuoIRgCv5Z/5E69F6FoHuDPSwu1zX/7FBKGbIC9LPOmkEDGjNIrXRCKRvP5/mcY/f8yHNt/fwtOPbyYpIUiIk/JyA5AjHzH/KldgKQFc0MlczHNWY39Py696cRCdwanB/6NkybxQpKO03jlsevhkuD6vXS0lhRKuEBb/81LE0xmpirsKCkYU9wsULQXwikak2q4hUzIITZsBjJCZxaMpf1j3iAost9hJZNBq9MnXSqcK3IYFCjsMarKRZr4MIpFhnUy7YQqmFVRYSxYlI0sS9JKxeT9+f1UoI8umMxPGt4djId12JGuD+fkfIWHOmry5DfyOiciN8BPLtYYjdf/zUsTiGYKOuvQwR4xMfZH7f8U5l1Kx0Fi2yFICO7J/CJIhsYzlmL81Jo0BtB1o7hf/l6Ep/IKWoxxmotJouw+LiBzgZZA0GWFhqoYByMDPcDhMa0eWJoSWsOvC6msi04+4yinalgjDxUyyYnYbUtb1SIpuCIdfTBaI3lomhgDMISz///NQxPIggxKq6CpGna+Li0ZoVv7GRAeFBbtWk/JzxeI4OGNCa1/5QkF5ShgwRWKi58ORo6YblKhd4YWD54evbruJrlatphm4uFjWvbvba4Zl2lH0j/iGub52aGlrmqVa5X1WLlm+Oa/4lauNmWrWtjuTO0iWdxCtT4dBXDloVWeQ2v/zUsTlGjECtuophlwWWyJROtZrNNCIQipRr9G20in4CAUgNwfLgmuFEZnbCh6rVyLTV4IzVSq2mCvK1JxlmIXhDy5lbhiaz+RJSWkYC3mXhtLm9Z1EzKSudU/5cGVRiwIYhCkZHKFFhR2GsffvvG+QQsCeNBQRnjw492y4s8OtNZ3m//NSxPIe4yKi6UlAAB+/rJEpq2Iij3RXs96v47heG8j3ZXrtxvaXONb8PGM+v39Z/jslY8St9fdM3ifcaN30LGO+1S294n1//////r///vIlzAAAMADAAIMvuCFkpcrU8minY3I1DSdtjkxTsUTQe42yij0qTzc3J6Rx9f/7tVFiyaf/81DE7DJzduJfiXgDrnk9j/7tcGEyTTv//x/2qi0Ij3v//ZjjktIt+3/7zVMccSBUFt734/+tRJZoLZUFQVBo8u2LkgVBqAXfS8NDlgbDpkcLtEwoKXn5Uy1kXuToANyf0U2duoDZghRxrDQa7WXQhrLdDSWKSWYWv3jD7cSECQgz//NSxJcd6e7698swAlpw4gxXfMKbzn4/zbMFtLahsI0k2VyV3r1+bW3WC9VqtVqtuhrKxOaw5VfbhPrbgvXsGz62619s7ram7f/43bFqva5exYTM2zUjYK1Pd/9hXJDktL7fuNoqqLK2OL+oZo76dwOwOq++fD6fM/7Zh5Yzx/6zYgP/81DElSap2srnWngBH+AbtI/qh3aKeqUzxmIy0EojP1IwJuIIDisxlgK0TTCgJEhM2GBQFpMVkVGmVBlxbxPQoFM0NSHBygzBILMSAppHVy+X1EXIibpGZwoTJzMvpmBFCcNEjrFxZucMDiaboDmGm0n0ETE1pmReQdKxqo9SN69z//NSxG8vw57PHYmQAQNLOikgcUdoIaz6lpGSlqWqrSpoOnWmbmddA+6dNB1IqL5xSM4tStaqlJXbQJxqmTTdlVaK3LqRskt0k1qs1l06Jsd0jZ1v/k0iaa5mP9LbmAmZZTMzkCcjjcRIAAIjjJjqczPSoaUaxQZ72Iqq6cL7U7df/H//81LEJiNSOucfh3gAcfYnReml1nd3+fryNpxBW6uUbKxd4WzO1aoXsBnSTNJN7oTBgQ/tJ57ZbH9H1q4z4DLWXf39JCJ4O9elN1/pE3rH8fN8e0ev1/3fzN0cRiodDbDBAwdb+kRoy9KhzLZFd1DH1Mp9GmoMymFZpAKX/kbX1lrIRv/zUMQOHSIK0ufJQAALliAUKhV3mjlXjEXCIpZEHN/17wncbB0WK1P8PSd805YVDq4bviOVpm8FQ8VpalOBgsdaL5JAKh9N/aqqfxR4qKjgQcQNRjQeQaUcic4oEAXLjz4nt+nXV7/LkjhR0fDygy8oZLmKD+yHqpV6FSu//trV8/P/81LEDhxKrvMWeEdYZcPF2ez9xxJTOzIbB8CGFxSiPRiqYb/6ve+JruDOsPYzlMboAyGTlIBsBkiZjHKMmqpmxtWhlMkR+c9r/vPnnr/1BiXvI/AYLUMAAFHhwawwrovSRX31PZFMYsWexkqsalSk1Z3ZV45IiTUvzya22aLMlg1LYv/zUMQSGZk62vdJGACuVVxSlJEiago9edYCb74YiZo381jMGAgJYf/1gJqAkFQm6DQFK6g4SDos8ksAuStbiREqR0A0V9R4REgVOkdhUNTxXJed+p/02S1xECnbxFPEiMRKEFstsblbg9+9cIhEHfqHoJtE3WfFYhHV3WkJ+QjpdNX/81LEICKCtvpXjWgC0TcHMLwAuTI493BXguoygWjRUtNNnDuPIEjEbJzoGrLT7Y5hyFAnGJ9jiSSlt1t60y4SBpRKddVqv9vtHwgIoEmPE+dHmJYXSUKHtq6kv//C9jhJce44x+PAoLmwImd//8KgYSXBZRwuG6tUmIZEQGWst+5U8v/zUsQMGeIW2u/MWABp2jWVBCnMqvzdDgcdv873zcgTiBNE38VUQgXviIrt5xA4z+7l5ufe97+Xv3vf3/8MZ//7z5xn/+9M/b5/9jEKufjnQOeD/iA3+jaD79HUvOO4n3SfQcvtTdgCmppSpz1EUYEKNtIlgehEqbZOy3/iSI1qabX6//NQxBoaAmrWzBJQUArKr1X7B9NKau0OIY01f/eCxCFmvpYTFwhWlrvdwKEZr+f8OUjj/rNO/leqhwaiqqq/jQeHqtR8viKFkqe8XYBghs+TFAZG9H0ff///kgkzk3UCDXcp4AgeWJlmbNmDgITClLPT0J3HVuRXEBoDBEjT9Cizk//zUsQnF9NWzswLClTOcgDFX1pFla3dF/9ZvrIbT+yf5jW/p/1KWb9Spr9Zf8v/ei+6KioqV0Git4hAjULUAxSIFiAV++qMYnQ8G25JVferka9tFBo3VwjtQg8KsEzMKi5sUkW//+orCrf7/6k0N7l76YQh2MzncpEDKab5Zh9XJLME//NSxD0Y67bS3khHfL6xswo3eS5/jneAv8+fcxbLGZP+42omMf//z+a//CoxAVOllcTpTYogMpecjR594Yh+3ZAAKP2I/s8nfMIC0I1AAAEQARUDdTkAGU7oxKHoIpJ3rdryMTvZC6nsS9una2X61mX6UMzJq9KzKpHR3LUrPeRFu5X/81DETxmLHtKXRhAAOxE6o53WmmkcisDFMKqKR5EwsA6VZnSqd3Z0WCCoDBKiVDpcLQTMV5ChMDxnAn0SaPLYgHdESrIinQ1UtrLBQg3x1vU8c29aJZBjvobhBkzNZzf7UcaEvxaPYrBTauZHaop32d/FLRcLmPHhKjN2TXvSsk1r//NSxF0vU8rO/494AO8ahTphZlUkeeJfb+vvrG86zPb5z8Z+90h40zueGffp574gYxiem76rnNa518/Na//Pxr0p4lNU1//m98+sW/zjWtU385znO8b////+Pn41fOr7+vvH/1/jybCwofSrhCrAbTbJVOkmTIIQun/JIO0gRZJxk1X/81DEFR9a5uZNi1gAc9bECZKNyJDdg3OS87TUTcetU7GrWNw/h0mlNmNaGycoAHXyD70Jw/nuCboDouig0h2f5fCscP6ObuV/uv1/tvE+3n+vivShvzXzynTtU863xzf7eZT721//+rURKf2rPNCgdKsU7/01vserWXdcNKt19rxa//NSxAwaE77rF8g4ACKCDuaaWg+CwX0YeKDUWOAsF7oadWOg/Ip60Gj/yoligl/KDUakf6HW+ahE5/Xc1vojHfnnnMj/Qw83+eYxz/nDUi36opvTzn/zf+n/7feh37IrHPvMU4qRuoWGlWhUZZrHCq/uh0a7/s2h3XqQizUiJKCrSxX/81LEGRph7u70S8q2JNUydxC255rePmqJQlV79f92bi3KnF9Yz8VA4g/4kHCEb5VP/UhG/QeRv3K/8oeET+sFgw7FR79QgdwfP7gQBC1YgZve3+Ks4sBg/iMIAgGFaFRVetmNFQRubrdABp74UQB8ngmDctx/M0bgMKR2XvtHTed1Jv/zUMQlGULHAvYTBM7oYSQMx35W/zFaRfzHnfU4p2Rkap5SVdydk2/f//6qZ2TVGZSkq93ZUNBCwiBzEFFBaIVlUjxUaUf//6pkK24BvneXZ7RMAwcWV+zJ9ixy0LQ/ARMKVf3o2mWTEmgBAKffQkzColXEClLM4KNm2EqR5f02DAz/81LENRl5QuMOYwZwQxcupUlDA9yJ0idXDrBGAiOgNkgq4kVOileOW+HUKH663dyW+v///iI6WKo751QlNIt1QskySoYkKVnveInmZmRL1WIe2ajeuE4dxLB8D7OYfije1K3ghgWACHHo7VGYUWU2+5l8OLJIbESSs7XOEYNAJ911Kf/zUMRFGhkazvZ7zBhTyOFTPFo8VFA8Djku97jUelR93Yz//5+1HxV/tCzQTsWw1RX9i4OC7zI1llw1AnY1nlRY8uw/P7z8ohRNRlde/IAY0Zaz//kBJNqfQAK4xknI6yuO31OcIv5iKZv5Gf/IT/9n/Ix0W2tCKZnIkj0EBwgYZyH/81LEURkS2tX0GkS00Vwg7H8kJwRNe7s//HO0jSGGBZVWQ4WBs7C3e80rl1mekGAQ9AHgpc5rWZFrTT//9euVISuj28W+f4Q+BDY7208kLEZiRZFzO01eoDgGBb7Y0PgOKy/U5y/qc7P+Q6EP+k5Abf5gF3nvaMVyQdW7BVA/LHpL///zUsRiGmIa3vR5RWbX9B7yx6qihZtkyTCzdTZsAu35dL/IAQQinR+VpL4DALI1N2f4sBgk0K21HQSIuqUySDqjgBaLqZlIKglxCC2TqTsgwdxbGyFq3qJpb/qEwNq3esq4DRFRrv5yAVM6yDTvMW3CE8YipI99/NP9ikhAgyEIS/P3//NQxG4ZWd7a/ltQ3F74Fhm0oOw3sdD5i4XDN7Om5cEdmibGCBgThcMCbBHCILTRdnomQj2pn7FMWeMFTfESwcguuvemSAUASr+v2AMBAOEF7SXuQwkli9wiW4/EAIAmfOAgGNDAIt6+sd4Ys1UIcHUwAMoHb/vTPONdmphUbjVx1P/zUsR9GinmvspcULh+4ljxvuqhcbiQTp0MUu/55MSB8035L/Mu/z0X///D52T//DmjZNCMrsv1clQ4fF95y/9oRTL+1zSz6dcWEKJP6BsV/8nMRmdy3cG2lSW68eoLdJU9UhFRRA+MDC8FwwrX9NYp7m+jicHUtxt/xFKJhDg3pjwW//NQxIoZG9Le9jhHkd3ljmfQsVsrmd7bgLKo/WgZTf9Xp7aYjMxnp9EyldFkfU3uf38pXei9WZKsXytr/7f+v//9f/L/1an1Yq/6Dlp5ZYaJx2W27CjP3CIZrFKgL0TPvSPNX8cBI/+VGHNz/jqcSVS8MBK3l5AQphkV/92hFz7UvP/zUsSaGSP+yv4LxFzM8iJ/9/vznrVEsRF+RK1n9lsQ3QfYa0Ad3OvGBoDOnWml3Ml2pM5bH+EWZ//+3b+6voWmNaCPOS4HsqnFIEuUd5NyEjjoYwPL7/7w0yTqSBAzdtJI2CCF//41FBex+SLQMcAJ9OnQNhD+lfDjhFfmZu5hDQOB//NSxKsZcwsC/jBGwmeGjRsTn6SGIB7yhqq/jBS+rdclyHI/+/9O709D6GIf6FogkgrUlbjTaRITStcZgLQ9bQ3/VfaEkh/Rb7/+dSJ5RYiWt85mblMJsQYlyrl1a8BXK0yQhx5qwwBA12W53ZSukBKQVYBATTaW9RyWWrwFljRG7P//81DEuxmBatL2eYboy+L1M8etYRrKHKas+pdTdqU6fdYhd9WyVsMjEUl9bCG2WJfsaUstuw/cbju2SB7LY4ATEczM1/7RfVf7ki4eWBAQnAG/SaaCcADHE1uqaOIbEMRVcisiRPcMNdHFKoqkZCNXgAA7KLRq1Z80op8WPUZ8Tfpb//NSxMoskiq+tH4ZbPptjMF3v4gYfq473hGC2tb/GM3s4QYRIVY0PoGSiweNgqFht1b/lTQmBUTku//FrYIhSytuf6qmKUJCKYfxilOMfpV3/pMlSRERKoa8amhQpkopMh41eevGORiSNepXFn5Fo/GpRz1GKsVvRPrVKqj7keWbY6r/81LEjSkz7sL+ekdYqXJktMv9mNO8vtnGkv/bxlGPM/PmQx+mjMMlT0gfleonF4YTVgZiL8pz3WVtag/8KT+fT2mGMtDHRbv4bxhuPKANxV0t+MVPp7deklEEzzQZAuK2+omZAODh4S+FZOmUZthCx/k6Y5P/tzhXCDEuZ/3O+n7/Xf/zUMReI0LauszCR0jl43yZ5M9I9Cyu7luTnpx94Tuf1J5eSW5OfkNru96LxqnAQUk5NKuMF4+oxRWly5h1hiIgW45bcLViZc1jJylqIpaBKOu1mfonRTkzP/CWBWTVLVazaZdVIa72T3F12jEcTwGxdPG0/YTdG8Pk/Dipq+qMAKD/81LERimSutL+Y9NgaDKFTftaULsEU2dyEVjx8hWQ1LfGkMqayNatqiBdlLUKHxPGzAmVYRSV5oleKSKaqhC4iExCiKoA0WPgKZRE06TbIYPQ56TfjRIDSsMktA8jbOlrLF2/MEklpqAazyXnar81v6ALPxpb7LI8tGVnel6YN5cTw//zUMQVGMGatiRiROwEDq9sLjIKlZ7m/EzjQAp+K277xJZ7ckfKHGFHdr1QVa2+iA25URjKAah3qY5CTAgQm5iSEuUdX1rfX9f0/ud/03LPhiKjY4E+KtSQE5RJV6MNB3h9AxZolwaV0bK/+KZ3pOGQd44zrUaxVXs6vR4WmxMnesT/81LEJxm5GrrMG8xUJAIWGB1oZEQY+Q0f/XxmuzDIgDAA8FTYDabLAYD2pYlKgLFRcOjADesJh2WFKFk0ZhisW8l1S3//i6v6z4gG1Qp2pXUahCl2//5lTd3j9jeO8so5RYV5fEobNTwhSljcozS0tm7/a2V7Otc+/VnJZHZx6l8ttf/zUsQ2JUwGzt7AU7GK+VLNX6bDf4czscr17tBEoOToRMgm1Y/X8538v+5L//+jiR///9I/1/mzvc1H6728lkF/8IQ/u1osvP4piNDKtTZ601WaaRoUkScowPiVY6oySpxkRBqYVZQmS0yWXapoB4cRdA1jW8//7s9LejgMg5xdAGcm//NQxBYfWxrapnmQvIlAIBDjVILMnfqJxouDpVaQFiEskZGWeotPqqJQhSjbv9aBhAgQy9b+ERK3SXf/0r5/6/39H+5v554Tv/e/ivd4FJyFDwURFcgz3GAoDwQxGDwPPRJghQbgsryA8DwyiAaChovZAoKViZZW7cdXuQAGqy/W8//zUsQNHDLrCvZ40x9oTDvcDMH7tBhTbkvWtdV1j/52Kq+pRjv/+ZGZzZebkiTK+aODkkMzgdwpmZtMg4Jlt/Pj8mf+aOF7b+Tvf+VUWzDS5VP1jpCQB3CJTJJO0iFYqHUAlJWY7JoikzW2y5i0aTJdzreaTVkqgKQEd5flZ2kuWFZb//NQxBIZ4S7q9mHMrIK1O+jDosB+XP+jpCAHAse2dpcFweQIY+dtqqNXd62du5IiccPnniUiNFp3uZ4ICjek35zrFUBMjULAUShpSxIONq7f39SByUi486E3gFLTzQXBh361ncSNgGMQZGJLqWKY/aQOI3Qf4trN4u5f8duEMEPNxP/zUsQfGUjq3xQb0nAi+83bjhclIhkT01n8YxVchWtYIlhMDQ9wJk3B2kYdWigi4qSTcpr6QaEpENM15aLIUVTizS6XUo1vf8IN///oKPUeK3MHKmeUNYQRVXTKWyLF/Pgsk4akgaz7h+yhHwjCCGRKMR4JfPxZCYCJv6s2YWYUBAdZ//NSxC8ZeSre9MMGUmnGIPWNgK57Zvr4MKMReWDqzopFKIdb0ZhgmEAshBELCgtKkhKzvB1Y/8t1e///rxIEiS5Ddx//xkJGPQ7hn68payAMxHzjUfHNurcfAAza9bCWXH+NWoHxOQH1EE/6kUEAHOxzuv9ldCVP/6KLsUcZ4PnxAnr/81DEPxihqs3qGkSYyhyXD9EIh8ELbkAcQBEH2uvNBcCAgESFBoCR8hWg03f0bkFViopQcgJPK1j2gVz70LHO/70iARrbUIc6fnF5AFwtJaIlrr7WIICICx69xVWs1SrBxQNTYv4Sf6ta2NEShuhYlLBVzqryTSSt0UBoGQkHUPjw//NSxFEZ8W7S9DHQ6FYsHSSpVR6sAq8DXn0zmhKb3bNK/v5Fh5ZQFgNVnAw6KGaSBtfqqwt/tQ0FDJO+QY+CYknH2g2SXGv3kiGOGE4rJn9388RZ+Dycy0c3GJuY9R4HzaxZOskpAPsA0ICchJ1WsG4iywUij3P/O7fSiVPWv7U/6m7/81DEXxkpBsbsS8bMntXWAWdKaHdjcQYcjcjZ01xCziFGzaFquNf4evUSSQDTXUR8y+uv///7WUU4+QzgPhe96fzJiIURAZMLiR96QZBRDD/UxR4kBWu/wWUl/VWIwECppn7DSAcFP0INCr/8aGAff/rVe9qnTQDxuIKUvs7xLLYQ//NSxG8X+RL6/ngNQhEsRRVfCkw2BMi86Nbb61oK1nDEQMBlBZOg///VwmKPFAYDGLMWYhdEvFTdf99ZznGCz/9/oRiKb//St0EBcv//QiVQqf/6q/Z//rfqcwqZv/Ic71Ew4EQ0Csv1KozttTfBHdvYVKs2C1zWDxJma7QHA8j4vVv/81LEhRrL3s7eS0rMnnZh/ETNoaYHxoVuu66Mj/oAAeFipOiK5XUjW1EgUpaEb+ycpwhKUv9GpQiRQett9dfpIOERI37Nv/QBXf6Hg0e/gMJA0Hf4Zov5hTiDBpyWQt1uihIBz7IognV4HMGAQY8ztg2bol61r96/wxQxcCGqGv/I3P/zUMSPGHJe4v4KylyMs2YVAMFZ/ZWZuminipWmKn95okKAqdu4VdBIGlSMFB5FAUtQiKFQDBwHxL7H4E9v3f6S58BHv1BlxWqL3ZQIZy1322bv+9mJcIw4GK0V4qYZ4oap0OWkY/jx/r2fbjNsjpfDriR4X/3LEdwIFsZv82gD9iT/81LEohoRptceK8qwbWc77OIGcqOdqSlZ1doiUhLFuQynAIe7uqy3Sy/IApD171fdCHlEBVDZXs+l3ddTGZXb7ponR3d2//5Df//IIDWMb//xMPBEPPVryTQsCJE1DN7Jg61Seg/2gNYANw3TlVKxB3n0ljQYxfEyLeS9OljNBVk5WP/zUsSvIJv61x5DyriBjWP3YyIjz0Nk5IlP/u7TIAM5ScaqrbU6MQQ23s5FNDYpKMe77R/l/s/LB9NycQCQE2vGBPAgyxAyl7XemSyn3h099PDTP+x7ymA8q4Kkv97uM6l2eNaan/qVKr4P9Zyu5T+GX9/9zD+FRwIC4Ejpqt7LO3hU//NQxKIdAdrG3DPMsLHMK7htkobPOf3upv9IBQIYQ3kiuvPyrmFmC18//+9oMtVX6//6mFhmZv/qI2Gmyqw19aUl5Iw4lpr+nmXhWGiIEQ1li6fREUokY9cutmEChguMaPTpDYvS9PgOCZUlpjUtm5Za3N+5LA4BwdCGP5gJY4CWqv/zUsSjLuQWxtbCGXgvh9kQwTEsGi0D5AKolDqSmX5udktXclo1F4YQIAK9AtM5pylCloaIExlLSZbo79LZ3hj3GaRkI4Ze1mOW88/l2WIGpkJKA8DlWoexWame9rjQDlLqTpJInD7KUukTSoyR2daFb03QEoRVo3S6Bq5gJiTUEkKC//NQxF0rFBKq1C5akGt2dPMhZrQL3TR1qKakRznlPr/QuSpukm7/9ybb7etTkMoUnUv+yAxjxsSyZRutnvMSTC6hfTccRLIoOpJbXRH8OSEscSSX7VrWZj1DiOLVjOpivBCc+tQPh228xp5Tt8/vCfEljR42rLTDHhQf/k3jpW8RL//zUsQlI0QKzv56xTxKfV+3pjvAzN/x1MxCA8APiHv/+X3bEDRUyiv5i6ZJosSx+Jpqr//TJWNx3j0ffP8/FXoG48Ed8sj2e+ECQZEourre9+m+CQHg1IA8nM77hCMQjHI//9xOn/1Kv/9TATf/nBAT//ugZ3zqgbI0+sRAnntWyVXP//NSxA4dQn7S3kvO9GtqI6D4ttdRyDYar/aCRuXSppi9d4xeXGsnInlk+3sb4eRtev2XYUhLZ39ZvW2Mxd8vwmdvA/5pqHCoA+Yabrm1OKDwlnf/VxMTRl07O0eKmI391ZHKu9QKgqe/Kgye/P/Wlzvl/5dXiEKwVFyyMFNfE4MYj9j/81DEDx4Lyur+Ssreyx6wZFqEwmEAUDVd0O/zEoIhPLCFe8febcXG5uZg7HZX//XscQQE6yXeyISueIRDAjnIZFVse+3JWIgJc3qnJcxgoJj/77GMJBEf/8qmGv/9WYSF/////0b//cU/+rMVP/rQWDXpDoVMqmmXQ5SUf8bU2alQ//NSxAsZuj7y9mCQ7g8XxJqdY+qmbFMEFCqCTgte0qOeoCFEEb9XEA5ijN/rgZR440kG5/FelfCI4oYiVz1/wRBZlf//1F2WLn1/N/ZBCBIAoHki56bu+RhBTvru/7/U/8l/6hHwN+otv9jUQQVBOTfkYRCQk1pjzeSAqnG6WtLWsHX/81DEGhlh1uJWM86KmlyJv8KkTY1hAA0SSJv/qKwdg5Itv/UbAoIoOR01r/NRxSEADRa37Ka1SQqB8GvxEe+gcDQd+yW+yIvwCphYVeStZ2T5VT2VL9UmhQzaUSkDWAUv/hqbE33FdNVCd+VNPmhqcKf+B9he/832QlHZfSpAAYBd//NSxCkaGZ7TDlsbBAXBV/6zqi+WCLN1f/TOEAzQW7f+XDpKHS+kGAfyAgDBQ54nP/ss8uh35T8cdRte5i3/iUfh8aaJhYoEGtEdsYp7NClAU5X91pXwlCAOO3GnQ25AoLi7DhY5v/+CDCzRYQQWm//6JNjhaA6Fv//p//5MhRf/8l//81LENhjj/t4mQE2b///8hC//kE//Db/+oofGDoRwqUAXTiUU0yGIxDKFG4Vhu2TF76UsWxZWF0hCSn3GApAgtd3/3U5jp9pG4Z8WQ11UOPgxSqlkKQJN7cf0xG9iKz1QEBI475vJYrIKPlx4DeHXUTLCcYOS4kdPTgcpAZph8Tcgt//zUMRIGfDyzvR6RFjIYPicgfJ5c+CAEdfboEHD2tDNwYrOLXemMuZUzuqVqmmTMUDVa+fl8frEh5kzsKDe0fadfebk/ItKtMXGa+nBIXP7vrkx8k4QjMcmnZk01b3sgMh/PYoCE0Tc9CNZEZbMRifsxCPdKpY7xRSGJwsY6mRAzoP/81LEVRnB6saseYrwEX9W6nYbou92/zV1uxL1blPqAahQjrVf/+xYRHLfFRJdWTU1XN0Ma//IEEc1+2WDggmFHL1wlrWq+MHHBy4qKrSGTENarSUeea3P06kcv/ujhLl5///R/eaDLZEaN39XLssnEZ1I999BKVtPnTSnmV9ncl3K6//zUsRkGatK1hRARc3/nyWsNHWWwsRyVhCAm0OPkCB3UU6qIMQH8yq+EoZaJ5qvjcAuhNWX9guwERqRZpseCSSt3zh6bOQ3H42DRU2ozbgkHY8Tgk/E4BZithVgr1sCuslywB6fd7v/+rFVPFDgF3kHnQMsLLWZFJI4sgxOSohEq9zp//NQxHMZYTbW/lvU5HZPaMAYQbRSWmoqIQZaxM+yRCAoGtpPO1QLCsdpmetBIT26B5/dTDQK3eiiTWHsWVDJ/Lt5ys1E6GfuimDp3Wis9WEqFBTWAbdyCRJqa1Z0//fo8s/VI6wV5YOquCAQh+SzSFCzKtQrqy/u0PUyug8LrzhNGP/zUsSCGhnuxv56SjwZl5SLNZ0fqD2DpweqGWnPYGKLfCC84vdci+K58QrL90sWofvISReur1PSfxDQQB/0AYMHAG5Qxb3s+76VLD2iTFIOMDDsiuxE4XQwVP+wfQmZgvoBiVDTMrvvV0ugojRZjfOx2rR5uv4z12w4ebeXtxf9Dxoj//NQxI8aKg6qKkjFaIePE9ff08WMBYNbseguMdLsuxISI9Wvfr1dvEHppba1U81wS74hm5cMmZpRUwfUtjSt2+v/9fWyNY4rK62IIqtW5H5pAVpgAVExC19d59qFv0u0tolz4dOSToY3xWdoyuFqCripQpcuMdaIw1Rj7OVVHIf8M//zUsSbGnHWtt1MQABxRH7cSMEQlIMaABD1uPOByZ/EMgsQxVyu4J2lMA/rbDbsiWAJIzlmeAY8JqxZfxTT7FpoSlrvFIERwlc86xmWTP34PxbOKSzZ+6xvn+B2+is/g67JiBr7vWDj617b+M6rrF8fNMfH//1TWb/Wtf619/P+97t///NSxKcwC6KNi494AZtuFm271+a11XcH7pTdNRLFvrfE4/+Mrv0qkkkhClAQCEosrfTvTwguAJg5h8QtiQg4WVxRuecds+Cufqh0IYoFwhciKinh4DcQhYJeo1G6JUXgyoWKi7Y44C4OCsieRqLcCaAZU4+vbdjZJJTdY5cFRR5E0n7/81DEXC4a+sYNiHgAaGRo4UO+s59WoUWs6/Q9nmU7OdEVnhq9nVFE8w2YmJtHyzxqvW58ic537QEv/uWBmlKP4+b7+Ka3rlg3nX1f//0/yXHO7676Pm4fUZDCD5xEH3lwEFUDWm/EuQ1VibpBFgaAP2vz82eQFFIr87vQIZf3dPuc//NSxBge2m7K7ctIAFqW56wkRT+x1ODMff/5GZOLXeXfvbz5IufE4hIioZZ8IbX/+LnB8F0ZOGRLdKShn/+oNbjrbOfcv/3MgZipOLczymsf/YtkC9oJIUjUURMz3zTxiCqU/0f5VCnoapXv64z+00oL3LNIcmcABf//l3tRMEHSxL7/81DEEh377t8eWUWlhFDtUw0ORVs+Tnuo1JFP+Jt0f/JsbG5CieOZmv9kouSNnok///1q0wsAoUCf9ClLQwiFARP0DAICAlQzsGF/KxmKVlLMtP/5WIZxF0NuRr7zMQ/rKWtjZtCN3/a3/o77XXw6+IKpDLmjXsAQJy3/Wde81Hg9//NSxA8dUtra9lnHPSmh7VQcGjB/Qa5/8N23yoSw8GN//qFhe891/sjKYIoREFef/+PgCsY57//ypFNZlf+UMLzGYyt+zVOCEQCknQzMY/nDRicIIAwMQgC/9WJMjw8PP//2qY5suf//kzHwADAPn+aPdtVcl3MbdDRgGnwoOlowsK7/81LEDx1i7tMUKs6w7I2kgDywA0fhHAekdlLuaq74p5xALL/9GP/dx0KhCDS6fvR80eHnGAcCWjeptjTjiJqlTyQRnNt+hzOcjkx8cNb/vuhhAgI48z/72VVc9Rw3/zn7GkB4ia87UxwZ+9Q9gb92bB8s5ZyptAiEdGAXM3cxNWmkwP/zUMQPGdqS2xdGKAAmOmxny6NI4UC0XQ8WYWCIgdsaKGDxDFUqF+lyo5WDzuX+zlMooY4dMYy/vrOVg6wkHjf/8yh0pS//1YziIrL//WhRUFbk/Ep3+dLPPfsb9RIuCh4RBV11Cgl7qHh3iGeVZ5dbbbZN7x/4mNc70dtk7ZDV47H/81LEHCFCnzcfj2gC248oGZ9ZfLhqMcDsXC4aBeWJITIvjCKNGL6ZHHqkMIXj5FebvYlBzGxwli6pSjRk2XpD0LzqWsYVnRKTsg3Te7VutmQRQWrdlIXZaZ7dBr6qPVZ1f+vp//5mEgRuc+UKO/Yz7rP/TOLpzrWG8iALovcGMUt2bf/zUMQNGbEu5vfMGAD2iZ7D5NWt7tzyJGTEZNMVrLPEhHYql/kbKF/iv06TQU3+a46AQJkqMO3UUGBxwTMc1YqRStze1J1CaxoDchAxQkKLYQDH7tXQsja5BSxcY4VWkhFs++XoVmqJcmKZAA4BRsyCjUgnK5MgaaQE58VgxACu7n//81LEGxiBQtrGOYYMNWI4VdAikeVUWm5yERJU2cIJYSAIEQJkoYHwO2ZzDs24n2r/Uymq5sIDjhJKkri1PWKeyHwyZ0IAADtuEzSYBUGHvueKJemteWa2wwCUZS01nN9f2+o+aPi/CFoWgu4fb63RSQshZCFzfuq/qVZJUy9RAoxd7v/zUsQvGnKG4vZ6RrTVUgpqmcQRLxmbWF13d3/43f8vOSL+fPNCIiX/mXnmZn3JC78/4x9EsBlG2B1T//rJEtJKj2U4b/Ubqp26Y562HdxtUcqfKkJLutRWF1B8PKZ1sXGordU2Lw1Fr9WkuqnMh3EmdT/+UOh0BQIBBQrP/lKUgGA4//NQxDsaCkbW5jNKfLvX9DGEjCYEDgcJf+YyiJD1/8pdyihjGltbOPsoN9Qa7nO/qurOlkDxdfz11VWtymFsQGS11WzMA+zsMD1bb/ZyRF23eACYAADOB2TEAzQt33PJJuAhh5P91NnCMD01r/21URS517d1YzPYRgWkW/+9FJD3b//zUsRHGbqm0tZgztBjGdaUSfzKN0Mnt0lw+4+BSazHKLaB17Pp+rq5N677lomYUDC3IygUjUHrrvuPj5PFs0oO5c1Nfa2HORKT4OQDgTEVjtqVujmtzYciuNhZbIZx7LulUYOBmdCK7feRZIQIRlP/+r7b3/ciEU53ey9uca21RREX//NSxFYZIqbi7liNjAYZyLF5tMbRIyQFxl35Og3akShgOIMt/QuTIGs6Sy8Y44HiQwPgUWvdBv1QbHDVD9v9DzSJJghFYsLmf+ZwoCKQGMKb/0MUoCAgKAQcjfyuUpSlZHR2f9H+izOVFY2qtMb3lYEHHGfT9wz/U9v+tEd/ApVppYX/81DEZxkCutsOQcUMAxBhOw53GtQ01SxvdOnOATiRk+Fnt7jjTVal+7bf80AEARb4OgGLJgS6UzEYo5NJKSTW6eUXGiRCiBMECosbdHHqhJJa9NZRptX7L/+r////0ewBFgWJD1voJgyFRGQIwiafD7lOeYVnozZjmamQyMRsGq1c//NSxHgaQLrK7VjAANkmikRv585PnClRJK0IqVtbr6x8NsXINJKRo5HTsCsZTNO9UvaIQXO0QG8YzeimPGm9OEDHWoICwaMkq+GHWJLms1zLtqIwUuim1Rlvl+qY+9Q9azd/r5b3PVGS2JX9s6jQY8O1/r/03l4rDzvhzln2yU7HWvf/81DEhS9S/tb/j3gBsla7fb1SbyZnpv53v7+8dnieaPfeqRMa3j+Pe6rifMTeQJ1/0rVzVM4msM5+OvdvfoO/ly7ofOaqzsZ4s0Ig+LY4cm7Q/f8BOHgoYZZR7GayVRlaV/8XT8JURDf2lwiIoqKwOOHFwlOWOgBwnD0PhwvA5guJ//NSxDwZKUbvF8hAAMHAGQJAASj14sEABTHORra+9gHENIsI2CgNCYJGkCU9////9FOW/etFe6ZGzbJV/+xzjR8ujMqiwOmMx5CVsjHDxABIfbjq+42tQFMNjVvHzSJq3RKR2s28PNaSNl5Orkla/+v+W0id3fNW1E6117YiHOcGgaD/81LETRohntLnSFgArkSRJNITOzzv5Y1rvX/8JN0WxpZeInuTRkrZJXJLbXG81VKudSAiI30wJUO/8jPjkrldgCw+mTsSYqomUhNVkDGNMnShhYxHwbh/k7DlhXVipY2NzxDhw+1tkeeOppsOoERfeOL6aBLAwwsTXeC43xa0fdH7g//zUMRaMDP+0leMeAP47PiZ5XUHULNs7+N41jOf90+okOPd/tntXH+oMWFnT7s3+fnFMY19McSJePm9933f//trjNJn2/3/8/vJJ9a+/////fHiQ93vv33fP1ne9/HiSxX2t7r8ffrrGcfWM7ra3+feaXA9HH/3u+s13lztcjbFtA7/81LEDh364yJfimgCvWbQXCwWASlh0HmXCQTmt2L71ozFJI85UkqZGzGSRQTReSaTzUJgXUEWTPoKZBIZkmUZCbDwMhzmzqSOsmtM3RdBTLnR4F9eacnD0bQZSzdmrUgnW2YmRfXarM0/U/V///MkOtvzdpd30nCmRLXFUqc2FP/YJ//zUMQMHNMy+vfIKAI7Qt4IEMBZhNpcIIJxBznRjgpY+y5zurkGhIey22ISdx4oJigkZM5zu1yFKJCJep2O5GcQUYgMdVkap0ZyKw8SMZ3QjOd2Pdkv/ZKLVUN/vby/9P3/9KkOcVIDgvw+40T3Vgqio03kqnq6VtrH0zo2s/3N237/81LEDR1sBwr3WBAD0v0vzPMrMbRiSblamv7yhiIwPOxaOyB0rjmGBzqrgqt1bW5lbaX09alzKWjrmf/09DSiUMZzCqGNotHd6SXt0/qymZXKx0KtnrOtLN////+rc6Tquqr12z9XRpzyMroII1cOeQiNCCI9P+4+ZGooOUOrGihsbf/zUsQNHcLmyMGFWAAsiyo1JCsTc2oamDltxub2fMi4dwgL2qn4OOQsLlI2APxi1z4TmiZWymSCaRWGr2Kw9z5vmOH219XRRcqLtp8JHtrOvi/iNjJTfp2f3yeVO+UIsJRhf/////3Gyv//9ijAUjUf/3ff7LUpoG2lzmdwRHeZLICY//NQxAwc4vbKV4ZAAI5v/5ktnqRjElHipQc0kEhGeHQscNJo8OiSmYqnhj2SzpEIPhifNXEk3RxMKr6/8RVfMm/Dvc/fYsMaorfgX8vXWX49vem+0/+nfdxSukrRtr4b////////MPfcXc53dfs//6XQwH6F2G2zkGIDTUJAIEIhNv/zUsQNG+Lm4jeIUAD0sojGOQEJIMuePy9hIxBifHg3NISDJ0MPIgp2KuHXUfk7TBqAIJ0HwwCaNHJR+f0iJLqhSoVjtH0Y02y6vqr6N0fX3sllpffqzUbm+3NZ3//MfP/9S0p5ddxBwo4x0Vfs/qWvtFmAgATkslt92KEWcX9AdKtj//NQxBMZMQrfH8gwAK1dvlBKIoUCm5Of/mlEqrf//yjt5xGZ/3ElW6QUe5Q1I0gsu5iAoxwBYUgacy6j1tMsHBrcRA1F7VEQa7gZiaJMXTrrIj2+w9s0GKopDubqmr0KdnbKsoMk3OwAWqqHKAQVqW+pnNdkwmXLC1z3rGTGl5AY3v/zUsQjGKjqvvYRhjxcpVlDUCC7oVAQsgKA0ewC0cs6OtG03oDzxdRoiu/MCK1mpakSLcSu340Z1Myy0XbEkb6zoiqBUnBppYiLunRyHuyyiUQp/QH5KFJg1SroAO/wSKERb0viqLLOhQ3Qijb1MiJHK35n74D9VsoZiHjXPI+DksDH//NSxDYYUzq2TBhHWP8eY35AQ79vGjODDF9nPQu5BRW7jIpkZQOrcMqCc1AXagXOAhEmhpA5RspqWXVljzUgAFneIrdfHdikaEYqX3MgsMKnIIDhEXdLhIUzLsScTUgkMucysp2YXORFrPt51e1NW0IQhD03f3Jbq/uSgozEql0vJD7/81DEShmqPrr1RigAffEwHJT4uQEST4AILZ0eo3/q+KHqRI57Sbp1yE0DD/7xm2Znsdjw9C16PyRvLjhdCZQRAdpMtwr1g6nR/0G3l9g7Hhq+5dijhhLpqbTarLPZV/XykalwrXpVkxeP4J1o8RDUiPHSkVy7y5l0e2+r2zjp2Rjz//NSxFgqiv7WX4dgAKpU5BHsOCkDdYa2ZrV5MvgrVbbPoebd+d3KddeTyiJIRlo8PIl0TMHzO58zMzOzk/Hv3memcpPzNrOnFvmHhMEtWpQ48z7UaZwqKvYaOqFllRGq3+sdieg5Lb5ndOT1La12K/W0SEJg9tMLlydaNjjjkToUKGD/81LEIxl6QvJPzDgCVONSs79DDBwwsRFxa96P2qq0RDZpppvmmmqVPJETiZA//9KIrEmf//5UcOaJseMrZJacDX9KLTzvWd3/Eo9R6WDv1QiFRE610pS85CB0AbZDkMhMmcfMZ9G/p6ZHwGAfRlqxzRSsGXJzcwEQ5+uz9rJNGItT///zUMQzGgku8u4TzHL8Rma9OiCoKuBAMapiuJAbCAsYGCI2dFBCklTghl0kIfD6nXPicHz//9ff7+/rLnA6rTbU56qLuEauEpyQnNQSNKcKOV6Mrdh4i6B4356dUp5cL1Y+f76xqqqpxxVJqs9a6HaTGq8CMrOU1/yyi9lXJEWYbmD/81LEPxlCaubmKM00ecq0ZAwHNosWjTJWWYMpzsAoxALiUSudBESiIGtLitVjPt///+p4hkappyAC5AModX2sYhPcTDFtjZPE3sswYOHAzn+hjBxEkwsLQ9PjyYDok1xGfe8kiKZDLuDCiIkBxhdYaQIxUcMAAIEB4HQmEnOiUaEn///zUMRQGVEu7vZIjMqJXer1PDu3b/M3vZSxNduZJu9PsQRqaJdG1scgFy3nVt2CrYwEQYuImbi5KuPr4RR/qZ3VsS0XUMbia9bOEUSWbHva2ZmZjam2l07PrDQVSpaDDiQVWwyoadYFRUgaHBEPhcgj+6o2hFKuj7O3/epVydgq6kL/81LEXxlBHvb2G8yOoMhdh72oVoZBjZRbcyb2pY5NyRj7kbUM4dANdXLr1Ol1nY67RdCgJntoqFZHWgEBFZP9UMoCJIFKz/+WqmN9jI5SwwEBGb5lYrHAy8SDIa9EqWPAUOqJFrQ5WrRCpP9Dv9Z3+WRIwVxKCrk6qozKYpZIIBd+q//zUsRwGZHu1uZgjRpxIcZWKeUdgpEeA/q6le2QDJMJCddKMoo+omhPnicgsBBkeDclLlEnUsuiDBdpiCgoNzUTJ4WshORXJP/Z3KPw5TmaEGOSHMIV4f1OI/5FwrReTGq///////RVvqm4VoYwol20mHoLBasrgxMaUPm4/ciE4iz1//NQxH8Yycbe5npEnBiMBJvVQpYYUDbn/QE7DVVWKArPZgxSRmO/V/REMarFqVrepZn+hnCgC7qrirekoz5841jzgRxVGlRwPiBYYTKBlkcmfSIChdHwwjcGFauEdtdkGWiBAw9pZDkGYEBQo8wtCj+GpD3SzKqnSpW4k8A0E+yAX//zUsSQGhHu4xYwxPQ4SeNaczi+X8dvZ2kdugAwtGSuc/XdqEkJ/JO6E+7Ix0YivT0ruFHB8zvLXmA6s6UwoymSyO6X0ELP//6lAqs1AUgA/2wiV9V2ZACRP//xlhxfNfn5+IMVyfW1XWPZiQ4mJpMkTWP812xL7Te9/bHzB3r/fz/8//NQxJ0Y4fLW7jPEsL1u3LX7+N2xKyLUseDbcX+r5iVqiXa4Y2CPjUinOxWqu9949NxY7BBV7JXMO+KXpPQR79gfFYmM28cIUPmbVt8aAA5LRr5ZK9dsoYs3FlxGqCKNNSFfz/HPJEBo6Yng5LgCpQMWHAWfhkIR+IKJOZAOOBsgDP/zUsSuG5Ju2hdFeAEkAWEi+DGQ4SIpLMkhjRpjmDGgIFmZBSAokjVmQiIo4ciBEQGqyJlgoDJIoGyK1Ve5ePyidIgapNMTyRigbGX/SWggePJlFI6fNi9pL7I0UC9//I8sm5keSQWmgk/WTJqs0LqkUUnS9av//poJLRTOHXNVG55S//NSxLUwi7bTF5igAJ3NV1orqZ2qdaKNIyUqrPchIHIuRQdgq6oGoiPFTsGuqJVHhF1QVUeBoqGhE77vzv/ao8vqeHVhqqJZ7+o8Ioa5Gd/8q4RFjy//PJpMQU1FMy4xMDCqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqr/81DEaA9gAhG3wRACqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq';
let granBuf = null, granNode = null;
let granAn = null, granShake = 0;
function granStop() { granAn = null; if (granNode) { try { granNode.src.stop(); granNode.g.disconnect(); } catch (e) { /* already stopped */ } granNode = null; } }
async function granChat() {
  if (!soundOn) return;
  const c = ac(); if (!c) return;
  try {
    if (!granBuf) granBuf = await c.decodeAudioData(await (await fetch(GRAN_MP3)).arrayBuffer());
    granStop();
    const src = c.createBufferSource(), g = c.createGain(), t = c.currentTime;
    src.buffer = granBuf; src.connect(g); g.connect(c.destination);
    const an = c.createAnalyser(); an.fftSize = 1024; g.connect(an); granAn = { an, buf: new Float32Array(an.fftSize), t0: performance.now() };   // listens to the chatter so the phone can buzz along with it
    g.gain.setValueAtTime(0.9, t); g.gain.setValueAtTime(0.9, t + 3.6); g.gain.linearRampToValueAtTime(0, t + 5.2);   // 5 seconds of chatter, then a fade
    src.start(t, 0, 5.3); granNode = { src, g };
  } catch (e) { /* no sound is fine */ }
}
const sndEnd = () => { tone([520], 0.1, { type: 'triangle' }); tone([390], 0.18, { type: 'triangle', at: 0.11 }); };

function handleKey(id) {
  const isNum = /^[0-9*#]$/.test(id);
  if (isNum && (S.screen === 'dialer' || S.screen === 'home')) sndDial(id);
  const sel = id === 'call' || id === 'ok' || id === '5';
  switch (S.screen) {
    case 'home':
      if (id === '2') { S.sel = (S.sel + 3) % MENU.length; drawScreen(); }
      else if (id === '8') { S.sel = (S.sel + 1) % MENU.length; drawScreen(); }
      else if (sel) {
        if (S.sel === 0) go('dialer');
        else if (S.sel === 1) go('messages');
        else { S.info = S.sel === 2 ? 'settings' : 'about'; go('info'); }
      } else if (isNum) { S.num = id; go('dialer'); }
      break;
    case 'dialer':
      if (isNum) { if (S.num.length < 12) S.num += id; drawScreen(); }
      else if (id === 'end') { if (S.num.length) { S.num = S.num.slice(0, -1); drawScreen(); } else go('home'); }
      else if ((id === 'call' || id === 'ok') && S.num.length) startCall();
      break;
    case 'calling':
      if (id === 'end') endCall();
      break;
    case 'messages':
      if (id === '2') { S.msgSel = (S.msgSel + MESSAGES.length - 1) % MESSAGES.length; drawScreen(); }
      else if (id === '8') { S.msgSel = (S.msgSel + 1) % MESSAGES.length; drawScreen(); }
      else if (sel) go('message');
      else if (id === 'end') go('home');
      break;
    case 'message':
      if (id === 'end') go('messages');
      break;
    case 'info':
      if (id === 'end') go('home');
      break;
  }
}
function press(id) {
  if (!/^[0-9*#]$/.test(id)) sndClick();
  const k = keyObjs.find((o) => o.def.id === id);
  if (k) k.pressT = 1;
  handleKey(id);
}
setInterval(() => { if (S.screen === 'home') drawScreen(); }, 20000);

// ---------- input ----------
const ray = new THREE.Raycaster();
const ptr = new THREE.Vector2();
function setRay(e) {
  const r = renderer.domElement.getBoundingClientRect();
  ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ptr, camera);
}
function pick(e) {
  setRay(e);
  const hit = ray.intersectObjects(keyMeshes, false)[0];
  return hit ? hit.object.userData.keyId : null;
}
// ---- inspect: show one part alone, centred, so it can be turned around and studied ----
let inspecting = null, inspectHidden = [];
function inspectGroups(k) {
  if (k === 'case' || k === 'glue' && !G.glue) return [G.front, G.back];
  return G[k] ? [G[k]] : [];
}
function exitInspect() {
  if (!inspecting) return;
  inspecting = null;
  inspectHidden.forEach(([g, v]) => { g.visible = v; });
  inspectHidden = [];
  if (wireGroup) wireGroup.visible = wiringOn;
  partsBody.querySelectorAll('.prow.insp').forEach((r) => r.classList.remove('insp'));
  document.getElementById('inspectBack').hidden = true;
  document.body.classList.remove('inspecting');
  hintEl.textContent = hintText;
  if (savedInspectView) { camGoal = savedInspectView.pos; tgtGoal = savedInspectView.tgt; camT = performance.now(); savedInspectView = null; }
}
let savedInspectView = null;
function inspectPart(k, title) {
  if (inspecting === k) { exitInspect(); return; }
  const groups = inspectGroups(k).filter(Boolean);
  if (!groups.length) return;
  if (focusedNet) exitFocus();
  if (wiringOn) setWiring(false);
  const wasInspecting = !!inspecting;
  if (wasInspecting) { inspectHidden.forEach(([g, v]) => { g.visible = v; }); inspectHidden = []; }
  else savedInspectView = { pos: camera.position.clone(), tgt: controls.target.clone() };
  inspecting = k;
  parts.forEach((p) => { inspectHidden.push([p.group, p.group.visible]); p.group.visible = groups.includes(p.group); });
  if (wireGroup) wireGroup.visible = false;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  groups.forEach((g) => box.expandByObject(g));
  if (box.isEmpty()) { exitInspect(); return; }
  const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  const dist = Math.max(8, r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.15);
  tgtGoal = c;
  camGoal = c.clone().add(new THREE.Vector3(0.45, 0.35, 1).normalize().multiplyScalar(dist));
  camT = performance.now();
  partsBody.querySelectorAll('.prow').forEach((row) => row.classList.toggle('insp', row.dataset.k === k));
  document.getElementById('inspectBack').hidden = false;
  document.body.classList.add('inspecting');
  hintEl.textContent = (title ? title + ' - ' : '') + 'drag to turn it, scroll to zoom, Esc to see the whole phone';
}
function pickPart(e) {
  setRay(e);
  const meshes = [];
  parts.forEach((p) => p.group.traverse((o) => { if (o.isMesh) meshes.push(o); }));
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  let o = hit.object;
  while (o && !parts.some((p) => p.group === o)) o = o.parent;
  if (!o) return null;
  const k = Object.keys(G).find((key) => G[key] === o);
  return k === 'front' || k === 'back' ? 'case' : k;
}
function showPart(k) {
  partsBody.querySelectorAll('.prow').forEach((r) => r.classList.toggle('hl', !!k && r.dataset.k === k));
  if (!k) return;
  if (partsPanel.hidden) {
    if (wiringOn) setWiring(false);
    partsPanel.hidden = false; btnParts.classList.add('on');
  }
  const first = partsBody.querySelector('.prow.hl');
  if (first) first.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
let down = null;
renderer.domElement.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t;
  down = null;
  if (moved < 6 && dt < 500 && exTarget === 1 && ex > 0.6) {
    showPart(pickPart(e));
  } else if (moved < 6 && dt < 500) {
    const k = pick(e);
    if (k) press(k);
    else { const s = pickScreen(e); if (s) tapScreen(s); }
  }
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.buttons) return;
  renderer.domElement.style.cursor = (pick(e) || pickScreen(e)) ? 'pointer' : 'grab';
});
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
  const map = { Enter: 'call', Escape: 'end', Backspace: 'end', ArrowUp: '2', ArrowDown: '8' };
  const id = map[e.key] || (/^[0-9*#]$/.test(e.key) ? e.key : null);
  if (id) { e.preventDefault(); press(id); }
});


// ---------- UI ----------
const btnExplode = document.getElementById('btnExplode');
const btnSpin = document.getElementById('btnSpin');
const btnParts = document.getElementById('btnParts');
const swatches = document.getElementById('swatches');
const tabsEl = document.getElementById('tabs');
const shapesEl = document.getElementById('shapes');
const SHAPE_COLOUR = { dog: 'brown', cat: 'black', rocket: 'red', castle: 'graphite' };
function chooseShape(k) {
  curShape = k;
  controls.maxDistance = 45 * camScale();
  shapesEl.querySelectorAll('button[data-shape]').forEach((x) => x.classList.toggle('on', x.dataset.shape === k));
  applyShape();
  const want = SHAPE_COLOUR[k];
  if (want) swatches.children[Object.keys(THEMES).indexOf(want)].click();
  setExplode(exTarget === 1);
}
Object.entries(SHAPES).forEach(([k, label]) => {
  const b = document.createElement('button');
  b.textContent = label; b.dataset.shape = k;
  if (k === curShape) b.classList.add('on');
  b.addEventListener('click', () => chooseShape(k));
  shapesEl.appendChild(b);
});
let exTarget = 0, ex = 0, camGoal = null, tgtGoal = null, camT = 0;
function setExplode(on) {
  exTarget = on ? 1 : 0;
  btnExplode.classList.toggle('on', on);
  btnExplode.textContent = on ? 'Put it back' : 'Explode view';
  { const b2 = document.getElementById('btnBlueprint2'); if (b2) b2.hidden = !on; }
  camGoal = (on ? CAM_EXPLODE : CAM_FRONT).clone().multiplyScalar(camScale());
  tgtGoal = new THREE.Vector3(0, 0, 0.3);   // always re-centre the phone, wherever it was dragged or inspected
  camT = performance.now();
}
function setSpin(on) { controls.autoRotate = on; btnSpin.classList.toggle('on', on); }
btnExplode.addEventListener('click', () => setExplode(exTarget === 0));
btnSpin.addEventListener('click', () => setSpin(!controls.autoRotate));
const btnSound = document.getElementById('btnSound');
btnSound.addEventListener('click', () => {
  soundOn = !soundOn;
  btnSound.textContent = soundOn ? 'Sound on' : 'Sound off';
  btnSound.classList.toggle('on', soundOn);
  if (soundOn) sndClick();
});
controls.addEventListener('start', () => { camGoal = null; tgtGoal = null; setSpin(false); });
const wSw = document.getElementById('wSwatches');
Object.entries(THEMES).forEach(([key, t], i) => {
  const b = document.createElement('button');
  b.className = 'sw' + (i === 0 ? ' on' : '');
  b.style.background = t.body;
  b.title = t.name;
  b.setAttribute('aria-label', t.name + ' colour');
  b.addEventListener('click', () => {
    applyTheme(t);
    swatches.querySelectorAll('.sw').forEach((x) => x.classList.remove('on'));
    b.classList.add('on');
    wSw.querySelectorAll('.sw').forEach((x, j) => x.classList.toggle('on', j === i));
  });
  swatches.appendChild(b);
  const b2 = b.cloneNode(false); b2.className = 'sw' + (i === 0 ? ' on' : '');
  b2.addEventListener('click', () => b.click());
  wSw.appendChild(b2);
});

// ---------- parts lists with links (UK prices as found, they will change) ----------
const MODEM = { k: 'modem', n: '4G modem: A7682E (Europe), bare module', p: '$7.89 (~£6)', note: '19.6 x 19.6 x 2.4 mm. A bare chip: it needs your own small adapter board. Texts and data should work. Voice calls are not confirmed: SIMCom\'s page does not say the A7682E does voice, and UK 3G is switched off, so calls need 4G Calling (VoLTE) or the old 2G network, which stays on until 2029 to 2033. Still being tested, so read "Still being tested" at the top of this list before you buy.', l: [['LCSC', 'https://www.lcsc.com/product-detail/C5362858.html'], ['SIMCom', 'https://en.simcom.com/product/A7682E.html']] };
const SHARED_ALL = [
  { k: 'display', n: '2.7in e-paper module for Pico (264x176)', p: '£18.80', note: 'Board 73.5 x 47.0 mm, visible area 57.29 x 38.19 mm. Has 3 buttons of its own. Female headers: the Pico plugs into the back.', l: [['The Pi Hut', 'https://thepihut.com/products/2-7-e-paper-display-module-for-raspberry-pi-pico-264x176'], ['Waveshare wiki', 'https://waveshare.com/wiki/Pico-ePaper-2.7']] },
  MODEM,
  { k: 'case', n: 'Case: front and back shell, 3D printed', note: 'Two printed halves. The front has the screen window, side buttons, sound holes and USB slot; the back is a shell for the parts to sit in.' },
  { k: 'modem', n: '4G / LTE antenna (SMA)', p: '£1.60', l: [['The Pi Hut', 'https://thepihut.com/products/4g-3g-2g-lpwa-high-gain-sma-antenna']] },
  { k: 'bat', n: 'LiPo battery 3.7V 1200mAh', p: '£8', note: '62 x 35 x 5 mm, JST-PH. Often sold out.', l: [['1200mAh', 'https://thepihut.com/products/1200mah-3-7v-lipo-battery'], ['2000mAh', 'https://thepihut.com/products/2000mah-3-7v-lipo-battery']] },
  { k: 'amigo', n: 'LiPo Amigo charger (Pimoroni)', p: '£6', note: '26 x 21 mm, USB-C in, charges at 200 mA (500 mA if you bridge the pads).', l: [['The Pi Hut', 'https://thepihut.com/products/lipo-amigo-lipo-liion-battery-charger']] },
  { k: 'spk', n: 'Speaker, 1in 8 ohm 0.5W', p: '£2', note: '28 mm across, 4.5 mm thick.', l: [['The Pi Hut', 'https://thepihut.com/products/mini-metal-speaker-w-wires-8-ohm-0-5w']] },
  { k: 'mic', n: 'MEMS microphone breakout', p: '$4.95 (~£3.80)', l: [['Adafruit', 'https://www.adafruit.com/product/2716']] },
  { k: 'sw', n: 'Side switches: 1 latching, 2 tactile', p: '~£0.60', note: 'Generic parts: a small latching push switch for power and two 6 mm tactile switches for volume. No link, any generic parts will do.' },
  { k: 'glue', n: 'Level shifter + small parts', p: '~£2', note: 'A 3.3 V to 1.8 V level shifter (a BSS138 breakout will do), an NPN transistor, a Schottky diode, a bulk capacitor, a few resistors, and hook-up wire. No link, any generic parts will do.' },
  { k: 'keys', n: 'Keypad: 15 push buttons (6 x 6 mm tactile switches) + a little perfboard', p: '~£3', note: 'Want to buy a ready-made keypad instead? In the Workshop, open Openings, pick "One big opening" and type the size of your pad. Make the case a bit wider than the pad (a 70 x 77 mm membrane pad needs a case about 80 mm wide). Otherwise: The 15 keycaps are printed with the case: they are at the bottom of the STL download. Each cap has a small stem that goes through a hole in the front and presses a 6 x 6 x 5 mm tactile switch. Solder the switches onto a small piece of perfboard in 5 rows and 3 columns, then stick the board behind the front plate so each switch sits just under its stem. A pack of 20 covers the 15 keys with spares.', l: [['The Pi Hut, 20 pack', 'https://thepihut.com/products/tactile-button-switch-6mm-x-20-pack']] },
];
const isDisplay = (r) => r.n.startsWith('2.7in e-paper');
const isKeypad = (r) => r.n.startsWith('Keypad');
const SHARED = SHARED_ALL.filter((r) => !isDisplay(r) && !isKeypad(r));
const DISPLAY27 = SHARED_ALL.find(isDisplay), KEYPAD = SHARED_ALL.find(isKeypad);
const PICO2 = { k: 'pico', n: 'Raspberry Pi Pico 2 (with headers)', p: '£5.80', note: '51 x 21 mm. Get the version with headers, because the display module plugs onto male headers.', l: [['The Pi Hut', 'https://thepihut.com/products/raspberry-pi-pico-2']] };
const DOCS = {
  cheap: [{ h: 'Funny: Pico 2' }, PICO2, DISPLAY27, ...SHARED, KEYPAD],
  foot: [{ h: 'Foot: Pico 2' }, PICO2, DISPLAY27, ...SHARED, KEYPAD],
  standard: [
    { h: 'Jaw: ESP32-S3' },
    { k: 'pico', n: 'Waveshare ESP32-S3-Pico', p: '£8.20 + £1 headers', note: 'Pico-shaped (about 51 x 21 mm, the page gives no exact size), with Wi-Fi, Bluetooth and 2 MB extra memory. It should plug into the same display module, but I have not confirmed that.', l: [['The Pi Hut', 'https://thepihut.com/products/esp32-s3-microcontroller-2-4-ghz'], ['Waveshare wiki', 'https://waveshare.com/wiki/ESP32-S3-Pico']] },
    DISPLAY27, ...SHARED, KEYPAD,
  ],
  touch: [
    { h: 'Hip: Pico 2 + touch screen' }, PICO2,
    { k: 'display', n: '2.9in touch e-paper module for Pico (296x128)', p: '£24', note: 'Board 82.0 x 38.0 mm, visible area 66.89 x 29.05 mm (the model stands it upright). Capacitive touch, 5 points, on I2C at address 0x48. Plugs onto the Pico like the 2.7in module. It is the only touch e-paper module I found made for the Pico, so this phone has a narrow, tall screen. No keypad: the touch screen replaces it.', l: [['The Pi Hut', 'https://thepihut.com/products/2-9-touchscreen-e-paper-display-module-for-raspberry-pi-pico-296x128-black-white'], ['Waveshare wiki', 'https://waveshare.com/wiki/Pico-CapTouch-ePaper-2.9']] },
    ...SHARED,
  ],
};
DOCS.vellum = [
  { h: 'Back: Inkplate 6PLUS' },
  { k: 'display', n: 'Inkplate 6PLUS: 6in touch e-paper with ESP32 on the board', p: '$169', note: '6 in e-paper, 1024 x 758, 212 PPI, 2-finger touch, front light, ESP32 with Wi-Fi and Bluetooth, USB-C, a lithium charger and battery-voltage sensing built in (Crowd Supply page). The Crowd Supply page gives no board size, so the 10.0 x 13.6 cm outline in the model is my estimate and the screen area is worked out from 6 in at 4:3. Free pins for the modem are not listed either: check the pinout, and note some GPIO come from IO expanders, which will not do for the modem’s serial link. Some retailers have stopped stocking it, so check availability. It replaces both the Pico and the screen module.', l: [['Crowd Supply', 'https://www.crowdsupply.com/soldered/inkplate-6plus']] },
  ...SHARED,
];
DOCS.glossy = [
  { h: 'Skull: Waveshare ESP32-S3 4.3in touch LCD' },
  { k: 'display', n: 'Waveshare ESP32-S3-Touch-LCD-4.3: full colour touch screen with ESP32-S3', p: '$32.99', note: '4.3 in IPS colour LCD, 800 x 480, 65K colours, 5-point capacitive touch, ESP32-S3 with Wi-Fi and Bluetooth, USB-C, battery header with charging, CAN, RS485 and I2C connectors. Board 112.4 x 75.1 mm (Waveshare). The model stands it upright and uses about 95 x 54 mm for the visible area (4.3 in at 16:9, my calculation). It is an LCD, not e-paper, so the battery will not last like the paper phones. It replaces both the Pico and the screen module. The pins GP0, GP1, GP4, GP14, GP15 in the wiring view are placeholders: choose free GPIOs from the board pinout, which I have not checked.', l: [['Waveshare', 'https://www.waveshare.com/product/esp32-s3-touch-lcd-4.3.htm?sku=25948'], ['Waveshare docs', 'https://docs.waveshare.com/ESP32-S3-Touch-LCD-4.3']] },
  ...SHARED,
];
// ---------- the software: what runs each phone ----------
const SOFT_INTRO = 'There is no Android and no Linux in this phone. Its brain is a tiny chip that runs one small program, written by you or copied from us. Switch on and the program starts straight away, like a toy robot following a list of instructions. It does the same few jobs again and again: look at the buttons, tell the modem what to do (call, text), and draw on the screen.';
const PICO_STEPS = ['Install Thonny (thonny.org). It is a free, friendly program for writing Python.',
  'Hold the BOOTSEL button on the Pico, plug it into your computer with USB, then let go. A drive called RPI-RP2 appears.',
  'Download MicroPython for the Pico 2 (micropython.org/download/RPI_PICO2) and drag the .uf2 file onto that drive. The Pico restarts by itself.',
  'In Thonny, click the bottom right corner and choose "MicroPython (Raspberry Pi Pico)".',
  'Open the starter program in Thonny. Choose File, Save as, Raspberry Pi Pico, and name it main.py.',
  'Unplug the phone and plug it back in. The program starts by itself!'];
const SOFT = {
  cheap: { code: STARTER_PICO_KEYPAD, lang: 'MicroPython', steps: PICO_STEPS, l: [['MicroPython for the Pico 2', 'https://micropython.org/download/RPI_PICO2/'], ['Thonny, the free Python editor', 'https://thonny.org'], ['Waveshare screen examples', 'https://waveshare.com/wiki/Pico-ePaper-2.7']], extra: 'The starter program reads the keypad and the volume buttons, builds up a phone number as you press keys, and tells the modem to dial or hang up. It prints what is happening to the computer. Drawing on the e-paper screen is the next step: add Waveshare\u2019s screen driver (link below) and draw your text in the show() function.' },
  standard: { code: STARTER_ESP32, lang: 'MicroPython', steps: ['Install Thonny (thonny.org).', 'Download MicroPython for the ESP32-S3 (micropython.org/download/ESP32_GENERIC_S3) and put it on the board. In Thonny: Tools, Options, Interpreter, ESP32-S3, then "Install or update MicroPython". Your board page says how to put it in flashing mode.', 'Open the starter program and fill in the pin numbers at the top from your board\u2019s pin diagram.', 'Save it on the board as main.py. Unplug and plug back in: it starts by itself.'], l: [['MicroPython for the ESP32-S3', 'https://micropython.org/download/ESP32_GENERIC_S3/'], ['Thonny, the free Python editor', 'https://thonny.org']], extra: 'This board is not a Raspberry Pi Pico, so you choose the pins yourself. The starter program has blanks for them at the top.' },
  touch: { code: STARTER_PICO_TOUCH, lang: 'MicroPython', steps: PICO_STEPS, l: [['MicroPython for the Pico 2', 'https://micropython.org/download/RPI_PICO2/'], ['Thonny, the free Python editor', 'https://thonny.org']], extra: 'The starter program checks the volume buttons and the modem. Drawing on the screen and reading touches comes from Waveshare\u2019s example code for your screen (see the screen part above).' },
  vellum: { lang: 'Arduino or MicroPython', steps: ['Install the Arduino IDE (arduino.cc) and add the Inkplate board and library, following the Inkplate Get Started page.', 'Open one of the Inkplate examples, press Upload, and the example runs on the screen.', 'Change the example little by little until it shows your own words. MicroPython also works: see the same page.'], l: [['Inkplate Get Started', 'https://inkplate.readthedocs.io/en/stable/get-started.html']], extra: 'The Inkplate has its own free code library that already knows how to draw on the screen and read touches, so there is no separate starter file to download.' },
  glossy: { lang: 'Arduino', steps: ['Install the Arduino IDE (arduino.cc).', 'Follow Waveshare\u2019s Arduino page for this board to add its libraries.', 'Open one of Waveshare\u2019s examples, press Upload, then change it to say your own words.'], l: [['Waveshare ESP32-S3-Touch-LCD-4.3 guide', 'https://docs.waveshare.com/ESP32-S3-Touch-LCD-4.3']], extra: 'Waveshare supports this board with Arduino and ESP-IDF, with ready-made examples for the screen and touch, so there is no separate starter file to download.' },
};
SOFT.foot = SOFT.cheap;
Object.keys(DOCS).forEach((id) => {
  const s = SOFT[id]; if (!s) return;
  DOCS[id].push({ h: 'Software' }, { sw: id, n: 'The software: what runs the phone', note: SOFT_INTRO + '\n\n' + s.extra + '\n\nHow to put a program on the phone (' + s.lang + '):\n' + s.steps.map((t, i) => (i + 1) + '. ' + t).join('\n'), l: s.l });
});
// ---------- build it in stages (Funny + Foot) ----------
const STAGES_NOTE = 'Nobody has built this phone yet, so every time below is an estimate. Stop at any stage and you still have something that works, like a treehouse: even with just a floor, you can sit in it.';
const STAGES_KEYPAD = [
  ['Stage 1: brain, screen and keys (about 3 to 4 sessions)', 'Goal: press a key and see it on the screen. Runs on USB power, with no battery and no modem, so nothing can get hot. The Pico is the brain, the screen is the face and the keypad is the fingers.\n1. Push the Pico into the back of the screen module.\n2. Solder the 15 switches onto perfboard in 5 rows and 3 columns, with one wire per row and one per column (8 wires). It works like a street map: the Pico checks each street and avenue in turn to find which crossing you pressed.\n3. Connect the 5 row wires to GP16 to GP20 and the 3 column wires to GP21, GP22 and GP26.\n4. Put MicroPython on the Pico and save the starter program as main.py.\n5. Press a key in Thonny and watch its name appear.\nPassed when every key prints its own name and the screen shows your own words.'],
  ['Stage 2: power and case (about 2 to 3 sessions)', 'Goal: the phone runs on its own battery inside its printed case. A grown-up handles the battery.\n1. Print the case and keycaps from the STL on this site.\n2. Wire the battery to the charger board, with the power switch in the battery wire.\n3. Join the switched power to the Pico VSYS pin through the diode, a one-way door for electricity that stops USB power flowing back into the battery.\n4. Wire the two volume buttons to GP6 and GP7.\n5. Fit the keypad behind the front plate, then plug in USB-C and check the charger light.\nPassed when the phone starts from the battery alone and the keys still work.\nSafety: only charge through the charger board, never touch the battery wires together, and unplug at once if anything gets hot, smells or puffs up.'],
  ['Stage 3: the modem and the first call (about 3 to 5 sessions)', 'Goal: make a real call. This is the hardest stage, so work in pairs and have a grown-up check each wire before power goes on. Before this stage, test that your modem and SIM can make a voice call at all (see Buy in this order).\n1. Power the modem with short, thick wires and a big capacitor right beside it. The modem is like a thirsty guest who needs a whole glass of power at once.\n2. Wire the two serial wires through the level shifter, a translator between two friends who speak at different volumes: Pico GP0 to modem RXD, Pico GP1 from modem TXD.\n3. Wire GP4 through a 1 kilohm resistor to the transistor that presses the modem power key.\n4. Fit the SIM and the antenna. Without the antenna the phone cannot hear the network.\n5. Run the starter program: the modem should answer the AT test with OK.\n6. Connect the speaker and microphone, type a grown-up number and press CALL.\nPassed when someone answers and you can hear each other.\nVoice calls depend on your network: the UK has no 3G now, so calls use 4G Calling (VoLTE) or old 2G. This has not been tested on any phone here yet.'],
  ['Stage 4: finish and show it off (about 1 to 2 sessions)', 'Tuck the wires in flat like a small suitcase, close the case, pick your colour or draw your own shape in the Workshop, and share a photo with #BonePhone. Then start tinkering: the program is just a list of instructions, so change a word, save, replug the phone and watch it change. Ideas: a menu, a call timer, a ringtone you wrote yourself.'],
];
const EARLY = 'Still being tested. These are working plans built from datasheets and shop pages, but nobody has finished one yet, so expect to find things we got wrong. You may well know a better way to make this: if you do, tell us on GitHub (github.com/gunpowderstudios/phone) and we will learn from it. Start with the Funny Bone: it is the nearest to a working phone.';
const EARLY_NOTE = {
  cheap: 'Funny Bone: the one we are testing first. Keypad, screen and brain are well understood. Calls are the open question (see the modem note).',
  foot: 'Foot Bone: same brain, screen, keypad and modem as the Funny Bone, so it follows whatever we learn from it. Build the Funny Bone first if you can.',
  standard: 'Jaw Bone: experimental. It uses a different brain, and its pin numbers are not mapped yet, so the Pico wiring list does not apply. Build the Funny Bone first.',
  touch: 'Hip Bone: nearer to ready (same Pico brain as the Funny Bone) but the touch screen is untested here. Build the Funny Bone first.',
  vellum: 'Back Bone: experimental. A big 6in screen board (Inkplate) with its own libraries, no starter program yet. Build the Funny Bone first.',
  glossy: 'Skull: experimental. A colour touch screen board with its own software, no starter program yet. Build the Funny Bone first.',
};
Object.keys(DOCS).forEach((id) => {
  DOCS[id].unshift({ h: 'Still being tested' }, { pl: true, n: 'Early days', note: EARLY + '\n' + (EARLY_NOTE[id] || '') });
});
const BUY_ORDER = [
  ['1. Brain, screen and keys (about £30)', 'The Pico 2, the e-paper screen and the keypad parts. These are the safest buys and a good test of your soldering. Even if you stop here you have a working gadget.'],
  ['2. Test a modem before you buy the rest', 'Calls are the biggest unknown. Get a ready-made 4G modem board that lists voice or VoLTE support, put your own SIM in it, and check it can make and receive a voice call on your network before you build around it. If it cannot, you have saved yourself the case, battery and speaker.'],
  ['3. Battery, charger, speaker and microphone', 'Only once calls work. A grown-up handles the battery.'],
];
['cheap', 'foot'].forEach((id) => {
  DOCS[id].push({ h: 'Buy in this order' }, ...BUY_ORDER.map(([n, note]) => ({ pl: true, n, note })));
});
['cheap', 'foot'].forEach((id) => {
  DOCS[id].push({ h: 'Build it in stages' }, { pl: true, n: 'How the build is split up', note: STAGES_NOTE });
  STAGES_KEYPAD.forEach(([n, note]) => DOCS[id].push({ pl: true, n, note }));
});
function downloadStarter(id) {
  const s = SOFT[id]; if (!s || !s.code) return;
  saveFile(new Blob([s.code], { type: 'text/x-python' }), 'main.py');
}
const partsPanel = document.getElementById('partsPanel');
const partsBody = document.getElementById('partsBody');
function renderDoc() {
  partsBody.textContent = '';
  DOCS[CUR.id].forEach((r) => {
    if (r.h) { const h = document.createElement('h3'); h.textContent = r.h; partsBody.appendChild(h); return; }
    const row = document.createElement('div'); row.className = 'prow' + (r.sw || r.pl ? ' sw' : ''); if (r.k) row.dataset.k = r.k;
    if (r.k && inspectGroups(r.k).some(Boolean)) {
      row.classList.add('clickable');
      row.addEventListener('click', (ev) => { if (ev.target.closest('a')) return; inspectPart(r.k, r.n); });
    }
    const top = document.createElement('div'); top.className = 'ptop';
    const n = document.createElement('span'); n.textContent = r.n;
    { const nk = partNick(r.n); if (nk) { const s = document.createElement('em'); s.className = 'nick'; s.textContent = ' (' + nk + ')'; n.append(s); } }
    top.append(n);
    if (SHOW_COSTS && r.p) { const p = document.createElement('b'); p.textContent = r.p; top.append(p); }
    row.appendChild(top);
    if (r.note) { const t = document.createElement('p'); t.textContent = r.note; row.appendChild(t); }
    if (r.sw && SOFT[r.sw] && SOFT[r.sw].code) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'swdl'; b.textContent = 'Download the starter program (main.py)';
      b.addEventListener('click', () => downloadStarter(r.sw)); row.appendChild(b);
    }
    if (r.l) {
      const ls = document.createElement('div'); ls.className = 'plinks';
      r.l.forEach(([t, u]) => {
        const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; a.textContent = t + ' ↗';
        ls.appendChild(a);
      });
      row.appendChild(ls);
    }
    partsBody.appendChild(row);
  });
}
btnParts.addEventListener('click', () => {
  const open = partsPanel.hidden;
  if (open && typeof wiringOn !== 'undefined' && wiringOn) setWiring(false);
  if (open) closeWorkshop();
  partsPanel.hidden = !open;
  btnParts.classList.toggle('on', open);
});
document.getElementById('partsClose').addEventListener('click', () => {
  partsPanel.hidden = true; btnParts.classList.remove('on');
});

// ---------- exploded-view labels + totals ----------
const labelsEl = document.getElementById('labels');
const money = (n) => POUND + (n % 1 ? n.toFixed(2) : n.toFixed(0));
let labelEls = [];
function buildLabels() {
  labelsEl.textContent = '';
  labelEls = parts.filter((p) => p.label).map((p) => {
    const d = document.createElement('div');
    d.className = 'lab';
    const name = document.createElement('span');
    name.textContent = p.label;
    d.append(name);
    if (SHOW_COSTS) {
      const cost = document.createElement('b');
      cost.className = 'cost';
      cost.textContent = '~' + money(p.cost);
      d.append(cost);
    }
    labelsEl.appendChild(d);
    return { p, d };
  });
}
const totalEl = document.getElementById('total');
function refreshTotals() {
  document.getElementById('totalAmt').textContent = '~' + POUND + baseTotal();
  totalEl.style.display = SHOW_COSTS ? '' : 'none';
  Object.values(PHONES).forEach((c) => { if (c.tabCost && c === CUR) {} });
}
const tabCosts = {};
Object.values(PHONES).forEach((c) => {
  const b = document.createElement('button');
  b.className = 'tab';
  b.dataset.id = c.id;
  b.innerHTML = '<span></span><i></i>';
  b.firstChild.textContent = c.tab;
  b.title = c.id === 'build' ? 'Build your own phone' : ({ cheap: 'The Funny Bone', standard: 'The Jaw Bone', touch: 'The Hip Bone', foot: 'The Foot Bone', vellum: 'The Back Bone', glossy: 'The Skull' }[c.id] || c.tab);
  b.setAttribute('aria-label', b.title);
  b.addEventListener('click', () => switchPhone(c.id));
  tabsEl.appendChild(b);
});

// ---------- what each phone is, in a few lines (written from the parts in the model) ----------
const MODEM_LINE = ['Calls', 'A7682E 4G modem for texts and data. Voice calls are still being tested.'];
const NO_LINUX = 'Your own programs (MicroPython or C), not Linux.';
const SALES = {
  cheap: { name: 'The Funny Bone', tag: 'Simple and cheap: a paper-style screen and real buttons. The cheap-as-chips starter!', lines: [
    ['Screen', '2.7in e-paper. It only uses power when the picture changes.'],
    ['Keys', '15-key keypad, plus side buttons for power and volume.'],
    ['Brain', 'Pico 2 microcontroller. ' + NO_LINUX + ' No Wi-Fi.'], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. About 6 × 13 cm.']] },
  foot: { name: 'The Foot Bone', tag: 'The squarest bone in your body, as a phone: screen on the left, keypad on the right. A Kubrick 70\'s style Sci-fi block.', lines: [
    ['Screen', '2.7in e-paper. It only uses power when the picture changes.'],
    ['Keys', '15-key keypad on the right, plus side buttons for power and volume.'],
    ['Brain', 'Pico 2 microcontroller. ' + NO_LINUX + ' No Wi-Fi.'], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. A square case, about 9.4 × 9.4 cm.']] },
  standard: { name: 'The Jaw Bone', tag: 'A paper-style screen and real buttons, plus Wi-Fi, Bluetooth and more memory. Your jaw will get tired after all this chatting!', lines: [
    ['Screen', '2.7in e-paper. It only uses power when the picture changes.'],
    ['Keys', '15-key keypad, plus side buttons for power and volume.'],
    ['Brain', 'ESP32-S3-Pico with Wi-Fi and Bluetooth. ' + NO_LINUX], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. About 6 × 13 cm.']] },
  touch: { name: 'The Hip Bone', tag: 'A touch screen instead of a keypad. A slim HIP-OP of an operation.', lines: [
    ['Screen', '2.9in touch e-paper, narrow and tall, with an on-screen keyboard.'],
    ['Keys', 'Side buttons for power and volume. No keypad.'],
    ['Brain', 'Pico 2 microcontroller. ' + NO_LINUX + ' No Wi-Fi.'], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. About 6 × 14 cm.']] },
  vellum: { name: 'The Back Bone', tag: 'The big one: a 6 inch paper touch screen. Large and clunky, the heavy-weight option.', lines: [
    ['Screen', '6in touch e-paper (1024 × 758) with a front light.'],
    ['Brain', 'Inkplate 6PLUS: ESP32 with Wi-Fi and Bluetooth, on the screen board. ' + NO_LINUX], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. About 11 × 18 cm, more e-reader than pocket phone (board size is an estimate).']] },
  glossy: { name: 'The Skull', tag: 'Full colour touch screen, the nearest to a smartphone. Does the JOBS the others cannot.', lines: [
    ['Screen', '4.3in colour LCD (800 × 480), 5-point touch.'],
    ['Brain', 'Waveshare ESP32-S3 with Wi-Fi and Bluetooth, on the screen board. ' + NO_LINUX], MODEM_LINE,
    ['Power', '1200 mAh battery, USB-C. An LCD drinks power, so expect shorter battery life. About 8.2 × 16 cm.']] },
};
const phoneCard = document.getElementById('phoneCard');
const strapEl = document.getElementById('strap');
function placeStrap(){
  if (!strapEl) return;
  let b = phoneCard.getBoundingClientRect().bottom;
  const hc = document.getElementById('helpCard');
  if (hc && !hc.hidden && getComputedStyle(hc).display !== 'none') b = Math.max(b, hc.getBoundingClientRect().bottom);
  const top = b + 18;
  strapEl.style.top = top + 'px';
  strapEl.style.visibility = (top + strapEl.offsetHeight > innerHeight - 110) ? 'hidden' : 'visible';
}
try { new ResizeObserver(placeStrap).observe(phoneCard); } catch(e) {}
addEventListener('resize', placeStrap);
const PARTS = {
  cheap: ['2.7in paper-style (e-ink) screen', '15-key keypad', 'Raspberry Pi Pico 2 (the brain)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed case, about 6 \u00d7 13 cm'],
  foot: ['2.7in paper-style (e-ink) screen', '15-key keypad', 'Raspberry Pi Pico 2 (the brain)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed square case, about 9.4 \u00d7 9.4 cm'],
  standard: ['2.7in paper-style (e-ink) screen', '15-key keypad', 'ESP32-S3 Pico (the brain, with Wi-Fi and Bluetooth)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed case, about 6 \u00d7 13 cm'],
  touch: ['2.9in touch paper-style (e-ink) screen', 'Raspberry Pi Pico 2 (the brain)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed case, about 6 \u00d7 14 cm'],
  vellum: ['6in touch paper-style (e-ink) screen with a front light', 'Inkplate 6PLUS board (screen and brain in one, with Wi-Fi and Bluetooth)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed case, about 11 \u00d7 18 cm'],
  glossy: ['4.3in colour touch screen', 'Waveshare ESP32-S3 board (screen and brain in one, with Wi-Fi and Bluetooth)', '4G modem for texts and (network permitting) calls', 'Speaker and microphone', '1200 mAh battery with USB-C charging', 'Side buttons for power and volume', '3D printed case, about 8.2 \u00d7 16 cm'],
};
function renderPhoneCard(id) {
  document.body.classList.toggle('buildmode', id === 'build');
  phoneCard.classList.toggle('build', id === 'build');
  if (id === 'build') { renderBuildCard(); return; }
  const d = SALES[id]; if (!d) { phoneCard.hidden = true; return; }
  const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  phoneCard.innerHTML = `<h3>${esc(d.name)}</h3><p class="ptag">${esc(d.tag)}</p><h4>What's inside</h4><ul>` +
    (PARTS[id] || []).map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
  const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'cardbp'; cb.textContent = 'Download the blueprint (PDF)';
  cb.addEventListener('click', () => runBlueprint(cb));
  phoneCard.appendChild(cb);
  phoneCard.hidden = false;
}


// ---------- SEO for each model: its own title, description and shareable link (#funny-bone etc.) ----------
const SEO = {
  cheap: ['funny-bone', 'The Funny Bone: a cheap 3D printed e-ink phone with a keypad', 'The Funny Bone is the cheapest Bone Phone: a Raspberry Pi Pico 2, a 2.7in paper-style e-ink screen, a 15-key keypad and a 4G modem in a 3D printed case you build at home.'],
  foot: ['foot', 'The Foot Bone: a square 3D printed e-ink phone with a keypad', 'The Foot Bone is a square open-source DIY phone with a 2.7in e-ink screen, a keypad on the right, a Raspberry Pi Pico 2 brain and a 4G modem, in a 70s-style 3D printed case you build at home.'],
  standard: ['jaw-bone', 'The Jaw Bone: 3D printed e-ink phone with Wi-Fi and Bluetooth', 'The Jaw Bone is an open-source DIY phone with an ESP32-S3 brain (Wi-Fi, Bluetooth, more memory), a 2.7in e-ink screen, a keypad and a 4G modem, in a 3D printed case.'],
  touch: ['hip-bone', 'The Hip Bone: 3D printed e-ink touch screen phone', 'The Hip Bone is a build-it-yourself phone with a 2.9in touch e-ink screen and an on-screen keyboard, a Raspberry Pi Pico 2 brain and a 4G modem, in a 3D printed case.'],
  vellum: ['back-bone', 'The Back Bone: DIY phone with a 6 inch e-ink touch screen', 'The Back Bone is an open-source e-reader-sized phone: a 6in touch e-paper Inkplate 6PLUS with ESP32, 4G modem and a 3D printed case you print at home.'],
  glossy: ['skull', 'The Skull: DIY 3D printed colour touch screen phone', 'The Skull is a build-it-yourself smartphone-style phone: a 4.3in full colour touch screen on an ESP32-S3 board with a 4G modem, in a thin 3D printed case.'],
  build: ['build-your-own', 'Build your own phone: pick the case, screen, brain and parts', 'Design your own open-source phone: choose a case size, a paper or colour touch screen, a brain, modem, battery and more, and see which functions your build can do.'],
};
const BASE_TITLE = document.title;
function setSEO(id) {
  const s = SEO[id]; if (!s) return;
  document.title = s[1] + ' | The Bone Phone';
  const set = (sel, v) => { const m = document.querySelector(sel); if (m) m.setAttribute('content', v); };
  set('meta[name="description"]', s[2]); set('meta[property="og:title"]', s[1] + ' | The Bone Phone'); set('meta[property="og:description"]', s[2]);
  set('meta[name="twitter:title"]', s[1] + ' | The Bone Phone'); set('meta[name="twitter:description"]', s[2]);
  try { history.replaceState(null, '', '#' + s[0]); } catch (e) { /* ignore */ }
}
// a plain-text list of every model for search engines and screen readers
{
  const sec = document.createElement('section');
  sec.setAttribute('aria-label', 'The Bone Phone models');
  sec.style.cssText = 'position:absolute;left:-9999px;top:0;width:1px;height:1px;overflow:hidden';
  { const im = document.createElement('img'); im.src = '/bone-phone.png'; im.alt = 'The Bone Phone: a yellow 3D printed e-ink phone with a 2.7 inch screen and a 15 key keypad'; im.width = 600; im.height = 600; sec.appendChild(im); }
  Object.values(SEO).forEach(([slug, t, d]) => { const h = document.createElement('h2'); h.textContent = t; const p = document.createElement('p'); p.textContent = d; sec.append(h, p); });
  document.body.appendChild(sec);
}
function switchPhone(id) {
  setSEO(id);
  if (typeof exitFocus === 'function' && focusedNet) { focusedNet = null; savedView = null; hintEl.textContent = hintText; }
  const cfg = PHONES[id];
  buildPhone(cfg);
  if (window.__wRedraw) window.__wRedraw();
  renderPhoneCard(id);
  buildWirePanel();
  { const idx = Object.keys(THEMES).indexOf(cfg.theme); if (swatches.children[idx]) swatches.children[idx].click(); }
  tabsEl.querySelectorAll('.tab').forEach((t) => t.classList.toggle('on', t.dataset.id === id));
  { const on = tabsEl.querySelector('.tab.on'); if (on && on.scrollIntoView) on.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }
  // the fun case shapes are drawn for the Funny phone, so only it gets the shape row; every phone keeps the "Design your own" link
  if (id !== 'cheap' && curShape !== 'classic') chooseShape('classic');
  shapesEl.classList.toggle('solo', id !== 'cheap');
  { const dl = shapesEl.querySelector('.lnk'); if (dl) dl.textContent = id === 'cheap' ? 'Design your own →' : 'Design your own shape →'; }
  renderDoc();
  document.getElementById('blurb').textContent = cfg.blurb;
  setExplode(typeof wiringOn !== 'undefined' && wiringOn);
  camera.position.copy(CAM_FRONT).multiplyScalar(camScale());
  controls.maxDistance = 45 * camScale();
  resize();
}

// ---------- the Build tab: drag parts in, watch the list of things your phone can do tick off ----------
function bDocs() {
  const rows = [{ h: 'Your build' }];
  const base = (k) => DOCS[k];
  if (B.screen === 'e27') rows.push(DISPLAY27);
  if (B.screen === 'e29') rows.push(base('touch').find((r) => r.k === 'display'));
  if (B.screen === 'e6') rows.push(base('vellum').find((r) => r.k === 'display'));
  if (B.screen === 'lcd') rows.push(base('glossy').find((r) => r.k === 'display'));
  if (B.screen === 'lcd5') rows.push({ k: 'display', n: 'Waveshare ESP32-S3-Touch-LCD-5: 5in colour touch screen with ESP32-S3', p: '$31.99 to $39.99', note: 'Board 127.7 x 87.45 mm (Waveshare). 800 x 480, or 1024 x 600 on the B version. 5-point touch is only on the Touch versions. Wi-Fi, Bluetooth and a lithium battery header with charger on board. The picture area and glass sizes in the model are estimates for a standard 5in panel, so check the drawing before you print.', l: [['Waveshare', 'https://www.waveshare.com/esp32-s3-touch-lcd-5.htm']] });
  if (B.brain === 'pico') rows.push(PICO2);
  if (B.brain === 'esp') rows.push(base('standard').find((r) => r.k === 'pico'));
  SHARED_ALL.forEach((r) => {
    if (isDisplay(r) || isKeypad(r)) return;
    const on = { case: true, modem: B.modem, bat: B.battery, amigo: B.battery, spk: B.audio, mic: B.audio, sw: B.buttons, glue: B.glue }[r.k];
    if (on) rows.push(r);
  });
  if (B.keypad) rows.push(KEYPAD);
  if (rows.length === 1) rows.push({ n: 'Nothing yet', note: 'Drag a screen, a brain or any other part onto the phone and the parts list fills in.' });
  return rows;
}

// turn a set of wishes into a complete build (screen, brain and the rest)
function bSolve(wants) {
  const has = (k) => wants.includes(k), o = B0();
  o.wants = wants.slice();
  if (!wants.length) return o;
  const colour = has('video') || (has('games') && !has('longlife'));
  let screen;
  if (colour) screen = has('big') ? 'lcd5' : 'lcd';
  else if (has('big') || has('books')) screen = 'e6';
  else if (has('touch')) screen = 'e29';
  else screen = 'e27';
  o.screen = screen;
  if (screen === 'e27' || screen === 'e29') o.brain = has('wifi') ? 'esp' : 'pico';
  o.keypad = screen === 'e27';
  if (has('text') || has('calls')) { o.modem = true; o.glue = true; }
  if (has('calls') || has('music') || has('video')) o.audio = true;
  o.battery = true; o.buttons = true;
  o.caseW = (B_CASES.find((c) => c[0] >= B_SCREENS[screen].minW) || B_CASES[0])[0];
  return o;
}
// does the build as it stands do what was asked? Returns [ok, what is missing]
function bWishCheck(id) {
  const integ = bIntegrated(), touch = bTouch();
  const brain = integ ? !!B.screen : !!B.brain, wifi = integ ? !!B.screen : B.brain === 'esp';
  const colour = B.screen === 'lcd' || B.screen === 'lcd5', paper = ['e27', 'e29', 'e6'].includes(B.screen);
  const list = (pairs) => pairs.filter(([ok]) => !ok).map(([, t]) => t).join(', ');
  const texts = [[B.modem, '4G modem'], [B.glue, 'small parts board'], [brain, 'a brain'], [B.battery, 'battery']];
  const textsOk = texts.every(([ok]) => ok);
  switch (id) {
    case 'text': return [textsOk, list(texts)];
    case 'calls': { const m = list(texts.concat([[B.audio, 'speaker and mic']])); return [!m, m]; }
    case 'wifi': return [wifi, 'an ESP32 brain, or a screen with a brain built in'];
    case 'video': { const m = list([[colour, 'a colour screen'], [wifi, 'Wi-Fi'], [B.audio, 'speaker and mic']]); return [!m, m]; }
    case 'music': { const m = list([[brain, 'a brain'], [B.audio, 'speaker and mic']]); return [!m, m]; }
    case 'games': { const m = list([[brain, 'a brain'], [!!B.screen, 'a screen']]); return [!m, m]; }
    case 'books': return [B.screen === 'e6', 'the 6in paper screen'];
    case 'big': return [B.screen === 'e6' || B.screen === 'lcd5', 'the 6in paper or 5in colour screen'];
    case 'keys': return [!!B.keypad, 'the 2.7in screen and keypad'];
    case 'touch': return [touch, 'a touch screen'];
    case 'longlife': { const m = list([[paper, 'a paper screen'], [B.battery, 'the battery']]); return [!m, m]; }
    default: return [true, ''];
  }
}
function bFunctions() {
  const integ = bIntegrated(), touch = bTouch();
  const brain = integ ? !!B.screen : !!B.brain;
  const wifi = integ ? !!B.screen : B.brain === 'esp';
  const miss = (pairs) => pairs.filter(([ok]) => !ok).map(([, t]) => t).join(', ');
  const text = [[B.modem, '4G modem'], [B.glue, 'small parts board'], [brain, 'a brain'], [B.battery, 'battery']];
  const texts = text.every(([ok]) => ok);
  return [
    { ok: !!B.screen, t: 'Shows text and pictures', need: 'a screen' },
    { ok: B.keypad || touch, t: touch ? 'Touch to type and tap' : 'Type with a keypad', need: 'a keypad, or a touch screen' },
    { ok: brain, t: 'Runs your own programs', need: 'a brain (Pico 2 or ESP32-S3), or a screen with one built in' },
    { ok: wifi, t: 'Wi-Fi and Bluetooth', need: 'an ESP32 brain. The Pico has none' },
    { ok: B.battery, t: 'Battery and USB-C charging', need: 'the battery and charger' },
    { ok: B.buttons, t: 'Power and volume buttons', need: 'the side buttons' },
    { ok: texts, t: 'Texts and data over 4G', need: miss(text) },
    { ok: texts && B.audio, t: 'Voice calls', need: texts ? 'the speaker and mic' : (miss(text) + (B.audio ? '' : ', speaker and mic')) },
  ];
}
const B_PRESETS = [
  ['Empty case', {}],
  ['Funny', { screen: 'e27', brain: 'pico', keypad: true, modem: true, glue: true, audio: true, battery: true, buttons: true, caseW: 6.0 }],
  ['Jaw', { screen: 'e27', brain: 'esp', keypad: true, modem: true, glue: true, audio: true, battery: true, buttons: true, caseW: 6.0 }],
  ['Hip', { screen: 'e29', brain: 'pico', modem: true, glue: true, audio: true, battery: true, buttons: true, caseW: 6.0 }],
  ['Back', { screen: 'e6', modem: true, glue: true, audio: true, battery: true, buttons: true, caseW: 11.2 }],
  ['Skull', { screen: 'lcd', modem: true, glue: true, audio: true, battery: true, buttons: true, caseW: 8.2 }],
];
function bChange(fn) {
  fn(B); bNormalise();
  try { localStorage.setItem(BKEY, JSON.stringify({ ...B, v: B_VERSION })); } catch (e) { /* ignore */ }
  rebuildBuild();
}
function bDrop(data) {   // "slot=value"
  const [slot, v] = data.split('=');
  if (slot === 'caseW') bChange((b) => { b.caseW = +v; });
  else if (slot === 'screen' || slot === 'brain') bChange((b) => { b[slot] = v; });
  else if (slot in B) bChange((b) => { b[slot] = true; });
}
function rebuildBuild() {
  const pw = W, ph = H;
  const cfg = makeBuildCfg();
  Object.keys(PHONES.build).forEach((k) => delete PHONES.build[k]);
  Object.assign(PHONES.build, cfg);
  buildPhone(PHONES.build);
  if (window.__wRedraw) window.__wRedraw();
  DOCS.build = bDocs();
  renderPhoneCard('build');
  buildWirePanel();
  renderDoc();
  document.getElementById('blurb').textContent = cfg.blurb;
  setExplode(exTarget > 0.5 || (typeof wiringOn !== 'undefined' && wiringOn));
  if (pw !== W || ph !== H) { camera.position.copy(exTarget ? CAM_EXPLODE : CAM_FRONT).multiplyScalar(camScale()); controls.maxDistance = 45 * camScale(); resize(); }
}
function renderBuildCard() {
  const el = phoneCard;
  el.textContent = '';
  const add = (tag, cls, text, parent) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; (parent || el).appendChild(d); return d; };
  add('h3', '', 'Build your own');
  add('p', 'ptag', 'Drag a part onto the phone, or just tap it. Tap it again to take it out.');
  if (bNote) add('p', 'bnote', bNote);
  const chip = (parent, slot, val, label, sub, on, disabled) => {
    const c = add('button', 'bchip' + (on ? ' on' : '') + (disabled ? ' dis' : ''), null, parent);
    c.type = 'button';
    add('span', 'bt', label, c);
    c.title = disabled || sub || '';
    if (disabled) return c;
    c.draggable = true;
    c.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', 'bone:' + slot + '=' + val); e.dataTransfer.effectAllowed = 'copy'; document.body.classList.add('bdrag'); });
    c.addEventListener('dragend', () => document.body.classList.remove('bdrag'));
    c.addEventListener('click', () => {
      if (slot === 'caseW') bChange((b) => { b.caseW = +val; });
      else if (slot === 'screen' || slot === 'brain') bChange((b) => { b[slot] = on ? null : val; });
      else bChange((b) => { b[slot] = !on; });
    });
    return c;
  };
  add('h4', '', 'What do you want it to do?');
  add('p', 'bhint', 'Tick what you want and the parts pick themselves. You can still change any part below.');
  const wl = add('div', 'bwants');
  B_WISHES.forEach(([id, label, sub]) => {
    const on = B.wants.includes(id), [ok, need] = bWishCheck(id);
    const lab = add('label', 'bwant' + (on ? ' on' : ''), null, wl);
    const cb = add('input', '', null, lab); cb.type = 'checkbox'; cb.checked = on;
    const tx = add('span', 'bwt', null, lab);
    add('span', '', label, tx);
    add('small', on && !ok ? 'miss' : '', on ? (ok ? '✓ ' + sub : 'needs ' + need) : sub, tx);
    cb.addEventListener('change', () => {
      const set = new Set(B.wants); if (cb.checked) set.add(id); else set.delete(id);
      const arr = B_WISHES.map((w) => w[0]).filter((k) => set.has(k));
      if (!arr.length) bChange((b) => { b.wants = []; });
      else bChange((b) => { Object.assign(b, bSolve(arr)); });
    });
  });
  const group = (title) => { add('h4', '', title); return add('div', 'bgroup'); };
  let g = group('Case');
  B_CASES.forEach(([w, n, s]) => chip(g, 'caseW', w, n, s, B.caseW === w));
  g = group('Screen');
  Object.entries(B_SCREENS).forEach(([k, s]) => chip(g, 'screen', k, s.name, s.sub, B.screen === k));
  g = group('Brain');
  const why = bIntegrated() ? 'Built into that screen' : '';
  chip(g, 'brain', 'pico', 'Raspberry Pi Pico 2', 'cheap, no Wi-Fi', B.brain === 'pico', why);
  chip(g, 'brain', 'esp', 'ESP32-S3 Pico', 'Wi-Fi and Bluetooth', B.brain === 'esp', why);
  g = group('Everything else');
  chip(g, 'keypad', 1, '15-key keypad', 'for the 2.7in screen', B.keypad, bTouch() ? 'Touch screen has no keypad' : '');
  chip(g, 'modem', 1, '4G modem', 'calls, texts, data', B.modem);
  chip(g, 'glue', 1, 'Small parts board', 'level shifter, diode', B.glue);
  chip(g, 'audio', 1, 'Speaker and mic', 'sound for calls', B.audio);
  chip(g, 'battery', 1, 'Battery and charger', '1200 mAh, USB-C', B.battery);
  chip(g, 'buttons', 1, 'Side buttons', 'power and volume', B.buttons);
  const fns = bFunctions();
  const done = fns.filter((f) => f.ok).length;
  add('h4', 'bh', 'What it can do (' + done + ' of ' + fns.length + ')');
  const ul = add('ul', 'bfn');
  fns.forEach((f) => {
    const li = add('li', f.ok ? 'ok' : '', null, ul);
    add('span', 'tick', f.ok ? '✓' : '', li);
    add('span', '', f.t, li);
    if (!f.ok) add('small', '', 'needs ' + f.need, li);
  });
  add('h4', 'bh', 'Start from');
  const pr = add('div', 'bpresets');
  B_PRESETS.forEach(([n, o]) => {
    const b = add('button', 'bpre', n, pr); b.type = 'button';
    b.addEventListener('click', () => bChange((x) => { Object.assign(x, B0(), o); }));
  });
  phoneCard.hidden = false;
}
// drop a part anywhere on the page to put it in the phone
document.addEventListener('dragover', (e) => { if (document.body.classList.contains('bdrag')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
document.addEventListener('drop', (e) => {
  const t = e.dataTransfer && e.dataTransfer.getData('text/plain');
  document.body.classList.remove('bdrag');
  if (t && t.startsWith('bone:') && CUR.id === 'build') { e.preventDefault(); bDrop(t.slice(5)); }
});
DOCS.build = bDocs();

const tmp = new THREE.Vector3();
function updateLabels(e) {
  const w = stage.clientWidth, h = stage.clientHeight;
  const vis = Math.max(0, (e - 0.65) / 0.35);
  totalEl.style.opacity = String(vis);
  labelEls.forEach(({ p, d }) => {
    tmp.set(p.anchor[0], p.anchor[1], 0);
    p.group.localToWorld(tmp);
    tmp.project(camera);
    d._w = d._w || d.offsetWidth;
    const lx = Math.max(8, Math.min((tmp.x * 0.5 + 0.5) * w + 10, w - d._w - 8));
    d.style.transform = `translate(${lx}px, ${(-tmp.y * 0.5 + 0.5) * h}px) translateY(-50%)`;
    d.style.opacity = String(inspecting ? 0 : vis * (p.faded ? 0.12 : 1));
  });
}

// ---------- wiring view ----------
const WC = { red: '#d63b30', orange: '#ec8a2c', black: '#2a2a28', blue: '#2f6fe0', teal: '#14a3a3', purple: '#8a4fd6',
  yellow: '#d9ad00', green: '#2f9e4f', pink: '#d94f9a', grey: '#85857c', brown: '#9a6a3a' };
const CATS = { power: 'Power', serial: 'Modem control', audio: 'Audio', input: 'Buttons and keys' };
// a / b are part.pin references, resolved against the 3D parts. Pico numbers are for the Pico 2.
const RAW_NETS = [
  { id: 'p1', cat: 'power', col: 'red', r: 0.05, a: 'bat.plus', b: 'amigo.bat', from: 'Battery +', to: 'LiPo Amigo, battery +', sig: 'about 3.0 to 4.2 V', note: 'The battery plug goes into the charger board, so the charger always sits across the battery.' },
  { id: 'p2', cat: 'power', col: 'red', r: 0.05, a: 'bat.plus', b: 'sw.pwr_in', from: 'Battery + (second wire spliced on)', to: 'Power switch, in', sig: 'battery voltage', note: 'Splice a second wire onto the red battery lead, or use a JST Y-lead.' },
  { id: 'p3', cat: 'power', col: 'red', r: 0.05, a: 'sw.pwr_out', b: 'glue.rail', from: 'Power switch, out', to: 'Small-parts board, power rail', sig: 'switched battery voltage', note: 'Everything except the charger hangs off this rail.' },
  { id: 'p4', cat: 'power', col: 'red', r: 0.06, a: 'glue.rail', b: 'modem.vbat', from: 'Power rail', to: 'A7682E VBAT (pins 34, 35)', sig: '3.4 to 4.2 V, peaks up to 2 A', note: 'Keep it short and thick. The bulk capacitor on the small-parts board sits on this rail, as close to the modem as you can get it.' },
  { id: 'p5', cat: 'power', col: 'orange', r: 0.05, a: 'glue.vsys', b: 'pico.vsys', from: 'Rail via Schottky diode', to: 'Pico VSYS (pin 39)', sig: 'battery voltage minus about 0.3 V', note: 'The diode stops USB power from the Pico flowing back into the battery. The e-paper module is powered from VSYS through the Pico headers.' },
  { id: 'g1', cat: 'power', col: 'black', r: 0.04, a: 'bat.minus', b: 'glue.gnd', from: 'Battery −', to: 'Small-parts board GND', sig: '0 V', note: 'Ground star. Every ground wire below meets here.' },
  { id: 'g2', cat: 'power', col: 'black', r: 0.04, a: 'glue.gnd', b: 'modem.gnd', from: 'GND', to: 'A7682E GND (several pins)', sig: '0 V', note: 'Join all the module GND pads, not just one.' },
  { id: 'g3', cat: 'power', col: 'black', r: 0.04, a: 'glue.gnd', b: 'pico.gnd', from: 'GND', to: 'Pico GND (pin 38)', sig: '0 V', note: 'The e-paper module shares this ground through the headers.' },
  { id: 'g4', cat: 'power', col: 'black', r: 0.04, a: 'glue.gnd', b: 'sw.gnd', from: 'GND', to: 'Volume switches, common side', sig: '0 V', note: 'Both volume switches share this ground wire.' },
  { id: 's1', cat: 'serial', col: 'blue', r: 0.03, a: 'pico.gp0', b: 'glue.ls_h_tx', from: 'Pico GP0 (pin 1), UART0 TX', to: 'Level shifter, 3.3 V side', sig: '3.3 V logic', note: 'The Pico talks 3.3 V but the modem pins are 1.8 V, so they cannot be joined directly.' },
  { id: 's2', cat: 'serial', col: 'blue', r: 0.03, a: 'glue.ls_l_tx', b: 'modem.rxd', from: 'Level shifter, 1.8 V side', to: 'A7682E RXD (pin 2)', sig: '1.8 V logic', note: 'Pico to modem data.' },
  { id: 's3', cat: 'serial', col: 'teal', r: 0.03, a: 'modem.txd', b: 'glue.ls_l_rx', from: 'A7682E TXD (pin 1)', to: 'Level shifter, 1.8 V side', sig: '1.8 V logic', note: 'Modem to Pico data.' },
  { id: 's4', cat: 'serial', col: 'teal', r: 0.03, a: 'glue.ls_h_rx', b: 'pico.gp1', from: 'Level shifter, 3.3 V side', to: 'Pico GP1 (pin 2), UART0 RX', sig: '3.3 V logic', note: 'The phone sends AT commands over this pair: dial, answer, send a text.' },
  { id: 's5', cat: 'serial', col: 'purple', r: 0.03, a: 'pico.gp4', b: 'glue.npn_b', from: 'Pico GP4 (pin 6)', to: 'NPN base, through about 1 kΩ', sig: '3.3 V pulse', note: 'After the phone is switched on, the firmware pulses this pin to power the modem up.' },
  { id: 's6', cat: 'serial', col: 'purple', r: 0.03, a: 'glue.npn_c', b: 'modem.pwrkey', from: 'NPN collector (emitter to GND)', to: 'A7682E PWRKEY (pin 39)', sig: 'pulled low for a short pulse', note: 'The transistor does what a power button does on a modem dev board: it pulls PWRKEY to ground briefly. SIMCom gives about 50 ms as typical, check their datasheet.' },
  { id: 's7', cat: 'serial', col: 'yellow', r: 0.025, a: 'modem.vdd_ext', b: 'glue.v18', from: 'A7682E VDD_EXT (pin 40)', to: 'Level shifter, 1.8 V reference', sig: '1.8 V out', note: 'Gives the level shifter the modem side voltage.' },
  { id: 's8', cat: 'serial', col: 'yellow', r: 0.025, a: 'pico.v33', b: 'glue.v33', from: 'Pico 3V3 OUT (pin 36)', to: 'Level shifter, 3.3 V reference', sig: '3.3 V out', note: 'Also powers the microphone.' },
  { id: 'a1', cat: 'audio', col: 'green', r: 0.03, a: 'mic.out', b: 'modem.micp', from: 'Microphone OUT', to: 'A7682E MICP (pin 9)', sig: 'analogue audio', note: 'Through a small series capacitor (about 1 µF). Not verified against the modem’s mic bias.' },
  { id: 'a2', cat: 'audio', col: 'black', r: 0.03, a: 'modem.micn', b: 'mic.gnd', from: 'A7682E MICN (pin 10)', to: 'Microphone GND', sig: '0 V', note: 'Also join the mic GND to the main ground.' },
  { id: 'a3', cat: 'audio', col: 'yellow', r: 0.025, a: 'glue.v33', b: 'mic.vcc', from: 'Level shifter board 3.3 V', to: 'Microphone VCC', sig: '3.3 V', note: 'The mic breakout runs on 3.3 V.' },
  { id: 'a4', cat: 'audio', col: 'pink', r: 0.03, a: 'modem.spk_p', b: 'spk.plus', from: 'A7682E SPK1P (pin 11)', to: 'Speaker +', sig: 'analogue audio', note: 'This output is earpiece strength (the datasheet says 37 mW). See the speaker note below.' },
  { id: 'a5', cat: 'audio', col: 'pink', r: 0.03, a: 'modem.spk_n', b: 'spk.minus', from: 'A7682E SPK1N (pin 12)', to: 'Speaker −', sig: 'analogue audio', note: 'Differential pair with the wire above.' },
  { id: 'b1', cat: 'input', col: 'grey', r: 0.03, a: 'sw.vu', b: 'pico.gp6', from: 'Volume + switch', to: 'Pico GP6 (pin 9)', sig: 'high, low when pressed', note: 'The other side of the switch is on the ground wire. The firmware turns on the Pico’s internal pull-up.' },
  { id: 'b2', cat: 'input', col: 'grey', r: 0.03, a: 'sw.vd', b: 'pico.gp7', from: 'Volume − switch', to: 'Pico GP7 (pin 10)', sig: 'high, low when pressed', note: 'Same as volume +.' },
  { id: 'k1', cat: 'input', col: 'brown', r: 0.075, a: 'keys.rib', b: 'pico.keys', from: 'Keypad switch grid, 8 wires', to: 'Pico GP16 to GP22 and GP26', sig: '3.3 V logic', note: '5 × 3 matrix. Rows are outputs on GP16, 17, 18, 19, 20. Columns are inputs with pull-ups on GP21, 22, 26. The firmware scans the rows one at a time. Check these pins do not clash with the module’s three on-board keys.' },
];
let NETS = [], NET_BY_ID = {};
function setNets(cfg) {
  const toBoard = (t) => (typeof t === 'string' ? t.replace(/ \(pin \d+\)/g, '').replace(/Pico’s/g, 'board’s').replace(/Pico/g, 'Board') : t);
  NETS = RAW_NETS.filter((n) => !(cfg.touch && n.id === 'k1') && [n.a, n.b].every((r) => !G[r.split('.')[0]] || G[r.split('.')[0]].visible !== false)).map((n0) => {
    let n = n0;
    if (cfg.integrated) n = { ...n0, from: toBoard(n0.from), to: toBoard(n0.to), note: toBoard(n0.note) };
    const pn = (x) => (cfg.integrated ? `Board GP${x}` : `Pico GP${x} (pin ${x === 14 ? 19 : 20})`);
    if (cfg.touch && n.id === 'b1') return { ...n, b: 'pico.gp14', to: pn(14) };
    if (cfg.touch && n.id === 'b2') return { ...n, b: 'pico.gp15', to: pn(15) };
    return n;
  });
  NET_BY_ID = Object.fromEntries(NETS.map((n) => [n.id, n]));
  activeNet = null;
}

const wireTags = ['a', 'b'].map(() => { const d = document.createElement('div'); d.className = 'pintag'; document.getElementById('pintags').appendChild(d); return d; });
const wireCats = new Set(Object.keys(CATS));
let wireGroup = null, wires = [], activeNet = null, wiringOn = false, wireE = -1;
const capGeo = new THREE.SphereGeometry(0.075, 12, 8);
function pinPos(ref, out) {
  const [k, n] = ref.split('.');
  const g = G[k], p = g.userData.pins[n];
  return out.set(p[0], p[1], p[2] + g.position.z);
}
function buildWires() {
  setNets(CUR);
  wireGroup = new THREE.Group();
  phone.add(wireGroup);
  wires = NETS.map((n) => {
    const mat = new THREE.MeshStandardMaterial({ color: WC[n.col], roughness: 0.45, transparent: true, depthTest: false });
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat);
    const capMat = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 0.9, roughness: 0.3, transparent: true, depthTest: false });
    const c1 = new THREE.Mesh(capGeo, capMat), c2 = new THREE.Mesh(capGeo, capMat);
    mesh.renderOrder = 10; c1.renderOrder = 11; c2.renderOrder = 11;
    wireGroup.add(mesh, c1, c2);
    return { n, mesh, mat, capMat, c1, c2, a: new THREE.Vector3(), b: new THREE.Vector3() };
  });
  wireGroup.visible = false;
  wireE = -1;
}
function updateWires(e) {
  const show = wiringOn && e > 0.05;
  wireGroup.visible = show;
  if (!show) return;
  if (Math.abs(e - wireE) > 1e-4) {
    wireE = e;
    wires.forEach((w) => {
      pinPos(w.n.a, w.a); pinPos(w.n.b, w.b);
      const a2 = w.a.clone(); a2.z += 0.35;
      const b2 = w.b.clone(); b2.z += 0.35;
      const mid = a2.clone().add(b2).multiplyScalar(0.5);
      mid.z = Math.max(a2.z, b2.z) + 0.3 + a2.distanceTo(b2) * 0.06;
      const curve = new THREE.CatmullRomCurve3([w.a, a2, mid, b2, w.b], false, 'centripetal');
      w.mesh.geometry.dispose();
      w.mesh.geometry = new THREE.TubeGeometry(curve, 28, w.n.r, 6, false);
      w.c1.position.copy(w.a); w.c2.position.copy(w.b);
    });
  }
  wires.forEach((w) => {
    const on = wireCats.has(w.n.cat);
    [w.mesh, w.c1, w.c2].forEach((m) => { m.visible = on; });
    const o = e * (activeNet ? (w.n.id === activeNet ? 1 : 0.1) : 1);
    w.mat.opacity = o; w.capMat.opacity = o;
  });
}
const pv = new THREE.Vector3();
function updateTags() {
  const n = wiringOn && activeNet && ex > 0.5 ? NET_BY_ID[activeNet] : null;
  wireTags.forEach((t, i) => {
    if (!n) { t.style.opacity = '0'; return; }
    const ref = i ? n.b : n.a;
    pinPos(ref, pv); pv.project(camera);
    const w = stage.clientWidth, h = stage.clientHeight;
    t.textContent = ref.split('.')[1].toUpperCase().replace(/_/g, ' ');
    t.style.transform = `translate(${(pv.x * 0.5 + 0.5) * w + 8}px, ${(-pv.y * 0.5 + 0.5) * h}px) translateY(-50%)`;
    t.style.opacity = '1';
  });
}

// ---- panel ----
const wirePanel = document.getElementById('wirePanel');
const wireBody = document.getElementById('wireBody');
const btnWire = document.getElementById('btnWire');
const SVGNS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs, parent, text) {
  const e = document.createElementNS(SVGNS, tag);
  Object.entries(attrs).forEach(([k, v]) => e.setAttribute(k, v));
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function dom(tag, cls, text, parent) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
const sideList = () => sideFix([
  ['Power: the top, long button', 'A latching push switch wired in series with the battery. Press once and battery power reaches the modem and the Pico, so the phone boots. Press again and everything is cut, so it draws nothing. The charger board is wired straight across the battery, so USB charging still works while the phone is off.'],
  ['Volume + and −: the two below it', `Two small tactile switches. Each one connects a Pico pin (${CUR.touch ? 'GP14, GP15' : 'GP6, GP7'}) to ground when pressed. The firmware turns on the Pico’s internal pull-up, so the pin reads high until the button is pressed, then low. The firmware turns that into a call-volume command to the modem.`],
  ['Why a hard switch for power', 'A Pico has no off state, and the modem keeps idling even when the screen is blank, so a switch in the battery line is the cheapest way to get a true off. The catch is that it cuts power without warning, and modems prefer being told to shut down first. A step up is the LiPo Amigo Pro, which has its own power button and extra battery protection.'],
  ['Switching the modem on', 'Power from the switch alone is not enough. The A7682E also needs its PWRKEY pin pulled low briefly, like a phone’s power button. The Pico does that through a small NPN transistor on GP4, as the first thing the firmware does after boot.'],
]);
const sideFix = (rows) => (CUR.integrated ? rows.map(([t, d]) => [t, d.replace(/the Pico’s/g, 'the board’s').replace(/a Pico pin/g, 'a board pin').replace(/A Pico/g, 'A board').replace(/the Pico/g, 'the board').replace(/The Pico/g, 'The board')]) : rows);
const NOTES = [
  ['Logic levels', 'The modem’s UART pins are 1.8 V and the Pico’s are 3.3 V. Join them directly and you can damage the modem. That is why the level shifter is there.'],
  ['Battery and current', 'The datasheet says the modem can pull peaks of 2 A. A small 1200 mAh LiPo may sag under that and reset the modem, so use a bulk capacitor (several hundred µF, follow SIMCom’s reference design) and a battery that can supply it. The modem also stops working below about 3.4 V, before the battery is really flat.'],
  ['Speaker', 'The modem’s audio output is earpiece strength (37 mW in the datasheet). An 8 Ω 0.5 W speaker on it will be quiet, so you will probably want a small audio amplifier. That is not in the model.'],
  ['Still missing from the model', 'The A7682E adapter board needs a nano-SIM holder, an antenna connector and pin headers. Voice calls need the A7682E variant to support voice over LTE, which I could not confirm. The three buttons on the 2.7in e-paper module are unused.'],
  ['Standard phone', 'The ESP32-S3-Pico has the same header positions but different GPIO numbers. The GP numbers here are for the Pico 2, so check Waveshare’s ESP32-S3-Pico pinout.'],
];
function diagram(parent) {
  const svg = sv('svg', { viewBox: '0 0 440 350', class: 'wdiag', role: 'img', 'aria-label': 'Wiring block diagram' }, parent);
  const box = (x, y, w, h, lines, o = {}) => {
    sv('rect', { x, y, width: w, height: h, rx: 6, fill: o.fill || '#fff', stroke: o.stroke || '#b9b5a6', 'stroke-width': 1 }, svg);
    lines.forEach((t, i) => sv('text', { x: x + w / 2, y: y + h / 2 + (i - (lines.length - 1) / 2) * 12 + 4, 'text-anchor': 'middle', 'font-size': i ? 9 : 11, 'font-weight': i ? 400 : 600, fill: i ? '#7a786f' : '#232321' }, svg, t));
  };
  sv('rect', { x: 232, y: 6, width: 110, height: 190, rx: 8, fill: 'none', stroke: '#9a9788', 'stroke-dasharray': '4 3' }, svg);
  sv('text', { x: 287, y: 210, 'text-anchor': 'middle', 'font-size': 9, fill: '#7a786f' }, svg, 'small-parts board');
  box(8, 16, 80, 40, ['LiPo battery', '3.7 V']);
  box(124, 16, 80, 40, ['Power switch', 'side button']);
  box(240, 16, 94, 44, ['Schottky diode', '+ bulk capacitor']);
  box(240, 96, 94, 52, ['Level shifter', '3.3 V ↔ 1.8 V']);
  box(240, 160, 94, 28, ['NPN transistor']);
  box(362, 40, 70, 170, ['A7682E', '4G modem', 'on adapter board']);
  box(124, 100, 80, 130, CUR.integrated ? [CUR.boardTag, 'screen + brain', 'one board'] : [CUR.brain.tag, CUR.touch ? '+ 2.9in touch' : '+ 2.7in e-paper', 'plugged on']);
  box(8, 100, 80, 44, ['LiPo Amigo', 'USB-C charger']);
  box(8, 180, 80, 44, ['Volume + / −', 'side buttons']);
  if (!CUR.touch) box(124, 280, 80, 40, ['Keypad', '5 × 3 matrix']);
  else sv('text', { x: 164, y: 262, 'text-anchor': 'middle', 'font-size': 9, fill: '#7a786f' }, svg, 'touch is inside the screen module');
  box(232, 290, 80, 40, ['Microphone']);
  box(352, 290, 80, 40, ['Speaker']);
  const line = (pts, col, nets0, wd = 2) => {
    const nets = nets0.split(' ').filter((i) => NET_BY_ID[i]).join(' ');
    if (!nets) return;
    const l = sv('polyline', { points: pts, fill: 'none', stroke: WC[col], 'stroke-width': wd, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', class: 'dline' }, svg);
    l.dataset.nets = nets;
    l.dataset.cats = nets.split(' ').map((i) => NET_BY_ID[i].cat).join(' ');
  };
  line('48,56 48,100', 'red', 'p1');
  line('88,36 124,36', 'red', 'p2');
  line('204,36 240,36', 'red', 'p3');
  line('334,30 396,30 396,40', 'red', 'p4');
  line('240,52 214,52 214,112 204,112', 'orange', 'p5');
  line('204,134 240,110', 'blue', 's1');
  line('334,110 362,110', 'blue', 's2');
  line('362,128 334,128', 'teal', 's3');
  line('240,128 204,146', 'teal', 's4');
  line('204,172 240,172', 'purple', 's5');
  line('334,174 362,174', 'purple', 's6');
  line('272,290 272,250 390,250 390,210', 'green', 'a1 a2 a3');
  line('415,210 415,290', 'pink', 'a4 a5');
  line('88,202 124,202', 'grey', 'b1 b2');
  if (!CUR.touch) line('164,280 164,230', 'brown', 'k1', 4);
  [[352, 24, 'VBAT'], [336, 104, 'UART'], [337, 168, 'PWRKEY'], [160, 270, CUR.touch ? '' : '8 wires'], [95, 196, CUR.touch ? 'GP14, GP15' : 'GP6, GP7'], [20, 94, 'BAT']].forEach(([x, y, t]) =>
    sv('text', { x, y, 'font-size': 8, fill: '#7a786f' }, svg, t));
  sv('text', { x: 8, y: 342, 'font-size': 9, fill: '#7a786f' }, svg, 'Black wires are ground. They all meet at the small-parts board.');
}
function buildWirePanel() {
  wireBody.textContent = '';
  dom('p', 'pnote', 'Hover a wire to light it up in the 3D view. Click its title to zoom in on it, and press Esc to zoom back out. This is a starting point from the datasheets and shop pages, not a tested design. Have an electronics engineer check it before you build.', wireBody);
  const chips = dom('div', 'chips', null, wireBody);
  Object.entries(CATS).forEach(([k, label]) => {
    const b = dom('button', 'chip on', label, chips);
    b.dataset.cat = k;
    b.addEventListener('click', () => {
      if (wireCats.has(k)) wireCats.delete(k); else wireCats.add(k);
      b.classList.toggle('on', wireCats.has(k));
      applyWireFilter();
    });
  });
  const wrap = dom('div', 'dwrap', null, wireBody);
  diagram(wrap);
  dom('h3', null, 'How the side buttons work', wireBody);
  sideList().forEach(([t, d]) => { const r = dom('div', 'prow', null, wireBody); dom('b', null, t, r); dom('p', null, d, r); });
  Object.entries(CATS).forEach(([k, label]) => {
    const h = dom('h3', null, 'Wires: ' + label.toLowerCase(), wireBody); h.dataset.cat = k;
    NETS.filter((n) => n.cat === k).forEach((n) => {
      const r = dom('div', 'prow wrow', null, wireBody);
      r.dataset.net = n.id; r.dataset.cat = k;
      const sw = dom('i', 'wsw', null, r); sw.style.background = WC[n.col];
      const t = dom('div', null, null, r);
      dom('b', null, n.from + '  →  ' + n.to, t);
      dom('p', null, n.sig + '. ' + n.note, t);
      r.addEventListener('mouseenter', () => setActiveNet(n.id));
      r.addEventListener('mouseleave', () => setActiveNet(focusedNet));
      r.addEventListener('click', () => focusNet(n.id));
    });
  });
  const h = dom('h3', null, 'Plugged in, no wires', wireBody); h.dataset.cat = 'serial';
  const r = dom('div', 'prow', null, wireBody);
  if (CUR.integrated) { dom('b', null, CUR.boardTag + ': screen, touch and brain on one board', r); dom('p', null, 'The screen, the touch layer and the ESP32 are all on one PCB, so there is no plugging and none of those wires to solder. The labels GP0, GP1, GP4, GP14 and GP15 are placeholders carried over from the Pico phones: pick free native GPIOs on this board (check its pinout and what the on-board IO expanders can do) before wiring. I have not checked which pins the board brings out.', r); } else {
  dom('b', null, '2.7in e-paper module  ⇄  Pico', r);
  dom('p', null, 'The module has female headers and the Pico plugs into the back of it. That carries the screen signals on GP8 (DC), GP9 (CS), GP10 (CLK), GP11 (DIN), GP12 (RST) and GP13 (BUSY), plus VSYS and GND (Waveshare wiki). Those pins are therefore not free for anything else.' + (CUR.touch ? ' The touch layer rides on the same headers: I2C on GP6 (SDA) and GP7 (SCL), touch reset on GP16 and touch interrupt on GP17, so there are no touch wires to solder. That is why the volume switches move to GP14 and GP15 on this phone.' : ''), r);
  }
  dom('h3', null, 'Things an engineer will ask', wireBody);
  NOTES.forEach(([t, d]) => { const x = dom('div', 'prow', null, wireBody); dom('b', null, t, x); dom('p', null, d, x); });
}
let focusedNet = null, savedView = null;
const hintEl = document.getElementById('hint'), hintText = hintEl.textContent;
function fadeParts(keep) {
  parts.forEach((p) => {
    const faded = !!keep && !keep.includes(p.group);
    p.faded = faded;
    p.group.traverse((o) => {
      if (!o.isMesh) return;
      if (faded) {
        o.userData.orig = o.userData.orig || o.material;
        if (!o.userData.fade) {
          const m = o.userData.orig.clone();
          m.transparent = true; m.opacity = 0.1; m.depthWrite = false;
          o.userData.fade = m;
        }
        o.material = o.userData.fade;
      } else if (o.userData.orig) o.material = o.userData.orig;
    });
  });
}
function exPos(ref) {
  const [k, n] = ref.split('.');
  const g = G[k], p = g.userData.pins[n], part = parts.find((x) => x.group === g);
  return new THREE.Vector3(p[0], p[1], p[2] + part.exp);
}
function focusNet(id) {
  const n = NET_BY_ID[id];
  if (!n) return;
  if (exTarget === 0) setExplode(true);
  if (!focusedNet) savedView = { pos: camera.position.clone(), tgt: controls.target.clone() };
  focusedNet = id;
  setActiveNet(id);
  fadeParts([G[n.a.split('.')[0]], G[n.b.split('.')[0]]]);
  const a = exPos(n.a), b = exPos(n.b);
  const c = a.clone().add(b).multiplyScalar(0.5);
  const dist = Math.min(36, Math.max(10, a.distanceTo(b) * 2.3 + 8));
  tgtGoal = c;
  camGoal = c.clone().add(new THREE.Vector3(0.5, 0.28, 1).normalize().multiplyScalar(dist));
  camT = performance.now();
  setSpin(false);
  hintEl.textContent = 'Press Esc to zoom back out';
}
function exitFocus() {
  if (!focusedNet) return;
  focusedNet = null;
  setActiveNet(null);
  fadeParts(null);
  if (savedView) { camGoal = savedView.pos; tgtGoal = savedView.tgt; camT = performance.now(); }
  hintEl.textContent = hintText;
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && focusedNet) { e.preventDefault(); exitFocus(); } else if (e.key === 'Escape' && inspecting) { e.preventDefault(); exitInspect(); } });
document.getElementById('inspectBack').addEventListener('click', exitInspect);
function setActiveNet(id) {
  activeNet = id;
  wireBody.querySelectorAll('.wrow').forEach((r) => r.classList.toggle('act', r.dataset.net === id));
  wireBody.querySelectorAll('.dline').forEach((l) => {
    const ids = l.dataset.nets.split(' ');
    l.classList.toggle('hot', !!id && ids.includes(id));
    l.classList.toggle('dim', !!id && !ids.includes(id));
  });
}
function applyWireFilter() {
  wireBody.querySelectorAll('.wrow, h3[data-cat]').forEach((r) => { r.style.display = wireCats.has(r.dataset.cat) ? '' : 'none'; });
  wireBody.querySelectorAll('.dline').forEach((l) => {
    l.style.opacity = l.dataset.cats.split(' ').some((c) => wireCats.has(c)) ? '' : '0.08';
  });
  wireE = -1;
}
function setWiring(on) {
  wiringOn = on;
  btnWire.classList.toggle('on', on);
  wirePanel.hidden = !on;
  labelsEl.classList.toggle('wiring', on);
  if (on) {
    partsPanel.hidden = true; btnParts.classList.remove('on');
    closeWorkshop();
    if (exTarget === 0) setExplode(true);
  } else { exitFocus(); setActiveNet(null); }
}
btnWire.addEventListener('click', () => setWiring(!wiringOn));
// save a file: inside the claude.ai viewer plain links are blocked, so use its download capability when it exists
function saveFile(blob, filename) {
  const plain = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  (async () => {
    try {
      const dls = window.claude && window.claude.use ? await window.claude.use('downloads') : null;
      if (dls) { await dls.save({ filename, data: blob }); return; }
    } catch (err) { if (err && /declin|cancel|denied/i.test(String(err.message || err))) return; }
    plain();
  })();
}
// STL download: both case halves laid flat side by side, in millimetres. Each half is measured, so wide cases (rocket, wings, tails) never overlap.
document.getElementById('btnStl').addEventListener('click', () => {
  const out = new THREE.Scene();
  const halves = [[backGroup, false, -1], [frontGroup, true, 1]], GAP = 8, boxes = [];
  halves.forEach(([grp, flip, side]) => {
    grp.updateWorldMatrix(true, true);
    const inv = grp.matrixWorld.clone().invert();
    const place = new THREE.Matrix4().makeScale(10, 10, 10);
    if (flip) place.multiply(new THREE.Matrix4().makeRotationY(Math.PI));   // face-down for printing
    const half = new THREE.Group();
    grp.traverse((o) => {
      if (!o.isMesh || o.material !== bodyMat) return;
      const m = new THREE.Mesh(o.geometry, bodyMat);
      m.matrixAutoUpdate = false;
      m.matrix.copy(place).multiply(inv).multiply(o.matrixWorld);
      half.add(m);
    });
    half.updateMatrixWorld(true);
    boxes.push(new THREE.Box3().setFromObject(half));
    half.userData.side = side;
    out.add(half);
  });
  out.children.forEach((half, i) => {   // back half on the left, front half on the right, with a clear gap between
    const bb = boxes[i];
    half.position.x = half.userData.side < 0 ? -GAP / 2 - bb.max.x : GAP / 2 - bb.min.x;
  });
  if (curKeyCaps) {   // the printable keycaps: face-down, flat, laid out like the keypad in a block below the two halves
    const { K, defs } = curKeyCaps, caps = new THREE.Group();
    const capGeo = new RoundedBoxGeometry(K.kw * 10 - 0.6, K.kh * 10 - 0.3, 2, 2, 0.5), stemGeo = new THREE.BoxGeometry(4, 4, 4.5);
    const ys = defs.map((d) => K.rows[d.row]), cy = (Math.min(...ys) + Math.max(...ys)) / 2, cx = (Math.min(...K.cols) + Math.max(...K.cols)) / 2;
    defs.forEach((d) => {
      const x = (K.cols[d.col] - cx) * 10, y = (K.rows[d.row] - cy) * 10;
      const cap = new THREE.Mesh(capGeo, bodyMat); cap.position.set(x, y, 1);
      const stem = new THREE.Mesh(stemGeo, bodyMat); stem.position.set(x, y, 2 + 2.25);
      caps.add(cap, stem);
    });
    caps.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(caps), lowest = Math.min(...boxes.map((b) => b.min.y));
    caps.position.set(0, lowest - GAP - bb.max.y, 0);
    out.add(caps);
  }
  out.updateMatrixWorld(true);
  const data = new STLExporter().parse(out, { binary: true });
  const blob = new Blob([data], { type: 'model/stl' });
  const filename = `bone-phone-${CUR.tab.toLowerCase()}-${curShape}-case.stl`;
  saveFile(blob, filename);
  saveFrontJpeg(filename.replace(/\.stl$/, '-front.jpg'));
});
// a picture of the front of the case, saved next to the STL so people without a 3D printer can still see what they drew
function saveFrontJpeg(name) {
  try {
    const sz = renderer.getSize(new THREE.Vector2()), pos = camera.position.clone(), tgt = controls.target.clone(), asp = camera.aspect;
    const W = 900, H = 1300;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    camera.position.set(0, 0, CAM_FRONT.z * camScale() * 1.12); camera.lookAt(0, 0, 0.3);
    renderer.render(scene, camera);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'); g.fillStyle = '#ebe8df'; g.fillRect(0, 0, W, H); g.drawImage(renderer.domElement, 0, 0, W, H);
    g.font = '600 26px Arial, sans-serif'; g.fillStyle = '#6b685f'; g.textAlign = 'center'; g.fillText('The Bone Phone: thebonephone.co.uk', W / 2, H - 28);
    renderer.setSize(sz.x, sz.y, false); camera.aspect = asp; camera.updateProjectionMatrix();
    camera.position.copy(pos); controls.target.copy(tgt); camera.lookAt(tgt);
    c.toBlob((b) => { if (b) setTimeout(() => saveFile(b, name), 400); }, 'image/jpeg', 0.92);
  } catch (e) { console.warn('front picture failed', e); }
}
document.getElementById('wireClose').addEventListener('click', () => setWiring(false));

// ---------- Workshop: a full-screen 2D editor for your own case shape ----------
const workPanel = document.getElementById('workPanel'), workMain = document.getElementById('workMain');
const wCanvas = document.getElementById('wCanvas'), wg = wCanvas.getContext('2d'), wWrap = document.getElementById('wWrap');
const wProps = document.getElementById('wProps'), wMsg = document.getElementById('wMsg'), wNameEl = document.getElementById('wName');
const wHelp = document.getElementById('wHelp'), wChips = document.getElementById('wChips'), wSavedEl = document.getElementById('wSaved');
const wPhoneSel = document.getElementById('wPhone'), wClearBox = document.getElementById('wClearBox'), peekBack = document.getElementById('peekBack');
const btnCog = document.getElementById('btnCog');
const STORE_KEY = 'bonephone.workshop.v1';
const HELP = {
  move: 'Tap a shape to pick it. Drag it to move it. Drag the blue squares to make it wider, narrower, taller or shorter. Drag the white dots to change its outline.',
  draw: 'Draw with your finger or mouse. Let go and it closes into a smooth shape.',
  poly: 'Tap to put down corners. Tap the first dot to finish.',
  circle: 'Press in the middle and drag outwards.',
  box: 'Drag from one corner to the opposite corner.',
  pen: 'Click to put down a corner. Click and drag to pull out a curve. Click the first dot to close the shape.',
};
let wOpen = false, wTool = 'move', wSel = -1, wVert = -1, wVerts = new Set(), wDraft = null, wPen = null, wDrag = null, wCur = null, wHist = [], wQueued = false;
let wS = 20, wOx = 0, wOy = 0, wCw = 0, wCh = 0, wDpr = 1;
const snap = (v) => Math.round(v * 10) / 10;
const r2 = (v) => Math.round(v * 100) / 100;
const toX = (x) => wOx + x * wS, toY = (y) => wOy - y * wS;
const fromPx = (px, py) => [(px - wOx) / wS, (wOy - py) / wS];
let wVw = 0;
let wVh = 0;
const limX = () => (wVw || W + 6.8) / 2, limY = () => (wVh || H + 7.8) / 2;
const clampPt = (x, y) => [Math.max(-limX(), Math.min(limX(), x)), Math.max(-limY(), Math.min(limY(), y))];

// the shape button and the link under the case shapes
const customBtn = document.createElement('button');
customBtn.textContent = 'Custom'; customBtn.dataset.shape = 'custom'; customBtn.style.display = 'none';
customBtn.addEventListener('click', () => chooseShape('custom'));
shapesEl.appendChild(customBtn);
const designLink = document.createElement('button');
designLink.className = 'lnk big'; designLink.textContent = 'Design your own →';
designLink.addEventListener('click', () => openWorkshop());
shapesEl.appendChild(designLink);
Object.values(PHONES).forEach((c) => { const o = document.createElement('option'); o.value = c.id; o.textContent = c.tab + ' phone'; wPhoneSel.appendChild(o); });
wPhoneSel.addEventListener('change', () => switchPhone(wPhoneSel.value));
wPhoneSel.hidden = true;   // one phone to design for, so no chooser


// ---- Pen tool: curves made of anchor points, each with two handles (like Illustrator) ----
// an anchor is { x, y, ix, iy, ox, oy, s }: the point, its in-handle, its out-handle, and s = 1 if the handles stay in line (a smooth point)
function bzAt(a, b, t) {
  const u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
  return [w0 * a.x + w1 * a.ox + w2 * b.ix + w3 * b.x, w0 * a.y + w1 * a.oy + w2 * b.iy + w3 * b.y];
}
const bzStraight = (a, b) => a.ox === a.x && a.oy === a.y && b.ix === b.x && b.iy === b.y;
function bzFlatten(bez) {   // the curve as a many-sided shape, which is what gets extruded
  const pts = [], n = bez.length;
  for (let i = 0; i < n; i++) {
    const a = bez[i], b = bez[(i + 1) % n];
    if (bzStraight(a, b)) { pts.push([a.x, a.y]); continue; }
    const len = Math.hypot(a.ox - a.x, a.oy - a.y) + Math.hypot(b.ix - a.ox, b.iy - a.oy) + Math.hypot(b.x - b.ix, b.y - b.iy);
    const k = Math.max(6, Math.min(48, Math.ceil(len / 0.12)));
    for (let j = 0; j < k; j++) pts.push(bzAt(a, b, j / k));
  }
  return pts.map((q) => [r2(q[0]), r2(q[1])]);
}
function bzMap(p, f) {
  if (!p.bez) return;
  p.bez.forEach((a) => { [a.x, a.y] = f(a.x, a.y); [a.ix, a.iy] = f(a.ix, a.iy); [a.ox, a.oy] = f(a.ox, a.oy); });
}
function bzSplit(bez, i, t) {   // add a point on the curve without changing its shape
  const n = bez.length, a = bez[i], b = bez[(i + 1) % n];
  const L = (p, q) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  const q0 = L([a.x, a.y], [a.ox, a.oy]), q1 = L([a.ox, a.oy], [b.ix, b.iy]), q2 = L([b.ix, b.iy], [b.x, b.y]);
  const r0 = L(q0, q1), r1 = L(q1, q2), m = L(r0, r1);
  a.ox = q0[0]; a.oy = q0[1]; b.ix = q2[0]; b.iy = q2[1];
  bez.splice(i + 1, 0, { x: m[0], y: m[1], ix: r0[0], iy: r0[1], ox: r1[0], oy: r1[1], s: 1 });
  return i + 1;
}
function bzToggle(p, i) {   // double-click a point: curved <-> sharp
  const n = p.bez.length, a = p.bez[i], pr = p.bez[(i + n - 1) % n], nx = p.bez[(i + 1) % n];
  if (a.s) { a.ix = a.ox = a.x; a.iy = a.oy = a.y; a.s = 0; }
  else {
    let dx = nx.x - pr.x, dy = nx.y - pr.y; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const lo = Math.hypot(nx.x - a.x, nx.y - a.y) / 3, li = Math.hypot(pr.x - a.x, pr.y - a.y) / 3;
    a.ox = a.x + dx * lo; a.oy = a.y + dy * lo; a.ix = a.x - dx * li; a.iy = a.y - dy * li; a.s = 1;
  }
  p.pts = bzFlatten(p.bez);
}
const bzShow = (p, i) => { const n = p.bez.length; return wVert < 0 || i === wVert || i === (wVert + 1) % n || i === (wVert + n - 1) % n; };

function wMsgSet(t) { wMsg.textContent = t || ''; }
function wSnap() { wHist.push(JSON.stringify(custom)); if (wHist.length > 60) wHist.shift(); }
function wExport() {
  return { app: 'bone-phone-shape', version: 1, name: custom.name, units: 'cm', origin: 'centre of the phone, y up', pieces: custom.pieces.map(wPieceOut), open: custom.open || undefined };
}
function wPieceOut(p) {
  const rr = (p) => (p.t === 'circle'
    ? { t: 'circle', c: p.c.map(r2), r: r2(p.r), depth: p.depth, on: p.on, mirror: p.mirror }
    : { t: 'poly', pts: p.pts.map((q) => q.map(r2)), bez: p.bez ? p.bez.map((a) => ({ x: r2(a.x), y: r2(a.y), ix: r2(a.ix), iy: r2(a.iy), ox: r2(a.ox), oy: r2(a.oy), s: a.s ? 1 : 0 })) : undefined, depth: p.depth, on: p.on, mirror: p.mirror });
  return rr(p);
}
function wSanitise(obj) {
  if (!obj || typeof obj !== 'object' || !Array.isArray(obj.pieces)) throw new Error('That does not look like a Bone Phone shape file.');
  const num = (v, lo, hi, d) => { v = Number(v); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  const out = [];
  obj.pieces.slice(0, 60).forEach((p) => {
    if (!p || typeof p !== 'object') return;
    const base = { depth: num(p.depth, 0.2, 2, 0.8), on: ['both', 'front', 'back'].includes(p.on) ? p.on : 'both', mirror: !!p.mirror };
    if (p.t === 'circle' && Array.isArray(p.c)) out.push({ t: 'circle', c: [num(p.c[0], -40, 40, 0), num(p.c[1], -40, 40, 0)], r: num(p.r, 0.1, 20, 1), ...base });
    else if (p.t === 'poly') {
      let bez = null;
      if (Array.isArray(p.bez) && p.bez.length >= 3 && p.bez.length <= 150 && p.bez.every((a) => a && typeof a === 'object')) {
        bez = p.bez.map((a) => { const x = num(a.x, -40, 40, 0), y = num(a.y, -40, 40, 0); return { x, y, ix: num(a.ix, -60, 60, x), iy: num(a.iy, -60, 60, y), ox: num(a.ox, -60, 60, x), oy: num(a.oy, -60, 60, y), s: a.s ? 1 : 0 }; });
      }
      if (bez) out.push({ t: 'poly', pts: bzFlatten(bez), bez, ...base });
      else if (Array.isArray(p.pts) && p.pts.length >= 3) out.push({ t: 'poly', pts: p.pts.slice(0, 600).map((q) => [num(q && q[0], -40, 40, 0), num(q && q[1], -40, 40, 0)]), ...base });
    }
  });
  const q = obj.open && typeof obj.open === 'object' ? obj.open : null;
  const open = q ? { screen: ['standard', 'custom', 'none'].includes(q.screen) ? q.screen : 'standard', sw: num(q.sw, 0, 150, 0), sh: num(q.sh, 0, 150, 0), sx: num(q.sx, -60, 60, 0), sy: num(q.sy, -80, 80, 0),
    keys: ['caps', 'big', 'none'].includes(q.keys) ? q.keys : 'caps', kw: num(q.kw, 0, 150, 0), kh: num(q.kh, 0, 150, 0), kx: num(q.kx, -60, 60, 0), ky: num(q.ky, -80, 80, 0) } : null;
  return { name: String(obj.name || 'My shape').slice(0, 40), pieces: out, open };
}
try {
  const raw = localStorage.getItem(STORE_KEY);
  if (raw) { try { custom = wSanitise(JSON.parse(raw)); wNameEl.value = custom.name; } catch (e) { lsBackup(STORE_KEY, raw); custom = { name: 'My shape', pieces: [] }; } }   // a design that cannot be read is kept as a backup, never overwritten silently
} catch (e) { /* storage may be unavailable */ }

function wExtent() {
  let my = 0, mx = 0;
  custom.pieces.forEach((p) => {
    if (p.t === 'circle') { my = Math.max(my, Math.abs(p.c[1]) + p.r); mx = Math.max(mx, Math.abs(p.c[0]) + p.r); }
    else p.pts.forEach((q) => { my = Math.max(my, Math.abs(q[1])); mx = Math.max(mx, Math.abs(q[0])); });
  });
  SHAPE_EXTRA.custom = Math.max(0, Math.max(my * 2, mx * 2 * 1.7) - H);   // wide shapes need the camera to pull back too
}
if (custom.pieces.length) { customBtn.style.display = ''; wExtent(); }
function wQueue() { if (wQueued) return; wQueued = true; requestAnimationFrame(() => { wQueued = false; if (curShape === 'custom') applyShape(); }); }
// every change is also saved in this browser, so a refresh does not lose the design
function wSaveLocal() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(wExport()));
    wSavedEl.textContent = '✓ Saved in this browser'; wSavedEl.classList.remove('bad');
  } catch (e) { wSavedEl.textContent = 'Not saving in this browser here. Use Save JSON.'; wSavedEl.classList.add('bad'); }
}
function customChanged() {
  custom.name = wNameEl.value || 'My shape';
  wSaveLocal();
  refreshOpenings(); if (typeof wOpenSync === 'function') wOpenSync();
  const has = custom.pieces.length > 0;
  customBtn.style.display = has ? '' : 'none';
  wExtent();
  if (wOpen && has && curShape !== 'custom') chooseShape('custom');
  else if (!has && curShape === 'custom') chooseShape('classic');
  else wQueue();
  wDraw();
}

function inPoly(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const inPiece = (p, x, y) => (p.t === 'circle' ? Math.hypot(x - p.c[0], y - p.c[1]) <= p.r : inPoly(p.pts, x, y));
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  const t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function edgeDist(p, x, y) {
  if (p.t === 'circle') return Math.abs(Math.hypot(x - p.c[0], y - p.c[1]) - p.r);
  let m = 1e9;
  for (let i = 0; i < p.pts.length; i++) { const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length]; m = Math.min(m, segDist(x, y, a[0], a[1], b[0], b[1])); }
  return m;
}
// pick the shape under a point, including its mirrored copy, with a little give so small shapes are easy to hit
function wPieceAt(x, y) {
  const tol = 12 / wS;
  for (let i = custom.pieces.length - 1; i >= 0; i--) {
    const p = custom.pieces[i];
    if (inPiece(p, x, y) || edgeDist(p, x, y) <= tol) return { i, sgn: 1 };
    if (p.mirror && (inPiece(p, -x, y) || edgeDist(p, -x, y) <= tol)) return { i, sgn: -1 };
  }
  return null;
}
const wCentre = (p) => {
  if (p.t === 'circle') return [p.c[0], p.c[1]];
  const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
};

function wLayout() {
  wDpr = Math.min(2, window.devicePixelRatio || 1);
  const cw = Math.max(160, wWrap.clientWidth - 16), ch = Math.max(160, wWrap.clientHeight - 16);
  let ex = 0, ey = 0;   // make room for shapes that stick out a long way
  custom.pieces.forEach((p) => {
    if (p.t === 'circle') { ex = Math.max(ex, Math.abs(p.c[0]) + p.r); ey = Math.max(ey, Math.abs(p.c[1]) + p.r); }
    else p.pts.forEach(([x, y]) => { ex = Math.max(ex, Math.abs(x)); ey = Math.max(ey, Math.abs(y)); });
  });
  const vh = Math.max(H + 7.8, 2 * ey + 1.6);
  let vw = Math.max(W + 6.8, 2 * ex + 1.6);
  const wide = document.body.classList.contains('wide');
  // with the 3D phone hidden, open the drawing area out sideways so there is more room around the phone
  if (wide) vw = Math.max(vw, Math.min(cw / (ch / vh), W + 30));
  wVw = vw; wVh = vh;
  const s = Math.min(cw / vw, ch / vh);
  const w = Math.round(vw * s), h = Math.round(vh * s);
  wCanvas.style.width = w + 'px'; wCanvas.style.height = h + 'px';
  wCanvas.width = Math.round(w * wDpr); wCanvas.height = Math.round(h * wDpr);
  wS = s; wOx = w / 2; wOy = h / 2; wCw = w; wCh = h;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function piecePath(p, sx) {
  wg.beginPath();
  if (p.t === 'circle') wg.arc(toX(p.c[0] * sx), toY(p.c[1]), p.r * wS, 0, Math.PI * 2);
  else { p.pts.forEach((q, i) => (i ? wg.lineTo(toX(q[0] * sx), toY(q[1])) : wg.moveTo(toX(q[0] * sx), toY(q[1])))); wg.closePath(); }
}

// ---- stretch handles: drag the squares on a shape's box to make it wider, narrower, taller or shorter ----
function wBox(p) {
  if (p.t === 'circle') return [p.c[0] - p.r, p.c[1] - p.r, p.c[0] + p.r, p.c[1] + p.r];
  const xs = p.pts.map((q) => q[0]), ys = p.pts.map((q) => q[1]);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
const BOXH = { tl: [0, 1], t: [0.5, 1], tr: [1, 1], r: [1, 0.5], br: [1, 0], b: [0.5, 0], bl: [0, 0], l: [0, 0.5] };
function wBoxPt(bb, id) { const [u, v] = BOXH[id]; return [bb[0] + (bb[2] - bb[0]) * u, bb[1] + (bb[3] - bb[1]) * v]; }
function wToPoly(p) {   // a circle becomes a many-sided shape so it can be stretched into an oval
  if (p.t !== 'circle') return;
  const pts = []; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; pts.push([r2(p.c[0] + Math.cos(a) * p.r), r2(p.c[1] + Math.sin(a) * p.r)]); }
  p.t = 'poly'; p.pts = pts; delete p.c; delete p.r;
}
// scale a shape by fx, fy about the point (ax, ay)
function wScaleAbout(p, ax, ay, fx, fy) {
  if (p.t === 'circle' && Math.abs(fx - fy) < 1e-6) { p.c = [r2(ax + (p.c[0] - ax) * fx), r2(ay + (p.c[1] - ay) * fy)]; p.r = Math.max(0.1, r2(p.r * fx)); return; }
  wToPoly(p);
  if (p.bez) { bzMap(p, (x, y) => [r2(ax + (x - ax) * fx), r2(ay + (y - ay) * fy)]); p.pts = bzFlatten(p.bez); return; }
  p.pts = p.pts.map(([x, y]) => [r2(ax + (x - ax) * fx), r2(ay + (y - ay) * fy)]);
}
function wStretch(fx, fy) {
  const p = custom.pieces[wSel]; if (!p) return;
  wSnap(); const bb = wBox(p); wScaleAbout(p, (bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2, fx, fy);
  customChanged(); wUpdateProps(); wDraw();
}
function wFlip(horiz) {
  const p = custom.pieces[wSel]; if (!p) return;
  wSnap(); const bb = wBox(p), cx = (bb[0] + bb[2]) / 2, cy = (bb[1] + bb[3]) / 2;
  if (p.t === 'circle') { customChanged(); return; }
  if (p.bez) {
    bzMap(p, (x, y) => (horiz ? [r2(2 * cx - x), y] : [x, r2(2 * cy - y)]));
    p.bez.forEach((a) => { [a.ix, a.iy, a.ox, a.oy] = [a.ox, a.oy, a.ix, a.iy]; }); p.bez.reverse(); p.pts = bzFlatten(p.bez);
    customChanged(); wDraw(); return;
  }
  p.pts = p.pts.map(([x, y]) => horiz ? [r2(2 * cx - x), y] : [x, r2(2 * cy - y)]).reverse();
  customChanged(); wDraw();
}
function wCentreOnPhone() {
  const p = custom.pieces[wSel]; if (!p) return;
  wSnap(); const bb = wBox(p), dx = -(bb[0] + bb[2]) / 2, dy = -(bb[1] + bb[3]) / 2;
  if (p.t === 'circle') p.c = [r2(p.c[0] + dx), r2(p.c[1] + dy)];
  else if (p.bez) { bzMap(p, (x, y) => [r2(x + dx), r2(y + dy)]); p.pts = bzFlatten(p.bez); }
  else p.pts = p.pts.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
  customChanged(); wDraw();
}
const MAXH = 30;   // only show corner dots on shapes with a few corners
function wDraw() {
  if (!wOpen || !wCw) return;
  wg.setTransform(wDpr, 0, 0, wDpr, 0, 0);
  wg.clearRect(0, 0, wCw, wCh);
  wg.strokeStyle = 'rgba(0,0,0,.06)'; wg.lineWidth = 1; wg.beginPath();
  for (let x = Math.ceil(-limX()); x <= limX(); x++) { wg.moveTo(toX(x), 0); wg.lineTo(toX(x), wCh); }
  for (let y = Math.ceil(-limY()); y <= limY(); y++) { wg.moveTo(0, toY(y)); wg.lineTo(wCw, toY(y)); }
  wg.stroke();
  wg.beginPath(); rrect(wg, toX(-W / 2), toY(H / 2), W * wS, H * wS, CORNER * wS);
  wg.fillStyle = '#dedbd0'; wg.fill(); wg.strokeStyle = '#8a877b'; wg.lineWidth = 1.5; wg.stroke();
  { const OPd = frontOpenings(CUR); wg.fillStyle = '#c4cbc4';   // the openings in the front: screen window and keypad holes
    if (OPd.winCut) { wg.beginPath(); wg.rect(toX(WIN.x - WIN.w / 2), toY(WIN.y + WIN.h / 2), WIN.w * wS, WIN.h * wS); wg.fill(); }
    OPd.holes.forEach((h) => { wg.beginPath(); wg.rect(toX(h.x - h.w / 2), toY(h.y + h.h / 2), h.w * wS, h.h * wS); wg.fill(); }); }
  wg.fillStyle = '#8a877b'; wg.font = '13px system-ui, sans-serif'; wg.textAlign = 'center';
  wg.fillText('your phone', toX(0), toY(-H / 2 + 1.1));
  custom.pieces.forEach((p, i) => {
    const sel = i === wSel;
    if (p.mirror) {
      piecePath(p, -1); wg.fillStyle = 'rgba(43,93,176,.14)'; wg.fill();
      wg.setLineDash([5, 4]); wg.strokeStyle = 'rgba(43,93,176,.55)'; wg.lineWidth = 1.5; wg.stroke(); wg.setLineDash([]);
    }
    piecePath(p, 1); wg.fillStyle = sel ? 'rgba(43,93,176,.45)' : 'rgba(43,93,176,.3)'; wg.fill();
    wg.strokeStyle = sel ? '#1d4fa3' : '#2b5db0'; wg.lineWidth = sel ? 3 : 1.8; wg.stroke();
  });
  const p = custom.pieces[wSel];
  const dot = (x, y, filled, hollow) => {
    wg.beginPath(); wg.arc(toX(x), toY(y), hollow ? 5 : 8, 0, Math.PI * 2);
    wg.fillStyle = filled ? '#d6332b' : '#fff'; wg.fill(); wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 2; wg.stroke();
  };
  if (p && wTool === 'move') {
    if (p.t === 'circle') dot(p.c[0] + p.r, p.c[1], false, false);
    else if (p.bez) {
      p.bez.forEach((a, i) => { const m = bzAt(a, p.bez[(i + 1) % p.bez.length], 0.5); dot(m[0], m[1], false, true); });
      p.bez.forEach((a, i) => {
        if (!bzShow(p, i)) return;
        [['ix', 'iy'], ['ox', 'oy']].forEach(([kx, ky]) => {
          if (a[kx] === a.x && a[ky] === a.y) return;
          wg.beginPath(); wg.moveTo(toX(a.x), toY(a.y)); wg.lineTo(toX(a[kx]), toY(a[ky])); wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 1.5; wg.stroke();
          wg.beginPath(); wg.arc(toX(a[kx]), toY(a[ky]), 5.5, 0, Math.PI * 2); wg.fillStyle = '#1d4fa3'; wg.fill(); wg.strokeStyle = '#fff'; wg.lineWidth = 1.5; wg.stroke();
        });
      });
      p.bez.forEach((a, i) => dot(a.x, a.y, i === wVert || wVerts.has(i), false));
    }
    else if (p.pts.length <= MAXH) {
      p.pts.forEach((q, i) => { const n = p.pts[(i + 1) % p.pts.length]; dot((q[0] + n[0]) / 2, (q[1] + n[1]) / 2, false, true); });
      p.pts.forEach((q, i) => dot(q[0], q[1], i === wVert || wVerts.has(i), false));
    }
  }
  if (p && wTool === 'move') {
    const bb = wBox(p);
    wg.beginPath(); wg.rect(toX(bb[0]), toY(bb[3]), (bb[2] - bb[0]) * wS, (bb[3] - bb[1]) * wS);
    wg.setLineDash([5, 4]); wg.strokeStyle = 'rgba(29,79,163,.7)'; wg.lineWidth = 1.5; wg.stroke(); wg.setLineDash([]);
    Object.keys(BOXH).forEach((id) => {
      const [bx, by] = wBoxPt(bb, id);
      wg.beginPath(); wg.rect(toX(bx) - 7, toY(by) - 7, 14, 14);
      wg.fillStyle = '#1d4fa3'; wg.fill(); wg.strokeStyle = '#fff'; wg.lineWidth = 2; wg.stroke();
    });
  }
  if (wDrag && wDrag.k === 'marq') {
    const x0 = Math.min(wDrag.px0, wDrag.px1), y0 = Math.min(wDrag.py0, wDrag.py1);
    wg.beginPath(); wg.rect(x0, y0, Math.abs(wDrag.px1 - wDrag.px0), Math.abs(wDrag.py1 - wDrag.py0));
    wg.fillStyle = 'rgba(214,51,43,.10)'; wg.fill(); wg.setLineDash([4, 3]); wg.strokeStyle = '#d6332b'; wg.lineWidth = 1.5; wg.stroke(); wg.setLineDash([]);
  }
  if (wDraft && wDraft.length) {
    wg.beginPath(); wDraft.forEach((q, i) => (i ? wg.lineTo(toX(q[0]), toY(q[1])) : wg.moveTo(toX(q[0]), toY(q[1]))));
    if (wCur) wg.lineTo(toX(wCur[0]), toY(wCur[1]));
    wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 2.5; wg.setLineDash([6, 4]); wg.stroke(); wg.setLineDash([]);
    wDraft.forEach((q, i) => dot(q[0], q[1], i === 0, false));
  }
  if (wPen && wPen.length) {
    const n = wPen.length, seg = (a, b) => wg.bezierCurveTo(toX(a.ox), toY(a.oy), toX(b.ix), toY(b.iy), toX(b.x), toY(b.y));
    wg.beginPath(); wg.moveTo(toX(wPen[0].x), toY(wPen[0].y));
    for (let i = 0; i < n - 1; i++) seg(wPen[i], wPen[i + 1]);
    const dragging = wDrag && wDrag.k === 'penh';
    if (wCur && !dragging) seg(wPen[n - 1], { x: wCur[0], y: wCur[1], ix: wCur[0], iy: wCur[1] });
    wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 2.5; wg.setLineDash([6, 4]); wg.stroke(); wg.setLineDash([]);
    wPen.forEach((a) => [['ix', 'iy'], ['ox', 'oy']].forEach(([kx, ky]) => {
      if (a[kx] === a.x && a[ky] === a.y) return;
      wg.beginPath(); wg.moveTo(toX(a.x), toY(a.y)); wg.lineTo(toX(a[kx]), toY(a[ky])); wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 1.5; wg.stroke();
      wg.beginPath(); wg.arc(toX(a[kx]), toY(a[ky]), 5.5, 0, Math.PI * 2); wg.fillStyle = '#1d4fa3'; wg.fill(); wg.strokeStyle = '#fff'; wg.lineWidth = 1.5; wg.stroke();
    }));
    const nearFirst = wCur && n >= 3 && Math.hypot(toX(wPen[0].x) - toX(wCur[0]), toY(wPen[0].y) - toY(wCur[1])) < 16;
    wPen.forEach((a, i) => { dot(a.x, a.y, i === 0 && nearFirst, false); });
  }
  if (wDrag && wDrag.k === 'draw') {
    wg.beginPath(); wDrag.pts.forEach((q, i) => (i ? wg.lineTo(toX(q[0]), toY(q[1])) : wg.moveTo(toX(q[0]), toY(q[1]))));
    wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 3; wg.lineJoin = 'round'; wg.lineCap = 'round'; wg.stroke();
  }
  if (wDrag && (wDrag.k === 'circle' || wDrag.k === 'box')) {
    wg.beginPath();
    if (wDrag.k === 'circle') wg.arc(toX(wDrag.x0), toY(wDrag.y0), Math.hypot(wDrag.x1 - wDrag.x0, wDrag.y1 - wDrag.y0) * wS, 0, Math.PI * 2);
    else wg.rect(toX(Math.min(wDrag.x0, wDrag.x1)), toY(Math.max(wDrag.y0, wDrag.y1)), Math.abs(wDrag.x1 - wDrag.x0) * wS, Math.abs(wDrag.y1 - wDrag.y0) * wS);
    wg.strokeStyle = '#1d4fa3'; wg.lineWidth = 2.5; wg.setLineDash([6, 4]); wg.stroke(); wg.setLineDash([]);
  }
}

// ---- smoothing helpers (curves for everyone: freehand strokes and the Smooth button) ----
function rdp(pts, eps) {
  if (pts.length < 3) return pts;
  const a = pts[0], b = pts[pts.length - 1];
  let dm = 0, idx = 0;
  for (let i = 1; i < pts.length - 1; i++) { const d = segDist(pts[i][0], pts[i][1], a[0], a[1], b[0], b[1]); if (d > dm) { dm = d; idx = i; } }
  if (dm <= eps) return [a, b];
  return rdp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(rdp(pts.slice(idx), eps));
}
function chaikin(pts, n) {
  let out = pts;
  for (let k = 0; k < n && out.length < 300; k++) {
    const nx = [];
    out.forEach((p, i) => { const q = out[(i + 1) % out.length]; nx.push([p[0] * 0.75 + q[0] * 0.25, p[1] * 0.75 + q[1] * 0.25], [p[0] * 0.25 + q[0] * 0.75, p[1] * 0.25 + q[1] * 0.75]); });
    out = nx;
  }
  return out;
}


// ---- shapes that wrap around the whole phone ----
function ptIn(x, y, pts) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
}
function phoneRim(grow) {   // points all round the phone's outline, grown outwards by `grow` cm
  const hw = W / 2 + grow, hh = H / 2 + grow, r = CORNER + grow, out = [];
  [[hw - r, hh - r, 0], [-hw + r, hh - r, 1], [-hw + r, -hh + r, 2], [hw - r, -hh + r, 3]].forEach(([cx, cy, q]) => {
    for (let i = 0; i <= 8; i++) { const a = (q + i / 8) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  });
  for (let i = 1; i < 6; i++) {
    const u = -1 + 2 * i / 6;
    out.push([u * (hw - r), hh], [u * (hw - r), -hh], [hw, u * (hh - r)], [-hw, u * (hh - r)]);
  }
  return out;
}
function surroundsPhone(pts, sx) {
  const q = sx === 1 ? pts : pts.map(([x, y]) => [x * sx, y]);
  return phoneRim(0.02).every(([x, y]) => ptIn(x, y, q));
}
// centre a traced outline on the phone, turn it to run along the phone, and make it just big enough to hold the phone
function fitAroundPhone(pts, bez) {
  let xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const turn = Math.max(...xs) - Math.min(...xs) > Math.max(...ys) - Math.min(...ys);
  if (turn) pts = pts.map(([x, y]) => [-y, x]);
  xs = pts.map((p) => p[0]); ys = pts.map((p) => p[1]);
  const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
  pts = pts.map(([x, y]) => [x - mx, y - my]);
  const moveBez = (sc) => { if (bez) bzMap({ bez }, (x, y) => { const [a, b] = turn ? [-y, x] : [x, y]; return [r2((a - mx) * sc), r2((b - my) * sc)]; }); };
  const rim = phoneRim(0.3);
  const fits = (s) => { const q = pts.map(([x, y]) => [x * s, y * s]); return rim.every(([x, y]) => ptIn(x, y, q)); };
  let lo = 0.2, hi = 0.2;
  while (!fits(hi) && hi < 60) { lo = hi; hi *= 1.15; }
  if (!fits(hi)) { moveBez(1); return pts; }
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
  moveBez(hi);
  return pts.map(([x, y]) => [r2(x * hi), r2(y * hi)]);
}

// ---- turn a picture into a shape: find the dark (or solid) blob and trace its outline ----
function wLargestBlob(m, w, h) {
  const lab = new Int32Array(w * h), stack = new Int32Array(w * h);
  let best = 0, bestId = 0, id = 0;
  for (let i = 0; i < w * h; i++) {
    if (!m[i] || lab[i]) continue;
    id++; let sp = 0, cnt = 0; stack[sp++] = i; lab[i] = id;
    while (sp) {
      const j = stack[--sp]; cnt++; const x = j % w, y = (j / w) | 0;
      if (x > 0 && m[j - 1] && !lab[j - 1]) { lab[j - 1] = id; stack[sp++] = j - 1; }
      if (x < w - 1 && m[j + 1] && !lab[j + 1]) { lab[j + 1] = id; stack[sp++] = j + 1; }
      if (y > 0 && m[j - w] && !lab[j - w]) { lab[j - w] = id; stack[sp++] = j - w; }
      if (y < h - 1 && m[j + w] && !lab[j + w]) { lab[j + w] = id; stack[sp++] = j + w; }
    }
    if (cnt > best) { best = cnt; bestId = id; }
  }
  const out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) if (lab[i] === bestId) out[i] = 1;
  return { mask: out, size: best };
}
function wTrace(m, w, h) {
  const get = (x, y) => x >= 0 && y >= 0 && x < w && y < h && m[y * w + x] === 1;
  let sx = -1, sy = -1;
  for (let y = 0; y < h && sx < 0; y++) for (let x = 0; x < w; x++) if (get(x, y)) { sx = x; sy = y; break; }
  if (sx < 0) return [];
  const DX = [-1, -1, 0, 1, 1, 1, 0, -1], DY = [0, -1, -1, -1, 0, 1, 1, 1];
  const pts = [[sx, sy]];
  let cx = sx, cy = sy, b = 0;
  for (let g = 0; g < w * h * 4; g++) {
    let found = -1;
    for (let k = 0; k < 8; k++) { const d = (b + k) % 8; if (get(cx + DX[d], cy + DY[d])) { found = d; break; } }
    if (found < 0) break;
    const prev = (found + 7) % 8, bx = cx + DX[prev], by = cy + DY[prev];
    cx += DX[found]; cy += DY[found];
    if (cx === sx && cy === sy) break;
    pts.push([cx, cy]);
    const rx = bx - cx, ry = by - cy; b = 0;
    for (let d = 0; d < 8; d++) if (DX[d] === rx && DY[d] === ry) { b = d; break; }
  }
  return pts;
}

// ---- clean outline: turn the traced edge into a few smooth curves, with sharp corners kept sharp ----
function ctResample(pts, step) {
  const n = pts.length, seg = []; let L = 0;
  for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], d = Math.hypot(b[0] - a[0], b[1] - a[1]); seg.push(d); L += d; }
  const m = Math.max(24, Math.round(L / step)), out = [];
  let i = 0, acc = 0;
  for (let k = 0; k < m; k++) {
    const target = k * L / m;
    while (acc + seg[i] < target && i < n - 1) { acc += seg[i]; i++; }
    const a = pts[i], b = pts[(i + 1) % n], t = seg[i] ? (target - acc) / seg[i] : 0;
    out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return out;
}
function ctKernel(sigma) {
  const r = Math.max(1, Math.ceil(sigma * 3)), w = []; let sum = 0;
  for (let j = -r; j <= r; j++) { const v = Math.exp(-(j * j) / (2 * sigma * sigma)); w.push(v); sum += v; }
  return { r, w: w.map((v) => v / sum) };
}
function ctSmoothClosed(p, sigma) {
  const n = p.length, { r, w } = ctKernel(sigma);
  return p.map((_, i) => { let x = 0, y = 0; for (let j = -r; j <= r; j++) { const q = p[(((i + j) % n) + n) % n], k = w[j + r]; x += q[0] * k; y += q[1] * k; } return [x, y]; });
}
function ctSmoothOpen(p, sigma) {   // the two ends stay exactly where they are, so corners do not get rounded off
  const n = p.length; if (n < 5) return p;
  const { r, w } = ctKernel(sigma);
  const at = (i) => (i < 0 ? [2 * p[0][0] - p[Math.min(n - 1, -i)][0], 2 * p[0][1] - p[Math.min(n - 1, -i)][1]]
    : i > n - 1 ? [2 * p[n - 1][0] - p[Math.max(0, 2 * (n - 1) - i)][0], 2 * p[n - 1][1] - p[Math.max(0, 2 * (n - 1) - i)][1]] : p[i]);
  const out = p.map((_, i) => { let x = 0, y = 0; for (let j = -r; j <= r; j++) { const q = at(i + j), k = w[j + r]; x += q[0] * k; y += q[1] * k; } return [x, y]; });
  out[0] = p[0]; out[n - 1] = p[n - 1];
  return out;
}
function ctCorners(p, k, thr) {
  const n = p.length, ang = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = p[(i - k + n) % n], b = p[i], c = p[(i + k) % n];
    const v1x = b[0] - a[0], v1y = b[1] - a[1], v2x = c[0] - b[0], v2y = c[1] - b[1];
    const l = Math.hypot(v1x, v1y) * Math.hypot(v2x, v2y);
    ang[i] = l ? Math.acos(Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / l))) : 0;
  }
  const out = [];
  for (let i = 0; i < n; i++) {
    if (ang[i] < thr) continue;
    let top = true;
    for (let j = 1; j <= k && top; j++) if (ang[(i - j + n) % n] > ang[i] || ang[(i + j) % n] >= ang[i]) top = false;
    if (top) out.push(i);
  }
  return out;
}
// least-squares cubic Bezier fitting (Schneider, "An Algorithm for Automatically Fitting Digitized Curves")
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1]], vSub = (a, b) => [a[0] - b[0], a[1] - b[1]], vMul = (a, k) => [a[0] * k, a[1] * k];
const vDot = (a, b) => a[0] * b[0] + a[1] * b[1], vLen = (a) => Math.hypot(a[0], a[1]);
const vNorm = (a) => { const l = vLen(a) || 1; return [a[0] / l, a[1] / l]; };
const bzB = (u) => { const m = 1 - u; return [m * m * m, 3 * u * m * m, 3 * u * u * m, u * u * u]; };
function bzEval(b, u) { const w = bzB(u); return [0, 1].map((c) => w[0] * b[0][c] + w[1] * b[1][c] + w[2] * b[2][c] + w[3] * b[3][c]); }
function ftGen(d, first, last, u, t1, t2) {
  const p0 = d[first], p3 = d[last], n = last - first + 1;
  let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
  for (let i = 0; i < n; i++) {
    const w = bzB(u[i]), a1 = vMul(t1, w[1]), a2 = vMul(t2, w[2]);
    c00 += vDot(a1, a1); c01 += vDot(a1, a2); c11 += vDot(a2, a2);
    const tmp = vSub(d[first + i], vAdd(vMul(p0, w[0] + w[1]), vMul(p3, w[2] + w[3])));
    x0 += vDot(a1, tmp); x1 += vDot(a2, tmp);
  }
  const det = c00 * c11 - c01 * c01, seg = vLen(vSub(p3, p0));
  let al = 0, ar = 0;
  if (Math.abs(det) > 1e-12) { al = (x0 * c11 - x1 * c01) / det; ar = (c00 * x1 - c01 * x0) / det; }
  if (Math.abs(det) <= 1e-12 || al < 1e-6 * seg || ar < 1e-6 * seg) { al = ar = seg / 3; }
  return [p0, vAdd(p0, vMul(t1, al)), vAdd(p3, vMul(t2, ar)), p3];
}
function ftReparam(d, first, last, u, b) {
  return u.map((ui, i) => {
    const p = d[first + i], q = bzEval(b, ui), mm = 1 - ui;
    const q1 = [0, 1].map((c) => 3 * (mm * mm * (b[1][c] - b[0][c]) + 2 * mm * ui * (b[2][c] - b[1][c]) + ui * ui * (b[3][c] - b[2][c])));
    const q2 = [0, 1].map((c) => 6 * (mm * (b[2][c] - 2 * b[1][c] + b[0][c]) + ui * (b[3][c] - 2 * b[2][c] + b[1][c])));
    const diff = vSub(q, p), num = vDot(diff, q1), den = vDot(q1, q1) + vDot(diff, q2);
    return den ? Math.max(0, Math.min(1, ui - num / den)) : ui;
  });
}
function ftFit(d, first, last, t1, t2, err, out) {
  if (last - first === 1) { const k = vLen(vSub(d[last], d[first])) / 3; out.push([d[first], vAdd(d[first], vMul(t1, k)), vAdd(d[last], vMul(t2, k)), d[last]]); return; }
  const chord = (f, l) => { const u = [0]; for (let i = f + 1; i <= l; i++) u.push(u[u.length - 1] + vLen(vSub(d[i], d[i - 1]))); const t = u[u.length - 1] || 1; return u.map((v) => v / t); };
  let u = chord(first, last), b = ftGen(d, first, last, u, t1, t2);
  const worst = (bb, uu) => { let m = 0, at = Math.floor((first + last) / 2); for (let i = 1; i < uu.length - 1; i++) { const dd = vSub(bzEval(bb, uu[i]), d[first + i]), v = vDot(dd, dd); if (v >= m) { m = v; at = first + i; } } return [m, at]; };
  let [me, split] = worst(b, u); const tol = err * err;
  if (me < tol) { out.push(b); return; }
  if (me < tol * 16) {
    for (let k = 0; k < 20; k++) {
      u = ftReparam(d, first, last, u, b); b = ftGen(d, first, last, u, t1, t2);
      [me, split] = worst(b, u);
      if (me < tol) { out.push(b); return; }
    }
  }
  split = Math.max(first + 1, Math.min(last - 1, split));
  const tc = vNorm(vMul(vAdd(vSub(d[split - 1], d[split]), vSub(d[split], d[split + 1])), 0.5));
  ftFit(d, first, split, t1, tc, err, out);
  ftFit(d, split, last, vMul(tc, -1), t2, err, out);
}
// closed outline (pixel points) -> anchors with handles
function ctToBez(contour) {
  const base = ctResample(contour, 1), n = base.length;
  const corners = ctCorners(ctSmoothClosed(base, 1.6), 7, 0.9);
  const TOL = 1.7, SIG = 2.4, cubics = [], starts = [];
  if (!corners.length) {
    const sm = ctSmoothClosed(base, SIG), d = sm.concat([sm[0]]), t = vNorm(vSub(sm[1], sm[n - 1]));
    starts.push(0); ftFit(d, 0, d.length - 1, t, vMul(t, -1), TOL, cubics);
  } else {
    corners.forEach((ci, k) => {
      const cj = corners[(k + 1) % corners.length]; let arc = [];
      for (let i = ci; ; i = (i + 1) % n) { arc.push(base[i]); if (i === cj && arc.length > 1) break; if (arc.length > n + 1) break; }
      if (arc.length < 3) { arc = [arc[0], arc[arc.length - 1]]; }
      else arc = ctSmoothOpen(arc, SIG);
      const m = arc.length, t1 = vNorm(vSub(arc[Math.min(m - 1, 5)], arc[0])), t2 = vNorm(vSub(arc[Math.max(0, m - 6)], arc[m - 1]));
      starts.push(cubics.length); ftFit(arc, 0, m - 1, t1, t2, TOL, cubics);
    });
  }
  const bez = cubics.map((c, i) => {
    const prev = cubics[(i - 1 + cubics.length) % cubics.length];
    return { x: c[0][0], y: c[0][1], ox: c[1][0], oy: c[1][1], ix: prev[2][0], iy: prev[2][1], s: starts.includes(i) && corners.length ? 0 : 1 };
  });
  return bez;
}
function wTraceImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('I could not open that picture.')); };
    img.onload = () => {
      try {
        const iw = img.naturalWidth || 300, ih = img.naturalHeight || 300, sc = 520 / Math.max(iw, ih);
        const w = Math.max(8, Math.round(iw * sc)), h = Math.max(8, Math.round(ih * sc)), pad = 2, cw = w + pad * 2, chh = h + pad * 2;
        const c = document.createElement('canvas'); c.width = cw; c.height = chh;
        const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, pad, pad, w, h);
        URL.revokeObjectURL(url);
        const d = g.getImageData(0, 0, cw, chh).data, m = new Uint8Array(cw * chh);
        let clear = 0;
        for (let y = pad; y < pad + h; y++) for (let x = pad; x < pad + w; x++) if (d[(y * cw + x) * 4 + 3] < 128) clear++;
        const useAlpha = clear / (w * h) > 0.03;
        for (let y = pad; y < pad + h; y++) for (let x = pad; x < pad + w; x++) {
          const i = (y * cw + x) * 4, a = d[i + 3] / 255;
          const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * a + 255 * (1 - a);
          m[y * cw + x] = (useAlpha ? a >= 0.5 : lum < 140) ? 1 : 0;
        }
        let ring = 0, ringOn = 0;   // if the edge of the picture is mostly "shape", the shape is the light part
        for (let x = pad; x < pad + w; x++) for (const y of [pad, pad + h - 1]) { ring++; ringOn += m[y * cw + x]; }
        for (let y = pad; y < pad + h; y++) for (const x of [pad, pad + w - 1]) { ring++; ringOn += m[y * cw + x]; }
        if (ringOn / ring > 0.5) for (let y = pad; y < pad + h; y++) for (let x = pad; x < pad + w; x++) m[y * cw + x] = m[y * cw + x] ? 0 : 1;
        const blob = wLargestBlob(m, cw, chh);
        if (blob.size < 40) { resolve(null); return; }
        let pts = wTrace(blob.mask, cw, chh);
        if (pts.length < 3) { resolve(null); return; }
        let bez = null;
        try { bez = ctToBez(pts); if (bez.length < 3 || bez.length > 150) bez = null; } catch (e) { bez = null; }
        if (bez) {   // curves: scale them to centimetres, tip the picture's upside-down y-axis over
          const flat = bzFlatten(bez.map((a) => ({ ...a })));
          const xs = flat.map((q) => q[0]), ys = flat.map((q) => q[1]);
          const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
          const k = 3.2 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
          const out = bez.map((a) => ({ x: (a.x - mx) * k, y: -(a.y - my) * k, ix: (a.ix - mx) * k, iy: -(a.iy - my) * k, ox: (a.ox - mx) * k, oy: -(a.oy - my) * k, s: a.s }));
          resolve({ pts: bzFlatten(out), bez: out }); return;
        }
        let eps = 1.0; pts = rdp(pts, eps);
        while (pts.length > 110) { eps *= 1.25; pts = rdp(pts, eps); }
        if (pts.length < 3) { resolve(null); return; }
        pts = rdp(chaikin(pts, 3), 0.3);   // (fallback) round off the corners so the edge is smooth
        const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
        const mx = (Math.min(...xs) + Math.max(...xs)) / 2, my = (Math.min(...ys) + Math.max(...ys)) / 2;
        const k = 3.2 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
        resolve({ pts: pts.map((q) => [(q[0] - mx) * k, -(q[1] - my) * k]) });
      } catch (err) { reject(new Error('I could not read that picture.')); }
    };
    img.src = url;
  });
}

// ---- the side panel ----
function wUpdateProps() {
  const p = custom.pieces[wSel];
  wHelp.textContent = wPen ? 'Click for a corner, or click and drag for a curve. Click the first dot (or press Finish) to close the shape.' : (wDraft ? 'Tap the first dot (or press Finish) to close your shape.' : HELP[wTool]);
  wChips.innerHTML = '';
  if (!custom.pieces.length) { const e = document.createElement('p'); e.className = 'wnote'; e.textContent = 'Nothing yet. Pick a tool on the left and draw something around the phone.'; wChips.appendChild(e); }
  custom.pieces.forEach((q, i) => {
    const b = document.createElement('button');
    b.className = 'wb' + (i === wSel ? ' on' : ''); b.textContent = (q.t === 'circle' ? 'Circle ' : 'Shape ') + (i + 1);
    b.addEventListener('click', () => { wSel = i; wVert = -1; wVerts = new Set(); wSetTool('move', true); });
    wChips.appendChild(b);
  });
  wProps.innerHTML = '';
  const row = (html) => { const d = document.createElement('div'); d.innerHTML = html; wProps.appendChild(d); return d; };
  if (wDraft || wPen) {
    row('<div class="wrow"><button class="wb primary" id="wFinish">Finish shape</button>' + (wPen ? '<button class="wb" id="wPenBack">Undo last point</button>' : '') + '<button class="wb" id="wCancel">Cancel</button></div>');
    document.getElementById('wFinish').onclick = () => { if (wPen) wFinishPen(); else wFinishPoly(); wDraw(); };
    const pb = document.getElementById('wPenBack'); if (pb) pb.onclick = () => { wPen.pop(); if (!wPen.length) wPen = null; wUpdateProps(); wDraw(); };
    document.getElementById('wCancel').onclick = () => { wDraft = null; wPen = null; wUpdateProps(); wDraw(); };
    return;
  }
  if (!p) {
    if (wClip) { row('<div class="wrow"><button class="wb" id="wPasteOnly">Paste shape</button></div>'); document.getElementById('wPasteOnly').onclick = () => wPastePieces([wClip]); }
    return;
  }
  wProps.insertAdjacentHTML('beforeend', '<h3>Change this shape</h3>');
  row(`<div class="wrow"><button class="wb" id="wBig">Bigger</button><button class="wb" id="wSmall">Smaller</button><button class="wb" id="wTurnL">Turn ↺</button><button class="wb" id="wTurnR">Turn ↻</button><button class="wb" id="wTurn90">Turn 90°</button>
    <button class="wb" id="wSmooth">Smooth</button><button class="wb" id="wCopy">Duplicate</button></div>
    <div class="wrow"><button class="wb" id="wCutB">Cut</button><button class="wb" id="wCopyB">Copy</button><button class="wb" id="wPasteB">Paste</button></div>
    <div class="wrow"><button class="wb" id="wWider">Wider</button><button class="wb" id="wNarrow">Narrower</button><button class="wb" id="wTaller">Taller</button><button class="wb" id="wShorter">Shorter</button>
    <button class="wb" id="wFlipH">Flip ↔</button><button class="wb" id="wFlipV">Flip ↕</button><button class="wb" id="wCentre">Centre on phone</button></div>
    <label>Place on <select id="wOn"><option value="both">Both halves</option><option value="front">Front half</option><option value="back">Back half</option></select></label>
    <label>Thickness <input type="range" id="wDepth" min="0.3" max="1.6" step="0.1"><span id="wDepthV"></span></label>
    <label><input type="checkbox" id="wMirror"> Same on the other side</label>
    <div class="wrow"><button class="wb" id="wPtKind">Curved point</button><button class="wb" id="wDelCorner">Remove corner</button><button class="wb" id="wDelPiece">Delete shape</button></div>
    <div class="wrow"><button class="wb" id="wAllPts">Select all points</button></div>
    <p class="wnote" id="wGrpNote"></p>`);
  const on = document.getElementById('wOn'), dp = document.getElementById('wDepth'), mi = document.getElementById('wMirror');
  on.value = p.on; dp.value = p.depth; mi.checked = p.mirror;
  document.getElementById('wDepthV').textContent = p.depth.toFixed(1) + ' cm';
  on.onchange = () => { wSnap(); p.on = on.value; customChanged(); };
  dp.oninput = () => { p.depth = Number(dp.value); document.getElementById('wDepthV').textContent = p.depth.toFixed(1) + ' cm'; wQueue(); };
  dp.onchange = () => customChanged();
  dp.onpointerdown = () => wSnap();
  mi.onchange = () => { wSnap(); p.mirror = mi.checked; customChanged(); };
  const dc = document.getElementById('wDelCorner');
  dc.style.display = p.t === 'poly' && wVert >= 0 && (p.bez ? p.bez.length : p.pts.length) > 3 ? '' : 'none';
  dc.onclick = wDeleteCorner;
  const pk = document.getElementById('wPtKind');
  pk.style.display = p.bez && wVert >= 0 ? '' : 'none';
  if (p.bez && wVert >= 0 && p.bez[wVert]) {
    const sm = !!p.bez[wVert].s;
    pk.textContent = sm ? 'Make point sharp' : 'Make point curved';
    pk.onclick = () => { wSnap(); bzToggle(p, wVert); wUpdateProps(); customChanged(); };
  }
  document.getElementById('wDelPiece').onclick = wDeletePiece;
  { const ap = document.getElementById('wAllPts'), gn = document.getElementById('wGrpNote');
    ap.style.display = p.t === 'poly' ? '' : 'none'; ap.onclick = wSelectAllPoints;
    gn.textContent = p.t !== 'poly' ? '' : (wVerts.size > 1 ? wVerts.size + ' points picked: drag any one and they all move together. Shift-click a point to add or remove it.' : 'Tip: hold Shift and click several points, or Shift-drag a box round them, then drag them together.'); }
  document.getElementById('wBig').onclick = () => wXform((x, y, cx, cy) => [cx + (x - cx) * 1.15, cy + (y - cy) * 1.15], 1.15);
  document.getElementById('wSmall').onclick = () => wXform((x, y, cx, cy) => [cx + (x - cx) / 1.15, cy + (y - cy) / 1.15], 1 / 1.15);
  const turn = (a) => () => wXform((x, y, cx, cy) => { const dx = x - cx, dy = y - cy, c = Math.cos(a), s = Math.sin(a); return [cx + dx * c - dy * s, cy + dx * s + dy * c]; }, 1);
  document.getElementById('wTurnL').onclick = turn(Math.PI / 12);
  document.getElementById('wTurnR').onclick = turn(-Math.PI / 12);
  document.getElementById('wTurn90').onclick = turn(Math.PI / 2);
  document.getElementById('wWider').onclick = () => wStretch(1.15, 1);
  document.getElementById('wNarrow').onclick = () => wStretch(1 / 1.15, 1);
  document.getElementById('wTaller').onclick = () => wStretch(1, 1.15);
  document.getElementById('wShorter').onclick = () => wStretch(1, 1 / 1.15);
  document.getElementById('wFlipH').onclick = () => wFlip(true);
  document.getElementById('wFlipV').onclick = () => wFlip(false);
  document.getElementById('wCentre').onclick = wCentreOnPhone;
  document.getElementById('wCutB').onclick = wCutPiece;
  document.getElementById('wCopyB').onclick = () => wCopyPiece(false);
  const pasteB = document.getElementById('wPasteB'); pasteB.disabled = !wClip; pasteB.onclick = () => wPastePieces(wClip ? [wClip] : null);
  document.getElementById('wSmooth').onclick = () => {
    const q = custom.pieces[wSel]; if (!q || q.t !== 'poly') { wMsgSet('Circles are already smooth.'); return; }
    if (q.bez) {   // curves: turn every sharp point into a curved one
      wSnap(); q.bez.forEach((a, i) => { if (!a.s) bzToggle(q, i); }); wUpdateProps(); customChanged(); wMsgSet('Every point is now curved. Double-click a point to make it sharp again.'); return;
    }
    if (q.pts.length > 150) { wMsgSet('That shape is already very smooth.'); return; }
    wSnap(); q.pts = chaikin(q.pts, 1).map((v) => v.map(r2)); delete q.bez; wVert = -1; wVerts = new Set(); wUpdateProps(); customChanged();
  };
  document.getElementById('wCopy').onclick = () => {
    const q = custom.pieces[wSel]; if (!q) return; wSnap();
    const c = JSON.parse(JSON.stringify(q));
    if (c.t === 'circle') c.c = [c.c[0] + 0.6, c.c[1] - 0.6];
    else if (c.bez) { bzMap(c, (x, y) => [x + 0.6, y - 0.6]); c.pts = bzFlatten(c.bez); }
    else c.pts = c.pts.map((v) => [v[0] + 0.6, v[1] - 0.6]);
    custom.pieces.push(c); wSel = custom.pieces.length - 1; wVert = -1; wVerts = new Set(); wUpdateProps(); customChanged();
  };
}
function wXform(fn, rscale) {
  const p = custom.pieces[wSel]; if (!p) return;
  wSnap(); const [cx, cy] = wCentre(p);
  if (p.t === 'circle') p.r = Math.max(0.1, Math.min(20, r2(p.r * rscale)));
  else if (p.bez) { bzMap(p, (x, y) => fn(x, y, cx, cy).map(r2)); p.pts = bzFlatten(p.bez); }
  else p.pts = p.pts.map(([x, y]) => fn(x, y, cx, cy).map(r2));
  customChanged();
}

// ---- cut, copy and paste (also through the real clipboard, so a shape can go to another tab or design) ----
let wClip = null, wPasteN = 0;
const wClipJson = (p) => JSON.stringify({ app: 'bone-phone-shape', version: 1, name: custom.name, units: 'cm', origin: 'centre of the phone, y up', pieces: [wPieceOut(p)] });
function wShiftPiece(c, dx, dy) {
  if (c.t === 'circle') c.c = [r2(c.c[0] + dx), r2(c.c[1] + dy)];
  else if (c.bez) { bzMap(c, (x, y) => [r2(x + dx), r2(y + dy)]); c.pts = bzFlatten(c.bez); }
  else c.pts = c.pts.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
}
function wCopyPiece(quiet) {
  const p = custom.pieces[wSel]; if (!p) { wMsgSet('Pick a shape first.'); return false; }
  wClip = JSON.parse(JSON.stringify(p)); wPasteN = 0;
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(wClipJson(p)).catch(() => {}); } catch (e) { /* ignore */ }
  if (!quiet) { wMsgSet('Copied. Press Paste (or Ctrl/Cmd+V) to add it again.'); wUpdateProps(); }
  return true;
}
function wCutPiece() { if (wCopyPiece(true)) { wDeletePiece(); wMsgSet('Cut. Press Paste (or Ctrl/Cmd+V) to put it back.'); } }
function wPastePieces(pieces) {
  if (!pieces || !pieces.length) { wMsgSet('There is nothing to paste yet. Copy or cut a shape first.'); return; }
  wSnap(); wPasteN++;
  pieces.forEach((q) => { const c = JSON.parse(JSON.stringify(q)); wShiftPiece(c, 0.6 * wPasteN, -0.6 * wPasteN); custom.pieces.push(c); });
  wSel = custom.pieces.length - 1; wVert = -1; wVerts = new Set();
  if (wTool !== 'move') wSetTool('move', true);
  wUpdateProps(); customChanged();
}
const wTyping = (t) => t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName) && t.type !== 'range' && t.type !== 'checkbox';
document.addEventListener('copy', (e) => {
  if (!wOpen || wTyping(e.target) || wSel < 0 || !custom.pieces[wSel]) return;
  wCopyPiece(true); e.clipboardData.setData('text/plain', wClipJson(custom.pieces[wSel])); e.preventDefault(); wMsgSet('Copied.');
});
document.addEventListener('cut', (e) => {
  if (!wOpen || wTyping(e.target) || wSel < 0 || !custom.pieces[wSel]) return;
  const json = wClipJson(custom.pieces[wSel]); wCutPiece(); e.clipboardData.setData('text/plain', json); e.preventDefault();
});
document.addEventListener('paste', (e) => {
  if (!wOpen || wTyping(e.target)) return;
  e.preventDefault();
  let pieces = null;
  try { const t = e.clipboardData.getData('text/plain'); if (t && t.indexOf('bone-phone-shape') >= 0) pieces = wSanitise(JSON.parse(t)).pieces; } catch (err) { pieces = null; }
  wPastePieces(pieces && pieces.length ? pieces : (wClip ? [wClip] : null));
});
function wDeletePiece() { if (wSel < 0) return; wSnap(); custom.pieces.splice(wSel, 1); wSel = -1; wVert = -1; wVerts = new Set(); wUpdateProps(); customChanged(); }
function wDeleteCorner() {
  const p = custom.pieces[wSel]; if (!p || p.t !== 'poly' || wVert < 0) return;
  if (p.bez) { if (p.bez.length <= 3) return; wSnap(); p.bez.splice(wVert, 1); p.pts = bzFlatten(p.bez); wVert = -1; wVerts = new Set(); wUpdateProps(); customChanged(); return; }
  if (p.pts.length <= 3) return; wSnap(); p.pts.splice(wVert, 1); wVert = -1; wVerts = new Set(); wUpdateProps(); customChanged(); }
function wFinishPoly() {
  if (!wDraft || wDraft.length < 3) { wMsgSet('A shape needs at least 3 corners.'); return; }
  const pts = wDraft; wDraft = null; wAdd({ t: 'poly', pts });
}
function wFinishPen() {
  if (!wPen || wPen.length < 3) { wMsgSet('A shape needs at least 3 points.'); return; }
  const bez = wPen; wPen = null; wAdd({ t: 'poly', pts: bzFlatten(bez), bez });
}
function wAdd(p) {
  wSnap();
  const cx = p.t === 'circle' ? p.c[0] : p.pts.reduce((a, q) => a + q[0], 0) / p.pts.length;
  Object.assign(p, { depth: 0.8, on: 'both', mirror: cx > 0.3 });
  custom.pieces.push(p); wSel = custom.pieces.length - 1; wVert = -1; wVerts = new Set();
  wSetTool('move', true); customChanged();
}
function wSetTool(t, keepSel) {
  wTool = t; wDraft = null; wPen = null; wDrag = null;
  if (!keepSel && t !== 'move') { wSel = -1; wVert = -1; wVerts = new Set(); }
  document.querySelectorAll('#wTools [data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t));
  wCanvas.style.cursor = t === 'move' ? 'default' : 'crosshair';
  wUpdateProps(); wDraw();
}
document.querySelectorAll('#wTools [data-tool]').forEach((b) => b.addEventListener('click', () => wSetTool(b.dataset.tool)));

function wPx(e) { const r = wCanvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
function wHit(px, py) {
  const p = custom.pieces[wSel]; if (!p) return null;
  const R = 15;
  const boxHit = () => {
    const bb = wBox(p);
    for (const id of Object.keys(BOXH)) { const [bx, by] = wBoxPt(bb, id); if (Math.abs(toX(bx) - px) <= 13 && Math.abs(toY(by) - py) <= 13) return { k: 'box', h: id }; }
    return null;
  };
  if (p.t === 'circle') return boxHit() || (Math.hypot(toX(p.c[0] + p.r) - px, toY(p.c[1]) - py) <= R ? { k: 'rad' } : null);
  if (p.bez) {
    const n = p.bez.length;
    for (let i = 0; i < n; i++) {
      if (!bzShow(p, i)) continue;
      const a = p.bez[i];
      for (const w of ['i', 'o']) { if (a[w + 'x'] === a.x && a[w + 'y'] === a.y) continue; if (Math.hypot(toX(a[w + 'x']) - px, toY(a[w + 'y']) - py) <= 12) return { k: 'bh', i, w }; }
    }
    for (let i = 0; i < n; i++) if (Math.hypot(toX(p.bez[i].x) - px, toY(p.bez[i].y) - py) <= R) return { k: 'ba', i };
    const bhx = boxHit(); if (bhx) return bhx;
    for (let i = 0; i < n; i++) { const m = bzAt(p.bez[i], p.bez[(i + 1) % n], 0.5); if (Math.hypot(toX(m[0]) - px, toY(m[1]) - py) <= R - 4) return { k: 'bmid', i }; }
    return null;
  }
  if (p.pts.length <= MAXH) {
    for (let i = 0; i < p.pts.length; i++) if (Math.hypot(toX(p.pts[i][0]) - px, toY(p.pts[i][1]) - py) <= R) return { k: 'v', i };
  }
  const bh = boxHit(); if (bh) return bh;
  if (p.pts.length > MAXH) return null;
  for (let i = 0; i < p.pts.length; i++) {
    const a = p.pts[i], b = p.pts[(i + 1) % p.pts.length];
    if (Math.hypot(toX((a[0] + b[0]) / 2) - px, toY((a[1] + b[1]) / 2) - py) <= R - 4) return { k: 'mid', i };
  }
  return null;
}
wCanvas.addEventListener('pointerdown', (e) => {
  e.preventDefault(); wCanvas.focus({ preventScroll: true });
  try { wCanvas.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
  const [px, py] = wPx(e); const [x, y] = fromPx(px, py); const [sx, sy] = clampPt(snap(x), snap(y));
  if (wTool === 'move') {
    const h = wHit(px, py);
    const sp = custom.pieces[wSel];
    if (h && (h.k === 'v' || h.k === 'ba') && e.shiftKey) {   // shift-click adds or removes a point from the group
      if (wVert >= 0) wVerts.add(wVert);
      if (wVerts.has(h.i)) { wVerts.delete(h.i); if (wVert === h.i) wVert = wVerts.size ? [...wVerts][wVerts.size - 1] : -1; }
      else { wVerts.add(h.i); wVert = h.i; }
      wUpdateProps(); wDraw(); return;
    }
    if (h && (h.k === 'v' || h.k === 'ba') && wVerts.size > 1 && wVerts.has(h.i)) {   // drag the whole group together
      wSnap(); wVert = h.i;
      wDrag = { k: 'grp', x0: x, y0: y, orig: JSON.parse(JSON.stringify(sp)), moved: false };
    } else if (h) {
      wSnap(); wDrag = { k: h.k, i: h.i, w: h.w, moved: false };
      if (h.k === 'ba' || h.k === 'bh' || h.k === 'v') { wVert = h.i; wVerts = new Set([h.i]); wUpdateProps(); }
      if (h.k === 'ba') wDrag = { k: 'ba', i: h.i, x0: x, y0: y, orig: JSON.parse(JSON.stringify(custom.pieces[wSel])), moved: false };
      if (h.k === 'box') wDrag = { k: 'stretch', h: h.h, orig: JSON.parse(JSON.stringify(custom.pieces[wSel])), moved: false };
    } else if (e.shiftKey && sp && sp.t === 'poly') {   // shift-drag on empty space draws a box that picks up the points inside it
      wDrag = { k: 'marq', px0: px, py0: py, px1: px, py1: py, moved: false };
    } else {
      const hit = wPieceAt(x, y);
      const i = hit ? hit.i : -1;
      if (i !== wSel) { wSel = i; wVert = -1; wVerts = new Set(); wVerts = new Set(); wUpdateProps(); }
      else if (!hit) { wVerts = new Set(); wVert = -1; wVerts = new Set(); wUpdateProps(); }
      if (hit) { wSnap(); wDrag = { k: 'move', x0: x, y0: y, sgn: hit.sgn, orig: JSON.parse(JSON.stringify(custom.pieces[i])), moved: false }; }
    }
  } else if (wTool === 'pen') {
    const f = wPen && wPen[0];
    if (f && wPen.length >= 3 && Math.hypot(toX(f.x) - px, toY(f.y) - py) < 16) { wFinishPen(); wDraw(); return; }
    const a = { x: sx, y: sy, ix: sx, iy: sy, ox: sx, oy: sy, s: 0 };
    wPen = (wPen || []).concat([a]); wCur = [sx, sy]; wDrag = { k: 'penh', a, moved: false }; wUpdateProps();
  } else if (wTool === 'draw') {
    wDrag = { k: 'draw', pts: [[x, y]] };
  } else if (wTool === 'poly') {
    if (wDraft && wDraft.length >= 3 && Math.hypot(toX(wDraft[0][0]) - px, toY(wDraft[0][1]) - py) < 16) { wFinishPoly(); wDraw(); return; }
    wDraft = (wDraft || []).concat([[sx, sy]]); wCur = [sx, sy]; wUpdateProps();
  } else { wDrag = { k: wTool, x0: sx, y0: sy, x1: sx, y1: sy }; }
  wDraw();
});
wCanvas.addEventListener('pointermove', (e) => {
  const [px, py] = wPx(e); const [x, y] = fromPx(px, py); const [sx, sy] = clampPt(snap(x), snap(y));
  wCur = [sx, sy];
  const p = custom.pieces[wSel];
  if (wDrag) {
    wDrag.moved = true;
    if (wDrag.k === 'circle' || wDrag.k === 'box') { wDrag.x1 = sx; wDrag.y1 = sy; }
    else if (wDrag.k === 'marq') { wDrag.px1 = px; wDrag.py1 = py; }
    else if (wDrag.k === 'grp' && p) {
      const dx = snap(x - wDrag.x0), dy = snap(y - wDrag.y0), o = wDrag.orig;
      if (p.bez) {
        wVerts.forEach((i) => { const a = p.bez[i], b = o.bez[i]; if (!a || !b) return; a.x = b.x + dx; a.y = b.y + dy; a.ix = b.ix + dx; a.iy = b.iy + dy; a.ox = b.ox + dx; a.oy = b.oy + dy; });
        p.pts = bzFlatten(p.bez);
      } else wVerts.forEach((i) => { if (o.pts[i]) p.pts[i] = clampPt(o.pts[i][0] + dx, o.pts[i][1] + dy); });
      wQueue();
    }
    else if (wDrag.k === 'draw') {
      const last = wDrag.pts[wDrag.pts.length - 1];
      if (Math.hypot(toX(last[0]) - px, toY(last[1]) - py) > 3) wDrag.pts.push(clampPt(x, y));
    } else if (wDrag.k === 'move' && p) {
      const dx = snap(x - wDrag.x0) * wDrag.sgn, dy = snap(y - wDrag.y0), o = wDrag.orig;
      if (p.t === 'circle') p.c = [o.c[0] + dx, o.c[1] + dy];
      else if (o.bez) { p.bez = JSON.parse(JSON.stringify(o.bez)); bzMap(p, (x1, y1) => [x1 + dx, y1 + dy]); p.pts = bzFlatten(p.bez); }
      else p.pts = o.pts.map((q) => [q[0] + dx, q[1] + dy]);
      wQueue();
    } else if (wDrag.k === 'penh') {
      const a = wDrag.a;
      if (Math.hypot(toX(x) - toX(a.x), toY(y) - toY(a.y)) > 4) { a.ox = x; a.oy = y; a.ix = 2 * a.x - x; a.iy = 2 * a.y - y; a.s = 1; }
    } else if (wDrag.k === 'ba' && p && p.bez) {
      const dx = snap(x - wDrag.x0), dy = snap(y - wDrag.y0), o = wDrag.orig.bez[wDrag.i], a = p.bez[wDrag.i];
      a.x = o.x + dx; a.y = o.y + dy; a.ix = o.ix + dx; a.iy = o.iy + dy; a.ox = o.ox + dx; a.oy = o.oy + dy;
      p.pts = bzFlatten(p.bez); wQueue();
    } else if (wDrag.k === 'bh' && p && p.bez) {
      const a = p.bez[wDrag.i], w = wDrag.w, v = w === 'i' ? 'o' : 'i';
      a[w + 'x'] = x; a[w + 'y'] = y;
      if (e.altKey) a.s = 0;
      if (a.s) {   // a smooth point keeps its two handles in one straight line
        const L = Math.hypot(a[v + 'x'] - a.x, a[v + 'y'] - a.y), d = Math.hypot(x - a.x, y - a.y) || 1, len = L || d;
        a[v + 'x'] = a.x - (x - a.x) / d * len; a[v + 'y'] = a.y - (y - a.y) / d * len;
      }
      p.pts = bzFlatten(p.bez); wQueue();
    } else if (wDrag.k === 'bmid' && p && p.bez) {
      const j = bzSplit(p.bez, wDrag.i, 0.5); wVert = j; p.pts = bzFlatten(p.bez);
      wDrag = { k: 'ba', i: j, x0: x, y0: y, orig: JSON.parse(JSON.stringify(p)), moved: true }; wQueue();
    } else if (wDrag.k === 'v' && p) { p.pts[wDrag.i] = [sx, sy]; wQueue(); }
    else if (wDrag.k === 'mid' && p) { p.pts.splice(wDrag.i + 1, 0, [sx, sy]); wDrag = { k: 'v', i: wDrag.i + 1, moved: true }; wVert = wDrag.i; wQueue(); }
    else if (wDrag.k === 'stretch' && p) {
      const o = wDrag.orig, bb = wBox(o), id = wDrag.h, [u, v] = BOXH[id];
      const ax = u === 1 ? bb[0] : (u === 0 ? bb[2] : (bb[0] + bb[2]) / 2), ay = v === 1 ? bb[1] : (v === 0 ? bb[3] : (bb[1] + bb[3]) / 2);
      const w0 = Math.max(0.01, bb[2] - bb[0]), h0 = Math.max(0.01, bb[3] - bb[1]);
      let fx = u === 0.5 ? 1 : (x - ax) / (u === 1 ? w0 : -w0), fy = v === 0.5 ? 1 : (y - ay) / (v === 1 ? h0 : -h0);
      if (u !== 0.5 && v !== 0.5) { const f = Math.max(fx, fy); fx = f; fy = f; }   // corners keep the shape's proportions
      fx = Math.max(0.15 / w0, fx); fy = Math.max(0.15 / h0, fy);
      const q = JSON.parse(JSON.stringify(o));
      if (o.t === 'circle' && (u === 0.5 || v === 0.5)) { fx = fy = (u === 0.5 ? fy : fx); }
      wScaleAbout(q, ax, ay, fx, fy);
      custom.pieces[wSel] = Object.assign(p, q); if (q.t === 'poly') { delete p.c; delete p.r; }
      wQueue();
    }
    else if (wDrag.k === 'rad' && p) { p.r = Math.max(0.1, snap(Math.hypot(sx - p.c[0], sy - p.c[1]))); wQueue(); }
  }
  if (wDrag || wDraft || wPen) wDraw();
});
function wSelectAllPoints() {
  const p = custom.pieces[wSel]; if (!p || p.t !== 'poly') return;
  const n = p.bez ? p.bez.length : p.pts.length;
  wVerts = new Set(Array.from({ length: n }, (_, i) => i)); wVert = n - 1; wUpdateProps(); wDraw();
}
function wPointerEnd() {
  if (!wDrag) return;
  const d = wDrag; wDrag = null;
  if (d.k === 'circle') { const r = Math.hypot(d.x1 - d.x0, d.y1 - d.y0); if (r >= 0.2) wAdd({ t: 'circle', c: [d.x0, d.y0], r: snap(r) || 0.2 }); }
  else if (d.k === 'box') { if (Math.abs(d.x1 - d.x0) >= 0.2 && Math.abs(d.y1 - d.y0) >= 0.2) wAdd({ t: 'poly', pts: [[d.x0, d.y0], [d.x1, d.y0], [d.x1, d.y1], [d.x0, d.y1]] }); }
  else if (d.k === 'draw') {
    const simp = rdp(d.pts, 0.07);
    if (simp.length >= 3) { const sm = chaikin(simp, 2).map((v) => v.map(r2)); wAdd({ t: 'poly', pts: sm }); }
    else wMsgSet('Draw a bigger loop and let go to make a shape.');
  } else if (d.k === 'penh') { wUpdateProps(); }
  else if (d.k === 'marq') {
    const p = custom.pieces[wSel];
    if (p && d.moved) {
      const x0 = Math.min(d.px0, d.px1), x1 = Math.max(d.px0, d.px1), y0 = Math.min(d.py0, d.py1), y1 = Math.max(d.py0, d.py1);
      const src = p.bez ? p.bez.map((a) => [a.x, a.y]) : p.pts;
      if (wVert >= 0) wVerts.add(wVert);
      src.forEach((q, i) => { const X = toX(q[0]), Y = toY(q[1]); if (X >= x0 && X <= x1 && Y >= y0 && Y <= y1) wVerts.add(i); });
      wVert = wVerts.size ? [...wVerts][wVerts.size - 1] : -1;
    }
    wUpdateProps();
  }
  else { if (d.moved || d.k === 'v' || d.k === 'stretch') customChanged(); wUpdateProps(); }
  wDraw();
}
wCanvas.addEventListener('dblclick', (e) => {
  const p = custom.pieces[wSel]; if (wTool !== 'move' || !p || !p.bez) return;
  const [px, py] = wPx(e);
  for (let i = 0; i < p.bez.length; i++) if (Math.hypot(toX(p.bez[i].x) - px, toY(p.bez[i].y) - py) <= 15) { wSnap(); wVert = i; bzToggle(p, i); wUpdateProps(); customChanged(); return; }
});
wCanvas.addEventListener('pointerup', wPointerEnd);
wCanvas.addEventListener('pointercancel', wPointerEnd);

function wUndo() {
  const prev = wHist.pop();
  if (!prev) { wMsgSet('Nothing to undo.'); return; }
  custom = JSON.parse(prev); wSel = -1; wVert = -1; wVerts = new Set(); wDraft = null; wPen = null; wNameEl.value = custom.name;
  wUpdateProps(); customChanged();
}
document.getElementById('wUndo').addEventListener('click', wUndo);
// start again, with a warning first
function wClearUI(ask) {
  const n = custom.pieces.length;
  if (ask) {
    wClearBox.innerHTML = `<div class="wwarn"><b>Start again?</b> This will delete ${n === 1 ? 'your shape' : 'all ' + n + ' of your shapes'}. You can press Undo straight afterwards to get ${n === 1 ? 'it' : 'them'} back.</div>
      <div class="wrow"><button class="wb danger" id="wClearYes">Yes, start again</button><button class="wb" id="wClearNo">No, keep my shapes</button></div>`;
    document.getElementById('wClearYes').onclick = () => { wSnap(); custom.pieces = []; wSel = -1; wVert = -1; wVerts = new Set(); wClearUI(false); wUpdateProps(); customChanged(); wMsgSet('All clear. Press Undo if you change your mind.'); };
    document.getElementById('wClearNo').onclick = () => wClearUI(false);
    wClearBox.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else {
    wClearBox.innerHTML = '<button class="wb" id="wClear">Clear everything</button>';
    document.getElementById('wClear').onclick = () => { if (!custom.pieces.length) { wMsgSet('There is nothing to clear yet.'); return; } wClearUI(true); };
  }
}
wNameEl.addEventListener('change', () => { custom.name = wNameEl.value || 'My shape'; customChanged(); });
const slug = () => (custom.name || 'shape').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shape';
document.getElementById('wSave').addEventListener('click', () => {
  custom.name = wNameEl.value || 'My shape';
  saveFile(new Blob([JSON.stringify(wExport(), null, 1)], { type: 'application/json' }), `bone-phone-shape-${slug()}.json`);
  wMsgSet('Saved as a file. Load it again with Load file, or share it with a friend.');
});
const wFile = document.getElementById('wFile'), wPicFile = document.getElementById('wPicFile');
document.getElementById('wLoad').addEventListener('click', () => wFile.click());
wFile.addEventListener('change', async () => {
  const f = wFile.files && wFile.files[0]; wFile.value = '';
  if (!f) return;
  try {
    const loaded = wSanitise(JSON.parse(await f.text()));
    wSnap(); custom = loaded; wSel = -1; wVert = -1; wVerts = new Set(); wNameEl.value = custom.name;
    wUpdateProps(); customChanged();
    wMsgSet(`Loaded ${custom.pieces.length} shape${custom.pieces.length === 1 ? '' : 's'}.`);
  } catch (err) { wMsgSet(err && err.message ? err.message : 'Could not read that file.'); }
});
document.getElementById('wPic').addEventListener('click', () => wPicFile.click());
wPicFile.addEventListener('change', async () => {
  const f = wPicFile.files && wPicFile.files[0]; wPicFile.value = '';
  if (!f) return;
  try {
    const tr = await wTraceImage(f);
    if (!tr) { wMsgSet('I could not find a shape in that sketch. Try a bold, filled-in dark shape on plain white paper, in good light.'); return; }
    const fitted = fitAroundPhone(tr.pts, tr.bez);
    if (tr.bez) wAdd({ t: 'poly', pts: bzFlatten(tr.bez), bez: tr.bez }); else wAdd({ t: 'poly', pts: fitted });
    wLayout(); wDraw();
    wMsgSet('Your sketch now wraps round the phone. Use Bigger or Smaller to change the size, Turn to rotate it, and drag it to move it.');
  } catch (err) { wMsgSet(err && err.message ? err.message : 'I could not use that picture.'); }
});
document.getElementById('wStl').addEventListener('click', () => {
  if (custom.pieces.length && curShape !== 'custom') chooseShape('custom');
  document.getElementById('btnStl').click();
  wMsgSet(custom.pieces.length ? 'Both case halves are in the STL, with your shape joined on. A front-view JPEG comes with it, so you can show people your design.' : 'Downloading the plain case, you have not drawn anything yet.');
});
const wTemplate = document.getElementById('wTemplate');
wTemplate.addEventListener('change', () => {
  const k = wTemplate.value; wTemplate.value = '';
  if (!k) return;
  const hw = W / 2, hh = H / 2, ell = (cx, cy, rx, ry) => Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return [snap(cx + Math.cos(a) * rx), snap(cy + Math.sin(a) * ry)]; });
  const piece = (pts, o = {}) => ({ t: 'poly', pts: pts.map(([x, y]) => [r2(x), r2(y)]), depth: 0.8, on: 'both', mirror: false, ...o });
  const earAt = (cx, cy, rx, ry, rot) => Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * Math.PI * 2, ex = Math.cos(a) * rx, ey = Math.sin(a) * ry; return [cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot)]; });
  const T = {
    cat: DECOR_POLY.cat.map((r) => piece(r)),   // the Cat case: ears and the curly tail
    dog: [-1, 1].map((sx) => piece(earAt(sx * (hw + 0.3), hh - 1.5, 0.65, 1.05, sx * 0.25), { depth: 0.6, on: 'front' }))
      .concat([piece(rrPoly(0.7, 0.6, 0.55).map(([x, y]) => [x, y - hh - 0.55]), { depth: 0.5, on: 'back' })]),   // floppy ears and a tongue
    castle: DECOR_POLY.castle.map((r) => piece(r)),
    rocket: DECOR_POLY.rocket.map((r) => piece(r)),
    bunny: [{ t: 'poly', pts: ell(snap(hw - 1.3), snap(hh + 1.4), 0.7, 1.9), depth: 0.6, on: 'front', mirror: true }],
    crown: [{ t: 'poly', pts: [[-hw + 0.3, hh - 0.4], [-hw + 0.3, hh + 1.4], [-hw / 2, hh + 0.5], [0, hh + 1.6], [hw / 2, hh + 0.5], [hw - 0.3, hh + 1.4], [hw - 0.3, hh - 0.4]].map((q) => [snap(q[0]), snap(q[1])]), depth: 0.8, on: 'both', mirror: false }],
  }[k];
  if (!T) return;
  wSnap(); T.forEach((p) => custom.pieces.push(p)); wSel = custom.pieces.length - 1; wVert = -1; wVerts = new Set();
  wUpdateProps(); customChanged();
});

// ---- Openings: resize or remove the screen window and the keypad holes ----
const wOpenBox = document.getElementById('wOpen');
const wOpenRows = {};
function wOpenField(parent, key, label, lo, hi) {
  const l = document.createElement('label'); l.className = 'wopt'; l.textContent = label + ' ';
  const i = document.createElement('input'); i.type = 'number'; i.step = '1'; i.min = lo; i.max = hi;
  i.addEventListener('change', () => {
    const o = wOpenGet(); wSnap();
    o[key] = Math.min(hi, Math.max(lo, Math.round(Number(i.value) || 0)));
    wOpenApply();
  });
  l.appendChild(i); parent.appendChild(l); wOpenRows[key] = i; return l;
}
function wOpenGet() { return custom.open || (custom.open = { ...OPEN_BASE }); }
function wOpenApply() { wSaveLocal(); refreshOpenings(); wOpenSync(); wDraw(); }
function wOpenSelect(parent, key, label, opts, onPick) {
  const l = document.createElement('label'); l.className = 'wopt wsel'; l.textContent = label;
  const s = document.createElement('select');
  opts.forEach(([v, t]) => { const o = document.createElement('option'); o.value = v; o.textContent = t; s.appendChild(o); });
  s.addEventListener('change', () => { const o = wOpenGet(); wSnap(); o[key] = s.value; onPick(o, s.value); wOpenApply(); });
  l.appendChild(s); parent.appendChild(l); wOpenRows[key] = s; return s;
}
if (wOpenBox) {
  const scr = document.createElement('div'), key = document.createElement('div');
  wOpenSelect(wOpenBox, 'screen', 'Screen window', [['standard', 'Standard'], ['custom', 'My size'], ['none', 'None (solid front)']], (o, v) => {
    if (v === 'custom' && !o.sw) { o.sw = Math.round(CUR.WIN.w * 10); o.sh = Math.round(CUR.WIN.h * 10); o.sx = 0; o.sy = 0; }
  });
  wOpenBox.appendChild(scr); scr.className = 'wopts';
  wOpenField(scr, 'sw', 'Width mm', 5, 150); wOpenField(scr, 'sh', 'Height mm', 5, 150); wOpenField(scr, 'sx', 'Across mm', -60, 60); wOpenField(scr, 'sy', 'Up/down mm', -80, 80);
  wOpenSelect(wOpenBox, 'keys', 'Keypad', [['caps', 'Printed keycaps (15 small holes)'], ['big', 'One big opening (for a keypad you buy)'], ['none', 'No opening']], (o, v) => {
    if (v === 'big' && !o.kw) Object.assign(o, keyBlock(CUR));
  });
  wOpenBox.appendChild(key); key.className = 'wopts';
  wOpenField(key, 'kw', 'Width mm', 5, 150); wOpenField(key, 'kh', 'Height mm', 5, 150); wOpenField(key, 'kx', 'Across mm', -60, 60); wOpenField(key, 'ky', 'Up/down mm', -80, 80);
  wOpenRows.scr = scr; wOpenRows.key = key;
}
function wOpenSync() {
  if (!wOpenBox) return;
  const o = custom.open || OPEN_BASE;
  ['screen', 'keys'].forEach((k) => { wOpenRows[k].value = o[k]; });
  ['sw', 'sh', 'sx', 'sy', 'kw', 'kh', 'kx', 'ky'].forEach((k) => { wOpenRows[k].value = o[k]; });
  wOpenRows.scr.hidden = o.screen !== 'custom'; wOpenRows.key.hidden = o.keys !== 'big';
}
wOpenSync();
function openWorkshop() {
  if (CUR.id !== 'cheap') switchPhone('cheap');   // the Workshop always designs for the Funny phone
  if (typeof wiringOn !== 'undefined' && wiringOn) setWiring(false);
  exitInspect();
  partsPanel.hidden = true; btnParts.classList.remove('on');
  workPanel.hidden = false; wOpen = true; btnCog.classList.add('on'); document.body.classList.add('working');
  wMsgSet(''); wPhoneSel.value = CUR.id; wClearUI(false); wOpenSync();
  try { localStorage.setItem(STORE_KEY + '.t', '1'); localStorage.removeItem(STORE_KEY + '.t'); wSavedEl.textContent = '✓ Saved in this browser'; wSavedEl.classList.remove('bad'); }
  catch (e) { wSavedEl.textContent = 'Not saving in this browser here. Use Save JSON.'; wSavedEl.classList.add('bad'); }
  wUpdateProps();
  requestAnimationFrame(() => { wLayout(); wDraw(); wCanvas.focus({ preventScroll: true }); });
}
function closeWorkshop() {
  if (!wOpen) return;
  workPanel.hidden = true; wOpen = false; btnCog.classList.remove('on');
  document.body.classList.remove('working', 'peek'); peekBack.hidden = true; wDraft = null; wPen = null; wDrag = null;
}
btnCog.addEventListener('click', () => (wOpen ? closeWorkshop() : openWorkshop()));
document.getElementById('workClose').addEventListener('click', closeWorkshop);
const wWideBtn = document.getElementById('wWide');
function wSetWide(on) {
  document.body.classList.toggle('wide', on);
  wWideBtn.textContent = on ? 'Show 3D phone' : 'Hide 3D phone';
  try { localStorage.setItem(STORE_KEY + '.wide', on ? '1' : '0'); } catch (e) {}
  requestAnimationFrame(() => { wLayout(); wDraw(); });
}
wWideBtn.addEventListener('click', () => wSetWide(!document.body.classList.contains('wide')));
try { if (localStorage.getItem(STORE_KEY + '.wide') === '1') wSetWide(true); } catch (e) {}
document.getElementById('wPeek').addEventListener('click', () => { document.body.classList.add('peek'); peekBack.hidden = false; });
peekBack.addEventListener('click', () => { document.body.classList.remove('peek'); peekBack.hidden = true; requestAnimationFrame(() => { wLayout(); wDraw(); }); });
window.__wRedraw = () => { if (wOpen) { wPhoneSel.value = CUR.id; wLayout(); wDraw(); } };
if (window.ResizeObserver) new ResizeObserver(() => { if (wOpen) { wLayout(); wDraw(); } }).observe(wWrap);
// keys inside the Workshop edit the shape, so keep them away from the phone keypad
workPanel.addEventListener('keydown', (e) => {
  e.stopPropagation();
  const typing = e.target && /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range' && e.target.type !== 'checkbox';
  if (e.key === 'Escape') { if (wDraft || wPen) { wDraft = null; wPen = null; wUpdateProps(); wDraw(); } else closeWorkshop(); e.preventDefault(); }
  else if (typing) return;
  else if (e.key === 'Enter' && (wDraft || wPen)) { if (wPen) wFinishPen(); else wFinishPoly(); wDraw(); e.preventDefault(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && wPen) { e.preventDefault(); wPen.pop(); if (!wPen.length) wPen = null; wUpdateProps(); wDraw(); }
  else if ((e.key === 'Delete' || e.key === 'Backspace') && !wDraft) { e.preventDefault(); if (wVert >= 0) wDeleteCorner(); else wDeletePiece(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); wUndo(); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); wSelectAllPoints(); }
});

// ---------- resize + loop ----------
let baseZoom = 1, zf = 1;
function resize() {
  const w = stage.clientWidth, h = stage.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  baseZoom = Math.min(1, Math.max(0.55, (w / h) / 0.65));
  camera.zoom = baseZoom * zf;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

let viewShift = 0, shiftApplied = -1, viewShiftY = 0, shiftAppliedY = -1;
function shiftView() {
  const w = stage.clientWidth, h = stage.clientHeight;
  const open = !wirePanel.hidden || !partsPanel.hidden;
  const panel = !wirePanel.hidden ? 440 : (!partsPanel.hidden ? 380 : 0);
  // the Workshop fills the left of the screen on a computer: keep the phone centred in the space that is left
  const wk = !workPanel.hidden && !document.body.classList.contains('peek') && !document.body.classList.contains('wide') && w > 640;
  const target = wk ? -workMain.offsetWidth / 2 : (w > 900 ? panel / 2 : 0);
  const targetY = w <= 640 ? (open ? h * 0.2 : -h * 0.02) : 0;   // phone: lift above the sheet, or nudge down to clear the header text
  viewShift += (target - viewShift) * 0.15;
  viewShiftY += (targetY - viewShiftY) * 0.15;
  if (Math.abs(target - viewShift) < 0.5) viewShift = target;
  if (Math.abs(targetY - viewShiftY) < 0.5) viewShiftY = targetY;
  if (viewShift !== shiftApplied || viewShiftY !== shiftAppliedY) {
    shiftApplied = viewShift; shiftAppliedY = viewShiftY;
    if (viewShift === 0 && viewShiftY === 0) camera.clearViewOffset(); else camera.setViewOffset(w, h, viewShift, viewShiftY, w, h);
  }
}
let last = performance.now();
// ---------- Blueprint PDF: every part, how to build it, and all the wiring, for the phone that is open ----------
function captureViews() {
  const out = {};
  const sv = { ex, exTarget, cp: camera.position.clone(), ct: controls.target.clone(), w: wiringOn, size: renderer.getSize(new THREE.Vector2()), pr: renderer.getPixelRatio(), asp: camera.aspect };
  renderer.setPixelRatio(1); renderer.setSize(1500, 1000, false);
  camera.aspect = 1.5; if (camera.clearViewOffset) camera.clearViewOffset(); camera.updateProjectionMatrix();
  const flat = document.createElement('canvas'); flat.width = 1500; flat.height = 1000;
  const fg = flat.getContext('2d');
  const shot = (exv, camV, wires, key) => {
    ex = exv; const e = ex * ex * (3 - 2 * ex);
    parts.forEach((p) => { p.group.position.z = p.asm + (p.exp - p.asm) * e; });
    camera.position.copy(camV).multiplyScalar(camScale()); controls.target.set(0, 0, 0.3); controls.update();
    wiringOn = wires; phone.updateMatrixWorld(true); updateWires(e);
    renderer.render(scene, camera);
    fg.fillStyle = '#ebe8df'; fg.fillRect(0, 0, 1500, 1000); fg.drawImage(renderer.domElement, 0, 0);
    out[key] = flat.toDataURL('image/jpeg', 0.92);
  };
  try {
    shot(0, CAM_FRONT, false, 'front');
    shot(1, CAM_EXPLODE, false, 'exploded');
    shot(1, CAM_EXPLODE, true, 'wiring');
  } finally {
    ex = sv.ex; exTarget = sv.exTarget; wiringOn = sv.w;
    camera.position.copy(sv.cp); controls.target.copy(sv.ct);
    renderer.setPixelRatio(sv.pr); renderer.setSize(sv.size.x, sv.size.y, false);
    camera.aspect = sv.asp; camera.updateProjectionMatrix(); resize();
  }
  return out;
}
const pdfClean = (s) => String(s == null ? '' : s)
  .replace(/kΩ/g, 'k ohm').replace(/Ω/g, ' ohm').replace(/⇄/g, '<->').replace(/→/g, '->')
  .replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[−–—]/g, '-')
  .replace(/…/g, '...').replace(/[·•]/g, '-').replace(/×/g, 'x').replace(/µ/g, 'u')
  .replace(/[^\x20-\x7e£°]/g, '');
// ---------- kid-friendly blueprint ----------
const KID_WIRE = {
  p1: ['Battery +', 'Charger, battery +', 'The battery plugs into the charger board, so USB can top it up any time.'],
  p2: ['Battery + (a second wire)', 'On/off switch, in', 'Add a second wire to the red battery lead (or use a Y-shaped plug). This one goes to the on/off switch.'],
  p3: ['On/off switch, out', 'Small-parts board, power rail', 'When the switch is ON, power flows from here to the rest of the phone.'],
  p4: ['Power rail', 'Modem, power in', 'The modem is hungry! Keep this wire short and thick so the power gets there fast.'],
  p5: ['Power rail, through the diode', 'Brain, power in', 'The diode is a one-way valve. It stops power from the USB cable flowing backwards into the battery.'],
  g1: ['Battery -', 'Small-parts board, GND', 'GND (say "ground") is the way back home for electricity. All the black wires meet at this one spot.'],
  g2: ['GND', 'Modem GND', 'Join every GND pad on the modem, not just one.'],
  g3: ['GND', 'Brain GND', 'The screen shares this ground through its pins, so it needs no wire of its own.'],
  g4: ['GND', 'Volume buttons, shared side', 'Both volume buttons share this one wire.'],
  s1: ['Brain, talking pin', 'Translator, brain side', 'The brain talks at 3.3 volts but the modem only listens at 1.8 volts. The translator sits in the middle. Never join them directly, it could break the modem!'],
  s2: ['Translator, modem side', 'Modem, listening pin', 'This carries messages from the brain to the modem.'],
  s3: ['Modem, talking pin', 'Translator, modem side', 'This carries messages from the modem back to the brain.'],
  s4: ['Translator, brain side', 'Brain, listening pin', 'The brain sends short text commands (called AT commands) like "dial this number".'],
  s5: ['Brain, power-key pin', 'Transistor, middle leg (through a 1k resistor)', 'The brain taps this wire to press the modem\'s power button for you.'],
  s6: ['Transistor, collector leg', 'Modem, power-key pin', 'The transistor is an electric switch. It squeezes this pin to ground for a moment, just like a finger pressing a power button.'],
  s7: ['Modem, 1.8 V out', 'Translator, 1.8 V in', 'Tells the translator which voltage the modem likes.'],
  s8: ['Brain, 3.3 V out', 'Translator, 3.3 V in', 'Tells the translator which voltage the brain likes. It also powers the microphone.'],
  a1: ['Microphone, signal out', 'Modem, microphone in', 'Your voice travels along this wire. Put a small 1 microfarad capacitor in the middle of it.'],
  a2: ['Modem, microphone ground', 'Microphone GND', 'The way back for your voice signal. Also join the microphone ground to the main ground.'],
  a3: ['Translator board, 3.3 V', 'Microphone, power in', 'Gives the microphone the power it needs to listen.'],
  a4: ['Modem, speaker +', 'Speaker +', 'The voice of the person you are calling comes out here.'],
  a5: ['Modem, speaker -', 'Speaker -', 'The second speaker wire. The two wires work as a pair.'],
  b1: ['Volume + button', 'Brain, button pin', 'Pressing the button joins this pin to ground. The brain notices and turns the volume up.'],
  b2: ['Volume - button', 'Brain, button pin', 'Same as volume +, but the brain turns the volume down.'],
  k1: ['Keypad switch grid, 8 wires', 'Brain, keypad pins', 'The 15 switches sit in a grid of 5 rows and 3 columns. Every switch in a row shares one wire, and every switch in a column shares another. The brain checks the rows one at a time to find which key you pressed.'],
};
const KID_CAT = {
  power: ['POWER', 'The phone\'s food. Wires carry energy from the battery to every part.', [214, 59, 48]],
  serial: ['TALKING', 'How the brain and the modem chat with each other.', [47, 111, 224]],
  audio: ['SOUND', 'The microphone is the phone\'s ears. The speaker is its mouth.', [47, 158, 79]],
  input: ['BUTTONS AND KEYS', 'How the phone feels your fingers.', [133, 133, 124]],
};
function kidPart(n) {
  const s = n.toLowerCase();
  if (/case|shell/.test(s)) return ['The body', 'The shell that holds everything. You print it yourself!'];
  if (/antenna/.test(s)) return ['The ear for the signal', 'Helps the modem catch the phone network.'];
  if (/amigo|charger/.test(s)) return ['The charger', 'Lets you fill the battery up with a USB-C cable.'];
  if (/battery|lipo/.test(s)) return ['The power', 'Stores the energy that makes the phone work.'];
  if (/modem|a76/.test(s)) return ['The phone-call maker', 'Talks to the mobile network so you can make calls and send texts.'];
  if (/e-paper|display|screen|touch/.test(s)) return ['The screen', 'An e-ink screen. It only uses power when the picture changes, like a page in a book.'];
  if (/pico|esp32|brain/.test(s)) return ['The brain', 'A tiny computer that runs your program and tells every other part what to do.'];
  if (/speaker/.test(s)) return ['The mouth', 'Makes the sound so you can hear the person you are calling.'];
  if (/microphone|mems/.test(s)) return ['The ears', 'Listens to your voice and turns it into a signal.'];
  if (/side switch|switches/.test(s)) return ['The side buttons', 'One on/off switch and two volume buttons.'];
  if (/level shifter|small parts/.test(s)) return ['The translator and friends', 'A level shifter lets the brain and modem understand each other. A few tiny helper parts go with it.'];
  if (/keypad|keys/.test(s)) return ['The keypad', 'The buttons you press to dial and write.'];
  return null;
}
const partNick = (n) => { const k = kidPart(n); return k ? k[0].replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/ (And|For|The|Of)\b/g, (w) => w.toLowerCase()) : ''; };   // "The Brain", "The Keypad"... a friendly name to learn next to each part
async function makeBlueprint() {
  const { jsPDF } = await import('jspdf');
  const id = CUR.id, sales = SALES[id] || {}, name = id === 'build' ? 'Your Own Bone Phone' : (sales.name || ('The ' + CUR.tab));
  const imgs = captureViews();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const PW = 210, PH = 297, M = 14, CW = PW - M * 2;
  const INK = [35, 35, 33], MUTE = [105, 102, 92], LINK = [20, 80, 170], ACC = [223, 138, 47], CREAM = [251, 247, 238];
  let y = M, pageTitle = '';
  const setC = (c) => doc.setTextColor(c[0], c[1], c[2]);
  const fillC = (c) => doc.setFillColor(c[0], c[1], c[2]);
  const drawC = (c) => doc.setDrawColor(c[0], c[1], c[2]);
  const page = (title) => {
    pageTitle = title;
    doc.setFillColor(251, 248, 240); doc.rect(0, 0, PW, PH, 'F');
    fillC(ACC); doc.rect(0, 0, PW, 7, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(8.5); doc.setTextColor(255, 255, 255);
    doc.text('THE BONE PHONE  |  BUILD GUIDE', M, 4.9);
    doc.setFont('helvetica', 'normal'); doc.text(pdfClean(name), PW - M, 4.9, { align: 'right' });
    y = 18;
    if (title) { doc.setFont('helvetica', 'bold'); doc.setFontSize(22); setC(INK); doc.text(pdfClean(title), M, y + 4); y += 12; }
  };
  const newPage = (t) => { doc.addPage(); page(t); };
  const need = (h) => { if (y + h > PH - 16) { doc.addPage(); page(pageTitle.replace(/ \(continued\)$/, '') + ' (continued)'); } };
  const lines = (t, size, w) => { doc.setFontSize(size); return doc.splitTextToSize(pdfClean(t), w); };
  const P = (t, o = {}) => {
    const size = o.size || 10.5, w = o.w || CW, x = o.x || M, lh = size * 0.5;
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); setC(o.color || INK);
    lines(t, size, w).forEach((ln) => { need(lh + 1); doc.setFont('helvetica', o.bold ? 'bold' : 'normal'); doc.setFontSize(size); setC(o.color || INK); doc.text(ln, x, y + lh * 0.8); y += lh; });
    y += o.gap == null ? 2 : o.gap;
  };
  const H2 = (t, col) => { need(14); y += 2; fillC(col || ACC); doc.roundedRect(M, y, 3, 7, 1, 1, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(13.5); setC(INK); doc.text(pdfClean(t), M + 6, y + 5.4); y += 10; };
  const card = (x, yy, w, h, fill) => { fillC(fill || [255, 255, 255]); drawC([226, 220, 205]); doc.setLineWidth(0.3); doc.roundedRect(x, yy, w, h, 2.5, 2.5, 'FD'); };
  const tick = (x, yy) => { drawC(INK); doc.setLineWidth(0.5); doc.roundedRect(x, yy, 4.6, 4.6, 1, 1, 'S'); };
  const link = (t, url, x) => {
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9.5); setC(LINK);
    const w = doc.getTextWidth(pdfClean(t)); doc.textWithLink(pdfClean(t), x, y + 3.4, { url });
    drawC(LINK); doc.setLineWidth(0.1); doc.line(x, y + 3.9, x + w, y + 3.9); return w;
  };
  const box = (text, o = {}) => {   // coloured call-out box
    const w = o.w || CW, size = o.size || 10, ls = lines(text, size, w - 10), h = ls.length * size * 0.5 + (o.title ? 11 : 6);
    need(h + 3); fillC(o.fill || [255, 240, 214]); drawC(o.stroke || ACC); doc.setLineWidth(0.5); doc.roundedRect(M, y, w, h, 2.5, 2.5, 'FD');
    let ty = y + 5.2;
    if (o.title) { doc.setFont('helvetica', 'bold'); doc.setFontSize(11); setC(INK); doc.text(pdfClean(o.title), M + 5, ty); ty += 5.6; }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(size); setC(INK);
    ls.forEach((ln) => { doc.text(ln, M + 5, ty); ty += size * 0.5; });
    y += h + 4;
  };
  const nets = (c) => NETS.filter((n) => n.cat === c);
  const integ = !!CUR.integrated;
  const brainName = integ ? 'Brain + screen' : 'Brain (Pico)';

  // ===== 1. cover =====
  page('');
  doc.setFont('helvetica', 'bold'); doc.setFontSize(13); setC(ACC); doc.text("LET'S BUILD YOUR OWN PHONE!", M, y + 4); y += 11;
  doc.setFont('helvetica', 'bold'); doc.setFontSize(34); setC(INK); doc.text(pdfClean(name), M, y + 9); y += 16;
  if (sales.tag) P(sales.tag, { size: 13, color: MUTE, gap: 4 });
  const ih = CW / 1.5 * 0.88;
  fillC([235, 232, 223]); doc.roundedRect(M, y, CW, ih, 4, 4, 'F');
  doc.addImage(imgs.exploded, 'JPEG', M + CW * 0.06, y, CW * 0.88, ih); y += ih + 5;
  const half = (CW - 6) / 2;
  card(M, y, half, 50, [255, 255, 255]);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); setC(INK); doc.text("What you'll make", M + 5, y + 8);
  doc.setFont('helvetica', 'normal'); doc.setFontSize(10);
  let ly = y + 14;
  (PARTS[id] || []).slice(0, 8).forEach((t) => { lines('- ' + t, 10, half - 10).forEach((ln) => { doc.text(ln, M + 5, ly); ly += 4.8; }); });
  card(M + half + 6, y, half, 50, [255, 240, 214]);
  doc.setFont('helvetica', 'bold'); doc.setFontSize(12); setC(INK); doc.text('Quick facts', M + half + 11, y + 8);
  const facts = [['Time', 'A few weekends'], ['Skill', 'Soldering + patience'], ['Helper', 'Ask a grown-up'], ['Cost', 'Cheap parts, see next pages']];
  facts.forEach(([k, v], i) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(10); doc.text(k, M + half + 11, y + 16 + i * 8); doc.setFont('helvetica', 'normal'); doc.text(pdfClean(v), M + half + 30, y + 16 + i * 8); });
  y += 56;
  P('Free and open source. This is a just-for-fun learning project. It is a starting point built from datasheets and shop pages, not a tested circuit, so check each part against its own datasheet before you switch anything on.', { size: 8.8, color: MUTE });

  // ===== 2. before you start =====
  newPage('Before you start');
  H2('Tools you will need');
  [['3D printer + filament', 'to print the body'], ['Soldering iron + solder', 'to join wires and parts'], ['Thin coloured wire', 'lots of colours: red, black, blue... (see the colour key)'], ['Wire strippers or scissors', 'to take the plastic off the ends'], ['A small piece of perfboard', 'a board full of little holes'], ['Tweezers and tape', 'for holding tiny things'], ['A nano SIM card', 'so your phone can call'], ['A USB-C cable', 'to charge and to load your program']].forEach(([a, b]) => {
    need(7); tick(M, y); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); setC(INK); doc.text(pdfClean(a), M + 8, y + 3.6); const aw = doc.getTextWidth(pdfClean(a));
    doc.setFont('helvetica', 'normal'); setC(MUTE); doc.text(pdfClean(b), M + 8 + aw + 3, y + 3.6); y += 7; });
  y += 2;
  box('1. A grown-up must help with the soldering iron. It gets hotter than a cooker. 2. Wear safety glasses when you solder. 3. Never touch the two ends of a battery with a wire at the same time. 4. If anything gets hot, smells funny or puffs up, unplug the battery straight away. 5. Wash your hands after soldering.', { title: 'Safety first!', fill: [255, 226, 220], stroke: [214, 59, 48] });
  H2('Words you will hear');
  [['Solder', 'Melted metal that glues wires and parts together and lets electricity pass.'],
   ['Wire', 'A road for electricity. It carries power or messages between two parts.'],
   ['Volt (V)', 'How hard the electricity pushes. The battery gives about 4 V. The brain uses 3.3 V and the modem talks at 1.8 V.'],
   ['GND (ground)', 'The way back home for electricity. Every part needs one. All the black wires go to GND.'],
   ['Pin', 'A little metal leg or pad where you connect a wire.'],
   ['Capacitor', 'A tiny energy store that gives a quick burst of power when the modem gets hungry.'],
   ['Diode', 'A one-way valve for electricity.'],
   ['Transistor', 'An electric switch that you control with a tiny signal.'],
   ['Level shifter', 'The translator between 3.3 V and 1.8 V.'],
   ['Firmware', 'The program you write for the brain.']].forEach(([t, d]) => {
    const ls = lines(d, 10, CW - 36); need(ls.length * 5 + 3);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); setC(INK); doc.text(pdfClean(t), M, y + 3.6);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); ls.forEach((ln) => { doc.text(ln, M + 34, y + 3.6); y += 5; }); y += 1.6; });

  // ===== 3. meet the parts =====
  newPage('Meet the parts');
  P('Here is everything you need to buy, and what each part does. Tick the box when it arrives.', { size: 10.5, color: MUTE, gap: 3 });
  (DOCS[id] || []).forEach((r) => {
    if (r.h) return;
    const kp = kidPart(r.n);
    const nk = kp ? partNick(r.n) : '', nl = lines(r.n + (nk ? ' (' + nk + ')' : '') + (SHOW_COSTS && r.p ? '  ' + r.p : ''), 11, CW - 14);
    const dl = kp ? lines(kp[1], 10, CW - 14) : [];
    const nt = r.note ? lines(r.note, 8.6, CW - 14) : [];
    const h = 6 + nl.length * 5 + (kp ? 1 + dl.length * 4.8 : 0) + nt.length * 4 + (r.l ? 7 : 0) + 3;
    need(h + 3); card(M, y, CW, h);
    tick(M + 4, y + 4.4);
    let ty = y + 8.2;
    doc.setFont('helvetica', 'bold'); doc.setFontSize(11); setC(INK); nl.forEach((ln) => { doc.text(ln, M + 12, ty); ty += 5; });
    if (kp) { ty += 0.6;
      doc.setFont('helvetica', 'normal'); doc.setFontSize(10); setC(INK); dl.forEach((ln) => { doc.text(ln, M + 12, ty); ty += 4.8; }); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.6); setC(MUTE); nt.forEach((ln) => { doc.text(ln, M + 12, ty); ty += 4; });
    if (r.l) { const sy = y; y = ty - 0.5; let lx = M + 12; r.l.forEach(([t, u]) => { link(t, u, lx); lx += doc.getTextWidth(pdfClean(t)) + 7; }); y = sy; }
    y += h + 3;
  });

  // ===== 4. big picture =====
  newPage('The big picture');
  P('Before you start wiring, look at how the parts connect. Each coloured line is a group of wires. Think of the battery as food, the wires as roads, and the brain as the boss.', { size: 10.5, gap: 4 });
  {
    const ox = M, oy = y + 2;
    const B = (x, yy, w, h, t, sub, fill) => { fillC(fill || [255, 255, 255]); drawC([120, 116, 104]); doc.setLineWidth(0.4); doc.roundedRect(ox + x, oy + yy, w, h, 2.5, 2.5, 'FD');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(9.5); setC(INK); doc.text(pdfClean(t), ox + x + w / 2, oy + yy + (sub ? h / 2 - 0.4 : h / 2 + 1.5), { align: 'center' });
      if (sub) { doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5); setC(MUTE); doc.text(pdfClean(sub), ox + x + w / 2, oy + yy + h / 2 + 3.4, { align: 'center' }); } };
    const L = (x1, y1, x2, y2, col, wd, arrow) => { doc.setDrawColor(col); doc.setLineWidth(wd || 0.9); doc.setLineCap('round'); doc.line(ox + x1, oy + y1, ox + x2, oy + y2);
      if (arrow) { const a = Math.atan2(y2 - y1, x2 - x1), s = 2.2; doc.setFillColor(col); doc.triangle(ox + x2, oy + y2, ox + x2 - s * Math.cos(a - 0.45), oy + y2 - s * Math.sin(a - 0.45), ox + x2 - s * Math.cos(a + 0.45), oy + y2 - s * Math.sin(a + 0.45), 'F'); } };
    const has = (c) => nets(c).length > 0;
    B(0, 2, 38, 15, 'USB-C charger', 'tops up the battery', [255, 240, 214]);
    B(0, 38, 38, 15, 'Battery', 'the food', [255, 226, 220]);
    B(48, 38, 36, 15, 'On/off switch', 'top button');
    B(48, 70, 36, 15, 'Small-parts board', 'power + translator', [235, 242, 255]);
    B(100, 22, 38, 17, brainName, 'the boss', [255, 240, 214]);
    B(100, 62, 38, 17, 'Modem', 'makes the calls', [235, 242, 255]);
    if (has('input')) B(150, 2, 32, 15, CUR.touch ? 'Side buttons' : 'Keypad + buttons', null);
    if (has('audio')) { B(150, 38, 32, 15, 'Speaker', 'the mouth'); B(150, 68, 32, 15, 'Microphone', 'the ears'); }
    L(19, 38, 19, 18, WC.red, 1.1, true); L(38, 45.5, 48, 45.5, WC.red, 1.1, true); L(66, 53, 66, 70, WC.red, 1.1, true);
    L(84, 76, 100, 72, WC.red, 1.4, true); L(84, 74, 100, 34, WC.orange, 0.9, true);
    if (has('serial')) { L(108, 40, 108, 62, WC.blue, 0.9, true); L(119, 62, 119, 40, WC.teal, 0.9, true); L(130, 40, 130, 62, WC.purple, 0.9, true); }
    if (has('input')) L(150, 14, 138, 28, WC.grey, 0.9, true);
    if (has('audio')) { L(138, 66, 150, 48, WC.pink, 0.9, true); L(150, 74, 138, 72, WC.green, 0.9, true); }
    doc.setFont('helvetica', 'normal'); doc.setFontSize(7.8); setC(MUTE);
    doc.text('talking wires', 141, oy + 51);
    y = oy + 92;
  }
  H2('Colour key');
  [['red', 'Power from the battery'], ['orange', 'Power for the brain (through the diode)'], ['black', 'GND, the way back home'], ['blue', 'Brain to modem messages'], ['teal', 'Modem to brain messages'], ['purple', 'The modem power-key tap'], ['yellow', 'Voltage reference, so the translator knows the voltages'], ['green', 'Your voice (microphone)'], ['pink', 'Sound out (speaker)'], ['grey', 'Button presses'], ['brown', 'The keypad']].filter(([c]) => NETS.some((n) => n.col === c)).forEach(([c, t]) => {
    need(7); fillC([0, 0, 0]); doc.setFillColor(WC[c]); doc.roundedRect(M, y + 0.4, 16, 3.6, 1.8, 1.8, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10); setC(INK); doc.text(c.toUpperCase(), M + 20, y + 3.4); doc.setFont('helvetica', 'normal'); doc.text(pdfClean(t), M + 42, y + 3.4); y += 6.4; });
  y += 2;
  box('Wire colours are only a guide. If you do not have every colour, use any colour and stick a little label on each end with tape. Black is best kept for ground (GND).', { size: 9.5 });

  // ===== 5. steps =====
  newPage('Build it step by step');
  P('Do the steps in order. Tick each box when you are done.', { size: 10.5, color: MUTE, gap: 3 });
  const steps = [
    ['Print the body' + (CUR.touch ? '' : ' and the keycaps'), 'On the website press "Download STL". Ask a grown-up to help you set up the 3D printer. Print the front and the back halves lying flat.' + (CUR.touch ? '' : ' At the bottom of the file are the 15 little keycaps. They print upside down with the stem pointing up, so they need no supports.') + ' When they are done, try your parts in the case to check they fit.', false],
    integ ? ['Check the brain and screen', CUR.boardTag + ' has the brain, the screen and the touch layer already on one board, so there is nothing to plug in. Connect a USB-C cable and make sure the screen lights up.', false]
      : ['Join the brain and the screen', 'Solder little metal pins (called headers) onto the Pico, or buy one that already has them. Then plug the Pico onto the back of the screen like a building block. That joins all the screen signals, so there are NO screen wires to solder.', true],
    ['Make the small-parts board', 'On a little piece of perfboard, solder the diode (one-way valve), the big capacitor (power burst), the translator chip (level shifter) and the transistor (electric switch). This board joins all the grounds together and translates between the brain and the modem.', true],
    ['Wire the power (' + nets('power').length + ' wires)', 'Connect the battery to the charger, then through the on/off switch to the power rail, and from the rail to the modem and the brain. Join every ground wire at one spot. Keep the modem power wire short and thick.', true],
    ['Wire the talking (' + nets('serial').length + ' wires)', 'Connect the brain to the modem through the translator: one wire each way for messages, plus the power-key tap. This is how the phone sends commands like "dial this number".', true],
    ['Wire the sound (' + nets('audio').length + ' wires)', 'Connect the speaker and the microphone to the modem.', true],
  ];
  if (!CUR.touch && nets('input').some((n) => n.id === 'k1')) steps.push(['Make the keypad', 'Take 15 little tactile switches (the clicky buttons) and solder them onto a small piece of perfboard in 5 rows and 3 columns, matching the holes in the front of the case. Each key needs two joins: one wire links all the switches in its ROW, and another wire links all the switches in its COLUMN. That gives you 8 wires to connect later. Push a keycap stem through each hole, then stick the board behind the front plate (foam tape works well) so every switch sits just under its stem. Press each key: you should feel a click. If a key does not click, add a layer of tape under the board. If it is stuck down, take a layer away. Write the numbers on the caps with a pen or sticky labels.', true]);
  if (nets('input').length) steps.push(['Wire the buttons and keys (' + nets('input').length + ' wires)', CUR.touch ? 'Connect the two volume buttons to the brain.' : 'Connect the keypad\'s 8 wires and the two volume buttons to the brain.', true]);
  steps.push(['Test before you close it', 'Plug in USB-C. Check that: the charger light comes on, the screen wakes up, and the modem answers. It is much easier to fix a wire now than inside a closed case! Use the checklist on the last page.', false]);
  steps.push(['Add the SIM and the antenna', 'Put a nano SIM card in the modem board and screw the antenna on. Without the antenna the phone cannot hear the network.', false]);
  steps.push(['Write your program', 'Your phone runs your own code, not Android or Linux. Load the starter program on the "Put a program on your phone" page and try making the screen say your name first!', false]);
  steps.push(['Close it up', 'Tuck all the wires in so they do not get pinched, put the battery behind the screen, and close the front and back halves of the case.', false]);
  steps.forEach(([t, d, adult], i) => {
    const dl = lines(d, 10, CW - 22), h = 9 + dl.length * 4.9 + (adult ? 8 : 0);
    need(h + 3); card(M, y, CW, h);
    fillC(ACC); doc.circle(M + 7, y + 7.2, 4.4, 'F');
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); doc.setTextColor(255, 255, 255); doc.text(String(i + 1), M + 7, y + 8.7, { align: 'center' });
    doc.setFont('helvetica', 'bold'); doc.setFontSize(12); setC(INK); doc.text(pdfClean(t), M + 15, y + 8.4);
    tick(M + CW - 9, y + 4.6);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); let ty = y + 14.2; dl.forEach((ln) => { doc.text(ln, M + 15, ty); ty += 4.9; });
    if (adult) { fillC([255, 226, 220]); doc.roundedRect(M + 15, ty - 1.2, 62, 5.6, 2.8, 2.8, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(8.2); setC([160, 40, 30]); doc.text('ASK A GROWN-UP: HOT SOLDERING IRON', M + 18, ty + 2.6); }
    y += h + 3;
  });

  // ===== 6. wiring =====
  newPage('Wiring, wire by wire');
  const wh = CW / 1.5 * 0.78; doc.addImage(imgs.wiring, 'JPEG', M + CW * 0.11, y, CW * 0.78, wh); y += wh + 3;
  P('Every wire in the picture has the same colour in the list below. Do one wire at a time and tick it off. Use the website\'s Wiring view to click a wire and see exactly where it goes.', { size: 10, gap: 3 });
  let wn = 0;
  Object.keys(CATS).forEach((k) => {
    const list = nets(k); if (!list.length) return;
    const kc = KID_CAT[k]; need(30); H2(kc[0], kc[2]);
    P(kc[1], { size: 10, color: MUTE, gap: 3 });
    list.forEach((n) => {
      wn++;
      const kw = KID_WIRE[n.id] || [n.from, n.to, n.note];
      const toTxt = (CUR.touch && (n.id === 'b1' || n.id === 'b2')) ? kw[1] + ' (' + n.to.replace(/ \(pin \d+\)/, '') + ')' : kw[1];
      const why = lines(kw[2], 9.6, CW - 30), tech = lines('For makers: ' + n.from + '  to  ' + n.to + '. ' + n.sig + '.', 7.8, CW - 30);
      const ttl = lines(kw[0] + '   TO   ' + toTxt, 10.5, CW - 30);
      const h = 4 + ttl.length * 4.8 + why.length * 4.5 + tech.length * 3.5 + 3;
      need(h + 2.5); card(M, y, CW, h);
      tick(M + 3.5, y + 3.4);
      fillC([0, 0, 0]); doc.setFillColor(WC[n.col]); doc.roundedRect(M + 11, y + 3.4, 14, 3.6, 1.8, 1.8, 'F');
      doc.setFont('helvetica', 'bold'); doc.setFontSize(7); setC(MUTE); doc.text(n.col.toUpperCase(), M + 18, y + 10.4, { align: 'center' });
      let ty = y + 5.4; setC(INK);
      ttl.forEach((ln) => { doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text(ln, M + 29, ty); ty += 4.8; });
      doc.setFont('helvetica', 'normal'); doc.setFontSize(9.6); setC(INK); why.forEach((ln) => { doc.text(ln, M + 29, ty); ty += 4.5; });
      doc.setFontSize(7.8); setC(MUTE); tech.forEach((ln) => { doc.text(ln, M + 29, ty); ty += 3.5; });
      y += h + 2.5;
    });
    y += 2;
  });

  // ===== 6b. the program =====
  if (SOFT[id]) {
    newPage('Put a program on your phone');
    P(SOFT_INTRO, { size: 10.5 });
    P(SOFT[id].extra, { size: 10 });
    H2('How to put a program on the phone (' + SOFT[id].lang + ')');
    SOFT[id].steps.forEach((t, i) => { const dl = lines(t, 10, CW - 14), h = 4 + dl.length * 4.8; need(h + 3); card(M, y, CW, h); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); setC(ACC); doc.text(String(i + 1), M + 4, y + 6); doc.setFont('helvetica', 'normal'); doc.setFontSize(10); setC(INK); dl.forEach((ln, j) => doc.text(ln, M + 11, y + 6 + j * 4.8)); y += h + 3; });
    if (SOFT[id].code) P('The starter program is on the website: open the parts list and press "Download the starter program (main.py)". It is also in the project on GitHub, in the code folder.', { size: 10 });
    box('A program is just a list of instructions. Change a number or a word, save it, and unplug and replug the phone. That is how every programmer learns!', { title: 'Try it!', size: 10.5 });
  }

  // ===== 7. test + fix =====
  newPage('Test it and fix it');
  H2('Test checklist');
  ['Plug in USB-C: the charger light comes on.', 'Press the top button: the phone switches on.', 'The screen shows the clock and the menu.', 'Press a volume button: nothing smokes or gets hot!', integ ? 'Press the buttons: the board notices.' : 'Press the keys: the brain notices each one.', 'The modem answers a simple "AT" test message.', 'Put in the SIM: the phone finds the network.', 'Make a call to a grown-up and say hello!'].forEach((t) => { need(7); tick(M, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(10.5); setC(INK); doc.text(pdfClean(t), M + 8, y + 3.6); y += 6.6; });
  y += 1; H2('If something does not work');
  [['The screen stays blank', 'Is the on/off switch ON? Is the Pico pushed all the way onto the screen pins? Is the battery charged?'],
   ['The phone restarts when it tries to call', 'The modem takes a big gulp of power. Use a short, thick red wire to the modem, a bigger capacitor, and a fully charged battery.'],
   ['The modem does not answer', 'Check the talking wires. Brain TALK goes to modem LISTEN, and modem TALK goes to brain LISTEN. Check every GND wire, the translator voltages, and that the power-key transistor is wired.'],
   ['No signal', 'Is the antenna screwed on? Is the SIM in the right way up? Does your modem version support voice calls?'],
   ['The speaker is very quiet', 'The modem makes a small signal. A little speaker amplifier board will help.'],
   ['Something is hot or smells', 'Unplug the battery at once and ask a grown-up. Then look for two wires touching that should not be.']].forEach(([t, d]) => {
    const dl = lines(d, 10, CW - 10), h = 8 + dl.length * 4.8; need(h + 3); card(M, y, CW, h);
    doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); setC(INK); doc.text(pdfClean(t), M + 5, y + 6);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(10); dl.forEach((ln, i) => doc.text(ln, M + 5, y + 11.4 + i * 4.8)); y += h + 3; });
  H2('How the side buttons work');
  P('Top, long button: this is the on/off switch. It sits in the battery wire like a drawbridge. Press once and power flows, so the phone starts. Press again and the bridge goes up and everything stops. The charger is wired straight to the battery, so USB charging still works when the phone is off.', { size: 10 });
  P('The two volume buttons: each one joins a brain pin (' + (CUR.touch ? 'GP14 and GP15' : 'GP6 and GP7') + ') to ground when you press it. The brain notices the change and tells the modem to change the volume.', { size: 10 });
  P('Good to know: The Bone Phone is a learning project, not a certified phone. It cannot be relied on for emergency calls, and the code is free to use under the MIT licence. Brand names belong to their owners and are used only to say which parts fit. It is still being tested: nobody has finished one of these phones yet, and voice calls depend on your network and modem. If you know a better way to make this, tell us at github.com/gunpowderstudios/phone.', { size: 8.5, color: MUTE });
  box('You made a phone from scratch. Share it with the hashtag #BonePhone, and ask a grown-up to send a photo to Gunpowder Studios!', { title: 'Well done, maker!', size: 10.5 });

  // footer
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); setC(MUTE);
    doc.text('Open source from Gunpowder Studios  |  thebonephone.co.uk', M, PH - 8);
    doc.text('Page ' + i + ' of ' + total, PW - M, PH - 8, { align: 'right' });
  }
  const slug = (SEO[id] && SEO[id][0]) || id;
  saveFile(doc.output('blob'), 'bone-phone-' + slug + '-blueprint.pdf');
}
async function runBlueprint(bp) {
  const old = bp.textContent; bp.disabled = true; bp.textContent = 'Making your PDF...';
  try { await makeBlueprint(); bp.textContent = 'Done! Download again'; }
  catch (err) { console.error(err); bp.textContent = 'Sorry, that did not work'; }
  bp.disabled = false; setTimeout(() => { bp.textContent = old; }, 3500);
}
document.querySelectorAll('#btnBlueprint, #btnBlueprint2').forEach((bp) => bp.addEventListener('click', () => runBlueprint(bp)));

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  ex += (exTarget - ex) * Math.min(1, dt * 5);
  if (Math.abs(exTarget - ex) < 0.001) ex = exTarget;
  const e = ex * ex * (3 - 2 * ex);
  parts.forEach((p) => { p.group.position.z = p.asm + (p.exp - p.asm) * e; });
  shadow.position.y += (shadowY - shadow.position.y) * Math.min(1, dt * 8);
  shadow.scale.set((1 + e * 0.3) * shadowK, (1 + e * 0.9) * shadowK, 1);
  keyObjs.forEach((k) => {
    k.pressT = Math.max(0, k.pressT - dt / 0.16);
    k.kg.position.z = -0.08 * k.pressT;
  });
  if (camGoal) {
    camera.position.lerp(camGoal, Math.min(1, dt * 4));
    if (tgtGoal) controls.target.lerp(tgtGoal, Math.min(1, dt * 4));
    if (performance.now() - camT > 1800) { camGoal = null; tgtGoal = null; }
  }
  controls.update();
  // the phone buzzes a little while Gran chats, in time with her voice
  let jx = 0, jr = 0;
  if (granAn) {
    granAn.an.getFloatTimeDomainData(granAn.buf);
    let sum = 0; for (let i = 0; i < granAn.buf.length; i++) sum += granAn.buf[i] * granAn.buf[i];
    const lvl = Math.min(1, Math.sqrt(sum / granAn.buf.length) * 9);
    granShake += (lvl - granShake) * Math.min(1, dt * 18);
    if (performance.now() - granAn.t0 > 5600) granAn = null;
  } else granShake += (0 - granShake) * Math.min(1, dt * 12);
  if (granShake > 0.01) { const tt = now / 1000; jx = Math.sin(tt * 61) * 0.05 * granShake; jr = Math.sin(tt * 47) * 0.022 * granShake; phone.position.x += jx; phone.rotation.z += jr; }
  phone.updateMatrixWorld(true);
  if (shadowSweep-- <= 0 || phone.userData.sw !== 1) { phone.userData.sw = 1; shadowSweep = 20; sweepShadows(); placeShadow(); }
  updateLabels(e);
  updateWires(e);
  updateTags();
  shiftView();
  renderer.render(scene, camera);
  if (jx || jr) { phone.position.x -= jx; phone.rotation.z -= jr; }
}
resize();
{ const h = (location.hash || '').slice(1) || location.pathname.replace(/\/+$/, '').split('/').pop(); const id = Object.keys(SEO).find((k) => SEO[k][0] === h) || 'cheap'; switchPhone(id); }
requestAnimationFrame(tick);

// ---------- intro text: show the first lines, "Read more" opens it all ----------
{
  const hd = document.querySelector('header'), more = document.getElementById('aboutMore');
  const setOpen = (open) => {
    hd.classList.toggle('open', open);
    document.body.classList.toggle('aboutopen', open);
    more.textContent = open ? 'Hide this' : (window.innerWidth <= 700 ? 'About the Bone Phone \u25be' : 'Read more');
  };
  more.addEventListener('click', () => setOpen(!hd.classList.contains('open')));
  window.addEventListener('resize', () => setOpen(hd.classList.contains('open')));
  setOpen(false);   // collapsed by default
}

{
  const sel = document.getElementById('wBack');
  if (sel) { sel.value = backText; sel.addEventListener('change', () => setBackText(sel.value)); }
  const msg = document.getElementById('wBackMsg');
  if (msg) {
    msg.value = backMsg; let tm = 0;
    msg.addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(() => setBackMsg(msg.value), 250); });
    msg.addEventListener('change', () => { msg.value = cleanMsg(msg.value); setBackMsg(msg.value); });
  }
}

// a friendly note for first-time builders (can be closed; remembered in this browser)
{
  const hc = document.getElementById('helpCard');
  if (hc) {
    // starts folded up to just its title; the choice is remembered in this browser
    let open = false;
    try { open = localStorage.getItem('bonephone.help.open') === '1'; } catch (e) { /* ignore */ }
    const setOpen = (v) => {
      open = v; hc.classList.toggle('shut', !v);
      document.getElementById('helpClose').setAttribute('aria-expanded', v ? 'true' : 'false');
      try { localStorage.setItem('bonephone.help.open', v ? '1' : '0'); } catch (e) { /* ignore */ }
      if (window.__helpPlace) window.__helpPlace();
    };
    hc.hidden = false; hc.classList.toggle('shut', !open);
    document.getElementById('helpClose').setAttribute('aria-expanded', open ? 'true' : 'false');
    document.getElementById('helpClose').addEventListener('click', () => setOpen(!open));
    document.getElementById('helpTitle').addEventListener('click', () => setOpen(!open));
    document.getElementById('helpParts').addEventListener('click', () => document.getElementById('btnParts').click());
    // sit just under the phone's info card, and step aside if there is not enough room above the toolbar
    const place = () => {
      const pc = document.getElementById('phoneCard');
      const top = (pc && !pc.hidden ? pc.getBoundingClientRect().bottom : 78) + 14;
      hc.style.top = top + 'px'; hc.classList.remove('nofit');
      if (!hc.hidden && top + hc.offsetHeight > window.innerHeight - 110) hc.classList.add('nofit');
      placeStrap();
    };
    window.__helpPlace = place; place(); if (window.ResizeObserver) new ResizeObserver(placeStrap).observe(hc); window.addEventListener('resize', place);
    if (window.ResizeObserver) new ResizeObserver(place).observe(document.getElementById('phoneCard'));
    new MutationObserver(place).observe(document.getElementById('phoneCard'), { childList: true, attributes: true });
  }
}
window.__bpReady = true;   // lets the recovery banner know the app started
