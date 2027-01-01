import { LANGUAGES } from './languages.js';

{
  const $ = (id) => document.getElementById(id);
  const hero = $('hero'), stage = $('stage'), canvas = $('wall'), list = $('languages'), now = $('now'), copy = $('copy'), gate = $('gate');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let wall = null, chosen = null, auto = !still, autoAt = 6, turn = 0, clock = 0, visible = true, last = 0;

  const label = (i) => (i === null ? 'כל העולם' : LANGUAGES[i].he);
  list.innerHTML = [null, ...LANGUAGES.keys()].map((i) => `<li><button type="button" id="lang-${i === null ? 'all' : LANGUAGES[i].id}" data-i="${i === null ? '' : i}" aria-pressed="${i === null}">${label(i)}</button></li>`).join('');

  function choose(i, from, byHand = true) {
    if (byHand) auto = false;
    chosen = i;
    for (const b of list.querySelectorAll('button')) {
      const on = b.dataset.i === (i === null ? '' : String(i)); b.setAttribute('aria-pressed', on);
      if (on) { const r = b.getBoundingClientRect(), s = list.getBoundingClientRect(); list.scrollBy({ left: r.left + r.width / 2 - s.left - s.width / 2, behavior: still ? 'auto' : 'smooth' }); }
    }
    if (byHand) now.textContent = i === null ? 'הקיר משדר עכשיו מכל העולם' : `הקיר משדר עכשיו ב${label(i)}`;
    wall?.show(i, from);
    if (byHand) document.dispatchEvent(new CustomEvent('language', { detail: i }));
  }
  list.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) choose(b.dataset.i === '' ? null : Number(b.dataset.i)); });

  function scroll() {
    const run = hero.offsetHeight - innerHeight, p = Math.min(Math.max((scrollY - hero.offsetTop) / Math.max(run, 1), 0), 1);
    if (wall) { wall.progress = Math.min(p / 0.8, 1); if (still) wall.draw(); }
    const out = Math.min(p / 0.2, 1); copy.style.opacity = 1 - out; copy.style.transform = still ? '' : `translateY(${-out * 40}px)`; copy.inert = out > 0.6;
    const inn = Math.min(Math.max((p - 0.72) / 0.1, 0), 1); gate.style.opacity = inn; gate.style.transform = still ? '' : `scale(${0.94 + inn * 0.06})`; gate.inert = inn < 0.5;
    document.documentElement.classList.toggle('inside', p > 0.74);
  }

  async function start() {
    try {
      const all = ['800 40px "Leon Wide"', '600 40px "Leon Product"'].map((f) => document.fonts.load(f, 'אבHello'));
      for (const l of LANGUAGES) all.push(document.fonts.load('800 40px "Noto World"', l.hello + l.words.join('')));
      await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, 4000))]);
      const { Wall } = await import('./wall.js');
      wall = new Wall(canvas, { still, copy, onPick: (panel, lang) => choose(lang ?? (chosen === null ? 0 : (chosen + 1) % LANGUAGES.length), panel) });
    } catch (error) { console.error('The 3D wall could not start; the still picture stays.', error); return; }
    stage.classList.add('live'); window.dtvWall = wall;
    new ResizeObserver(() => wall.resize()).observe(stage);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
    stage.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || e.target.closest('a,button')) { wall.hover = null; return; } stage.classList.toggle('over', !!wall.move(e.clientX, e.clientY)); });
    stage.addEventListener('pointerleave', () => wall.leave());
    stage.addEventListener('click', (e) => { if (!e.target.closest('a,button') && wall.progress < 0.12) wall.tap(e.clientX, e.clientY); });
    scroll(); if (still) { wall.draw(); return; }
    requestAnimationFrame(function loop(t) {
      requestAnimationFrame(loop); const dt = Math.min((t - last) / 1000 || 0, 0.05); last = t; if (!visible || document.hidden) return;
      clock += dt; wall.tick(dt);
      // until someone touches it, the wall shows by itself what choosing a language does
      if (auto && clock > autoAt && wall.progress < 0.05) { const next = chosen === null ? turn++ % LANGUAGES.length : null; choose(next, null, false); autoAt = clock + (next === null ? 6 : 5); }
    });
  }
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll(); start();
}
