/* 1000 Words Site Editor: the screen. The app runs in a frame exactly as it is on disk; this page only reads it, to find
   which words were clicked. Changes go through the local server (editor.py), never into the running app. */
'use strict';
const $ = s => document.querySelector(s);
const norm = s => (s || '').replace(/\s+/g, ' ').trim();
const el = (tag, props = {}, ...kids) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.filter(k => k != null));
  return n;
};
const btn = (label, onclick, cls = '') => el('button', { type: 'button', textContent: label, onclick, className: cls });
const clip = (s, n = 110) => (s.length > n ? s.slice(0, n) + '…' : s);

let items = [], openId = null, picked = null;   // picked: ids found by clicking in the app
let page = 'app/index.html';                    // the page being edited
let draft = null;                               // what is typed for openId and not saved yet

// ---------- server
const OFF = { ok: false, message: 'The editor is not responding. Is its Terminal window still open?' };
const get = name => fetch('/api/' + name, { cache: 'no-store' }).then(r => r.json()).catch(() => OFF);
const post = (name, body = {}) => fetch('/api/' + name, {
  method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Words-Editor': '1' }, body: JSON.stringify(body)
}).then(r => r.json()).catch(() => OFF);

// ---------- messages
let toastTimer;
function toast(msg, bad) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'on' + (bad ? ' bad' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = ''; }, bad ? 9000 : 3500);
}
function dialog(title, body, ...buttons) {
  $('#dlgT').textContent = title;
  $('#dlgB').replaceChildren(body);
  $('#dlgF').replaceChildren(...buttons.filter(Boolean));
  if (!$('#dlg').open) $('#dlg').showModal();
}
const closeDialog = () => $('#dlg').close();
const bullets = lines => el('ul', {}, ...lines.map(t => el('li', { textContent: t })));
/* Old and new wording, starting just before the first difference, so a change deep in a long note can be seen. */
function describe(c) {
  let a = 0;
  while (a < c.old.length && c.old[a] === c.new[a]) a++;
  a = a > 40 ? c.old.lastIndexOf(' ', a - 25) + 1 : 0;
  const part = s => (a ? '…' : '') + clip(s.slice(a));
  return `${c.place}: “${part(c.old)}” → “${part(c.new)}”`;
}

// ---------- status
async function refresh() {
  const s = await get('status');
  if (s.ok === false) { $('#state').textContent = s.message; return null; }
  $('#state').textContent = s.changed ? `${s.log.length || 'Some'} change${s.log.length === 1 ? '' : 's'} not published`
    : s.unpushed ? 'Saved versions waiting to publish'
    : s.live_behind ? 'On staging, not live yet' : 'Everything is live';
  $('#undo').disabled = !s.can_undo;
  const note = s.build !== s.disk_build ? 'The editor was updated. Double-click edit.command again, then reload this page.'
    : !s.right_branch ? `You can look but not change anything: ${s.why}` : '';
  $('#notice').textContent = note;
  $('#notice').hidden = !note;
  return s;
}

// ---------- the list
async function loadItems() {
  const r = await get('wording?page=' + encodeURIComponent(page));
  if (!r.ok) { toast(r.message, true); return; }
  items = r.items;
  const sel = $('#where'), was = sel.value, counts = new Map();
  items.forEach(i => counts.set(i.place, (counts.get(i.place) || 0) + 1));
  sel.replaceChildren(new Option(`Everywhere (${items.length})`, ''), ...[...counts].map(([p, n]) => new Option(`${p} (${n})`, p)));
  sel.value = counts.has(was) ? was : '';
  draw();
}
const FIELD = { title: 'title of the story', section: 'name of the section', label: 'name of a detail', note: 'note' };
const about = i => i.tag || FIELD[i.field] || '';

