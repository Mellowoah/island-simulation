// The day's moment for the picture frame: replays the frame's world (seed 41, born 1 November 2026, the viewer's
// clock) to the end of a day, watching it (observer.js), and prints that day's top moments, the chosen one's
// picture prompt and the stats card. Costs nothing: no picture is made. Usage: node tools/day-moment.mjs [YYYY-MM-DD]
const ROOT = new URL('..', import.meta.url).pathname;
const { frameWorld, dryness } = await import(ROOT + 'dist/frame-world.js');
const { observer, watch } = await import(ROOT + 'dist/observer.js');
const { rank, prompt, statsCard, lifeMoment } = await import(ROOT + 'dist/frame-day.js');

const [y, m, d] = (process.argv[2] ?? new Date().toISOString().slice(0, 10)).split('-').map(Number);
const w = frameWorld(41, new Date(2026, 10, 1)),
  o = observer(),
  from = Math.floor(w.target(new Date(y, m - 1, d))),
  to = Math.min(Math.floor(w.target(new Date(y, m - 1, d + 1))), Math.floor(w.target()));
const five = Math.floor(w.target(new Date(y, m - 1, d, 17)));
let life = null;
while (w.s.tick < to) {
  const t = w.s.tick;
  w.step();
  watch(o, w.s, t);
  if (w.s.tick === five) life = lifeMoment(w.s, w.C);
}
const today = o.moments.filter(x => x.t >= from && x.t < to),
  ranked = [...rank(w.s, today), ...(life ? [life] : [])].sort((a, b) => b.score - a.score),
  top = ranked[0];
console.log(`${y}-${m}-${d}: ${today.length} moments noted, ${ranked.length} worth showing. Top five:`);
for (const x of ranked.slice(0, 5)) console.log(`  ${x.score}  ${x.text}`);
if (top) console.log('\nPrompt:\n' + prompt(w.s, w.C, top, dryness(w.s)));
console.log('\nStats card:', JSON.stringify(statsCard(w.s, w.C, today, top), null, 1));
