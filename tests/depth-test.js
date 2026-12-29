/* Depth of Feel, the camera simulator, as part of the website.
   From the repository root: python3 -m http.server 8765 &   then: node tests/depth-test.js   (needs Playwright; about a minute without a graphics card)
   Its own, longer checks are in depth-of-feel/tools/. */
const { chromium, devices } = require('playwright');
const HERE = 'http://localhost:8765', PAGE = HERE + '/depth-of-feel/';
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };
const ready = p => p.waitForFunction('typeof place !== "undefined" && place && !loading', null, { timeout: 90000 });

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const visit = async (tag, opt) => {
    const c = await b.newContext(opt), p = await c.newPage(), errs = [], outside = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    p.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && u.origin !== HERE) outside.push(u.href); });
    await p.goto(PAGE);
    await ready(p);
    await p.evaluate('P.fast = true; Optics.setQuality(.12); Optics.setScale(.1, .2)');
    const greets = () => p.evaluate(() => document.documentElement.classList.contains('greet') && getComputedStyle($('welcome')).display !== 'none');
    const soon = f => p.waitForFunction(f, null, { timeout: 5000 }).then(() => true, () => false); // the address changes first, the page a moment later
    check(await greets(), tag + ' opens on the welcome page');
    check(await p.evaluate(() => { const w = $('welcome'), r = $('wgo').getBoundingClientRect(); return w.scrollWidth <= w.clientWidth && r.top > 0 && r.bottom <= innerHeight && $('wgo').textContent === 'Pick up a camera'; }), tag + ' its button is in sight, and it fits the width');
    check(await p.evaluate(() => [...document.querySelectorAll('#welcome a[href^="#"], #how a[href^="#"]')].every(a => SECTIONS[a.hash.slice(1)]) && [...document.querySelectorAll('#welcome img')].every(i => i.naturalWidth)), tag + ' its links lead somewhere and its pictures load');
    await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Space');
    check(await p.evaluate('S.photos.length === 0 && !S.busy'), tag + ' the camera’s keys wait behind it');
    await p.click('#whow'); check(await p.evaluate(() => $('how').open && $('how').scrollWidth <= $('how').clientWidth), tag + ' How it works opens');
    await p.keyboard.press('Escape'); check(await p.evaluate('!$("how").open') && await greets(), tag + ' and closes');
    await p.click('#welcome .wcard[href="#match"]'); check(await soon('!document.documentElement.classList.contains("greet") && viewNow === "match" && scrollY === 0'), tag + ' a picture leads to its section');
    await p.goBack(); check(await soon('document.documentElement.classList.contains("greet")'), tag + ' Back returns to the welcome page');
    await p.click('#wgo'); check(await soon('!document.documentElement.classList.contains("greet") && viewNow === "practice" && scrollY === 0'), tag + ' the button leads to the camera');
    await p.click('header h1 a'); check(await soon('document.documentElement.classList.contains("greet") && $("wgo").textContent === "Carry on" && $("wgot").textContent.includes(C.model)'), tag + ' the name leads back, and it says Carry on');
    await p.click('#wgo'); await soon('!document.documentElement.classList.contains("greet")');
    check(await p.evaluate('document.fonts.check("600 16px Archivo") && document.fonts.check("600 16px \\"Archivo Narrow\\"")'), tag + ' the typefaces come from the website');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ' fits the width');
    check(await p.evaluate(() => { const r = document.querySelector('header .home').getBoundingClientRect(); return r.height >= 40 && r.width >= 40 && document.querySelector('header .home use').getBBox().width > 0; }), tag + ' the way home is easy to see and press');
    check(await p.evaluate(() => { const h = document.querySelector('header'), r = [...h.querySelectorAll('.home, h1 a, .site a, #plate, #catopen')].map(e => e.getBoundingClientRect()).filter(r => r.width); return r.length >= 5 && r.every((x, i) => x.left >= 0 && x.right <= innerWidth && r.every((y, j) => i === j || x.right <= y.left || y.right <= x.left || x.bottom <= y.top || y.bottom <= x.top)) && getComputedStyle(h).backgroundColor === getComputedStyle($('tabs')).backgroundColor; }), tag + ' the bar at the top is one piece, and nothing in it overlaps');
    const plate = () => p.evaluate(() => { const r = $('plate').getBoundingClientRect(), s = $('cams').getBoundingClientRect(), b = $('platename'); return b.textContent === fullName(C) && $('platekind').textContent.includes(CATALOG.find(C.id).year) && $('camname').textContent === fullName(C) && parseFloat(getComputedStyle(b).fontSize) >= 20 && b.scrollWidth <= b.clientWidth && r.top >= 0 && r.bottom < innerHeight / 3 && s.width > r.width - 4 && s.height > r.height - 4; });
    check(await plate(), tag + ' the camera in hand is named in large type, and pressing the name opens the list');
    const first = await p.evaluate('C.id'); await p.selectOption('#cams', 'canon-t3i'); await p.waitForFunction('C.id === "canon-t3i"');
    check(await plate() && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ' the name follows the camera, and the longest one fits');
    await p.selectOption('#cams', first); await p.waitForFunction(id => C.id === id, first);
    await p.click('#full');
    check(await p.waitForFunction('S.photos.length === 1 && !S.busy && !!$("last").querySelector("img")', null, { timeout: 30000 }).then(() => true, () => false), tag + ' takes a photo');
    check(await p.evaluate(() => { const r = $('last').querySelector('img').getBoundingClientRect(), top = $('tabs').getBoundingClientRect().bottom; return shotShown && r.height > 150 && r.top >= top - 1 && r.top + r.height * .9 <= innerHeight; }), tag + ' the photo is in sight without scrolling');
    check(await p.evaluate(() => $('crit').querySelectorAll('li').length > 0 && !$('after').hidden), tag + ' it has notes');
    await p.click('#shotback');
    check(await p.evaluate(() => $('shot').hidden && viewNow === 'practice'), tag + ' and back to the viewfinder');
    check(await p.evaluate(() => { const t = [...document.querySelectorAll('#tabs a')], [x, y] = t.slice(-2).map(e => e.getBoundingClientRect()); return t.at(-1).hash === '#match' && y.left - x.right >= 10 && t.every(e => e.scrollWidth <= e.clientWidth); }), tag + ' Match a photo is the last tab, a little apart');
    const only = id => p.evaluate(id => Object.keys(SECTIONS).filter(s => !$(s).hidden).join() === id, id);
    for (const [tab, id] of [['#lessons', 'lessons'], ['#match', 'match'], ['#lessons', 'lessons']]) { await p.click(`#tabs a[href="${tab}"]`); check(await only(id), `${tag} the tab opens ${id} and nothing else`); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} ${id} fits the width`); }
    for (const id of ['guide', 'projects', 'recipes', 'controls']) { await p.click(`.subnav a[href="#${id}"]`); check(await only(id) && await p.evaluate(() => document.querySelector('#tabs [aria-current]').hash === '#lessons' && document.querySelectorAll('.subnav [aria-current]').length === 1 && document.documentElement.scrollWidth <= innerWidth), `${tag} Learn opens ${id}`); }
    await p.click('#tabs a[href="#match"]'); await p.click('#tabs a[href="#lessons"]');
    await p.goBack(); check(await only('match'), tag + ' the browser’s Back button works');
    await p.evaluate(() => { location.hash = '#controls'; }); await p.waitForTimeout(100); check(await only('controls'), tag + ' an address such as #controls opens its section');
    await p.click('#tabs a[href="#practice"]');
    if (tag === 'desktop') {
      const all = await p.evaluate(async () => { const l = []; for (const c of CATALOG.ready()) l.push([c.id, await useCamera(c.id) && C.id === c.id]); return l; });
      check(all.length >= 15 && all.every(x => x[1]), `all ${all.length} cameras can be picked up ${all.filter(x => !x[1])}`);
      const lost = await p.evaluate(async () => { const n = []; for (const f of Object.keys(SHOTS)) if (!(await fetch('guide/' + f + '.jpg')).ok) n.push(f); return n; });
      check(!lost.length, 'every example photo is there ' + lost);
    }
    await p.reload(); await ready(p); await p.evaluate('Optics.setQuality(.12); Optics.setScale(.1, .2)');
    check(!(await greets()) && await p.evaluate('viewNow === "practice" && scrollY === 0'), tag + ' a reload stays at the camera');
    await p.evaluate(() => scrollTo(0, 0));
    await p.click('header .home');
    await p.waitForURL(HERE + '/');
    check(await p.evaluate(() => !!document.querySelector('.tile a[href="/depth-of-feel/"]')), tag + ' the logo leads home, where the app has its tile');
    check(!errs.length, `${tag} no errors ${errs}`);
    check(!outside.length, `${tag} nothing asked of any other site ${outside}`);
    await c.close();
  };
  await Promise.all([visit('desktop', { viewport: { width: 1280, height: 800 } }), visit('phone', devices['iPhone 13'])]);
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
