// Save Garage - Copyright (C) 2026 NotHGM - GNU GPL v3 with the additional terms in NOTICE; see LICENSE.
// The fursuit's fur strands in the 3D view (ui/fursuit.js): the long loose hairs that stick out of the fur. The 3D files
// have none and neither does this page's data: each hair grows from a chance spot on the piece's own surface, so where
// they are, how many and how long is a likeness, not the game's. They move with the same bones as the spot they grow from.
const ROWS = 3;                                         // points along a hair, the last one its tip

// how each part is grown: hairs a square metre, the most of them, their length and half their width in metres. All as
// thick as the tail's (the look asked for); DENSITY draws a share of them
export const GROW = {body: {per: 60000, most: 130000, len: [0.009, 0.022], half: 0.0002}, head: {per: 60000, most: 34000, len: [0.007, 0.018], half: 0.00018},
  hands: {per: 60000, most: 22000, len: [0.006, 0.013], half: 0.00018}, feet: {per: 60000, most: 22000, len: [0.006, 0.014], half: 0.00018}, tail: {per: 60000, most: 18000, len: [0.016, 0.036], half: 0.0002}};
// the share of the grown hairs drawn (1: all; the page grows only the share it wants); every hair has its own chance,
// so any share is an even spread
export const DENSITY = {value: 1};

function dice(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// metres for one unit of the mesh's own numbers (packed files keep their positions in other units)
function unitOf(THREE, o, ix) {
  if (!o.isSkinnedMesh) return 1;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), p = o.geometry.attributes.position, out = [], step = Math.max(3, Math.floor(ix.length / 120) * 3);
  for (let i = 0; i < ix.length; i += step) {
    const raw = a.fromBufferAttribute(p, ix[i]).distanceTo(b.fromBufferAttribute(p, ix[i + 1]));
    if (!raw) continue;
    o.applyBoneTransform(ix[i], a.fromBufferAttribute(p, ix[i])); o.applyBoneTransform(ix[i + 1], b.fromBufferAttribute(p, ix[i + 1]));
    out.push(a.distanceTo(b) / raw);
  }
  return out.sort((x, y) => x - y)[out.length >> 1] || 1;
}

// where the hairs of a mesh grow: {tri, w: the spot in it, size: 0 to 1}. fur(u, v): how long the fur is there, 0 none
export function roots({pos, uv, ix, unit, fur, per, most, seed = 7}) {
  const n = ix.length / 3, sum = new Float64Array(n + 1), P = i => [pos.getX(i), pos.getY(i), pos.getZ(i)];
  for (let t = 0; t < n; t++) {
    const [a, b, c] = [P(ix[t * 3]), P(ix[t * 3 + 1]), P(ix[t * 3 + 2])], x = b.map((v, i) => v - a[i]), y = c.map((v, i) => v - a[i]);
    sum[t + 1] = sum[t] + Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) / 2;
  }
  const want = Math.min(most, Math.round(sum[n] * unit * unit * per)), r = dice(seed), out = [];
  for (let k = 0; k < want; k++) {
    const at = r() * sum[n];
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (sum[m + 1] < at) lo = m + 1; else hi = m; }
    let p = r(), q = r();
    if (p + q > 1) { p = 1 - p; q = 1 - q; }
    const w = [1 - p - q, p, q], i = [0, 1, 2].map(j => ix[lo * 3 + j]);
    const size = uv ? fur(w.reduce((s, v, j) => s + v * uv.getX(i[j]), 0), w.reduce((s, v, j) => s + v * uv.getY(i[j]), 0)) : 1;
    if (size > 0) out.push({tri: lo, w, size});
  }
  return out;
}

