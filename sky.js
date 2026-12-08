/* 6AM… — cielo de fondo.
   <html data-sky="full">  portada: estrellas + estrellas fugaces + algún ovni
   <html data-sky="stars"> textos: solo estrellas que titilan
   <html data-sky="off">   editor: nada
   Con "reducir movimiento" activado, las estrellas quedan quietas y no pasa nada por el cielo. */
(function () {
  'use strict';
  var root = document.documentElement;
  var c = document.createElement('canvas');
  c.id = 'sky';
  c.setAttribute('aria-hidden', 'true');
  document.body.prepend(c);
  var x = c.getContext('2d');
  var still = matchMedia('(prefers-reduced-motion:reduce)');
  var W = 0, H = 0, stars = [], shots = [], ufos = [], nextShot = 0, nextUfo = 0, last = 0;
  var ink = '238,231,219', light = false, raf = 0, mode = '';

  function colors() {
    var s = getComputedStyle(document.body);
    var m = s.color.match(/\d+/g) || [238, 231, 219];
    ink = m.slice(0, 3).join(',');
    var b = (getComputedStyle(root).getPropertyValue('--bg').trim() || '#0E1013').replace('#', '');
    var v = parseInt(b.length === 3 ? b.replace(/./g, '$&$&') : b, 16);
    light = (((v >> 16) & 255) * 0.3 + ((v >> 8) & 255) * 0.59 + (v & 255) * 0.11) > 140;
  }

  function size() {
    var d = Math.min(window.devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    c.width = Math.round(W * d); c.height = Math.round(H * d);
    x.setTransform(d, 0, 0, d, 0, 0);
    var n = Math.min(380, Math.round(W * H / 5200));
    stars = [];
    for (var i = 0; i < n; i++) {
      var big = Math.random() < 0.07;
      stars.push({
        x: Math.random() * W, y: Math.random() * H,
        r: big ? 1.2 + Math.random() * 0.7 : 0.35 + Math.random() * 0.75,
        a: 0.25 + Math.random() * 0.65, s: 0.4 + Math.random() * 1.6, p: Math.random() * 6.283
      });
    }
  }

  function drawStars(t, moving) {
    var f = light ? 0.3 : 1;
    x.fillStyle = 'rgb(' + ink + ')';
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var tw = moving ? 0.55 + 0.45 * Math.sin(t * s.s + s.p) : 0.8;
      x.globalAlpha = s.a * tw * f;
      if (s.r > 1) { x.beginPath(); x.arc(s.x, s.y, s.r, 0, 6.283); x.fill(); }
      else x.fillRect(s.x - s.r, s.y - s.r, s.r * 2, s.r * 2);
    }
    x.globalAlpha = 1;
  }

  /* estrella fugaz */
  function spawnShot() {
    var dir = Math.random() < 0.5 ? -1 : 1;
    var ang = (20 + Math.random() * 22) * Math.PI / 180;
    var sp = 650 + Math.random() * 450;
    shots.push({
      x: dir < 0 ? W * (0.35 + Math.random() * 0.7) : W * (-0.05 + Math.random() * 0.7),
      y: H * Math.random() * 0.42,
      vx: Math.cos(ang) * sp * dir, vy: Math.sin(ang) * sp,
      age: 0, life: 0.65 + Math.random() * 0.5, len: 90 + Math.random() * 90
    });
  }
  function drawShot(s) {
    var k = Math.sin(Math.PI * Math.min(1, s.age / s.life));
    var v = Math.hypot(s.vx, s.vy), tx = s.x - s.vx / v * s.len, ty = s.y - s.vy / v * s.len;
    var col = light ? '180,83,47' : '255,238,222';
    var g = x.createLinearGradient(s.x, s.y, tx, ty);
    g.addColorStop(0, 'rgba(' + col + ',' + (0.95 * k) + ')');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    x.strokeStyle = g; x.lineWidth = 1.6; x.lineCap = 'round';
    x.beginPath(); x.moveTo(s.x, s.y); x.lineTo(tx, ty); x.stroke();
    x.fillStyle = 'rgba(' + col + ',' + k + ')';
    x.beginPath(); x.arc(s.x, s.y, 1.5, 0, 6.283); x.fill();
  }

  /* ovni */
  function spawnUfo() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    ufos.push({
      x: dir > 0 ? -50 : W + 50, y0: H * (0.08 + Math.random() * 0.3), dir: dir,
      sp: 45 + Math.random() * 40, age: 0, ph: Math.random() * 6.283,
      beam: 2 + Math.random() * Math.max(1, (W / 60) - 4)
    });
  }
  function drawUfo(u, t) {
    var y = u.y0 + Math.sin(u.age * 2.4 + u.ph) * 6;
    var tilt = Math.cos(u.age * 2.4 + u.ph) * 0.06 * u.dir;
    x.save(); x.translate(u.x, y); x.rotate(tilt);
    var b = u.age - u.beam;
    if (b > 0 && b < 2.2) {
      var k = Math.sin(Math.PI * b / 2.2);
      var g = x.createLinearGradient(0, 4, 0, 110);
      g.addColorStop(0, 'rgba(233,144,107,' + (0.32 * k) + ')');
      g.addColorStop(1, 'rgba(233,144,107,0)');
      x.fillStyle = g;
      x.beginPath(); x.moveTo(-7, 4); x.lineTo(7, 4); x.lineTo(26, 110); x.lineTo(-26, 110); x.closePath(); x.fill();
    }
    x.fillStyle = 'rgba(163,187,169,' + (light ? 0.75 : 0.55) + ')';
    x.beginPath(); x.ellipse(0, -3, 8, 7.5, 0, Math.PI, 0); x.fill();
    x.fillStyle = 'rgba(' + ink + ',' + (light ? 0.8 : 0.9) + ')';
    x.beginPath(); x.ellipse(0, 0, 21, 5.5, 0, 0, 6.283); x.fill();
    x.fillStyle = 'rgba(' + ink + ',0.35)';
    x.beginPath(); x.ellipse(0, 3.2, 12, 2.4, 0, 0, 6.283); x.fill();
    for (var i = 0; i < 5; i++) {
      var on = ((t * 4 + i) % 5) < 1.2;
      x.fillStyle = i % 2 ? 'rgba(163,187,169,' + (on ? 1 : 0.3) + ')' : 'rgba(233,144,107,' + (on ? 1 : 0.3) + ')';
      x.beginPath(); x.arc(-14 + i * 7, 0.6, 1.4, 0, 6.283); x.fill();
    }
    x.restore();
  }

  function frame(ms) {
    var t = ms / 1000, dt = Math.min(0.05, last ? t - last : 0);
    last = t;
    var m = root.dataset.sky || 'stars';
    if (m !== mode) { mode = m; shots = []; ufos = []; nextShot = t + 1.2 + Math.random() * 2; nextUfo = t + 5 + Math.random() * 5; }
    x.clearRect(0, 0, W, H);
    if (mode === 'off') { raf = 0; last = 0; return; }
    drawStars(t, true);
    if (mode === 'full') {
      if (t > nextShot) { spawnShot(); nextShot = t + 2.5 + Math.random() * 5.5; }
      if (!ufos.length && t > nextUfo) spawnUfo();
      shots = shots.filter(function (s) { s.age += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.age < s.life) { drawShot(s); return true; } return false; });
      ufos = ufos.filter(function (u) {
        u.age += dt; u.x += u.sp * u.dir * dt;
        if (u.x < -80 || u.x > W + 80) { nextUfo = t + 18 + Math.random() * 22; return false; }
        drawUfo(u, t); return true;
      });
    }
    raf = requestAnimationFrame(frame);
  }

  function paintStill() {
    x.clearRect(0, 0, W, H);
    if ((root.dataset.sky || 'stars') !== 'off') drawStars(0, false);
  }
  function start() {
    if (still.matches) { if (raf) cancelAnimationFrame(raf); raf = 0; paintStill(); return; }
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function refresh() { colors(); start(); setTimeout(function () { colors(); if (still.matches) paintStill(); }, 600); }

  size(); colors(); start();
  addEventListener('resize', function () { size(); if (still.matches) paintStill(); });
  new MutationObserver(refresh).observe(root, { attributes: true, attributeFilter: ['data-sky', 'data-theme'] });
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change', refresh);
  still.addEventListener('change', start);
})();
