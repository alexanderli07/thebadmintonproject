(function () {
  'use strict';

  var docEl = document.documentElement;
  var REDUCED = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var HAS_IO = 'IntersectionObserver' in window;

  /* NodeList helper: older browsers lacking IntersectionObserver also lack
     NodeList.forEach, and this file must never throw in them */
  function each(list, fn) {
    for (var i = 0; i < list.length; i++) fn(list[i], i);
  }

  /* Small observer factory: adds a class once when an element enters view;
     falls back to applying it immediately when IO is unavailable. Observers
     are registered so anchor navigation can claim elements away from them. */
  var momentIOs = [];

  function onceInView(elements, className, threshold, beforeAdd) {
    if (!HAS_IO) {
      /* mirror the observer branch below: callers that pass beforeAdd do their
         work there instead of in the class, so skipping it froze the roll */
      each(elements, function (el) {
        if (beforeAdd) beforeAdd(el);
        else el.classList.add(className);
      });
      return null;
    }
    var obs = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        if (entry.isIntersecting) {
          obs.unobserve(entry.target);
          if (beforeAdd) beforeAdd(entry.target);
          else entry.target.classList.add(className);
        }
      });
    }, { threshold: threshold });
    each(elements, function (el) { obs.observe(el); });
    momentIOs.push(obs);
    return obs;
  }

  /* ==================== The Overture: entrance choreography ==================== */

  function skipEntrance() {
    docEl.classList.remove('entering');
  }

  if (docEl.classList.contains('entering')) {
    if (REDUCED || window.scrollY > window.innerHeight * 0.4) {
      /* reduced motion (stale cache) or arrived mid-page: no ceremony */
      skipEntrance();
    } else {
      docEl.style.setProperty('--hdr-delay', document.querySelector('.page-hero') ? '0.9s' : '1.9s');
      try {
        if (!sessionStorage.getItem('tbp-hdr')) {
          docEl.classList.add('hdr-enter');
          sessionStorage.setItem('tbp-hdr', '1');
        }
      } catch (err) {}
      var entered = false;
      var enterNow = function () {
        if (entered) return;
        entered = true;
        requestAnimationFrame(function () { docEl.classList.add('entered'); });
        /* Tear down the ceremony once every entrance transition has settled (the
           longest is the scroll-cue at 2.2s + 0.8s = 3.0s). Every .entering.entered
           end-state equals the element's base style, so dropping the class leaves the
           resting page pixel-identical while releasing the armed entrance rules. */
        setTimeout(function () { docEl.classList.remove('entering'); }, 3200);
      };
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(enterNow, enterNow);
      setTimeout(enterNow, 600); /* never gate the page on a slow font */
    }
  }

  /* Page-transition arrival: clear the veil class once its animation is done */
  if (docEl.classList.contains('pt-in')) {
    setTimeout(function () { docEl.classList.remove('pt-in'); }, 900);
  }

  /* Header: solid background once the page is scrolled */
  var header = document.querySelector('[data-header]');
  function onScroll() {
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* Scroll progress hairline */
  var progress = document.querySelector('[data-progress]');
  if (progress) {
    var updateProgress = function () {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? window.scrollY / max : 0;
      progress.style.transform = 'scaleX(' + Math.min(1, Math.max(0, p)).toFixed(4) + ')';
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
  }

  /* Desktop navigation disclosures. The group label remains a normal link;
     hovering or focusing the group reveals its child destinations. */
  var navDisclosures = document.querySelectorAll('[data-nav-disclosure]');

  function replayAnimation(element) {
    if (!element || REDUCED) return;
    element.classList.remove('is-opening');
    /* Force the browser to commit the reset before re-adding the class. */
    void element.offsetWidth;
    element.classList.add('is-opening');
  }

  function closeNavDisclosure(disclosure) {
    disclosure.classList.remove('is-open');
    disclosure.classList.remove('is-opening');
    var trigger = disclosure.querySelector('.nav-disclosure__trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');
  }

  function closeNavDisclosures(except) {
    each(navDisclosures, function (disclosure) {
      if (disclosure !== except) closeNavDisclosure(disclosure);
    });
  }

  function openNavDisclosure(disclosure) {
    if (disclosure.classList.contains('is-open')) return;
    closeNavDisclosures(disclosure);
    disclosure.classList.add('is-open');
    var trigger = disclosure.querySelector('.nav-disclosure__trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'true');
    replayAnimation(disclosure);
  }

  each(navDisclosures, function (disclosure) {
    var trigger = disclosure.querySelector('.nav-disclosure__trigger');
    if (trigger) trigger.setAttribute('aria-expanded', 'false');

    disclosure.addEventListener('pointerenter', function () {
      openNavDisclosure(disclosure);
    });
    disclosure.addEventListener('pointerleave', function () {
      if (!disclosure.contains(document.activeElement)) closeNavDisclosure(disclosure);
    });
    disclosure.addEventListener('focusin', function () {
      openNavDisclosure(disclosure);
    });
    disclosure.addEventListener('focusout', function () {
      setTimeout(function () {
        if (!disclosure.contains(document.activeElement) && !disclosure.matches(':hover')) {
          closeNavDisclosure(disclosure);
        }
      }, 0);
    });
    each(disclosure.querySelectorAll('a[href]'), function (link) {
      link.addEventListener('click', function () { closeNavDisclosure(disclosure); });
    });
  });

  document.addEventListener('click', function (e) {
    var insideDisclosure = e.target && e.target.closest ? e.target.closest('[data-nav-disclosure]') : null;
    if (!insideDisclosure) closeNavDisclosures();
  });

  /* Mobile menu */
  var toggle = document.querySelector('[data-menu-toggle]');
  var menu = document.querySelector('[data-mobile-menu]');
  var mobileDisclosures = menu ? menu.querySelectorAll('[data-mobile-disclosure]') : [];

  function resetMobileDisclosures(openCurrent) {
    each(mobileDisclosures, function (disclosure) {
      disclosure.removeAttribute('open');
    });
    if (openCurrent && menu) {
      var current = menu.querySelector('[data-mobile-disclosure].is-current');
      if (current) current.setAttribute('open', '');
    }
  }

  each(mobileDisclosures, function (disclosure) {
    disclosure.addEventListener('toggle', function () {
      if (!disclosure.open) {
        disclosure.classList.remove('is-opening');
        return;
      }
      each(mobileDisclosures, function (other) {
        if (other !== disclosure) other.removeAttribute('open');
      });
      replayAnimation(disclosure);
    });
  });

  function mobileFocusables() {
    if (!menu) return [];
    var candidates = menu.querySelectorAll('a[href], summary, button:not([disabled])');
    var visible = [];
    each(candidates, function (candidate) {
      if (candidate.getClientRects().length) visible.push(candidate);
    });
    return visible;
  }

  function linkTargetsCurrentDocument(link) {
    try {
      var url = new URL(link.href, location.href);
      return url.origin === location.origin &&
        url.pathname === location.pathname &&
        url.search === location.search;
    } catch (err) {
      return false;
    }
  }

  function setPageInert(on) {
    var regions = [document.getElementById('main'), document.querySelector('.site-footer')];
    for (var i = 0; i < regions.length; i++) {
      var region = regions[i];
      if (!region) continue;
      if ('inert' in region) region.inert = on;
      if (on) region.setAttribute('aria-hidden', 'true');
      else region.removeAttribute('aria-hidden');
    }
  }

  function setMenuOpen(open, restoreFocus) {
    if (!toggle || !menu) return;
    if (menu.classList.contains('is-open') === open) return;
    toggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    document.body.classList.toggle('menu-open', open);
    setPageInert(open);
    if (open) {
      replayAnimation(menu);
      resetMobileDisclosures(true);
      var first = mobileFocusables()[0];
      if (first) first.focus();
    } else {
      menu.classList.remove('is-opening');
      resetMobileDisclosures(false);
      if (restoreFocus !== false) toggle.focus();
    }
  }

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      setMenuOpen(toggle.getAttribute('aria-expanded') !== 'true');
    });
    each(menu.querySelectorAll('a'), function (link) {
      link.addEventListener('click', function () {
        setMenuOpen(false, linkTargetsCurrentDocument(link));
      });
    });
    var brand = document.querySelector('.brand');
    if (brand) brand.addEventListener('click', function () { setMenuOpen(false, false); });
    document.addEventListener('keydown', function (e) {
      if (!menu.classList.contains('is-open')) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        setMenuOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;

      var links = mobileFocusables();
      if (!links.length) return;
      var first = links[0];
      var last = links[links.length - 1];
      if (e.shiftKey && (document.activeElement === first || !menu.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !menu.contains(document.activeElement))) {
        e.preventDefault();
        first.focus();
      }
    });
    /* Close if the viewport grows past the breakpoint that hides the toggle */
    if (window.matchMedia) {
      var mq = window.matchMedia('(min-width: 1001px)');
      var onBreakpoint = function (e) {
        closeNavDisclosures();
        if (e.matches) setMenuOpen(false, false);
      };
      if (mq.addEventListener) mq.addEventListener('change', onBreakpoint);
      else if (mq.addListener) mq.addListener(onBreakpoint);
    }
  }

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || (menu && menu.classList.contains('is-open'))) return;
    var openDisclosure = document.querySelector('[data-nav-disclosure].is-open');
    if (!openDisclosure) return;
    e.preventDefault();
    var trigger = openDisclosure.querySelector('.nav-disclosure__trigger');
    if (trigger) trigger.focus();
    closeNavDisclosure(openDisclosure);
  });

  /* Exact section feedback for the two intentional in-page destinations.
     Top-level navigation remains page-based; when a matching hash is active,
     its child link becomes the current location and its disclosure is marked. */
  var navGroups = document.querySelectorAll('.nav-disclosure, .mobile-disclosure');
  var baseCurrentLinks = document.querySelectorAll('.site-nav a[aria-current="page"], .mobile-nav a[aria-current="page"]');

  each(navGroups, function (group) {
    if (group.classList.contains('is-current')) group.setAttribute('data-base-current', '');
  });
  each(baseCurrentLinks, function (link) { link.setAttribute('data-base-page-current', ''); });

  function updateNavLocationState() {
    var locationLinks = document.querySelectorAll('.nav-submenu a[aria-current="location"], .mobile-submenu a[aria-current="location"]');
    each(locationLinks, function (link) { link.removeAttribute('aria-current'); });
    each(baseCurrentLinks, function (link) { link.setAttribute('aria-current', 'page'); });
    each(navGroups, function (group) {
      group.classList.toggle('is-current', group.hasAttribute('data-base-current'));
      if (group.classList.contains('mobile-disclosure')) {
        if (group.hasAttribute('data-base-current')) group.setAttribute('open', '');
        else group.removeAttribute('open');
      }
    });

    if (!location.hash || location.hash === '#top') return;

    var candidates = document.querySelectorAll('.nav-submenu a[href*="#"], .mobile-submenu a[href*="#"], .nav-disclosure__trigger[href*="#"], .mobile-disclosure__label[href*="#"]');
    var matches = [];
    each(candidates, function (link) {
      try {
        var url = new URL(link.href, location.href);
        if (url.origin === location.origin &&
            url.pathname === location.pathname &&
            url.search === location.search &&
            url.hash === location.hash) matches.push(link);
      } catch (err) {}
    });
    if (!matches.length) return;

    each(baseCurrentLinks, function (link) { link.removeAttribute('aria-current'); });
    each(navGroups, function (group) { group.classList.remove('is-current'); });
    each(matches, function (link) {
      link.setAttribute('aria-current', 'location');
      var group = link.closest ? link.closest('.nav-disclosure, .mobile-disclosure') : null;
      if (group) {
        group.classList.add('is-current');
        if (group.classList.contains('mobile-disclosure')) group.setAttribute('open', '');
      }
    });
  }

  updateNavLocationState();
  window.addEventListener('hashchange', updateNavLocationState);

  /* Scroll reveal.
     Once an element has finished its entrance, the reveal classes are removed
     entirely: the `html.js .reveal` transition would otherwise out-specify
     component hover transitions (.program, .btn) for the life of the page. */
  function releaseReveal(el) {
    el.classList.remove('reveal');
    el.classList.remove('is-visible');
    el.style.removeProperty('--d');
  }

  function revealEl(el) {
    el.classList.add('is-visible');
    var done = false;
    function finish() {
      if (done) return;
      done = true;
      releaseReveal(el);
    }
    el.addEventListener('transitionend', function handler(e) {
      if (e.target === el && e.propertyName === 'opacity') {
        el.removeEventListener('transitionend', handler);
        finish();
      }
    });
    setTimeout(finish, 1600); /* fallback: 0.9s transition + max 0.4s delay + slack */
  }

  var revealEls = document.querySelectorAll('.reveal');
  if (HAS_IO) {
    var io = new IntersectionObserver(function (entries) {
      each(entries, function (entry) {
        if (entry.isIntersecting) {
          io.unobserve(entry.target);
          revealEl(entry.target);
        }
      });
    }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    each(revealEls, function (el) { io.observe(el); });
  } else {
    each(revealEls, releaseReveal);
  }

  /* ==================== Anchor navigation ==================== */

  /* Land anchored sections fully in view (so e.g. the Join button is visible
     immediately on any screen height) and play their reveals right away */
  var HEADER_OFFSET = 96;

  function sectionScrollTop(el) {
    var top = el.getBoundingClientRect().top + window.scrollY;
    var bottom = top + el.offsetHeight;
    if (el.offsetHeight <= window.innerHeight - HEADER_OFFSET) {
      /* the section fits below the header: bottom-align it */
      return Math.max(0, bottom - window.innerHeight);
    }
    return Math.max(0, top - HEADER_OFFSET);
  }

  function revealSection(el) {
    each(el.querySelectorAll('.reveal'), function (r) { revealEl(r); });
    /* play the section's signature moments too, so nothing fires invisibly
       during the fly-by and everything lands together on arrival */
    each(el.querySelectorAll('.values li, .coach-ach, .footer-grid, .program-rule'), function (o) { o.classList.add('is-ruled'); });
    each(el.querySelectorAll('.band figcaption'), function (o) { o.classList.add('is-stamped'); });
    each(el.querySelectorAll('.moment.has-frame'), function (o) { o.classList.add('is-framed'); });
    each(el.querySelectorAll('.program-no, .road-no'), function (o) {
      setTimeout(function () { o.classList.add('is-rolled'); }, 350);
    });
  }

  /* Take a section's reveals AND signature moments away from every scroll
     observer, so nothing plays while the section is still off-screen */
  function claimSection(target) {
    var claimed = target.querySelectorAll('.reveal, .values li, .coach-ach, .footer-grid, .program-rule, .band figcaption, .moment, .acad-card, .road-stop');
    each(claimed, function (el) {
      if (typeof io !== 'undefined' && io) io.unobserve(el);
      for (var i = 0; i < momentIOs.length; i++) momentIOs[i].unobserve(el);
    });
  }

  /* Hold a section's reveals until the scroll has actually arrived AND any
     minimum delay (e.g. the arrival veil clearing) has passed, so the
     animation always plays in front of the visitor, never mid-flight */
  function revealOnArrival(target, top, minDelay, fallback) {
    var started = Date.now();
    var fired = false;
    var fire = function () {
      if (fired) return;
      fired = true;
      window.removeEventListener('scroll', attempt);
      revealSection(target);
    };
    var attempt = function () {
      if (Math.abs(window.scrollY - top) < 120) {
        var wait = minDelay - (Date.now() - started);
        if (wait <= 0) fire();
        else setTimeout(attempt, wait); /* arrived early, wait out the veil */
      }
    };
    window.addEventListener('scroll', attempt, { passive: true });
    setTimeout(attempt, minDelay || 0); /* in case we are already there */
    setTimeout(fire, fallback); /* absolute fallback if the scroll is interrupted */
  }

  each(document.querySelectorAll('a[href^="#"]'), function (link) {
    var id = link.getAttribute('href').slice(1);
    if (!id || id === 'top' || id === 'main') return; /* keep native skip/top behaviour */
    link.addEventListener('click', function (e) {
      /* let modifier clicks keep their native new-tab/new-window behaviour */
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var target = document.getElementById(id);
      if (!target) return;
      e.preventDefault();
      var top = sectionScrollTop(target);
      claimSection(target); /* arrival owns the section's animations now */
      window.scrollTo({ top: top, behavior: REDUCED ? 'auto' : 'smooth' });
      /* move keyboard focus / screen-reader position with the scroll */
      if (!/^(?:a|button|input|select|textarea)$/i.test(target.tagName)) {
        target.setAttribute('tabindex', '-1');
      }
      try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
      if (history.replaceState) history.replaceState(null, '', '#' + id);
      if (REDUCED) revealSection(target);
      else revealOnArrival(target, top, 0, 1400);
    });
  });

  /* Only steer the scroll on fresh navigations: reloads and back/forward
     keep the browser's own scroll restoration */
  var navType = '';
  try {
    var navEntries = performance.getEntriesByType && performance.getEntriesByType('navigation');
    if (navEntries && navEntries[0]) navType = navEntries[0].type;
  } catch (err) {}

  if (location.hash && location.hash.length > 1 && navType !== 'reload' && navType !== 'back_forward') {
    var hashTarget = document.getElementById(location.hash.slice(1));
    if (hashTarget && location.hash !== '#top' && location.hash !== '#main') {
      /* claim this section's animations right now (synchronously, before the
         scroll observers deliver), so they can't play under the arrival veil */
      if (!REDUCED) claimSection(hashTarget);
      /* Chrome smooth-scrolls to the fragment on load (scroll-behavior:
         smooth), so arrival is a ride, not a jump. Re-aim at the section's
         end, then fire the reveals only when the scroll has actually landed
         AND the arrival veil (~620ms) has cleared. */
      var veilDelay = docEl.classList.contains('pt-in') ? 700 : 120;
      if (REDUCED) {
        setTimeout(function () {
          window.scrollTo(0, sectionScrollTop(hashTarget));
          revealSection(hashTarget);
        }, 80);
      } else {
        setTimeout(function () {
          var top = sectionScrollTop(hashTarget);
          window.scrollTo(0, top); /* rides along with the CSS smooth scroll */
          revealOnArrival(hashTarget, top, veilDelay, 3000);
        }, 80);
      }
    }
  }

  /* ==================== Signature scroll moments ==================== */

  if (!REDUCED) {
    /* Chalk lines: structural rules draw themselves */
    onceInView(document.querySelectorAll('.values li, .coach-ach, .footer-grid, .program-rule'), 'is-ruled', 0.2);

    /* The steward's stamp: quote-band signature settles in */
    onceInView(document.querySelectorAll('.band figcaption'), 'is-stamped', 0.6);

    /* Framing the moment: inject a drawable gold frame around each print */
    var SVG_NS = 'http://www.w3.org/2000/svg';
    var momentFigs = document.querySelectorAll('.moment');
    each(momentFigs, function (fig) {
      var svg = document.createElementNS(SVG_NS, 'svg');
      svg.setAttribute('class', 'frame');
      svg.setAttribute('viewBox', '0 0 100 100');
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      var rect = document.createElementNS(SVG_NS, 'rect');
      rect.setAttribute('x', '0.5');
      rect.setAttribute('y', '0.5');
      rect.setAttribute('width', '99');
      rect.setAttribute('height', '99');
      rect.setAttribute('pathLength', '1');
      rect.setAttribute('vector-effect', 'non-scaling-stroke');
      svg.appendChild(rect);
      fig.appendChild(svg);
      fig.classList.add('has-frame');
    });
    onceInView(momentFigs, 'is-framed', 0.3);

    /* Scoreboard roll: 01/02/03 roll up like manual scoreboard plates.
       Runs on the Academy cards and on the pathway's stop numbers. */
    each(document.querySelectorAll('.program-no, .road-no'), function (el, idx) {
      var target = el.textContent.replace(/\s+/g, '');
      if (!/^\d{2}$/.test(target)) return;
      var prev = ('0' + idx).slice(-2);
      var markup = '';
      for (var d = 0; d < 2; d++) {
        markup += '<span class="roll"><span class="roll-track"><span>' + prev.charAt(d) + '</span><span>' + target.charAt(d) + '</span></span></span>';
      }
      el.innerHTML = markup;
    });
    /* null className: the callback does the work, so there is nothing to add */
    onceInView(document.querySelectorAll('.acad-card, .road-stop'), null, 0.3, function (host) {
      var numeral = host.querySelector('.program-no, .road-no');
      if (numeral) setTimeout(function () { numeral.classList.add('is-rolled'); }, 350);
    });
  }

  /* ==================== Changing ends: page transitions ==================== */

  if (!REDUCED) {
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var link = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!link || link.target || link.hasAttribute('download')) return;
      var href = link.getAttribute('href');
      if (!href || href.charAt(0) === '#') return;
      var url;
      try { url = new URL(href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.hash) return; /* in-page anchor */
      e.preventDefault();
      try { sessionStorage.setItem('tbp-nav', '1'); } catch (err) {}
      docEl.classList.add('pt-out');
      setTimeout(function () { location.href = url.href; }, 300);
      /* failsafe: if the navigation never commits (Esc/Stop pressed, offline
         tap), lift the veil and cancel the queued arrival effect */
      setTimeout(function () {
        docEl.classList.remove('pt-out');
        try { sessionStorage.removeItem('tbp-nav'); } catch (err) {}
      }, 2500);
    });
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) {
        docEl.classList.remove('pt-out');
        docEl.classList.remove('pt-in');
      }
    });
  }

  /* ==================== Moments gallery ==================== */

  /* Hide any photo that has not been added yet (and the whole section when it
     has none); develop each print in as it loads */
  var moments = document.querySelector('[data-moments]');
  if (moments) {
    var figures = moments.querySelectorAll('figure');
    /* count only the figures that actually carry a photo, seeded with all of
       them, the placeholder tiles would keep the tally above zero forever and
       the "no photos at all" case could never hide the section */
    var liveCount = 0;
    each(figures, function (figure) { if (figure.querySelector('img')) liveCount++; });
    each(figures, function (figure) {
      var img = figure.querySelector('img');
      if (!img) return;
      var retried = false;
      function fail() {
        if (!retried) {
          /* one cache-busted retry, in case the browser cached a miss from
             before the photo file was added */
          retried = true;
          img.src = img.getAttribute('src').split('?')[0] + '?retry=1';
          return;
        }
        figure.style.display = 'none';
        liveCount--;
        if (liveCount === 0) moments.style.display = 'none';
      }
      function develop() { img.classList.add('is-developed'); }
      img.addEventListener('error', fail);
      img.addEventListener('load', develop);
      if (img.complete && img.naturalWidth === 0) fail();
      else if (img.complete && img.naturalWidth > 0) develop();
    });
  }

  /* ==================== Parallax ==================== */

  /* Layered scroll depth on the green sections. 'top' mode drifts hero-level
     elements relative to page scroll; 'center' mode drifts elements relative
     to their distance from the viewport center. Targets are never .reveal
     elements, so the two transforms cannot fight. */
  if (!REDUCED) {
    var targets = [];
    var addParallax = function (selector, factor, mode, base, cap) {
      each(document.querySelectorAll(selector), function (el) {
        el.style.willChange = 'transform';
        targets.push({ el: el, factor: factor, mode: mode, base: base || '', cap: cap || 0, applied: 0 });
      });
    };
    addParallax('.hero-inner', 0.28, 'top', '', 150);
    addParallax('.hero-court', 0.08, 'top', 'translate(-50%, -50%)', 48);
    addParallax('.page-hero .container', 0.26, 'top', '', 60);
    addParallax('.page-court', 0.06, 'top', 'translate(-50%, -50%)', 40);
    addParallax('.band blockquote', -0.12, 'center', '', 44);
    addParallax('.gallery-grid', 0.09, 'center', '', 48);

    if (targets.length) {
      var ticking = false;
      var applyParallax = function () {
        ticking = false;
        var vh = window.innerHeight;
        for (var i = 0; i < targets.length; i++) {
          var t = targets[i];
          var y;
          if (t.mode === 'top') {
            if (window.scrollY > vh * 1.6) continue; /* long gone off-screen */
            y = window.scrollY * t.factor;
            if (t.cap) y = Math.min(t.cap, y); /* short viewports: never drift past the clip edge */
          } else {
            var rect = t.el.getBoundingClientRect();
            /* subtract what we already applied so the layout position drives it */
            var centerOffset = (rect.top - t.applied + rect.height / 2) - vh / 2;
            y = centerOffset * t.factor;
            if (t.cap) y = Math.max(-t.cap, Math.min(t.cap, y));
          }
          t.applied = y;
          t.el.style.transform = (t.base ? t.base + ' ' : '') + 'translateY(' + y.toFixed(1) + 'px)';
        }
      };
      var queueParallax = function () {
        if (!ticking) { ticking = true; requestAnimationFrame(applyParallax); }
      };
      applyParallax();
      window.addEventListener('scroll', queueParallax, { passive: true });
      window.addEventListener('resize', queueParallax);
    }
  }

  /* ==================== Hero media ==================== */

  /* Background video when assets/video/hero.mp4 exists, otherwise an animated
     shuttlecock rally line drawn on canvas */
  var heroMedia = document.querySelector('[data-hero-media]');
  if (heroMedia) {
    var video = heroMedia.querySelector('[data-hero-video]');
    var canvas = heroMedia.querySelector('[data-rally]');
    if (REDUCED) {
      if (video) video.remove();
      if (canvas) canvas.remove();
    } else {
      var rallyStarted = false;
      var startRally = function () {
        if (rallyStarted || !canvas || heroMedia.classList.contains('has-video')) return;
        rallyStarted = true;
        initRally(canvas, heroMedia);
      };
      var useVideo = function () {
        heroMedia.classList.add('has-video');
        var playing = video.play();
        if (playing && playing.catch) playing.catch(function () {});
      };
      if (video) {
        var source = video.querySelector('source');
        var onFail = function () { video.remove(); startRally(); };
        if (source) source.addEventListener('error', onFail);
        video.addEventListener('error', onFail);
        video.addEventListener('canplay', useVideo);
        if (video.readyState >= 3) useVideo();
        /* if the video hasn't shown up quickly, draw the rally in the meantime */
        setTimeout(startRally, 700);
      } else {
        startRally();
      }
    }
  }

  function initRally(canvas, media) {
    var ctx = canvas.getContext('2d');
    if (!ctx) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0;
    function resize() {
      W = canvas.clientWidth;
      H = canvas.clientHeight;
      canvas.width = Math.max(1, W * dpr);
      canvas.height = Math.max(1, H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    var GOLD = '#C9A649';
    var TRAIL_MS = 1500;
    var trail = [];
    var shot = null;
    var fromLeft = true;
    var pauseUntil = 0;
    var visible = true;
    var rafId = null;
    var io = null;

    function startLoop() {
      if (rafId === null && !media.classList.contains('has-video')) {
        rafId = requestAnimationFrame(frame);
      }
    }
    function stopLoop() {
      if (rafId !== null) { cancelAnimationFrame(rafId); rafId = null; }
    }

    if (HAS_IO) {
      io = new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) startLoop(); else stopLoop();
      });
      io.observe(canvas);
    }

    function newShot(t) {
      var xa = fromLeft ? W * 0.10 : W * 0.90;
      var xb = fromLeft ? W * (0.60 + Math.random() * 0.30) : W * (0.10 + Math.random() * 0.30);
      var ya = H * (0.50 + Math.random() * 0.30);
      var yb = H * (0.50 + Math.random() * 0.30);
      fromLeft = !fromLeft;
      return {
        xa: xa, ya: ya, xb: xb, yb: yb,
        cx: (xa + xb) / 2,
        cy: H * (0.14 + Math.random() * 0.22),
        dur: 1500 + Math.random() * 800,
        start: t
      };
    }

    function frame(t) {
      rafId = null;
      if (media.classList.contains('has-video')) {
        ctx.clearRect(0, 0, W, H); /* video took over, stop drawing for good */
        if (io) { io.disconnect(); io = null; }
        window.removeEventListener('resize', resize);
        return;
      }
      if (!visible) return; /* scrolled off-screen: the IntersectionObserver restarts us */
      rafId = requestAnimationFrame(frame);

      if (!shot && t > pauseUntil) shot = newShot(t);
      if (shot) {
        var k = Math.min(1, (t - shot.start) / shot.dur);
        var inv = 1 - k;
        trail.push({
          x: inv * inv * shot.xa + 2 * inv * k * shot.cx + k * k * shot.xb,
          y: inv * inv * shot.ya + 2 * inv * k * shot.cy + k * k * shot.yb,
          t: t
        });
        if (k === 1) {
          shot = null;
          pauseUntil = t + 280 + Math.random() * 320;
        }
      }
      while (trail.length && t - trail[0].t > TRAIL_MS) trail.shift();

      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 1;
      ctx.lineCap = 'round';
      for (var i = 1; i < trail.length; i++) {
        ctx.globalAlpha = (1 - (t - trail[i].t) / TRAIL_MS) * 0.5;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
      if (shot && trail.length) {
        var head = trail[trail.length - 1];
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = GOLD;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    startLoop();
  }

  /* ==================== Media carousels ==================== */

  each(document.querySelectorAll('[data-carousel]'), function (car) {
    var track = car.querySelector('.car-track');
    var prev = car.querySelector('.car-prev');
    var next = car.querySelector('.car-next');
    if (!track || !prev || !next) return;
    /* aria-disabled (not disabled) so a focused arrow never drops focus to
       <body> when it reaches the end of the track */
    function step(dir, btn) {
      if (btn.getAttribute('aria-disabled') === 'true') return;
      track.scrollBy({
        left: dir * Math.max(260, track.clientWidth * 0.8),
        behavior: REDUCED ? 'auto' : 'smooth'
      });
    }
    prev.addEventListener('click', function () { step(-1, prev); });
    next.addEventListener('click', function () { step(1, next); });
    function sync() {
      /* the snap rest position is the first slide's offset (track padding),
         not zero: measure it instead of assuming */
      var start = track.firstElementChild ? track.firstElementChild.offsetLeft : 0;
      var max = track.scrollWidth - track.clientWidth - 2;
      prev.setAttribute('aria-disabled', track.scrollLeft <= start + 2 ? 'true' : 'false');
      next.setAttribute('aria-disabled', track.scrollLeft >= max ? 'true' : 'false');
    }
    track.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    sync();
  });

  /* ==================== Profile dossier tabs ==================== */

  /* Bio / Achievements / News share one screen on the home panels. The markup
     ships with every pane present, so without JS they simply stack open. */
  each(document.querySelectorAll('[data-tabs]'), function (group) {
    var tabs = [].slice.call(group.querySelectorAll('[role="tab"]'));
    if (tabs.length < 2) return;

    function paneOf(tab) { return document.getElementById(tab.getAttribute('aria-controls')); }

    function select(tab, moveFocus) {
      each(tabs, function (t) {
        var on = t === tab;
        var pane = paneOf(t);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        if (!pane) return;
        pane.hidden = !on;
        pane.classList.toggle('is-active', on);
      });
      if (moveFocus) tab.focus();
    }

    each(tabs, function (tab, i) {
      tab.addEventListener('click', function () { select(tab, false); });
      tab.addEventListener('keydown', function (e) {
        var dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1
          : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
        if (dir) {
          e.preventDefault();
          select(tabs[(i + dir + tabs.length) % tabs.length], true);
        } else if (e.key === 'Home' || e.key === 'End') {
          e.preventDefault();
          select(e.key === 'Home' ? tabs[0] : tabs[tabs.length - 1], true);
        }
      });
    });

    /* The panes are stacked in one grid cell, so the box would otherwise shrink
       to whichever pane is showing and shunt a vertically-centred panel on every
       switch. Hold it open at the tallest pane instead, re-measured on resize. */
    var panes = group.querySelector('.dossier__panes');

    function reserveHeight() {
      if (!panes) return;
      var all = [];
      each(tabs, function (t) { var p = paneOf(t); if (p) all.push(p); });
      if (!all.length) return;

      /* Measure each pane ALONE. The panes share one grid cell and stretch to
         the row, so a pane measured while any sibling is still in flow reports
         the row's height, not its own. Once a min-height has been set,
         that feeds back into the next measurement and the box only ever grows. */
      var was = all.map(function (p) { return p.hidden; });
      var prevMin = panes.style.minHeight;
      panes.style.minHeight = '';

      var tallest = 0;
      for (var i = 0; i < all.length; i++) {
        for (var j = 0; j < all.length; j++) {
          all[j].hidden = j !== i;
          if (j === i) all[j].style.visibility = 'hidden';
        }
        tallest = Math.max(tallest, all[i].offsetHeight);
        all[i].style.visibility = '';
      }
      for (var k = 0; k < all.length; k++) all[k].hidden = was[k];

      /* a zero measurement means the panel is not laid out yet (display:none
         ancestor, zero-width viewport), so keep what we had rather than collapse */
      if (!tallest) { panes.style.minHeight = prevMin; return; }
      var pad = parseFloat(getComputedStyle(panes).paddingTop) || 0;
      panes.style.minHeight = (tallest + pad) + 'px';
    }

    /* Normalise from the markup's declared state rather than assuming index 0 */
    var initial = tabs.filter(function (t) { return t.getAttribute('aria-selected') === 'true'; })[0];
    select(initial || tabs[0], false);
    reserveHeight();

    var remeasure;
    window.addEventListener('resize', function () {
      clearTimeout(remeasure);
      remeasure = setTimeout(reserveHeight, 150);
    });
    /* the display face changes the wrap count, so re-measure once it lands */
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserveHeight);
  });

  /* ==================== Sign-up: Supabase submission ==================== */

  /* DORMANT since booking moved to an outside booking app (now Feather): no page ships [data-signup] any
     more, so this whole block no-ops. Kept, along with the edge function and
     js/supabase-config.js, so putting the form back is a markup-only change. */
  var signupForm = document.querySelector('[data-signup]');
  if (signupForm) {
    var signupStatus = signupForm.querySelector('[data-form-status]');
    var signupButton = signupForm.querySelector('button[type="submit"]');
    var signupThanks = document.getElementById('thanks');

    function setSignupStatus(message) {
      if (!signupStatus) return;
      signupStatus.textContent = message || '';
      signupStatus.hidden = !message;
    }

    function checkedValues(name) {
      var values = [];
      each(signupForm.querySelectorAll('input[name="' + name + '"]:checked'), function (input) {
        values.push(input.value);
      });
      return values;
    }

    signupForm.addEventListener('submit', function (event) {
      event.preventDefault();
      setSignupStatus('');

      if (!signupForm.reportValidity()) return;

      var config = window.TBP_SUPABASE || {};
      var url = String(config.url || '').replace(/\/$/, '');
      var key = String(config.publishableKey || '');
      var isConfigured = url.indexOf('YOUR_PROJECT_REF') === -1 &&
        key && key !== 'YOUR_SUPABASE_PUBLISHABLE_KEY';

      if (!isConfigured) {
        setSignupStatus('Registration is not configured yet. Please email us for help.');
        return;
      }

      var ageInput = signupForm.elements.age;
      var ageValue = ageInput ? String(ageInput.value).trim() : '';
      var payload = {
        first_name: signupForm.elements.first_name.value,
        last_name: signupForm.elements.last_name.value,
        email: signupForm.elements.email.value,
        phone: signupForm.elements.phone.value,
        player_first_name: signupForm.elements.player_first_name.value,
        player_last_name: signupForm.elements.player_last_name.value,
        age: ageValue ? Number(ageValue) : null,
        programs: checkedValues('programs'),
        locations: checkedValues('locations'),
        message: signupForm.elements.message.value,
        website: signupForm.elements.website.value
      };

      if (signupButton) {
        signupButton.disabled = true;
        signupButton.textContent = 'Sending…';
      }
      signupForm.setAttribute('aria-busy', 'true');

      fetch(url + '/functions/v1/submit-registration', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': key
        },
        body: JSON.stringify(payload)
      }).then(function (response) {
        return response.json().catch(function () { return {}; }).then(function (body) {
          if (!response.ok || !body.ok) {
            throw new Error(body.error || 'Registration could not be sent. Please try again.');
          }
          return body;
        });
      }).then(function () {
        signupForm.reset();
        signupForm.classList.add('is-sent');
        if (signupThanks) {
          signupThanks.classList.add('is-shown');
          signupThanks.setAttribute('tabindex', '-1');
          try { signupThanks.focus({ preventScroll: true }); } catch (err) { signupThanks.focus(); }
          signupThanks.scrollIntoView({ behavior: REDUCED ? 'auto' : 'smooth', block: 'center' });
        }
      }).catch(function (error) {
        setSignupStatus(error && error.message ? error.message : 'Registration could not be sent. Please try again.');
      }).then(function () {
        signupForm.removeAttribute('aria-busy');
        if (signupButton) {
          signupButton.disabled = false;
          signupButton.textContent = 'Register Now';
        }
      });
    });
  }

  /* Footer year */
  var year = document.querySelector('[data-year]');
  if (year) year.textContent = String(new Date().getFullYear());

  /* Tells the inline head script that main.js ran to completion. Set LAST on
     purpose: set at the top, a throw anywhere below would still leave the flag
     true, and the 2.5s backstop would keep the entrance hold armed on a page
     whose reveal code never ran: i.e. a permanently blank page. */
  window.__tbp = true;
})();

