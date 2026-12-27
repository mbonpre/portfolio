(function () {
  'use strict';
  var hero = document.querySelector('.hero');
  if (!hero) return;
  var card = hero.querySelector('.heroapp');
  var root = document.documentElement;
  var mqMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqScheme = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var saveData = navigator.connection && navigator.connection.saveData;
  var still = !!((mqMotion && mqMotion.matches) || saveData);

  var box = document.createElement('div');
  box.className = 'swirl';
  box.setAttribute('aria-hidden', 'true');
  var cv = document.createElement('canvas');
  box.appendChild(cv);
  hero.insertBefore(box, hero.firstChild);
  var ctx = cv.getContext('2d');
  if (!ctx) return;

  var lite = innerWidth < 720 || (navigator.hardwareConcurrency || 4) <= 4;
  var N = lite ? 38 : 60, M = lite ? 34 : 42, C = 6;
  var W = 0, H = 0, cx = 0, cy = 0, R = 200, HH = 600, dpr = 1;
  var ac = [74, 222, 159], gold = [245, 196, 81], dark = true;
  var S = [], i;
  for (i = 0; i < 60; i++) {
    S.push({ ph: i / 60 * Math.PI * 2 + Math.random() * 0.15, sp: 0.85 + Math.random() * 0.3,
      rf: 0.55 + Math.random() * 0.45, m: Math.random(), w: 0.7 + Math.random() * 1.1,
      wob: Math.random() * 6.28, c: [0, 0, 0] });
  }
  var spin = 0, om = 0.3, base = still ? 0 : 0.3, tilt = 0.35, tiltT = 0.35, twist = 1, twistT = 1;
  var px = -999, py = -999, down = false, lastX = 0, tt = 0, raf = 0, last = 0, visible = true, slow = 0;
  var xs = new Array(M + 1), ys = new Array(M + 1), ns = new Array(M + 1);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hex(v) {
    v = (v || '').trim();
    if (v.charAt(0) !== '#') return null;
    if (v.length === 4) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    var n = parseInt(v.slice(1), 16);
    return isNaN(n) ? null : [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function readTheme() {
    var cs = getComputedStyle(root);
    var a = hex(cs.getPropertyValue('--ac')), g = hex(cs.getPropertyValue('--gold')), b = hex(cs.getPropertyValue('--bg'));
    if (a) ac = a;
    if (g) gold = g;
    if (b) dark = (0.2126 * b[0] + 0.7152 * b[1] + 0.0722 * b[2]) < 110;
    for (var k = 0; k < S.length; k++) {
      var t = S[k].m * 0.6, lift = dark ? 24 : 0;
      for (var q = 0; q < 3; q++) S[k].c[q] = Math.min(255, Math.round(ac[q] + (gold[q] - ac[q]) * t) + lift);
    }
  }
  function layout() {
    var r = box.getBoundingClientRect();
    W = r.width; H = r.height;
    if (!W || !H) return;
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 2200000 ? 1 : (lite ? 1.5 : 2));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (card) {
      var k = card.getBoundingClientRect();
      cx = k.left + k.width / 2 - r.left;
      cy = k.top + k.height / 2 - r.top;
      R = Math.max(150, k.width * 0.62);
      HH = Math.max(k.height * 1.45, R * 2.3);
    } else {
      cx = W * 0.7; cy = H * 0.5; R = Math.min(H * 0.35, W * 0.24); HH = H * 0.95;
    }
    draw();
  }
  function step(dt) {
    om += (base - om) * Math.min(1, dt * 1.1);
    spin += om * dt;
    tt += dt;
    tilt += (tiltT - tilt) * Math.min(1, dt * 4);
    twist += (twistT - twist) * Math.min(1, dt * 5);
  }
  function draw() {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    var ct = Math.cos(tilt), st = Math.sin(tilt), fov = 700, per = M / C;
    var K = (dark ? 0.8 : 0.85) * (W < 720 ? 0.8 : 1);
    var glow = dark && !lite;
    for (var a = 0; a < N; a++) {
      var s = S[a];
      for (var j = 0; j <= M; j++) {
        var u = j / M;
        var rad = R * s.rf * (0.14 + 0.86 * Math.pow(Math.sin(Math.PI * u), 0.75));
        var th = s.ph + u * 5.2 * twist * s.sp + spin + Math.sin(u * 5 + tt * 0.8 + s.wob) * 0.22;
        var x = rad * Math.cos(th), z0 = rad * Math.sin(th), y0 = (u - 0.5) * HH;
        var y = y0 * ct - z0 * st, z = y0 * st + z0 * ct, k = fov / (fov + z);
        var sx = cx + x * k, sy = cy + y * k;
        var dx = sx - px, dy = sy - py, d2 = dx * dx + dy * dy;
        if (d2 < 17956) {
          var d = Math.sqrt(d2) + 0.001, f = Math.pow(1 - d / 134, 2) * 38;
          sx += dx / d * f; sy += dy / d * f;
        }
        xs[j] = sx; ys[j] = sy;
        ns[j] = clamp(1 - (z + R) / (2 * R), 0, 1);
      }
      var col = s.c[0] + ',' + s.c[1] + ',' + s.c[2];
      for (var c = 0; c < C; c++) {
        var j0 = c * per, j1 = (c + 1) * per;
        var mid = (j0 + j1) / 2 / M, edge = Math.pow(Math.sin(Math.PI * mid), 0.6), nr = ns[Math.round((j0 + j1) / 2)];
        var al = dark ? (0.05 + 0.5 * nr) * edge * K : (0.05 + 0.42 * nr) * edge * K;
        var lw = dark ? s.w * (0.6 + nr * 1.3) : s.w * (0.55 + nr * 1.1);
        ctx.beginPath();
        ctx.moveTo(xs[j0], ys[j0]);
        for (var q = j0 + 1; q <= j1; q++) ctx.lineTo(xs[q], ys[q]);
        if (glow) {
          ctx.strokeStyle = 'rgba(' + col + ',' + (al * 0.16).toFixed(3) + ')';
          ctx.lineWidth = lw * 3.4;
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(' + col + ',' + al.toFixed(3) + ')';
        ctx.lineWidth = lw;
        ctx.stroke();
      }
    }
  }
  function loop(ts) {
    raf = 0;
    if (!visible || document.hidden) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    if (dt > 0.034) { slow++; } else { slow = 0; }
    if (slow > 40 && N > 24) { N = Math.max(24, Math.round(N * 0.7)); slow = 0; }
    step(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!still && !raf && visible) { last = 0; raf = requestAnimationFrame(loop); } }
  function poke() { if (still) { step(0.016); draw(); } }
  function local(e) {
    var r = cv.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
  }
  function onDrag(e) {
    om = clamp(om + (e.clientX - lastX) * 0.06, -9, 9);
    lastX = e.clientX;
    local(e);
    poke();
  }
  function end() {
    down = false; twistT = 1;
    hero.classList.remove('drag');
    window.removeEventListener('pointermove', onDrag);
    window.removeEventListener('pointerup', end);
    window.removeEventListener('pointercancel', end);
    poke();
  }
  hero.addEventListener('pointermove', function (e) {
    local(e);
    tiltT = clamp(0.35 + (py - cy) / (H || 1) * 0.5, 0.1, 0.6);
    poke();
  });
  hero.addEventListener('pointerleave', function () {
    if (!down) { px = -999; py = -999; tiltT = 0.35; poke(); }
  });
  hero.addEventListener('pointerdown', function (e) {
    if (e.button > 0 || down) return;
    if (e.target.closest && e.target.closest('a,button,input,select,textarea,label,[role="button"]')) return;
    down = true; lastX = e.clientX; local(e); twistT = 1.3;
    hero.classList.add('drag');
    window.addEventListener('pointermove', onDrag);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    poke();
  });

  readTheme();
  if (window.MutationObserver) {
    new MutationObserver(function () { readTheme(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (mqScheme && mqScheme.addEventListener) mqScheme.addEventListener('change', function () { readTheme(); draw(); });
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(layout);
    ro.observe(hero);
    if (card) ro.observe(card);
  } else {
    window.addEventListener('resize', layout);
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(function (en) { visible = en[0].isIntersecting; if (visible) start(); }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  layout();
  window.addEventListener('load', function () { layout(); setTimeout(layout, 700); });
  requestAnimationFrame(function () { box.classList.add('on'); });
  start();
})();
