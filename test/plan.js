const assert = require('assert');
const { parseCuts, fromClock } = require('../src/times.js');
const { makePlan, whyNot, runUps, upsMost, powered, STEP } = require('../src/plan.js');
const at = (h, m = 0) => fromClock(h * 60 + m);
let n = 0; const eq = (a, b, why) => { assert.deepStrictEqual(a, b, why); n++; };

const opt = { cuts: parseCuts('10-11am, 2-4pm, 8-9:30pm'), limit: 3000, slack: 15, wake: at(7), sleep: at(23) };
const job = (id, mins, watts, kind = 'run', more = {}) => ({ id, name: id, mins, watts, kind, ...more });

// Every plan obeys the rules, on 400 random days.
let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, pick = (a, b) => a + Math.floor(rnd() * (b - a + 1));
function randomDay(jobs, coarse) {
  const cuts = []; for (let k = pick(0, 5), t = pick(0, 200); k--; t += pick(60, 300)) if (t < 1300) cuts.push({ from: t = Math.ceil(t / 5) * 5, to: t += pick(6, 30) * 5 });
  const o = { cuts, limit: pick(8, 30) * 100, slack: pick(0, 3) * 10, wake: pick(0, 3) * 60, sleep: 1080 + pick(0, 4) * 60, from: rnd() < .5 ? 0 : pick(0, 600) };
  if (coarse) { o.wake = pick(0, 6) * 60; o.sleep = o.wake + pick(24, 48) * 5; o.from = 0; }
  return [Array.from({ length: jobs }, (_, i) => job('j' + i, pick(2, 24) * 5, pick(1, 20) * 100, rnd() < .5 ? 'run' : 'charge',
    { by: rnd() < .3 ? pick(400, 1200) : undefined, must: rnd() < .2, hands: rnd() < .4 })), o];
}
function check(jobs, o, p) {
  const on = powered(o.cuts), load = new Array(288).fill(0), hands = new Array(288).fill(0);
  p.items.forEach((it, i) => {
    if (it.start == null) return;
    const j = jobs[i], got = it.parts.reduce((a, x) => a + x.to - x.from, 0);
    assert.equal(got, j.mins); assert(it.start >= Math.max(o.wake, o.from || 0) && it.start < o.sleep);
    if (j.by != null) assert(it.end <= j.by);
    if (j.kind === 'run') { assert.equal(it.parts.length, 1); assert(it.end <= o.sleep); }
    for (const x of it.parts) for (let k = x.from / STEP; k < x.to / STEP; k++) { assert(on[k], 'runs in a cut'); load[k] += j.watts; if (j.hands) assert.equal(++hands[k], 1, 'two hands-on jobs at once'); }
  });
  assert(Math.max(...load) <= o.limit, 'over the limit');
}
let slow = 0, exact = 0;
for (let i = 0; i < 400; i++) { const [j, o] = randomDay(pick(1, 9)); const t = performance.now(), p = makePlan(j, o); slow = Math.max(slow, performance.now() - t); check(j, o, p); exact += p.exact; } n++;

// Particular days
let p = makePlan([job('wash', 90, 500)], opt); eq(p.items[0].start, at(7)); 
p = makePlan([job('wash', 90, 500, 'run', { after: at(9) })], opt); eq([p.items[0].start, p.items[0].tight], [at(11, 15), false], 'leaves slack after the cut');
p = makePlan([job('laptop', 120, 65, 'charge', { after: at(9) })], opt); eq(p.items[0].parts.length, 2); eq(p.items[0].end, at(12), 'charging pauses for the cut');
p = makePlan([job('a', 60, 2000), job('b', 60, 2000)], opt); eq(Math.abs(p.items[0].start - p.items[1].start) >= 60, true, 'big loads take turns');
p = makePlan([job('iron', 60, 1000, 'run', { hands: true }), job('bake', 60, 1000, 'run', { hands: true })], opt); eq(Math.abs(p.items[0].start - p.items[1].start) >= 60, true, 'one hands-on job at a time');
p = makePlan([job('iron', 30, 1000)], { ...opt, costly: [{ from: at(7), to: at(9) }], sleep: at(12) }); eq(p.items[0].start, at(9), 'avoids costly hours');
p = makePlan([job('wash', 90, 500, 'run', { fixed: at(9) })], opt); eq(p.items[0].start, null, 'a running job a new cut interrupts is dropped');
p = makePlan([job('lap', 90, 65, 'charge', { fixed: at(9) })], opt); eq(p.items[0].end, at(11, 30));
eq(whyNot(job('x', 460, 100), [job('x', 460, 100)], opt).why, 'long');
eq(whyNot(job('x', 60, 4000), [job('x', 60, 4000)], opt).why, 'limit');
eq(whyNot(job('x', 60, 100, 'run', { by: at(7, 30) }), [job('x', 60, 100, 'run', { by: at(7, 30) })], opt).why, 'by');
eq(whyNot(job('x', 240, 100), [job('x', 240, 100)], { ...opt, sleep: at(12) }).why, 'awake');
const cuts = opt.cuts, most = upsMost({ ah: 200 }, cuts);
eq(runUps({ ah: 200, load: most }, cuts).dead.length, 0); eq(runUps({ ah: 200, load: most + 10 }, cuts).dead.length > 0, true);
console.log(`${n - 1} fixed cases and 400 random days passed. Slowest of 400 plans: ${slow.toFixed(0)} ms. Searched to the end: ${exact} of 400. A 200 Ah UPS carries ${most} W through the sample day.`);