/* ---------- Location picker (signup.html) ----------
   ?go=trial or ?go=buy (from the home hero and the program pages) changes the
   heading and fills in that button on every card. "Find my closest location"
   asks the browser for the visitor's position and moves the nearest card first.
   Nothing is sent anywhere: the distance is worked out on the visitor's device. */
(function () {
  var list = document.querySelector('[data-venues]');
  if (!list) return;
  var go = new URLSearchParams(location.search).get('go');
  var title = document.querySelector('[data-go-title]');
  var lede = document.querySelector('[data-go-lede]');
  if (go === 'trial' || go === 'buy') {
    if (title) title.innerHTML = go === 'trial' ? 'Get a trial <em>class.</em>' : 'Buy <em>classes.</em>';
    if (lede) lede.textContent = 'Which location suits you? Pick the closest one.';
    list.querySelectorAll('[data-go="' + go + '"]').forEach(function (a) { a.classList.add('is-primary'); });
  }
  var status = document.querySelector('[data-near-status]');
  var cards = function () { return Array.prototype.slice.call(list.children); };
  /* Rough centre point of each postal-code area (first three characters) in
     and around the west GTA. The lookup measures the distance from that point
     to each location, the same way "use my current location" does. */
  var FSA = {
    L6P:[43.785,-79.670], L6R:[43.755,-79.745], L6S:[43.737,-79.715], L6T:[43.715,-79.705],
    L6V:[43.700,-79.770], L6W:[43.678,-79.735], L6X:[43.675,-79.795], L6Y:[43.660,-79.745],
    L6Z:[43.735,-79.800], L7A:[43.715,-79.840], L7C:[43.800,-79.850], L7E:[43.875,-79.735],
    L7K:[43.880,-79.900], L9W:[43.920,-80.100], L7G:[43.650,-79.920], L7J:[43.630,-80.040],
    L6A:[43.855,-79.510], L4H:[43.815,-79.570], L4L:[43.785,-79.590], L4K:[43.800,-79.505],
    L4J:[43.810,-79.450], L4T:[43.705,-79.635], L4V:[43.690,-79.625], L4W:[43.640,-79.615],
    L4X:[43.610,-79.590], L4Y:[43.600,-79.600], L4Z:[43.615,-79.660], L5A:[43.595,-79.620],
    L5B:[43.585,-79.640], L5C:[43.560,-79.660], L5E:[43.580,-79.560], L5G:[43.555,-79.590],
    L5H:[43.530,-79.620], L5J:[43.510,-79.635], L5K:[43.530,-79.665], L5L:[43.540,-79.700],
    L5M:[43.570,-79.735], L5N:[43.595,-79.760], L5P:[43.680,-79.610], L5R:[43.620,-79.690],
    L5S:[43.650,-79.690], L5T:[43.650,-79.650], L5V:[43.595,-79.700], L5W:[43.630,-79.730],
    L6H:[43.465,-79.690], L6J:[43.455,-79.670], L6K:[43.440,-79.690], L6L:[43.420,-79.720],
    L6M:[43.430,-79.740], L9T:[43.515,-79.880], L9E:[43.500,-79.950], L7L:[43.380,-79.750],
    L7M:[43.380,-79.820], L7N:[43.340,-79.800], L7P:[43.360,-79.830], L7R:[43.330,-79.800],
    L7S:[43.320,-79.800], L7T:[43.320,-79.860],
    M9V:[43.740,-79.590], M9W:[43.710,-79.590], M9R:[43.690,-79.555], M9C:[43.645,-79.575],
    M9B:[43.650,-79.550], M8W:[43.600,-79.540], M8V:[43.605,-79.500], M8Z:[43.630,-79.520],
    M9A:[43.670,-79.530], M9P:[43.700,-79.530], M9M:[43.730,-79.540], M9L:[43.760,-79.550],
    M9N:[43.705,-79.515], M6M:[43.690,-79.480], M3N:[43.760,-79.520], M3L:[43.740,-79.510],
    M3M:[43.730,-79.500], M3J:[43.765,-79.490], M6L:[43.715,-79.490], M6N:[43.675,-79.485]
  };
  function km(a, b, c, d) {
    var r = Math.PI / 180, x = (c - a) * r, y = (d - b) * r;
    var h = Math.sin(x / 2) * Math.sin(x / 2) + Math.cos(a * r) * Math.cos(c * r) * Math.sin(y / 2) * Math.sin(y / 2);
    return 12742 * Math.asin(Math.sqrt(h));
  }
  function nearest(lat, lng) {
    var all = cards();
    all.forEach(function (c) { c.dataset.km = km(lat, lng, parseFloat(c.dataset.lat), parseFloat(c.dataset.lng)); });
    all.sort(function (a, b) { return a.dataset.km - b.dataset.km; });
    return all;
  }
  function show(order, how) {
    var all = cards();
    all.forEach(function (c) { c.classList.remove('is-closest'); });
    order.forEach(function (c) { list.appendChild(c); });
    var first = order[0];
    first.classList.add('is-closest');
    var name = first.querySelector('h3').textContent;
    var msg = name + ' is closest to you' + how + '.';
    if (!first.dataset.online) {
      var next = order.filter(function (c) { return c.dataset.online; })[0];
      msg += ' Online booking there opens soon, so text us, or book now at ' + next.querySelector('h3').textContent + '.';
    }
    status.textContent = msg;
    first.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  var form = document.querySelector('[data-near-form]');
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var raw = (document.querySelector('[data-near-input]').value || '').toUpperCase();
    var m = raw.match(/[A-Z]\d[A-Z]/);
    var fsa = m ? m[0] : '';
    var pt = FSA[fsa] || (fsa.charAt(0) === 'M' ? [43.700, -79.420] : null);
    if (!pt) { status.textContent = fsa ? 'We could not place ' + fsa + '. Pick the location nearest you below.' : 'Type your postal code, like L6P 2B6.'; return; }
    show(nearest(pt[0], pt[1]), ' (' + fsa + ')');
  });
  var btn = document.querySelector('[data-near]');
  if (!btn || !('geolocation' in navigator)) return;
  btn.hidden = false;
  btn.addEventListener('click', function () {
    status.textContent = 'Finding you…';
    navigator.geolocation.getCurrentPosition(function (pos) {
      show(nearest(pos.coords.latitude, pos.coords.longitude), '');
    }, function () {
      status.textContent = 'We could not get your location. Type your postal code instead.';
    }, { timeout: 10000, maximumAge: 600000 });
  });
})();

