// The picture. Everything it shows comes from the plan at the minute the slider is on.
const SKY = [[0, '#4a3a78', '#f0987c'], [80, '#73bfd2', '#ffdca6'], [220, '#62bfd4', '#d3f0e2'], [660, '#62bfd4', '#d8f0dc'], [780, '#6b62ab', '#ff9b70'], [870, '#38215c', '#a84a7c'], [960, '#1d0f36', '#43285f'], [1330, '#1d0f36', '#3d2660'], [1440, '#4a3a78', '#f0987c']];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, f) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * f)).join()})`; };
function sky(min) {
  let i = 1; while (i < SKY.length - 1 && SKY[i][0] < min) i++;
  const a = SKY[i - 1], b = SKY[i], f = Math.max(0, Math.min(1, (min - a[0]) / (b[0] - a[0])));
  return [mix(a[1], b[1], f), mix(a[2], b[2], f)];
}
const darkness = m => m < 90 ? 1 - m / 90 : m < 730 ? 0 : m < 880 ? (m - 730) / 150 : 1;

const P = '#2b1440';
const r = (x, y, w, h, f, o = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${o}/>`;
const c = (x, y, q, f, o = '') => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" ${o}/>`;
const d = (path, f, o = '') => `<path d="${path}" fill="${f}" ${o}/>`;
const line = (path, s, w, o = '') => `<path d="${path}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${o}/>`;
const bolt = (id, x, y) => `<g id="z-${id}" class="z" transform="translate(${x} ${y})">${c(0, 0, 11, '#ffc22e')}${d('M2 -8 L-5 1 L-1 1 L-2 8 L5 -2 L1 -2 Z', P)}</g>`;

