/* Pizz'Burger — motion design (GSAP 3 + ScrollTrigger + SplitText)
 *
 * Organisation :
 *   1. Accroche (timeline d'entrée)        5. Onglets de la carte (pastille + cascade)
 *   2. Animations continues + pause        6. Panier (produit qui vole, fenêtre de commande)
 *   3. Défilement (ScrollTrigger)          7. Micro-interactions (survol, appui, bouton d'appel)
 *   4. Compteurs
 *
 * Accessibilité : tout est créé dans gsap.matchMedia() sous
 * (prefers-reduced-motion: no-preference). Si le visiteur demande moins d'animations,
 * rien n'est créé (ou tout est annulé à la volée) et la page reste dans son état final.
 * Les animations continues (bandeau, tampon) se mettent en pause avec le bouton dédié.
 */
(function () {
  'use strict';
  var root = document.documentElement;

  // GSAP absent (fichier bloqué, hors-ligne…) : on affiche simplement la page.
  if (!window.gsap || !window.ScrollTrigger) { root.classList.remove('gsap-pending'); return; }

  gsap.registerPlugin(ScrollTrigger, SplitText);
  gsap.defaults({ duration: 0.6, ease: 'power3.out' });

  var mm = gsap.matchMedia();

  mm.add('(prefers-reduced-motion: no-preference)', function () {
    var cleanups = [];
    function on(target, type, fn, opts) {
      target.addEventListener(type, fn, opts);
      cleanups.push(function () { target.removeEventListener(type, fn, opts); });
    }
    root.classList.add('gsap-ready');

    /* ------------------------------------------------------------------
       1. ACCROCHE
       ------------------------------------------------------------------ */
    var h1 = document.querySelector('.hero h1');
    var split = SplitText.create(h1, { type: 'words,chars', mask: 'words', aria: 'auto' });
    gsap.set([h1, '.hero .kicker', '.hero .lead', '.hero .ctas', '.hero .badge',
      '.hero-visual .photo', '.hero-visual .stamp', '.hero-visual .sticker'], { visibility: 'visible' });

    var intro = gsap.timeline({ defaults: { ease: 'power3.out' } })
      .addLabel('start', 0)
      .from('.hero-visual .photo', { autoAlpha: 0, y: -90, rotation: -10, scale: 0.9, duration: 0.9, ease: 'back.out(1.4)' }, 'start+=0.15')
      .from('.hero .kicker', { autoAlpha: 0, y: 20, duration: 0.5 }, 'start')
      .from(split.chars, { yPercent: 110, duration: 0.7, stagger: 0.025, ease: 'power4.out' }, 'start+=0.1')
      .addLabel('brush', '-=0.35')
      .fromTo('.hero h1 .brush', { '--wipe': 0 }, { '--wipe': 1, duration: 0.45, ease: 'power2.inOut' }, 'brush')
      .from('.hero h1 .brush', { scale: 1.5, rotation: -6, duration: 0.55, ease: 'back.out(2.2)', immediateRender: false }, 'brush+=0.1')
      .from('.hero .lead', { autoAlpha: 0, y: 24 }, 'brush')
      .from('.hero .ctas', { autoAlpha: 0, y: 24 }, 'brush+=0.1')
      .from('.hero .badge', { autoAlpha: 0, y: 18, duration: 0.45, stagger: 0.06 }, 'brush+=0.2')
      .from('.hero-visual .stamp', { scale: 0, rotation: -120, duration: 0.6, ease: 'back.out(2)' }, 'brush')
      .from('.hero-visual .sticker', { autoAlpha: 0, scale: 2.2, rotation: -20, duration: 0.5, ease: 'back.out(2.5)' }, 'brush+=0.25');
    root.classList.remove('gsap-pending');

    /* ------------------------------------------------------------------
       2. ANIMATIONS CONTINUES (avec pause, WCAG 2.2.2)
       ------------------------------------------------------------------ */
    var ticker = gsap.to('.ticker .track', { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
    var sway = gsap.to('.hero-visual .stamp', { rotation: 10, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: intro.duration() });
    function applyPause() {
      var paused = root.classList.contains('motion-paused');
      [ticker, sway].forEach(function (t) { paused ? t.pause() : t.resume(); });
    }
    applyPause();
    on(document, 'pb:motion-toggle', applyPause);

    /* ------------------------------------------------------------------
       3. DÉFILEMENT
       ------------------------------------------------------------------ */
    // barre de progression de lecture
    gsap.to('.scroll-progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: 0.3 } });

    // l'accroche s'éloigne quand on descend
    gsap.to('.hero-visual', { y: 110, scale: 0.92, autoAlpha: 0.35, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero .wrap > div:first-child', { y: -50, autoAlpha: 0.25, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: '10% top', end: 'bottom top', scrub: true } });

    // apparition des blocs, par lots, en cascade
    var REVEAL = '.sec-head, .card, .review, .service, .event, .info, .hours, .menu-foot, .allergens,' +
      ' .reviews-top, .delivery .box, .resto .facade, .signature .wrap > div:last-child, .gallery img, .map';
    function reveal(targets) {
      // opacity (et non autoAlpha) : les éléments restent atteignables au clavier avant d'apparaître
      gsap.set(targets, { opacity: 0, y: 48 });
      ScrollTrigger.batch(targets, {
        start: 'top 92%',
        interval: 0.08,
        onEnter: function (batch) { gsap.to(batch, { opacity: 1, y: 0, stagger: 0.08, duration: 0.7, overwrite: true }); },
        onEnterBack: function (batch) { gsap.to(batch, { opacity: 1, y: 0, stagger: 0.05, overwrite: true }); }
      });
    }
    reveal(REVEAL);

    // traits de pinceau qui se dessinent à l'arrivée du titre
    function brushes(scope) {
      gsap.utils.toArray(scope.querySelectorAll('.brush')).forEach(function (b) {
        if (b.closest('.hero')) return;
        gsap.fromTo(b, { '--wipe': 0 }, { '--wipe': 1, duration: 0.6, ease: 'power2.inOut',
          scrollTrigger: { trigger: b, start: 'top 85%', toggleActions: 'play none none reverse' } });
      });
    }
    brushes(document.querySelector('main'));

    // profondeur sur les photos
    gsap.fromTo('.signature .img', { rotation: -7, y: 50 }, { rotation: 4, y: -40, ease: 'none',
      scrollTrigger: { trigger: '.signature .img', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.resto .facade img', { scale: 1.22, ease: 'none',
      scrollTrigger: { trigger: '.resto .facade', start: 'top bottom', end: 'center center', scrub: true } });

    // livraison : le scooter arrive
    gsap.from('.delivery .scooter', { x: -180, rotation: -8, ease: 'none',
      scrollTrigger: { trigger: '.delivery .box', start: 'top 90%', end: 'top 45%', scrub: true } });

    /* ------------------------------------------------------------------
       4. COMPTEURS (le texte final est celui du HTML : rien ne change sans animation)
       ------------------------------------------------------------------ */
    function counter(el, to, format, opts) {
      if (!el) return;
      var original = el.textContent, o = { v: 0 };
      cleanups.push(function () { el.textContent = original; });
      gsap.timeline({ scrollTrigger: { trigger: el, start: 'top 88%', once: true } })
        .to(o, { v: to, duration: opts && opts.duration || 1.2, ease: 'power2.out',
          onUpdate: function () { el.textContent = format(o.v); },
          onComplete: function () { el.textContent = original; } }, 0)
        .from(el, { autoAlpha: 0, scale: 1.9, rotation: -8, duration: 0.5, ease: 'back.out(2.2)' }, 0);
    }
    counter(document.querySelector('.delivery .price'), 15, function (v) { return Math.round(v) + '€'; });
    counter(document.querySelector('.score'), 4.3, function (v) { return v.toFixed(1).replace('.', ','); });
    var avis = document.querySelector('.score-meta span');
    if (avis) {
      var o = { v: 0 }, txt = avis.textContent;
      gsap.to(o, { v: 221, duration: 1.4, ease: 'power2.out',
        scrollTrigger: { trigger: avis, start: 'top 88%', once: true },
        onUpdate: function () { avis.textContent = Math.round(o.v) + ' avis Google'; },
        onComplete: function () { avis.textContent = txt; } });
      cleanups.push(function () { avis.textContent = txt; });
    }

    /* ------------------------------------------------------------------
       5. ONGLETS DE LA CARTE : pastille qui glisse + produits en cascade
       ------------------------------------------------------------------ */
    var list = document.querySelector('.tabs');
    var pill = document.createElement('span');
    pill.className = 'tab-pill';
    pill.setAttribute('aria-hidden', 'true');
    list.prepend(pill);
    root.classList.add('has-pill');
    function current() { return list.querySelector('[aria-selected="true"]'); }
    // la pastille est un élément hors flux : animer sa largeur ne décale rien d'autre
    function place(tab, animate) {
      var props = { x: tab.offsetLeft, y: tab.offsetTop, width: tab.offsetWidth, height: tab.offsetHeight };
      if (animate) gsap.to(pill, Object.assign(props, { duration: 0.45, ease: 'back.out(1.4)', overwrite: 'auto' }));
      else gsap.set(pill, props);
    }
    place(current(), false);
    var ro = new ResizeObserver(function () { place(current(), false); });
    ro.observe(list);
    cleanups.push(function () { ro.disconnect(); pill.remove(); root.classList.remove('has-pill'); });
    if (document.fonts) document.fonts.ready.then(function () { place(current(), false); });

    on(document, 'pb:tab', function (e) {
      place(e.detail.tab, true);
      // fromTo : état final explicite, même si une cascade précédente est interrompue en cours de route
      gsap.fromTo(e.detail.panel.querySelectorAll('.pic, .item'), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.45, stagger: 0.05, overwrite: true });
    });

    /* ------------------------------------------------------------------
       6. PANIER : le produit vole jusqu'à « Ma commande », fenêtre qui glisse
       ------------------------------------------------------------------ */
    var fab = document.getElementById('cart-fab');
    on(document, 'pb:cart-add', function (e) {
      var btn = e.detail.button;
      gsap.fromTo(btn, { scale: 0.85 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' });
      if (fab.hidden) return;
      var a = btn.getBoundingClientRect(), b = fab.getBoundingClientRect();
      var dot = document.createElement('span');
      dot.className = 'fly-dot';
      dot.setAttribute('aria-hidden', 'true');
      dot.textContent = '🍔';
      document.body.appendChild(dot);
      gsap.set(dot, { x: a.left + a.width / 2 - 18, y: a.top + a.height / 2 - 18 });
      gsap.timeline({ onComplete: function () {
        dot.remove();
        gsap.fromTo(fab, { scale: 1.25 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' });
      } })
        .to(dot, { x: b.left + b.width / 2 - 18, duration: 0.75, ease: 'power1.inOut' }, 0)
        .to(dot, { y: b.top + b.height / 2 - 18, duration: 0.75, ease: 'back.in(1.4)' }, 0)
        .to(dot, { scale: 0.45, rotation: 360, duration: 0.75, ease: 'power1.in' }, 0);
    });
    // premier ajout : le bouton « Ma commande » arrive d'un coup de tampon
    on(document, 'pb:cart-shown', function () {
      gsap.fromTo(fab, { scale: 0, rotation: -12 }, { scale: 1, rotation: 0, duration: 0.5, ease: 'back.out(2.5)', overwrite: 'auto' });
    });

    var dialog = document.getElementById('order');
    on(document, 'pb:order-open', function () {
      gsap.timeline()
        .fromTo(dialog, { xPercent: 100 }, { xPercent: 0, duration: 0.45, ease: 'power3.out', overwrite: true })
        .fromTo(dialog.querySelectorAll('.order-head, .demo-inline, #step-cart > *'), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.35, stagger: 0.04, overwrite: true }, '-=0.2');
    });
    // fermeture animée par les boutons (Échap et clic à l'extérieur ferment instantanément)
    on(dialog, 'click', function (e) {
      var btn = e.target.closest('button.order-close');
      if (!btn || !dialog.open) return;
      e.stopPropagation();
      gsap.to(dialog, { xPercent: 100, duration: 0.3, ease: 'power2.in', onComplete: function () {
        dialog.close();
        gsap.set(dialog, { clearProps: 'transform' });
      } });
    }, true);

    /* ------------------------------------------------------------------
       7. MICRO-INTERACTIONS
       ------------------------------------------------------------------ */
    if (matchMedia('(hover: hover)').matches) {
      on(document, 'pointerover', function (e) {
        var b = e.target.closest('.btn');
        if (b && !b.contains(e.relatedTarget)) {
          gsap.to(b, { y: -2, duration: 0.2, overwrite: 'auto' });
          var svg = b.querySelector('svg');
          if (svg) gsap.to(svg, { keyframes: { rotation: [0, -16, 14, -10, 6, 0] }, duration: 0.55, ease: 'none', overwrite: 'auto' });
        }
        var c = e.target.closest('.card');
        if (c && !c.contains(e.relatedTarget)) {
          gsap.to(c.querySelector('img'), { scale: 1.06, duration: 0.5, overwrite: 'auto' });
          gsap.to(c.querySelector('.txt'), { y: -8, duration: 0.35, overwrite: 'auto' });
        }
      });
      on(document, 'pointerout', function (e) {
        var b = e.target.closest('.btn');
        if (b && !b.contains(e.relatedTarget)) gsap.to(b, { y: 0, duration: 0.25, overwrite: 'auto' });
        var c = e.target.closest('.card');
        if (c && !c.contains(e.relatedTarget)) {
          gsap.to(c.querySelector('img'), { scale: 1, duration: 0.5, overwrite: 'auto' });
          gsap.to(c.querySelector('.txt'), { y: 0, duration: 0.35, overwrite: 'auto' });
        }
      });
    }
    // focus clavier sur une carte : même effet que le survol
    on(document, 'focusin', function (e) {
      var c = e.target.closest && e.target.closest('.card');
      if (c) gsap.to(c.querySelector('.txt'), { y: -8, duration: 0.35, overwrite: 'auto' });
    });
    on(document, 'focusout', function (e) {
      var c = e.target.closest && e.target.closest('.card');
      if (c) gsap.to(c.querySelector('.txt'), { y: 0, duration: 0.35, overwrite: 'auto' });
    });
    // appui sur un bouton
    on(document, 'pointerdown', function (e) {
      var b = e.target.closest('.btn, .cart-fab');
      if (b) gsap.to(b, { scale: 0.96, duration: 0.12, overwrite: 'auto' });
    });
    on(document, 'pointerup', function () {
      gsap.to('.btn, .cart-fab', { scale: 1, duration: 0.3, ease: 'back.out(3)', overwrite: 'auto' });
    });

    // bouton d'appel (mobile) : trois ondes puis s'arrête
    var call = document.querySelector('.mobile-bar .call');
    if (call) {
      var ring = document.createElement('span');
      ring.className = 'call-ring';
      ring.setAttribute('aria-hidden', 'true');
      call.appendChild(ring);
      gsap.fromTo(ring, { scale: 1, autoAlpha: 0.75 }, { scale: 1.7, autoAlpha: 0, duration: 1.6, ease: 'power2.out', repeat: 2, delay: 2 });
      cleanups.push(function () { ring.remove(); });
    }

    // contenu « Le moment » rechargé depuis moment.json : on anime les nouvelles cartes
    on(document, 'pb:moment-rendered', function () {
      var grid = document.querySelector('.events-grid');
      reveal(grid.children);
      brushes(grid);
      ScrollTrigger.refresh();
    });

    // nettoyage si le visiteur active « réduire les animations » en cours de visite
    return function () {
      cleanups.forEach(function (fn) { fn(); });
      root.classList.remove('gsap-ready');
    };
  });

  // sans animation, on retire tout de suite le masquage de l'accroche
  if (!matchMedia('(prefers-reduced-motion: no-preference)').matches) root.classList.remove('gsap-pending');
})();
