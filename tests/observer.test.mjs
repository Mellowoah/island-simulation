// The observer (dist/observer.js) and the day's moment (dist/frame-day.js): presentation only.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld2, stepWorld } from '../dist/world.js';
import { observer, watch } from '../dist/observer.js';
import { rank, prompt, lifeMoment } from '../dist/frame-day.js';
import { clockOf } from '../dist/clock.js';

const snap = s => JSON.stringify(s, (k, v) => (ArrayBuffer.isView(v) ? Array.from(v) : v instanceof Map ? [...v] : v));
test('OB1 watching the world changes nothing in it: watched hour by hour, it ends byte-for-byte the same', () => {
  const a = createWorld2(41, {}),
    b = createWorld2(41, {}),
    o = observer();
  stepWorld(a, 24 * 12);
  for (let i = 0; i < 24 * 12; i++) {
    const t = b.tick;
    stepWorld(b, 1);
    watch(o, b, t);
  }
  assert.equal(snap(b), snap(a));
  assert.ok(o.moments.length > 0, 'and it noticed something');
});
test("OB2 it tells people's own memories in the third person, and finds the world's own events", () => {
  const s = createWorld2(41, {}),
    o = observer();
  stepWorld(s, 24 * 16);
  watch(o, s, 0);
  assert.ok(o.moments.some(m => m.kind === 'event' && / killed a /.test(m.text)));
  assert.ok(o.moments.filter(m => m.kind === 'memory').every(m => !/\bI\b/.test(m.text)));
});
test('FD1 the day ranks bigger moments first, the same kind falls back when shown lately, repeats count once', () => {
  const s = createWorld2(41, {}),
    m = t => ({ t: 1, kind: 'event', text: t });
  const r = rank(s, [m('Elha killed a hare.'), m('Doelmi gave birth to Neze.'), m('Elha killed a hare.')]);
  assert.equal(r[0].text, 'Doelmi gave birth to Neze.');
  assert.equal(r.length, 2);
  const later = rank(s, [m('Doelmi gave birth to Neze.')], [r[0].rule, r[0].rule]);
  assert.equal(later[0].score, r[0].score - 6);
});
test('FD2 a prompt is built from the world: the scene, the land, the light; a quiet day still has a moment', () => {
  const s = createWorld2(41, {}),
    C = clockOf(s);
  stepWorld(s, 24 * 3 + 11);
  const life = lifeMoment(s, C),
    p = prompt(s, C, life, 0.2);
  assert.match(p, /Miniature diorama/);
  assert.ok(p.includes(s.people[life.who].name));
  assert.match(p, /The land: /);
  assert.match(p, /wet season/);
});
