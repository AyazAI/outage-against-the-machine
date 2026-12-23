const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
const THINGS = {   // name, kind, minutes, watts, hands-on
  motor: ['Water motor', 'run', 40, 750], wash: ['Washing machine', 'run', 75, 500], iron: ['Ironing', 'run', 30, 1000, 1], oven: ['Baking', 'run', 60, 1500, 1],
  geyser: ['Water heater', 'run', 60, 2000], ac: ['Air conditioner', 'run', 120, 1500], laptop: ['Laptop', 'charge', 120, 65], phone: ['Phone', 'charge', 90, 20],
  bank: ['Power bank', 'charge', 300, 18], bike: ['Electric bike', 'charge', 300, 500], other: ['Something else', 'run', 60, 500],
};
const MEDICAL = /oxygen|concentrator|cpap|bipap|bi-pap|ventilator|nebuli[sz]|dialysis|insulin|feeding pump|suction|pacemaker|medical|medicine|vaccine/i;
const H12 = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12 !== false;
const at = (h, m = 0) => fromClock(h * 60 + m);
const pad = n => String(n).padStart(2, '0');
function time(m, short) {
  const c = toClock(m), h = Math.floor(c / 60), n = c % 60;
  if (!H12) return `${pad(h)}:${pad(n)}`;
  return `${h % 12 || 12}${short && !n ? '' : ':' + pad(n)} ${h < 12 ? 'am' : 'pm'}`;
}
const field = m => { const c = toClock(m); return `${pad(Math.floor(c / 60))}:${pad(c % 60)}`; };
const unfield = v => { const [h, m] = v.split(':'); return at(+h, +m); };
const long = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;
const kw = w => w >= 1000 ? `${+(w / 1000).toFixed(1)} kW` : `${w} W`;
const cutText = cuts => cuts.map(c => `${time(c.from, 1)} to ${time(c.to, 1)}`).join(', ');

// The planner's day starts at 5 am, so 2 am still belongs to the day before.
const dayOf = (shift = 0) => { const d = new Date(Date.now() - 5 * 36e5); d.setDate(d.getDate() + shift); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const nowMin = () => { const d = new Date(); return fromClock(d.getHours() * 60 + d.getMinutes()); };

const KEY = 'outage-against-the-machine';
let S = {
  text: '10-11am, 2-4pm, 8-9:30pm', example: true, date: dayOf(1), saved: [], plan: {}, n: 7,
  jobs: [['motor'], ['iron', { by: at(9) }], ['laptop', { after: at(9), by: at(18) }], ['wash', { after: at(9) }], ['bank', { after: at(13), by: at(20) }], ['oven', { after: at(16) }]]
    .map(([k, more], i) => ({ id: i + 1, pic: k, name: THINGS[k][0], kind: THINGS[k][1], mins: THINGS[k][2], watts: THINGS[k][3], hands: !!THINGS[k][4], ...more })),
  limit: 3000, slack: 15, wake: at(7), sleep: at(23), costly: false, c1: at(17), c2: at(21),
  ups: { on: false, ah: 200, volts: 12, fans: 2, lights: 4, tv: false },
};
try { const old = JSON.parse(localStorage.getItem(KEY)); if (old && Array.isArray(old.jobs)) S = { ...S, ...old, ups: { ...S.ups, ...old.ups } }; } catch {}
let mine = null;                                       // your own times, kept while you look at a neighbour's link
let cuts = [], view = 0, plan = [], ups = null, base = null, editing = null, playing = false, sec = 0;

const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mine != null ? { ...S, text: mine.text, example: mine.example } : S)); } catch {} };
const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => $('toast').hidden = true, 3200); };
const today = () => S.date === dayOf();

function rollover() { if (S.date < dayOf()) { S.date = dayOf(); S.plan = {}; for (const j of S.jobs) j.done = j.redo = false; return true; } }

