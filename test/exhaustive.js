const assert = require('assert');
const { makePlan } = require('../src/plan.js');
const job = (id, mins, watts, kind = 'run', more = {}) => ({ id, name: id, mins, watts, kind, ...more });
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = (a, b) => a + Math.floor(rnd() * (b - a + 1));
function randomDay(jobs, coarse) {
  const cuts = []; for (let k = pick(0, 5), t = pick(0, 200); k--; t += pick(60, 300)) if (t < 1300) cuts.push({ from: t = Math.ceil(t / 5) * 5, to: t += pick(6, 30) * 5 });
  const o = { cuts, limit: pick(8, 30) * 100, slack: pick(0, 3) * 10, wake: pick(0, 3) * 60, sleep: 1080 + pick(0, 4) * 60, from: rnd() < .5 ? 0 : pick(0, 600) };
  if (coarse) { o.wake = pick(0, 6) * 60; o.sleep = o.wake + pick(24, 48) * 5; o.from = 0; }
  return [Array.from({ length: jobs }, (_, i) => job('j' + i, pick(2, 24) * 5, pick(1, 20) * 100, rnd() < .5 ? 'run' : 'charge',
    { by: rnd() < .3 ? pick(400, 1200) : undefined, must: rnd() < .2 })), o];
}
// On 150 small days, compare with trying every combination.
for (let i = 0; i < 150; i++) {
  const [j, o] = randomDay(3, true), p = makePlan(j, o);
  // the single-job search returns the cheapest start at or after s, so collect every start by pinning it
  const cand = j.map((x, k) => { const c = [{ cost: x.must ? 1e6 : 1e4, parts: [] }]; for (let s = o.wake; s < o.sleep; s += 5) { const r = makePlan([{ ...x, after: s }], { ...o, limit: 1e9 }), it = r.items[0]; if (it.start === s) c.push({ cost: r.cost, parts: it.parts }); } return c; });
  let best = Infinity; const load = new Array(288).fill(0);
  const put = (c, w) => c.parts.forEach(x => { for (let k = x.from / 5; k < x.to / 5; k++) load[k] += w; });
  (function go(d, cost) { if (d === 3) { if (Math.max(...load) <= o.limit) best = Math.min(best, cost); return; } for (const c of cand[d]) { put(c, j[d].watts); go(d + 1, cost + c.cost); put(c, -j[d].watts); } })(0, 0);
  assert(p.cost <= best + 1e-6, `day ${i}: planner ${p.cost}, brute force ${best}`);
}
console.log('150 small days: the plan is as good as trying every combination.');
