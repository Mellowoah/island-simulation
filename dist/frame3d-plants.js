// What grows on the diorama (presentation only), placed from the map: acacias where it has woodland (four a square)
// and now and then out on the grass, tufts of grass on the grassland, reeds along the banks of lakes and rivers.
// The grass takes the season's colour from the plants layer (green to straw). Model sizes, far larger than true.
import * as THREE from './vendor/three.min.js';
import * as T from './terrain.js';
import { groundAt } from './frame3d-land.js';
import { RES } from './frame-render.js';

function hash(x, y, s) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ s;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// Several shapes made one (each without shared corners), keeping any colour they carry.
function merge(geos) {
  const parts = geos.map(g => g.toNonIndexed()),
    out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    if (!parts[0].attributes[name]) continue;
    const arrays = parts.map(g => g.attributes[name].array),
      all = new Float32Array(arrays.reduce((n, a) => n + a.length, 0));
    arrays.reduce((at, a) => (all.set(a, at), at + a.length), 0);
    out.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return out;
}
// Colour a shape, varied smoothly over it (by where each corner is, so faces do not show as patches).
const tint = (g, rgb, vary, seed) => {
  const n = g.attributes.position.count,
    p = g.attributes.position.array,
    c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const f = 1 - vary + vary * (1 + Math.sin(p[i * 3] * 90 + seed) * Math.cos(p[i * 3 + 2] * 80 - seed) + p[i * 3 + 1] * 2);
    c.set([rgb[0] * f, rgb[1] * f, rgb[2] * f], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
};
// An acacia: a leaning trunk forking into two limbs, under a wide, flat, layered crown, the trunk tall enough
// that the crown stands well above the people.
function acacia() {
  const bark = [0.16, 0.11, 0.07],
    wood = merge([
      tint(new THREE.CylinderGeometry(0.009, 0.016, 0.17, 6).translate(0, 0.085, 0).rotateZ(0.1), bark, 0.1, 1),
      tint(new THREE.CylinderGeometry(0.005, 0.008, 0.11, 5).rotateZ(0.75).translate(0.045, 0.2, 0), bark, 0.1, 2),
      tint(new THREE.CylinderGeometry(0.005, 0.008, 0.1, 5).rotateZ(-0.7).translate(-0.03, 0.2, 0.01), bark, 0.1, 3),
    ]);
  const blob = (x, y, z, r, s) =>
    tint(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.32, 1).translate(x, y, z), [0.1, 0.16, 0.045], 0.25, s);
  const crown = merge([
    blob(0, 0.255, 0, 0.085, 4),
    blob(0.07, 0.245, 0.03, 0.06, 5),
    blob(-0.07, 0.25, -0.02, 0.065, 6),
    blob(0.01, 0.27, -0.05, 0.055, 7),
  ]);
  return { wood, crown };
}
// A clump of blades: n of them, leaning out a little, `tall` high.
function clump(n, tall, rgb, seed) {
  const blades = Array.from({ length: n }, (_, i) =>
    tint(
      new THREE.ConeGeometry(0.0035, tall * (0.7 + 0.6 * hash(i, seed, 1)), 3)
        .translate(0, tall / 2, 0)
        .rotateZ((hash(i, seed, 2) - 0.5) * 0.6)
        .rotateX((hash(i, seed, 3) - 0.5) * 0.6)
        .translate((hash(i, seed, 4) - 0.5) * 0.02, 0, (hash(i, seed, 6) - 0.5) * 0.02),
      rgb,
      0.15,
      seed + i,
    ),
  );
  return merge(blades);
}
function instanced(geo, mat, spots, land) {
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, spots.length)),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0);
  spots.forEach(([x, y, size, turn], i) => {
    q.setFromAxisAngle(up, turn * 6.28);
    m.compose(
      new THREE.Vector3(x * T.TILE_KM, groundAt(land, x, y), y * T.TILE_KM),
      q,
      new THREE.Vector3(size, size, size),
    );
    mesh.setMatrixAt(i, m);
  });
  mesh.count = spots.length;
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
// Where things grow, square by square: trees (woodland four, grass now and then), grass tufts (on grass).
function spotsWhere(fn) {
  const out = [];
  for (let y = 0; y < T.TH; y++)
    for (let x = 0; x < T.TW; x++) {
      const n = fn(T.regionAt(x, y), x, y);
      for (let i = 0; i < n; i++)
        out.push([x + hash(x, y, 10 + i), y + hash(x, y, 20 + i), 0.7 + 0.6 * hash(x, y, 30 + i), hash(x, y, 40 + i)]);
    }
  return out;
}
// Reeds: clumps along the banks, where the land meets lake or river water.
function bankSpots(land) {
  const L = land.L,
    out = [];
  for (let j = 0; j < L.H; j += 2)
    for (let i = 0; i < L.W; i += 2) {
      const k = j * L.W + i;
      if (L.landness[k] > 0.55 && L.water[k] > 0.12 && L.water[k] < 0.36 && hash(i, j, 9) < 0.55 && out.length < 9000)
        out.push([i / RES, j / RES, 0.8 + 0.5 * hash(i, j, 11), hash(i, j, 12)]);
    }
  return out;
}
export function buildPlants(land) {
  const tree = acacia(),
    mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    trees = spotsWhere((r, x, y) => (r === 'woodland' ? 2 : r === 'grass' && hash(x, y, 3) < 0.08 ? 1 : 0)),
    tufts = spotsWhere((r, x, y) => (r === 'grass' ? 2 + Math.floor(2 * hash(x, y, 50)) : r === 'woodland' ? 1 : 0)),
    grass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const parts = [
    instanced(tree.wood, mat, trees, land),
    instanced(tree.crown, mat, trees, land),
    instanced(clump(9, 0.05, [1, 1, 1], 21), grass, tufts, land),
    instanced(clump(7, 0.1, [0.24, 0.32, 0.12], 33), mat, bankSpots(land), land),
  ];
  return { parts, grass, trees, cleared: '' };
}
// Clear the trees from round each band's camp (camps move, so this is redone when they do): a camp keeps open
// ground about it, as foragers' camps do.
export function clearCamps(plants, land, camps) {
  const key = camps.map(c => `${c.x},${c.y}`).join(' ');
  if (key === plants.cleared) return;
  plants.cleared = key;
  const keep = plants.trees.map(([x, y, s, turn]) => {
    const near = camps.some(c => Math.hypot(x - c.x - 0.5, y - c.y - 0.5) * T.TILE_KM < 0.45);
    return [x, y, near ? 0 : s, turn];
  });
  for (const mesh of plants.parts.slice(0, 2)) {
    const m = new THREE.Matrix4(),
      q = new THREE.Quaternion(),
      up = new THREE.Vector3(0, 1, 0);
    keep.forEach(([x, y, s, turn], i) => {
      q.setFromAxisAngle(up, turn * 6.28);
      m.compose(new THREE.Vector3(x * T.TILE_KM, groundAt(land, x, y), y * T.TILE_KM), q, new THREE.Vector3(s, s, s));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}
// The grass's colour for the season: green when growing, straw as it dies back (dryness 0..1, plants layer).
export function seasonGrass(plants, dryness) {
  plants.grass.color.setRGB(0.24 + 0.38 * dryness, 0.3 + 0.16 * dryness, 0.1 + 0.06 * dryness);
}
