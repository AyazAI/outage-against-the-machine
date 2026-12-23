// Films the page frame by frame.  node tools/film.js <first> <last> <folder>   (30 frames a second, needs playwright)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const [first, last, dir] = [+process.argv[2], +process.argv[3], process.argv[4]];
const TYPED = '10-11am, 2-4pm, 8-9:30pm', DAY0 = 105, DAYS = 495, END = DAY0 + DAYS;
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ viewport: { width: 1200, height: 1200 }, locale: 'en-US', timezoneId: 'Asia/Karachi', reducedMotion: 'reduce' }), p = await c.newPage();
  await p.addInitScript(() => { window.FILM = .001; });
  await p.clock.install({ time: new Date('2026-12-24T08:00:00+05:00') });
  await p.goto('file://' + require('path').resolve(__dirname, '../index.html'));
  await p.addStyleTag({ content: `body{height:1200px;overflow:hidden}#play,#add,#ics,#copy,#print,#d0,#d1,#home,footer,.edit,#offnow,#save,#share,#cutrow span,#cutrow br,.hint,#note,.job input{display:none!important}
    main .in{max-width:none}.g{grid-template-columns:270px minmax(0,1fr)}.job .name{grid-template-columns:1fr;padding:3px 0}.job .name strong{font-size:21px}.job .name span{font-size:17px}.track{height:68px}.track b{top:10px;bottom:10px}#cutrow .track{height:68px}.track u{width:4px}.hours{font-size:18px}
    #ask{height:772px;padding-top:80px}#ask .in{grid-template-columns:1fr;gap:26px}#ask h2{font-size:64px}#ask textarea{height:96px;font-size:44px;margin-top:22px}#chips{gap:14px}.chip{font-size:34px;padding:12px 24px}.chip button{display:none}
    main{height:772px;padding-top:30px!important}.head{margin-bottom:4px}h2{font-size:44px}#say{font-size:24px;line-height:1.3}.clock{font-size:40px}
    #end{position:fixed;inset:428px 0 0;background:#ffc22e;color:#2b1440;padding:120px 60px;font:800 104px/1.02 "Baloo 2"}#end p{font:400 38px/1.4 Mukta;margin-top:22px}` });
  await p.evaluate(() => { const e = document.createElement('div'); e.id = 'end'; e.innerHTML = 'Type your cuts. Get your day back.<p>Free and open source. Works in your browser.</p>'; e.hidden = true; document.body.append(e); });
  for (let f = first; f < last; f++) {
    await p.evaluate(({ f, TYPED, DAY0, DAYS, END }) => {
      const $ = id => document.getElementById(id), typing = f < DAY0, n = Math.max(0, Math.min(TYPED.length, Math.floor((f - 18) / 2.2)));
      window.FILM = f / 30 + .001;
      const text = typing ? TYPED.slice(0, n) : TYPED, t = $('cuts');
      if (t.value !== text || f === 0) { t.value = text; t.oninput({ target: t }); }
      $('ask').hidden = !typing; document.querySelector('main').hidden = typing; $('end').hidden = f < END;
      const r = $('t'); r.value = typing ? 105 : f < END ? 105 + (f - DAY0) / DAYS * 960 : 1065; r.oninput({ target: r });
    }, { f, TYPED, DAY0, DAYS, END });
    await p.screenshot({ path: `${dir}/${String(f).padStart(5, '0')}.jpg`, type: 'jpeg', quality: 92 });
  }
  await b.close();
})();