function houseSvg() {
  let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const stars = Array.from({ length: 130 }, () => [rnd() * 1400, rnd() * 300, .7 + rnd() * 1.3]).filter(([x, y]) => x > 490 || y > 285)
    .map(([x, y, q]) => c(x.toFixed(0), y.toFixed(0), q.toFixed(1), '#fff')).join('');
  // the street behind
  const street = { far: ['', '', ''], near: ['', '', ''] };                // walls, night shade, windows
  const block = (row, x, w, h, base, wall, side, win, lit) => {
    let s = '';
    row[0] += r(x, base - h, w, h, wall) + r(x + w - w * .22, base - h, w * .22, h, side) + r(x - 3, base - h - 6, w + 6, 8, side);
    row[1] += r(x, base - h, w, h, '#1d0f36') + r(x - 3, base - h - 6, w + 6, 6, '#1d0f36');
    for (let y = base - h + 18; y < base - 24; y += 34) for (let a = x + 12; a < x + w - 20; a += 28) s += r(a, y, 13, 17, win, `class="${rnd() < .72 ? lit : ''}"`);
    row[2] += s;
  };
  for (const [x, w, h] of [[-20, 90, 95], [80, 74, 130], [168, 110, 84], [292, 84, 118], [392, 96, 78], [1150, 90, 120], [1252, 76, 88], [1336, 90, 140]]) block(street.far, x, w, h, 452, '#c98fa0', '#b07890', '#8d5f80', 'w');
  for (const [x, w, h] of [[-60, 130, 74], [196, 120, 62], [1196, 130, 78]]) block(street.near, x, w, h, 456, '#e0a184', '#c98270', '#8a5a6c', 'w') ;
  const tank = r(985, 92, 6, 26, '#8b6a7a') + r(1055, 92, 6, 26, '#8b6a7a') + `<rect x="978" y="40" width="90" height="56" rx="9" fill="#2f7fb8"/><rect x="978" y="40" width="16" height="56" rx="8" fill="#5ea6d6"/>` +
    `<rect x="1002" y="48" width="54" height="40" rx="4" fill="#1c5682"/><g id="water"><rect x="1002" y="48" width="54" height="40" rx="4" fill="#8fe0f0"/></g>` + r(1010, 34, 26, 7, '#1c5682');
  const room = (id, x, y, w, h, wall, inside) => `<g>${r(x, y, w, h, wall)}${r(x, y + h - 12, w, 12, '#7c4258')}${inside}</g><rect id="dim-${id}" x="${x}" y="${y}" width="${w}" height="${h}" fill="#170a26"/>`;
  const bulb = (id, x, y) => line(`M${x} ${y} V${y + 13}`, P, 2) + `<circle id="bulb-${id}" cx="${x}" cy="${y + 19}" r="7"/>`;
  const fan = (id, x, y) => line(`M${x} ${y} V${y + 16}`, P, 3) + `<g transform="translate(${x} ${y + 18})"><g id="fan-${id}">${d('M-40 -3 L0 -2 L40 -3 L40 3 L0 2 L-40 3 Z', '#5b3550')}</g>${c(0, 0, 6, P)}</g>`;

  const bedroom = room('bed', 610, 142, 214, 146, '#f7b7a3',
    r(632, 236, 108, 26, '#e0476f') + r(632, 222, 32, 18, '#fff3e2', 'rx="6"') + r(626, 204, 8, 72, '#8a4a3c') + r(738, 236, 6, 40, '#8a4a3c') + r(632, 260, 108, 6, '#8a4a3c') +
    fan('bed', 690, 142) +
    r(610, 160, 0, 0, P) +
    `<g id="i-ac">${r(746, 156, 66, 24, '#fff', 'rx="5"')}${r(752, 172, 54, 4, '#b9c9d2')}<g id="cool">${line('M756 184 q4 8 0 16 M776 184 q4 8 0 16 M796 184 q4 8 0 16', '#5fd0e6', 3)}</g></g>` +
    `<g id="i-iron">${line('M758 276 L790 236 M792 276 L762 236', '#6b6480', 4)}${r(744, 230, 68, 8, '#3fa7a0', 'rx="4"')}<g id="iron">${d('M752 230 h30 q-2 -15 -16 -15 h-6 q-8 4 -8 15 Z', '#2b1440')}${line('M758 214 q8 -9 18 0', '#ff5a4e', 4)}</g></g>`);
  const study = room('study', 832, 142, 158, 146, '#9fd6c4',
    r(846, 232, 122, 7, '#8a4a3c') + r(852, 238, 6, 38, '#8a4a3c') + r(956, 238, 6, 38, '#8a4a3c') + bulb('study', 911, 142) +
    r(846, 170, 40, 5, '#8a4a3c') + r(850, 152, 7, 18, '#e0476f') + r(858, 156, 7, 14, '#ffc22e') + r(866, 150, 8, 20, '#2f7fb8') +
    `<g id="i-laptop">${r(872, 204, 46, 28, P, 'rx="3"')}<rect id="screen" x="875" y="207" width="40" height="22"/>${r(866, 229, 58, 4, '#6b6480', 'rx="2"')}</g>` +
    `<g id="i-phone">${r(930, 212, 12, 20, P, 'rx="3"')}<rect id="phone" x="932" y="215" width="8" height="13"/></g><g id="i-bank">${r(948, 218, 18, 14, '#ff5a4e', 'rx="3"')}<g id="bank">${r(951, 222, 3, 6, '#fff')}${r(956, 222, 3, 6, '#fff')}${r(961, 222, 2, 6, '#fff')}</g></g>`);
  const terrace = r(998, 142, 142, 146, '#e8806a') + r(998, 276, 142, 12, '#7c4258') + r(1112, 142, 28, 146, '#cf6656') +
    `<g id="i-geyser">${r(1040, 160, 44, 78, '#fff', 'rx="12"')}${r(1072, 160, 12, 78, '#cbd6dc', 'rx="6"')}<rect id="heat" x="1050" y="222" width="14" height="6" rx="3"/>${line('M1052 238 V262 H1008 M1072 238 V276', '#8b6a7a', 4)}</g>` +
    `<rect id="dim-terrace" x="998" y="142" width="142" height="146" fill="#170a26"/>` + [1004, 1020, 1036, 1052, 1068, 1084, 1100, 1116, 1132].map(x => r(x, 250, 3, 32, '#fbe3c8')).join('') + r(998, 246, 142, 6, '#fbe3c8');
  const laundry = room('wash', 610, 300, 150, 152, '#b7c8ee',
    bulb('wash', 640, 300) + r(700, 336, 48, 5, '#8a4a3c') + r(706, 318, 12, 18, '#ffc22e') + r(722, 322, 18, 14, '#ff5a4e', 'rx="3"') +
    `<g id="i-wash"><g id="wash">${r(630, 362, 78, 78, '#fff', 'rx="6"')}${r(694, 362, 14, 78, '#cbd6dc', 'rx="4"')}${r(638, 368, 28, 6, '#cbd6dc', 'rx="3"')}${c(690, 371, 4, '#ff5a4e')}${c(667, 407, 25, P)}${c(667, 407, 20, '#5fb9d6')}<g transform="translate(667 407)"><g id="drum">${d('M-15 5 Q-8 -9 2 -1 T15 -3 Q15 13 0 16 Q-11 15 -15 5Z', '#e0476f')}${d('M-9 -11 Q0 -19 10 -10 Q6 -5 -2 -6Z', '#ffc22e')}</g></g></g></g>`);
  const kitchen = room('kit', 768, 300, 172, 152, '#ffd98a',
    bulb('kit', 854, 300) + r(778, 336, 44, 104, '#e9f2f4', 'rx="5"') + r(812, 336, 10, 104, '#c4d2d8', 'rx="4"') + r(778, 372, 44, 3, '#93a5ae') + r(784, 350, 4, 14, '#93a5ae') + r(784, 384, 4, 20, '#93a5ae') +
    r(830, 396, 104, 44, '#3fa7a0') + r(826, 390, 112, 8, '#fff3e2') + r(864, 404, 3, 28, '#2b7d78') + r(900, 404, 3, 28, '#2b7d78') +
    `<g id="i-oven">${r(842, 354, 60, 36, P, 'rx="4"')}<rect id="oven" x="847" y="359" width="38" height="26" rx="2"/>${c(894, 365, 3, '#ffc22e')}${c(894, 377, 3, '#fff')}</g>` + d('M912 390 v-14 h16 v14 Z', '#e0476f') + line('M928 380 q8 0 0 8', '#e0476f', 3));
  const lounge = room('lounge', 948, 300, 192, 152, '#f2a3b6',
    fan('lounge', 1040, 300) + r(1052, 398, 80, 30, '#3f6fc0', 'rx="8"') + r(1052, 416, 80, 18, '#33589c', 'rx="6"') + r(1060, 434, 6, 6, P) + r(1118, 434, 6, 6, P) +
    r(962, 344, 60, 38, P, 'rx="3"') + `<rect id="tv" x="966" y="348" width="52" height="30"/>` + r(958, 402, 68, 8, '#8a4a3c') +
    `<g id="i-ups">${r(964, 414, 54, 26, '#e9f2f4', 'rx="4"')}${r(969, 419, 32, 8, P)}<rect id="ups" x="970" y="420" width="30" height="6"/><circle id="upsl" cx="1009" cy="423" r="3"/></g>` +
    `<g id="i-other">${r(1030, 408, 32, 32, '#c98a4c')}${r(1043, 408, 6, 32, '#eec07f')}<rect id="other" x="1034" y="413" width="6" height="6" rx="3"/></g>`);

  return `<g id="stars">${stars}</g><g id="sun">${c(0, 0, 60, '#fff1b8', 'opacity=".35"')}${c(0, 0, 38, '#ffd34a')}</g><g id="moon">${c(0, 0, 24, '#fff3d6')}${c(-7, -5, 4, '#e8d3b4')}${c(6, 6, 6, '#e8d3b4')}</g>
  ${Object.values(street).map((g, i) => `<g>${g[0]}</g><g id="shade${i}">${g[1]}</g><g>${g[2]}</g>`).join('')}
  ${r(-60, 452, 1560, 60, '#6d3a4e')}${r(-60, 452, 1560, 7, '#93566a')}
  <g id="pole">${r(520, 120, 10, 336, '#5b3a4c')}${r(494, 138, 62, 7, '#5b3a4c')}${c(498, 134, 4, '#fbe3c8')}${c(552, 134, 4, '#fbe3c8')}${r(505, 176, 24, 34, '#8fa3ad', 'rx="3"')}${r(521, 176, 8, 34, '#6e838e')}
  ${line('M498 132 Q470 300 446 370 M552 132 Q478 330 462 370', P, 2)}<path id="wire" d="M552 132 Q575 170 604 158" fill="none" stroke-width="3"/>${line('M530 236 h34', '#5b3a4c', 5)}<path d="M556 236 h22 l-4 9 h-14 Z" fill="${P}"/></g>
  <path id="beam" d="M560 246 L515 456 H620 L576 246 Z" fill="#ffe08a"/>
  ${r(598, 130, 552, 326, '#a84a4a')}${r(588, 122, 572, 14, '#fbe3c8')}${r(1128, 136, 22, 320, '#8d3a45')}${r(598, 288, 552, 12, '#fbe3c8')}
  ${r(612, 106, 6, 18, '#fbe3c8')}${r(640, 106, 6, 18, '#fbe3c8')}${r(668, 106, 6, 18, '#fbe3c8')}${r(604, 102, 80, 6, '#fbe3c8')}
  ${tank}${bedroom}${study}${terrace}${laundry}${kitchen}${lounge}
  <g id="i-motor">${line('M1168 440 V52 H1066', '#8fa3ad', 5)}<path id="flow" d="M1168 440 V52 H1066" fill="none" stroke="#8fe0f0" stroke-width="3" stroke-dasharray="8 12"/><g id="pump">${r(1156, 428, 44, 22, '#2f7fb8', 'rx="6"')}${r(1186, 428, 14, 22, '#1c5682', 'rx="6"')}${r(1160, 450, 36, 5, P)}</g></g>
  <g id="i-bike">${c(478, 436, 17, P)}${c(478, 436, 9, '#cbd6dc')}${c(566, 436, 17, P)}${c(566, 436, 9, '#cbd6dc')}${d('M478 436 L496 402 H532 L546 424 L566 436 L556 392 H546 L540 410 L524 420 H506 Z', '#ff5a4e')}${r(488, 394, 40, 8, P, 'rx="4"')}${line('M556 392 L550 378 H564', P, 4)}</g>
  <g id="cat" transform="translate(742 122)">${d('M-20 0 Q-22 -16 -4 -15 Q4 -15 6 -9 L4 -21 L10 -17 L17 -21 L18 -10 Q18 0 10 0 Z', P)}${line('M-18 -2 Q-32 2 -30 12', P, 4)}<g id="eyes">${c(9, -12, 1.9, '#d6ff5a')}${c(15, -12, 1.9, '#d6ff5a')}</g></g>
  ${bolt('wash', 722, 366)}${bolt('iron', 806, 212)}${bolt('ac', 734, 168)}${bolt('laptop', 860, 212)}${bolt('phone', 936, 200)}${bolt('bank', 968, 206)}${bolt('geyser', 1096, 176)}${bolt('oven', 912, 350)}${bolt('other', 1046, 396)}${bolt('motor', 1192, 414)}${bolt('bike', 522, 380)}`;
}

