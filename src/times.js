// Reads power-cut times out of whatever people type or paste.
// The planner's day runs from 5 am to 5 am, so every time is "minutes after 5 am".
const DAY = 1440, FIVE = 300;
const fromClock = m => ((m - FIVE) % DAY + DAY) % DAY;
const toClock = m => (m + FIVE) % DAY;

const TIME = String.raw`(\d{3,4}(?=\s*(?:h|hrs|hours)\b|\s*-|\s*$|\s*[,;&\n])|\d{1,2})(?:\s*[:.]\s*(\d{2})(?!\d))?\s*(am|pm|noon|midnight)?\b`;

function clean(text) {
  return text.toLowerCase()
    .replace(/[٠-٩]/g, d => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 0x6f0)
    .replace(/\b\d{4}[-/]\d{1,2}[-/]\d{1,2}\b|\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b/g, ' ')       // dates
    .replace(/\b\d{1,2}(?:st|nd|rd|th)\b/g, ' ')
    .replace(/\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?(?:\s+\d{4})?/g, ' ')
    .replace(/\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{1,2}\b(?!\s*[:.]\d|\s*[ap]\.?m)(?:,?\s+\d{4})?/g, ' ')
    .replace(/\+?\d[\d ]*-\d{5,}|\d{5,}/g, ' ')                                                 // phone and account numbers
    .replace(/([ap])\.\s?m\b\.?/g, '$1m')
    .replace(/(\d)\s*([ap])\b(?!m)/g, '$1$2m')
    .replace(/(\d)\s*(?:hrs|hours|hour|hr|h)\b(?=\s*(?:-|–|—|to|till|until))/g, '$1')
    .replace(/\b12\s*(noon|midnight)\b/g, '$1').replace(/\bnoon\b/g, '12:00 pm').replace(/\bmidnight\b/g, '12:00 am')
    .replace(/\s*(?:–|—|−|\bto\b|\btill\b|\btil\b|\buntil\b|\bthrough\b)\s*/g, '-')
    .replace(/[^\S\n]+/g, ' ');
}

function token(h, m, ap) {
  let hour = +h, min = +(m || 0), four = false;
  if (h.length > 2) { min = +h.slice(-2); hour = +h.slice(0, -2); four = true; }
  if (hour > 24 || min > 59 || (ap && hour > 12)) return null;
  if (ap) return { at: (hour % 12 + (ap === 'pm' ? 12 : 0)) * 60 + min, sure: true };
  return { at: hour % 24 * 60 + min, sure: false, is24: four || hour > 12 || hour === 0 || (h.length === 2 && h[0] === '0') };
}
const span = (a, b) => ((b - a) % DAY + DAY) % DAY || DAY;
const mins = (n, unit) => Math.round(parseFloat(n) * (/^m/.test(unit) ? 1 : 60));
const N = String.raw`(\d+(?:\.\d+)?|an?|one|two|three|four|six|half an)\s*-?\s*(hours?|hrs?|h|minutes?|mins?|m)\b`;
const word = n => ({ a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, six: 6, 'half an': .5 })[n] ?? n;

// Returns merged cuts: [{from, to}] in minutes after 5 am.
function parseCuts(text) {
  let s = clean(text);
  const found = [];
  let cursor = 360;                         // a bare "10-12" means the next 10 o'clock after 6 am or after the last cut
  const next = t => { const a = t % 720; let c = a; while (c < cursor) c += 720; return c; };

  // "1 hour every 3 hours from 7am", "every 3 hours for 30 minutes"
  const rep = s.match(new RegExp(`${N}\\s*(?:off|cut|out|gone)?\\s*(?:in\\s+)?every\\s+${N}`)) ;
  const rep2 = !rep && s.match(new RegExp(`every\\s+${N}\\s*(?:for|,)?\\s*${N}`));
  const r = rep ? [rep[0], word(rep[1]), rep[2], word(rep[3]), rep[4]] : rep2 ? [rep2[0], word(rep2[3]), rep2[4], word(rep2[1]), rep2[2]] : null;
  if (r) {
    const len = mins(r[1], r[2]), gap = mins(r[3], r[4]);
    const rest = s.replace(r[0], ' ');
    const st = rest.match(new RegExp(`(?:from|starting|at|after|start)\\s*(?:at\\s*)?${TIME}`));
    const t = st && token(st[1], st[2], st[3]);
    let a = t ? fromClock(t.sure || t.is24 ? t.at : next(t.at)) : fromClock(360);
    if (gap > len && len >= 5) {
      for (a %= gap; a < DAY; a += gap) found.push([a, Math.min(DAY, a + len)]);
      return merge(found);
    }
  }

  // "8pm for 2 hours"
  s = s.replace(new RegExp(`${TIME}\\s*(?:for|,)\\s*${N}`, 'g'), (all, h, m, ap, n, unit) => {
    const t = token(h, m, ap); if (!t) return ' ';
    const end = (t.sure || t.is24 ? t.at : next(t.at)) + mins(word(n), unit), start = end - mins(word(n), unit), f = x => `${Math.floor(x % DAY / 60)}:${String(x % 60).padStart(2, '0')}`;
    const g = x => { const c = x % DAY, H = Math.floor(c / 60); return `${H % 12 || 12}:${String(c % 60).padStart(2, '0')} ${H < 12 ? 'am' : 'pm'}`; };
    return `${g(start)}-${g(end)}`;
  });

  const pairs = [...s.matchAll(new RegExp(`${TIME}\\s*(?:hrs|hours|h)?\\s*-\\s*${TIME}`, 'g'))]
    .map(m => [token(m[1], m[2], m[3]), token(m[4], m[5], m[6])]).filter(p => p[0] && p[1]);
  const all24 = pairs.some(p => p[0].is24 || p[1].is24);
  for (const [a, b] of pairs) {
    let from, to;
    if (a.sure && b.sure || all24 && !a.sure && !b.sure) { from = a.at; to = b.at; }
    else if (b.sure) { to = b.at; from = [a.at % 720, a.at % 720 + 720].sort((x, y) => span(x, to) - span(y, to))[0]; }
    else {
      from = a.sure ? a.at : next(a.at) % DAY;
      to = [b.at % 720, b.at % 720 + 720].sort((x, y) => span(from, x) - span(from, y))[0];
    }
    const len = span(from, to), start = fromClock(from);
    if (len > 1200) continue;               // almost certainly a typo
    found.push([start, Math.min(DAY, start + len)]);
    if (start + len > DAY) found.push([0, start + len - DAY]);
    cursor = from + len;
    if (cursor >= DAY) cursor -= DAY;
  }
  return merge(found);
}

function merge(list) {
  const out = [];
  for (const [from, to] of list.map(c => Array.isArray(c) ? c : [c.from, c.to]).filter(c => c[1] > c[0]).sort((a, b) => a[0] - b[0])) {
    const last = out[out.length - 1];
    if (last && from <= last.to) last.to = Math.max(last.to, to); else out.push({ from, to });
  }
  return out;
}

if (typeof module !== 'undefined') module.exports = { parseCuts, merge, fromClock, toClock, DAY };
