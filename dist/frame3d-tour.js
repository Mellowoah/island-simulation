// The diorama's tour (presentation only): whose point of view the camera takes, and what the caption says.
// Every three minutes (Robert, 28 Nov) the camera takes up a new person and follows them from just behind and above,
// looking the way they are going. Whom: whoever the world's latest event names, if it happened in the last six hours
// of the world's day; otherwise each living person in turn. It eases out over the island and back in between people.
// Every word in a caption comes from the world: its events, its people's names and ages, what each is doing.
import { living } from './world.js';

export const CYCLE = 180000;
const WIDE = 10000,
  EASE = 7000,
  RECENT_HOURS = 6;
const ease = t => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

// How far in the camera is (0 the whole island, 1 close), now (ms): out over the island as one person hands on.
export function closeness(now) {
  const t = now % CYCLE;
  if (t < WIDE) return 0;
  if (t < WIDE + EASE) return ease((t - WIDE) / EASE);
  return ease((CYCLE - t) / EASE);
}
const bandOf = (s, p) => s.households[p.household]?.band;
// The world's latest event, if recent, and the living person it names.
function newsNow(w) {
  const e = w.s.events.at(-1);
  if (!e || (w.s.tick - e.t) * w.C.hours > RECENT_HOURS) return null;
  const who = living(w.s).find(p => new RegExp(`\\b${p.name}\\b`).test(e.text));
  return who ? { who: who.id, text: e.text } : null;
}
// The person for this stretch: chosen once as it starts, so the camera does not jump; a new one if they die.
export function visitFor(tour, w, now) {
  const cycle = Math.floor(now / CYCLE),
    alive = living(w.s);
  if (tour.cycle === cycle && alive.some(p => p.id === tour.visit?.who)) return tour.visit;
  tour.cycle = cycle;
  tour.visit = newsNow(w) ?? { who: alive[cycle % alive.length]?.id };
  return tour.visit;
}
// Where they are this moment (map squares), gliding through the hour, and which way they face (radians, 0 = east).
export function visitPlace(w, visit, tour = {}) {
  const p = living(w.s).find(q => q.id === visit.who);
  if (!p) return null;
  const f = w.frac(),
    [x0, y0] = w.prev.get(p.id) ?? [p.x, p.y],
    moving = x0 !== p.x || y0 !== p.y;
  if (moving) tour.facing = Math.atan2(p.y - y0, p.x - x0);
  return { x: x0 + (p.x - x0) * f + 0.5, y: y0 + (p.y - y0) * f + 0.5, p, facing: tour.facing ?? -Math.PI / 2 };
}
const DOING = {
  gather: 'gathering',
  hunt: 'hunting',
  butcher: 'butchering a kill',
  camp: 'at camp',
  sleep: 'asleep',
  rest: 'resting',
  drink: 'drinking',
  unload: 'bringing food home',
  tinker: 'making tools',
};
const HEADED = {
  gather: 'out to gather',
  hunt: 'out to hunt',
  unload: 'home to camp',
  drink: 'to water',
  camp: 'home',
};
// What a person is doing, from their own plan: the step they are on, and for a walk, where it is taking them.
export function doing(p) {
  const k = p.step?.k;
  if (k === 'walk') return `walking ${HEADED[p.plan?.find(s => s.k !== 'walk')?.k] ?? ''}`.trim();
  return DOING[k] ?? 'at camp';
}
// The caption: the news if it is about them, else who they are and what they are doing.
export function caption(w, visit, place) {
  if (!place) return ['', ''];
  const { p } = place,
    band = living(w.s).filter(q => bandOf(w.s, q) === bandOf(w.s, p)),
    eldest = [...band].sort((a, b) => a.born - b.born)[0],
    d = w.date(),
    line = visit.text ?? `${p.name}, ${Math.floor(p.body.age)} · ${doing(p)}`;
  return [line, `${eldest.id === p.id ? 'Eldest of the band' : `${eldest.name}'s band`} · Year ${d.year}, ${d.month}`];
}
