const assert = require('assert');
const { parseCuts } = require('../src/times.js');
const show = t => parseCuts(t).map(c => [c.from, c.to].map(m => { m = (m + 300) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; }).join('-')).join(' ');
let n = 0; const eq = (a, b, why) => { assert.deepStrictEqual(a, b, why); n++; };

for (const [text, want] of [
  ['10-12, 2-4, 8-9:30', '10:00-12:00 14:00-16:00 20:00-21:30'],
  ['10-11, 2-4pm, 8 to 9:30pm', '10:00-11:00 14:00-16:00 20:00-21:30'],
  ['11-1pm', '11:00-13:00'],
  ['10am-12pm', '10:00-12:00'],
  ['7 am to 8 am\n11 am to 12 noon\n5 pm till 6.30 pm', '7:00-8:00 11:00-12:00 17:00-18:30'],
  ['06:00-08:00, 14:00-16:00, 22:00-00:30', '6:00-8:00 14:00-16:00 22:00-0:30'],
  ['1000 hrs to 1200 hrs & 1600 hrs to 1730 hrs', '10:00-12:00 16:00-17:30'],
  ['Dear customer 0400012345678, supply will be off on 23-12-2026 from 10:00 AM to 02:00 PM. Call 0800-00118 or 118.', '10:00-14:00'],
  ['Dec 24: 9-11am and 3-5pm', '9:00-11:00 15:00-17:00'],
  ['24th December 2026, 9 a.m. – 11 a.m.', '9:00-11:00'],
  ['1 hour every 4 hours from 7am', '7:00-8:00 11:00-12:00 15:00-16:00 19:00-20:00 23:00-0:00 3:00-4:00'],
  ['every 6 hours for 30 minutes starting 8am', '8:00-8:30 14:00-14:30 20:00-20:30 2:00-2:30'],
  ['8pm for 2 hours', '20:00-22:00'],
  ['8pm for 90 min, 11am for 1 hour', '11:00-12:00 20:00-21:30'],
  ['11pm-1am', '23:00-1:00'],
  ['4am-6am', '5:00-6:00 4:00-5:00'],
  ['10-12, 11-1', '10:00-12:00 23:00-1:00'],
  ['10-12, 10:30-11', '10:00-12:00 22:30-23:00'],
  ['2p-4p', '14:00-16:00'],
  ['no cuts today', ''], ['', ''], ['call 118', ''], ['25-99', ''],
]) eq(show(text), want, text);
console.log(`${n} ways of writing cut times read correctly.`);
