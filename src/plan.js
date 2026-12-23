// The planner. An exact search, not AI: it tries start times in 5-minute steps
// and drops a branch as soon as it can't beat the best plan found so far.
const STEP = 5, SLOTS = 288;

/* job: { id, name, mins, watts, kind: 'run' | 'charge', hands, by, after, must, fixed }
   run    = needs its whole time in one go
   hands  = a person is busy with it, so two of these never overlap
   charge = plugged in once, stops in a cut and carries on by itself
   opt:   { cuts, limit (watts), slack (minutes a cut may be early or late), wake, sleep, costly: [{from,to}], from, base (watts per slot) } */
function makePlan(jobs, opt) {
  const on = powered(opt.cuts), base = opt.base || new Array(SLOTS).fill(0);
  const peak = powered(opt.costly || []).map(x => !x);
  const start0 = Math.ceil((opt.from || 0) / STEP);
  const cutBefore = new Array(SLOTS + 1), cutAfter = new Array(SLOTS + 1);   // slots since the last cut, until the next one
  for (let i = 0, d = 999; i <= SLOTS; i++) { cutBefore[i] = d; d = i < SLOTS && !on[i] ? 0 : d + 1; }
  for (let i = SLOTS, d = 999; i >= 0; i--) { d = i < SLOTS && !on[i] ? 0 : d + 1; cutAfter[i] = i === SLOTS ? 999 : d; }

  const all = jobs.map((job, index) => {
    const need = Math.max(1, Math.ceil(job.mins / STEP)), list = [];
    const lost = job.must ? 1e6 : 1e4;
    const lo = job.fixed != null ? Math.floor(job.fixed / STEP) : Math.max(start0, Math.ceil(Math.max(opt.wake, job.after || 0) / STEP));
    const hi = job.fixed != null ? lo : Math.floor((Math.min(opt.sleep, job.by ?? DAY_END) - 1) / STEP);
    for (let s = lo; s <= hi && s < SLOTS; s++) {
      if (!on[s] && job.fixed == null) continue;
      const slots = [];
      let i = s;
      for (; i < SLOTS && slots.length < need; i++) if (on[i]) slots.push(i); else if (job.kind === 'run') break;
      if (slots.length < need) { if (job.kind === 'run') continue; else break; }
      const end = i;
      if (job.fixed == null && (end * STEP > (job.by ?? DAY_END) || job.kind === 'run' && end * STEP > opt.sleep)) continue;
      let cost = (s - start0) * .02, isTight = false;                                    // sooner is safer
      if (job.kind === 'run') {
        const want = Math.ceil((opt.slack || 0) / STEP);
        const late = Math.max(0, want - cutAfter[end - 1] + 1), early = Math.max(0, want - cutBefore[s]);
        const tight = late + early;
        if (tight) cost += 300 + tight * 40;
        isTight = tight > 0;
      } else { cost += (end - s - need) * .01; }
      for (const k of slots) if (peak[k]) cost += job.watts * STEP / 60000 * 30;
      list.push({ start: s, end, slots, cost, tight: isTight });
      if (job.fixed != null) break;
    }
    list.sort((a, b) => a.cost - b.cost || a.start - b.start);
    return { job, index, list, lost, min: list.length ? Math.min(lost, list[0].cost) : lost };
  });

  const load = base.slice(), busy = new Uint8Array(SLOTS), pick = new Array(jobs.length).fill(null);
  let best = null, bestCost = Infinity, nodes = 0;
  for (const a of all) if (a.job.fixed != null && a.list[0]) { pick[a.index] = a.list[0]; for (const k of a.list[0].slots) { load[k] += a.job.watts; if (a.job.hands) busy[k] = 1; } }
  const open = all.filter(a => !pick[a.index]).sort((a, b) => b.job.watts - a.job.watts || a.list.length - b.list.length);
  const tail = new Array(open.length + 1).fill(0);
  for (let i = open.length - 1; i >= 0; i--) tail[i] = tail[i + 1] + open[i].min;

  (function go(d, cost) {
    if (cost + tail[d] >= bestCost - 1e-9) return;
    if (d === open.length) { best = pick.slice(); bestCost = cost; return; }
    const { job, index, list, lost } = open[d];
    for (const c of list) {
      if (cost + c.cost + tail[d + 1] >= bestCost - 1e-9) break;
      if (++nodes > 150000) break;
      let ok = true;
      for (const k of c.slots) if (load[k] + job.watts > opt.limit || job.hands && busy[k]) { ok = false; break; }
      if (!ok) continue;
      for (const k of c.slots) { load[k] += job.watts; if (job.hands) busy[k] = 1; }
      pick[index] = c; go(d + 1, cost + c.cost); pick[index] = null;
      for (const k of c.slots) { load[k] -= job.watts; if (job.hands) busy[k] = 0; }
    }
    go(d + 1, cost + lost);
  })(0, 0);

  return {
    exact: nodes <= 150000, cost: bestCost,
    items: jobs.map((job, i) => best[i]
      ? { id: job.id, start: best[i].start * STEP, end: best[i].end * STEP, tight: best[i].tight, parts: parts(best[i].slots) }
      : { id: job.id, start: null }),
  };
}
const DAY_END = SLOTS * STEP;

