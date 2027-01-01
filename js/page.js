// Everything under the opening screen.
import { LANGUAGES } from './languages.js';
import { PALETTES } from './programs.js';

{
  const $ = (id) => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement, hero = $('hero'), watch = $('watch'), device = $('device'), steps = [...watch.querySelectorAll('.zap li')];
  let screen = null, lang = null, seen = false, last = 0;

  // in-page links: the opening screen is ten screens long, so jump rather than glide
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]'), to = a && $(a.getAttribute('href').slice(1)); if (!to) return;
    e.preventDefault(); to.scrollIntoView({ block: 'start' }); to.setAttribute('tabindex', '-1'); to.focus({ preventScroll: true });
  });

  // a small screen for every month, in the run of the logo
  const run = PALETTES.map((p) => p[1]), mix = (t) => `color-mix(in oklab, ${run[Math.min(Math.floor(t * 5), 4)]}, ${run[Math.min(Math.floor(t * 5) + 1, 5)]} ${Math.round((t * 5 % 1) * 100)}%)`;
  for (const box of document.querySelectorAll('.months')) box.innerHTML = Array.from({ length: Number(box.dataset.n) }, (_, i) => `<i style="--i:${i};background:${mix(i / 12)}"></i>`).join('');

  // the last choice on the page is a hello, and it opens the conversation
  const wa = (text) => `https://wa.me/972542292323?text=${encodeURIComponent(text)}`;
  $('hellos').innerHTML = LANGUAGES.map((l) => `<li><a draggable="false" href="${wa(`היי, אני רוצה להצטרף ל-D-TV. השפה שלי: ${l.he}`)}"><span lang="${l.id}" dir="${l.rtl ? 'rtl' : 'ltr'}">${l.hello}</span> <small>${l.he}</small></a></li>`).join('')
    + `<li><a draggable="false" href="${wa('היי, אני רוצה להצטרף ל-D-TV. השפה שלי: ')}"><span>שפה אחרת</span> <small>יש יותר מ-120</small></a></li>`;

  function scroll() {
    root.classList.toggle('past', scrollY > hero.offsetTop + hero.offsetHeight - 80);
    const r = watch.getBoundingClientRect(); if (r.top > innerHeight || r.bottom < 0) return;
    // the line that decides the channel: the middle of whatever room the list has
    const set = watch.querySelector('.set'), beside = getComputedStyle(watch).display === 'grid', line = beside ? innerHeight * 0.5 : (set.getBoundingClientRect().bottom + innerHeight) / 2 - 20;
    let on = steps[0], near = Infinity; for (const s of steps) { const b = s.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - line); if (d < near) { near = d; on = s; } }
    for (const s of steps) s.classList.toggle('on', s === on);
    device.dataset.kind = on.dataset.device ?? 'tv'; screen?.show(on.dataset.show ? Number(on.dataset.show) : 3);
    if (screen) device.style.setProperty('--light', screen.light);
  }
  addEventListener('scroll', scroll, { passive: true }); addEventListener('resize', scroll); scroll();
  document.addEventListener('language', (e) => { lang = e.detail; screen?.speak(lang); });

  // the second picture engine only starts when its section is close
  new IntersectionObserver(async ([e], self) => {
    if (!e.isIntersecting) return; self.disconnect();
    try { await document.fonts.ready; const { Screen } = await import('./screen.js'); screen = new Screen($('screen'), { still }); screen.speak(lang); device.classList.add('live'); window.dtvScreen = screen; } catch (error) { console.error('The screen could not start; its still picture stays.', error); return; }
    new IntersectionObserver(([v]) => { seen = v.isIntersecting; }).observe(device); scroll(); if (still) return;
    requestAnimationFrame(function loop(t) { requestAnimationFrame(loop); const dt = Math.min((t - last) / 1000 || 0, 0.05); last = t; if (seen && !document.hidden) screen.tick(dt); });
  }, { rootMargin: '120% 0px' }).observe(watch);

  new IntersectionObserver((list) => { for (const e of list) e.target.classList.toggle('lit', e.isIntersecting); }, { threshold: 0.4 }).observe(document.querySelector('.plans'));
}
