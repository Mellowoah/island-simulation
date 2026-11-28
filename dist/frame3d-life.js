// The people and their camps on the diorama (presentation only). Each band's camp: a cleared patch of earth, a grass
// hut for each of its households, a fire in a ring of stones that lights the ground at night. People in their own
// skin and wrap, children smaller. Those at camp sit in a ring round the fire (the world places them at the camp
// square, not where in it, so the ring is how it is drawn); those away stand where they are, walking as they go.
import * as THREE from './vendor/three.min.js';
import * as T from './terrain.js';
import { living } from './world.js';
import { groundAt } from './frame3d-land.js';
import { SKIN, CLOTH, pick } from './frame-people.js';

const MAX_PEOPLE = 800,
  CAMPS = 10,
  KM = T.TILE_KM;
const rgb = s => new THREE.Color().setRGB(...s.split(',').map(v => Math.pow(v / 255, 2.2)));

// A person: legs, hips, waist and shoulders turned on a lathe, a head, and a wrap at the hips.
function figure() {
  const outline = [
    [0, 0],
    [0.017, 0],
    [0.019, 0.06],
    [0.026, 0.1],
    [0.021, 0.14],
    [0.029, 0.168],
    [0.011, 0.184],
    [0, 0.19],
  ];
  return {
    body: new THREE.LatheGeometry(
      outline.map(([r, y]) => new THREE.Vector2(r, y)),
      10,
    ),
    head: new THREE.SphereGeometry(0.022, 12, 9).translate(0, 0.206, 0),
    wrap: new THREE.CylinderGeometry(0.029, 0.031, 0.04, 10).translate(0, 0.098, 0),
  };
}
export function buildLife() {
  const f = figure(),
    mat = () => new THREE.MeshStandardMaterial({ roughness: 0.75 }),
    make = g => Object.assign(new THREE.InstancedMesh(g, mat(), MAX_PEOPLE), { castShadow: true, count: 0 });
  const people = { body: make(f.body), head: make(f.head), wrap: make(f.wrap) },
    camps = Array.from({ length: CAMPS }, () => buildCamp());
  return { people, camps, parts: [people.body, people.head, people.wrap, ...camps.map(c => c.group)] };
}
// A camp's things: the cleared earth, six huts (as many shown as it has households), the fire, its stones and glow.
function buildCamp() {
  const group = new THREE.Group(),
    earth = new THREE.Mesh(
      new THREE.CircleGeometry(0.3, 28).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x6b5638, roughness: 1 }),
    ),
    huts = Array.from({ length: 6 }, () => hut()),
    stones = new THREE.InstancedMesh(
      new THREE.DodecahedronGeometry(0.009, 0),
      new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: 0.9 }),
      10,
    ),
    flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.014, 0.05, 7).translate(0, 0.025, 0),
      new THREE.MeshBasicMaterial({ color: 0xffb050 }),
    ),
    light = new THREE.PointLight(0xff9a40, 0, 1.6, 1.5),
    glow = glowSprite();
  earth.receiveShadow = true;
  earth.position.y = 0.004;
  const m = new THREE.Matrix4();
  for (let i = 0; i < 10; i++)
    stones.setMatrixAt(i, m.makeTranslation(Math.cos(i * 0.628) * 0.03, 0.004, Math.sin(i * 0.628) * 0.03));
  light.position.y = 0.12;
  glow.position.y = 0.04;
  group.add(earth, ...huts, stones, flame, light, glow);
  group.visible = false;
  return { group, huts, flame, light, glow };
}
let thatch = null;
// A grass hut: a dome of thatch, its doorway dark.
function hut() {
  thatch ??= thatchTexture();
  const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1),
      new THREE.MeshStandardMaterial({ map: thatch, roughness: 1 }),
    ),
    door = new THREE.Mesh(
      new THREE.CircleGeometry(0.022, 12, 0, Math.PI),
      new THREE.MeshBasicMaterial({ color: 0x140d06 }),
    );
  door.position.set(0, 0, 0.069);
  dome.add(door);
  dome.castShadow = dome.receiveShadow = true;
  return dome;
}
// Thatch: streaks of dry grass, light and dark, running down the dome.
function thatchTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#9a7c4c';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 700; i++) {
    const x = (i * 73.13) % 128,
      y = (i * 37.7) % 128,
      l = 120 + ((i * 53) % 90);
    g.strokeStyle = `rgba(${l},${l * 0.82},${l * 0.5},0.55)`;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + ((i % 7) - 3) * 0.6, y + 10 + (i % 9));
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// A soft warm glow round a fire, so it shows from across the island at night.
function glowSprite() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d'),
    r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,190,110,1)');
  r.addColorStop(0.25, 'rgba(255,140,60,0.45)');
  r.addColorStop(1, 'rgba(255,120,40,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false }),
  );
}
const bandOf = (s, p) => s.households[p.household]?.band;
// Each camp where its band is camped: huts on a ring facing the fire, one for each household of the band.
function placeCamps(life, land, w, night, now) {
  const bands = w.s.bands.filter(b => !b.ended);
  life.camps.forEach((c, i) => {
    const b = bands[i];
    c.group.visible = Boolean(b);
    if (!b) return;
    const x = b.camp.x + 0.5,
      y = b.camp.y + 0.5,
      homes = w.s.households.filter(h => h.band === b.id && h.members.some(id => w.s.people[id]?.alive)).length;
    c.group.position.set(x * KM, groundAt(land, x, y), y * KM);
    c.huts.forEach((h, n) => {
      const a = (n / Math.max(1, homes)) * Math.PI * 2 + b.id;
      h.visible = n < homes;
      h.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2);
      h.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a));
    });
    const burning = (b.fire?.fuel ?? 1) > 0;
    c.flame.visible = burning;
    c.flame.scale.y = 0.85 + 0.3 * Math.abs(Math.sin(now / 110 + i));
    c.light.intensity = burning ? (0.08 + 1.6 * night) * (0.9 + 0.1 * Math.sin(now / 130 + i)) : 0;
    c.glow.visible = burning && night > 0.15;
    c.glow.scale.setScalar((0.25 + 0.6 * night) * (0.92 + 0.08 * Math.sin(now / 90 + i)));
  });
}
// Where each person is drawn this moment, and how: sitting in the ring at camp, or standing (walking) away.
function poseOf(w, p, f, ring, now) {
  const [x0, y0] = w.prev.get(p.id) ?? [p.x, p.y],
    camp = w.s.bands.find(b => b.id === bandOf(w.s, p))?.camp,
    still = x0 === p.x && y0 === p.y;
  if (camp && still && p.x === camp.x && p.y === camp.y) {
    const key = `${camp.x},${camp.y}`,
      seat = ring.get(`${key}#`) ?? 0,
      n = ring.get(key) ?? 1,
      a = (seat / n) * Math.PI * 2,
      r = (0.075 + 0.005 * n) / KM;
    ring.set(`${key}#`, seat + 1);
    return { x: camp.x + 0.5 + Math.cos(a) * r, y: camp.y + 0.5 + Math.sin(a) * r, face: a + Math.PI, sit: true };
  }
  const x = x0 + (p.x - x0) * f + 0.5 + (((p.id * 37) % 7) - 3) / 10,
    y = y0 + (p.y - y0) * f + 0.5 + (((p.id * 53) % 7) - 3) / 10;
  return {
    x,
    y,
    face: still ? p.id : Math.atan2(p.y - y0, p.x - x0),
    sit: false,
    walk: still ? 0 : Math.abs(Math.sin(now / 170 + p.id)),
  };
}
// How many sit at each camp's fire this moment, so each ring is spaced for its number.
function campers(w, people) {
  const ring = new Map();
  for (const p of people) {
    const c = w.s.bands.find(b => b.id === bandOf(w.s, p))?.camp,
      [x0, y0] = w.prev.get(p.id) ?? [p.x, p.y];
    if (c && p.x === c.x && p.y === c.y && x0 === p.x && y0 === p.y)
      ring.set(`${c.x},${c.y}`, (ring.get(`${c.x},${c.y}`) ?? 0) + 1);
  }
  return ring;
}
// Everyone where they are this moment, and the camps.
export function placeLife(life, land, w, night, now) {
  const f = w.frac(),
    m = new THREE.Matrix4(),
    q = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    people = living(w.s).slice(0, MAX_PEOPLE),
    ring = campers(w, people),
    { body, head, wrap } = life.people;
  people.forEach((p, i) => {
    const o = poseOf(w, p, f, ring, now),
      size = p.body.age < 14 ? 0.5 + (0.5 * p.body.age) / 14 : 1,
      lift = o.sit ? -0.075 * size : 0.006 * (o.walk ?? 0);
    q.setFromAxisAngle(up, -o.face + Math.PI / 2);
    m.compose(
      new THREE.Vector3(o.x * KM, groundAt(land, o.x, o.y) + lift, o.y * KM),
      q,
      new THREE.Vector3(size, size, size),
    );
    for (const part of [body, head, wrap]) part.setMatrixAt(i, m);
    body.setColorAt(i, rgb(pick(SKIN, p.id, 7)));
    head.setColorAt(i, rgb(pick(SKIN, p.id, 7)));
    wrap.setColorAt(i, rgb(pick(CLOTH, p.id, 13)));
  });
  for (const part of [body, head, wrap]) {
    part.count = people.length;
    part.instanceMatrix.needsUpdate = true;
    if (part.instanceColor) part.instanceColor.needsUpdate = true;
  }
  placeCamps(life, land, w, night, now);
}
