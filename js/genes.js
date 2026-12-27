(function () {
  'use strict';
  var root = document.documentElement;
  var mqMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqScheme = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var saveData = navigator.connection && navigator.connection.saveData;
  var still = !!((mqMotion && mqMotion.matches) || saveData);

  var box = document.createElement('div');
  box.className = 'genes';
  box.setAttribute('aria-hidden', 'true');
  var cv = document.createElement('canvas');
  box.appendChild(cv);
  document.body.appendChild(box);
  var ctx = cv.getContext('2d');
  if (!ctx) return;

  var lite = innerWidth < 720 || (navigator.hardwareConcurrency || 4) <= 4;
  var FIB = lite ? 2 : 3, PT = 72, CH = 18, TAU = Math.PI * 2;
  var W = 0, H = 0, dpr = 1, dark = false;
  var ac = [11, 122, 79], gold = [183, 121, 31];
  var px = -999, py = -999, t = still ? 3 : 0, sv = 0, lastY = window.pageYOffset || 0, drift = 0;
  var raf = 0, last = 0, slow = 0;
  var D = [
    { x: 0.90, y: 0.35, len: 1.5, r: 92, T: 3.4, tilt: -0.22, par: 0.22, a: 1, ph: 0, ps: 0.3, rungs: true },
    { x: 0.06, y: 0.8, len: 1.3, r: 66, T: 3.0, tilt: 0.28, par: 0.34, a: 0.85, ph: 2, ps: 1.7, rungs: true },
    { x: 0.52, y: 0.2, len: 1.7, r: 120, T: 3.8, tilt: -0.12, par: 0.12, a: 0.3, ph: 4, ps: 3.1, rungs: false }
  ];
  var xs = new Array(PT + 1), ys = new Array(PT + 1), ns = new Array(PT + 1);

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
  }
  function mix(m) {
    var lift = dark ? 24 : 0;
    return Math.min(255, Math.round(ac[0] + (gold[0] - ac[0]) * m) + lift) + ',' +
      Math.min(255, Math.round(ac[1] + (gold[1] - ac[1]) * m) + lift) + ',' +
      Math.min(255, Math.round(ac[2] + (gold[2] - ac[2]) * m) + lift);
  }
  function size() {
    W = root.clientWidth || innerWidth; H = innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 2200000 ? 1 : (lite ? 1.25 : 1.75));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function helix(h, idx) {
    var small = W < 720;
    if (small && idx === 2) return;
    var L = h.len * H, P = H + L, sc = small ? 0.7 : 1, r0 = h.r * sc;
    var hx = (small ? (idx === 0 ? 0.86 : 0.08) : h.x) * W;
    var yc = h.y * H - (window.pageYOffset || 0) * h.par;
    var v = yc + L / 2;
    v = ((v % P) + P) % P;
    yc = v - L / 2;
    var al = h.tilt + 0.1 * Math.sin(t * 0.23 + h.ps) + clamp(sv * 0.00005, -0.12, 0.12);
    var xc = hx + 26 * Math.sin(t * 0.17 + h.ps * 1.3) + (px > -900 ? (px / W - 0.5) * -14 : 0);
    var dx = Math.sin(al), dy = Math.cos(al), qx = Math.cos(al), qy = -Math.sin(al);
    var phi = t * 0.3 + drift + h.ph;
    var K = (dark ? 0.95 : 1.05) * h.a * (small ? 0.8 : 1);
    var fov = 600;
    for (var k = 0; k < 2; k++) {
      for (var f = 0; f < FIB; f++) {
        var fo = f - (FIB - 1) / 2, rf = 1 + fo * 0.2, jf = fo * 0.3;
        var col = mix(clamp(0.15 * f + 0.45 * k, 0, 1));
        for (var j = 0; j <= PT; j++) {
          var s = j / PT, a = (s - 0.5) * L;
          var snake = r0 * 1.2 * Math.sin(s * 2.4 + h.ps + t * 0.22);
          var rr = r0 * rf * (0.78 + 0.22 * Math.sin(s * 7 + t * 0.5 + h.ps));
          var th = TAU * h.T * s + phi + k * Math.PI + jf;
          var z = rr * Math.sin(th), kk = fov / (fov + z);
          var off = snake + rr * Math.cos(th) * kk;
          var sx = xc + dx * a + qx * off, sy = yc + dy * a + qy * off;
          var ex = sx - px, ey = sy - py, d2 = ex * ex + ey * ey;
          if (d2 < 22500) {
            var d = Math.sqrt(d2) + 0.001, fp = Math.pow(1 - d / 150, 2) * 30;
            sx += ex / d * fp; sy += ey / d * fp;
          }
          xs[j] = sx; ys[j] = sy;
          ns[j] = clamp(0.5 - z / (2 * rr), 0, 1);
        }
        var per = PT / CH;
        for (var c = 0; c < CH; c++) {
          var j0 = c * per, j1 = (c + 1) * per, mid = (j0 + j1) / 2 / PT;
          var fade = Math.pow(Math.sin(Math.PI * mid), 0.5), nr = ns[Math.round((j0 + j1) / 2)];
          var alpha = (0.13 + 0.55 * nr) * fade * K;
          var lw = (1.0 + nr * 2.1) * (small ? 0.85 : 1);
          ctx.beginPath();
          ctx.moveTo(xs[j0], ys[j0]);
          for (var q = j0 + 1; q <= j1; q++) ctx.lineTo(xs[q], ys[q]);
          if (!lite) {
            ctx.strokeStyle = 'rgba(' + col + ',' + (alpha * 0.3).toFixed(3) + ')';
            ctx.lineWidth = lw * 5;
            ctx.stroke();
          }
          ctx.strokeStyle = 'rgba(' + col + ',' + alpha.toFixed(3) + ')';
          ctx.lineWidth = lw;
          ctx.stroke();
        }
        if (h.rungs && f === 0 && k === 0) rungs(h, xc, yc, dx, dy, qx, qy, L, r0, phi, K, snake, fov);
      }
    }
  }
  function rungs(h, xc, yc, dx, dy, qx, qy, L, r0, phi, K, snakeUnused, fov) {
    var RN = Math.floor(h.T * 7);
    for (var m = 0; m < RN; m++) {
      var s = (m + 0.5) / RN, a = (s - 0.5) * L;
      var snake = r0 * 1.2 * Math.sin(s * 2.4 + h.ps + t * 0.22);
      var rr = r0 * (0.78 + 0.22 * Math.sin(s * 7 + t * 0.5 + h.ps));
      var th = TAU * h.T * s + phi;
      var za = rr * Math.sin(th), zb = -za, ka = fov / (fov + za), kb = fov / (fov + zb);
      var oa = snake + rr * Math.cos(th) * ka, ob = snake - rr * Math.cos(th) * kb;
      var ax = xc + dx * a + qx * oa, ay = yc + dy * a + qy * oa;
      var bx = xc + dx * a + qx * ob, by = yc + dy * a + qy * ob;
      var fade = Math.pow(Math.sin(Math.PI * s), 0.5);
      var col = mix(0.25), al = 0.24 * fade * K;
      ctx.strokeStyle = 'rgba(' + col + ',' + al.toFixed(3) + ')';
      ctx.lineWidth = 0.8;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.fillStyle = 'rgba(' + col + ',' + Math.min(0.5, al * 2.2).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(ax, ay, 2.1 * ka, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(bx, by, 2.1 * kb, 0, TAU); ctx.fill();
    }
    ctx.lineCap = 'butt';
  }
  function draw() {
    if (!W) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    ctx.lineCap = 'butt';
    ctx.lineJoin = 'round';
    for (var i = 0; i < D.length; i++) helix(D[i], i);
  }
  function loop(ts) {
    raf = 0;
    if (document.hidden) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    if (dt > 0.034) { slow++; } else { slow = 0; }
    if (slow > 40 && FIB > 1) { FIB--; slow = 0; }
    var y = window.pageYOffset || 0;
    sv += ((y - lastY) / dt - sv) * 0.08;
    lastY = y;
    drift += clamp(sv * 0.0004, -0.04, 0.04);
    t += dt;
    draw();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!still && !raf) { last = 0; raf = requestAnimationFrame(loop); } }

  window.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; if (still) draw(); }, { passive: true });
  document.addEventListener('pointerleave', function () { px = -999; py = -999; }, { passive: true });
  var rt = 0;
  window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(size, 120); });
  readTheme();
  if (window.MutationObserver) {
    new MutationObserver(function () { readTheme(); draw(); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (mqScheme && mqScheme.addEventListener) mqScheme.addEventListener('change', function () { readTheme(); draw(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) start(); });
  size();
  requestAnimationFrame(function () { box.classList.add('on'); });
  start();
})();
