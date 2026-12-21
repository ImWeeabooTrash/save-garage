// Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
// The Wardrobe's Fursuit part (engine/fursuit.py, experimental): Jason's Mascot suit, or Chase's, in any colours, with the Wardrobe's
// 3D view (ui/wardrobe/viewer.js) wearing it as it is coloured. The page (app.js, fsHost) hands over the save's reading
// and the draft; nothing here writes a save. Colours are rows of one 256-colour palette (ui/fursuit-data.js).
import {SWATCH, SHADE, LIGHT as PALE, ZONES, HEADS as PAINT, FACE} from './fursuit-data.js';
import {grow, trim, tint} from './fursuit-strands.js';

export const BASE = '44e21c90';
export const ZONED = '86d1eaad';                       // the head made for three tints; its eyeballs are one flat colour
export const CHASE = {head: 'c69879c5', body: '408405aa', hands: '31e1a092'};
export const KIT = {head: 'b6f2da7a', body: '6df7e091', hands: 'ecd49679', feet: '37d14207', tail: '918a3c27'};
export const PARTS = ['head', 'body', 'hands', 'tail', 'feet'];
const NAME = {head: 'Head', body: 'Body', hands: 'Handpaws', feet: 'Footpaws', tail: 'Tail'};
export const BASES = {head: [[KIT.head, 'Mascot'], [CHASE.head, 'Chase'], [ZONED, 'Three colours (no iris)']], body: [[KIT.body, 'Mascot'], [CHASE.body, 'Chase']],
  hands: [[KIT.hands, 'Mascot'], [CHASE.hands, 'Chase']]};
// what each tint colours, and what that is (engine/fursuit.py, COLOUR ZONES)
const PLACES = {
  [KIT.head]: [['Whole-head tint', 'Tints the whole head in one colour, eyes too.']],
  [ZONED]: [['Crown, muzzle and eyeballs', 'Colours the top of the head, the muzzle, the ears and the eyeballs.'], ['Cheeks and neck', 'Colours the cheeks, jaw and neck.'], ['Face patches and eyelids', 'Colours the patches around the eyes and the eyelids.']],
  [KIT.body]: [['Main fur', 'Colours most of the body fur.'], ['Arms and legs', 'Colours the fur on the arms and legs.'], ['Belly', 'Colours the belly.']],
  [CHASE.body]: [['Main fur', 'Colours most of the body fur.'], ['Belly and markings', 'Colours the belly and the lighter markings.'], ['Arms and legs', 'Colours the fur on the arms and legs.']],
  [KIT.hands]: [['Glove fur', 'Colours the fur on the back of the handpaws.'], ['Palm pads', 'Colours the pads on the palms.'], ['Fingertips', 'Colours the tips of the fingers.']],
  [CHASE.hands]: [['Glove fur', 'Colours the fur on the back of the handpaws.'], ['Pads', 'Colours the pads on the palms and fingers.'], ['Underside', 'Colours the fur on the palms, between the pads.']],
  [KIT.feet]: [['Foot fur', 'Colours the fur on the footpaws.'], ['Toe pads', 'Colours the pads under the toes.'], ['Soles', 'Colours the soles.']],
  [KIT.tail]: [['Tail fur', 'Colours most of the tail.'], ['Tail stripe', 'Colours the stripe and tip of the tail.']]};
PLACES[CHASE.head] = PLACES[KIT.head];
export const kitOf = (p, v) => (BASES[p]?.some(b => b[0] === v?.kit) ? v.kit : KIT[p]);
export const placesOf = kit => PLACES[kit];
export const painted = kit => kit === KIT.head || kit === CHASE.head;
export const FACES = [[BASE, 'Neutral'], ['6d70155c', 'Unimpressed'], ['773228e0', 'Surprised'], ['c7ed4a55', 'Worried'], ['d9e5ee46', 'Angry'],
  ['56b0e7de', 'Smug'], ['4020babe', 'Sleepy'], ['910fdc9b', 'Focused'], ['04400361', 'No ears']];
const NO_EARS = '04400361';
// the head's model holds every brow (parts 11 to 16) and eyelid (21 to 28) at once; each expression hides all but its own
// (the state's 275822c4 mask in the render cache, bit n - 1 for part n)
const HIDDEN = {[BASE]: 0x00f0b400, '6d70155c': 0x0f006c00, '773228e0': 0x00f0d800, 'c7ed4a55': 0x0a507800, 'd9e5ee46': 0x00f06c00, '56b0e7de': 0x05a0cc00, '4020babe': 0x0f00d800,
  '910fdc9b': 0x0a50b400, [NO_EARS]: 0x00f0b400};
const CAMERA = {head: 'face', body: 'three-quarter', hands: 'hands', feet: 'feet', tail: 'back'};
const NAMED = {0: 'Black', 2: 'Grey', 6: 'White', 8: 'Cream', 233: 'Sand', 49: 'Brown', 57: 'Fox orange', 42: 'Gold', 85: 'Red', 89: 'Dark red', 96: 'Pink', 101: 'Berry', 112: 'Lilac', 115: 'Purple',
  128: 'Indigo', 144: 'Blue', 154: 'Sky blue', 172: 'Teal', 182: 'Green', 198: 'Lime'};

const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const LIGHT = bytes(SWATCH), DARK = bytes(SHADE), TOP = bytes(PALE);
export const rgbOf = (n, from = LIGHT) => [from[n * 3], from[n * 3 + 1], from[n * 3 + 2]];
export const hexOf = n => '#' + rgbOf(n).map(x => x.toString(16).padStart(2, '0')).join('');

// a palette colour at a depth of 0 (dark end) to 1 (light end), as a painted head's own light and dark picks it
export function depthOf(n, g) {
  const x = g * 63, d = rgbOf(n, DARK), m = rgbOf(n), t = rgbOf(n, TOP), at = (a, b, f) => a.map((v, i) => v + (b[i] - v) * f);
  return x < 8 ? at(d.map(v => v * 0.66), d, x / 8) : x < 29 ? at(d, m, (x - 8) / 21) : at(m, t, Math.min(1, (x - 29) / 26));
}
const unlin = v => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

// the palette in groups a person looks for, each from light to dark
export const GROUPS = ['Greys', 'Browns', 'Reds', 'Oranges', 'Yellows', 'Greens', 'Teals', 'Blues', 'Purples', 'Pinks'];
const groupOf = n => groupRgb(rgbOf(n));
export function groupRgb([r, g, b]) {
  const hi = Math.max(r, g, b), lo = Math.min(r, g, b), c = hi - lo;
  if (c < 18 || c / hi < 0.13) return 'Greys';
  const h = (hi === r ? ((g - b) / c + 6) % 6 : hi === g ? (b - r) / c + 2 : (r - g) / c + 4) * 60;
  if (h >= 12 && h < 50 && (hi < 150 || c / hi < 0.5)) return 'Browns';
  return h < 12 || h >= 345 ? 'Reds' : h < 40 ? 'Oranges' : h < 68 ? 'Yellows' : h < 160 ? 'Greens' : h < 195 ? 'Teals' : h < 255 ? 'Blues' : h < 295 ? 'Purples' : 'Pinks';
}
const lumRgb = ([r, g, b]) => r * 0.3 + g * 0.59 + b * 0.11, lum = n => lumRgb(rgbOf(n));
// (255 is no colour: the game reads it as off)
const SORTED = Object.fromEntries(GROUPS.map(g => [g, []]));
for (let n = 0; n < 255; n++) SORTED[groupOf(n)].push(n);
for (const g of GROUPS) SORTED[g].sort((a, b) => lum(b) - lum(a));

