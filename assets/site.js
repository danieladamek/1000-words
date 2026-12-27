/* The website's own script: light and dark, and lighting up the part of a photo you are reading about. It makes no requests. */
'use strict';
document.documentElement.classList.add('js');
try { if (localStorage.getItem('tw.site.theme') === 'dark') document.documentElement.dataset.theme = 'dark'; } catch (e) { /* private window */ }

document.addEventListener('DOMContentLoaded', () => {
  const root = document.documentElement, toggle = document.querySelector('[data-theme-toggle]');
  const say = () => toggle.setAttribute('aria-pressed', String(root.dataset.theme === 'dark'));
  if (toggle) {
    say();
    toggle.onclick = () => {
      const dark = root.dataset.theme !== 'dark';
      if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      try { localStorage.setItem('tw.site.theme', dark ? 'dark' : 'light'); } catch (e) { /* not remembered, still changed */ }
      say();
    };
  }

  /* A photo with numbers. `id` is a detail ("d1") or "" for the whole photo. */
  function light(photo, id) {
    let shape = '';
    photo.querySelectorAll('a[data-d]').forEach(a => {
      const on = a.dataset.d === id;
      a.classList.toggle('on', on);
      if (on) shape = a.querySelector('.area').getAttribute('d');
    });
    photo.querySelector('.hole').setAttribute('d', shape);
    photo.querySelector('.edge').setAttribute('d', shape);
    photo.classList.toggle('lit', !!shape);
  }

  /* the album on the front page: choose a name or a number, and its words show beside the photo */
  const album = document.querySelector('.album');
  if (album) {
    const photo = album.querySelector('.photo'), names = album.querySelector('.names');
    const show = id => {
      light(photo, id);
      names.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.d === id)));
      album.querySelectorAll('.panels > div').forEach(p => p.classList.toggle('on', p.dataset.d === id));
    };
    names.hidden = false;
    names.addEventListener('click', e => { const b = e.target.closest('button'); if (b) show(b.dataset.d); });
    album.addEventListener('click', e => {
      const a = e.target.closest('a[data-d]');
      if (a) { e.preventDefault(); show(a.dataset.d); }
    });
    show('');
  }

  /* a Moment: the light follows the section at reading height */
  const moment = document.querySelector('.moment');
  if (moment) {
    const photo = moment.querySelector('.photo'), parts = [...moment.querySelectorAll('.moment-words section')];
    let current = null, waiting = false, held = false;
    const go = at => {
      if (at === current) return;
      current = at;
      parts.forEach(s => s.classList.toggle('on', s === at));
      light(photo, at.id === 'whole' ? '' : at.id);
    };
    const follow = () => {
      waiting = false;
      if (held) return;
      const narrow = matchMedia('(max-width: 900px)').matches;
      const line = innerHeight * (narrow ? .62 : .38);
      let at = parts[0];
      for (const s of parts) if (s.getBoundingClientRect().top <= line) at = s;
      /* the last sections can be too short to ever reach the line */
      if (scrollY > 0 && innerHeight + scrollY >= root.scrollHeight - 2) at = parts[parts.length - 1];
      go(at);
    };
    const soon = () => { if (!waiting) { waiting = true; requestAnimationFrame(follow); } };
    addEventListener('scroll', soon, { passive: true });
    addEventListener('resize', soon);
    /* a number that was clicked stays lit, even where the page is too short to bring its words to reading height,
       until the reader scrolls again by hand */
    const pick = id => { const s = parts.find(x => x.id === id); if (s) { held = true; go(s); } };
    moment.addEventListener('click', e => { const a = e.target.closest('a[href^="#"]'); if (a) pick(a.getAttribute('href').slice(1)); });
    for (const t of ['wheel', 'touchmove', 'keydown', 'pointerdown']) addEventListener(t, () => { held = false; }, { passive: true });
    follow();
    pick(location.hash.slice(1));
  }
});
