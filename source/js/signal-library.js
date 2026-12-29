/* 图书馆 /library/: a spine opens its loan card under the shelf, a second
   click (or ×, or Esc) puts it back. Without this script the cards still
   open through #book-n (:target). */
(function () {
  'use strict';

  const library = document.getElementById('library');
  if (!library) return;
  library.classList.add('is-scripted');
  const spines = Array.from(library.querySelectorAll('.spine'));
  let open = null;

  function show(id, scroll) {
    const card = id && document.getElementById(id);
    if (open) open.classList.remove('is-open');
    spines.forEach(s => s.setAttribute('aria-expanded', String(Boolean(card) && s.getAttribute('aria-controls') === id)));
    open = card && card.classList.contains('loan-card') ? card : null;
    history.replaceState(null, '', open ? '#' + id : location.pathname + location.search);
    if (!open) return;
    open.classList.add('is-open');
    open.focus({ preventScroll: true });
    if (scroll) {
      const r = open.getBoundingClientRect();
      if (r.bottom > innerHeight || r.top < 0) open.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }
  }

  spines.forEach(spine => {
    spine.setAttribute('aria-expanded', 'false');
    spine.addEventListener('click', event => {
      event.preventDefault();
      const id = spine.getAttribute('aria-controls');
      show(open && open.id === id ? null : id, true);
    });
  });
  library.addEventListener('click', event => {
    if (!event.target.closest('.loan-close')) return;
    event.preventDefault();
    const id = open && open.id;
    show(null);
    const spine = id && library.querySelector(`[aria-controls="${id}"]`);
    if (spine) spine.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && open) show(null);
  });

  if (/^#book-\d+$/.test(location.hash)) show(location.hash.slice(1), true);
}());