/* ---------- Journal posts (js/posts.js) ----------
   Fills every [data-posts] box. data-posts-limit shows only the newest few,
   as short cards that link to the full post on journal.html. */
(function () {
  var posts = window.TBP_POSTS || [];
  var boxes = document.querySelectorAll('[data-posts]');
  if (!boxes.length) return;
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function niceDate(s) {
    var p = s.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2]);
    return d.toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' });
  }
  boxes.forEach(function (box) {
    var limit = parseInt(box.getAttribute('data-posts-limit'), 10);
    var short = !!limit;
    var list = short ? posts.slice(0, limit) : posts;
    if (!list.length) {
      var empty = el('p', 'posts-empty', 'The first post is on its way.');
      box.appendChild(empty);
      return;
    }
    list.forEach(function (post) {
      var a = el('article', 'post' + (short ? ' post--card' : ''));
      if (!short) a.id = post.id;
      var meta = el('p', 'post-date');
      meta.textContent = niceDate(post.date) + (post.tag ? ' \u00b7 ' + post.tag : '');
      a.appendChild(meta);
      a.appendChild(el(short ? 'h3' : 'h2', 'post-title', post.title));
      if (short) {
        a.appendChild(el('p', null, post.summary));
        var more = el('a', 'post-more', 'Read more');
        more.href = 'journal.html#' + post.id;
        a.appendChild(more);
      } else {
        (post.body || [post.summary]).forEach(function (para) { a.appendChild(el('p', null, para)); });
        if (post.facts) {
          var dl = el('dl', 'post-facts');
          post.facts.forEach(function (f) { var d = el('div'); d.appendChild(el('dt', null, f[0])); d.appendChild(el('dd', null, f[1])); dl.appendChild(d); });
          a.appendChild(dl);
        }
        if (post.link) { var l = el('a', 'btn btn--green post-btn', post.link.label); l.href = post.link.href; a.appendChild(l); }
      }
      box.appendChild(a);
    });
  });
})();

