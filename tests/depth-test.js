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
    check(await p.evaluate('document.fonts.check("600 16px Archivo") && document.fonts.check("600 16px \\"Archivo Narrow\\"")'), tag + ' the typefaces come from the website');
    check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), tag + ' fits the width');
    check(await p.evaluate(() => { const r = document.querySelector('#sitebar .home').getBoundingClientRect(); return r.height >= 40 && r.width >= 40 && document.querySelector('#sitebar use').getBBox().width > 0; }), tag + ' the way home is easy to see and press');
    await p.click('#full');
    check(await p.waitForFunction('S.photos.length === 1 && !S.busy && !!$("last").querySelector("img")', null, { timeout: 30000 }).then(() => true, () => false), tag + ' takes a photo');
    check(await p.evaluate(() => { const r = $('last').querySelector('img').getBoundingClientRect(), top = $('tabs').getBoundingClientRect().bottom; return shotShown && r.height > 150 && r.top >= top - 1 && r.top + r.height * .9 <= innerHeight; }), tag + ' the photo is in sight without scrolling');
    check(await p.evaluate(() => $('crit').querySelectorAll('li').length > 0 && !$('after').hidden), tag + ' it has notes');
    await p.click('#shotback');
    check(await p.evaluate(() => $('shot').hidden && viewNow === 'practice'), tag + ' and back to the viewfinder');
    const only = id => p.evaluate(id => Object.keys(SECTIONS).filter(s => !$(s).hidden).join() === id, id);
    for (const [tab, id] of [['#lessons', 'lessons'], ['#match', 'match'], ['#recipes', 'recipes']]) { await p.click(`#tabs a[href="${tab}"]`); check(await only(id), `${tag} the tab opens ${id} and nothing else`); check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} ${id} fits the width`); }
    await p.goBack(); check(await only('match'), tag + ' the browser’s Back button works');
    await p.evaluate(() => { location.hash = '#controls'; }); await p.waitForTimeout(100); check(await only('controls'), tag + ' an address such as #controls opens its section');
    await p.click('#tabs a[href="#practice"]');
    if (tag === 'desktop') {
      const all = await p.evaluate(async () => { const l = []; for (const c of CATALOG.ready()) l.push([c.id, await useCamera(c.id) && C.id === c.id]); return l; });
      check(all.length >= 15 && all.every(x => x[1]), `all ${all.length} cameras can be picked up ${all.filter(x => !x[1])}`);
      const lost = await p.evaluate(async () => { const n = []; for (const f of Object.keys(SHOTS)) if (!(await fetch('guide/' + f + '.jpg')).ok) n.push(f); return n; });
      check(!lost.length, 'every example photo is there ' + lost);
    }
    await p.evaluate(() => scrollTo(0, 0));
    await p.click('#sitebar .home');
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
