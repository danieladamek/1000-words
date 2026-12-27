/* My photos: several photos kept in one browser, and the File menu around them.
   From the repository root: python3 -m http.server 8765 &   then: node tests/photos-test.js   (needs Playwright; add a folder for pictures) */
const { chromium, devices } = require('playwright');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), HERE = 'http://localhost:8765', PICS = process.argv[2];
const A = path.join(ROOT, 'moments/one-last-walk-at-cape-henlopen/photo.webp'), B = path.join(ROOT, 'instructions/shots/view.webp'), C = path.join(ROOT, 'instructions/shots/phone.webp');
let failed = 0;
const check = (ok, what) => { console.log((ok ? 'PASS ' : 'FAIL ') + what); if (!ok) failed++; };

(async () => {
  const b = await chromium.launch();
  const start = async (tag, opt, before) => {
    const c = await b.newContext({ acceptDownloads: true, ...opt }); c.setDefaultTimeout(8000);
    const p = await c.newPage(), errs = [];
    c.on('page', q => q.on('pageerror', e => errs.push(e.message)));
    p.on('pageerror', e => errs.push(e.message));
    if (before) await before(p, c);
    await p.goto(HERE + '/app/');
    await p.waitForSelector('#list li', { state: 'attached' });
    const t = {
      c, p, errs, tag,
      ok: (v, what) => check(v, `${tag}: ${what}`),
      menu: async cmd => { await p.click('#menubar .mbtn:has-text("File")'); await p.click(`[data-cmd="${cmd}"]`); },
      saved: (q = p) => q.waitForFunction(() => document.querySelector('#keepState').textContent === 'Saved'),
      shelf: async () => { await p.waitForFunction(() => !document.querySelector('#welcome').hidden); await p.waitForTimeout(400); return p.$$eval('#wShelf .wcard:not(.new)', l => l.map(x => x.innerText.replace(/\s+/g, ' '))); },
      story: async (title, q = p) => { await q.evaluate(() => document.querySelector('#photoRow').click()); await q.fill('#fLabel', title); await t.saved(q); },
      open: async name => { await p.click(`.wgo:has-text("${name}")`); await p.waitForFunction(() => document.querySelector('#welcome').hidden); },
      name: (q = p) => q.innerText('#imgName'),
      store: () => p.evaluate(() => new Promise(ok => { const q = indexedDB.open('photo-annotator'); q.onsuccess = () => { const s = q.result.transaction('kv').objectStore('kv').getAllKeys(); s.onsuccess = () => { q.result.close(); ok(s.result); }; }; })),
      end: async () => { t.ok(!errs.length, 'no errors ' + errs); await c.close(); },
    };
    return t;
  };
  const box = async p => { await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('b'); const r = await p.locator('#ov').boundingBox(); await p.mouse.move(r.x + r.width * .3, r.y + r.height * .3); await p.mouse.down(); await p.mouse.move(r.x + r.width * .5, r.y + r.height * .5, { steps: 4 }); await p.mouse.up(); };

  /* the whole round, on a computer and on a phone */
  const round = async (tag, opt) => {
    const t = await start(tag, opt), { p } = t;
    t.ok((await t.shelf()).length === 0 && await p.isVisible('text=Your first photo'), 'starts empty');
    await p.setInputFiles('#fileIn', A);
    await t.saved(); await t.story('The beach');
    if (!opt.hasTouch) { await box(p); await p.waitForTimeout(200); await t.saved(); }
    await p.setInputFiles('#fileIn', B);
    await p.waitForFunction(() => /^view/.test(document.querySelector('#imgName').textContent));
    t.ok(!await p.isVisible('#dlg'), 'a second photo opens without a question');
    t.ok(await p.innerText('#count') === '0 details', 'and starts empty');
    await t.saved(); await t.story('The desk');
    await p.reload(); await p.waitForFunction(() => /The desk/.test(document.querySelector('#imgName').textContent));
    t.ok(true, 'a reload brings back the photo that was open');
    await t.menu('welcome');
    let s = await t.shelf();
    t.ok(s.length === 2 && /The desk.*No backup yet/.test(s[0]) && /The beach/.test(s[1]), 'both are in My photos: ' + s.join(' | '));
    t.ok(/Open now/.test(s[0]) && !/Open now/.test(s[1]), 'the open one is marked');
    t.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'My photos fits the width');
    t.ok(await p.evaluate(() => document.querySelector('.wcard .wgo').getBoundingClientRect().top < innerHeight * .6), 'the photos are on screen without scrolling');
    await t.open('The beach');
    t.ok(/The beach/.test(await t.name()) && await p.innerText('#count') === (opt.hasTouch ? '0 details' : '1 detail'), 'going back finds the first story as it was');
    const [d] = await Promise.all([p.waitForEvent('download'), t.menu('save')]);
    const file = path.join(fs.mkdtempSync('/tmp/photos-'), d.suggestedFilename()); await d.saveAs(file);
    t.ok(/The beach-backup\.json/.test(file), 'Save a backup makes a file: ' + path.basename(file));
    await p.waitForTimeout(300); await t.menu('welcome'); s = await t.shelf();
    t.ok(s.some(x => /The beach.*Backed up/.test(x)), 'and My photos says so');
    if (PICS) await p.screenshot({ path: `${PICS}/${tag}-two.png` });
    await p.setInputFiles('#projIn', file);
    await p.waitForFunction(() => document.querySelector('#welcome').hidden); await t.saved();
    t.ok(/The beach/.test(await t.name()), 'the backup opens');
    await t.menu('closePhoto'); s = await t.shelf();
    t.ok(!await p.isVisible('#dlg') && s.length === 3 && !s.some(x => /Open now/.test(x)), 'Close photo keeps it and shows My photos');
    await p.reload(); t.ok((await t.shelf()).length === 3, 'and it stays closed after a reload');
    await p.click('.wcard:has-text("The desk") .wdel'); await p.waitForSelector('#dlg[open]');
    t.ok(/no backup/.test(await p.innerText('#dlg')), 'deleting warns that there is no backup');
    if (PICS) await p.screenshot({ path: `${PICS}/${tag}-delete.png` });
    await p.click('#dlg button:text-is("Cancel")'); t.ok((await t.shelf()).length === 3, 'Cancel keeps it');
    await p.click('.wcard:has-text("The desk") .wdel');
    const [d2] = await Promise.all([p.waitForEvent('download'), p.click('#dlg button:has-text("Save a backup, then delete")')]);
    await p.waitForFunction(() => document.querySelectorAll('.wcard:not(.new)').length === 2);
    t.ok(/The desk-backup/.test(d2.suggestedFilename()) && (await t.store()).filter(k => /^b:/.test(k)).length === 2, 'backup made, photo gone from the browser');
    await t.end();
  };

  /* work from v0.43, when there was one photo under "session" */
  const old = async () => {
    const t = await start('old work', { viewport: { width: 1280, height: 800 } }, async p => {
      await p.goto(HERE + '/instructions/');
      await p.evaluate(async () => {
        const blob = await (await fetch('/moments/one-last-walk-at-cape-henlopen/photo.webp')).blob();
        await new Promise(ok => { const q = indexedDB.open('photo-annotator', 1); q.onupgradeneeded = () => q.result.createObjectStore('kv'); q.onsuccess = () => { const x = q.result.transaction('kv', 'readwrite'); x.objectStore('kv').put({ blob, name: 'old.webp', regions: [{ id: 'r1', label: 'Gran', note: 'Her blue hat', category: 'person', tags: [], source: 'manual', color: '#e5484d', shape: { type: 'box', x: .1, y: .1, w: .2, h: .2 } }], photo: { label: 'From before', note: 'Long ago', sec: '' } }, 'session'); x.oncomplete = () => { q.result.close(); ok(); }; }; });
      });
    });
    const { p } = t;
    await p.waitForFunction(() => /From before/.test(document.querySelector('#imgName').textContent));
    const k = await t.store();
    t.ok(await p.innerText('#count') === '1 detail' && !k.includes('session') && k.filter(x => /^p:/.test(x)).length === 1, 'opens as before and has its place in My photos');
    await t.menu('welcome'); t.ok(/From before 1 detail · 5 words/.test((await t.shelf())[0]), 'with its words');
    await t.end();
  };

  /* two tabs, a full browser, another copy of a photo */
  const hard = async () => {
    const t = await start('hard cases', { viewport: { width: 1280, height: 800 } }), { p, c } = t;
    await p.setInputFiles('#fileIn', A); await t.saved(); await t.story('One');
    const q = await c.newPage(); await q.goto(HERE + '/app/'); await q.waitForFunction(() => /One/.test(document.querySelector('#imgName').textContent));
    await t.story('One from the second tab', q);
    await p.fill('#fLabel', 'One from the first tab'); await p.waitForSelector('#dlg[open]');
    t.ok(/second copy/.test(await p.innerText('#dlg')), 'the same photo changed in two tabs is kept twice');
    await p.click('#dlg button');
    await t.menu('welcome'); let s = await t.shelf();
    t.ok(s.length === 2 && s.some(x => /second tab/.test(x)) && s.some(x => /first tab/.test(x)), 'nothing is lost');
    await p.click('.wcard:has-text("second tab") .wdel'); await p.click('#dlg button:text-is("Delete")');
    await p.waitForFunction(() => document.querySelectorAll('.wcard:not(.new)').length === 1);
    await q.fill('#fLabel', 'Still here'); await q.waitForTimeout(1200); await q.reload();
    await q.waitForFunction(() => /Still here/.test(document.querySelector('#imgName').textContent), null, { timeout: 5000 }).catch(() => 0);
    t.ok(/Still here/.test(await t.name(q)), 'work goes on in a tab whose photo was deleted in another');
    await q.close();

    await t.open('first tab'); await p.evaluate(() => document.querySelector('[data-cmd="modeEdit"]').click()); await box(p); await t.saved();
    await p.setInputFiles('#swapIn', B); await p.waitForFunction(() => /1600×1000/.test(document.querySelector('#imgName').textContent)); await t.saved();
    t.ok(await p.innerText('#count') === '1 detail', 'another copy of the photo keeps the details');
    await p.evaluate(() => document.querySelector('#undoBtn').click()); await p.waitForFunction(() => /1536×1024/.test(document.querySelector('#imgName').textContent)); await t.saved();
    await p.reload(); await p.waitForFunction(() => /first tab.*1536×1024/.test(document.querySelector('#imgName').textContent));
    await p.evaluate(() => document.querySelector('[data-cmd="modeEdit"]').click());
    t.ok(true, 'and Undo brings the first copy back, also in what is kept');

    await p.evaluate(() => { const put = IDBObjectStore.prototype.put; window.room = () => { IDBObjectStore.prototype.put = put; }; IDBObjectStore.prototype.put = function () { this.transaction.abort(); throw new DOMException('full', 'QuotaExceededError'); }; });
    p.on('pageerror', () => 0); const before = t.errs.length;
    await p.evaluate(() => document.querySelector('#photoRow').click()); await p.fill('#fLabel', 'Too much'); await p.waitForSelector('#dlg[open]');
    t.ok(/not being saved/.test(await p.innerText('#dlg')) && await p.innerText('#keepState') === 'Not saved', 'a full browser is said out loud');
    await p.click('#dlg button');
    await p.setInputFiles('#fileIn', C); await p.waitForSelector('#dlg[open]');
    t.ok(/not saved/.test(await p.innerText('#dlg')), 'and nothing unsaved is left without asking');
    await p.click('#dlg button:text-is("Cancel")'); t.ok(/Too much/.test(await t.name()), 'Cancel stays');
    await p.evaluate(() => window.room()); await p.fill('#fLabel', 'Room again'); await t.saved(); t.ok(true, 'saving starts again when there is room');
    t.errs.splice(before, 99, ...t.errs.slice(before).filter(e => !/full/.test(e)));

    await p.setInputFiles('#fileIn', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nope') }); await p.waitForSelector('#dlg[open]');
    t.ok(/Could not open that photo/.test(await p.innerText('#dlg')) && /Room again/.test(await t.name()), 'a broken photo changes nothing'); await p.click('#dlg button');
    await p.setInputFiles('#projIn', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"image":{"dataUrl":"data:image/png;base64,AAAA"},"regions":[]}') }); await p.waitForSelector('#dlg[open]');
    t.ok(/Room again/.test(await t.name()), 'nor does a broken backup'); await p.click('#dlg button');
    await p.fill('#fLabel', 'Room still'); await t.saved(); await t.menu('welcome');
    t.ok((await t.shelf()).length === 2, 'and neither leaves anything on the shelf');
    await p.click('#wSample'); await p.waitForFunction(() => document.querySelector('#welcome').hidden);
    t.ok(await p.innerText('#keepState') === '' && (await t.store()).filter(k => /^p:/.test(k)).length === 2, 'the sample opens beside them and is not kept');
    await t.end();
  };

  /* the page the app writes to share: no shelf in it, and it still opens and reads */
  const shared = async () => {
    const t = await start('shared page', { viewport: { width: 1280, height: 800 } }), { p, c } = t;
    await p.setInputFiles('#fileIn', A); await t.saved(); await t.story('Sent on');
    await p.click('#exportBtn');
    const [d] = await Promise.all([p.waitForEvent('download'), p.click('.shopt[data-f="html"]')]);
    const f = path.join(fs.mkdtempSync('/tmp/photos-'), 'page.html'); await d.saveAs(f);
    const q = await c.newPage(); await q.goto('file://' + f); await q.waitForTimeout(1200);
    t.ok(/Sent on/.test(await q.title()) && !await q.isVisible('#welcome') && !await q.isVisible('#keepState'), 'opens on its own');
    t.ok(await q.$eval('.top .brand', e => !e.href) && !await q.isVisible('.homelink'), 'has no link home, which would lead away from unsaved words');
    await q.close();
    await p.setInputFiles('#projIn', f); await p.waitForTimeout(1200); await t.saved();
    await t.menu('welcome'); t.ok((await t.shelf()).length === 2, 'and opens in the app as a photo of its own');
    await t.end();
  };

  const jobs = [round('desktop', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: PICS ? 2 : 1 }), round('phone', devices['iPhone 13']), old(), hard(), shared()];
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') check(false, String(r.reason && r.reason.stack || r.reason).slice(0, 700));
  await b.close();
  console.log(failed ? `${failed} FAILED` : 'ALL PASS');
  process.exit(failed ? 1 : 0);
})();