// the hairs of a worn mesh, as a mesh beside it; null where nothing grows
export async function grow(THREE, o, part, {fur = () => 1, share = 1, U = null, yieldFn = () => new Promise(r => setTimeout(r))} = {}) {
  const g = o.geometry, A = g.attributes, G = GROW[part], ix = o.userData.fsFaces?.full || g.userData.sgAll || g.index?.array;
  if (!ix || !A.normal || !G) return null;
  const unit = unitOf(THREE, o, ix), list = roots({pos: A.position, uv: A.uv, ix, unit, fur, per: G.per * share, most: G.most * share});
  if (!list.length) return null;
  const each = ROWS * 2 - 1, n = list.length * each, r = dice(11);
  const pos = new Float32Array(n * 3), nor = new Int8Array(n * 3), dir = new Int8Array(n * 3), side = new Float32Array(n), odds = new Float32Array(n), col = new Uint8Array(n * 3), root = new Uint32Array(n), index = new Uint32Array(list.length * (each - 2) * 3);
  const skin = A.skinIndex && {i: new Uint16Array(n * 4), w: new Float32Array(n * 4)}, reg = A.color_1 && new Float32Array(n * A.color_1.itemSize);
  const v = [0, 1, 2].map(() => new THREE.Vector3()), at = new THREE.Vector3(), up = new THREE.Vector3(), lie = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3(), get = ['getX', 'getY', 'getZ', 'getW'];
  const i8 = (v, a, e) => { a[e * 3] = Math.round(v.x * 127); a[e * 3 + 1] = Math.round(v.y * 127); a[e * 3 + 2] = Math.round(v.z * 127); };
  for (let k = 0; k < list.length; k++) {
    const s = list[k];
    if ((k & 8191) === 8191) await yieldFn();
    const c = [0, 1, 2].map(j => ix[s.tri * 3 + j]), mix = (attr, to) => { to.set(0, 0, 0); c.forEach((i, j) => to.addScaledVector(v[j].fromBufferAttribute(attr, i), s.w[j])); return to; };
    mix(A.position, at); mix(A.normal, up).normalize();
    const main = c[s.w.indexOf(Math.max(...s.w))], len = (G.len[0] + (G.len[1] - G.len[0]) * r() ** 1.6) * s.size / unit;
    // the fur lies down the body and out along the arms (the pieces are modelled arms out)
    lie.set(Math.abs(at.x * unit) > 0.24 && part !== 'feet' ? Math.sign(at.x) * 1.2 : 0, -1, 0).addScaledVector(up, -lie.dot(up));
    lie.normalize(); lie.x += (r() - 0.5) * 0.9; lie.y += (r() - 0.5) * 0.6; lie.z += (r() - 0.5) * 0.9;
    lie.addScaledVector(up, -lie.dot(up));
    const lift = 0.35 + r() * 0.65, shade = 0.72 + r() * 0.42, odd = r();
    for (let row = 0, e = k * each; row < ROWS; row++) {
      const t = row / (ROWS - 1), tip = row === ROWS - 1;
      p.copy(at).addScaledVector(up, len * (lift * (t - 0.35 * t * t) - 0.05)).addScaledVector(lie, len * 0.75 * t * t);
      d.copy(up).multiplyScalar(lift * (1 - 0.7 * t)).addScaledVector(lie, 1.5 * t).normalize();
      for (let h = 0; h < (tip ? 1 : 2); h++, e++) {
        p.toArray(pos, e * 3); i8(up, nor, e); i8(d, dir, e);
        odds[e] = odd;
        side[e] = tip ? 0 : (h ? 1 : -1) * G.half * (1 - 0.6 * t);
        col.fill(Math.min(255, Math.round(255 * shade * (0.5 + 0.6 * t) / 1.3)), e * 3, e * 3 + 3);
        root[e] = main;
        if (skin) for (let j = 0; j < 4; j++) { skin.i[e * 4 + j] = A.skinIndex[get[j]](main); skin.w[e * 4 + j] = A.skinWeight[get[j]](main); }
        if (reg) for (let j = 0; j < A.color_1.itemSize; j++) reg[e * A.color_1.itemSize + j] = A.color_1[get[j]](main);
      }
    }
    for (let j = 0; j < each - 2; j++) index.set([k * each + j, k * each + j + 1, k * each + j + 2], (k * (each - 2) + j) * 3);
  }
  if (!o.parent) return null;
  const G2 = new THREE.BufferGeometry(), put = (name, a, size) => G2.setAttribute(name, new THREE.BufferAttribute(a, size, !(a instanceof Float32Array)));
  G2.setAttribute('position', new THREE.BufferAttribute(pos, 3)); put('normal', nor, 3); put('color', col, 3); put('fsDir', dir, 3); put('fsSide', side, 1); put('fsOdds', odds, 1);
  if (skin) { G2.setAttribute('skinIndex', new THREE.BufferAttribute(skin.i, 4)); put('skinWeight', skin.w, 4); }
  if (reg) put('color_1', reg, A.color_1.itemSize);      // the game's layer masks hide the hairs with the fur they grow from
  G2.setIndex(new THREE.BufferAttribute(index, 1));
  const was = [].concat(o.material)[0], mat = new THREE.MeshStandardMaterial({roughness: 0.7, metalness: 0, vertexColors: true, side: THREE.DoubleSide});
  mat.color.setRGB(1.3, 1.3, 1.3);
  if ('envMapIntensity' in was) mat.envMapIntensity = was.envMapIntensity;
  const px = {value: 0.002}, one = {value: 1}, none = {value: 0};
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {fsShare: DENSITY, fsPx: px, sgFade: U?.sgFade || one, sgFadeSide: U?.sgFadeSide || none, sgInset: was.userData?.sgInset || none});
    // a hair is a flat band turned to the camera, never thinner than a third of a pixel to each side: where it would be,
    // fewer are drawn instead, so the fur is as dark or light from afar as near
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec3 fsDir; attribute float fsSide; attribute float fsOdds; uniform float fsPx; uniform float fsShare; uniform float sgInset;\nvoid main() {')
      .replace('#include <project_vertex>', `#include <project_vertex>
  {
    vec3 fsD = fsDir;
    #ifdef USE_SKINNING
      fsD = ( skinMatrix * vec4( fsD, 0.0 ) ).xyz;
    #endif
    vec3 fsS = cross( normalize( ( modelViewMatrix * vec4( fsD, 0.0 ) ).xyz ), normalize( mvPosition.xyz ) );
    float fsMin = - mvPosition.z * fsPx * 0.33;
    if ( fsOdds < fsShare * min( 1.0, FSHALF / fsMin ) ) mvPosition.xyz += fsS / max( length( fsS ), 1e-4 ) * sign( fsSide ) * max( abs( fsSide ), fsMin );
    gl_Position = projectionMatrix * mvPosition;
    if ( sgInset > 0.0 ) { vec4 fsQ = projectionMatrix * vec4( mvPosition.xyz + normalize( mvPosition.xyz ) * sgInset, 1.0 ); gl_Position.z = fsQ.z / fsQ.w * gl_Position.w; }
  }`.replace('FSHALF', G.half.toFixed(6)));
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform float sgFade; uniform float sgFadeSide;
void main() {
  { float fsH = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ); if ( sgFadeSide < 0.5 ? fsH >= sgFade : fsH < sgFade ) discard; }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize( vNormal );');   // lit as the fur it grows from, whichever way the band faces
  };
  mat.customProgramCacheKey = () => `fs-strands-3-${G.half}`;
  const m = o.isSkinnedMesh ? new THREE.SkinnedMesh(G2, mat) : new THREE.Mesh(G2, mat);
  m.position.copy(o.position); m.quaternion.copy(o.quaternion); m.scale.copy(o.scale);
  if (o.isSkinnedMesh) { m.bindMode = o.bindMode; m.bind(o.skeleton, o.bindMatrix); }
  m.frustumCulled = false; m.castShadow = false; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder;
  m.name = 'fursuit strands';
  const size = new THREE.Vector2();
  m.onBeforeRender = (renderer, scene, camera) => { px.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, renderer.getDrawingBufferSize(size).y)); };
  m.raycast = () => {};
  // sgHair: not cloth, so nothing under it counts as covered; sgCover: covered where the fur it grows from is
  let from = null, cover = null;
  m.userData = {sgHair: 'fur', sgOwn: true, sgLayer: o.userData.sgLayer, fsStrands: {tri: Uint32Array.from(list, s => s.tri), each, side: side.slice()}};
  Object.defineProperty(m.userData, 'sgCover', {enumerable: false, set() {}, get() {
    const c = o.userData.sgCover;
    if (c !== from) { from = c; cover = c instanceof Uint8Array ? Uint8Array.from(root, i => c[i]) : null; }
    return cover;
  }});
  o.parent.add(m);
  return m;
}

// only the hairs on the drawn triangles: off is a byte for each triangle, 1 where it is left out
export function trim(m, off) {
  const s = m.userData.fsStrands, a = m.geometry.attributes.fsSide;
  s.tri.forEach((t, k) => { for (let e = k * s.each; e < (k + 1) * s.each; e++) a.array[e] = off?.[t] ? 0 : s.side[e]; });
  a.needsUpdate = true;
}
export function tint(THREE, m, [r, g, b]) { m.material.color.setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace).multiplyScalar(1.3); }   // the hairs' own shades go to 1.3
