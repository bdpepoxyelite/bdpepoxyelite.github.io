/* BDP Epoxy Elite — progressive enhancements. Everything works without JS;
   this file adds the video banner, slider dragging, nav, lightbox and forms. */
(function () {
  'use strict';
  var doc = document.documentElement;
  doc.classList.remove('no-js');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Header: shadow on scroll + mobile nav ---------- */
  var header = document.querySelector('.site-header');
  var onScroll = function () { if (header) header.classList.toggle('scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  var toggle = document.querySelector('.nav-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var open = document.body.classList.toggle('nav-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  }
  // Only one dropdown open at a time; close on outside click / Escape
  var drops = Array.prototype.slice.call(document.querySelectorAll('.main-nav details'));
  drops.forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) drops.forEach(function (o) { if (o !== d) o.open = false; });
    });
  });
  document.addEventListener('click', function (e) {
    drops.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false; });
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      drops.forEach(function (d) { d.open = false; });
      document.body.classList.remove('nav-open');
      if (toggle) toggle.setAttribute('aria-expanded', 'false');
    }
  });

  /* ---------- Hero video: loads after the page, picks wide/tall cut ---------- */
  var video = document.querySelector('.hero-video');
  var vToggle = document.querySelector('.video-toggle');
  if (video) {
    var conn = navigator.connection || {};
    var saveData = conn.saveData;
    // Phones get the native-resolution vertical cut; big/high-DPI screens get 1080p; everything else 720p.
    var pickSrc = function () {
      if (window.matchMedia('(max-aspect-ratio: 4/5)').matches) return video.dataset.srcTall;
      var px = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2);
      var slow = /(^|-)2g$|3g/.test(conn.effectiveType || '');
      return (px >= 1500 && !slow && video.dataset.srcHd) ? video.dataset.srcHd : video.dataset.srcWide;
    };
    var start = function () {
      if (reduceMotion || saveData) { if (vToggle) vToggle.hidden = true; return; }
      video.src = pickSrc();
      video.muted = true;
      var p = video.play();
      if (p && p.then) p.then(function () { video.classList.add('is-playing'); }).catch(function () {});
      video.addEventListener('playing', function () { video.classList.add('is-playing'); });
    };
    if (document.readyState === 'complete') setTimeout(start, 300);
    else window.addEventListener('load', function () { setTimeout(start, 300); });

    // swap between the wide and tall cut if the screen rotates / resizes
    var rt;
    window.addEventListener('resize', function () {
      clearTimeout(rt);
      rt = setTimeout(function () {
        if (!video.src) return;
        var want = pickSrc();
        var isTall = function (s) { return s.indexOf('tall') !== -1; };
        // only swap on an orientation change (wide <-> tall), not for small resizes
        if (isTall(want) !== isTall(video.src)) { video.classList.remove('is-playing'); video.src = want; video.play().catch(function () {}); }
      }, 400);
    });

    // pause when scrolled away (saves battery / CPU)
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!video.src || video.dataset.userPaused) return;
          if (en.isIntersecting) video.play().catch(function () {}); else video.pause();
        });
      }, { threshold: 0.1 }).observe(video);
    }
    if (vToggle) {
      vToggle.addEventListener('click', function () {
        if (video.paused) { video.dataset.userPaused = ''; delete video.dataset.userPaused; video.play(); vToggle.setAttribute('aria-label', 'Pause background video'); vToggle.innerHTML = vToggle.dataset.pause; }
        else { video.dataset.userPaused = '1'; video.pause(); vToggle.setAttribute('aria-label', 'Play background video'); vToggle.innerHTML = vToggle.dataset.play; }
      });
    }
  }

  /* ---------- Before / after slider ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.ba'), function (ba) {
    var range = ba.querySelector('input[type="range"]');
    var set = function (v) {
      v = Math.max(0, Math.min(100, v));
      ba.style.setProperty('--pos', v + '%');
      if (range) { range.value = v; range.setAttribute('aria-valuetext', Math.round(v) + '% before'); }
      var lb = ba.querySelector('.ba-label.before'), la = ba.querySelector('.ba-label.after');
      if (lb) lb.style.opacity = v < 12 ? 0 : 1;
      if (la) la.style.opacity = v > 88 ? 0 : 1;
    };
    // One source of truth for mouse/touch: the pointer's exact x position, applied once per frame.
    // (The range input ignores the pointer via CSS and only handles keyboard / screen readers, so the
    // browser's native range dragging can't fight this and cause the handle to rubber-band.)
    // The slider stays exactly where the visitor releases it (no snap-back).
    var dragging = false, touched = false, rect = null, pendingX = null, raf = 0;
    var apply = function () {
      raf = 0;
      if (pendingX === null || !rect) return;
      set(((pendingX - rect.left) / rect.width) * 100);
      pendingX = null;
    };
    var queue = function (x) { pendingX = x; if (!raf) raf = requestAnimationFrame(apply); };
    if (range) {
      range.addEventListener('input', function () { touched = true; set(parseFloat(range.value)); });
      range.addEventListener('keydown', function () { touched = true; });
    }
    ba.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) return;       // left button / touch / pen only
      e.preventDefault();                                          // no native image drag or text selection
      touched = true; dragging = true;
      rect = ba.getBoundingClientRect();
      try { ba.setPointerCapture(e.pointerId); } catch (_) {}
      if (range) range.focus({ preventScroll: true });             // arrow keys keep working after a click
      queue(e.clientX);
    });
    ba.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      e.preventDefault();
      queue(e.clientX);
    });
    var end = function () {
      if (!dragging) return;
      dragging = false;
      if (pendingX !== null) { if (raf) cancelAnimationFrame(raf); apply(); }   // land exactly where released
    };
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { ba.addEventListener(t, end); });
    ba.addEventListener('dragstart', function (e) { e.preventDefault(); });
    set(50);
    // One-time "peek" animation the first time the slider scrolls into view
    if (!reduceMotion && 'IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return; io.disconnect();
        var t0 = null, seq = [50, 22, 78, 50];
        var step = function (ts) {
          if (!t0) t0 = ts; var p = Math.min(1, (ts - t0) / 2200);
          var seg = Math.min(2, Math.floor(p * 3)), lp = (p * 3) - seg;
          var ease = lp < .5 ? 2 * lp * lp : 1 - Math.pow(-2 * lp + 2, 2) / 2;
          if (touched) return;               // visitor took over: stop the intro sweep for good
          set(seq[seg] + (seq[seg + 1] - seq[seg]) * ease);
          if (p < 1) requestAnimationFrame(step);
        };
        setTimeout(function () { if (!touched) requestAnimationFrame(step); }, 400);
      }, { threshold: 0.6 });
      io.observe(ba);
    }
  });

  /* ---------- Rotating review bar: duplicate cards for a seamless loop ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.review-bar'), function (bar) {
    var track = bar.querySelector('.review-track');
    if (!track || reduceMotion) return;
    var cards = Array.prototype.slice.call(track.children);
    // make sure one "set" is wider than the viewport, then duplicate it
    var setCount = Math.max(1, Math.ceil((window.innerWidth * 1.2) / (cards.length * 440)));
    for (var s = 1; s < setCount; s++) cards.forEach(function (c) { track.appendChild(c.cloneNode(true)); });
    Array.prototype.slice.call(track.children).forEach(function (c) {
      var clone = c.cloneNode(true); clone.setAttribute('aria-hidden', 'true'); track.appendChild(clone);
    });
    track.style.setProperty('--dur', (cards.length * setCount * 11) + 's');
    var btn = bar.parentNode.querySelector('.pause-btn');
    if (btn) btn.addEventListener('click', function () {
      var paused = bar.classList.toggle('paused');
      btn.setAttribute('aria-pressed', paused ? 'true' : 'false');
      btn.querySelector('span').textContent = paused ? 'Play reviews' : 'Pause reviews';
    });
  });

  /* ---------- Map: load the Google embed only on click (privacy + speed) ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.map-load'), function (b) {
    b.addEventListener('click', function () {
      var f = document.createElement('iframe');
      f.src = b.dataset.src; f.title = 'BDP Epoxy Elite service area map'; f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
      b.replaceWith(f);
    });
  });

  /* ---------- Gallery lightbox ---------- */
  var lb = document.querySelector('.lightbox');
  if (lb && typeof lb.showModal === 'function') {
    var items = Array.prototype.slice.call(document.querySelectorAll('[data-lightbox]'));
    var idx = 0, img = lb.querySelector('img'), cap = lb.querySelector('p');
    var show = function (i) {
      idx = (i + items.length) % items.length; var it = items[idx];
      img.src = it.dataset.full; img.alt = it.querySelector('img').alt; cap.textContent = it.dataset.caption || '';
    };
    items.forEach(function (it, i) { it.addEventListener('click', function () { show(i); lb.showModal(); }); });
    lb.querySelector('.lb-close').addEventListener('click', function () { lb.close(); });
    lb.querySelector('.lb-prev').addEventListener('click', function () { show(idx - 1); });
    lb.querySelector('.lb-next').addEventListener('click', function () { show(idx + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft') show(idx - 1); if (e.key === 'ArrowRight') show(idx + 1); });
  }

  /* ---------- Forms (Formspree): submit in place, never lose a lead silently ---------- */
  var FAIL_MSG = 'Sorry, your message didn’t go through. Please call or text <a href="tel:17868074541">(786) 807-4541</a>.';
  Array.prototype.forEach.call(document.querySelectorAll('form[data-ajax]'), function (form) {
    form.addEventListener('submit', function (e) {
      if (!window.fetch) return;            // old browsers: normal POST to Formspree's thank-you page
      e.preventDefault();
      var status = form.querySelector('.form-status');
      // Form ID not configured yet: don't send anywhere, point the visitor to the phone instead
      if (form.action.indexOf('YOUR_FORM_ID') !== -1) {
        status.className = 'form-status err'; status.innerHTML = FAIL_MSG; return;
      }
      var btn = form.querySelector('button[type="submit"]');
      var label = btn.textContent; btn.disabled = true; btn.textContent = 'Sending…';
      var data = new FormData(form);
      data.append('page', location.pathname);   // which page the lead came from
      fetch(form.action, { method: 'POST', body: data, headers: { Accept: 'application/json' } })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok) throw new Error((j.errors && j.errors.map(function (x) { return x.message; }).join(' ')) || r.status);
            form.reset(); status.className = 'form-status ok';
            status.textContent = 'Thanks! Your message was sent. We’ll get back to you shortly.';
          });
        })
        .catch(function (err) {
          if (window.console) console.warn('Form error:', err && err.message);
          status.className = 'form-status err'; status.innerHTML = FAIL_MSG;
        })
        .finally(function () { btn.disabled = false; btn.textContent = label; });
    });
  });

  /* ---------- Reveal on scroll ---------- */
  var rev = document.querySelectorAll('.reveal');
  if (!reduceMotion && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); ro.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    Array.prototype.forEach.call(rev, function (el) { ro.observe(el); });
  } else {
    Array.prototype.forEach.call(rev, function (el) { el.classList.add('in'); });
  }
})();
