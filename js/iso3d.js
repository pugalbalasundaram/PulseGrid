/* PulseGrid — isometric 3D city hero (canvas, self-contained, no dependencies).
   Ink + off-white + electric lime only. Animated traffic packets + metro line. */
(function () {
  "use strict";
  var canvas = document.getElementById("isoCity");
  if (!canvas) return;
  var ctx = canvas.getContext("2d");
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var INK = "#0a0a0b", PAPER = "#f4f2ec", LIME = "#c8f542";
  var W = 0, H = 0, DPR = Math.min(2, window.devicePixelRatio || 1);
  var buildings = [], packets = [], t = 0, raf = null, onScreen = true;

  function seedRand(seed) { var s = seed; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function build() {
    var rnd = seedRand(20261226); buildings = []; packets = [];
    for (var gx = -5; gx <= 5; gx++) for (var gy = -5; gy <= 5; gy++) {
      if (Math.abs(gx) === 0 || Math.abs(gy) === 2) continue; // avenues
      var d = Math.sqrt(gx * gx + gy * gy);
      var h = Math.max(0.35, 2.6 - d * 0.34 + rnd() * 1.15);
      buildings.push({ gx: gx, gy: gy, h: h, lit: rnd() });
    }
    buildings.sort(function (a, b) { return (a.gx + a.gy) - (b.gx + b.gy); });
    for (var i = 0; i < 26; i++) packets.push({ lane: i % 2 ? "x" : "y", pos: rnd() * 11 - 5.5,
      speed: 0.012 + rnd() * 0.03, dir: i % 3 ? 1 : -1, lime: i % 4 === 0 });
  }
  function resize() {
    var r = canvas.getBoundingClientRect();
    W = Math.max(320, r.width); H = Math.max(300, r.height);
    canvas.width = W * DPR; canvas.height = H * DPR;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function proj(gx, gy, z, s, cx, cy) {
    return [cx + (gx - gy) * s * 0.866, cy + (gx + gy) * s * 0.5 - z * s];
  }
  function poly(pts, fill, stroke) {
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function shade(hex, f) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.min(255, ((n >> 16) & 255) * f), g = Math.min(255, ((n >> 8) & 255) * f), b = Math.min(255, (n & 255) * f);
    return "rgb(" + (r | 0) + "," + (g | 0) + "," + (b | 0) + ")";
  }
  var lastFrame = 0;
  function draw(now) {
    if (!reduced && now && now - lastFrame < 33) { raf = requestAnimationFrame(draw); return; }
    lastFrame = now || 0;
    t += reduced ? 0 : 0.032;
    ctx.clearRect(0, 0, W, H);
    var s = Math.min(W, H) / 15.5, cx = W * 0.52, cy = H * 0.30;
    // ground diamond + grid
    var g = [proj(-6.2, -6.2, 0, s, cx, cy), proj(6.2, -6.2, 0, s, cx, cy),
             proj(6.2, 6.2, 0, s, cx, cy), proj(-6.2, 6.2, 0, s, cx, cy)];
    poly(g, "rgba(244,242,236,0.045)", "rgba(244,242,236,0.16)");
    ctx.strokeStyle = "rgba(244,242,236,0.07)";
    for (var i = -6; i <= 6; i++) {
      var a = proj(i, -6.2, 0, s, cx, cy), b = proj(i, 6.2, 0, s, cx, cy);
      var c = proj(-6.2, i, 0, s, cx, cy), d = proj(6.2, i, 0, s, cx, cy);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke();
    }
    // lime avenues
    ctx.strokeStyle = "rgba(200,245,66,0.55)"; ctx.lineWidth = 2;
    [[0, -6.2, 0, 6.2], [-6.2, 2, 6.2, 2]].forEach(function (L) {
      var p = proj(L[0], L[1], 0.02, s, cx, cy), q = proj(L[2], L[3], 0.02, s, cx, cy);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    });
    ctx.lineWidth = 1;
    // buildings
    buildings.forEach(function (bd) {
      var w = 0.36, x = bd.gx, y = bd.gy, h = bd.h * (1 + Math.sin(t * 0.7 + bd.lit * 6) * 0.012);
      var top = [proj(x - w, y - w, h, s, cx, cy), proj(x + w, y - w, h, s, cx, cy),
                 proj(x + w, y + w, h, s, cx, cy), proj(x - w, y + w, h, s, cx, cy)];
      var left = [proj(x - w, y + w, 0, s, cx, cy), proj(x + w, y + w, 0, s, cx, cy), top[2], top[3]];
      var right = [proj(x + w, y - w, 0, s, cx, cy), proj(x + w, y + w, 0, s, cx, cy), top[2], top[1]];
      poly(left, shade("#232326", 1), "rgba(244,242,236,0.10)");
      poly(right, shade("#343438", 1), "rgba(244,242,236,0.10)");
      poly(top, bd.lit > 0.86 ? LIME : shade("#4a4a4f", 1), "rgba(244,242,236,0.18)");
      // lit windows
      if (bd.lit > 0.45) {
        ctx.fillStyle = "rgba(200,245,66,0.85)";
        for (var wy = 0.35; wy < h - 0.2; wy += 0.42) {
          var p = proj(x + w + 0.01, y + (bd.lit - 0.5) * 0.4, wy, s, cx, cy);
          ctx.fillRect(p[0] - 1.4, p[1] - 1.4, 2.8, 2.8);
        }
      }
    });
    // moving traffic packets along avenues
    packets.forEach(function (p) {
      if (!reduced) { p.pos += p.speed * p.dir; if (p.pos > 6.2) p.pos = -6.2; if (p.pos < -6.2) p.pos = 6.2; }
      var pt = p.lane === "x" ? proj(0, p.pos, 0.06, s, cx, cy) : proj(p.pos, 2, 0.06, s, cx, cy);
      ctx.beginPath(); ctx.arc(pt[0], pt[1], p.lime ? 3.4 : 2.4, 0, Math.PI * 2);
      ctx.fillStyle = p.lime ? LIME : PAPER; ctx.fill();
      ctx.beginPath(); ctx.arc(pt[0], pt[1], p.lime ? 8 : 5, 0, Math.PI * 2);
      ctx.fillStyle = p.lime ? "rgba(200,245,66,0.18)" : "rgba(244,242,236,0.12)"; ctx.fill();
    });
    // rotating wireframe orb top-right
    var ox = W * 0.86, oy = H * 0.20, R = Math.min(W, H) * 0.085;
    ctx.strokeStyle = "rgba(200,245,66,0.8)";
    for (var k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.ellipse(ox, oy, R, R * Math.abs(Math.cos(t * 0.6 + k * Math.PI / 3)) + 2, k * Math.PI / 3, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(ox, oy, 3, 0, Math.PI * 2); ctx.fillStyle = LIME; ctx.fill();
    if (!reduced && onScreen) raf = requestAnimationFrame(draw);
  }
  build(); resize(); draw();
  window.addEventListener("resize", function () { resize(); if (reduced) draw(); });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      onScreen = es[0].isIntersecting;
      if (onScreen && !reduced && !document.hidden) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
      else if (raf) cancelAnimationFrame(raf);
    }).observe(canvas);
  }
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && raf) cancelAnimationFrame(raf);
    else if (!reduced) { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); }
  });
  // parallax tilt on hero visual
  var wrap = canvas.parentElement;
  if (wrap && !reduced && window.matchMedia("(pointer:fine)").matches) {
    wrap.addEventListener("pointermove", function (e) {
      var r = wrap.getBoundingClientRect();
      var rx = ((e.clientY - r.top) / r.height - 0.5) * -7;
      var ry = ((e.clientX - r.left) / r.width - 0.5) * 9;
      canvas.style.transform = "perspective(1100px) rotateX(" + rx + "deg) rotateY(" + ry + "deg)";
    });
    wrap.addEventListener("pointerleave", function () { canvas.style.transform = ""; });
  }
})();