function replan() {
  rollover();
  cuts = parseCuts(S.text);
  const now = today() ? nowMin() : null;
  ups = S.ups.on ? runUps({ ah: S.ups.ah, volts: S.ups.volts, load: upsLoad() }, cuts) : null; base = ups && ups.base;
  const opt = { cuts, limit: S.limit, slack: S.slack, wake: S.wake, sleep: S.sleep || 1440, costly: S.costly && S.c2 > S.c1 ? [{ from: S.c1, to: S.c2 }] : [], from: now || 0, base };
  const live = [];
  for (const j of S.jobs) {
    const was = S.plan[j.id];
    if (now != null && was && was.end <= now && !j.redo) j.done = true;
    if (j.done) continue;
    const job = { ...j, mins: Math.ceil(j.mins / 5) * 5, by: j.by ?? undefined, after: j.after ?? undefined };
    if (now != null && was && was.start <= now && was.end > now && was.kind === j.kind) {
      job.fixed = was.start;
      if (makePlan([job], opt).items[0].start == null) delete job.fixed;      // a cut landed in the middle, so start again
    }
    live.push(job);
  }
  const out = makePlan(live, opt), old = S.plan; S.plan = {};
  plan = S.jobs.map(j => {
    const i = live.findIndex(l => l.id === j.id);
    const it = i < 0 ? old[j.id] || { start: null } : out.items[i];
    if (it.start != null) S.plan[j.id] = { ...it, kind: j.kind };
    return { ...it, job: j, no: i >= 0 && it.start == null ? whyNot(live[i], live, opt) : null };
  }).sort((a, b) => (a.start ?? 1e4) - (b.start ?? 1e4));
  save(); draw();
}
const upsLoad = () => S.ups.fans * 75 + S.ups.lights * 12 + 10 + (S.ups.tv ? 80 : 0);

function reason(p) {
  const n = p.no, j = p.job;
  switch (n.why) {
    case 'limit': return `Needs ${kw(j.watts)}, over your ${kw(S.limit)} limit`;
    case 'by': return `Can’t be ready by ${time(j.by, 1)}. The soonest is ${time(n.end)}`;
    case 'after': return `Only fits before ${time(j.after, 1)}, at ${time(n.start)}`;
    case 'awake': return `Only fits outside your waking hours, at ${time(n.start)}`;
    case 'together': return `Would push you over ${kw(S.limit)} at once`;
    case 'long': return j.kind === 'run' ? `Needs ${long(j.mins)} in one go. The longest stretch with power is ${long(n.long)}` : `Not enough hours with power left`;
    default: return 'No room left';
  }
}
const pc = m => (m / 14.4).toFixed(3) + '%';
const put = (e, a, b) => { e.style.left = pc(a); e.style.width = pc(b - a); return e; };
const shade = () => cuts.map(c => put(el('i'), c.from, c.to));

