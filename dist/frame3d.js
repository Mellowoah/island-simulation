// Island, the diorama: the same world as the picture frame (frame.html), drawn as a table-top model in 3D by the
// graphics chip. Presentation only. The world lives in time with the viewer's own day (frame-world.js); its sun casts
// the shadows; the grass takes the season from the plants layer; herds graze; fires burn at night. A tour visits the
// world's people in turn, following each for three minutes (or whoever the latest news is about), with a caption in
// the world's own words (frame3d-tour.js).
// Two ways to show it:
// - photographs (the default): every 45 seconds a still is made at full quality, up to 4K, from the world as it is at
//   that moment, and fades in over the last one; slow chips have all the time they need to make each one sharp.
// - ?live=1: drawn continuously, about 30 times a second, the camera moving.
import { living } from './world.js';
import { frameWorld, dryness } from './frame-world.js';
import { knownField } from './frame-render.js';
import * as T from './terrain.js';
import { buildLand, colourLand, buildSea, buildWater, groundAt } from './frame3d-land.js';
import { buildLife, placeLife } from './frame3d-life.js';
import { buildPlants, seasonGrass, clearCamps } from './frame3d-plants.js';
import { buildHerds, countHerds, placeHerds } from './frame3d-animals.js';
import { makeStage, lightFor, aim } from './frame3d-stage.js';
import { closeness, visitFor, visitPlace, caption } from './frame3d-tour.js';

const Q = new URLSearchParams(location.search),
  LIVE = Q.get('live') === '1',
  SHOT = 45000;
const w = frameWorld(Number(Q.get('seed')) || 41, new Date(Number(Q.get('since')) || 2026, 10, 1));
const canvas = document.getElementById('world'),
  note = document.getElementById('note'),
  words = document.getElementById('caption');
let st,
  land,
  life,
  herds,
  plants,
  night = 0,
  seen = { discovered: -1, dry: -1 };
const tour = {};

function build() {
  land = buildLand();
  st = makeStage(canvas, land.size);
  life = buildLife();
  herds = buildHerds();
  plants = buildPlants(land);
  st.scene.add(land.mesh, buildWater(land), ...buildSea(land), ...plants.parts, ...life.parts, ...herds.parts);
}
// Each few seconds: step whatever hours have passed; recolour the land when the season or what is known has moved.
function tick() {
  const hour = w.s.tick;
  while (w.s.tick < Math.floor(w.target())) w.step();
  const dry = Math.round(dryness(w.s) * 50) / 50;
  if (dry !== seen.dry || w.s.discovered !== seen.discovered) {
    colourLand(land, dry, knownField(land.L, w.s.seenAt));
    seasonGrass(plants, dry);
    seen = { discovered: w.s.discovered, dry };
  }
  if (hour !== w.s.tick || !herds.spots.length) countHerds(herds, w.s);
  clearCamps(plants, land, w.s.bands.filter(b => !b.ended).map(b => b.camp));
  night = lightFor(st, w.sun());
  const d = w.date();
  note.textContent = `Island ${w.seed} · Year ${d.year}, ${d.month} · ${living(w.s).length} people`;
}
// The size to draw at: the screen's own pixels; photographs at least 4K wide where the screen is that large.
function fit(scale = 1) {
  const dpr = Math.min(2, window.devicePixelRatio || 1),
    W = Math.round(innerWidth * dpr * scale),
    H = Math.round(innerHeight * dpr * scale);
  if (canvas.width !== W || canvas.height !== H) {
    st.renderer.setSize(W, H, false);
    st.post.resize(W, H);
  }
  return W / H;
}
// One picture of the world at `now`: the camera where the tour has it, everyone where they are, the caption.
function picture(now, mix) {
  const visit = visitFor(tour, w, now),
    place = visitPlace(w, visit, tour),
    follow = place && {
      at: [place.x * T.TILE_KM, place.y * T.TILE_KM, groundAt(land, place.x, place.y)],
      facing: place.facing,
    };
  aim(st, now, fit(LIVE ? 1 : Math.max(1, 3840 / (innerWidth * Math.min(2, devicePixelRatio || 1)))), follow, mix);
  st.post.soften(2 + 7 * mix);
  placeLife(life, land, w, night, now);
  placeHerds(herds, land, now);
  st.post.render(st.scene, st.camera);
  const [big, small] = caption(w, visit, place);
  words.querySelector('b').textContent = big;
  words.querySelector('i').textContent = small;
  words.style.opacity = mix > 0.6 ? 1 : 0;
}
let last = 0;
function animate(now) {
  requestAnimationFrame(animate);
  if (now - last < 33) return;
  last = now;
  picture(Date.now(), Q.get('close') ? 1 : closeness(Date.now()));
}
// Photographs: a new one every SHOT, fading over the last: the person the tour is with, or the whole island as
// the tour hands from one person to the next.
function photograph() {
  const now = Date.now();
  picture(now, Q.get('close') ? 1 : closeness(now) > 0.5 ? 1 : 0);
  const shown = document.querySelector('.photo.on'),
    next = document.querySelector('.photo:not(.on)');
  next.width = canvas.width;
  next.height = canvas.height;
  next.getContext('2d').drawImage(canvas, 0, 0);
  next.classList.add('on');
  shown?.classList.remove('on');
}
async function stayAwake() {
  try {
    await navigator.wakeLock?.request('screen');
  } catch {
    // some frames do not allow it; the frame's own settings then keep the screen on
  }
}
function begin() {
  build();
  stayAwake();
  tick();
  setInterval(tick, 3000);
  if (LIVE) return requestAnimationFrame(animate);
  document.body.classList.add('photos');
  photograph();
  setTimeout(() => (photograph(), setInterval(photograph, SHOT)), SHOT - (Date.now() % SHOT));
}
w.catchUp(t => (note.textContent = t), begin);