// scene: { on, active: {key: 0..1}, has: Set, ups: null | {level, on} }, sec drives the moving parts
function drawHouse(svg, min, scene, sec) {
  const $ = svg._ids || (svg._ids = Object.fromEntries([...svg.querySelectorAll('[id]')].map(e => [e.id, e])));
  const night = darkness(min), { on, active, has, ups } = scene, backup = !on && ups && ups.level > 0;
  const set = (id, k, v) => $[id].setAttribute(k, v), show = (id, v) => { $[id].style.display = v ? '' : 'none'; };
  const a = Math.PI * (min - 10) / 800;
  set('sun', 'transform', `translate(${380 + 760 * (min / 790)} ${430 - 385 * Math.sin(Math.max(-.2, a))})`); show('sun', min < 840);
  set('moon', 'transform', `translate(${1215 + (min - 800) * .25} ${240 - 190 * Math.sin(Math.min(Math.PI, Math.max(0, (min - 800) / 640 * Math.PI)))})`); show('moon', min > 830);
  set('stars', 'opacity', (night * (on ? .35 : 1)).toFixed(2));
  for (const w of svg.querySelectorAll('.w')) w.setAttribute('fill', night > .3 && on ? '#ffd768' : '#5b3a5e');
  set('shade0', 'opacity', night * .62); set('shade1', 'opacity', night * .55); set('wire', 'stroke', on ? '#ffc22e' : P); set('beam', 'opacity', on && night > .5 ? .38 : 0);
  const dim = on ? 0 : .34 + night * .48;
  for (const k of ['study', 'wash', 'kit', 'terrace']) set('dim-' + k, 'opacity', k === 'terrace' ? (night * (on ? .25 : .75)).toFixed(2) : dim.toFixed(2));
  for (const k of ['bed', 'lounge']) set('dim-' + k, 'opacity', (backup ? .1 + night * .18 : dim).toFixed(2));
  for (const k of ['study', 'wash', 'kit']) set('bulb-' + k, 'fill', on && night > .15 ? '#fff6c8' : '#cbb7a4');
  for (const k of ['bed', 'lounge']) set('fan-' + k, 'transform', on || backup ? `scale(${Math.cos(sec * 9 + (k === 'bed' ? 1 : 0)).toFixed(3)} 1)` : 'scale(.8 1)');
  set('tv', 'fill', on || backup ? '#5fd0e6' : '#3a2650');
  for (const k of ['wash', 'iron', 'ac', 'laptop', 'phone', 'bank', 'geyser', 'oven', 'other', 'motor', 'bike']) { show('i-' + k, has.has(k)); show('z-' + k, k in active); }
  show('i-ups', !!ups);
  if (ups) { set('ups', 'width', (30 * ups.level).toFixed(1)); set('ups', 'fill', ups.level < .25 ? '#ff5a4e' : '#8be08a'); set('upsl', 'fill', backup ? '#ff5a4e' : on ? '#3cb371' : '#93a5ae'); }
  const go = k => k in active, wob = go('wash') ? Math.sin(sec * 38) * 1.1 : 0;
  set('wash', 'transform', `translate(${wob.toFixed(2)} 0)`); set('drum', 'transform', `rotate(${go('wash') ? (sec * 260 % 360).toFixed(0) : 0})`);
  set('iron', 'transform', `translate(${go('iron') ? (13 + 13 * Math.sin(sec * 3)).toFixed(1) : 0} 0)`);
  set('cool', 'opacity', go('ac') ? .5 + .5 * Math.sin(sec * 4) : 0);
  set('screen', 'fill', go('laptop') ? '#8fe0f0' : '#4a3560'); set('phone', 'fill', go('phone') ? '#8be08a' : '#4a3560'); set('bank', 'opacity', go('bank') ? 1 : .3);
  set('oven', 'fill', go('oven') ? '#ff9b3d' : '#4a3560'); set('heat', 'fill', go('geyser') ? '#ff5a4e' : '#93a5ae'); set('other', 'fill', go('other') ? '#8be08a' : '#8a5a2c');
  set('flow', 'stroke-dashoffset', (-sec * 60).toFixed(0)); show('flow', go('motor')); set('pump', 'transform', `translate(0 ${go('motor') ? Math.sin(sec * 40).toFixed(2) : 0})`);
  const full = scene.water; set('water', 'transform', `translate(0 ${(88 * (1 - full)).toFixed(2)}) scale(1 ${full.toFixed(3)})`);
  set('eyes', 'opacity', !on && night > .5 ? 1 : 0);
}
if (typeof module !== 'undefined') module.exports = { houseSvg };
