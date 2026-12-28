/* The website around the app: every page on a computer and a phone, and the way old shared pages reach the app.
   From the repository root: python3 -m http.server 8765 &   then: node tests/site-test.js   (needs Playwright; add a folder for pictures) */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HERE = 'http://localhost:8765', LIVE = 'https://1000wordsworth.com', PICS = process.argv[2];
const PAGES = ['/', '/instructions/', '/moments/', '/instructions/depth-of-feel/', ...fs.readdirSync(path.join(ROOT, 'moments'), { withFileTypes: true }).filter(d => d.isDirectory()).map(d => `/moments/${d.name}/`)];
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };

(async () => {
  const b = await chromium.launch();
  /* the live address, answered from this folder, so nothing depends on what is published */
  const context = async opt => {
    const c = await b.newContext(opt);
    c.outside = [];
    c.on('request', r => { const u = new URL(r.url()); if (/^http/.test(u.protocol) && ![HERE, LIVE].includes(u.origin)) c.outside.push(u.href); });
    await c.route(LIVE + '/**', async r => { const u = new URL(r.request().url()); await r.fulfill({ response: await r.fetch({ url: HERE + u.pathname }) }); });
    return c;
  };
  const everyPage = async (tag, opt) => {
    const c = await context(opt), p = await c.newPage(), errs = [], links = new Set();
    p.on('pageerror', e => errs.push(e.message));
    p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
    for (const u of PAGES) {
      await p.goto(HERE + u);
      check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${tag} ${u} fits the width`);
      check(await p.evaluate(() => document.querySelectorAll('h1').length === 1 && [...document.images].every(i => i.hasAttribute('alt'))), `${tag} ${u} has one heading and described pictures`);
      check(await p.evaluate(() => document.querySelector('.site-logo use').getBBox().width > 0), `${tag} ${u} draws the logo`);
      const lost = await p.evaluate(() => [...document.querySelectorAll('a[href^="#"]')].map(a => a.getAttribute('href')).filter(h => !document.querySelector(h) && !document.querySelector(`[data-d="${h.slice(1)}"]`)));
      check(!lost.length, `${tag} ${u} links inside the page lead somewhere ${lost}`);
      (await p.evaluate(() => [...document.querySelectorAll('a[href^="/"]')].map(a => a.getAttribute('href')))).forEach(l => links.add(l.split('#')[0]));
      if (PICS) {
        await p.evaluate(async () => { document.querySelectorAll('img').forEach(i => { i.loading = 'eager'; }); await Promise.all([...document.images].map(i => i.decode().catch(() => 0))); });
        await p.screenshot({ path: `${PICS}/${tag}${u.replace(/\//g, '-')}.png`, fullPage: !/moments\/./.test(u) });
      }
    }
    for (const l of links) { const r = await p.request.get(HERE + l); check(r.ok(), `${tag} link works: ${l}`); }

    await p.goto(HERE + '/');
    const click = s => (opt.hasTouch ? p.tap(s) : p.click(s));
    await click('.names button:nth-child(7)');
    check(await p.evaluate(() => document.querySelector('.panels .on h2').textContent === 'Biscuit' && document.querySelector('.photo').classList.contains('lit')), tag + ' a name lights its part of the photo');
    await click('.photo a[data-d="d3"] .pin');
    check(await p.evaluate(() => document.querySelector('.panels .on h2').textContent === 'Sailboat' && scrollY < 2000 && !location.hash), tag + ' so does a number');
    if (PICS) await p.screenshot({ path: `${PICS}/${tag}-lit.png` });

    await p.goto(HERE + PAGES[4]);
    const lit = () => p.evaluate(() => (document.querySelector('.photo a.on') || { dataset: {} }).dataset.d || '');
    const ids = await p.evaluate(() => [...document.querySelectorAll('.moment-words section')].map(s => s.id));
    check(await lit() === '', tag + ' a Moment starts with the whole photo');
    const seen = new Set();
    for (let y = 0, max = await p.evaluate(() => document.documentElement.scrollHeight); y < max; y += 60) { await p.evaluate(y => { scrollTo({ top: y, behavior: 'instant' }); }, y); await p.waitForTimeout(25); seen.add(await lit()); }
    check(ids.slice(1).filter(i => !seen.has(i)).length === 0, `${tag} scrolling lights each part: ${[...seen].join(' ')}`);
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
    for (const id of ids.slice(1)) {
      await click(`.photo a[data-d="${id}"] .pin`);
      await p.waitForTimeout(700);
      const inView = await p.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(), ph = innerWidth <= 900 ? document.querySelector('.moment-photo').getBoundingClientRect().bottom : 0; return r.top >= ph - 4 && r.top < innerHeight; }, id);
      check(await lit() === id && inView, `${tag} number ${id} goes to its words and stays lit`);
    }
    if (PICS) await p.screenshot({ path: `${PICS}/${tag}-moment-lit.png` });

    await click('[data-theme-toggle]');
    await p.goto(HERE + '/instructions/');
    check(await p.evaluate(() => document.documentElement.dataset.theme === 'dark'), tag + ' dark pages are remembered');
    if (PICS) { await p.goto(HERE + '/moments/'); await p.screenshot({ path: `${PICS}/${tag}-dark.png` }); }
    check(!errs.length, `${tag} no errors ${errs}`);
    check(!c.outside.length, `${tag} nothing asked of any other site ${c.outside}`);
    await c.close();
  };

  const app = async () => {
    const c = await context({ viewport: { width: 1280, height: 800 } }), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    await p.goto(HERE + '/app/');
    check(await p.isVisible('#welcome') && await p.getAttribute('.wbrand', 'href') === HERE + '/', 'the app starts, and its logo leads to the front page');
    await p.goto(LIVE + '/#edit');
    await p.waitForSelector('#pickPage');
    check(p.url() === LIVE + '/app/', 'the old #edit address reaches the app and asks for the file');
    const old = await c.newPage();
    await old.goto(LIVE + '/#apps');
    check(old.url() === LIVE + '/#apps', 'other addresses stay on the front page');
    /* a shared page made before the app moved opens the front page with #open, and hands its story over from window to window */
    const doc = JSON.parse(fs.readFileSync(path.join(ROOT, 'app/index.html'), 'utf8').match(/id="sample-data">([\s\S]*?)<\/script>/)[1]);
    doc.photo.title = 'Sent from an old page';
    const [w] = await Promise.all([c.waitForEvent('page'), old.evaluate(([to, doc]) => {
      const w = open(to + '#open', '_blank');
      addEventListener('message', e => { if (e.source === w && e.data.tw === 'ready') w.postMessage({ tw: 'project', doc }, new URL(to).origin); if (e.data.tw === 'opened') window.done = true; });
    }, [LIVE + '/', doc])]);
    await old.waitForFunction(() => window.done, null, { timeout: 20000 }).catch(() => 0);
    check(await old.evaluate(() => window.done === true) && (await w.innerText('body')).includes('Sent from an old page'), 'a story sent by an old shared page opens in the app');
    const [h] = await Promise.all([c.waitForEvent('page'), w.evaluate(() => document.querySelector('[data-cmd="siteGuide"]').click())]);
    await h.waitForLoadState();
    check(h.url() === LIVE + '/instructions/', 'Help leads to the instructions');
    check(!errs.length, 'the app has no errors ' + errs);
    await c.close();
  };

  /* the way home with a photo open: it saves first, and a shared page has none */
  const home = async (tag, opt) => {
    const c = await context(opt), p = await c.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    const open = async () => { await p.goto(HERE + '/app/'); await p.waitForSelector('#list li', { state: 'attached' }); };
    const isHome = async () => { await p.waitForURL(HERE + '/', { timeout: 8000 }).catch(() => 0); return p.url() === HERE + '/'; };
    await open();
    await p.setInputFiles('#fileIn', path.join(ROOT, 'instructions/shots/view.webp'));
    await p.waitForFunction(() => document.querySelector('#welcome').hidden);
    await p.waitForFunction(() => document.querySelector('#keepState').textContent === 'Saved');
    const box = await p.locator('.top .brand').boundingBox();
    if (PICS) await p.screenshot({ path: `${PICS}/${tag}-home.png` });
    check(tag === 'phone' ? box.height >= 40 && box.width >= 40 : await p.isVisible('.homelink'), `${tag} the way home is easy to see and press`);
    await p.evaluate(() => { document.querySelector('#photoRow').click(); const f = document.querySelector('#fLabel'); f.value = 'Typed just before leaving'; f.dispatchEvent(new Event('input', { bubbles: true })); document.querySelector('.top .brand').click(); });
    check(await isHome(), `${tag} the logo leads home from an open photo`);
    await open();
    check((await p.innerText('#wShelf')).includes('Typed just before leaving') || (await p.inputValue('#fLabel')) === 'Typed just before leaving', `${tag} what was typed last is kept`);
    if (await p.isVisible('#welcome')) await p.click('.wlinks [data-home]'); else await p.click(tag === 'phone' ? '.top .brand' : '.homelink');
    check(await isHome(), `${tag} Home leads home`);
    await open();
    if (await p.isVisible('#welcome')) await p.click('.wgo');
    await p.waitForFunction(() => document.querySelector('#welcome').hidden);
    await p.click('#menubar .mbtn:has-text("File")'); await p.click('[data-cmd="siteHome"]');
    check(await isHome(), `${tag} File › Home page leads home`);
    check(!errs.length, `${tag} no errors on the way home ${errs}`);
    await c.close();
  };

  await Promise.all([everyPage('desktop', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: PICS ? 2 : 1 }), everyPage('phone', devices['iPhone 13']), app(), home('desktop', { viewport: { width: 1280, height: 800 } }), home('phone', devices['iPhone 13'])]);
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
