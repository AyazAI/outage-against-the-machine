// Drives the built page in Chrome.  node test/page.js   (needs playwright)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright'), assert = require('assert'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), url = 'file://' + require('path').resolve(__dirname, '../index.html');
  const open = async (clock, hash = '', o = {}) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US', timezoneId: 'Asia/Karachi', acceptDownloads: true, ...o }), p = await c.newPage(); p.errors = []; p.on('pageerror', e => p.errors.push(e.message)); await p.clock.install({ time: new Date(clock) }); await p.goto(url + hash); return p; };
  const chips = p => p.$$eval('.chip', x => x.map(e => e.textContent.replace('×', '')).join(', ')), row = (p, n) => p.locator('.job', { hasText: n }).locator('.name span').textContent();
  const tests = {
    async typing() { const p = await open('2026-12-24T08:00:00+05:00'); await p.fill('#cuts', '9-10, 1-3, 7-8:30'); assert.equal(await chips(p), '9 am to 10 am, 1 pm to 3 pm, 7 pm to 8:30 pm'); await p.reload(); assert.equal(await p.inputValue('#cuts'), '9-10, 1-3, 7-8:30'); await p.click('.chip button >> nth=1'); assert.equal(await chips(p), '9 am to 10 am, 7 pm to 8:30 pm'); await p.fill('#cuts', '<img src=x onerror=alert(1)>'); assert.equal(await p.locator('#chips img').count(), 0); return p; },
    async dragging() { const p = await open('2026-12-24T08:00:00+05:00'); await p.fill('#cuts', ''); const t = await p.locator('#cuttrack').boundingBox(); await p.locator('#cuttrack').scrollIntoViewIfNeeded(); const r = await p.locator('#cuttrack').boundingBox(); await p.mouse.move(r.x + r.width * .25, r.y + 20); await p.mouse.down(); await p.mouse.move(r.x + r.width * .375, r.y + 20, { steps: 4 }); await p.mouse.up(); assert.equal(await chips(p), '11 am to 2 pm'); return p; },
    async link() { const p = await open('2026-12-24T08:00:00+05:00', '#cuts=06:00-07:00,23:00-01:00'); assert.equal(await chips(p), '6 am to 7 am, 11 pm to 1 am'); await p.click('text=Go back to mine'); assert.equal(await chips(p), '10 am to 11 am, 2 pm to 4 pm, 8 pm to 9:30 pm'); await p.reload(); assert.equal(await p.locator('text=Go back to mine').count(), 0); return p; },
    async medical() { const p = await open('2026-12-24T08:00:00+05:00'); await p.click('text=Something else'); await p.fill('#name', 'Oxygen concentrator'); await p.press('#name', 'Tab'); assert(await p.isVisible('#warn')); assert.equal(await p.locator('.job', { hasText: 'Oxygen' }).count(), 0); await p.fill('#name', 'Rice cooker'); await p.press('#name', 'Tab'); assert(!await p.isVisible('#warn')); assert.equal(await p.locator('.job', { hasText: 'Rice cooker' }).count(), 1); return p; },
    async powerJustWent() {
      const p = await open('2026-12-24T08:50:00+05:00'); await p.click('#d0'); await p.fill('#cuts', '2-4pm');
      assert.equal(await row(p, 'Washing machine'), '9 am to 10:15 am'); assert.equal(await row(p, 'Laptop'), '9 am to 11 am');
      await p.clock.setSystemTime(new Date('2026-12-24T09:30:00+05:00')); await p.click('#offnow');
      assert.equal(await chips(p), '9:30 am to 10:30 am, 2 pm to 4 pm');
      assert.equal(await row(p, 'Washing machine'), '10:45 am to 12 pm', 'the wash starts again after the cut');
      assert.equal(await row(p, 'Laptop'), '9 am to 12 pm, pausing in the cut', 'charging carries on');
      await p.clock.setSystemTime(new Date('2026-12-24T10:00:00+05:00')); await p.click('text=Power’s back'); assert.equal(await chips(p), '9:30 am to 10 am, 2 pm to 4 pm');
      await p.clock.setSystemTime(new Date('2026-12-24T13:00:00+05:00')); await p.reload(); assert(await p.locator('.job', { hasText: 'Washing machine' }).locator('input').isChecked(), 'finished jobs tick themselves');
      await p.locator('.job', { hasText: 'Washing machine' }).locator('input').uncheck(); assert.equal(await row(p, 'Washing machine'), '4:15 pm to 5:30 pm', 'unticking plans it again');
      await p.clock.setSystemTime(new Date('2026-12-25T07:00:00+05:00')); await p.reload(); assert(!await p.locator('.job', { hasText: 'Washing machine' }).locator('input').isChecked(), 'a new day starts clean'); return p; },
    async doesntFit() { const p = await open('2026-12-24T08:00:00+05:00'); await p.fill('#cuts', '1 hour every 2 hours from 6am'); assert.match(await row(p, 'Washing machine'), /Needs 1 h 15 min in one go. The longest stretch with power is 1 h/); assert.match(await p.textContent('#verdict'), /\d of 6 fit/); return p; },
    async exports() { const p = await open('2026-12-24T08:00:00+05:00'); const [d] = await Promise.all([p.waitForEvent('download'), p.click('#ics')]); const t = fs.readFileSync(await d.path(), 'utf8'); assert.equal((t.match(/BEGIN:VEVENT/g) || []).length, 9); assert.match(t, /DTSTART:20261225T111500\r\nDTEND:20261225T123000\r\nSUMMARY:Start: Washing machine/); await p.check('#upson'); assert.match(await p.textContent('#upsay'), /Lasts through all 3 cuts/); await p.fill('#n-ah', '60'); await p.press('#n-ah', 'Tab'); assert.match(await p.textContent('#upsay'), /Runs flat around/); return p; },
    async clock24() { const p = await open('2026-12-24T08:00:00+05:00', '', { locale: 'en-GB', viewport: { width: 360, height: 740 } }); assert.match(await chips(p), /14:00 to 16:00/); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await p.click('.edit >> nth=0'); assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); return p; },
  };
  const out = await Promise.allSettled(Object.values(tests).map(async t => { const p = await t(); assert.deepEqual(p.errors, []); }));
  out.forEach((o, i) => console.log(o.status === 'fulfilled' ? 'ok  ' : 'FAIL', Object.keys(tests)[i], o.reason?.message?.slice(0, 700) || ''));
  await b.close(); process.exit(out.some(o => o.reason) ? 1 : 0);
})();