function draw() {
  if (document.activeElement !== $('cuts')) $('cuts').value = S.text;
  $('chips').replaceChildren(...cuts.map((c, i) => el('span', { className: 'chip' }, `${time(c.from, 1)} to ${time(c.to, 1)}`,
    el('button', { textContent: '×', ariaLabel: `Remove ${time(c.from, 1)} to ${time(c.to, 1)}`, onclick: () => setCuts(cuts.filter((_, k) => k !== i)) }))),
    ...(cuts.length ? [] : [el('strong', { textContent: S.text.trim() ? 'I can’t find any times in that. Try “10-12, 2-4pm”.' : 'No cuts. Enjoy it.' })]));
  $('note').replaceChildren(mine != null ? 'These times came from a link someone sent you. Check them against your own area. ' : S.example ? 'These are example times. Put yours in.' : '');
  if (mine != null) $('note').append(el('button', { className: 'b', textContent: 'Go back to mine', onclick: () => { Object.assign(S, mine); mine = null; replan(); } }), ' ', el('button', { className: 'b', textContent: 'Keep these', onclick: () => { mine = null; replan(); } }));
  $('saved').replaceChildren(...S.saved.map((s, i) => el('button', { className: 'b', textContent: s.name, title: cutText(parseCuts(s.text)), onclick: () => { mine = null; S.text = s.text; S.example = false; replan(); } })),
    ...(S.saved.length ? [el('button', { className: 'edit', style: 'color:inherit', textContent: 'Forget saved', onclick: () => { S.saved = []; save(); draw(); } })] : []));
  const now = today() ? nowMin() : null, dark = now != null && cuts.find(c => c.from <= now && c.to > now);
  $('offnow').textContent = dark ? 'Power’s back' : 'Power just went';
  $('d0').setAttribute('aria-pressed', today()); $('d1').setAttribute('aria-pressed', !today());

  const fit = plan.filter(p => p.start != null).length, all = plan.length, k = cuts.length;
  const around = k === 0 ? 'and there are no cuts' : k === 1 ? 'around the cut' : `around ${k} cuts`;
  $('verdict').textContent = !all ? 'Add something to plan' : fit === all ? (all === 1 ? `It fits ${around}` : `All ${all} fit ${around}`) : `${fit} of ${all} fit ${around}`;

  $('cuttrack').replaceChildren(...shade(), ...(now != null ? [put(el('u'), now, now)] : []));
  $('jobs').replaceChildren(...plan.map(p => {
    const j = p.job, track = el('div', { className: 'track' }, ...shade());
    if (p.start != null) for (const x of p.parts) {
      const b = put(el('b', { className: j.kind + (j.done ? ' off' : '') }), x.from, x.to);
      const px = (x.to - x.from) / 1440 * (innerWidth > 820 ? Math.min(1240, innerWidth * .9) - 268 : innerWidth - 32);
      if (px > 62) b.textContent = x === p.parts[0] ? time(x.from, 1) : '';
      track.append(b);
    }
    track.append(el('u', { className: 'cur' }));
    let sub = p.start == null ? j.done ? 'Done' : reason(p) : `${time(p.start, 1)} to ${time(p.end, 1)}`;
    if (p.start != null && !j.done) sub += p.parts.length > 1 ? ', pausing in the cut' : p.tight ? '. Tight: little time to spare next to a cut' : '';
    const box = el('input', { type: 'checkbox', checked: !!j.done, ariaLabel: `${j.name} is done`, onchange: e => { j.done = e.target.checked; j.redo = !j.done; if (j.redo) delete S.plan[j.id]; replan(); j.redo = !j.done && today(); } });
    const row = el('div', { className: 'job' + (j.done ? ' done' : '') }, el('div', { className: 'g' },
      el('div', { className: 'name' }, box, el('div', {}, el('strong', { textContent: j.name }), el('span', { textContent: sub, className: p.no ? 'bad' : '' })),
        el('button', { className: 'edit', textContent: editing === j.id ? 'Close' : 'Edit', ariaLabel: `Edit ${j.name}`, onclick: () => { editing = editing === j.id ? null : j.id; draw(); } })), track));
    if (editing === j.id) row.append(form(j));
    return row;
  }));
  drawUps(); show(view);
}

const labelled = (text, input) => el('label', { className: 'f' }, text, input);
const number = (o, k, min, max, step, then = replan) => el('input', { type: 'number', inputMode: 'numeric', min, max, step, value: o[k], id: `n-${k}`, onchange: e => { const v = Math.min(max, Math.max(min, Math.round(+e.target.value || min))); o[k] = v; then(); } });
const clock = (o, k, empty) => el('input', { type: 'time', step: 300, id: `c-${k}`, value: o[k] == null ? '' : field(o[k]), onchange: e => { o[k] = e.target.value ? unfield(e.target.value) : empty; replan(); } });
const tick = (o, k, text) => el('label', { className: 'tick' }, el('input', { type: 'checkbox', checked: !!o[k], onchange: e => { o[k] = e.target.checked; replan(); } }), text);

function form(j) {
  const kind = el('select', { onchange: e => { j.kind = e.target.value; replan(); } }, el('option', { value: 'run', textContent: 'Needs one unbroken run' }), el('option', { value: 'charge', textContent: 'Charges, can pause in a cut' })); kind.value = j.kind;
  return el('div', { id: 'form' },
    labelled('Name', el('input', { value: j.name, maxLength: 40, id: 'name', onchange: e => { const v = e.target.value.trim(); if (v && !medical(v)) j.name = v; replan(); } })),
    labelled('Minutes', number(j, 'mins', 5, 1200, 5)), labelled('Watts (on its label)', number(j, 'watts', 1, 15000, 1)), labelled('How it runs', kind),
    labelled('Not before (optional)', clock(j, 'after', null)), labelled('Ready by (optional)', clock(j, 'by', null)),
    el('div', { className: 'wide row' }, tick(j, 'must', 'This one matters most'), tick(j, 'hands', 'I have to stand there'),
      el('button', { className: 'b', textContent: 'Remove', onclick: () => { S.jobs = S.jobs.filter(x => x !== j); editing = null; replan(); } })));
}
function medical(name) {
  const bad = MEDICAL.test(name);
  $('warn').hidden = !bad;
  if (bad) $('warn').textContent = 'Please don’t plan medical equipment or medicine with this page. Cuts can come early or run long, and the plan can be wrong. Ask your doctor or the supplier about backup power.';
  return bad;
}