function powered(cuts) {
  return Array.from({ length: SLOTS }, (_, i) => !cuts.some(c => c.from < (i + 1) * STEP && c.to > i * STEP));
}
function parts(slots) {
  const out = [];
  for (const s of slots) { const l = out[out.length - 1]; if (l && l.to === s * STEP) l.to += STEP; else out.push({ from: s * STEP, to: s * STEP + STEP }); }
  return out;
}

// Why something didn't fit, and the smallest change that would fix it.
function whyNot(job, jobs, opt) {
  if (job.watts > opt.limit) return { why: 'limit' };
  const placed = p => p.items.filter(i => i.start != null).length;
  const now = placed(makePlan(jobs, opt));
  const tryIt = (change, o) => {
    const p = makePlan(jobs.map(j => j.id === job.id ? { ...j, ...change } : j), { ...opt, ...o });
    const got = p.items.find(i => i.id === job.id);
    return got.start != null && placed(p) > now ? got : null;
  };
  let got;
  if (job.by != null && (got = tryIt({ by: undefined }))) return { why: 'by', ...got };
  if (job.after && (got = tryIt({ after: 0 }))) return { why: 'after', ...got };
  if ((got = tryIt({}, { sleep: DAY_END, wake: 0 }))) return { why: 'awake', ...got };
  if ((got = tryIt({}, { limit: 1e9 }))) return { why: 'together', ...got };
  const on = powered(opt.cuts); let run = 0, long = 0;
  for (let i = Math.ceil((opt.from || 0) / STEP); i < SLOTS; i++) { run = on[i] ? run + STEP : 0; long = Math.max(long, run); }
  return { why: long < job.mins ? 'long' : 'full', long };
}

/* UPS or inverter battery, stepped through the day.
   ah, volts, load (watts it keeps on). Lead-acid is only used down to half. */
function runUps({ ah, volts = 12, load }, cuts) {
  const full = ah * volts * .5 * .85, draw = ah * volts * 1.15 * .1, fill = ah * volts * .1 * .85 * .85;
  const on = powered(cuts), level = [], base = new Array(SLOTS).fill(0), dead = [];
  let e = full;
  for (let i = 0; i < SLOTS; i++) {
    if (on[i]) { if (e < full - 1e-6) { base[i] = draw; e = Math.min(full, e + fill * STEP / 60); } }
    else { e -= load * STEP / 60; if (e <= 1e-6) { e = 0; dead.push(i * STEP); } }
    level.push(e / full);
  }
  return { full, level, base, dead };
}
// The most the UPS can keep on and still last through every cut.
function upsMost(ups, cuts) {
  let lo = 0, hi = 5000;
  for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (runUps({ ...ups, load: m }, cuts).dead.length) hi = m; else lo = m; }
  return Math.floor(lo / 5) * 5;
}

if (typeof module !== 'undefined') module.exports = { makePlan, whyNot, runUps, upsMost, powered, STEP, SLOTS };