function draw() {
  const q = norm($('#q').value).toLowerCase(), where = $('#where').value;
  const shown = items.filter(i => picked ? picked.includes(i.id)
    : (!where || i.place === where) && (!q || norm(i.text).toLowerCase().includes(q)));
  const found = $('#found');
  found.textContent = picked ? (shown.length === 1 ? 'These are the words you clicked.' : `${shown.length} pieces of wording match what you clicked.`)
    : `${shown.length} piece${shown.length === 1 ? '' : 's'} of wording. Click one to change it.`;
  if (picked) found.append(btn('Show all', () => { if (leave()) { picked = null; close(); } }));
  const list = $('#list'), out = [];
  let last = null;
  for (const i of shown) {
    if (i.place !== last) { last = i.place; out.push(el('h2', { textContent: last })); }
    if (i.id === openId) { out.push(editor(i)); continue; }
    const b = el('button', { type: 'button', className: 'item', textContent: i.text.trim(), onclick: () => { if (leave()) edit(i.id); } });
    if (about(i)) b.append(el('small', { textContent: about(i) }));
    out.push(b);
  }
  list.replaceChildren(...out);
}
function editor(i) {
  const area = el('textarea', { value: draft ?? i.text.trim(), rows: Math.min(14, Math.max(2, Math.ceil(i.text.length / 42) + (i.text.match(/\n/g) || []).length)), spellcheck: true, id: 'area' });
  area.setAttribute('aria-label', 'New wording');
  area.oninput = () => { draft = area.value; };
  const save = () => saveItem(i, area.value);
  area.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (i.kind !== 'sample' || i.field !== 'note' || e.metaKey || e.ctrlKey)) { e.preventDefault(); save(); }
    if (e.key === 'Escape') close();
  });
  const hint = i.kind === 'sample' && i.field === 'note' ? 'Keep links such as [[2]]: they point to the numbered details. Do not name real people.'
    : i.field ? 'Do not name real people in the sample.'
    : i.kind === 'js' || i.kind === 'tpl' ? 'The app may join this to words before or after it, such as a number or a name.' : '';
  return el('div', { className: 'edit' }, about(i) ? el('small', { textContent: about(i) }) : null, area,
    hint ? el('small', { textContent: hint }) : null,
    el('div', { className: 'foot' }, btn('Cancel', close), btn('Save', save, 'primary')));
}
const close = () => { openId = draft = null; draw(); };
const unsaved = () => draft !== null && !!items[openId] && draft.trim() !== items[openId].text.trim();
const leave = () => !unsaved() || confirm('Leave this wording without saving your change?');
function edit(id) {
  openId = id;
  draft = null;
  draw();
  const a = $('#area');
  if (a) { a.scrollIntoView({ block: 'nearest' }); a.focus(); a.select(); }
}
async function saveItem(i, text) {
  if (text.trim() === i.text.trim()) { close(); return; }
  const r = await post('text', { page, id: i.id, old: i.text, new: text });
  if (!r.ok) { toast(r.message, true); return; }
  openId = draft = null;
  toast('Saved.');
  await Promise.all([loadItems(), refresh()]);
  if (!patch(i.text, r.text)) reloadApp();
}

// ---------- the app in the frame
const frame = $('#app');
let pickOn = true, target = null;
const address = () => '/' + page.replace(/index\.html$/, '');
const reloadApp = () => {
  target = null;
  if (frame.contentWindow.location.pathname === address()) frame.contentWindow.location.reload(); else frame.src = address();
};
async function loadPages() {
  const r = await get('pages');
  if (!r.ok) { toast(r.message, true); return; }
  $('#page').replaceChildren(...r.pages.map(p => new Option(p.name, p.page)));
  $('#page').value = page;
}
/* Show another page, in the frame and in the list. */
async function openPage(next, inFrame) {
  page = next;
  picked = openId = draft = null;
  $('#page').value = page;
  $('#q').value = '';
  if (!inFrame) frame.src = address();
  await loadItems();
}
$('#page').onchange = () => { if (leave()) openPage($('#page').value); else $('#page').value = page; };
/* Show a saved change where it was clicked, so the open menu or dialog stays open. The file on disk is already changed. */
function patch(old, now) {
  const t = target;
  target = null;
  if (!t || !t.isConnected || norm(t.data) !== norm(old)) return false;
  t.data = t.data.replace(t.data.trim(), now.trim());
  return true;
}
const REGIONS = [['#welcome', 'Welcome page'], ['#story', 'Story'], ['#menubar', 'Menus'], ['.top', 'Top bar'], ['.stage', 'Photo area and toolbar'],
  ['#tab-read', 'Read all'], ['#tab-prompts', 'Prompts tab'], ['#tab-data', 'Data tab'], ['#tab-notes', 'Notes panel'], ['#pad', 'Writing pad']];