function drawUps() {
  $('upson').checked = S.ups.on; $('upsbox').hidden = !S.ups.on;
  if (!ups) return;
  const load = upsLoad(), most = upsMost({ ah: S.ups.ah, volts: S.ups.volts }, cuts);
  $('upsay').textContent = !cuts.length ? 'No cuts to get through.' : ups.dead.length ? `Runs flat around ${time(ups.dead[0])}` : cuts.length > 1 ? `Lasts through all ${cuts.length} cuts` : 'Lasts through the cut';
  $('upsub').textContent = `It is running about ${load} W. ` + (cuts.length ? `Up to about ${most} W would last. ` : '') + 'An estimate for a lead-acid battery in good shape, starting the day full. An old one gives less.';
  $('upsbar').replaceChildren(...ups.level.filter((_, i) => i % 3 === 0).map((l, i) => { const e = el('s'); e.style.height = Math.max(2, l * 100) + '%'; if (cuts.some(c => c.from <= i * 15 && c.to > i * 15)) e.className = 'c'; return e; }));
}

// The picture and the slider
function scene(m) {
  const on = !cuts.some(c => c.from <= m && c.to > m), active = {}, names = [];
  let water = plan.some(p => p.job.pic === 'motor') ? .25 : .7;
  for (const p of plan) if (p.start != null) {
    if (p.job.pic === 'motor') water = .25 + .75 * Math.max(0, Math.min(1, (m - p.start) / (p.end - p.start)));
    if (p.parts.some(x => x.from <= m && x.to > m)) { active[p.job.pic] = 1; names.push(p.job); }
  }
  return { on, active, names, water, has: new Set(S.jobs.map(j => j.pic)), ups: ups && { level: ups.level[Math.min(287, Math.floor(m / 5))] } };
}
function show(m) {
  if (window.FILM) sec = window.FILM;                  // tools/film.js sets the clock itself
  view = Math.max(0, Math.min(1439.99, m)); const min = Math.floor(view), s = scene(view), [a, b] = sky(view);
  $('t').value = min; $('t').setAttribute('aria-valuetext', time(min));
  for (const u of document.querySelectorAll('.cur')) u.style.left = pc(view);
  $('hero').style.background = `linear-gradient(${a}, ${b} 88%)`;
  $('words').style.color = view < 45 || view > 745 ? '#fff' : '#2b1440';
  $('clock').textContent = time(min);
  const cut = cuts.find(c => c.from <= view && c.to > view), next = cuts.find(c => c.from > view);
  const run = s.names.filter(j => j.kind === 'run').map(j => j.name), ch = s.names.filter(j => j.kind === 'charge').map(j => j.name);
  const and = l => l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1];
  $('say').textContent = cut ? `Power’s off until ${time(cut.to, 1)}.${s.ups ? s.ups.level > 0 ? ' The UPS has the fans and lights.' : ' The UPS is flat.' : ''}`
    : [run.length ? `Running: ${and(run)}.` : '', ch.length ? `Charging: ${and(ch)}.` : '', next && next.from - view <= 60 ? `Power goes in ${Math.ceil(next.from - view)} min.` : !run.length && !ch.length ? next ? `Power’s on until ${time(next.from, 1)}.` : 'Power’s on.' : ''].filter(Boolean).join(' ');
  drawHouse($('house'), view, s, sec);
}
let last = 0;
function frame(ts) {
  const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts;
  if (!window.FILM && scrollY < $('hero').offsetHeight) { sec += dt; if (playing) { const m = view + dt * 55; if (m >= 1439) { play(false); show(1439); } else show(m); } else if (!STILL) drawHouse($('house'), view, scene(view), sec); }
  requestAnimationFrame(frame);
}
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
function play(on) { playing = on; $('play').textContent = on ? 'Stop' : 'Play the day'; if (on) { if (view > 1300) show(60); } }

