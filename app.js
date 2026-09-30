/* FACET · site behaviour
   1. Wrap configurator (recolors the SVG truck, the page accent, and the quote form)
   2. Drive-time map
   3. Nav, reveal-on-scroll, form fallback
*/
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ */
  /* 1. Configurator                                                     */
  /* ------------------------------------------------------------------ */
  var LOOKS = [
    { id: 'satin-black',        name: 'Satin Black',              finish: 'satin', c: '#1a1b1d' },
    { id: 'matte-military',     name: 'Matte Military Green',     finish: 'matte', c: '#3d4a3b' },
    { id: 'satin-dark-gray',    name: 'Satin Dark Gray',          finish: 'satin', c: '#5b6067' },
    { id: 'gloss-midnight',     name: 'Gloss Midnight Blue',      finish: 'gloss', c: '#132447' },
    { id: 'gloss-hot-rod-red',  name: 'Gloss Hot Rod Red',        finish: 'gloss', c: '#a3101e' },
    { id: 'satin-pearl-white',  name: 'Satin Pearl White',        finish: 'satin', c: '#e6e4de' },
    { id: 'matte-desert-sand',  name: 'Matte Desert Sand',        finish: 'matte', c: '#b9a67c' },
    { id: 'gloss-burnt-orange', name: 'Gloss Burnt Orange',       finish: 'gloss', c: '#cf5a1c' },
    { id: 'gloss-racing-green', name: 'Gloss Racing Green',       finish: 'gloss', c: '#0f3d2e' },
    { id: 'satin-flip-psych',   name: 'Satin Flip Psychedelic',   finish: 'flip',  c: '#5a2d8a', c2: '#1a8a8c' },
    { id: 'satin-flip-glacial', name: 'Satin Flip Glacial Frost', finish: 'flip',  c: '#dfe6ee', c2: '#7fb3e6' },
    { id: 'brushed-titanium',   name: 'Brushed Titanium',         finish: 'metal', c: '#8d8f8b' },
    { id: 'stealth-ppf',        name: 'Stainless + Stealth PPF',  finish: 'ppf',   c: '#b4b7ba' },
    { id: 'gloss-ppf',          name: 'Stainless + Gloss PPF',    finish: 'gloss', c: '#c2c5c8' }
  ];
  var SPEC = { gloss: 0.6, satin: 0.3, matte: 0.09, flip: 0.34, metal: 0.55, ppf: 0.24 };
  var FINISH_WORD = { gloss: 'gloss', satin: 'satin', matte: 'matte', flip: 'color-shift', metal: 'metallic', ppf: 'satin ppf' };

  /* colour helpers */
  function hexToRgb(h) { h = h.replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  function rgbToHex(r, g, b) { return '#' + [r, g, b].map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var max = Math.max(r, g, b), min = Math.min(r, g, b), h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      var d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    if (s === 0) { var v = l * 255; return [v, v, v]; }
    function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
  }
  function shift(hex, dl, ds) {
    var rgb = hexToRgb(hex), hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    var out = hslToRgb(hsl[0], Math.max(0, Math.min(1, hsl[1] + (ds || 0))), Math.max(0, Math.min(1, hsl[2] + dl)));
    return rgbToHex(out[0], out[1], out[2]);
  }
  function luminance(hex) { var c = hexToRgb(hex).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

  /* the page accent adopts the chosen wrap, nudged until it reads on the dark ground */
  function accentFor(look) {
    var src = look.c2 && luminance(look.c2) > luminance(look.c) ? look.c2 : look.c;
    var rgb = hexToRgb(src), hsl = rgbToHsl(rgb[0], rgb[1], rgb[2]);
    if (hsl[1] < 0.14) return hsl[2] < 0.4 ? '#d3d6d9' : src;         /* blacks & greys fall back to steel */
    var out = hslToRgb(hsl[0], Math.max(hsl[1], 0.6), Math.max(hsl[2], 0.56));
    return rgbToHex(out[0], out[1], out[2]);
  }

  var truck = document.getElementById('truck');
  var stops = truck ? truck.querySelectorAll('#wrapGrad stop') : [];
  var grad = document.getElementById('wrapGrad');
  var swatchWrap = document.getElementById('swatches');
  var lookName = document.getElementById('lookName');
  var lookMeta = document.getElementById('lookMeta');
  var optFlares = document.getElementById('optFlares');
  var optWheels = document.getElementById('optWheels');
  var fLook = document.getElementById('fLook');
  var fLookText = document.getElementById('fLookText');
  var shareNote = document.getElementById('shareNote');
  var state = { look: LOOKS[0], flares: true, wheels: true };

  function setGradient(look) {
    if (look.finish === 'flip') {
      grad.setAttribute('x1', '0'); grad.setAttribute('y1', '0'); grad.setAttribute('x2', '1000'); grad.setAttribute('y2', '120');
      stops[0].setAttribute('stop-color', look.c); stops[1].setAttribute('stop-color', look.c2); stops[2].setAttribute('stop-color', look.c);
    } else if (look.finish === 'metal') {
      grad.setAttribute('x1', '0'); grad.setAttribute('y1', '60'); grad.setAttribute('x2', '0'); grad.setAttribute('y2', '340');
      stops[0].setAttribute('stop-color', shift(look.c, 0.16)); stops[1].setAttribute('stop-color', look.c); stops[2].setAttribute('stop-color', shift(look.c, -0.12));
    } else {
      grad.setAttribute('x1', '0'); grad.setAttribute('y1', '60'); grad.setAttribute('x2', '0'); grad.setAttribute('y2', '340');
      var hi = look.finish === 'gloss' ? shift(look.c, 0.05) : look.c;
      stops[0].setAttribute('stop-color', hi); stops[1].setAttribute('stop-color', look.c); stops[2].setAttribute('stop-color', shift(look.c, -0.04));
    }
  }

  function describe() {
    return state.look.name + ' · ' + (state.flares ? 'color-matched flares' : 'black flares') + ' · ' + (state.wheels ? 'black wheels' : 'bare wheels');
  }

  function render(sweep) {
    var look = state.look;
    setGradient(look);
    truck.style.setProperty('--spec', SPEC[look.finish]);
    truck.style.setProperty('--flare', shift(look.c2 || look.c, -0.14));
    truck.classList.toggle('flares-match', state.flares);
    truck.classList.toggle('wheels-black', state.wheels);

    var accent = accentFor(look);
    var root = document.documentElement;
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-ink', luminance(accent) > 0.35 ? '#0a0b0c' : '#f1f2f0');
    var a = hexToRgb(accent);
    root.style.setProperty('--accent-soft', 'rgba(' + a.join(',') + ',.14)');
    var meta = document.querySelector('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', '#0a0b0c');

    lookName.textContent = look.name;
    lookMeta.textContent = FINISH_WORD[look.finish] + ' · ' + (state.flares ? 'color-matched flares' : 'black flares') + ' · ' + (state.wheels ? 'black wheels' : 'bare wheels');
    if (fLook) fLook.value = describe();
    if (fLookText) fLookText.textContent = 'Look from the configurator: ' + describe();

    swatchWrap.querySelectorAll('.swatch').forEach(function (b) {
      var on = b.dataset.id === look.id;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });

    var params = new URLSearchParams();
    params.set('look', look.id);
    if (!state.flares) params.set('flares', 'black');
    if (!state.wheels) params.set('wheels', 'bare');
    try { history.replaceState(null, '', '?' + params.toString() + location.hash); } catch (e) {}

    if (sweep && !reduceMotion) {
      truck.classList.remove('is-sweeping');
      void truck.getBoundingClientRect();
      truck.classList.add('is-sweeping');
    }
  }

  function pick(id, sweep) {
    var look = LOOKS.filter(function (l) { return l.id === id; })[0];
    if (!look) return;
    state.look = look;
    render(sweep !== false);
  }

  if (truck && swatchWrap) {
    LOOKS.forEach(function (l) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'swatch' + (l.finish === 'flip' ? ' swatch--flip' : '') + (l.finish === 'metal' ? ' swatch--metal' : '');
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      b.dataset.id = l.id;
      b.title = l.name;
      b.style.setProperty('--sw', l.c);
      if (l.c2) b.style.setProperty('--sw2', l.c2);
      b.style.setProperty('--sw-gloss', l.finish === 'gloss' ? 0.75 : l.finish === 'matte' ? 0.15 : 0.45);
      b.innerHTML = '<span>' + l.name + '</span>';
      b.addEventListener('click', function () { pick(l.id); });
      swatchWrap.appendChild(b);
    });
    swatchWrap.addEventListener('keydown', function (e) {
      var idx = LOOKS.findIndex(function (l) { return l.id === state.look.id; });
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); pick(LOOKS[(idx + 1) % LOOKS.length].id); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); pick(LOOKS[(idx - 1 + LOOKS.length) % LOOKS.length].id); }
      var on = swatchWrap.querySelector('.swatch[aria-checked="true"]'); if (on) on.focus();
    });

    optFlares.addEventListener('change', function () { state.flares = optFlares.checked; render(false); });
    optWheels.addEventListener('change', function () { state.wheels = optWheels.checked; render(false); });

    document.getElementById('btnRandom').addEventListener('click', function () {
      var others = LOOKS.filter(function (l) { return l.id !== state.look.id; });
      var l = others[Math.floor(Math.random() * others.length)];
      state.flares = Math.random() > 0.35; state.wheels = Math.random() > 0.3;
      optFlares.checked = state.flares; optWheels.checked = state.wheels;
      pick(l.id);
    });

    document.getElementById('btnShare').addEventListener('click', function () {
      var url = location.href.split('#')[0];
      var text = 'My Cybertruck in ' + describe() + ' · FACET, Binghamton NY';
      function copied() { shareNote.textContent = 'Link copied. Send it to whoever needs convincing.'; }
      function failed() { shareNote.textContent = 'Copy this link: ' + url; }
      if (navigator.share) {
        navigator.share({ title: 'FACET · Cybertruck wraps', text: text, url: url }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(copied, failed);
      else failed();
    });

    /* restore from URL */
    var q = new URLSearchParams(location.search);
    if (q.get('flares') === 'black') { state.flares = false; optFlares.checked = false; }
    if (q.get('wheels') === 'bare') { state.wheels = false; optWheels.checked = false; }
    var initial = q.get('look');
    state.look = LOOKS.filter(function (l) { return l.id === initial; })[0] || LOOKS[0];
    render(false);

    /* build-in on first paint, then a sweep */
    if (!reduceMotion) {
      truck.classList.add('is-building');
      setTimeout(function () { truck.classList.remove('is-building'); truck.classList.add('is-sweeping'); }, 1900);
    }
  }

  /* pricing "Quote this" buttons preselect the service */
  document.querySelectorAll('[data-service]').forEach(function (a) {
    a.addEventListener('click', function () {
      var sel = document.getElementById('fService');
      if (sel) sel.value = a.dataset.service;
    });
  });

  /* ------------------------------------------------------------------ */
  /* 2. Drive-time map                                                   */
  /* ------------------------------------------------------------------ */
  /* bearing: compass degrees from Binghamton; hours: approximate drive time */
  var CITIES = [
    { name: 'Cortland, NY',     bearing: 338, hours: 0.75, via: 'I-81 N' },
    { name: 'Ithaca, NY',       bearing: 302, hours: 1.0,  via: 'NY-79 W' },
    { name: 'Elmira, NY',       bearing: 258, hours: 1.0,  via: 'NY-17 W' },
    { name: 'Oneonta, NY',      bearing: 52,  hours: 1.0,  via: 'I-88 E' },
    { name: 'Scranton, PA',     bearing: 172, hours: 1.0,  via: 'I-81 S' },
    { name: 'Syracuse, NY',     bearing: 358, hours: 1.25, via: 'I-81 N' },
    { name: 'Wilkes-Barre, PA', bearing: 196, hours: 1.35, via: 'I-81 S' },
    { name: 'Utica, NY',        bearing: 22,  hours: 1.75, via: 'I-88 / NY-8' },
    { name: 'Williamsport, PA', bearing: 226, hours: 1.75, via: 'US-15 S' },
    { name: 'Albany, NY',       bearing: 58,  hours: 2.25, via: 'I-88 E' },
    { name: 'Rochester, NY',    bearing: 322, hours: 2.5,  via: 'I-81 / I-90' },
    { name: 'Poughkeepsie, NY', bearing: 104, hours: 2.5,  via: 'NY-17 / I-84' },
    { name: 'State College, PA',bearing: 238, hours: 2.5,  via: 'US-15 / I-80' },
    { name: 'Harrisburg, PA',   bearing: 198, hours: 2.75, via: 'I-81 S' },
    { name: 'New York, NY',     bearing: 132, hours: 3.0,  via: 'NY-17 / I-80' },
    { name: 'Philadelphia, PA', bearing: 162, hours: 3.0,  via: 'I-81 / I-476' },
    { name: 'Buffalo, NY',      bearing: 292, hours: 3.25, via: 'I-86 / I-390' }
  ];
  function fmtHours(h) { var m = Math.round(h * 60), hh = Math.floor(m / 60), mm = m % 60; return hh + ' hr' + (mm ? ' ' + mm + ' min' : ''); }
  function planFor(c) {
    if (c.hours <= 1.5) return 'Two easy trips. Drop off in the morning, we hand you a coffee and a ride, and you come back for the reveal.';
    if (c.hours <= 2.5) return 'Doable as two trips, or make it one: drop off, take the ride we arrange, and ask about return delivery so the truck comes to you.';
    return 'Make a weekend of it in the Southern Tier, or ask about enclosed pickup and delivery. Either way you see the finished truck on video before you commit to the drive.';
  }

  var map = document.getElementById('driveMap');
  if (map) {
    var dots = document.getElementById('cityDots');
    var list = document.getElementById('cityList');
    var route = document.getElementById('routeLine');
    var elCity = document.getElementById('driveCity'), elTime = document.getElementById('driveTime'), elVia = document.getElementById('driveVia'), elPlan = document.getElementById('drivePlan');
    var NS = 'http://www.w3.org/2000/svg';
    var active = null;

    function activate(c) {
      active = c;
      elCity.textContent = c.name;
      elTime.textContent = fmtHours(c.hours);
      elVia.textContent = 'via ' + c.via;
      elPlan.textContent = planFor(c);
      route.setAttribute('x2', c.x); route.setAttribute('y2', c.y); route.classList.add('is-on');
      dots.querySelectorAll('.city').forEach(function (g) { g.classList.toggle('is-active', g.dataset.name === c.name); });
      list.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('is-active', b.dataset.name === c.name); });
      var f = document.getElementById('fCity'); if (f && !f.value) f.placeholder = c.name;
    }

    CITIES.forEach(function (c) {
      var r = c.hours * 80, a = (c.bearing - 90) * Math.PI / 180;
      c.x = +(300 + r * Math.cos(a)).toFixed(1);
      c.y = +(300 + r * Math.sin(a)).toFixed(1);
      var g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'city'); g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.setAttribute('aria-label', c.name + ', about ' + fmtHours(c.hours)); g.dataset.name = c.name;
      var dot = document.createElementNS(NS, 'circle'); dot.setAttribute('cx', c.x); dot.setAttribute('cy', c.y); dot.setAttribute('r', 6);
      var label = document.createElementNS(NS, 'text');
      /* labels sit beside the dot on the outer side of the map, above/below near the vertical axis */
      var dx = c.x - 300, side = Math.abs(dx) > 60 ? (dx < 0 ? 'end' : 'start') : 'middle';
      label.setAttribute('class', 'city-label' + (side === 'middle' ? '' : ' anchor-' + side));
      label.setAttribute('x', side === 'middle' ? c.x : c.x + (side === 'start' ? 12 : -12));
      label.setAttribute('y', side === 'middle' ? c.y + (c.y < 300 ? -12 : 20) : c.y + 4);
      label.textContent = c.name.split(',')[0];
      g.appendChild(dot); g.appendChild(label);
      g.addEventListener('click', function () { activate(c); });
      g.addEventListener('mouseenter', function () { activate(c); });
      g.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(c); } });
      dots.appendChild(g);

      var chip = document.createElement('button'); chip.type = 'button'; chip.className = 'chip'; chip.dataset.name = c.name;
      chip.textContent = c.name.split(',')[0]; chip.setAttribute('role', 'listitem');
      chip.addEventListener('click', function () { activate(c); });
      list.appendChild(chip);
    });
    activate(CITIES.filter(function (c) { return c.name === 'Syracuse, NY'; })[0]);
  }

  /* ------------------------------------------------------------------ */
  /* 3. Chrome                                                            */
  /* ------------------------------------------------------------------ */
  var toggle = document.getElementById('navToggle'), menu = document.getElementById('navMenu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    menu.addEventListener('click', function (e) { if (e.target.tagName === 'A') { menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); } });
  }

  if ('IntersectionObserver' in window && !reduceMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  } else {
    document.querySelectorAll('.reveal').forEach(function (el) { el.classList.add('is-in'); });
  }

  /* form: until a real endpoint is set, fall back to a pre-filled email */
  var form = document.getElementById('quoteForm');
  if (form) {
    form.addEventListener('submit', function (e) {
      if (form.action.indexOf('YOUR_FORM_ID') === -1) return;   /* real endpoint configured: let it post */
      e.preventDefault();
      var d = new FormData(form), lines = [];
      d.forEach(function (v, k) { if (v) lines.push(k + ': ' + v); });
      location.href = 'mailto:hello@example.com?subject=' + encodeURIComponent('Cybertruck wrap quote · ' + (d.get('name') || '')) + '&body=' + encodeURIComponent(lines.join('\n'));
    });
  }

  var y = document.getElementById('year'); if (y) y.textContent = new Date().getFullYear();
})();
