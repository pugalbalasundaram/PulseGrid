/* PulseGrid — schematic live map (vanilla JS + inline SVG, no CDN).
 *
 * window.PulseGridMap = { render(container, opts), update(sim), highlightZone(id) }
 *
 * render(container, { zones, corridors, metroLines, sim, onZoneSelect })
 *   zones:      [{ id, name, x, y, type }]        x/y are 0–100, scaled to a 1000×1000 viewBox
 *   corridors:  [{ id, from, to }]                from/to are zone ids (a/b, source/target also accepted)
 *   metroLines: [{ id, name, color, stations: [{ name, x, y }] }]  (optional — a built-in
 *               schematic Blue + Green line is drawn when omitted)
 *   sim:        { zones: { [id]: { congestion } }, corridors: { [id]: { congestion } } }
 *               congestion may be 0–1 or 0–100.
 *   onZoneSelect(zone): called when a zone node is clicked / activated by keyboard.
 *
 * The map is schematic and not to scale: the Bay of Bengal sits to the east,
 * the Cooum and Adyar rivers cross the city, and zone positions come from data.
 */
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  /* ------------------------------------------------------------------ utils */

  function clamp(v, lo, hi) {
    v = Number(v);
    if (!isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }

  /** Congestion may arrive as 0–1 or 0–100; always return 0–1. */
  function normalizeCongestion(v) {
    if (v == null || !isFinite(Number(v))) return 0;
    v = Number(v);
    if (v > 1) v = v / 100;
    return clamp(v, 0, 1);
  }

  function hexToRgb(hex) {
    var n = parseInt(hex.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function mix(a, b, t) {
    var ca = hexToRgb(a), cb = hexToRgb(b);
    var r = Math.round(ca[0] + (cb[0] - ca[0]) * t);
    var g = Math.round(ca[1] + (cb[1] - ca[1]) * t);
    var bl = Math.round(ca[2] + (cb[2] - ca[2]) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  /** green (free) → amber (busy) → red (jammed) */
  function congestionColor(v) {
    var c = normalizeCongestion(v);
    if (c < 0.5) return mix('#c8f542', '#f4f2ec', c / 0.5);
    return mix('#f4f2ec', '#f4f2ec', (c - 0.5) / 0.5);
  }

  function congestionLabel(v) {
    var c = normalizeCongestion(v);
    if (c < 0.35) return 'Free-flowing';
    if (c < 0.6) return 'Moderate';
    if (c < 0.8) return 'Heavy';
    return 'Severe';
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function zoneName(z) { return z.name || z.label || z.title || z.id || 'Zone'; }
  function sx(x) { return clamp(x, 0, 100) * 10; }
  function sy(y) { return clamp(y, 0, 100) * 10; }

  var TYPE_STYLE = {
    hub:        { r: 15, color: '#c8f542' },
    airport:    { r: 15, color: '#c8f542' },
    metro:      { r: 13, color: '#d8d5cc' },
    commercial: { r: 12, color: '#c8f542' },
    it:         { r: 12, color: '#c8f542' },
    tech:       { r: 12, color: '#c8f542' },
    industrial: { r: 11, color: '#f4f2ec' },
    port:       { r: 12, color: '#c8f542' },
    beach:      { r: 11, color: '#c8f542' },
    residential:{ r: 10, color: '#a9a9ad' },
    education:  { r: 10, color: '#d8d5cc' },
    health:     { r: 10, color: '#c8f542' }
  };
  function typeStyle(type) {
    return TYPE_STYLE[String(type || '').toLowerCase()] || { r: 11, color: '#c8f542' };
  }

  /* ------------------------------------------------- built-in metro schematic */
  /* Station coordinates are schematic (0–100 space), shaped after the real
     Chennai Metro Blue line (Wimco Nagar → Airport) and Green line
     (Central → St. Thomas Mount). Only key stations get labels. */

  function st(name, x, y, key) { return { name: name, x: x, y: y, key: !!key }; }

  var DEFAULT_METRO = [
    {
      id: 'blue', name: 'Blue Line', color: '#c8f542',
      stations: [
        st('Wimco Nagar', 68, 6, true), st('Tiruvottiyur', 66, 12),
        st('Tondiarpet', 64, 20), st('Washermanpet', 62, 26),
        st('Mannadi', 63, 32), st('Central', 58, 36, true),
        st('LIC', 60, 42), st('Thousand Lights', 59, 47),
        st('AG-DMS', 57, 52), st('Teynampet', 55, 57),
        st('Nandanam', 54, 62), st('Saidapet', 50, 68),
        st('Little Mount', 48, 72), st('Guindy', 44, 76, true),
        st('Alandur', 40, 80, true), st('Nanganallur Road', 36, 84),
        st('Meenambakkam', 30, 88), st('Airport', 26, 92, true)
      ]
    },
    {
      id: 'green', name: 'Green Line', color: '#f4f2ec',
      stations: [
        st('Central', 58, 36, true), st('Egmore', 52, 38, true),
        st('Nehru Park', 47, 40), st('Kilpauk', 42, 43),
        st("Pachaiyappa's College", 38, 45), st('Shenoy Nagar', 34, 47),
        st('Anna Nagar East', 30, 44), st('Anna Nagar Tower', 26, 42, true),
        st('Thirumangalam', 23, 47), st('Koyambedu', 24, 54, true),
        st('CMBT', 25, 58), st('Arumbakkam', 28, 62),
        st('Vadapalani', 30, 66, true), st('Ashok Nagar', 33, 70),
        st('Ekkattuthangal', 36, 74), st('Alandur', 40, 80, true),
        st('St. Thomas Mount', 42, 86, true)
      ]
    }
  ];

  /** Accept metroLines in a few common shapes; fall back to the schematic. */
  function normalizeMetro(metroLines) {
    if (!Array.isArray(metroLines) || !metroLines.length) return DEFAULT_METRO;
    var lines = metroLines.map(function (line, i) {
      var raw = line.stations || line.stops || line.points || line.path || [];
      var stations = raw.map(function (s) {
        if (Array.isArray(s)) return { name: s[2] || '', x: s[0], y: s[1], key: !!s[2] };
        return {
          name: s.name || s.label || '', x: s.x, y: s.y,
          key: !!(s.key || s.major || s.labelled)
        };
      }).filter(function (s) { return isFinite(Number(s.x)) && isFinite(Number(s.y)); });
      // If nothing is flagged as a key station, label the termini + every 4th.
      if (stations.length && !stations.some(function (s) { return s.key && s.name; })) {
        stations.forEach(function (s, j) {
          s.key = !!s.name && (j === 0 || j === stations.length - 1 || j % 4 === 0);
        });
      }
      return {
        id: line.id || ('line-' + i),
        name: line.name || line.label || ('Line ' + (i + 1)),
        color: line.color || (i % 2 ? '#c8f542' : '#c8f542'),
        stations: stations
      };
    }).filter(function (l) { return l.stations.length > 1; });
    return lines.length ? lines : DEFAULT_METRO;
  }

  /* ------------------------------------------------------------------- state */

  var state = {
    container: null,
    zonesById: {},
    zoneEls: {},       // id -> { group, halo, pulse, core, label }
    corridorEls: {},   // id -> { glow, line, flow, fromId, toId }
    congestion: {},    // id -> last known 0–1 (zones and corridors)
    onZoneSelect: null,
    highlightedId: null,
    highlightEl: null,
    tooltip: null
  };

  function simCongestion(sim, kind, id) {
    if (!sim || !sim[kind] || sim[kind][id] == null) return null;
    var entry = sim[kind][id];
    if (typeof entry === 'number') return normalizeCongestion(entry);
    return normalizeCongestion(
      entry.congestion != null ? entry.congestion
        : entry.level != null ? entry.level
        : entry.value);
  }

  /* ------------------------------------------------------------------ render */

  function wavePath(y, x0, len) {
    // A gentle double-hump wave segment.
    return 'M' + x0 + ',' + y +
      ' q' + (len * 0.25) + ',-9 ' + (len * 0.5) + ',0' +
      ' t' + (len * 0.5) + ',0';
  }

  function buildSvg(zones, corridors, metro, sim) {
    var i, z, c;
    var parts = [];

    parts.push(
      '<svg class="cbm-svg" viewBox="0 0 1000 1000" width="100%" height="100%" ' +
      'preserveAspectRatio="xMidYMid meet" role="img" ' +
      'aria-label="Schematic map of Chennai with zones, corridors and metro lines" ' +
      'xmlns="' + SVG_NS + '">'
    );

    /* ---- defs + animation styles (self-contained, works offline) ---- */
    parts.push(
      '<defs>' +
        '<linearGradient id="cbm-sea" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#1c1c1f"/><stop offset="0.55" stop-color="#222226"/>' +
          '<stop offset="1" stop-color="#2a2a2e"/>' +
        '</linearGradient>' +
        '<linearGradient id="cbm-land" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0" stop-color="#111113"/><stop offset="0.5" stop-color="#111113"/>' +
          '<stop offset="1" stop-color="#141416"/>' +
        '</linearGradient>' +
        '<radialGradient id="cbm-aurora" cx="0.3" cy="0.18" r="0.85">' +
          '<stop offset="0" stop-color="#c8f542" stop-opacity="0.16"/>' +
          '<stop offset="0.5" stop-color="#9dc72e" stop-opacity="0.08"/>' +
          '<stop offset="1" stop-color="#9dc72e" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<radialGradient id="cbm-halo">' +
          '<stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/>' +
          '<stop offset="0.45" stop-color="#ffffff" stop-opacity="0.28"/>' +
          '<stop offset="1" stop-color="#ffffff" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="cbm-legend" x1="0" y1="0" x2="1" y2="0">' +
          '<stop offset="0" stop-color="#c8f542"/><stop offset="0.5" stop-color="#f4f2ec"/>' +
          '<stop offset="1" stop-color="#f4f2ec"/>' +
        '</linearGradient>' +
        '<pattern id="cbm-grid" width="50" height="50" patternUnits="userSpaceOnUse">' +
          '<path d="M50,0 H0 V50" fill="none" stroke="#c8f542" stroke-opacity="0.07" stroke-width="1"/>' +
        '</pattern>' +
        '<filter id="cbm-glow" x="-60%" y="-60%" width="220%" height="220%">' +
          '<feGaussianBlur stdDeviation="5" result="b"/>' +
          '<feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>' +
        '</filter>' +
        '<clipPath id="cbm-land-clip">' +
          '<path d="M0,0 H705 C735,90 765,170 758,260 C752,345 735,410 762,500 ' +
          'C786,580 752,660 778,745 C800,820 772,905 786,1000 H0 Z"/>' +
        '</clipPath>' +
      '</defs>'
    );

    parts.push(
      '<style>' +
        '.cbm-svg{font-family:Poppins,system-ui,sans-serif;display:block}' +
        '.cbm-wave{animation:cbm-drift 7s ease-in-out infinite alternate}' +
        '.cbm-wave2{animation:cbm-drift 9s ease-in-out infinite alternate-reverse}' +
        '@keyframes cbm-drift{from{transform:translateX(-14px)}to{transform:translateX(14px)}}' +
        '.cbm-flow{stroke-dasharray:3 14;animation:cbm-dash 1.1s linear infinite}' +
        '.cbm-metroflow{stroke-dasharray:2 16;animation:cbm-dash 1.6s linear infinite}' +
        '@keyframes cbm-dash{to{stroke-dashoffset:-17}}' +
        '.cbm-pulse{transform-box:fill-box;transform-origin:center;animation:cbm-pulse 2.6s ease-out infinite}' +
        '@keyframes cbm-pulse{0%{transform:scale(0.55);opacity:0.75}70%{opacity:0}100%{transform:scale(2.1);opacity:0}}' +
        '.cbm-radar{transform-origin:580px 360px;animation:cbm-sweep 9s linear infinite}' +
        '@keyframes cbm-sweep{to{transform:rotate(360deg)}}' +
        '.cbm-highlight-ring{transform-box:fill-box;transform-origin:center;animation:cbm-hl 1.4s ease-out infinite}' +
        '@keyframes cbm-hl{0%{transform:scale(0.7);opacity:1}100%{transform:scale(1.9);opacity:0}}' +
        '.cbm-zone{cursor:pointer;outline:none}' +
        '.cbm-zone .cbm-core{transition:transform .18s ease;transform-box:fill-box;transform-origin:center}' +
        '.cbm-zone:hover .cbm-core,.cbm-zone:focus .cbm-core{transform:scale(1.28)}' +
        '.cbm-zone:hover .cbm-zlabel,.cbm-zone:focus .cbm-zlabel{fill:#ffffff}' +
        '.cbm-zlabel{paint-order:stroke;stroke:#0a0a0b;stroke-width:4px;stroke-linejoin:round}' +
        '.cbm-slabel{paint-order:stroke;stroke:#0a0a0b;stroke-width:3px;stroke-linejoin:round}' +
        '@media (prefers-reduced-motion:reduce){.cbm-wave,.cbm-wave2,.cbm-flow,.cbm-metroflow,' +
          '.cbm-pulse,.cbm-radar,.cbm-highlight-ring{animation:none}.cbm-train{display:none}}' +
      '</style>'
    );

    /* ---- base: sea, land, grid, aurora ---- */
    parts.push('<rect x="0" y="0" width="1000" height="1000" fill="#0a0a0b"/>');
    parts.push('<rect x="0" y="0" width="1000" height="1000" fill="url(#cbm-sea)"/>');

    // Animated waves in the Bay of Bengal.
    var waveRows = [70, 150, 235, 320, 410, 500, 590, 680, 770, 860, 940];
    for (i = 0; i < waveRows.length; i++) {
      var wy = waveRows[i];
      var wx = 800 + (i % 3) * 38;
      parts.push(
        '<path class="' + (i % 2 ? 'cbm-wave2' : 'cbm-wave') + '" d="' + wavePath(wy, wx, 120) +
        '" fill="none" stroke="#c8f542" stroke-opacity="' + (0.22 + (i % 4) * 0.05) +
        '" stroke-width="2.4" stroke-linecap="round"/>' +
        '<path class="' + (i % 2 ? 'cbm-wave' : 'cbm-wave2') + '" d="' + wavePath(wy + 34, wx + 46, 84) +
        '" fill="none" stroke="#c8f542" stroke-opacity="0.18" stroke-width="2" stroke-linecap="round"/>'
      );
    }

    // Land mass with a curved coastline.
    parts.push(
      '<path d="M0,0 H705 C735,90 765,170 758,260 C752,345 735,410 762,500 ' +
      'C786,580 752,660 778,745 C800,820 772,905 786,1000 H0 Z" ' +
      'fill="url(#cbm-land)" stroke="#c8f542" stroke-opacity="0.55" stroke-width="2.5"/>'
    );
    parts.push('<rect x="0" y="0" width="1000" height="1000" fill="url(#cbm-grid)" clip-path="url(#cbm-land-clip)"/>');
    parts.push('<rect x="0" y="0" width="1000" height="1000" fill="url(#cbm-aurora)"/>');

    // Soft green patches (parks / green cover) for texture.
    var parks = [[150, 300, 70, 42], [300, 880, 90, 50], [120, 620, 60, 38], [520, 150, 66, 40], [430, 560, 54, 34]];
    for (i = 0; i < parks.length; i++) {
      parts.push('<ellipse cx="' + parks[i][0] + '" cy="' + parks[i][1] + '" rx="' + parks[i][2] +
        '" ry="' + parks[i][3] + '" fill="#2a3312" fill-opacity="0.35"/>');
    }

    /* ---- rivers: Cooum (north) + Adyar (south) ---- */
    parts.push(
      '<path d="M0,392 C120,372 210,404 320,388 C430,372 500,398 600,382 C665,372 715,382 758,378" ' +
      'fill="none" stroke="#9dc72e" stroke-opacity="0.5" stroke-width="7" stroke-linecap="round"/>' +
      '<path d="M0,392 C120,372 210,404 320,388 C430,372 500,398 600,382 C665,372 715,382 758,378" ' +
      'fill="none" stroke="#e8f7b0" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round" class="cbm-flow"/>' +
      '<text x="318" y="376" fill="#e8f7b0" fill-opacity="0.75" font-size="14" letter-spacing="3">COOUM RIVER</text>'
    );
    parts.push(
      '<path d="M0,742 C130,716 240,752 360,730 C480,708 560,736 660,716 C712,706 748,716 786,706" ' +
      'fill="none" stroke="#9dc72e" stroke-opacity="0.5" stroke-width="8" stroke-linecap="round"/>' +
      '<path d="M0,742 C130,716 240,752 360,730 C480,708 560,736 660,716 C712,706 748,716 786,706" ' +
      'fill="none" stroke="#e8f7b0" stroke-opacity="0.55" stroke-width="2" stroke-linecap="round" class="cbm-flow"/>' +
      '<text x="368" y="756" fill="#e8f7b0" fill-opacity="0.75" font-size="14" letter-spacing="3">ADYAR RIVER</text>'
    );

    // Sea + beach labels.
    parts.push(
      '<text x="905" y="520" fill="#e8f7b0" fill-opacity="0.8" font-size="25" font-weight="600" ' +
      'letter-spacing="6" text-anchor="middle" transform="rotate(90 905 520)">BAY OF BENGAL</text>' +
      '<text x="742" y="585" fill="#e8f7b0" fill-opacity="0.65" font-size="13" letter-spacing="3" ' +
      'text-anchor="middle" transform="rotate(84 742 585)">MARINA BEACH</text>'
    );

    /* ---- radar sweep around Central ---- */
    parts.push(
      '<g aria-hidden="true">' +
        '<circle cx="580" cy="360" r="70" fill="none" stroke="#c8f542" stroke-opacity="0.16"/>' +
        '<circle cx="580" cy="360" r="130" fill="none" stroke="#c8f542" stroke-opacity="0.1"/>' +
        '<circle cx="580" cy="360" r="195" fill="none" stroke="#c8f542" stroke-opacity="0.06"/>' +
        '<g class="cbm-radar">' +
          '<path d="M580,360 L580,165 A195,195 0 0 1 678,191 Z" fill="#c8f542" fill-opacity="0.07"/>' +
          '<line x1="580" y1="360" x2="580" y2="165" stroke="#c8f542" stroke-opacity="0.4" stroke-width="1.6"/>' +
        '</g>' +
      '</g>'
    );

    /* ---- corridors (under metro + zones) ---- */
    parts.push('<g class="cbm-corridors">');
    corridors.forEach(function (cor) {
      var a = state.zonesById[cor.fromId], b = state.zonesById[cor.toId];
      if (!a || !b) return;
      var cong = simCongestion(sim, 'corridors', cor.id);
      if (cong == null) cong = normalizeCongestion(cor.congestion);
      state.congestion['corridor:' + cor.id] = cong;
      var color = congestionColor(cong);
      var x1 = sx(a.x), y1 = sy(a.y), x2 = sx(b.x), y2 = sy(b.y);
      // Slight curve so overlapping corridors stay readable.
      var mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      var dx = x2 - x1, dy = y2 - y1;
      var len = Math.sqrt(dx * dx + dy * dy) || 1;
      var bend = Math.min(46, len * 0.12);
      var cx = mx - (dy / len) * bend, cy = my + (dx / len) * bend;
      var d = 'M' + x1 + ',' + y1 + ' Q' + cx.toFixed(1) + ',' + cy.toFixed(1) + ' ' + x2 + ',' + y2;
      var title = esc(cor.name || (zoneName(a) + ' ↔ ' + zoneName(b))) +
        ' — ' + congestionLabel(cong) + ' (' + Math.round(cong * 100) + '%)';
      parts.push(
        '<path data-corridor-glow="' + esc(cor.id) + '" d="' + d + '" fill="none" stroke="' + color +
          '" stroke-opacity="0.22" stroke-width="11" stroke-linecap="round"/>' +
        '<path data-corridor="' + esc(cor.id) + '" d="' + d + '" fill="none" stroke="' + color +
          '" stroke-opacity="0.9" stroke-width="3.6" stroke-linecap="round"><title>' + title + '</title></path>' +
        '<path data-corridor-flow="' + esc(cor.id) + '" class="cbm-flow" d="' + d + '" fill="none" ' +
          'stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.6" stroke-linecap="round" pointer-events="none"/>'
      );
    });
    parts.push('</g>');

    /* ---- metro lines ---- */
    parts.push('<g class="cbm-metro">');
    metro.forEach(function (line) {
      var pts = line.stations.map(function (s) { return sx(s.x) + ',' + sy(s.y); }).join(' ');
      parts.push(
        '<polyline points="' + pts + '" fill="none" stroke="' + esc(line.color) +
          '" stroke-opacity="0.22" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>' +
        '<polyline points="' + pts + '" fill="none" stroke="' + esc(line.color) +
          '" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round">' +
          '<title>' + esc(line.name) + ' (Chennai Metro, schematic)</title></polyline>' +
        '<polyline class="cbm-metroflow" points="' + pts + '" fill="none" stroke="#ffffff" ' +
          'stroke-opacity="0.65" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" pointer-events="none"/>'
      );
      // Moving trains: two per line, opposite directions, looping the path.
      var trainPath = line.stations.map(function (s, i) { return (i ? 'L' : 'M') + sx(s.x) + ',' + sy(s.y); }).join(' ');
      var revPath = line.stations.slice().reverse().map(function (s, i) { return (i ? 'L' : 'M') + sx(s.x) + ',' + sy(s.y); }).join(' ');
      [trainPath, revPath].forEach(function (d, ti) {
        parts.push('<g class="cbm-train" pointer-events="none">' +
          '<circle r="10" fill="' + esc(line.color) + '" fill-opacity="0.25"/>' +
          '<rect x="-11" y="-6" width="22" height="12" rx="6" fill="#ffffff" stroke="' + esc(line.color) + '" stroke-width="3"/>' +
          '<circle cx="-5" cy="0" r="2.2" fill="' + esc(line.color) + '"/><circle cx="1" cy="0" r="2.2" fill="' + esc(line.color) + '"/><circle cx="7" cy="0" r="2.2" fill="' + esc(line.color) + '"/>' +
          '<animateMotion dur="' + (ti ? 26 : 22) + 's" begin="' + (ti ? -9 : -3) + 's" repeatCount="indefinite" rotate="auto" path="' + d + '"/></g>');
      });
      line.stations.forEach(function (s) {
        var x = sx(s.x), y = sy(s.y);
        parts.push(
          '<circle cx="' + x + '" cy="' + y + '" r="' + (s.key ? 5.5 : 3.6) + '" fill="#0a0a0b" ' +
          'stroke="' + esc(line.color) + '" stroke-width="2.2">' +
          (s.name ? '<title>' + esc(s.name) + ' — ' + esc(line.name) + '</title>' : '') + '</circle>'
        );
        if (s.key && s.name) {
          var anchor = x > 620 ? 'end' : 'start';
          var lx = anchor === 'end' ? x - 11 : x + 11;
          parts.push(
            '<text class="cbm-slabel" x="' + lx + '" y="' + (y + 4) + '" fill="' + esc(line.color) +
            '" fill-opacity="0.92" font-size="13.5" font-weight="600" text-anchor="' + anchor + '">' +
            esc(s.name) + '</text>'
          );
        }
      });
    });
    parts.push('</g>');

    /* ---- zone nodes ---- */
    parts.push('<g class="cbm-zones">');
    zones.forEach(function (zone, idx) {
      var x = sx(zone.x), y = sy(zone.y);
      var style = typeStyle(zone.type);
      var cong = simCongestion(sim, 'zones', zone.id);
      if (cong == null) cong = normalizeCongestion(zone.congestion);
      state.congestion['zone:' + zone.id] = cong;
      var haloColor = congestionColor(cong);
      var haloR = style.r + 14 + cong * 34;
      var anchor = x > 700 ? 'end' : 'start';
      var lx = anchor === 'end' ? x - style.r - 8 : x + style.r + 8;
      parts.push(
        '<g class="cbm-zone" data-zone="' + esc(zone.id) + '" tabindex="0" role="button" ' +
          'aria-label="' + esc(zoneName(zone)) + ', ' + congestionLabel(cong) + ' congestion">' +
          '<title>' + esc(zoneName(zone)) + ' — ' + congestionLabel(cong) +
            ' (' + Math.round(cong * 100) + '%)</title>' +
          '<circle data-zone-halo="' + esc(zone.id) + '" cx="' + x + '" cy="' + y + '" r="' + haloR.toFixed(1) +
            '" fill="' + haloColor + '" fill-opacity="' + (0.1 + cong * 0.22).toFixed(2) + '"/>' +
          '<circle class="cbm-pulse" cx="' + x + '" cy="' + y + '" r="' + (style.r + 6) +
            '" fill="none" stroke="' + style.color + '" stroke-width="1.8" ' +
            'style="animation-delay:' + ((idx % 8) * 0.32).toFixed(2) + 's"/>' +
          '<circle class="cbm-core" data-zone-core="' + esc(zone.id) + '" cx="' + x + '" cy="' + y +
            '" r="' + style.r + '" fill="' + style.color + '" fill-opacity="0.92" ' +
            'stroke="#f4f2ec" stroke-width="2" filter="url(#cbm-glow)"/>' +
          '<circle cx="' + x + '" cy="' + y + '" r="3.4" fill="#0a0a0b" pointer-events="none"/>' +
          '<text class="cbm-zlabel" x="' + lx + '" y="' + (y + 5) + '" fill="#f4f2ec" ' +
            'font-size="16" font-weight="600" text-anchor="' + anchor + '">' + esc(zoneName(zone)) + '</text>' +
        '</g>'
      );
    });
    parts.push('</g>');

    // Highlight ring lives above zones; hidden until highlightZone() is called.
    parts.push(
      '<circle data-cbm-highlight="1" cx="-100" cy="-100" r="24" fill="none" stroke="#c8f542" ' +
      'stroke-width="3" opacity="0" pointer-events="none"/>'
    );

    /* ---- compass ---- */
    parts.push(
      '<g transform="translate(922,86)" aria-hidden="true">' +
        '<circle r="34" fill="#0a0a0b" fill-opacity="0.55" stroke="#c8f542" stroke-opacity="0.5"/>' +
        '<path d="M0,-26 L7,4 L0,-2 L-7,4 Z" fill="#c8f542"/>' +
        '<path d="M0,26 L6,2 L0,7 L-6,2 Z" fill="#55555c"/>' +
        '<text y="-40" text-anchor="middle" fill="#f4f2ec" font-size="16" font-weight="700">N</text>' +
      '</g>'
    );

    /* ---- legend + caption ---- */
    parts.push(
      '<g transform="translate(26,884)" aria-hidden="true">' +
        '<rect x="-8" y="-14" width="330" height="104" rx="14" fill="#111113" fill-opacity="0.94" ' +
          'stroke="#26262a"/>' +
        '<text x="6" y="8" fill="#a9a9ad" font-size="12.5" letter-spacing="2">CONGESTION</text>' +
        '<rect x="6" y="16" width="150" height="9" rx="4.5" fill="url(#cbm-legend)"/>' +
        '<text x="6" y="40" fill="#a9a9ad" font-size="11.5">Free</text>' +
        '<text x="156" y="40" fill="#a9a9ad" font-size="11.5" text-anchor="end">Jammed</text>' +
        '<line x1="176" y1="20" x2="206" y2="20" stroke="#c8f542" stroke-width="3.4" stroke-linecap="round"/>' +
        '<text x="212" y="24" fill="#d8d5cc" font-size="12.5">Blue Line</text>' +
        '<line x1="176" y1="42" x2="206" y2="42" stroke="#c8f542" stroke-width="3.4" stroke-linecap="round"/>' +
        '<text x="212" y="46" fill="#d8d5cc" font-size="12.5">Green Line</text>' +
        '<circle cx="14" cy="60" r="7" fill="#c8f542" stroke="#f4f2ec" stroke-width="1.6"/>' +
        '<text x="28" y="64" fill="#d8d5cc" font-size="12.5">Zone — click to inspect</text>' +
      '</g>' +
      '<text x="26" y="972" fill="#77777d" font-size="14" font-style="italic">' +
        'Schematic map — not to scale · simulated congestion</text>' +
      '<text x="974" y="972" fill="#77777d" font-size="14" text-anchor="end">PulseGrid</text>'
    );

    parts.push('</svg>');
    return parts.join('');
  }

  function normalizeCorridors(corridors) {
    if (!Array.isArray(corridors)) return [];
    return corridors.map(function (cor, i) {
      if (!cor) return null;
      var fromId = cor.from != null ? cor.from
        : cor.fromId != null ? cor.fromId
        : cor.a != null ? cor.a
        : cor.source != null ? cor.source
        : cor.start;
      var toId = cor.to != null ? cor.to
        : cor.toId != null ? cor.toId
        : cor.b != null ? cor.b
        : cor.target != null ? cor.target
        : cor.end;
      // Endpoints may be zone objects rather than ids.
      if (fromId && typeof fromId === 'object') fromId = fromId.id;
      if (toId && typeof toId === 'object') toId = toId.id;
      if (fromId == null || toId == null) return null;
      return {
        id: cor.id != null ? cor.id : ('corridor-' + i),
        fromId: fromId, toId: toId,
        name: cor.name || cor.label || null,
        congestion: cor.congestion
      };
    }).filter(Boolean);
  }

  function ensureTooltip(container) {
    if (typeof document === 'undefined') return null;
    var tip = document.createElement('div');
    tip.className = 'cbm-tooltip';
    tip.setAttribute('role', 'tooltip');
    tip.style.cssText =
      'position:absolute;pointer-events:none;z-index:20;opacity:0;transition:opacity .15s ease;' +
      'background:rgba(7,11,20,.94);border:1px solid rgba(56,189,248,.45);border-radius:10px;' +
      'padding:8px 11px;color:#f4f2ec;font:13px/1.45 Poppins,system-ui,sans-serif;' +
      'box-shadow:0 8px 28px rgba(0,0,0,.5);max-width:240px;white-space:nowrap';
    container.appendChild(tip);
    return tip;
  }

  function showTooltip(zone, evt) {
    var tip = state.tooltip, container = state.container;
    if (!tip || !container) return;
    var cong = state.congestion['zone:' + zone.id] || 0;
    var color = congestionColor(cong);
    tip.innerHTML =
      '<strong style="font-size:14px">' + esc(zoneName(zone)) + '</strong>' +
      (zone.type ? ' <span style="color:#a9a9ad;text-transform:capitalize">· ' + esc(zone.type) + '</span>' : '') +
      '<br><span style="color:' + color + '">●</span> ' + congestionLabel(cong) +
      ' congestion · ' + Math.round(cong * 100) + '%' +
      '<br><span style="color:#a9a9ad">Click to inspect this zone</span>';
    tip.style.opacity = '1';
    moveTooltip(evt);
  }

  function moveTooltip(evt) {
    var tip = state.tooltip, container = state.container;
    if (!tip || !container || !evt) return;
    var rect = container.getBoundingClientRect();
    var x = (evt.clientX || 0) - rect.left + 16;
    var y = (evt.clientY || 0) - rect.top + 16;
    x = Math.min(x, Math.max(0, rect.width - tip.offsetWidth - 8));
    y = Math.min(y, Math.max(0, rect.height - tip.offsetHeight - 8));
    tip.style.left = x + 'px';
    tip.style.top = y + 'px';
  }

  function hideTooltip() {
    if (state.tooltip) state.tooltip.style.opacity = '0';
  }

  function render(container, opts) {
    if (!container) return null;
    opts = opts || {};
    var zones = Array.isArray(opts.zones) ? opts.zones.filter(Boolean) : [];
    var corridors = normalizeCorridors(opts.corridors);
    var metro = normalizeMetro(opts.metroLines);
    var sim = opts.sim || null;

    state.container = container;
    state.onZoneSelect = typeof opts.onZoneSelect === 'function' ? opts.onZoneSelect : null;
    state.zonesById = {};
    state.zoneEls = {};
    state.corridorEls = {};
    state.congestion = {};
    state.highlightedId = null;
    zones.forEach(function (z) { if (z.id != null) state.zonesById[z.id] = z; });

    if (typeof window !== 'undefined' && window.getComputedStyle &&
        window.getComputedStyle(container).position === 'static') {
      container.style.position = 'relative';
    }

    container.innerHTML = buildSvg(zones, corridors, metro, sim);
    state.tooltip = ensureTooltip(container);
    state.highlightEl = container.querySelector('[data-cbm-highlight]');

    container.querySelectorAll('[data-corridor]').forEach(function (el) {
      var id = el.getAttribute('data-corridor');
      state.corridorEls[id] = {
        line: el,
        glow: container.querySelector('[data-corridor-glow="' + cssEscape(id) + '"]'),
        flow: container.querySelector('[data-corridor-flow="' + cssEscape(id) + '"]')
      };
    });

    container.querySelectorAll('.cbm-zone').forEach(function (group) {
      var id = group.getAttribute('data-zone');
      var zone = state.zonesById[id];
      state.zoneEls[id] = {
        group: group,
        halo: group.querySelector('[data-zone-halo]'),
        core: group.querySelector('[data-zone-core]')
      };
      if (!zone) return;
      group.addEventListener('click', function () {
        highlightZone(id);
        if (state.onZoneSelect) state.onZoneSelect(zone);
      });
      group.addEventListener('keydown', function (evt) {
        if (evt.key === 'Enter' || evt.key === ' ') {
          evt.preventDefault();
          highlightZone(id);
          if (state.onZoneSelect) state.onZoneSelect(zone);
        }
      });
      group.addEventListener('mouseenter', function (evt) { showTooltip(zone, evt); });
      group.addEventListener('mousemove', moveTooltip);
      group.addEventListener('mouseleave', hideTooltip);
      group.addEventListener('focus', function () {
        var r = group.getBoundingClientRect();
        showTooltip(zone, { clientX: r.left + r.width / 2, clientY: r.top });
      });
      group.addEventListener('blur', hideTooltip);
    });

    return container.querySelector('svg');
  }

  function cssEscape(value) {
    if (typeof CSS !== 'undefined' && CSS.escape) return CSS.escape(String(value));
    return String(value).replace(/["\\]/g, '\\$&');
  }

  /* ------------------------------------------------------------------ update */

  /** Recolour corridors + zone halos from a fresh simulation snapshot. */
  function update(sim) {
    if (!sim || !state.container) return;

    Object.keys(state.corridorEls).forEach(function (id) {
      var cong = simCongestion(sim, 'corridors', id);
      if (cong == null) return; // guard: unknown / missing id
      state.congestion['corridor:' + id] = cong;
      var color = congestionColor(cong);
      var els = state.corridorEls[id];
      if (els.line) {
        els.line.setAttribute('stroke', color);
        var title = els.line.querySelector('title');
        if (title) {
          title.textContent = title.textContent.replace(/—.*$/, '— ' +
            congestionLabel(cong) + ' (' + Math.round(cong * 100) + '%)');
        }
      }
      if (els.glow) els.glow.setAttribute('stroke', color);
    });

    Object.keys(state.zoneEls).forEach(function (id) {
      var cong = simCongestion(sim, 'zones', id);
      if (cong == null) return;
      state.congestion['zone:' + id] = cong;
      var zone = state.zonesById[id] || {};
      var style = typeStyle(zone.type);
      var els = state.zoneEls[id];
      if (els.halo) {
        els.halo.setAttribute('fill', congestionColor(cong));
        els.halo.setAttribute('fill-opacity', (0.1 + cong * 0.22).toFixed(2));
        els.halo.setAttribute('r', (style.r + 14 + cong * 34).toFixed(1));
      }
      if (els.group) {
        els.group.setAttribute('aria-label',
          zoneName(zone) + ', ' + congestionLabel(cong) + ' congestion');
        var title = els.group.querySelector('title');
        if (title) {
          title.textContent = zoneName(zone) + ' — ' + congestionLabel(cong) +
            ' (' + Math.round(cong * 100) + '%)';
        }
      }
    });
  }

  /* --------------------------------------------------------------- highlight */

  function highlightZone(id) {
    var ring = state.highlightEl;
    if (state.highlightedId != null && state.zoneEls[state.highlightedId]) {
      state.zoneEls[state.highlightedId].group.classList.remove('cbm-zone--highlighted');
    }
    state.highlightedId = null;
    if (!ring) return;

    var zone = id != null ? state.zonesById[id] : null;
    if (!zone) {
      ring.setAttribute('opacity', '0');
      ring.removeAttribute('class');
      return;
    }
    var style = typeStyle(zone.type);
    ring.setAttribute('cx', sx(zone.x));
    ring.setAttribute('cy', sy(zone.y));
    ring.setAttribute('r', style.r + 12);
    ring.setAttribute('opacity', '1');
    // Restart the CSS animation even when re-highlighting the same zone.
    ring.removeAttribute('class');
    void ring.getBoundingClientRect();
    ring.setAttribute('class', 'cbm-highlight-ring');
    state.highlightedId = id;
    if (state.zoneEls[id]) state.zoneEls[id].group.classList.add('cbm-zone--highlighted');
  }

  /* ------------------------------------------------------------------ export */

  var PulseGridMap = {
    render: render,
    update: update,
    highlightZone: highlightZone,
    // Exposed for tests / reuse.
    congestionColor: congestionColor,
    congestionLabel: congestionLabel,
    normalizeCongestion: normalizeCongestion,
    DEFAULT_METRO: DEFAULT_METRO
  };

  global.PulseGridMap = PulseGridMap;
  if (typeof module !== 'undefined' && module.exports) module.exports = PulseGridMap;
})(typeof window !== 'undefined' ? window : globalThis);