function setCuts(list) { S.text = cutText(merge(list)); S.example = false; mine = null; replan(); $('cuts').value = S.text; }

// Events
$('house').innerHTML = houseSvg();
const fitView = () => $('house').setAttribute('viewBox', innerWidth > 1099 ? '0 0 1400 500' : '590 8 600 486');
$('house').setAttribute('preserveAspectRatio', 'xMidYMax meet'); fitView();
addEventListener('resize', () => { fitView(); draw(); });
$('cuts').oninput = e => { S.text = e.target.value; S.example = false; mine = null; replan(); };
$('t').oninput = e => { play(false); show(+e.target.value); };
$('play').onclick = () => play(!playing);
$('d0').onclick = () => { if (!today()) { S.date = dayOf(); S.plan = {}; for (const j of S.jobs) j.done = j.redo = false; } replan(); show(nowMin()); };
$('d1').onclick = () => { if (today()) { S.date = dayOf(1); S.plan = {}; for (const j of S.jobs) j.done = j.redo = false; } replan(); };
$('offnow').onclick = () => {
  if (!today()) $('d0').onclick();
  const now = Math.floor(nowMin() / 5) * 5, c = cuts.find(c => c.from <= nowMin() && c.to > nowMin());
  if (c) { setCuts(cuts.flatMap(x => x === c ? c.from < now ? [{ from: c.from, to: now }] : [] : [x])); toast('Replanned from now'); }
  else { setCuts([...cuts, { from: now, to: Math.min(1440, now + 60) }]); toast('Added a one-hour cut and replanned. Change the times if you know better.'); }
  show(nowMin());
};
$('save').onclick = () => { if (!cuts.length) return toast('Type some times first'); const names = ['A', 'B', 'C', 'D', 'E', 'F', 'G']; if (S.saved.some(s => s.text === S.text)) return toast('Already saved'); if (S.saved.length === 7) return toast('Seven saved already. Forget them first.'); S.saved.push({ name: `Times ${names[S.saved.length]}`, text: S.text }); save(); draw(); toast('Saved on this device. Tap it to switch back.'); };
const clip = async (text, ok) => { try { await navigator.clipboard.writeText(text); toast(ok); } catch { const a = el('textarea', { value: text }); document.body.append(a); a.select(); const good = document.execCommand('copy'); a.remove(); toast(good ? ok : 'Your browser blocked copying'); } };
$('share').onclick = () => clip(`${location.href.split('#')[0]}#cuts=${cuts.map(c => `${field(c.from)}-${field(c.to % 1440)}`).join(',')}`, 'Link copied. It holds only the cut times.');
$('print').onclick = () => print();
const planned = () => plan.filter(p => p.start != null && !p.job.done);
const dateObj = () => { const [y, m, d] = S.date.split('-'); return new Date(+y, m - 1, +d); };
$('copy').onclick = () => clip([`Plan for ${dateObj().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}`, `Power off: ${cutText(cuts) || 'no cuts'}`, '',
  ...planned().map(p => `${time(p.start)} ${p.job.kind === 'charge' ? 'Plug in: ' : ''}${p.job.name} (until ${time(p.end)})`), '', 'Cut times were typed in by hand. They are not official.'].join('\n'), 'Plan copied');
