// The observer: a reader that watches the world from outside and notes what happened in it. It reads; it never
// writes to the world (test OB1: a world watched hour by hour ends byte-for-byte the same as one not watched).
// What it notes: the world's own events (births, deaths, kills, firsts, fires, camp moves, bands merging), the
// moments people keep in their own memories but nobody tells (hurt by an animal, a chase that failed, a carcass
// found, a burning stick carried from a grass fire, a night slept out, food asked for and refused, water found),
// lightning grass fires as they start, and a band going hungry (its adults' fat stores falling below 45%).
// For the picture frame's day: frame-day.js scores these and picks the day's moment.
import { living } from './world.js';
import { clockOf } from './clock.js';
import { placeName } from './w-core.js';

const HUNGRY = 0.45,
  FED = 0.55;
export function observer() {
  return { moments: [], hungry: new Map() };
}
const bandOf = (s, p) => s.households[p.household]?.band;
// Note everything that happened since tick `from` (call after each step, or after a run of steps).
export function watch(o, s, from) {
  for (const e of s.events) if (e.t >= from) o.moments.push({ t: e.t, kind: 'event', text: e.text });
  for (const p of s.people) for (const m of p.memories ?? []) if (m.t >= from) o.moments.push(memory(s, p, m));
  watchFires(o, s, from);
  watchHunger(o, s);
}
// A memory, told in the third person, with who had it.
function memory(s, p, m) {
  const they = p.sex === 'F' ? 'she' : 'he',
    text = m.text
      .replace(/^(Hurt|Found|Went|Came|Fell|Lit|Asked|Drank|Heard|Gave|Too far)/, w => w.toLowerCase())
      .replace(/\bI\b/g, they)
      .replace(/\bmy\b/g, p.sex === 'F' ? 'her' : 'his');
  return {
    t: m.t,
    kind: 'memory',
    who: p.id,
    band: bandOf(s, p),
    raw: m.text,
    text: `${p.name}: ${text}`,
    at: { x: p.x, y: p.y },
  };
}
function watchFires(o, s, from) {
  const day = clockOf(s).day;
  for (const f of s.wildfires ?? [])
    if (f.until - day >= from) {
      const camp = s.bands.filter(b => !b.ended).find(b => Math.hypot(b.camp.x - f.x, b.camp.y - f.y) < 9);
      const near = camp ? ` near Band ${camp.id + 1}'s camp` : '';
      o.moments.push({
        t: f.until - day,
        kind: 'wildfire',
        near: camp?.id,
        text: `Lightning set the grass alight, ${placeName(f)}${near}.`,
        at: { x: f.x, y: f.y },
      });
    }
}
// A band going hungry: when its adults' fat stores, on average, fall below 45% of what they can hold (noted once,
// until they are back above 55%).
function watchHunger(o, s) {
  for (const b of s.bands.filter(b => !b.ended)) {
    const adults = living(s).filter(p => bandOf(s, p) === b.id && p.body.age >= 16),
      share = adults.reduce((n, p) => n + (p.reserve ?? 0) / p.body.fatMax, 0) / Math.max(1, adults.length);
    const was = o.hungry.get(b.id) ?? false;
    if (!was && adults.length && share < HUNGRY) {
      o.hungry.set(b.id, true);
      o.moments.push({
        t: s.tick,
        kind: 'hungry',
        band: b.id,
        text: `Band ${b.id + 1} is going hungry: their stores are down to ${Math.round(share * 100)}%.`,
        at: b.camp,
      });
    } else if (was && share > FED) o.hungry.set(b.id, false);
  }
}