/* Which pieces of wording are under the pointer: the words first, then the tooltip or label of the control around them. */
function lookUp(node, x, y) {
  const doc = frame.contentDocument;
  const at = doc.caretRangeFromPoint ? doc.caretRangeFromPoint(x, y)
    : doc.caretPositionFromPoint ? { startContainer: (doc.caretPositionFromPoint(x, y) || {}).offsetNode } : null;
  let text = at && at.startContainer && at.startContainer.nodeType === 3 && node.contains(at.startContainer) ? at.startContainer : null;
  if (!text || !text.data.trim()) text = [...node.childNodes].find(n => n.nodeType === 3 && n.data.trim()) || null;
  const region = page !== 'app/index.html' ? 'This page' : (REGIONS.find(([s]) => node.closest(s)) || [])[1];
  const nearby = list => { const here = list.filter(i => i.place === region); return here.length ? here : list; };
  const same = s => nearby(items.filter(i => norm(i.text) === norm(s)));
  if (text) {
    const exact = same(text.data);
    if (exact.length) return { ids: exact.map(i => i.id), text };
    // words the app put together from pieces, or a note shown with its links and emphasis turned into HTML
    const all = norm(text.data);
    const part = items.filter(i => norm(i.text).length > 5 && all.includes(norm(i.text)) || all.length > 12 && norm(i.text).includes(all));
    if (part.length) return { ids: nearby(part).map(i => i.id), text: null };
  }
  const control = node.closest('[title],[aria-label],[placeholder]');
  const names = control ? ['title', 'aria-label', 'placeholder'].map(a => control.getAttribute(a)).filter(Boolean) : [];
  return { ids: [...new Set(names.flatMap(same))].map(i => i.id), text: null };
}
frame.addEventListener('load', () => {
  const doc = frame.contentDocument;
  /* a link followed in the frame leads to another page: the list goes with it */
  const now = (frame.contentWindow.location.pathname + 'index.html').slice(1);
  if (now !== page && [...$('#page').options].some(o => o.value === now)) openPage(now, true);
  const mine = e => pickOn && !e.metaKey && !e.ctrlKey;
  for (const type of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'dblclick', 'click']) {
    doc.addEventListener(type, e => {
      if (type === 'click' && (e.metaKey || e.ctrlKey)) {      // follow a link here in the frame, not in a tab of its own
        const link = e.target.closest('a[href]');
        if (link && new URL(link.href).origin === location.origin) { e.preventDefault(); if (leave()) frame.contentWindow.location.href = link.href; }
      }
      if (!mine(e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (type !== 'click' || !leave()) return;
      const hit = lookUp(e.target.nodeType === 1 ? e.target : e.target.parentElement, e.clientX, e.clientY);
      if (!hit.ids.length) { toast('Those words are not in the list: they may be yours, put there by the code, an AI prompt, which is locked, or the top or foot shared by every page, which Claude changes.'); return; }
      target = hit.text;
      picked = hit.ids;
      openId = draft = null;
      if (picked.length === 1) edit(picked[0]); else draw();
    }, { capture: true, passive: false });
  }
});
function setPick(on) {
  pickOn = on;
  $('#pick').setAttribute('aria-pressed', on);
  $('#pick').textContent = on ? 'Pick words: on' : 'Pick words: off';
  $('#pickHint').textContent = on ? 'Click any words. Hold Cmd and click to open menus and links.' : 'The page works as normal.';
}

// ---------- publishing
/* Load the app once with an error catcher in it, the way a visitor would. */
function probe() {
  return new Promise(done => {
    const f = el('iframe', { src: '/probe/' });
    f.style.cssText = 'position:fixed;left:-3000px;width:1280px;height:800px';
    const finish = problems => { clearTimeout(limit); f.remove(); done(problems); };
    const limit = setTimeout(() => finish(['The app did not finish loading.']), 20000);
    f.onload = () => setTimeout(() => {
      const w = f.contentWindow, d = f.contentDocument;
      const out = (w.__errors || ['The app did not load.']).map(e => 'The app reported an error when it started: ' + e);
      if (d.getElementById('plain')) out.push('The app did not start.');
      finish(out);
    }, 1500);
    document.body.append(f);
  });
}
const say = t => el('p', { textContent: t });
async function publish() {
  if (!leave()) return;
  dialog('Checking…', say('Checking that only wording changed, and that the app still starts.'));
  const [s, checks, start] = await Promise.all([refresh(), get('check'), probe()]);
  const problems = checks.ok ? [...checks.problems, ...start] : [checks.message];
  if (!s) { dialog('Not ready to publish', say(OFF.message), btn('Close', closeDialog, 'primary')); return; }
  if (problems.length) {
    dialog('Not ready to publish', el('div', {}, say('Nothing was published.'), bullets(problems)),
      btn('Copy for Claude', () => copy('1000 Words Site Editor checks failed:\n- ' + problems.join('\n- '))), btn('Close', closeDialog, 'primary'));
    return;
  }
  if (!s.changed && !s.unpushed) { closeDialog(); toast('There is nothing new to publish.'); return; }
  const note = el('textarea', { rows: 2, value: s.log.length === 1 ? `Wording: “${clip(s.log[0].new, 60)}”` : `Wording edits: ${s.log.length || 'saved'} changes` });
  dialog('Publish to staging', el('div', {}, say('All checks passed: only wording changed, and the app starts.'),
    s.log.length ? bullets(s.log.map(describe)) : null, el('label', {}, 'Note for the version history', note),
    el('p', { className: 'hint', textContent: 'This saves a version and sends it to the staging branch on GitHub. The live site does not change.' })),
    btn('Cancel', closeDialog), btn('Publish to staging', async e => {
      e.target.disabled = true;
      await result(await post('publish', { note: note.value }), 'Not published');
    }, 'primary'));
}
async function goLive() {
  const s = await refresh();
  if (!s) return;
  if (s.changed || s.unpushed) { toast('Publish to staging first. Go live only promotes what is already on staging.', true); return; }
  if (!s.live_behind) { toast('The live site already matches staging.'); return; }
  const input = el('input', { type: 'text', placeholder: 'GO LIVE', autocomplete: 'off' });
  dialog('Go live', el('div', {}, say('This copies what is on staging to the public site, 1000wordsworth.com.'),
    say(`Staging is ${s.live_behind} version${s.live_behind === 1 ? '' : 's'} ahead of the live site.`), el('label', {}, 'Type GO LIVE to confirm', input)),
    btn('Cancel', closeDialog), btn('Go live', async e => {
      e.target.disabled = true;
      await result(await post('golive', { confirm: input.value.trim() }), 'Not live');
    }, 'danger'));
}
async function result(r, failed) {
  if (r.ok) { closeDialog(); toast(r.message); } else dialog(failed, el('pre', { textContent: r.message }), btn('Close', closeDialog, 'primary'));
  openId = draft = null;
  await Promise.all([refresh(), loadItems()]);
  reloadApp();
}

// ---------- changes and undo
const copy = t => navigator.clipboard.writeText(t).then(() => toast('Copied. Paste it to Claude.'), () => toast('Could not copy.', true));
async function showChanges() {
  const s = await refresh();
  if (!s) return;
  dialog('Unpublished changes', s.log.length ? bullets(s.log.map(c => `${c.time} ${describe(c)}`)) : say(s.changed ? 'There are changes that were not made in this editor.' : 'No unpublished changes.'),
    s.changed ? btn('Discard all…', () => dialog('Discard every unpublished change?', say('This returns all the wording to the last saved version. It cannot be undone.'),
      btn('Cancel', closeDialog), btn('Discard all', async () => result(await post('discard'), 'Not discarded'), 'danger')), 'danger') : null,
    s.log.length ? btn('Copy summary for Claude', () => copy('Unpublished wording changes to 1000 Words:\n' + s.log.map(c => `- ${c.place}: “${c.old}” → “${c.new}”`).join('\n'))) : null,
    btn('Close', closeDialog, 'primary'));
}
async function undo() {
  if (!leave()) return;
  const r = await post('undo');
  toast(r.message, !r.ok);
  openId = draft = null;
  await Promise.all([refresh(), loadItems()]);
  reloadApp();
}

// ---------- start
$('#q').oninput = $('#where').onchange = () => { picked = null; if (!unsaved()) openId = null; draw(); };
$('#pick').onclick = () => setPick(!pickOn);
$('#reload').onclick = reloadApp;
$('#undo').onclick = undo;
$('#changes').onclick = showChanges;
$('#publish').onclick = publish;
$('#golive').onclick = goLive;
addEventListener('beforeunload', e => { if (unsaved()) e.preventDefault(); });
refresh();
loadItems();
loadPages();
