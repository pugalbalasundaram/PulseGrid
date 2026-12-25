/* PulseGrid — canvas charts (vanilla JS, no CDN, offline-capable).
 *
 * window.PulseGridCharts = {
 *   sparkline(canvas, data, { color, fill }),
 *   barChart(canvas, labels, values, { colors, max }),
 *   donut(canvas, segments, { centerText, centerLabel, legend }),
 *   gauge(canvas, value0to1, { label, color })
 * }
 *
 * Every chart is devicePixelRatio-aware, animates in over ~600 ms with an
 * ease-out curve (instantly when the user prefers reduced motion), uses a
 * dark-theme palette with light-gray labels, and safely no-ops on a
 * zero-size or missing canvas.
 */
(function (global) {
  'use strict';

  var DURATION = 600;
  var TEXT = '#d8d5cc';
  var MUTED = '#a9a9ad';
  var GRID = 'rgba(148,163,184,0.16)';
  var FONT = 'Poppins, system-ui, sans-serif';
  var DEFAULT_COLORS = ['#c8f542', '#c8f542', '#c8f542', '#f4f2ec', '#d8d5cc', '#c8f542', '#c8f542', '#f4f2ec'];

  var running = typeof WeakMap !== 'undefined' ? new WeakMap() : null;

  /* ------------------------------------------------------------------ utils */

  function clamp(v, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }

  function numbers(data) {
    if (!Array.isArray(data)) return [];
    return data.map(function (d) {
      if (d && typeof d === 'object') return Number(d.value != null ? d.value : d.y);
      return Number(d);
    }).filter(function (n) { return isFinite(n); });
  }

  function prefersReducedMotion() {
    try {
      return typeof window !== 'undefined' && window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) { return false; }
  }

  /**
   * Size the canvas backing store for the device pixel ratio.
   * Returns { ctx, width, height } in CSS pixels, or null when the canvas
   * has no usable size yet (hidden / not laid out) — callers then no-op.
   */
  function setup(canvas) {
    if (!canvas || typeof canvas.getContext !== 'function') return null;
    var width = canvas.clientWidth || 0;
    var height = canvas.clientHeight || 0;
    if (!width || !height) {
      // Fall back to explicit width/height attributes, if any were set.
      width = Number(canvas.getAttribute && canvas.getAttribute('width')) || 0;
      height = Number(canvas.getAttribute && canvas.getAttribute('height')) || 0;
    }
    if (!width || !height) return null; // guard zero-size canvas

    var dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1;
    dpr = clamp(dpr, 1, 3);
    var targetW = Math.round(width * dpr);
    var targetH = Math.round(height * dpr);
    if (canvas.width !== targetW) canvas.width = targetW;
    if (canvas.height !== targetH) canvas.height = targetH;

    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    return { ctx: ctx, width: width, height: height, dpr: dpr };
  }

  /** Animate draw(progress 0→1); cancels any animation already on this canvas. */
  function animate(canvas, draw) {
    if (running && running.has(canvas)) {
      cancelAnimationFrame(running.get(canvas));
      running.delete(canvas);
    }
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      draw(1);
      return;
    }
    var start = null;
    function frame(ts) {
      if (start == null) start = ts;
      var t = clamp((ts - start) / DURATION, 0, 1);
      var eased = 1 - Math.pow(1 - t, 3); // easeOutCubic
      draw(eased);
      if (t < 1) {
        var id = requestAnimationFrame(frame);
        if (running) running.set(canvas, id);
      } else if (running) {
        running.delete(canvas);
      }
    }
    var first = requestAnimationFrame(frame);
    if (running) running.set(canvas, first);
  }

  function emptyState(ctx, width, height, message) {
    ctx.save();
    ctx.fillStyle = MUTED;
    ctx.font = '13px ' + FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(message || 'No data', width / 2, height / 2);
    ctx.restore();
  }

  function roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function truncate(ctx, text, maxWidth) {
    text = String(text == null ? '' : text);
    if (ctx.measureText(text).width <= maxWidth) return text;
    while (text.length > 1 && ctx.measureText(text + '…').width > maxWidth) {
      text = text.slice(0, -1);
    }
    return text + '…';
  }

  function formatValue(v) {
    if (!isFinite(v)) return '—';
    if (Math.abs(v) >= 1000) return (Math.round(v / 100) / 10).toString().replace(/\.0$/, '') + 'k';
    if (Math.abs(v) < 10 && v % 1 !== 0) return v.toFixed(1);
    return String(Math.round(v));
  }

  /* -------------------------------------------------------------- sparkline */

  /**
   * sparkline(canvas, data, { color, fill, min, max, showDots, label })
   * data: number[] (or [{ value }]). fill defaults to a translucent wash
   * of `color`; pass fill:false for a bare line.
   */
  function sparkline(canvas, data, opts) {
    opts = opts || {};
    var values = numbers(data);
    var color = opts.color || '#c8f542';
    animate(canvas, function (progress) {
      var s = setup(canvas);
      if (!s) return;
      var ctx = s.ctx, width = s.width, height = s.height;
      if (!values.length) { emptyState(ctx, width, height, opts.emptyText); return; }

      var padX = 6, padTop = 10, padBottom = 8;
      var min = opts.min != null ? Number(opts.min) : Math.min.apply(null, values);
      var max = opts.max != null ? Number(opts.max) : Math.max.apply(null, values);
      if (max === min) { max = min + 1; min = min - 1; }
      var span = max - min;
      var innerW = Math.max(1, width - padX * 2);
      var innerH = Math.max(1, height - padTop - padBottom);

      function px(i) {
        return values.length === 1 ? width / 2 : padX + (i / (values.length - 1)) * innerW;
      }
      function py(v) { return padTop + (1 - (v - min) / span) * innerH; }

      // Faint baseline grid (min / mid / max).
      ctx.save();
      ctx.strokeStyle = GRID;
      ctx.lineWidth = 1;
      [0, 0.5, 1].forEach(function (f) {
        var y = padTop + f * innerH;
        ctx.beginPath(); ctx.moveTo(padX, y); ctx.lineTo(width - padX, y); ctx.stroke();
      });
      ctx.restore();

      // Reveal left→right by clipping to the animated width.
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, padX + innerW * progress + 8, height);
      ctx.clip();

      var points = values.map(function (v, i) { return [px(i), py(v)]; });

      if (opts.fill !== false && points.length > 1) {
        var gradient = ctx.createLinearGradient(0, padTop, 0, height - padBottom);
        gradient.addColorStop(0, (typeof opts.fill === 'string' ? opts.fill : hexA(color, 0.34)));
        gradient.addColorStop(1, hexA(color, 0.02));
        ctx.beginPath();
        ctx.moveTo(points[0][0], height - padBottom);
        smoothPath(ctx, points);
        ctx.lineTo(points[points.length - 1][0], height - padBottom);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }

      ctx.beginPath();
      if (points.length === 1) {
        ctx.moveTo(points[0][0] - 14, points[0][1]);
        ctx.lineTo(points[0][0] + 14, points[0][1]);
      } else {
        smoothPath(ctx, points);
      }
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.shadowColor = color;
      ctx.shadowBlur = 7;
      ctx.stroke();
      ctx.shadowBlur = 0;

      if (opts.showDots) {
        ctx.fillStyle = '#0a0a0b';
        points.forEach(function (p) {
          ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, Math.PI * 2);
          ctx.fill(); ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.stroke();
        });
      }
      ctx.restore();

      // End dot + last value once the line has (mostly) arrived.
      if (progress > 0.85) {
        var last = points[points.length - 1];
        ctx.save();
        ctx.beginPath(); ctx.arc(last[0], last[1], 7, 0, Math.PI * 2);
        ctx.fillStyle = hexA(color, 0.25); ctx.fill();
        ctx.beginPath(); ctx.arc(last[0], last[1], 3.6, 0, Math.PI * 2);
        ctx.fillStyle = color; ctx.fill();
        ctx.strokeStyle = '#f4f2ec'; ctx.lineWidth = 1.4; ctx.stroke();
        if (opts.label !== false && height >= 44) {
          ctx.fillStyle = TEXT;
          ctx.font = '600 12px ' + FONT;
          ctx.textAlign = last[0] > width - 44 ? 'right' : 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(formatValue(values[values.length - 1]),
            clamp(last[0], 16, width - 6), Math.max(12, last[1] - 9));
        }
        ctx.restore();
      }
    });
  }

  /** Smooth polyline through points using midpoint quadratics. */
  function smoothPath(ctx, points) {
    ctx.moveTo(points[0][0], points[0][1]);
    if (points.length === 2) { ctx.lineTo(points[1][0], points[1][1]); return; }
    for (var i = 1; i < points.length - 1; i++) {
      var midX = (points[i][0] + points[i + 1][0]) / 2;
      var midY = (points[i][1] + points[i + 1][1]) / 2;
      ctx.quadraticCurveTo(points[i][0], points[i][1], midX, midY);
    }
    var last = points[points.length - 1];
    ctx.lineTo(last[0], last[1]);
  }

  /** #rrggbb + alpha → rgba(); non-hex colours pass through unchanged. */
  function hexA(color, alpha) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(color || ''));
    if (!m) return color;
    var n = parseInt(m[1], 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + alpha + ')';
  }

  /* --------------------------------------------------------------- barChart */

  /**
   * barChart(canvas, labels, values, { colors, max, unit })
   * colors: a single colour or an array cycled per bar.
   */
  function barChart(canvas, labels, values, opts) {
    opts = opts || {};
    var vals = numbers(values);
    var labs = Array.isArray(labels) ? labels : [];
    var colors = Array.isArray(opts.colors) && opts.colors.length
      ? opts.colors
      : [opts.colors || opts.color || '#c8f542'];
    animate(canvas, function (progress) {
      var s = setup(canvas);
      if (!s) return;
      var ctx = s.ctx, width = s.width, height = s.height;
      if (!vals.length) { emptyState(ctx, width, height, opts.emptyText); return; }

      var padLeft = 8, padRight = 8, padTop = 22;
      var labelH = labs.length ? 20 : 8;
      var baseY = height - labelH;
      var innerH = Math.max(1, baseY - padTop);
      var max = opts.max != null ? Number(opts.max) : Math.max.apply(null, vals.concat([0]));
      if (!isFinite(max) || max <= 0) max = 1;

      // Gridlines + value hints at 0 / 50% / 100% of max.
      ctx.save();
      ctx.font = '11px ' + FONT;
      [0, 0.5, 1].forEach(function (f) {
        var y = baseY - f * innerH;
        ctx.strokeStyle = GRID;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(padLeft, y); ctx.lineTo(width - padRight, y); ctx.stroke();
        if (f > 0 && width >= 180) {
          ctx.fillStyle = MUTED;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'bottom';
          ctx.fillText(formatValue(max * f) + (opts.unit || ''), padLeft + 2, y - 2);
        }
      });
      ctx.restore();

      var slot = (width - padLeft - padRight) / vals.length;
      var barW = clamp(slot * 0.62, 4, 54);

      vals.forEach(function (v, i) {
        var cx = padLeft + slot * i + slot / 2;
        var h = clamp(v / max, 0, 1) * innerH * progress;
        var color = colors[i % colors.length];
        if (h > 0.5) {
          var gradient = ctx.createLinearGradient(0, baseY - h, 0, baseY);
          gradient.addColorStop(0, color);
          gradient.addColorStop(1, hexA(color, 0.45));
          roundedRect(ctx, cx - barW / 2, baseY - h, barW, h, Math.min(6, barW / 2));
          ctx.fillStyle = gradient;
          ctx.fill();
        }
        // Value label above the bar.
        ctx.save();
        ctx.fillStyle = TEXT;
        ctx.font = '600 12px ' + FONT;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.globalAlpha = progress;
        ctx.fillText(formatValue(v) + (opts.unit || ''), cx, baseY - h - 4);
        ctx.restore();
        // Category label below the axis.
        if (labs[i] != null) {
          ctx.save();
          ctx.fillStyle = MUTED;
          ctx.font = '11.5px ' + FONT;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(truncate(ctx, labs[i], Math.max(24, slot - 4)), cx, baseY + 5);
          ctx.restore();
        }
      });

      // Axis.
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(padLeft, baseY + 0.5); ctx.lineTo(width - padRight, baseY + 0.5); ctx.stroke();
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ donut */

  /**
   * donut(canvas, segments, { centerText, centerLabel, legend })
   * segments: [{ label, value, color }] — colours default from the palette.
   */
  function donut(canvas, segments, opts) {
    opts = opts || {};
    var segs = (Array.isArray(segments) ? segments : [])
      .map(function (seg, i) {
        return {
          label: seg && seg.label != null ? String(seg.label) : 'Segment ' + (i + 1),
          value: Math.max(0, Number(seg && seg.value) || 0),
          color: (seg && seg.color) || DEFAULT_COLORS[i % DEFAULT_COLORS.length]
        };
      })
      .filter(function (seg) { return seg.value > 0; });
    var total = segs.reduce(function (sum, seg) { return sum + seg.value; }, 0);

    animate(canvas, function (progress) {
      var s = setup(canvas);
      if (!s) return;
      var ctx = s.ctx, width = s.width, height = s.height;
      if (!segs.length || total <= 0) { emptyState(ctx, width, height, opts.emptyText); return; }

      var showLegend = !!opts.legend && width >= 250;
      var chartW = showLegend ? Math.min(width * 0.52, height) : width;
      var cx = chartW / 2, cy = height / 2;
      var radius = Math.max(10, Math.min(chartW, height) / 2 - 10);
      var thickness = clamp(radius * 0.34, 10, 34);
      var gap = segs.length > 1 ? 0.035 : 0; // radians between segments

      // Track ring behind the segments.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius - thickness / 2, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148,163,184,0.14)';
      ctx.lineWidth = thickness;
      ctx.stroke();
      ctx.restore();

      var start = -Math.PI / 2;
      var sweepTotal = Math.PI * 2 * progress;
      var drawn = 0;
      segs.forEach(function (seg) {
        var sweep = (seg.value / total) * Math.PI * 2;
        var visible = clamp(sweepTotal - drawn, 0, sweep);
        drawn += sweep;
        if (visible <= gap) { start += sweep; return; }
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius - thickness / 2,
          start + gap / 2, start + visible - gap / 2);
        ctx.strokeStyle = seg.color;
        ctx.lineWidth = thickness;
        ctx.shadowColor = seg.color;
        ctx.shadowBlur = 6;
        ctx.stroke();
        ctx.restore();
        start += sweep;
      });

      // Centre text.
      var centerText = opts.centerText != null ? String(opts.centerText) : formatValue(total);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4f2ec';
      var fontSize = clamp(radius * 0.42, 15, 34);
      ctx.font = '700 ' + fontSize + 'px ' + FONT;
      ctx.textBaseline = opts.centerLabel ? 'bottom' : 'middle';
      ctx.fillText(truncate(ctx, centerText, (radius - thickness) * 1.9),
        cx, opts.centerLabel ? cy + 2 : cy);
      if (opts.centerLabel) {
        ctx.fillStyle = MUTED;
        ctx.font = '12px ' + FONT;
        ctx.textBaseline = 'top';
        ctx.fillText(truncate(ctx, opts.centerLabel, (radius - thickness) * 1.9), cx, cy + 5);
      }
      ctx.restore();

      if (showLegend) {
        var lx = chartW + 14;
        var rowH = 22;
        var ly = cy - (segs.length * rowH) / 2 + rowH / 2;
        ctx.save();
        ctx.font = '12.5px ' + FONT;
        ctx.textBaseline = 'middle';
        segs.forEach(function (seg, i) {
          var y = ly + i * rowH;
          ctx.fillStyle = seg.color;
          roundedRect(ctx, lx, y - 5, 10, 10, 3);
          ctx.fill();
          ctx.fillStyle = TEXT;
          ctx.textAlign = 'left';
          var pct = Math.round((seg.value / total) * 100);
          ctx.fillText(
            truncate(ctx, seg.label, width - lx - 62) + '  ' + pct + '%',
            lx + 17, y);
        });
        ctx.restore();
      }
    });
  }

  /* ------------------------------------------------------------------ gauge */

  /**
   * gauge(canvas, value0to1, { label, color, centerText })
   * Colour defaults to green → amber → red by value.
   */
  function gauge(canvas, value, opts) {
    opts = opts || {};
    var target = clamp(value, 0, 1);
    // Accept a 0–100 percentage too, for caller convenience.
    if (Number(value) > 1) target = clamp(Number(value) / 100, 0, 1);
    var color = opts.color || (target < 0.45 ? '#c8f542' : target < 0.75 ? '#f4f2ec' : '#d8d5cc');

    animate(canvas, function (progress) {
      var s = setup(canvas);
      if (!s) return;
      var ctx = s.ctx, width = s.width, height = s.height;
      var shown = target * progress;

      var labelH = opts.label ? 22 : 6;
      var radius = Math.max(12, Math.min(width / 2 - 14, height - labelH - 12));
      var cx = width / 2;
      var cy = radius + 12;
      var thickness = clamp(radius * 0.2, 9, 24);
      var arcR = radius - thickness / 2;

      // Track.
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, arcR, Math.PI, Math.PI * 2);
      ctx.strokeStyle = 'rgba(148,163,184,0.16)';
      ctx.lineWidth = thickness;
      ctx.stroke();
      ctx.restore();

      // Coloured value arc.
      if (shown > 0.001) {
        ctx.save();
        var gradient = ctx.createLinearGradient(cx - radius, cy, cx + radius, cy);
        gradient.addColorStop(0, hexA(color, 0.55));
        gradient.addColorStop(1, color);
        ctx.beginPath();
        ctx.arc(cx, cy, arcR, Math.PI, Math.PI + shown * Math.PI);
        ctx.strokeStyle = gradient;
        ctx.lineWidth = thickness;
        ctx.shadowColor = color;
        ctx.shadowBlur = 9;
        ctx.stroke();
        ctx.restore();
      }

      // Ticks at 0 / 25 / 50 / 75 / 100%.
      ctx.save();
      ctx.strokeStyle = 'rgba(148,163,184,0.55)';
      ctx.lineWidth = 1.6;
      [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
        var a = Math.PI + f * Math.PI;
        var r1 = radius + 3, r2 = radius + 9;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        ctx.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2);
        ctx.stroke();
      });
      ctx.fillStyle = MUTED;
      ctx.font = '11px ' + FONT;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';
      ctx.fillText('0', cx - radius, cy + 4);
      ctx.fillText('100', cx + radius, cy + 4);
      ctx.restore();

      // Needle.
      var angle = Math.PI + shown * Math.PI;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(angle) * (arcR - thickness * 0.7),
                 cy + Math.sin(angle) * (arcR - thickness * 0.7));
      ctx.strokeStyle = '#f4f2ec';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = color; ctx.fill();
      ctx.strokeStyle = '#f4f2ec'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.restore();

      // Centre value + label.
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#f4f2ec';
      ctx.font = '700 ' + clamp(radius * 0.34, 16, 32) + 'px ' + FONT;
      ctx.textBaseline = 'bottom';
      var centerText = opts.centerText != null
        ? String(opts.centerText)
        : Math.round(shown * 100) + '%';
      ctx.fillText(centerText, cx, cy - 12);
      if (opts.label) {
        ctx.fillStyle = MUTED;
        ctx.font = '12.5px ' + FONT;
        ctx.textBaseline = 'top';
        ctx.fillText(truncate(ctx, opts.label, width - 16), cx, cy + 14);
      }
      ctx.restore();
    });
  }

  /* ------------------------------------------------------------------ export */

  var PulseGridCharts = {
    sparkline: sparkline,
    barChart: barChart,
    donut: donut,
    gauge: gauge,
    // Exposed for tests / reuse.
    _setup: setup,
    _formatValue: formatValue,
    DEFAULT_COLORS: DEFAULT_COLORS
  };

  global.PulseGridCharts = PulseGridCharts;
  if (typeof module !== 'undefined' && module.exports) module.exports = PulseGridCharts;
})(typeof window !== 'undefined' ? window : globalThis);
