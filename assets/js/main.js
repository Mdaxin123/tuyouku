/* ==========================================================================
   TUYOUKU · 涂优库 — Motion & interaction layer
   Vanilla JS, no dependencies. Every motion respects prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var fine = !!(window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches);
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };

  /* ------------------------------------------------------------------
     1. Scroll reveals — 缓进 / 缓出
     Elements enter with a soft fade + rise; when they leave the viewport
     they fade out gently toward the direction they exited.
  ------------------------------------------------------------------ */
  /* article prose: auto-mark direct children for reveal */
  $$('.prose > *').forEach(function (el) {
    if (!el.hasAttribute('data-reveal')) el.setAttribute('data-reveal', 'up');
  });

  var revealEls = $$('[data-reveal]');
  revealEls.forEach(function (el) {
    if (el.dataset.delay) el.style.setProperty('--d', el.dataset.delay);
  });
  function markIn(el) {
    el.classList.remove('is-out');
    el.classList.add('is-in');
  }
  if (!reduced && 'IntersectionObserver' in window) {
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        var el = entry.target;
        if (entry.isIntersecting) {
          if (el.dataset.reveal === 'mask' || entry.intersectionRatio >= 0.05) markIn(el);
        } else if (el.classList.contains('is-in')) {
          var r = el.getBoundingClientRect();
          el.classList.remove('is-in');
          el.style.setProperty('--outdir', r.top < 0 ? '-1' : '1');
          el.classList.add('is-out');
        }
      });
    }, { threshold: [0, 0.05, 0.2], rootMargin: '0px 0px -4% 0px' });
    revealEls.forEach(function (el) { revealIO.observe(el); });
    // Fallback: some embedded WebViews never fire the observer; reveal in-viewport elements shortly after setup.
    setTimeout(function () {
      revealEls.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) markIn(el);
      });
    }, 1200);
  } else {
    revealEls.forEach(markIn);
  }

  /* ------------------------------------------------------------------
     2. Header · scroll progress · autohide
  ------------------------------------------------------------------ */
  var head = $('[data-head]');
  var bar = $('.scroll-progress i');
  var lastY = window.scrollY;
  var lastScroll = window.scrollY;

  function onScroll() {
    var y = window.scrollY;
    var docH = root.scrollHeight - window.innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (docH > 0 ? clamp(y / docH, 0, 1) : 0).toFixed(4) + ')';
    if (head) {
      head.classList.toggle('is-scrolled', y > 16);
      var menuOpen = doc.body.classList.contains('menu-open');
      if (!menuOpen) {
        if (y > 280 && y > lastY + 4) {
          head.classList.add('is-hidden');
          doc.body.classList.add('head-hidden');
        } else if (y < lastY - 4 || y < 140) {
          head.classList.remove('is-hidden');
          doc.body.classList.remove('head-hidden');
        }
      }
    }
    lastY = y;
    lastScroll = y;
  }

  /* ------------------------------------------------------------------
     3. Mobile menu
  ------------------------------------------------------------------ */
  var menuBtn = $('.menu-toggle');
  var mobileMenu = $('#mobileMenu');
  function setMenu(open) {
    if (!menuBtn || !mobileMenu) return;
    menuBtn.setAttribute('aria-expanded', String(open));
    mobileMenu.classList.toggle('is-open', open);
    mobileMenu.setAttribute('aria-hidden', String(!open));
    doc.body.classList.toggle('menu-open', open);
    if (open && head) { head.classList.remove('is-hidden'); doc.body.classList.remove('head-hidden'); }
  }
  if (menuBtn && mobileMenu) {
    menuBtn.addEventListener('click', function () {
      setMenu(!mobileMenu.classList.contains('is-open'));
    });
    $$('a', mobileMenu).forEach(function (a) {
      a.addEventListener('click', function () { setMenu(false); });
    });
  }

  /* ------------------------------------------------------------------
     4. Page transition veil
  ------------------------------------------------------------------ */
  var veil = $('.veil');
  var leaving = false;
  if (veil && !reduced) {
    doc.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (!a) return;
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download')) return;
      var href = a.getAttribute('href');
      if (!href || href.charAt(0) === '#' || /^(mailto:|tel:|javascript:)/i.test(href)) return;
      var url;
      try { url = new URL(a.href, location.href); } catch (err) { return; }
      if (url.origin !== location.origin) return;
      if (url.pathname === location.pathname && url.search === location.search) return;
      if (!/\.html?$/i.test(url.pathname) && !/\/$/.test(url.pathname)) return;
      e.preventDefault();
      if (leaving) return;
      leaving = true;
      veil.classList.add('is-on');
      window.setTimeout(function () { window.location.href = a.href; }, 480);
    });
  }
  window.addEventListener('pageshow', function () {
    leaving = false;
    if (veil) veil.classList.remove('is-on');
    doc.body.classList.remove('menu-open');
    setMenu(false);
  });

  /* ------------------------------------------------------------------
     5. Parallax + hero scroll response (lerped for a fluid feel)
  ------------------------------------------------------------------ */
  var parallaxImgs = $$('[data-parallax]');
  var heroVisual = $('[data-hero-visual]');
  var heroCopy = $('[data-hero-copy]');
  var smoothY = window.scrollY;

  function frame() {
    smoothY = lerp(smoothY, lastScroll, 0.12);
    if (Math.abs(smoothY - lastScroll) < 0.05) smoothY = lastScroll;
    if (!reduced) {
      var vh = window.innerHeight;
      for (var i = 0; i < parallaxImgs.length; i++) {
        var img = parallaxImgs[i];
        var host = img.parentElement;
        if (!host) continue;
        var r = host.getBoundingClientRect();
        if (r.bottom < -160 || r.top > vh + 160) continue;
        var mid = r.top + r.height / 2 - vh / 2;
        var speed = parseFloat(img.dataset.parallax) || 0.06;
        var max = r.height * (parseFloat(img.dataset.parallaxMax) || 0.055);
        img.style.setProperty('--py', clamp(-mid * speed, -max, max).toFixed(2) + 'px');
      }
      if (heroCopy || heroVisual) {
        var sy = smoothY;
        var p = clamp(sy / (vh * 0.95), 0, 1.25);
        if (heroCopy) {
          heroCopy.style.transform = 'translate3d(0,' + (sy * 0.14).toFixed(2) + 'px,0)';
          heroCopy.style.opacity = String(clamp(1 - p * 1.2, 0, 1).toFixed(3));
        }
        if (heroVisual) {
          heroVisual.style.transform = 'translate3d(0,' + (sy * 0.06).toFixed(2) + 'px,0)';
        }
      }
    }
    window.requestAnimationFrame(frame);
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  onScroll();
  if (!reduced) window.requestAnimationFrame(frame);

  /* ------------------------------------------------------------------
     6. Number counters
  ------------------------------------------------------------------ */
  function animateCount(el) {
    var target = parseFloat(el.dataset.count) || 0;
    var from = parseFloat(el.dataset.from || '0');
    var dur = 2000;
    var t0 = performance.now();
    function step(now) {
      var t = clamp((now - t0) / dur, 0, 1);
      var eased = 1 - Math.pow(1 - t, 4);
      el.textContent = String(Math.round(from + (target - from) * eased));
      if (t < 1) window.requestAnimationFrame(step);
      else el.textContent = String(target);
    }
    window.requestAnimationFrame(step);
  }
  var counters = $$('[data-count]');
  if (counters.length && !reduced && 'IntersectionObserver' in window) {
    var countIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { animateCount(en.target); countIO.unobserve(en.target); }
      });
    }, { threshold: 0.45 });
    counters.forEach(function (el) { countIO.observe(el); });
  }

  /* ------------------------------------------------------------------
     7. Accordions
  ------------------------------------------------------------------ */
  $$('[data-accordion]').forEach(function (acc) {
    var items = $$('.acc-item', acc);
    var single = acc.dataset.accordion !== 'multi';
    items.forEach(function (item) {
      var btn = $('.acc-head', item);
      if (!btn) return;
      btn.addEventListener('click', function () {
        var isOpen = item.classList.contains('is-open');
        if (single) {
          items.forEach(function (it) {
            if (it !== item) {
              it.classList.remove('is-open');
              var h = $('.acc-head', it);
              if (h) h.setAttribute('aria-expanded', 'false');
            }
          });
        }
        item.classList.toggle('is-open', !isOpen);
        btn.setAttribute('aria-expanded', String(!isOpen));
      });
    });
  });

  /* ------------------------------------------------------------------
     8. Application scenario picker (home)
  ------------------------------------------------------------------ */
  $$('[data-apps]').forEach(function (picker) {
    var btns = $$('.app-btn', picker);
    var panels = $$('.app-panel', picker);
    function activate(i) {
      btns.forEach(function (b, idx) {
        var on = idx === i;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
        b.tabIndex = on ? 0 : -1;
      });
      panels.forEach(function (p, idx) { p.classList.toggle('is-active', idx === i); });
    }
    btns.forEach(function (b, i) {
      b.tabIndex = b.classList.contains('is-active') ? 0 : -1;
      b.addEventListener('click', function () { activate(i); });
      b.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') n = (i + 1) % btns.length;
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') n = (i - 1 + btns.length) % btns.length;
        if (n !== null) { e.preventDefault(); btns[n].focus(); activate(n); }
      });
      if (fine) b.addEventListener('mouseenter', function () { activate(i); });
    });
  });

  /* ------------------------------------------------------------------
     8c. News / insights tabs
  ------------------------------------------------------------------ */
  $$('[data-news-tabs]').forEach(function (box) {
    var btns = $$('.news-btn', box);
    var panels = $$('[data-news-panel]', box);
    function activate(i) {
      btns.forEach(function (b, idx) {
        var on = idx === i;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-selected', String(on));
      });
      panels.forEach(function (p, idx) { p.classList.toggle('is-active', idx === i); });
    }
    btns.forEach(function (b, i) {
      b.addEventListener('click', function () { activate(i); });
    });
  });

  /* ------------------------------------------------------------------
     8b. Hero milestone timeline (home)
  ------------------------------------------------------------------ */
  $$('[data-hero-tl]').forEach(function (tl) {
    var nodes = $$('[data-htl-node]', tl);
    var panels = $$('[data-htl-panel]', tl);
    var prev = $('[data-htl-prev]', tl);
    var next = $('[data-htl-next]', tl);
    var idx = 0;
    function activate(n) {
      idx = (n + nodes.length) % nodes.length;
      nodes.forEach(function (b, i2) { b.classList.toggle('is-active', i2 === idx); });
      panels.forEach(function (p, i2) { p.classList.toggle('is-active', i2 === idx); });
    }
    nodes.forEach(function (b, i2) {
      b.addEventListener('click', function () { activate(i2); });
    });
    if (prev) prev.addEventListener('click', function () { activate(idx - 1); });
    if (next) next.addEventListener('click', function () { activate(idx + 1); });
  });

  /* ------------------------------------------------------------------
     9. Product filters
  ------------------------------------------------------------------ */
  $$('[data-filter-group]').forEach(function (group) {
    var chips = $$('.chip', group);
    var grid = doc.querySelector(group.dataset.filterGroup);
    if (!grid) return;
    var cards = $$('[data-cat]', grid);
    chips.forEach(function (chip) {
      chip.addEventListener('click', function () {
        chips.forEach(function (c) {
          var on = c === chip;
          c.classList.toggle('is-active', on);
          c.setAttribute('aria-pressed', String(on));
        });
        var f = chip.dataset.filter;
        var n = 0;
        cards.forEach(function (card) {
          var show = f === 'all' || card.dataset.cat === f;
          card.classList.remove('is-pop');
          if (show) {
            card.classList.remove('is-filtered', 'is-out');
            card.classList.add('is-in');
            card.style.setProperty('--i', n++);
            void card.offsetWidth;
            card.classList.add('is-pop');
          } else {
            card.classList.add('is-filtered');
          }
        });
      });
    });
  });

  /* ------------------------------------------------------------------
     10. Scrollspy (product sub-nav + article TOC)
  ------------------------------------------------------------------ */
  $$('[data-scrollspy]').forEach(function (nav) {
    var links = $$('a[href^="#"]', nav);
    var secs = links.map(function (a) { return doc.getElementById(a.getAttribute('href').slice(1)); }).filter(Boolean);
    if (!secs.length) return;
    function update() {
      var probe = 170;
      var current = secs[0];
      secs.forEach(function (s) { if (s.getBoundingClientRect().top <= probe) current = s; });
      if (window.innerHeight + window.scrollY >= root.scrollHeight - 4) current = secs[secs.length - 1];
      links.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === '#' + current.id); });
    }
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  });

  /* ------------------------------------------------------------------
     11. Lightbox (technical sheets)
  ------------------------------------------------------------------ */
  var lb = $('#lightbox');
  if (lb) {
    var lbImg = $('img', lb), lbCap = $('figcaption', lb);
    var lbClose = $('.lb-close', lb), lbPrev = $('.lb-prev', lb), lbNext = $('.lb-next', lb);
    var current = [], index = 0;
    var key = 'docs';
    function render() {
      var el = current[index];
      if (!el) return;
      var img = $('img', el);
      var src = el.dataset.full || (img ? img.getAttribute('src') : '');
      var cap = el.dataset.caption || '';
      lbImg.src = src;
      lbImg.alt = cap;
      lbCap.textContent = cap;
    }
    function open(group, i) {
      current = $$('[data-lightbox="' + group + '"]');
      index = Math.max(0, i);
      lb.classList.toggle('is-single', current.length < 2);
      render();
      lb.classList.add('is-open');
      lb.setAttribute('aria-hidden', 'false');
      doc.body.classList.add('menu-open');
      if (lbClose) lbClose.focus();
    }
    function close() {
      lb.classList.remove('is-open');
      lb.setAttribute('aria-hidden', 'true');
      doc.body.classList.remove('menu-open');
    }
    function go(step) {
      if (current.length < 2) return;
      index = (index + step + current.length) % current.length;
      render();
    }
    $$('[data-lightbox]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        e.preventDefault();
        var group = el.dataset.lightbox;
        var list = $$('[data-lightbox="' + group + '"]');
        open(group, list.indexOf(el));
      });
    });
    if (lbClose) lbClose.addEventListener('click', close);
    if (lbPrev) lbPrev.addEventListener('click', function () { go(-1); });
    if (lbNext) lbNext.addEventListener('click', function () { go(1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    doc.addEventListener('keydown', function (e) {
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'ArrowRight') go(1);
    });
  }

  /* ------------------------------------------------------------------
     12. Contact form — POST to endpoint / mailto draft / demo mode
  ------------------------------------------------------------------ */
  var EN = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var MAIL_FALLBACK = '3079057843@qq.com';
  var MSG = EN ? {
    phone: 'Sending failed. Please try again, or email {mail} / call 400 828 6687 / 19858966619 (Zhejiang) / 00852-54487928.',
    ok: 'Enquiry sent.',
    okBody: 'Thank you — our technical team will contact you shortly.',
    mail: 'Email draft ready.',
    mailBody: 'Your email client has been opened with the enquiry filled in — just press send. If nothing opened, email us directly at {mail}, or call 400 828 6687 or 19858966619 (Zhejiang).',
    mailSubject: 'Website enquiry · ',
    visitor: 'Visitor',
    demo: 'Your enquiry has been saved.',
    sep: ', ',
    fName: 'Name: ', fCompany: 'Company: ', fPhone: 'Phone / WeChat: ', fTopic: 'Product of interest: ', fNeed: 'Requirement:', fBlank: 'Not provided'
  } : {
    phone: '提交没有成功，请稍后重试，或发邮件至 {mail}，或直接致电 400 828 6687 / 19858966619（浙江）/ 00852-54487928。',
    ok: '需求已提交。',
    okBody: '感谢你的信任，技术团队会尽快与你联系。',
    mail: '邮件已准备好。',
    mailBody: '已为你打开邮件客户端并填好需求内容，点击「发送」即可送达；如未弹出，请直接发送邮件至 {mail}，或致电 400 828 6687 / 19858966619（浙江）。',
    mailSubject: '官网选型咨询 · ',
    visitor: '访客',
    demo: '已记录你的需求。',
    sep: '，',
    fName: '称呼：', fCompany: '公司：', fPhone: '电话 / 微信：', fTopic: '需求方向：', fNeed: '需求描述：', fBlank: '未填写'
  };
  function withName(name, text) { return name ? name + MSG.sep + text : text; }
  function showFormSuccess(form, title, body) {
    var card = form.closest('.form-card') || form.parentElement;
    var success = card ? $('.form-success', card) : null;
    if (!success) return;
    var t = $('[data-success-name]', success);
    if (t) t.textContent = title;
    var b = $('[data-success-body]', success);
    if (b && body) b.textContent = body;
    success.classList.add('is-on');
    success.setAttribute('aria-hidden', 'false');
    var first = $('button, a', success);
    if (first) first.focus();
  }
  function formPayload(form) {
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (!el.name || el.name.charAt(0) === '_' || el.disabled) return;
      data[el.name] = (el.value || '').trim();
    });
    data.page = location.pathname.split('/').pop() || 'index.html';
    data.sentAt = new Date().toISOString();
    return data;
  }
  $$('[data-contact-form]').forEach(function (form) {
    var card = form.closest('.form-card') || form.parentElement;
    var errEl = card ? $('.form-error', card) : null;
    var btn = $('button[type="submit"]', form);

    function setError(msg) {
      if (!errEl) return;
      errEl.textContent = msg || '';
      errEl.classList.toggle('is-on', !!msg);
    }
    function busy(on) {
      if (!btn) return;
      btn.disabled = on;
      btn.classList.toggle('is-busy', on);
      btn.setAttribute('aria-busy', on ? 'true' : 'false');
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }
      if (form.elements['_gotcha'] && form.elements['_gotcha'].value) return; /* honeypot */
      var data = formPayload(form);
      var name = data.name || '';
      var endpoint = (form.dataset.endpoint || '').trim();
      var email = (form.dataset.email || '').trim();
      var mailAddr = email || MAIL_FALLBACK;
      function msgOf(s) { return s.replace('{mail}', mailAddr); }
      setError('');

      /* mode W — Web3Forms 浏览器端直连：一个密钥投递一个后台绑定收件箱，多个密钥并行双发 */
      var w3fKeys = [];
      try { w3fKeys = JSON.parse(form.dataset.w3f || '[]'); } catch (e) { w3fKeys = []; }
      if (w3fKeys.length) {
        busy(true);
        var message = [
          MSG.fName + (data.name || MSG.fBlank),
          MSG.fCompany + (data.company || MSG.fBlank),
          MSG.fPhone + (data.phone || MSG.fBlank),
          MSG.fTopic + (data.topic || MSG.fBlank),
          '',
          MSG.fNeed,
          data.need || ''
        ].join('\n');
        var base = {
          name: data.name || '',
          company: data.company || '',
          phone: data.phone || '',
          topic: data.topic || '',
          need: data.need || '',
          page: data.page,
          sentAt: data.sentAt
        };
        var w3fTasks = w3fKeys.map(function (key) {
          return fetch('https://api.web3forms.com/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify(Object.assign({
              access_key: key,
              subject: MSG.mailSubject + (data.topic || MSG.visitor),
              message: message
            }, base))
          }).then(function (res) { return res.ok; });
        });
        Promise.all(w3fTasks).then(function (results) {
          if (results.some(Boolean)) {
            form.reset();
            showFormSuccess(form, withName(name, MSG.ok), MSG.okBody);
          } else {
            setError(msgOf(MSG.phone));
          }
        }).catch(function () {
          setError(msgOf(MSG.phone));
        }).then(function () { busy(false); });
        return;
      }

      /* mode A — real endpoint (Formspree / own API / bot relay) */
      if (endpoint) {
        busy(true);
        fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        }).then(function (res) {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          form.reset();
          showFormSuccess(form, withName(name, MSG.ok), MSG.okBody);
        }).catch(function () {
          setError(msgOf(MSG.phone));
        }).then(function () { busy(false); });
        return;
      }

      /* mode B — no endpoint: hand off to the visitor's mail client with a pre-filled draft */
      if (email) {
        var body = [
          MSG.fName + (data.name || ''),
          MSG.fCompany + (data.company || MSG.fBlank),
          MSG.fPhone + (data.phone || ''),
          MSG.fTopic + (data.topic || ''),
          '',
          MSG.fNeed,
          data.need || ''
        ].join('\n');
        window.location.href = 'mailto:' + email + '?subject=' + encodeURIComponent(MSG.mailSubject + (name || MSG.visitor)) + '&body=' + encodeURIComponent(body);
        showFormSuccess(form, withName(name, MSG.mail), msgOf(MSG.mailBody));
        return;
      }

      /* mode C — nothing configured yet: demo only, page states it plainly */
      showFormSuccess(form, withName(name, MSG.demo), '');
    });
  });
  $$('[data-form-again]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var s = btn.closest('.form-success');
      var card = btn.closest('.form-card');
      if (s) { s.classList.remove('is-on'); s.setAttribute('aria-hidden', 'true'); }
      var f = card ? $('[data-contact-form]', card) : null;
      if (f) { f.reset(); var n = f.elements['name']; if (n) n.focus(); }
    });
  });

  /* ------------------------------------------------------------------
     13. Micro interactions — spotlight cards + magnetic buttons
  ------------------------------------------------------------------ */
  if (fine) {
    $$('[data-spotlight]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        el.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 100).toFixed(1) + '%');
        el.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 100).toFixed(1) + '%');
      });
    });
  }
  if (fine && !reduced) {
    $$('[data-magnetic]').forEach(function (el) {
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - (r.left + r.width / 2)) * 0.16;
        var y = (e.clientY - (r.top + r.height / 2)) * 0.16;
        el.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
      });
      el.addEventListener('pointerleave', function () { el.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------
     14. Site search
  ------------------------------------------------------------------ */
  (function () {
    var overlay = document.getElementById('searchOverlay');
    if (!overlay) return;
    var input = document.getElementById('searchInput');
    var results = document.getElementById('searchResults');
    var openBtn = document.querySelector('[data-search-open]');
    var closeBtn = overlay.querySelector('[data-search-close]');
    var indexEl = document.getElementById('searchIndex');
    var idx = [];
    try { idx = JSON.parse(indexEl ? indexEl.textContent : '[]'); } catch (e) { idx = []; }
    var isEn = document.documentElement.lang === 'en';
    var MSG = {
      empty: isEn ? 'No results. Try another keyword, e.g. "UV", "plating", "thinner".'
                  : '未找到相关结果，换个关键词试试，例如“UV”“电镀”“稀释剂”。',
      hint: isEn ? 'Type a keyword to search products, applications, solutions and articles.'
                 : '输入关键词，搜索产品、应用场景、工艺方案与文章洞察。'
    };
    function esc(s) {
      return String(s).replace(/[&<>"']/g, function (c) {
        return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
      });
    }
    function render(q) {
      q = (q || '').trim().toLowerCase();
      if (!q) { results.innerHTML = '<div class="search-hint">' + MSG.hint + '</div>'; return; }
      var hits = idx.filter(function (it) {
        return (it.n + ' ' + it.d).toLowerCase().indexOf(q) > -1;
      });
      if (!hits.length) { results.innerHTML = '<div class="search-empty">' + MSG.empty + '</div>'; return; }
      var groups = {};
      hits.forEach(function (it) { (groups[it.g] = groups[it.g] || []).push(it); });
      var html = '';
      Object.keys(groups).forEach(function (g) {
        html += '<div class="search-group-label">' + esc(g) + '</div>';
        groups[g].forEach(function (it) {
          html += '<a class="search-item" href="' + esc(it.u) + '"><h4>' + esc(it.n) + '</h4>' +
                  (it.d ? '<p>' + esc(it.d) + '</p>' : '') + '</a>';
        });
      });
      results.innerHTML = html;
    }
    function close() {
      overlay.classList.remove('is-open');
      overlay.setAttribute('aria-hidden', 'true');
      document.body.style.overflow = '';
    }
    function open() {
      overlay.classList.add('is-open');
      overlay.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      input.value = '';
      render('');
      setTimeout(function () { input.focus(); }, 120);
    }
    if (openBtn) openBtn.addEventListener('click', open);
    if (closeBtn) closeBtn.addEventListener('click', close);
    overlay.addEventListener('click', function (e) { if (e.target === overlay) close(); });
    input.addEventListener('input', function () { render(input.value); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('is-open')) { close(); input.blur(); }
    });
  })();
  /* ------------------------------------------------------------------
     15. About film — muted autoplay with sound toggle, fullscreen, progress
  ------------------------------------------------------------------ */
  (function () {
    var media = document.querySelector('[data-film]');
    if (!media) return;
    var v = media.querySelector('.film-video');
    if (!v) return;
    var btnPlay = media.querySelector('[data-film-play]');
    var btnSound = media.querySelector('[data-film-sound]');
    var btnFull = media.querySelector('[data-film-full]');
    var bar = media.querySelector('[data-film-bar]');
    var fill = bar ? bar.querySelector('i') : null;
    var userPaused = false;

    function sync() {
      var paused = v.paused;
      media.classList.toggle('is-paused', paused);
      if (btnPlay) btnPlay.setAttribute('aria-pressed', paused ? 'false' : 'true');
    }
    function play() {
      var p = v.play();
      if (p && p.catch) p.catch(function () { sync(); });
    }
    function toggle() {
      if (v.paused) { userPaused = false; play(); }
      else { userPaused = true; v.pause(); }
    }

    if (reduced) { userPaused = true; v.pause(); } else { play(); }
    sync();
    v.addEventListener('play', sync);
    v.addEventListener('pause', sync);
    v.addEventListener('ended', function () { userPaused = true; sync(); });

    if (btnPlay) btnPlay.addEventListener('click', toggle);
    v.addEventListener('click', toggle);

    if (btnSound) {
      btnSound.addEventListener('click', function () {
        var turningOn = v.muted;
        v.muted = !turningOn;
        if (turningOn) { v.volume = 1; v.loop = false; }
        else { v.loop = true; }
        media.classList.toggle('is-sound', turningOn);
        btnSound.setAttribute('aria-pressed', turningOn ? 'true' : 'false');
        var lbl = btnSound.querySelector('[data-film-sound-label]');
        if (lbl) lbl.textContent = turningOn ? btnSound.getAttribute('data-off') : btnSound.getAttribute('data-on');
        if (turningOn && v.paused) { userPaused = false; play(); }
      });
    }

    function progress() {
      if (!fill) return;
      var d = v.duration;
      if (d && isFinite(d)) fill.style.width = (v.currentTime / d * 100).toFixed(2) + '%';
    }
    v.addEventListener('timeupdate', progress);
    v.addEventListener('loadedmetadata', progress);
    if (bar) bar.addEventListener('click', function (e) {
      var d = v.duration;
      if (!d || !isFinite(d)) return;
      var r = bar.getBoundingClientRect();
      var ratio = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      v.currentTime = ratio * d;
      progress();
    });

    /* 影片始终播放：滚动离开视口也不暂停、不打断，只有用户主动点击才暂停 */

    if (btnFull) {
      btnFull.addEventListener('click', function () {
        if (document.fullscreenElement) {
          if (document.exitFullscreen) document.exitFullscreen();
          return;
        }
        if (media.requestFullscreen) media.requestFullscreen();
        else if (v.webkitEnterFullscreen) v.webkitEnterFullscreen();
      });
      document.addEventListener('fullscreenchange', function () {
        var on = document.fullscreenElement === media;
        btnFull.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
  })();
})();
