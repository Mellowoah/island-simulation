// Herds on the diorama (presentation only), drawn from the animals layer: how many of each kind live in each map
// block of the map (fauna.js, in blocks of 8 by 8 squares, nature.js). One figure stands for several animals (FIGURE: zebra 1 for 4, impala 1 for 10, buffalo 1 for 2,
// dik-dik 1 for 40); they keep in herds of up to six and graze slowly. Model size, like everything on the diorama.
import * as THREE from './vendor/three.min.js';
import * as T from './terrain.js';
import { groundAt } from './frame3d-land.js';
import { CW } from './nature.js';

const FIGURE = { zebra: 4, impala: 10, buffalo: 2, dikdik: 40 };
const LOOK = {
  zebra: { coat: [0.82, 0.82, 0.78], size: 1 },
  impala: { coat: [0.62, 0.36, 0.16], size: 0.8 },
  buffalo: { coat: [0.1, 0.09, 0.08], size: 1.25 },
  dikdik: { coat: [0.5, 0.38, 0.26], size: 0.45 },
};
const MAX = 2000;
const lin = c => c.map(v => Math.pow(v, 2.2));

export function buildHerds() {
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 }),
    body = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.07, 0.065).translate(0, 0.1, 0), mat, MAX),
    head = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 0.04).translate(0.1, 0.15, 0), mat.clone(), MAX),
    legs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.07, 0.04).translate(0, 0.035, 0),
      new THREE.MeshStandardMaterial({ color: 0x2a2018, roughness: 1 }),
      MAX,
    );
  for (const m of [body, head, legs]) ((m.castShadow = true), (m.count = 0));
  return { body, head, legs, spots: [], parts: [body, head, legs] };
}
// Where the figures are: counted from the animals layer's numbers, square by square (each hour).
export function countHerds(herds, s) {
  const spots = [];
  for (const [kind, per] of Object.entries(FIGURE)) {
    const field = s.animals?.[kind];
    if (!field) continue;
    for (const [k, n] of Object.entries(field)) {
      const many = Math.floor(n / per);
      for (let i = 0; i < many && spots.length < MAX; i++) {
        const home = herdHome(Number(k), kind, Math.floor(i / 6));
        if (home) spots.push({ kind, home, i });
      }
    }
  }
  herds.spots = spots;
}
const hash = (a, b) => {
  const h = Math.imul(a ^ Math.imul(b, 668265263), 374761393);
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
};
// Where a herd of up to six figures keeps, inside its block: a dry-land square picked by hash (none if none found).
function herdHome(c, kind, herd) {
  const bx = (c % CW) * 8,
    by = Math.floor(c / CW) * 8,
    salt = kind.length * 131 + herd * 17;
  for (let tries = 0; tries < 12; tries++) {
    const x = bx + 8 * hash(c * 31 + tries, salt),
      y = by + 8 * hash(c * 57 + tries, salt + 7);
    if (['grass', 'woodland', 'shore'].includes(T.regionAt(Math.floor(x), Math.floor(y)))) return [x, y];
  }
  return null;
}
// Each figure grazing about its square: a slow wander, facing the way it drifts.
export function placeHerds(herds, land, now) {
  const m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    c = new THREE.Color();
  herds.spots.forEach(({ kind, home, i }, n) => {
    const seed = home[0] * 7.31 + home[1] * 3.7 + i * 1.7,
      t = now / 60000 + seed,
      x = home[0] + 0.45 * Math.sin(seed * 3.1) + 0.12 * Math.sin(t),
      y = home[1] + 0.45 * Math.cos(seed * 2.3) + 0.12 * Math.cos(t * 0.8),
      s = LOOK[kind].size;
    q.setFromAxisAngle(up, Math.atan2(-Math.sin(t * 0.8) * 0.8, Math.cos(t)));
    m.compose(new THREE.Vector3(x * T.TILE_KM, groundAt(land, x, y), y * T.TILE_KM), q, new THREE.Vector3(s, s, s));
    for (const part of herds.parts) part.setMatrixAt(n, m);
    c.setRGB(...lin(LOOK[kind].coat));
    herds.body.setColorAt(n, c);
    herds.head.setColorAt(n, c);
  });
  for (const part of herds.parts) {
    part.count = herds.spots.length;
    part.instanceMatrix.needsUpdate = true;
    if (part.instanceColor) part.instanceColor.needsUpdate = true;
  }
}