// ---- face paint: the 14 places and 255 colours of the FURVERTS menu (0 is stock). It is paint in the head's picture file,
// which no save holds: it shows in the 3D view and goes into a FURVERTS preset for the PC (furFile)
export const FACE_PLACES = ['Main coat', 'Cheeks', 'Muzzle', 'Nose', 'Inner ears', 'Brows and eye rims', 'Tongue', 'Irises', 'Pupils', 'Eye whites', 'Outer ears', 'Muzzle spots', 'Teeth', 'Crown'];
const hex6 = s => s.split(' ').map(x => [0, 2, 4].map(i => parseInt(x.slice(i, i + 2), 16)));
const TONE_SET = hex6('171719 808187 eaeaea 704127 e56a14 c5282c ca2684 ba89e3 224ed7 78bbee 1ea6a4 99cd36 f3cb35');
const TONE_NAMES = ['Black', 'Grey', 'White', 'Brown', 'Orange', 'Red', 'Magenta', 'Lilac', 'Blue', 'Sky blue', 'Teal', 'Lime', 'Yellow'];
const NATURAL = hex6('fff6e5 f3e5c8 d8b98a c39a6b e0a040 b5763a d2691e b4471c 7b3f1d 4e2a16 33200f 6b5b4e 8b7d6b e8b4b8');
const NATURAL_NAMES = ['Ivory', 'Cream', 'Sand', 'Tan', 'Honey', 'Caramel', 'Ginger', 'Rust', 'Chestnut', 'Chocolate', 'Dark brown', 'Ash brown', 'Taupe', 'Blush'];
const DEEP = [[100, 35], [95, 55], [90, 75], [85, 95], [60, 100], [40, 100], [22, 100], [45, 70], [30, 50]];
const HUES = ['red', 'vermilion', 'orange', 'amber', 'yellow', 'lime yellow', 'lime', 'leaf green', 'green', 'emerald', 'spring green', 'aquamarine', 'cyan', 'sky', 'azure', 'cornflower', 'blue', 'indigo', 'violet', 'purple', 'magenta', 'fuchsia', 'rose', 'crimson'];
const DEEP_NAMES = ['Deep', 'Dark', 'Rich', 'Vivid', 'Bright', 'Soft', 'Pastel', 'Muted', 'Dusky'];
export function toneRgb(n) {
  if (n < 14) return TONE_SET[n - 1];
  if (n < 26) return Array(3).fill(16 + Math.trunc((n - 14) * 218 / 11));
  if (n < 40) return NATURAL[n - 26];
  const h = ((n - 40) % 24) * 15 / 60, [s, w] = DEEP[Math.trunc((n - 40) / 24)], v = w * 2.55, i = Math.trunc(h) % 6, f = h - i;
  const p = v * (1 - s / 100), q = v * (1 - s / 100 * f), t = v * (1 - s / 100 * (1 - f));
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i].map(x => Math.trunc(x + 0.5));
}
const toneName = n => (n < 14 ? TONE_NAMES[n - 1] : n < 26 ? `Grey ${n - 13}` : n < 40 ? NATURAL_NAMES[n - 26] : `${DEEP_NAMES[Math.trunc((n - 40) / 24)]} ${HUES[(n - 40) % 24]}`);
const toneHex = n => '#' + toneRgb(n).map(x => x.toString(16).padStart(2, '0')).join('');
const TONES = Object.fromEntries(GROUPS.map(g => [g, []]));
for (let n = 1; n < 256; n++) TONES[groupRgb(toneRgb(n))].push(n);
for (const g of GROUPS) TONES[g].sort((a, b) => lumRgb(toneRgb(b)) - lumRgb(toneRgb(a)));
// the fur strands (the long loose hairs): the game's 13 hair colours the FURVERTS menu has, 0 is stock. A game file, so no
// save holds it; Mascot and Chase share it part by part
const STRAND_STOCK = [16, 14, 13];
const strandRgb = n => (n ? TONE_SET[n - 1] : STRAND_STOCK);
// the length of the fur at a face paint place (0 none: nose, tongue, eyes, teeth), and at the pads and soles of the paws
const FACE_FUR = [0, 1, 1, 0.45, 0, 0.5, 0.4, 0, 0, 0, 0, 0.8, 0.4, 0, 1];
const BARE = {[KIT.hands]: [0, 1], [CHASE.hands]: [0], [KIT.feet]: [0, 1]};
// the palette row nearest a colour
const nearRow = rgb => { let at = 0, best = Infinity; for (let n = 0; n < 255; n++) { const d = rgbOf(n).reduce((s, v, i) => s + (v - rgb[i]) ** 2, 0); if (d < best) { best = d; at = n; } } return at; };

// the colours the game has each piece in; a painted head has its paint instead
const STOCK = {[KIT.body]: [0, 0, 0], [CHASE.body]: [57, 6, 0], [KIT.hands]: [0, 0, 0], [CHASE.hands]: [0, 0, 6], [KIT.feet]: [0, 0, 0], [KIT.tail]: [0, 0], [ZONED]: [0, 0, 0]};
const shown = (parts, p) => parts[p]?.rows || STOCK[kitOf(p, parts[p])] || null;
const bodyOf = parts => { const [a, b, c] = shown(parts, 'body'); return kitOf('body', parts.body) === CHASE.body ? [a, c, b] : [a, b, c]; };   // main, limbs, belly
// what a part takes from the body's main, limb and belly colours
export function matched([main, limbs, belly], kit) {
  return {[KIT.head]: [main], [CHASE.head]: [main], [ZONED]: [main, belly, limbs], [KIT.body]: [main, limbs, belly], [CHASE.body]: [main, belly, limbs], [KIT.hands]: [limbs, belly, belly],
    [CHASE.hands]: [limbs, limbs, belly], [KIT.feet]: [limbs, belly, belly], [KIT.tail]: [main, belly]}[kit];
}
const own = (c, head) => ({head: head || {kit: ZONED, state: BASE, rows: matched(c, ZONED)}, ...Object.fromEntries(['body', 'hands', 'feet', 'tail'].map(p => [p, {rows: matched(c, KIT[p])}]))});
export const PRESETS = [['Mascot', {head: {kit: KIT.head, state: BASE}, body: {}, hands: {}, feet: {}, tail: {}}],
  ['Chase', {head: {kit: CHASE.head, state: 'd9e5ee46'}, body: {kit: CHASE.body}, hands: {kit: CHASE.hands}, feet: {}, tail: {rows: [57, 6]}}],
  ['Fox', own([57, 0, 6], {kit: CHASE.head, state: BASE})], ['Arctic', own([6, 5, 8])], ['Midnight', own([144, 0, 172])], ['Bubblegum', own([112, 101, 6])]];