$('ics').onclick = () => {
  const stamp = m => { const d = dateObj(); d.setMinutes(300 + m); return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`; };
  const esc = t => t.replace(/([\\;,])/g, '\\$1').replace(/\s+/g, ' ');
  const ev = (id, a, b, title, before) => ['BEGIN:VEVENT', `UID:${id}-${S.date}@outage-against-the-machine`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${stamp(a)}`, `DTEND:${stamp(b)}`, `SUMMARY:${esc(title)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, `TRIGGER:-PT${before}M`, 'END:VALARM', 'END:VEVENT'];
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Outage Against the Machine//EN', ...planned().flatMap(p => ev(`job${p.job.id}`, p.start, p.end, `${p.job.kind === 'charge' ? 'Plug in' : 'Start'}: ${p.job.name}`, 0)), ...cuts.flatMap(c => ev(`cut${c.from}`, c.from, c.to, 'Power cut (times typed by hand)', 15)), 'END:VCALENDAR', ''].join('\r\n');
  const a = el('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/calendar' })), download: `power-plan-${S.date}.ics` }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Open the file to add the reminders');
};
$('presets').append(...Object.entries(THINGS).map(([k, v]) => el('button', { className: 'b', textContent: v[0], onclick: () => {
  medical(''); S.jobs.push({ id: S.n++, pic: k, name: v[0], kind: v[1], mins: v[2], watts: v[3], hands: !!v[4] }); if (k === 'other') editing = S.n - 1; replan(); if (k === 'other') { $('name').focus(); $('name').select(); } } })));
$('hours').append(...[0, 3, 6, 9, 12, 15, 18, 21].map(h => { const s = el('span', { textContent: time(h * 60 + (h ? 60 : 0), 1).replace(':00', '') }); s.style.left = pc(h * 60 + (h ? 60 : 0)); return s; }));

// Drag on the bar to add a cut, in 15-minute steps
{ const tr = $('cuttrack'); let a = null, ghost;
  const pos = e => { const b = tr.getBoundingClientRect(); return Math.max(0, Math.min(1440, Math.round((e.clientX - b.left) / b.width * 96) * 15)); };
  tr.onpointerdown = e => { a = pos(e); tr.setPointerCapture(e.pointerId); ghost = el('div', { id: 'drag' }); tr.append(ghost); };
  tr.onpointermove = e => { if (a != null) { const b = pos(e); put(ghost, Math.min(a, b), Math.max(a, b)); } };
  tr.onpointerup = e => { if (a == null) return; const b = pos(e), from = Math.min(a, b), to = Math.max(a, b); a = null; ghost.remove(); if (to > from) setCuts([...cuts, { from, to }]); };
  tr.onpointercancel = () => { a = null; ghost?.remove(); };
}

function settings() {
  $('fs').replaceChildren(labelled('Up at', clock(S, 'wake', at(7))), labelled('In bed by', clock(S, 'sleep', at(23))),
    labelled('Most to run at once (watts)', number(S, 'limit', 100, 30000, 100)), labelled('Minutes to leave next to a cut', number(S, 'slack', 0, 60, 5)),
    (() => { const t = tick(S, 'costly', 'Units cost more at some hours'); t.classList.add('wide'); t.firstChild.addEventListener('change', settings); return t; })(),
    ...(S.costly ? [labelled('Costly from', clock(S, 'c1', at(17))), labelled('Costly until', clock(S, 'c2', at(21)))] : []));
  const volts = el('select', { onchange: e => { S.ups.volts = +e.target.value; replan(); } }, ...[12, 24, 48].map(v => el('option', { value: v, textContent: `${v} V${v > 12 ? ` (${v / 12} batteries)` : ''}` }))); volts.value = S.ups.volts;
  $('ufs').replaceChildren(labelled('Battery (Ah)', number(S.ups, 'ah', 5, 1000, 5)), labelled('Voltage', volts), labelled('Fans on it', number(S.ups, 'fans', 0, 12, 1)), labelled('Lights on it', number(S.ups, 'lights', 0, 40, 1)), tick(S.ups, 'tv', 'TV too'));
}
$('upson').onchange = e => { S.ups.on = e.target.checked; replan(); };

// Times sent by a neighbour: #cuts=10:00-11:00,14:00-16:00
function fromLink() {
  const m = /^#cuts=([\d:,-]{0,400})$/.exec(location.hash); if (!m) return;
  const list = m[1].split(',').map(p => /^([01]\d|2[0-3]):([0-5]\d)-([01]\d|2[0-3]):([0-5]\d)$/.exec(p)).filter(Boolean).map(x => ({ from: at(+x[1], +x[2]), to: at(+x[3], +x[4]) || 1440 }));
  history.replaceState(null, '', location.pathname + location.search);
  if (!list.length) return;
  mine = { text: S.text, example: S.example }; S.text = cutText(merge(list)); S.example = false;
}
addEventListener('hashchange', () => { fromLink(); replan(); });
fromLink(); settings(); replan();
show(today() ? nowMin() : at(11, 30));
setInterval(() => { if (rollover() || today() && document.visibilityState === 'visible' && !document.activeElement?.closest?.('#form,.fs')) replan(); }, 60000);
requestAnimationFrame(frame);