/* ---------- Winter Clash pop-up (temporary) ----------
   Shows once per visit on every page except the Winter Clash page itself and the
   booking page, and switches itself off for good after the tournament
   (end of Sunday, Jan 31, 2027, Toronto time). To remove it sooner, delete this block. */
(function () {
  var ENDS = Date.UTC(2027, 1, 1, 5, 0, 0); // Feb 1, 2027 00:00 in Toronto
  if (Date.now() >= ENDS) return;
  var path = location.pathname;
  if (/winterclash|signup/.test(path)) return;
  try { if (sessionStorage.getItem('wc-popup-seen')) return; } catch (e) {}
  var box = document.createElement('div');
  box.className = 'wc-pop';
  box.setAttribute('role', 'dialog');
  box.setAttribute('aria-modal', 'true');
  box.setAttribute('aria-labelledby', 'wc-pop-title');
  box.innerHTML =
    '<div class="wc-pop__card">' +
      '<button class="wc-pop__x" type="button" aria-label="Close">&times;</button>' +
      '<p class="wc-pop__eyebrow">Tournament</p>' +
      '<h2 id="wc-pop-title">Winter Clash <em>2027</em></h2>' +
      '<p class="wc-pop__when">January 30 and 31 &middot; BNM, Etobicoke</p>' +
      '<p>Junior singles and doubles with a group stage, playoffs, medals and cash prizes.</p>' +
      '<div class="wc-pop__actions">' +
        '<a class="btn btn--gold" href="winterclash/">See the tournament</a>' +
        '<button class="wc-pop__later" type="button">Not now</button>' +
      '</div>' +
    '</div>';
  function close() {
    box.classList.remove('is-open');
    document.removeEventListener('keydown', onKey);
    setTimeout(function () { box.remove(); }, 300);
    if (last && last.focus) last.focus();
  }
  function onKey(e) { if (e.key === 'Escape') close(); }
  var last = null;
  box.addEventListener('click', function (e) { if (e.target === box) close(); });
  box.querySelector('.wc-pop__x').addEventListener('click', close);
  box.querySelector('.wc-pop__later').addEventListener('click', close);
  setTimeout(function () {
    try { sessionStorage.setItem('wc-popup-seen', '1'); } catch (e) {}
    last = document.activeElement;
    document.body.appendChild(box);
    requestAnimationFrame(function () { box.classList.add('is-open'); });
    document.addEventListener('keydown', onKey);
    box.querySelector('.btn').focus({ preventScroll: true });
  }, 2500);
})();