// a pick as the engine takes it, or null when it isn't one
export function clean(x) {
  if (!x || typeof x !== 'object' || !x.parts?.body) return null;
  const parts = {};
  for (const p of PARTS) {
    const v = x.parts[p];
    if (!v || typeof v !== 'object') continue;
    const o = parts[p] = {};
    const kit = kitOf(p, v);
    if (BASES[p]) o.kit = kit;
    if (p === 'head') o.state = FACES.some(f => f[0] === v.state) ? v.state : BASE;
    if (p === 'head' && painted(kit) && Array.isArray(v.paint) && v.paint.length === 14 && v.paint.every(n => Number.isInteger(n) && n >= 0 && n <= 255) && v.paint.some(n => n)) o.paint = [...v.paint];
    if (Number.isInteger(v.strand) && v.strand > 0 && v.strand <= TONE_SET.length) o.strand = v.strand;
    if (Array.isArray(v.rows) && v.rows.length === PLACES[kit].length && v.rows.every(n => Number.isInteger(n) && n >= 0 && n <= 254)) o.rows = [...v.rows];
  }
  return {parts, ...(/^[0-9a-f]{8}$/.test(x.slot || '') ? {slot: x.slot} : {})};
}

// ---- painting the 3D pieces: each piece's picture made again from its zones and the picked colours
const zoneMaps = new Map();
async function zoneMap(part) {
  if (zoneMaps.has(part)) return zoneMaps.get(part);
  const img = new Image();
  img.src = 'data:image/png;base64,' + ZONES[part];
  await img.decode();
  const w = img.width, h = img.height, W = w * (w > 128 ? 2 : 4), H = h * (w > 128 ? 2 : 4);
  const draw = (cw, ch, f) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d', {willReadFrequently: true}); f(g); return [c, g]; };
  const [, g0] = draw(w, h, g => g.drawImage(img, 0, 0)), src = g0.getImageData(0, 0, w, h).data;
  // the PNG's four colours are the four zones: black 0, red 1, blue 2, green 3
  const zone = i => (src[i] > 127 ? 1 : src[i + 2] > 127 ? 2 : src[i + 1] > 30 ? 3 : 0);
  const share = [1, 2, 3].map(z => {                    // how much of each spot is zone 1, 2 and 3, with smooth edges
    const [c] = draw(w, h, g => { const d = g.createImageData(w, h); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = zone(i) === z ? 255 : 0; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); });
    const [, g] = draw(W, H, x => { x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H); });
    const px = g.getImageData(0, 0, W, H).data, out = new Uint8Array(W * H);
    for (let i = 0; i < out.length; i++) out[i] = px[i * 4];
    return out;
  });
  const m = {W, H, share};
  zoneMaps.set(part, m);
  return m;
}
// the folds and fur strokes of the piece's own picture, as a factor around 1; null when it can't be read
function detailOf(image, W, H) {
  try {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', {willReadFrequently: true});
    g.drawImage(image, 0, 0, W, H);
    const px = g.getImageData(0, 0, W, H).data, l = new Float32Array(W * H), some = [];
    for (let i = 0; i < l.length; i++) { l[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) || 1; if (i % 37 === 0) some.push(l[i]); }
    const mid = some.sort((a, b) => a - b)[some.length >> 1];
    for (let i = 0; i < l.length; i++) l[i] = Math.min(1.35, Math.max(0.45, l[i] / mid));
    return l;
  } catch { return null; }
}
function colourInto(g, m, rows, detail) {
  const d = g.createImageData(m.W, m.H), px = d.data, c = rows.map(n => rgbOf(n)), dark = rgbOf(rows[0], DARK), [a1, a2, a3] = m.share;
  const c1 = c[1] || c[0], c2 = c[2] || c[0];
  for (let i = 0, j = 0; i < a1.length; i++, j += 4) {
    const s1 = a1[i], s2 = a2[i], s3 = a3[i], s0 = Math.max(0, 255 - s1 - s2 - s3), k = (detail ? detail[i] : 1) / 255;
    for (let h = 0; h < 3; h++) px[j + h] = (c[0][h] * s0 + c1[h] * s1 + c2[h] * s2 + dark[h] * s3) * k;
    px[j + 3] = 255;
  }
  g.putImageData(d, 0, 0);
}
// a painted head: its groups of colour under its one tint, each as light or dark as its paint, or in the game's own paint
const paintMaps = new Map();
async function paintMap(kit) {
  if (paintMaps.has(kit)) return paintMaps.get(kit);
  const img = new Image();
  img.src = 'data:image/png;base64,' + PAINT[kit].png;
  await img.decode();
  const W = img.width, H = img.height, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', {willReadFrequently: true});
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, W, H).data, at = new Uint8Array(W * H);
  for (let i = 0; i < at.length; i++) at[i] = Math.round(px[i * 4] / 17);
  const m = {W: W * 2, H: H * 2, w: W, h: H, at, mix: PAINT[kit].mix};
  paintMaps.set(kit, m);
  return m;
}
function paintInto(g, m, rows, detail) {
  const c = m.mix.map(x => (rows ? depthOf(rows[0], x[1]) : x.map(unlin))), s = document.createElement('canvas');
  s.width = m.w; s.height = m.h;
  const sg = s.getContext('2d'), d = sg.createImageData(m.w, m.h), px = d.data;
  for (let i = 0, j = 0; i < m.at.length; i++, j += 4) { const v = c[m.at[i]]; px[j] = v[0]; px[j + 1] = v[1]; px[j + 2] = v[2]; px[j + 3] = 255; }
  sg.putImageData(d, 0, 0);
  g.imageSmoothingQuality = 'high'; g.filter = 'blur(1.2px)'; g.drawImage(s, 0, 0, m.W, m.H); g.filter = 'none';
  if (!detail) return;
  const f = g.getImageData(0, 0, m.W, m.H);
  for (let i = 0; i < detail.length; i++) { const k = Math.min(1, detail[i]); if (k < 1) for (let h = 0; h < 3; h++) f.data[i * 4 + h] *= k; }
  g.putImageData(f, 0, 0);
}
// face paint over a head's picture, each place as light or dark against its own average as the picture is there
const faceMaps = new Map();
async function faceMap(kit) {
  if (!faceMaps.has(kit)) {
    const img = new Image();
    img.src = 'data:image/png;base64,' + FACE[kit];
    await img.decode();
    const c = document.createElement('canvas'), w = c.width = img.width, h = c.height = img.height, g = c.getContext('2d', {willReadFrequently: true});
    g.drawImage(img, 0, 0);
    const px = g.getImageData(0, 0, w, h).data, at = new Uint8Array(w * h);
    for (let i = 0; i < at.length; i++) at[i] = Math.round(px[i * 4] / 17);
    faceMaps.set(kit, {w, h, at});
  }
  return faceMaps.get(kit);
}
function faceInto(g, W, H, map, picks, row) {
  const f = g.getImageData(0, 0, W, H), px = f.data, sum = new Float64Array(15), n = new Uint32Array(15);
  const zone = (x, y) => map.at[(y * map.h / H | 0) * map.w + (x * map.w / W | 0)], light = j => (px[j] * 3 + px[j + 1] * 5 + px[j + 2] * 2) / 10;
  for (let y = 0, j = 0; y < H; y++) for (let x = 0; x < W; x++, j += 4) { const z = zone(x, y); sum[z] += light(j); n[z]++; }
  const to = picks.map(v => (v ? toneRgb(v) : null));
  const put = (j, z, k, out) => {                       // the colour at j as it is when that spot is of place z, k ninths of it
    const c = z && to[z - 1], l = light(j), d = l - sum[z] / n[z], glint = z === 8 && l > 216;
    for (let h = 0; h < 3; h++) out[h] += (c && !glint ? Math.min(255, Math.max(0, c[h] + d * (d < 0 ? c[h] + 55 : 287 - c[h]) / 230)) : px[j + h]) * k;
  };
  const r = Math.ceil(W / map.w), out = [0, 0, 0];      // soft edges: a spot near one is a mix of the places around it
  for (let y = 0, j = 0; y < H; y++) for (let x = 0; x < W; x++, j += 4) {
    const xs = [Math.max(0, x - r), x, Math.min(W - 1, x + r)], ys = [Math.max(0, y - r), y, Math.min(H - 1, y + r)], z = zone(x, y);
    out.fill(0);
    if (zone(xs[0], ys[0]) === z && zone(xs[2], ys[0]) === z && zone(xs[0], ys[2]) === z && zone(xs[2], ys[2]) === z) { if (!z || !to[z - 1]) continue; put(j, z, 1, out); }
    else for (const b of ys) for (const a of xs) put(j, zone(a, b), 1 / 9, out);
    px[j] = out[0]; px[j + 1] = out[1]; px[j + 2] = out[2];
  }
  if (row !== undefined) {                             // the whole-head tint goes over the paint
    const lin = Array.from({length: 256}, (_, v) => depthOf(row, v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    for (let j = 0; j < px.length; j += 4) { const c = lin[px[j + 1]]; px[j] = c[0]; px[j + 1] = c[1]; px[j + 2] = c[2]; }
  }
  g.putImageData(f, 0, 0);
}

// a design as a saved preset of the FURVERTS mod on PC (wardrobe-1.fur to wardrobe-4.fur): 'FUR', version 3, five parts of
// source, expression, palette and three rows, the face paint of three heads, the fur strands, a name, a checksum
export function furFile(parts, name) {
  const b = new Uint8Array(109), rowsOf = (p, stock) => (parts[p]?.rows ? [1, ...parts[p].rows, ...(p === 'head' ? [255, 255] : [0])].slice(0, 4) : [0, ...stock]);
  b.set([70, 85, 82, 3]);
  const src = p => (p === 'head' && parts.head?.kit === ZONED ? 3 : parts[p] && kitOf(p, parts[p]) === CHASE[p] ? 1 : 0), head = src('head');
  const face = FACES.findIndex(f => f[0] === (parts.head?.state || BASE)), usual = head === 1 ? 4 : 0;
  const stock = {body: [[0, 0, 0], [57, 6, 0]], hands: [[255, 255, 255], [0, 0, 6]], head: [[255, 255, 255], [255, 255, 255], , [0, 0, 0]]};
  ['body', 'head', 'hands', 'feet', 'tail'].forEach((p, i) => {
    const s = src(p), [pal, ...rows] = rowsOf(p, stock[p]?.[s] || [0, 0, 0]);
    b[76 + i] = parts[p]?.strand || 0;
    b.set([s, p === 'head' && face !== usual ? (face + 1) << 1 : 0, pal, ...rows], 4 + i * 6);
  });
  if (head < 2 && parts.head?.paint) b.set(parts.head.paint, 34 + head * 14);
  b.set([...String(name || '').normalize('NFKD').replace(/[^\x20-\x7e]/g, '')].slice(0, 20).map(c => c.charCodeAt(0)), 86);
  let sum = 0;
  for (let i = 0; i < 107; i++) sum = (sum * 31 + b[i]) & 0xffff;
  b[107] = sum & 255; b[108] = sum >> 8;
  return b;
}

const KEEP = 'sg-fursuit-presets', THICK = 'sg-fursuit-strand-density';
const PHONE = () => typeof matchMedia === 'function' && matchMedia('(max-width: 720px), (pointer: coarse)').matches;
// the live view's density slider (kept in this browser): 100 is as thick as the tail's, close to the game. Only that share
// is grown, so a lower one is lighter for the computer; the full fur picture grows them all for one still
const thick = () => { let v = NaN; try { v = Number(localStorage.getItem(THICK)); } catch { /* none */ } return v >= 10 && v <= 100 ? v : PHONE() ? 15 : 40; };

export function create(root, host) {
  const {T, esc} = host;
  const ui = {part: 'body', zone: 0, face: -1};       // face: a face paint place instead of a zone
  let view = null, gone = false, building = null, sig = '';
  const partAt = {};                                   // piece id -> suit part, for the viewer's paint calls
  for (const p of PARTS) for (const k of BASES[p]?.map(b => b[0]) || [KIT[p]]) partAt[k] = p;
  const kept = {};                                     // what each base was coloured in, while the page is open
  const pick = () => clean(host.get());
  const now = () => pick() || {parts: clean({parts: {...(host.read()?.parts || {})}})?.parts || PRESETS[2][1]};
  const set = x => { host.set(x ? clean(x) : null); draw(); };

  // ---- the 3D view
  const jobs = new Map(), pending = new Set(), grownIn = new Set();
  let growShare = thick() / 100;
  function paint(id, obj, THREE, how) {
    const p = paintNow(id, obj, THREE, how);
    pending.add(p);
    p.finally(() => pending.delete(p));
    return p;
  }
  async function settled() { await new Promise(r => setTimeout(r, 60)); while (pending.size) await Promise.allSettled([...pending]); }
  // every grown hair taken away, to be grown again at another share
  function dropHairs() {
    const gone = [];
    for (const obj of grownIn) obj.traverse(o => { if (o.userData?.fsHairs) { if (o.userData.fsHairs.isMesh) gone.push(o.userData.fsHairs); delete o.userData.fsHairs; } });
    for (const m of gone) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); }
    grownIn.clear();
  }
  function regrow(share) { if (share === growShare) return; growShare = share; dropHairs(); view?.repaint(id => !!partAt[id.replace(/#hd$/, '')]); }
  async function paintNow(id, obj, THREE, {v = view, share = growShare, live = true} = {}) {
    const part = partAt[id];
    if (!part) return;
    const parts = now().parts, paint = painted(id), picks = paint ? parts.head?.paint : null, stock = paint && !parts.head?.rows;
    const mine = {};
    const list = [];
    obj.traverse(o => { if (o.isMesh && !o.userData.fsStrands) list.push(o); });
    if (part === 'head') for (const o of list) express(o, parts.head?.state || BASE);
    jobs.set(obj, mine);
    const m = paint ? await paintMap(id) : await zoneMap(ZONES[id] ? id : part), places = picks ? await faceMap(id) : null;
    if (gone || jobs.get(obj) !== mine) return;         // a newer colour, or gone
    for (const o of list) for (const mat of [].concat(o.material)) {
      const old = mat.map;
      if (!old) continue;
      let k = mat.userData.fsPaint;
      if (stock && !picks && id === CHASE.head) { if (k) mat.map = k.old; continue; }   // its model has the game's own picture
      if (!k) {
        const c = document.createElement('canvas');
        c.width = m.W; c.height = m.H;
        const t = new THREE.CanvasTexture(c);
        for (const x of ['wrapS', 'wrapT', 'flipY', 'channel', 'rotation', 'colorSpace', 'anisotropy']) t[x] = old[x];
        t.offset.copy(old.offset); t.repeat.copy(old.repeat); t.center.copy(old.center);
        k = mat.userData.fsPaint = {c, t, old, detail: detailOf(old.image, m.W, m.H)};
        mat.color.setRGB(1, 1, 1);
        if (mat.userData.sgBase) mat.userData.sgBase.setRGB(1, 1, 1);
      }
      mat.map = k.t;
      const g = k.c.getContext('2d', {willReadFrequently: true});
      if (picks) {
        if (id === CHASE.head) g.drawImage(k.old.image, 0, 0, m.W, m.H); else paintInto(g, m, null, k.detail);
        faceInto(g, m.W, m.H, places, picks, parts.head.rows?.[0]);
      }
      else if (paint) paintInto(g, m, stock ? null : parts.head.rows, id === CHASE.head ? null : k.detail);
      else colourInto(g, m, shown(parts, part), part === 'body' || part === 'hands' ? null : k.detail);
      k.t.needsUpdate = true;
    }
    const grown = await strands(id, part, obj, list, THREE, share, live);
    if (gone || jobs.get(obj) !== mine) return;
    v?.redraw?.(grown);
  }
  // the loose hairs of a piece, grown once; true when they were
  async function strands(id, part, obj, list, THREE, share, live) {
    let fresh = false;
    if (live) grownIn.add(obj);
    if (!list[0]?.userData.fsHairs) {
      const face = part === 'head' ? await faceMap(FACE[id] ? id : KIT.head) : null, bare = BARE[id], z = bare ? await zoneMap(ZONES[id] ? id : part) : null;
      if (gone || !obj.parent) return false;
      const cell = (x, n) => Math.min(n - 1, Math.floor((x - Math.floor(x)) * n));
      for (const o of list) {
        if (o.userData.fsHairs) continue;
        const t = [].concat(o.material)[0]?.map, at = t ? (u, v) => [u * t.repeat.x + t.offset.x, v * t.repeat.y + t.offset.y] : (u, v) => [u, v];
        const fur = face ? (u, v) => { const [x, y] = at(u, v); return FACE_FUR[face.at[cell(y, face.h) * face.w + cell(x, face.w)]]; }
          : z ? (u, v) => { const [x, y] = at(u, v), i = cell(y, z.H) * z.W + cell(x, z.W); return bare.some(b => z.share[b][i] > 100) ? 0 : 1; } : () => 1;
        const m = await grow(THREE, o, part, {fur, U: obj.userData.sgU, share});
        if (gone) return false;
        o.userData.fsHairs = m || true;
        if (m) { fresh = true; if (o.userData.fsFaces) trim(m, o.userData.fsFaces.off[o.userData.fsFaces.now]); }
      }
    }
    for (const o of list) if (o.userData.fsHairs?.isMesh) tint(THREE, o.userData.fsHairs, strandRgb(now().parts[part]?.strand));
    return fresh;
  }
  // an expression: only its own brows and eyelids are drawn, and "No ears" leaves out the triangles whose picture is the ears'
  function express(o, state) {
    const g = o.geometry, id = g.attributes.color_1, uv = g.attributes.uv, t = [].concat(o.material)[0]?.map, u = o.userData;
    if (!g.index || !uv || !t) return;
    if (!u.fsFaces) u.fsFaces = {full: g.index.array.slice(), off: {}, now: ''};
    const F = u.fsFaces;
    if (F.now === state) return;
    F.now = state;
    if (!F[state]) {
      const ix = F.full, mask = HIDDEN[state], part = i => { const v = id ? id.getY(i) : 0; return v > 0 && v < 1 ? Math.round(v * 255) : v; };
      const off = i => { const n = part(i); return n > 10 && n < 29 && (mask >>> (n - 1)) & 1; }, ear = state === NO_EARS ? earsOf(g, ix, uv, t) : () => false;
      const keep = [], gone = F.off[state] = new Uint8Array(ix.length / 3);
      for (let i = 0; i < ix.length; i += 3) if (!off(ix[i]) && !(ear(ix[i]) && ear(ix[i + 1]) && ear(ix[i + 2]))) keep.push(ix[i], ix[i + 1], ix[i + 2]); else gone[i / 3] = 1;
      F[state] = ix.slice().fill(ix[0]);                // the left-out triangles shrink to a point, so the count stays
      F[state].set(keep);
    }
    g.index.array.set(F[state]); g.index.needsUpdate = true;
    if (u.fsHairs?.isMesh) trim(u.fsHairs, F.off[state]);
  }
  function earsOf(g, ix, uv, t) {
    const tr = [t.repeat.x, t.offset.x, t.repeat.y, t.offset.y];
    const at = i => [uv.getX(i) * tr[0] + tr[1], uv.getY(i) * tr[2] + tr[3]], low = ([x, y]) => y > 0.79 && (x < 0.47 || x > 0.53);
    // the eye's picture reaches into the ears' part: there only what is joined to an ear counts
    const eye = ([x, y]) => x > 0.8 && y < 0.86, pos = g.attributes.position, up = new Map();
    const spot = i => `${pos.getX(i)},${pos.getY(i)},${pos.getZ(i)}`, root = k => { while (up.get(k) !== k) k = up.get(k); return k; };
    const tris = [];
    for (let i = 0; i < ix.length; i += 3) if ([0, 1, 2].every(k => low(at(ix[i + k])))) tris.push(i);
    for (const i of tris) { const ks = [0, 1, 2].map(k => spot(ix[i + k])); for (const k of ks) if (!up.has(k)) up.set(k, k); for (const k of ks.slice(1)) up.set(root(k), root(ks[0])); }
    const joined = new Set();
    for (const i of tris) for (let k = 0; k < 3; k++) if (!eye(at(ix[i + k]))) joined.add(root(spot(ix[i + k])));
    return i => { const k = spot(i); return low(at(i)) && up.has(k) && joined.has(root(k)); };
  }
  const worn = () => { const p = now().parts; return PARTS.filter(x => p[x]).map(x => ({id: kitOf(x, p[x])})); };
  function show(repaint = '') {
    if (!view) return;
    const w = worn(), s = w.map(x => x.id).join();
    if (s !== sig) { sig = s; view.dress(w); }
    if (repaint) view.repaint(id => partAt[id] === repaint || repaint === 'all');
  }
  // a 3D view of the suit: the live one, or a hidden one for the full fur picture (arms out, every hair, no idle)
  async function makeView(shot) {
    const m = await import('./wardrobe/viewer.js' + host.ver);
    const bus = {on: () => () => {}, emit(n, d) { if (n === 'error') console.error('Fursuit 3D:', d); }};
    host.css('viewer.css');
    let v = null;
    const own = shot ? (id, obj, THREE) => paint(id, obj, THREE, {v, share: 1, live: false}) : paint;
    return (v = m.create({bus, host: {...host.models, npcLook: () => null}, t: T, css: host.css, prefs: {get: (k, d) => (k === 'armsOut' ? !!shot : k === 'idle' && shot ? false : d), set() {}}, paint: own,
        // Chase's suit and paws and the three-colour head are the Mascot models in another texture
        data: {item: id => { const g = host.models.models3d()?.manifest?.items?.jason?.[id === CHASE.head ? id : KIT[partAt[id]]];
          return g && partAt[id] ? {part: g.slot || '', m3d: {web: g.src?.web || null, hd: g.src?.hd || null, hdp: g.src?.hdp || null, tint: null, layer: g.layer || '', hides: g.hides || []}} : null; }}}));
  }
  async function startView() {
    const stage = root.querySelector('[data-fs-stage]');
    if (!stage || view || building) return;
    building = (async () => {
      const v = await makeView(false);
      if (gone) { v.dispose(); return; }
      v.mount(stage);
      view = v;
      sig = '';
      show();
      await v.setCharacter('jason');
    })().catch(e => { console.error('Fursuit 3D:', e); stage.insertAdjacentHTML('beforeend', `<p class="fs-3d-fail">${esc(T('The 3D view couldn’t start. The colours still work.'))}</p>`); }).finally(() => { building = null; });
  }

  // ---- the panel
  const chip = c => `<span class="fs-chip" style="--c:${c}" aria-hidden="true"></span>`;
  const tones = (F, tone, dis) => `<p class="fs-now"><strong>${tone ? `${esc(T(toneName(tone)))}</strong> · ${tone} · ${toneHex(tone).toUpperCase()}` : `${esc(T('Stock'))}</strong>`}${tone ? ` <button type="button" class="btn small quiet" data-fs-tone="0"${dis}>${esc(T('This colour back to stock'))}</button>` : ''}</p>
        <div class="fs-pal">${GROUPS.map(g => `<div class="fs-grp"><h4>${esc(T(g))}</h4><div class="fs-sws">${TONES[g].map(n => `<button type="button" class="fs-sw${tone === n ? ' is-on' : ''}" style="--c:${toneHex(n)}" data-fs-tone="${n}" aria-pressed="${tone === n}" aria-label="${esc(T(toneName(n)))}" title="${esc(T(toneName(n)))}"${dis}></button>`).join('')}</div></div>`).join('')}</div>`;
  function panel() {
    const R = host.read(), on = host.exp(), x = now(), p = ui.part, v = x.parts[p], staged = !!pick(), dis = on ? '' : ' disabled';
    if (!R) return `<div class="callout">${esc(T('The outfit he has on can’t be read in this save.'))}</div>`;
    const why = {no_active_outfit: 'Jason is wearing one of his saved outfits in this save. In the game, change any one piece of his clothes, save, and open the save again.',
      npc_look_on: 'Jason is dressed as another character in this save. Put his own look back first (NPC swap).', looks_layout: 'The outfit he has on can’t be read in this save.'}[R.problem];
    if (!R.on) return `<div class="callout" role="note">${esc(T(why || 'The outfit he has on can’t be read in this save.'))}</div>`;
    const kit = kitOf(p, v), places = placesOf(kit), rows = shown(x.parts, p);
    if (ui.zone >= places.length) ui.zone = 0;
    const faces = p === 'head' && v && painted(kit), F = faces ? ui.face : -1, tone = F < 0 ? 0 : v.paint?.[F] || 0;
    const at = rows?.[ui.zone], sel = v?.rows ? at : -1;
    const tabs = PARTS.map(k => `<button type="button" class="ga-pill${k === p ? ' is-on' : ''}" data-fs-part="${k}" aria-pressed="${k === p}">${esc(T(NAME[k]))}</button>`).join('');
    const base = !v || !BASES[p] ? '' : `<label class="fs-field"><span>${esc(T('Base'))}</span><select data-fs-base${dis}>${BASES[p].map(([k, n]) => `<option value="${k}"${kit === k ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
    const about = !v ? '' : kit === CHASE.body ? 'Chase’s suit never showed up on an Xbox, so it can’t be saved there. It isn’t tested on other systems. The Mascot suit in the same colours is the safe pick.'
      : kit === ZONED ? 'This head has no iris in the game: its eyeballs are one flat colour.' : painted(kit) ? '' : p === 'tail' || p === 'feet' ? 'Mascot and Chase have the same one, in other colours.' : '';
    const face = p !== 'head' || !v ? '' : `<label class="fs-field"><span>${esc(T('Expression'))}</span><select data-fs-face${dis}>${FACES.map(([k, n]) => `<option value="${k}"${v.state === k ? ' selected' : ''}>${esc(T(n))}</option>`).join('')}</select></label>`;
    const zones = !v ? `<p class="note">${esc(T('This part is off.'))}</p>`
      : `<div class="fs-zones" role="group" aria-label="${esc(T('Places to colour'))}">${places.map(([n], i) => `<button type="button" class="fs-zone${F < 0 && i === ui.zone ? ' is-on' : ''}" data-fs-zone="${i}" aria-pressed="${F < 0 && i === ui.zone}">${rows ? chip(hexOf(rows[i])) : ''}<span>${esc(T(n))}</span></button>`).join('')}</div>
        ${faces ? `<h3 class="fs-h">${esc(T('Face paint'))} <span class="fs-tag">${esc(T('PC with FURVERTS only'))}</span></h3>
        <div class="fs-zones" role="group" aria-label="${esc(T('Face paint'))}">${FACE_PLACES.map((n, i) => `<button type="button" class="fs-zone" data-fs-sect="${i}" aria-pressed="${i === F}">${v.paint?.[i] ? chip(toneHex(v.paint[i])) : ''}<span>${esc(T(n))}</span></button>`).join('')}</div>` : ''}
        ${faces && (F >= 0 || v.paint) ? `<p class="note">${esc(T('A save can’t hold face paint, so on a console this head keeps the game’s own paint. For your own colours on a console, use the head with three colour places. For PC, save a preset below and get its PC file.'))}</p>
        <button type="button" class="btn small" data-fs-three${dis}>${esc(T('Use the three-colour head'))}</button>` : ''}
        ${F >= 0 ? tones(F, tone, dis) : `<p class="note">${esc(T(places[ui.zone][1]))}</p>
        <p class="fs-now"><strong>${rows ? `${esc(T(NAMED[at] || groupOf(at)))}</strong> · ${at} · ${hexOf(at).toUpperCase()}` : `${esc(T('The game’s own paint'))}</strong>`}${v.rows ? ` <button type="button" class="btn small quiet" data-fs-stock${dis}>${esc(T('This colour back to stock'))}</button>` : ''}</p>
        <div class="fs-pal">${GROUPS.map(g => `<div class="fs-grp"><h4>${esc(T(g))}</h4><div class="fs-sws">${SORTED[g].map(n => `<button type="button" class="fs-sw${sel === n ? ' is-on' : ''}" style="--c:${hexOf(n)}" data-fs-row="${n}" aria-pressed="${sel === n}" aria-label="${esc(T(NAMED[n] || g))} ${n}" title="${esc(T(NAMED[n] || g))} ${n}"${dis}></button>`).join('')}</div></div>`).join('')}</div>`}`;
    const hairs = !v ? '' : `<div class="fs-hairs"><h3 class="fs-h">${esc(T('Fur strands'))} <span class="fs-tag">${esc(T('PC with FURVERTS only'))}</span></h3>
        <p class="note">${esc(T('The long loose hairs that stick out of the fur, not the fur under them. The game has 13 colours for them. A save can’t hold it, so a console shows the stock ones.'))}</p>
        <p class="fs-now"><strong>${esc(T(v.strand ? TONE_NAMES[v.strand - 1] : 'Stock'))}</strong></p>
        <div class="fs-sws" role="group" aria-label="${esc(T('Fur strands'))}">${[0, ...TONE_SET.keys()].map((_, n) => `<button type="button" class="fs-sw${n ? '' : ' fs-none'}${(v.strand || 0) === n ? ' is-on' : ''}" style="--c:rgb(${strandRgb(n)})" data-fs-strand="${n}" aria-pressed="${(v.strand || 0) === n}" aria-label="${esc(T(n ? TONE_NAMES[n - 1] : 'Stock'))}" title="${esc(T(n ? TONE_NAMES[n - 1] : 'Stock'))}"${dis}></button>`).join('')}</div>
        <label class="fs-field fs-thick"><span>${esc(T('Fur strand density in the live 3D view'))} <output data-fs-thick-out>${thick()}%</output></span><input type="range" min="10" max="100" step="5" value="${thick()}" data-fs-thick aria-describedby="fs-thick-help"></label>
        <p class="note" id="fs-thick-help">${esc(T('Only the 3D view. 100% is as thick as the tail, close to the game, and the heaviest for your computer.'))}</p>
        <button type="button" class="btn small" data-fs-shot${ui.shooting ? ' disabled' : ''}>${esc(T(ui.shooting ? 'Drawing the picture…' : 'Full fur picture'))}</button>
        <p class="note">${esc(T('Like a screenshot in the game: one still picture drawn in the background, arms out, with every hair at full density. The live view doesn’t change.'))}</p>
        ${ui.shot ? `<figure class="fs-shot"><img src="${ui.shot}" alt="${esc(T('Jason in the fursuit, arms out, with full fur strands'))}"><figcaption><a class="btn small quiet" href="${ui.shot}" download="fursuit.png">${esc(T('Download picture'))}</a></figcaption></figure>` : ''}</div>`;
    const mine = presets();
    const saved = `<details class="fs-saved"${ui.saved ? ' open' : ''}><summary>${esc(T('Saved presets'))}</summary>${mine.map((m, i) => `<div class="fs-slot"><input type="text" maxlength="20" data-fs-name="${i}" value="${esc(m?.name || '')}" placeholder="${esc(T('Preset'))} ${i + 1}" aria-label="${esc(T('Name of preset'))} ${i + 1}">
        <button type="button" class="btn small" data-fs-load="${i}"${m ? dis : ' disabled'}>${esc(T('Wear'))}</button><button type="button" class="btn small quiet" data-fs-keep="${i}">${esc(T(m ? 'Replace' : 'Save'))}</button><button type="button" class="btn small quiet" data-fs-pc="${i}"${m ? '' : ' disabled'}>${esc(T('PC file'))}</button></div>`).join('')}
      <p class="note">${esc(T('PC file: put it in the FURVERTS folder (VODKA, plugins, Kerosene, addons, furverts). It takes the place of the saved preset with that number in the mod’s menu, and it keeps the face paint and the fur strands.'))}</p></details>`;
    const slots = (host.slots() || []).filter(s => s.listed);
    return `${on ? '' : `<p class="note fs-exp">${esc(T(host.expText))}</p>`}
      <label class="toggle fs-wear"><input type="checkbox" role="switch" data-fs-wear ${staged ? 'checked' : ''}${dis}><span class="track" aria-hidden="true"></span> <strong>${esc(T('Put this fursuit on Jason'))}</strong></label>
      <div class="fs-presets" role="group" aria-label="${esc(T('Ready-made colours'))}">${PRESETS.map(([n], i) => `<button type="button" class="btn small" data-fs-preset="${i}"${dis}>${esc(T(n))}</button>`).join('')}</div>
      <div class="fs-tabs" role="group" aria-label="${esc(T('Parts of the suit'))}">${tabs}</div>
      ${p === 'body' ? `<button type="button" class="btn small" data-fs-match${dis}>${esc(T('Match every part to the body'))}</button>`
        : `<label class="toggle"><input type="checkbox" role="switch" data-fs-has ${v ? 'checked' : ''}${dis}><span class="track" aria-hidden="true"></span> ${esc(T('Wear this part'))}</label>`}
      ${base}${about ? `<p class="note">${esc(T(about))}</p>` : ''}${face}${zones}${hairs}
      ${v?.rows || v?.paint || v?.strand ? `<button type="button" class="btn small quiet" data-fs-reset>${esc(T('Reset this part’s colours to stock'))}</button>` : ''}
      ${saved}
      ${slots.length ? `<label class="fs-field"><span>${esc(T('Also keep the suit as a saved outfit'))}</span><select data-fs-slot${staged ? dis : ' disabled'}><option value="">${esc(T('No'))}</option>${slots.map(s => `<option value="${esc(s.slot)}"${x.slot === s.slot ? ' selected' : ''}>${esc(T('Outfit {0}').replace('{0}', s.number))}${s.empty ? ' · ' + esc(T('Empty')) : s.name ? ' · ' + esc(s.name) : ''}</option>`).join('')}</select></label>
      <p class="note">${esc(T('A saved outfit keeps the suit and the expression, but in the game’s own colours: the game has no place for custom colours there.'))}</p>` : ''}`;
  }
  // the full fur picture, as a screenshot in the game: a hidden 3D view of its own, arms out and the whole body from the
  // front, every hair grown (as thick as the tail's), drawn once and thrown away. The live view is left as it is
  async function shoot() {
    if (ui.shooting) return;
    ui.shooting = true; draw();
    const box = document.createElement('div');
    box.className = 'wdx fs-offstage';
    box.setAttribute('aria-hidden', 'true');
    document.body.append(box);
    let v = null;
    try {
      v = await makeView(true);
      if (gone) return;
      v.mount(box);
      const dressed = v.dress(worn());
      await v.setCharacter('jason');
      await dressed;
      await v.dress(worn());
      await settled();
      v.camera('full', {instant: true});
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      const blob = await v.renderTo(1000, 1500, {scale: PHONE() ? 1 : 2});
      if (gone) return;
      if (blob) { if (ui.shot) URL.revokeObjectURL(ui.shot); ui.shot = URL.createObjectURL(blob); }
    } catch (e) { console.error('Fursuit picture:', e); }
    finally {
      try { v?.dispose(); } catch { /* gone */ }
      box.remove();
      if (!gone) { ui.shooting = false; draw(); }
    }
  }
  // four presets kept in this browser, as many as the game's menu has
  function presets() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(KEEP)); } catch { /* none */ }
    return [0, 1, 2, 3].map(i => { const m = Array.isArray(a) ? a[i] : null, c = m && clean(m); return c ? {name: String(m.name || '').slice(0, 20), parts: c.parts} : null; });
  }
  function keepPreset(i, m) { const a = presets(); a[i] = m; try { localStorage.setItem(KEEP, JSON.stringify(a)); } catch { /* not kept */ } }
  function draw() {
    if (gone) return;
    if (!root.querySelector('[data-fs-stage]')) {
      root.innerHTML = `<div class="fs-grid"><div class="wdx fs-stage" data-fs-stage></div><div class="fs-panel" data-fs-panel></div></div>`;
      startView();
    }
    const el = root.querySelector('[data-fs-panel]'), pal = el.querySelector('.fs-pal')?.scrollTop || 0;
    const a = document.activeElement, at = el.contains(a) ? [...a.attributes].find(x => x.name.startsWith('data-fs-')) : null;
    el.innerHTML = panel();
    const p2 = el.querySelector('.fs-pal');
    if (p2) p2.scrollTop = pal;
    if (at) el.querySelector(`[${at.name}="${CSS.escape(at.value)}"]`)?.focus({preventScroll: true});
    if (!host.slots()) host.loadSlots?.().then(() => { if (!gone && host.slots()?.length) draw(); }, () => {});
  }
  const change = f => { const x = now(); f(x); set(x); };
  function onClick(e) {
    const b = e.target.closest?.('button');
    if (!b || !root.contains(b)) return;
    const d = b.dataset;
    if (d.fsPart) { ui.part = d.fsPart; ui.zone = 0; ui.face = -1; view?.camera(CAMERA[ui.part]); draw(); }
    else if (d.fsZone !== undefined) { ui.zone = Number(d.fsZone); ui.face = -1; draw(); }
    else if (d.fsSect !== undefined) { ui.face = Number(d.fsSect); draw(); }
    else if (d.fsTone !== undefined) { change(x => { const h = x.parts.head, a = h.paint || Array(14).fill(0); a[ui.face] = Number(d.fsTone); h.paint = a; }); show('head'); }
    else if ('fsShot' in d) shoot();
    else if (d.fsStrand !== undefined) { change(x => { x.parts[ui.part].strand = Number(d.fsStrand); }); show(ui.part); }
    else if ('fsThree' in d) {                          // the face paint's coat, cheeks and brows as that head's three tints
      change(x => { const h = x.parts.head, own = matched(bodyOf(x.parts), ZONED); kept[h.kit] = {rows: h.rows, paint: h.paint}; x.parts.head = {kit: ZONED, state: h.state, ...(h.strand ? {strand: h.strand} : {}), rows: [0, 1, 5].map((s, i) => (h.paint?.[s] ? nearRow(toneRgb(h.paint[s])) : own[i]))}; });
      ui.zone = 0; ui.face = -1; show('head');
    }
    else if (d.fsPc !== undefined) {
      const i = Number(d.fsPc), m = presets()[i];
      if (m) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([furFile(m.parts, m.name)], {type: 'application/octet-stream'})); a.download = `wardrobe-${i + 1}.fur`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    }
    else if (d.fsRow !== undefined) { change(x => { const r = [...(shown(x.parts, ui.part) || [0])]; r[ui.zone] = Number(d.fsRow); x.parts[ui.part].rows = r; }); show(ui.part); }
    else if (d.fsPreset !== undefined) { const slot = pick()?.slot; set({parts: JSON.parse(JSON.stringify(PRESETS[Number(d.fsPreset)][1])), slot}); show('all'); }
    else if ('fsMatch' in d) {                          // a head in its own paint keeps it
      change(x => { const c = bodyOf(x.parts); for (const k of PARTS) if (x.parts[k] && !(k === 'head' && painted(x.parts.head.kit) && !x.parts.head.rows)) x.parts[k].rows = matched(c, kitOf(k, x.parts[k])); });
      show('all');
    }
    else if ('fsStock' in d) { change(x => { const v = x.parts[ui.part], s = STOCK[kitOf(ui.part, v)]; if (s) v.rows[ui.zone] = s[ui.zone]; if (!s || v.rows.every((n, i) => n === s[i])) delete v.rows; }); show(ui.part); }
    else if ('fsReset' in d) { change(x => { delete x.parts[ui.part].rows; delete x.parts[ui.part].paint; delete x.parts[ui.part].strand; }); show(ui.part); }
    else if (d.fsLoad !== undefined) { const m = presets()[Number(d.fsLoad)], slot = pick()?.slot; if (m) { ui.saved = true; set({parts: m.parts, slot}); show('all'); } }
    else if (d.fsKeep !== undefined) { const i = Number(d.fsKeep); ui.saved = true; keepPreset(i, {name: root.querySelector(`[data-fs-name="${i}"]`)?.value.trim() || `${T('Preset')} ${i + 1}`, parts: now().parts}); draw(); }
  }
  function onChange(e) {
    const el = e.target, d = el.dataset;
    if ('fsWear' in d) { set(el.checked ? now() : null); show('all'); }
    else if ('fsHas' in d) { change(x => { if (el.checked) x.parts[ui.part] = {...(ui.part === 'head' ? {kit: ZONED, state: BASE} : {}), rows: matched(bodyOf(x.parts), ui.part === 'head' ? ZONED : KIT[ui.part])}; else delete x.parts[ui.part]; }); show(ui.part); }
    else if ('fsBase' in d) {                           // each base keeps the colours it was given
      change(x => {
        const v = x.parts[ui.part], was = kitOf(ui.part, v), next = el.value;
        kept[was] = {rows: v.rows, paint: v.paint};
        v.kit = next;
        const r = next in kept ? kept[next].rows : painted(next) ? null : v.rows || next === ZONED ? matched(ui.part === 'body' ? (was === CHASE.body ? [v.rows[0], v.rows[2], v.rows[1]] : v.rows) : bodyOf(x.parts), next) : null;
        if (r) v.rows = r; else delete v.rows;
        if (kept[next]?.paint) v.paint = kept[next].paint; else delete v.paint;
      });
      show(ui.part);
    }
    else if ('fsFace' in d) { change(x => { x.parts.head.state = el.value; }); show('head'); }
    else if ('fsSlot' in d) change(x => { if (el.value) x.slot = el.value; else delete x.slot; });
  }
  root.addEventListener('click', onClick);
  root.addEventListener('change', onChange);
  function onInput(e) {
    if (!('fsThick' in e.target.dataset)) return;
    const n = Number(e.target.value);
    try { localStorage.setItem(THICK, String(n)); } catch { /* not kept */ }
    const o = root.querySelector('[data-fs-thick-out]');
    if (o) o.textContent = `${n}%`;
  }
  root.addEventListener('input', onInput);
  let thickTimer = 0;
  root.addEventListener('change', e => { if ('fsThick' in e.target.dataset) { clearTimeout(thickTimer); thickTimer = setTimeout(() => regrow(Number(e.target.value) / 100), 150); } });
  draw();
  return {
    update() { draw(); show('all'); },
    stats: () => view?.stats() || null,
    close() { gone = true; if (ui.shot) URL.revokeObjectURL(ui.shot); root.removeEventListener('click', onClick); root.removeEventListener('change', onChange); root.removeEventListener('input', onInput); view?.dispose(); view = null; },
  };
}
