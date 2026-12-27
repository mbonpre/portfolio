(function () {
  'use strict';
  var root = document.documentElement;
  var mqMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var mqScheme = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var calm = !!(mqMotion && mqMotion.matches);

  var box = document.createElement('div');
  box.className = 'genes';
  box.setAttribute('aria-hidden', 'true');
  var cv = document.createElement('canvas');
  box.appendChild(cv);
  document.body.appendChild(box);
  var ctx = cv.getContext('2d');
  if (!ctx) return;

  var lite = innerWidth < 720 || saveData || (navigator.hardwareConcurrency || 4) <= 4;
  var TAU = Math.PI * 2, FOV = 600, PT = 60, CH = 12;
  var THR = lite ? 5 : 10;
  var W = 0, H = 0, dpr = 1, dark = false, density = 1;
  var ac = [11, 122, 79], lime = [170, 205, 70];
  var px = -999, py = -999, t = 0, sv = 0, lastY = window.pageYOffset || 0, drift = 0;
  var raf = 0, last = 0, slow = 0;
  var spr = [], haze = null, rampCol = [];
  var X = 0, Y = 0, Z = 0, NR = 0;
  var gL = 0, gr = 0, gxc = 0, gyc = 0, gdx = 0, gdy = 0, gqx = 0, gqy = 0, gphi = 0, gps = 0, gT = 0, gthk = 0;
  var xs = new Array(PT + 1), ys = new Array(PT + 1), ns = new Array(PT + 1);

  var D = [
    { x: 0.88, y: 0.40, len: 1.6, r: 120, T: 2.6, tilt: -0.45, par: 0.22, a: 1, ph: 0, ps: 0.3, n: 2800 },
    { x: 0.08, y: 0.85, len: 1.4, r: 95, T: 2.4, tilt: 0.5, par: 0.34, a: 0.85, ph: 2, ps: 1.7, n: 2100 },
    { x: 0.52, y: 0.20, len: 1.8, r: 150, T: 2.2, tilt: -0.2, par: 0.12, a: 0.28, ph: 4, ps: 3.1, n: 1100 }
  ];

  function gauss() { return Math.max(-1.7, Math.min(1.7, (Math.random() + Math.random() + Math.random() - 1.5) * 1.6)); }
  function pick(u) { return u < 0.12 ? 0 : u < 0.38 ? 1 : u < 0.64 ? 2 : u < 0.84 ? 3 : u < 0.95 ? 4 : 5; }
  var i, h, n, j;
  for (i = 0; i < D.length; i++) {
    h = D[i]; n = h.n;
    h.S = new Float32Array(n); h.K = new Uint8Array(n); h.UX = new Float32Array(n); h.UY = new Float32Array(n);
    h.UZ = new Float32Array(n); h.SZ = new Float32Array(n); h.PH = new Float32Array(n); h.C = new Uint8Array(n);
    for (j = 0; j < n; j++) {
      h.S[j] = Math.random(); h.K[j] = Math.random() < 0.5 ? 0 : 1;
      h.UX[j] = gauss(); h.UY[j] = gauss(); h.UZ[j] = gauss();
      h.SZ[j] = 1.1 + Math.pow(Math.random(), 3.4) * 13;
      h.PH[j] = Math.random() * TAU; h.C[j] = pick(Math.random());
    }
    h.TH = [];
    for (j = 0; j < 20; j++) {
      h.TH.push({ k: j % 2, ux: gauss(), uy: gauss(), uz: gauss(), c: pick(Math.random() * 0.8), w: 0.6 + Math.random() * 0.9, ph: Math.random() * TAU });
    }
  }

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hex(v) {
    v = (v || '').trim();
    if (v.charAt(0) !== '#') return null;
    if (v.length === 4) v = '#' + v[1] + v[1] + v[2] + v[2] + v[3] + v[3];
    var m = parseInt(v.slice(1), 16);
    return isNaN(m) ? null : [(m >> 16) & 255, (m >> 8) & 255, m & 255];
  }
  function lerp(a, b, f) { return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }
  function rgb(c) { return Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]); }
  function readTheme() {
    var cs = getComputedStyle(root);
    var a = hex(cs.getPropertyValue('--ac')), b = hex(cs.getPropertyValue('--bg'));
    if (a) ac = a;
    if (b) dark = (0.2126 * b[0] + 0.7152 * b[1] + 0.0722 * b[2]) < 110;
    lime = dark ? [205, 245, 100] : [170, 205, 70];
    buildSprites();
  }
  function disc(c3, soft) {
    var c = document.createElement('canvas');
    c.width = c.height = 48;
    var g = c.getContext('2d'), gr2 = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    var col = rgb(c3), core = soft === 0 ? 0.55 : soft === 1 ? 0.25 : 0;
    gr2.addColorStop(0, 'rgba(' + col + ',1)');
    gr2.addColorStop(core, 'rgba(' + col + ',' + (soft === 2 ? 0.7 : 0.95) + ')');
    gr2.addColorStop(1, 'rgba(' + col + ',0)');
    g.fillStyle = gr2;
    g.fillRect(0, 0, 48, 48);
    return c;
  }
  function buildSprites() {
    var white = [255, 255, 255];
    var ramp = dark
      ? [lerp(ac, [0, 0, 0], 0.1), lerp(ac, lime, 0.15), lerp(ac, lime, 0.55), lime, lerp(lime, white, 0.4), lerp(lime, white, 0.75)]
      : [lerp(ac, [0, 20, 10], 0.3), ac, lerp(ac, lime, 0.5), lime, lerp(lime, white, 0.45), lerp(lime, white, 0.85)];
    spr = []; rampCol = [];
    for (var c = 0; c < 6; c++) { spr.push([disc(ramp[c], 0), disc(ramp[c], 1), disc(ramp[c], 2)]); rampCol.push(rgb(ramp[c])); }
    haze = disc(dark ? lerp(ac, lime, 0.4) : lerp(ac, lime, 0.3), 2);
  }
  function size() {
    W = root.clientWidth || innerWidth; H = innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, W * H > 2200000 ? 1 : (lite ? 1.25 : 1.5));
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  function place(s, k, ux, uy, uz, tm) {
    var a = (s - 0.5) * gL;
    var thk = gr * (0.15 + 0.12 * Math.sin(s * 9 + gps)) * tm;
    var snake = gr * 1.15 * Math.sin(s * 2.4 + gps + t * 0.22);
    var rr = gr * (0.8 + 0.2 * Math.sin(s * 6 + t * 0.45 + gps));
    var th = TAU * gT * s + gphi + k * Math.PI;
    var z = rr * Math.sin(th) + uz * thk, kk = FOV / (FOV + z);
    var off = snake + (rr * Math.cos(th) + ux * thk) * kk;
    var a2 = a + uy * thk * 1.3;
    X = gxc + gdx * a2 + gqx * off;
    Y = gyc + gdy * a2 + gqy * off;
    Z = z;
    NR = clamp(0.5 - z / (2 * (rr + thk)), 0, 1);
    var ex = X - px, ey = Y - py, d2 = ex * ex + ey * ey;
    if (d2 < 25600) {
      var d = Math.sqrt(d2) + 0.001, fp = Math.pow(1 - d / 160, 2) * 34;
      X += ex / d * fp; Y += ey / d * fp;
    }
  }
  function helix(hh, idx) {
    var small = W < 720;
    if (small && idx === 2) return;
    gL = hh.len * H; gr = hh.r * (small ? 0.7 : 1); gT = hh.T; gps = hh.ps;
    var P = H + gL;
    var hx = (small ? (idx === 0 ? 0.84 : 0.1) : hh.x) * W;
    var yc = hh.y * H - (calm ? 0 : (window.pageYOffset || 0) * hh.par);
    var v = yc + gL / 2;
    v = ((v % P) + P) % P;
    gyc = v - gL / 2;
    var al = hh.tilt + 0.1 * (small ? 1.5 : 1) * Math.sin(t * 0.23 + hh.ps) + clamp(sv * 0.00005, -0.12, 0.12);
    gxc = hx + 30 * Math.sin(t * 0.17 + hh.ps * 1.3) + (px > -900 ? (px / W - 0.5) * -16 : 0);
    gdx = Math.sin(al); gdy = Math.cos(al); gqx = Math.cos(al); gqy = -Math.sin(al);
    gphi = t * 0.28 * (small ? 1.35 : 1) + drift + hh.ph;
    var K = (dark ? 0.9 : 1.1) * hh.a * (small ? 0.85 : 1);
    var q, hz;
    for (q = 0; q < 6; q++) {
      hz = (q + 0.5) / 6;
      var ha = (hz - 0.5) * gL, hs = gr * 3.2, hsn = gr * 1.15 * Math.sin(hz * 2.4 + gps + t * 0.22);
      ctx.globalAlpha = 0.08 * K * Math.pow(Math.sin(Math.PI * hz), 0.6);
      ctx.drawImage(haze, gxc + gdx * ha + gqx * hsn - hs, gyc + gdy * ha + gqy * hsn - hs, hs * 2, hs * 2);
    }
    ctx.globalAlpha = 1;
    ctx.lineCap = 'butt';
    var per = PT / CH, f, c, m, s2;
    for (f = 0; f < THR * 2; f++) {
      var th2 = hh.TH[f % 20], fo = th2.k;
      if (f >= 20) continue;
      for (m = 0; m <= PT; m++) {
        s2 = m / PT;
        place(s2, th2.k, th2.ux, th2.uy, th2.uz, 1);
        xs[m] = X; ys[m] = Y; ns[m] = NR;
      }
      for (c = 0; c < CH; c++) {
        var j0 = c * per, j1 = (c + 1) * per, mid = (j0 + j1) / 2 / PT;
        var fade = Math.pow(Math.sin(Math.PI * mid), 0.6), nr = ns[Math.round((j0 + j1) / 2)];
        ctx.beginPath();
        ctx.moveTo(xs[j0], ys[j0]);
        for (m = j0 + 1; m <= j1; m++) ctx.lineTo(xs[m], ys[m]);
        var fa = (0.12 + 0.45 * nr) * fade * K;
        if (!lite) {
          ctx.strokeStyle = 'rgba(' + rampCol[th2.c] + ',' + (fa * 0.28).toFixed(3) + ')';
          ctx.lineWidth = th2.w * (0.7 + nr) * 4.5;
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(' + rampCol[th2.c] + ',' + fa.toFixed(3) + ')';
        ctx.lineWidth = th2.w * (0.7 + nr);
        ctx.stroke();
      }
    }
    var cnt = Math.max(80, Math.floor(hh.n * density * (lite ? 0.4 : 1)));
    for (var p = 0; p < cnt; p++) {
      place(hh.S[p], hh.K[p], hh.UX[p], hh.UY[p], hh.UZ[p], 1.25);
      var sx = X + Math.sin(t * 0.7 + hh.PH[p]) * 1.5, sy = Y + Math.cos(t * 0.6 + hh.PH[p]) * 1.5;
      if (sx < -70 || sx > W + 70 || sy < -70 || sy > H + 70) continue;
      var sz0 = hh.SZ[p], soft = sz0 > 9 ? 2 : sz0 > 4 ? 1 : 0;
      var fd = Math.pow(Math.sin(Math.PI * hh.S[p]), 0.6);
      var sizeP = sz0 * (0.55 + NR) * (small ? 0.85 : 1) * 1.15;
      ctx.globalAlpha = (soft === 2 ? 0.14 + 0.22 * NR : 0.3 + 0.55 * NR) * fd * K;
      var dd = sizeP * (soft === 2 ? 2.4 : 2);
      ctx.drawImage(spr[hh.C[p]][soft], sx - dd / 2, sy - dd / 2, dd, dd);
    }
    ctx.globalAlpha = 1;
  }
  function draw() {
    if (!W || !spr.length) return;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = dark ? 'lighter' : 'source-over';
    for (var mm = 0; mm < D.length; mm++) helix(D[mm], mm);
    ctx.globalCompositeOperation = 'source-over';
  }
  function loop(ts) {
    raf = 0;
    if (document.hidden) return;
    var dt = last ? Math.min(0.05, (ts - last) / 1000) : 0.016;
    last = ts;
    if (dt > 0.034) { slow++; } else { slow = 0; }
    if (slow > 40 && density > 0.35) { density = Math.max(0.35, density - 0.25); slow = 0; }
    var y = window.pageYOffset || 0;
    if (calm) { sv = 0; } else {
      sv += ((y - lastY) / dt - sv) * 0.08;
      drift += clamp(sv * 0.0004, -0.04, 0.04);
    }
    lastY = y;
    t += dt * (calm ? 0.35 : 1);
    draw();
    raf = requestAnimationFrame(loop);
  }
  function start() { if (!raf) { last = 0; raf = requestAnimationFrame(loop); } }

  window.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, { passive: true });
  document.addEventListener('pointerleave', function () { px = -999; py = -999; }, { passive: true });
  var tapT = 0;
  function touchAt(e) {
    var f = e.touches && e.touches[0];
    if (!f) return;
    clearTimeout(tapT);
    px = f.clientX; py = f.clientY;
  }
  function touchEnd() { clearTimeout(tapT); tapT = setTimeout(function () { px = -999; py = -999; }, 500); }
  window.addEventListener('touchstart', touchAt, { passive: true });
  window.addEventListener('touchmove', touchAt, { passive: true });
  window.addEventListener('touchend', touchEnd, { passive: true });
  window.addEventListener('touchcancel', touchEnd, { passive: true });
  var rt = 0;
  window.addEventListener('resize', function () {
    clearTimeout(rt);
    rt = setTimeout(function () {
      if (Math.abs((root.clientWidth || innerWidth) - W) < 2 && Math.abs(innerHeight - H) < 160) return;
      size();
    }, 120);
  });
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