/* ---------- "Which program fits" enquiry (signup.html) ----------
   No server: on send, opens a text or an email to TBP with the answers
   filled in. "Where?", level and how often show only if they trained before. */
(function () {
  var form = document.querySelector('[data-enquiry]');
  if (!form) return;
  var status = form.querySelector('[data-enquiry-status]');
  var extra = form.querySelectorAll('[data-if-trained]');
  function syncTrained() {
    var yes = form.elements.trained.value === 'Yes';
    Array.prototype.forEach.call(extra, function (el) { el.hidden = !yes; });
  }
  Array.prototype.forEach.call(form.querySelectorAll('input[name="trained"]'), function (r) { r.addEventListener('change', syncTrained); });
  syncTrained();
  var how = 'text';
  Array.prototype.forEach.call(form.querySelectorAll('button[type="submit"]'), function (b) {
    b.addEventListener('click', function () { how = b.value; });
  });
  form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var f = form.elements;
    var v = function (name) { return (f[name] && f[name].value || '').trim(); };
    if (!v('parent')) { status.textContent = 'Add your name so we know who to reply to.'; f.parent.focus(); return; }
    status.textContent = '';
    var lines = ['New player enquiry from the website', '',
      'Parent: ' + v('parent')];
    if (v('phone')) lines.push('Phone: ' + v('phone'));
    if (v('player')) lines.push('Player: ' + v('player'));
    if (v('age')) lines.push('Age: ' + v('age'));
    if (v('location')) lines.push('Nearest location: ' + v('location'));
    var trained = form.elements.trained.value;
    if (trained) lines.push('Trained before: ' + trained);
    if (trained === 'Yes') {
      if (v('club')) lines.push('Where: ' + v('club'));
      if (v('level')) lines.push('Highest level played: ' + v('level'));
      if (v('often')) lines.push('How often: ' + v('often'));
    }
    if (v('goals')) lines.push('Goals: ' + v('goals'));
    var body = encodeURIComponent(lines.join('\n'));
    if (how === 'email') {
      location.href = 'mailto:thebadmintonproject@gmail.com?subject=' + encodeURIComponent('Which program fits? ' + (v('player') || v('parent'))) + '&body=' + body;
    } else {
      location.href = 'sms:+18556476875?&body=' + body;
    }
    status.textContent = 'Your answers are ready in your ' + (how === 'email' ? 'email' : 'messages') + '. Press Send there and a coach will get back to you.';
  });
})();
