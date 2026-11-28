// The day's moment, for the picture frame's daily clip (presentation only): of everything the observer noted on one
// day (observer.js), the moment most worth showing, a picture prompt that describes it from the world's own facts,
// and the day's stats card. Scores rank what a viewer would most want to see (a judgement for display, not a
// measurement of anything): a death or a birth above a kill, a large animal above a small one, a close call above a
// quiet hour. The prompt's subject, place, light, season, sky and animals all come from the world at that hour.
import { living } from './world.js';
import { hourOf, dateOf } from './clock.js';
import * as T from './terrain.js';
import { SPECIES, LARGE, CW } from './nature.js';
import { doing } from './frame3d-tour.js';

const STYLE =
  'Miniature diorama, tilt-shift macro photograph of handmade figurines, shallow depth of field, 16:9, 4K. ' +
  'East African hunter-gatherers in simple hide and cloth wraps. Natural, earthy colours, realistic textures.';
const bySpecies = label => Object.values(SPECIES).find(v => v.label === label);
const big = label => (bySpecies(label)?.mass ?? 0) >= LARGE;
// What each kind of moment is worth showing, and how to picture it. m.raw / m.text hold the world's own words.
const RULES = [
  [/ died \(/, 10, m => `the band gathered quietly at camp, mourning ${m.text.split(' died')[0]}`],
  [/is gone: no one is left/, 10, () => 'an empty camp, the huts abandoned, the fire cold'],
  [
    /gave birth to/,
    9,
    m =>
      `${m.text.split(' gave birth')[0]}, a mother, holding her newborn ${m.text.split('to ')[1].replace('.', '')} at camp`,
  ],
  [/the first time anyone has/, 9, m => `${m.text.split(' (')[0]}, the first person ever to do it`],
  [
    /^Lit a stick in the grass fire/,
    9,
    m => `${m.name} carrying a burning stick, lit from a grass fire, back toward camp`,
  ],
  [/^Hurt by a (.+)\./, 9, (m, r) => `${m.name} hurt after a dangerous encounter with a ${r[1]} on a hunt`],
  [
    /killed a (.+)\./,
    4,
    (m, r) => `${m.text.split(' killed')[0]} with a freshly killed ${r[1]}`,
    (m, r) => (big(r[1]) ? 8 : 4),
  ],
  [/joined Band/, 8, m => `a small band walking in to join a bigger camp: ${m.text}`],
  [
    /^Found a (.+) carcass/,
    5,
    (m, r) => `${m.name} cutting meat from a ${r[1]} carcass found in the grass`,
    (m, r) => (big(r[1]) ? 7 : 4),
  ],
  [
    /softer and goes further/,
    8,
    m => `${m.text.split(' found')[0]} cooking food at the fire, discovering that cooked food is softer`,
  ],
  [
    /has a fire at camp/,
    7,
    m => `the band's camp with its fire newly lit by ${m.text.split('lit by ')[1].replace('.', '')}`,
  ],
  [
    /^Lightning set the grass alight/,
    6,
    m =>
      `a grass fire racing across the savanna, smoke rising${m.near != null ? ', not far from a camp of grass huts' : ''}`,
    m => (m.near != null ? 9 : 6),
  ],
  [/is going hungry/, 7, m => `${m.text.split(' is going')[0]} at camp in a lean time, thin, little food by the fire`],
  [/moved camp to/, 6, m => `a band walking in a line, carrying their things to a new camp`],
  [/made a home together/, 6, m => `a young couple building their own grass hut at camp: ${m.text.split(' made')[0]}`],
  [
    /^Went after a (.+): (.+)\./,
    3,
    (m, r) => `${m.name} chasing a ${r[1]} through the grass (${r[2]})`,
    (m, r) => (big(r[1]) ? 6 : 3),
  ],
  [/^Asked (.+) for food and was refused/, 5, m => `${m.name} asking another family for food and being turned away`],
  [
    /^Too far to go on today: slept out/,
    5,
    m => `${m.name} alone at night, sleeping out under the stars far from camp`,
  ],
  [/^Fell and was hurt/, 5, m => `${m.name} hurt after a fall, far out on the land`],
  [/^Found water/, 4, m => `${m.name} finding a waterhole`],
  [/^Came back from hunting with nothing/, 2, m => `${m.name} walking back from the hunt empty-handed`],
];
// Each moment with its score and picture (moments no rule knows are left out). recent: the kinds (rule numbers)
// shown on the last seven days; each showing of the same kind lowers a moment by 3, so the clips vary.
export function rank(s, moments, recent = []) {
  return moments
    .map(m => {
      const named = m.who != null ? { ...m, name: s.people[m.who].name } : m,
        said = m.raw ?? m.text,
        rule = RULES.find(([re]) => re.test(said));
      if (!rule) return null;
      const hit = said.match(rule[0]);
      const kind = RULES.indexOf(rule),
        worth = (rule[3] ? rule[3](named, hit) : rule[1]) - 3 * recent.filter(k => k === kind).length;
      return { ...named, rule: kind, score: worth, scene: rule[2](named, hit) };
    })
    .filter(Boolean)
    .filter(
      (m, i, all) =>
        !(m.kind === 'memory' && /^Gave birth/.test(m.raw) && all.some(e => e.kind === 'event' && e.t === m.t)),
    )
    .filter((m, i, all) => all.findIndex(e => e.text === m.text) === i) // the same thing noted again is one moment
    .sort((a, b) => b.score - a.score || b.t - a.t);
}
// A day in the life, for a quiet day: whoever's turn it is (by the day's number), at that hour, doing what they
// are doing. Worth 3, so anything more eventful comes first.
export function lifeMoment(s, C) {
  const alive = living(s).filter(p => p.body.age >= 4),
    p = alive[Math.floor(s.tick / C.day) % alive.length];
  if (!p) return null;
  const age = Math.floor(p.body.age),
    who = `${p.name}, ${p.sex === 'F' ? 'a woman' : 'a man'} of about ${age}`;
  return {
    t: s.tick,
    kind: 'life',
    who: p.id,
    text: `${p.name}, ${age} · ${doing(p)}`,
    at: { x: p.x, y: p.y },
    score: 3,
    rule: -1,
    scene: `${who}, ${doing(p)}`,
  };
}
function light(h) {
  if (h < 5 || h >= 20) return 'night, lit only by firelight and moonlight';
  if (h < 7) return 'dawn, soft pink low light';
  if (h < 10) return 'morning light, long soft shadows';
  if (h < 15) return 'bright midday light, short shadows';
  if (h < 18) return 'golden hour, low warm sun, long shadows';
  return 'dusk, the last warm light fading';
}
function landAround(at) {
  const kinds = new Set();
  for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) kinds.add(T.regionAt(at.x + dx, at.y + dy));
  const words = {
    grass: 'open grassland',
    woodland: 'acacia woodland',
    rock: 'grey rocks',
    shore: 'a sandy shore',
    sea: 'the sea',
    lake: 'a lake',
    river: 'a river',
  };
  return (
    [...kinds]
      .map(k => words[k])
      .filter(Boolean)
      .join(', ') || 'open savanna'
  );
}
// The picture prompt for a moment, from the world at that hour.
export function prompt(s, C, m, dryness) {
  const at = m.at ?? s.bands.find(b => !b.ended)?.camp,
    c = Math.floor(at.y / 8) * CW + Math.floor(at.x / 8),
    herds = ['zebra', 'impala', 'buffalo', 'dikdik']
      .filter(k => (s.animals?.[k]?.[c] ?? 0) >= 4)
      .map(k => SPECIES[k].label);
  const W = s.weather,
    sky = W?.wet ? 'rain falling from grey clouds' : W?.air?.sunshine > 0.7 ? 'mostly clear sky' : 'a cloudy sky',
    season =
      dryness > 0.6
        ? 'dry season, the grass gold and dry'
        : dryness > 0.3
          ? 'the grass turning from green to gold'
          : 'the wet season, the grass green';
  const parts = [STYLE, `${m.scene[0].toUpperCase()}${m.scene.slice(1)}.`, `The land: ${landAround(at)}.`];
  if (herds.length) parts.push(`In the distance: ${herds.join(', ')}.`);
  parts.push(`${light(hourOf(C, m.t))[0].toUpperCase()}${light(hourOf(C, m.t)).slice(1)}; ${sky}; ${season}.`);
  return parts.join(' ');
}
// The stats card: the day count, people, births and deaths that day, the latest hunt, the weather, the moment.
export function statsCard(s, C, dayMoments, chosen) {
  const said = dayMoments.map(m => m.raw ?? m.text),
    hunt = [...s.events].reverse().find(e => / killed a /.test(e.text)),
    W = s.weather;
  return {
    day: Math.floor(s.tick / C.day) + 1,
    date: dateOf(C, s.tick).label.replace(/, \d\d:00$/, ''),
    people: living(s).length,
    births: said.filter(t => / gave birth to /.test(t)).length,
    deaths: said.filter(t => / died \(/.test(t)).length,
    latestHunt: hunt?.text ?? 'No kills yet.',
    weather: W
      ? `${W.wet ? `rain, ${Math.round(W.rain)} mm` : 'dry'}, ${Math.round((W.air?.sunshine ?? 0) * 100)}% sunshine`
      : '',
    moment: chosen?.text ?? '',
  };
}
