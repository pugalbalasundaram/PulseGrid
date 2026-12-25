/* ════════════════════════════════════════════════════════════════════
   PulseGrid — The city, in real time. · App Controller
   Orchestrates: simulation ticks, KPI/feeds rendering, multi-agent
   ask flow with trace timeline, RAG citations, Demo/Gemini engines,
   voice I/O, command palette, settings, zone drawer, toasts.

   Consumes (defensively — every global is optional):
     window.PulseGridData / PulseGridRAG / PulseGridAgents /
     window.PulseGridGemini / PulseGridMap / PulseGridCharts
   If a module is missing, a built-in fallback keeps the shell alive.
   ════════════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  /* ── tiny helpers ─────────────────────────────────────────────── */
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  /* normalise a 0–1 or 0–100 value to 0–100 */
  const pct = (v) => {
    if (v == null || v === '') return null;
    const n = Number(v);
    if (!isFinite(n)) return null;
    return clamp(n <= 1.5 ? n * 100 : n, 0, 100);
  };
  const safeColor = (c, fallback) =>
    (typeof c === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.trim())) ? c.trim() : (fallback || '#c8f542');
  const firstNum = (...vals) => {
    for (const v of vals) { const n = Number(v); if (v != null && isFinite(n)) return n; }
    return null;
  };

  /* ── module handles (all optional) ────────────────────────────── */
  const Data = window.PulseGridData || null;
  const RAG = window.PulseGridRAG || null;
  const Agents = window.PulseGridAgents || null;
  const Gemini = window.PulseGridGemini || null;
  const MapMod = window.PulseGridMap || null;
  const Charts = window.PulseGridCharts || null;

  /* ── fallback content (only used if data module is absent) ────── */
  const FALLBACK_ZONES = [
    { id: 'anna-nagar', name: 'Anna Nagar', x: 30, y: 30, type: 'residential', floodRisk: 0.35, baseCongestion: 0.55, description: 'Planned residential hub in north-west Chennai.' },
    { id: 't-nagar', name: 'T. Nagar', x: 42, y: 58, type: 'commercial', floodRisk: 0.45, baseCongestion: 0.82, description: 'Chennai’s busiest shopping district.' },
    { id: 'guindy', name: 'Guindy', x: 40, y: 74, type: 'industrial', floodRisk: 0.4, baseCongestion: 0.7, description: 'Industrial estate and major transit interchange.' },
    { id: 'adyar', name: 'Adyar', x: 58, y: 80, type: 'residential', floodRisk: 0.6, baseCongestion: 0.58, description: 'South Chennai neighbourhood along the Adyar river.' },
    { id: 'velachery', name: 'Velachery', x: 48, y: 88, type: 'residential', floodRisk: 0.85, baseCongestion: 0.66, description: 'IT-corridor suburb with known waterlogging spots.' },
    { id: 'omr', name: 'OMR / IT Corridor', x: 62, y: 95, type: 'it-corridor', floodRisk: 0.55, baseCongestion: 0.74, description: 'Rajiv Gandhi Salai — the IT expressway.' },
    { id: 'egmore', name: 'Egmore', x: 52, y: 42, type: 'transit', floodRisk: 0.3, baseCongestion: 0.62, description: 'Railway and metro interchange in central Chennai.' },
    { id: 'mylapore', name: 'Mylapore', x: 66, y: 62, type: 'heritage', floodRisk: 0.5, baseCongestion: 0.6, description: 'Historic temple neighbourhood by the coast.' },
    { id: 'airport', name: 'Airport (MAA)', x: 26, y: 88, type: 'transit', floodRisk: 0.65, baseCongestion: 0.68, description: 'Chennai International Airport at Meenambakkam.' },
    { id: 'porur', name: 'Porur', x: 18, y: 62, type: 'residential', floodRisk: 0.7, baseCongestion: 0.57, description: 'Western suburb near Porur lake.' }
  ];
  const FALLBACK_CORRIDORS = [
    { id: 'anna-salai', name: 'Anna Salai', baseCongestion: 0.78 },
    { id: 'omr', name: 'OMR (Rajiv Gandhi Salai)', baseCongestion: 0.74 },
    { id: 'gst-road', name: 'GST Road', baseCongestion: 0.69 },
    { id: 'ecr', name: 'ECR (East Coast Road)', baseCongestion: 0.52 },
    { id: 'poonamallee', name: 'Poonamallee High Road', baseCongestion: 0.66 },
    { id: 'velachery-main', name: 'Velachery Main Road', baseCongestion: 0.63 }
  ];
  const FALLBACK_METRO = [
    { id: 'blue', name: 'Blue Line', color: '#f4f2ec', route: 'Wimco Nagar ↔ Airport', headwayMin: 6, status: 'Running normally' },
    { id: 'green', name: 'Green Line', color: '#c8f542', route: 'Central ↔ St. Thomas Mount', headwayMin: 7, status: 'Running normally' }
  ];
  const FALLBACK_AGENTS = {
    orchestrator: { name: 'Orchestrator', icon: '⬡', color: '#c8f542', description: 'Routes questions and fuses specialist findings.', tools: ['route', 'synthesize'] },
    traffic: { name: 'Traffic Agent', icon: '◉', color: '#f4f2ec', description: 'Corridor congestion, incidents and route advice.', tools: ['congestion', 'incidents'] },
    weather: { name: 'Weather Agent', icon: '◐', color: '#c8f542', description: 'Rain, flood risk and heat outlook.', tools: ['forecast', 'flood-risk'] },
    transit: { name: 'Transit Agent', icon: '⬢', color: '#c8f542', description: 'Metro, MRTS and bus guidance.', tools: ['metro-status', 'headways'] },
    events: { name: 'Events Agent', icon: '✦', color: '#f4f2ec', description: 'City events and crowd surges.', tools: ['events', 'crowd'] },
    knowledge: { name: 'Knowledge Agent', icon: '▦', color: '#c8f542', description: 'Retrieval over the curated Chennai KB.', tools: ['rag-search', 'cite'] }
  };
  const FALLBACK_QUESTIONS = [
    'Will Anna Salai flood if it rains tonight?',
    'Fastest way from Guindy to the airport right now?',
    'Is the metro a better bet than driving to T. Nagar?',
    'Which areas waterlog first during heavy rain?',
    'What should a first-time visitor see in Mylapore?'
  ];

  const zones = (Data && Array.isArray(Data.zones) && Data.zones.length) ? Data.zones : FALLBACK_ZONES;
  const corridors = (Data && Array.isArray(Data.corridors) && Data.corridors.length) ? Data.corridors : FALLBACK_CORRIDORS;
  const metroLines = (Data && Array.isArray(Data.metroLines) && Data.metroLines.length) ? Data.metroLines : FALLBACK_METRO;
  const documents = (Data && Array.isArray(Data.documents)) ? Data.documents : [];
  const sampleQuestions = (Data && Array.isArray(Data.sampleQuestions) && Data.sampleQuestions.length)
    ? Data.sampleQuestions : FALLBACK_QUESTIONS;
  const agentDefs = (() => {
    const raw = Agents && Agents.AGENTS;
    if (Array.isArray(raw) && raw.length) { const m = {}; raw.forEach((a) => { if (a && a.id) m[a.id] = a; }); return m; }
    if (raw && Object.keys(raw).length) return raw;
    return FALLBACK_AGENTS;
  })();

  /* ── state ────────────────────────────────────────────────────── */
  const LS_KEY = 'pulsegrid.geminiKey';
  const LS_SETTINGS = 'pulsegrid.settings';
  const state = {
    settings: { mode: 'demo', model: '', voiceLang: 'en-IN', tts: false },
    sim: null,
    ragIndex: null,
    tick: 0,
    asking: false,
    lastAnswerText: '',
    lastQuestion: '',
    selectedZone: null,
    metrics: null,
    prevMetrics: null,
    history: { congestion: [], temp: [], aqi: [], metro: [] },
    corridorState: new Map(), /* id -> {value, history[]} */
    zoneCongestion: new Map() /* id -> 0..100 */
  };

  function loadSettings() {
    try {
      const raw = localStorage.getItem(LS_SETTINGS);
      if (raw) Object.assign(state.settings, JSON.parse(raw));
    } catch (e) { /* private mode etc. — defaults stand */ }
    if (state.settings.mode === 'gemini' && !getApiKey()) state.settings.mode = 'demo';
  }
  function saveSettings() {
    try { localStorage.setItem(LS_SETTINGS, JSON.stringify(state.settings)); } catch (e) { /* ignore */ }
  }
  function getApiKey() {
    try { return localStorage.getItem(LS_KEY) || ''; } catch (e) { return ''; }
  }

  /* ── toasts ───────────────────────────────────────────────────── */
  const TOAST_ICONS = { success: '✓', error: '⚠', warn: '⚠', info: 'ℹ' };
  function toast(message, kind) {
    const wrap = $('#toasts');
    if (!wrap) return;
    const el = document.createElement('div');
    el.className = 'toast toast-' + (kind || 'info');
    el.innerHTML = '<span class="toast-icon" aria-hidden="true">' + (TOAST_ICONS[kind] || 'ℹ') +
      '</span><span>' + esc(message) + '</span>';
    wrap.appendChild(el);
    setTimeout(() => {
      el.classList.add('leaving');
      setTimeout(() => el.remove(), 380);
    }, 4600);
  }

  /* ── clock (IST) ──────────────────────────────────────────────── */
  function istNow() {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Kolkata', hour12: false,
        hour: '2-digit', minute: '2-digit', second: '2-digit'
      }).formatToParts(new Date());
      const get = (t) => Number((parts.find((p) => p.type === t) || {}).value || 0);
      return { h: get('hour') % 24, m: get('minute'), s: get('second') };
    } catch (e) {
      const d = new Date();
      return { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() };
    }
  }
  function tickClock() {
    const t = istNow();
    const pad = (n) => String(n).padStart(2, '0');
    const el = $('#clock');
    if (el) el.textContent = pad(t.h) + ':' + pad(t.m) + ':' + pad(t.s);
  }

  /* ── simulation + metrics ─────────────────────────────────────── */
  function initSimulation() {
    if (Agents && typeof Agents.createSimulation === 'function') {
      try { state.sim = Agents.createSimulation(Date.now() % 100000); } catch (e) { state.sim = null; }
    }
    seedHistories();
  }
  function seedHistories() {
    const base = deriveMetrics(true);
    ['congestion', 'temp', 'aqi', 'metro'].forEach((k) => {
      state.history[k] = Array.from({ length: 24 }, (_, i) =>
        base[k] + Math.sin(i / 3.1 + k.length) * (k === 'temp' ? 0.7 : 5) + (i - 24) * (k === 'temp' ? 0.02 : 0.14));
    });
    corridors.forEach((c, i) => {
      const v = corridorValue(c, i, true);
      state.corridorState.set(c.id || c.name, {
        value: v,
        history: Array.from({ length: 20 }, (_, j) => clamp(v + Math.sin(j / 2.6 + i) * 7, 2, 99))
      });
    });
  }

  /* Local diurnal model — used when the sim doesn't expose a field. */
  function diurnal() {
    const t = istNow();
    const hour = t.h + t.m / 60 + state.tick * (5 / 60); /* sim advances 5 min/tick */
    const peak = Math.exp(-Math.pow(hour - 9.5, 2) / 4.5) + Math.exp(-Math.pow(hour - 18.5, 2) / 5.5);
    return { hour, peak: clamp(peak, 0, 1.25) };
  }
  function drift(seed, amp) {
    return Math.sin(state.tick / 3.4 + seed * 1.7) * amp + Math.sin(state.tick / 1.3 + seed) * amp * 0.35;
  }

  function simZoneCongestion(zone) {
    const sim = state.sim;
    if (!sim) return null;
    const pools = [sim.zones, sim.zoneState, sim.zoneCongestion];
    for (const pool of pools) {
      if (!pool) continue;
      const entry = Array.isArray(pool)
        ? pool.find((z) => z && (z.id === zone.id || z.name === zone.name))
        : (pool[zone.id] != null ? pool[zone.id] : pool[zone.name]);
      if (entry == null) continue;
      if (typeof entry === 'number') return pct(entry);
      const v = pct(firstNum(entry.congestion, entry.load, entry.congestionIndex, entry.value));
      if (v != null) return v;
    }
    return null;
  }

  function refreshZoneCongestion() {
    const d = diurnal();
    zones.forEach((z, i) => {
      const fromSim = simZoneCongestion(z);
      const base = pct(z.baseCongestion) != null ? pct(z.baseCongestion) : 55;
      const local = clamp(base * (0.72 + d.peak * 0.42) + drift(i + 1, 4.5), 4, 98);
      state.zoneCongestion.set(z.id, fromSim != null ? fromSim : local);
    });
  }

  function corridorValue(c, i, seeding) {
    const sim = state.sim;
    if (sim && Array.isArray(sim.corridors)) {
      const hit = sim.corridors.find((s) => s && (s.id === c.id || s.name === c.name));
      if (hit) {
        const v = pct(firstNum(hit.congestion, hit.load, hit.value, hit.index));
        if (v != null) return v;
      }
    }
    if (sim && sim.corridors && !Array.isArray(sim.corridors)) {
      const hit = sim.corridors[c.id] != null ? sim.corridors[c.id] : sim.corridors[c.name];
      const v = pct(typeof hit === 'number' ? hit : hit && firstNum(hit.congestion, hit.load));
      if (v != null) return v;
    }
    const d = diurnal();
    const base = pct(firstNum(c.baseCongestion, c.congestion, c.load)) != null
      ? pct(firstNum(c.baseCongestion, c.congestion, c.load)) : 60;
    return clamp(base * (0.74 + d.peak * 0.4) + drift(i + 11, 4) + (seeding ? 0 : 0), 4, 98);
  }

  function deriveMetrics(seeding) {
    const sim = state.sim || {};
    const w = sim.weather || {};
    const d = diurnal();
    refreshZoneCongestion();
    const zoneAvg = zones.length
      ? Array.from(state.zoneCongestion.values()).reduce((a, b) => a + b, 0) / zones.length : 55;

    const congestion = pct(firstNum(sim.congestionIndex, sim.congestion, sim.cityCongestion,
      sim.traffic && sim.traffic.congestionIndex)) != null
      ? pct(firstNum(sim.congestionIndex, sim.congestion, sim.cityCongestion,
          sim.traffic && sim.traffic.congestionIndex))
      : clamp(zoneAvg, 3, 99);

    const tempLocal = 29.5 + Math.sin(((d.hour - 9) / 24) * Math.PI * 2) * 3.4 + drift(3, 0.35);
    const temp = firstNum(sim.temperature, sim.temp, w.temp, w.temperature, w.tempC) != null
      ? firstNum(sim.temperature, sim.temp, w.temp, w.temperature, w.tempC) : tempLocal;
    const humidity = clamp(firstNum(sim.humidity, w.humidity) != null
      ? firstNum(sim.humidity, w.humidity) : 68 + drift(5, 6) + (d.hour > 17 ? 6 : 0), 30, 98);
    const feels = firstNum(w.feelsLike, w.feels, sim.feelsLike) != null
      ? firstNum(w.feelsLike, w.feels, sim.feelsLike) : temp + (humidity - 55) * 0.09;
    const rain = clamp(pct(firstNum(w.rainChance, w.rainProbability, w.precipitationChance, sim.rainChance)) != null
      ? pct(firstNum(w.rainChance, w.rainProbability, w.precipitationChance, sim.rainChance))
      : 34 + drift(7, 16) + (d.hour >= 16 && d.hour <= 21 ? 14 : 0), 2, 96);
    const wind = Math.max(2, firstNum(w.windKph, w.wind, w.windSpeed, sim.windKph) != null
      ? firstNum(w.windKph, w.wind, w.windSpeed, sim.windKph) : 14 + drift(9, 4));
    const condition = w.condition || w.summary || sim.condition ||
      (rain > 62 ? 'Showers likely' : rain > 42 ? 'Partly cloudy, humid' : humidity > 78 ? 'Humid, hazy sun' : 'Mostly sunny');
    const aqi = clamp(Math.round(firstNum(sim.aqi, sim.airQuality && sim.airQuality.aqi, w.aqi) != null
      ? firstNum(sim.aqi, sim.airQuality && sim.airQuality.aqi, w.aqi)
      : 88 + d.peak * 34 + drift(13, 9)), 28, 320);
    const metroObj = sim.metro || {};
    const metroStatus = sim.metroStatus || metroObj.status ||
      (congestion > 86 ? 'Crowded, on time' : 'Running normally');
    const metroScore = clamp(100 - congestion * 0.28 + drift(17, 2), 40, 100);

    return {
      congestion: Math.round(congestion), temp, feels, humidity: Math.round(humidity),
      rain: Math.round(rain), wind: Math.round(wind), condition,
      aqi, metroStatus, metro: metroScore, seeding: !!seeding
    };
  }

  function aqiBand(aqi) {
    if (aqi <= 50) return 'Good';
    if (aqi <= 100) return 'Satisfactory';
    if (aqi <= 200) return 'Moderate';
    if (aqi <= 300) return 'Poor';
    return 'Very poor';
  }
  function levelOf(v) { return v >= 75 ? 'bad' : v >= 52 ? 'warn' : 'ok'; }

  /* ── charts (module first, local fallback) ────────────────────── */
  function drawSpark(canvas, data, color) {
    if (!canvas || !data || data.length < 2) return;
    if (Charts && typeof Charts.sparkline === 'function') {
      try { Charts.sparkline(canvas, data.slice(), { color: color, fill: true }); return; } catch (e) { /* fall through */ }
    }
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || canvas.width, h = canvas.clientHeight || canvas.height;
    canvas.width = w * dpr; canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const min = Math.min.apply(null, data), max = Math.max.apply(null, data);
    const span = (max - min) || 1;
    const px = (i) => (i / (data.length - 1)) * (w - 4) + 2;
    const py = (v) => h - 3 - ((v - min) / span) * (h - 8);
    ctx.beginPath();
    data.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))));
    ctx.strokeStyle = color; ctx.lineWidth = 1.8; ctx.lineJoin = 'round'; ctx.stroke();
    ctx.lineTo(px(data.length - 1), h); ctx.lineTo(px(0), h); ctx.closePath();
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, color + '55'); g.addColorStop(1, color + '00');
    ctx.fillStyle = g; ctx.fill();
    ctx.beginPath();
    ctx.arc(px(data.length - 1), py(data[data.length - 1]), 2.6, 0, Math.PI * 2);
    ctx.fillStyle = color; ctx.fill();
  }
  function drawGauge(canvas, value, label) {
    if (!canvas) return;
    if (Charts && typeof Charts.gauge === 'function') {
      try { Charts.gauge(canvas, value, { label: label, color: '#c8f542' }); return; } catch (e) { /* fall through */ }
    }
    const dpr = window.devicePixelRatio || 1;
    const size = 96;
    canvas.width = size * dpr; canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    const cx = size / 2, cy = size / 2, r = 38;
    ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(148,184,255,.15)';
    ctx.beginPath(); ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); ctx.stroke();
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#c8f542'); grad.addColorStop(1, '#c8f542');
    ctx.strokeStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * clamp(value, 0, 100) / 100);
    ctx.stroke();
    ctx.fillStyle = '#f4f2ec';
    ctx.font = '700 19px Poppins, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(Math.round(value) + '%', cx, cy + 2);
    ctx.fillStyle = '#8a8a90'; ctx.font = '600 8.5px Poppins, sans-serif';
    ctx.fillText(String(label || '').toUpperCase(), cx, cy + 16);
  }

  /* ── animated numbers ─────────────────────────────────────────── */
  const tweens = new Map();
  function animateNumber(el, to, decimals) {
    if (!el) return;
    const from = parseFloat(el.dataset.value || '0') || 0;
    el.dataset.value = String(to);
    if (reducedMotion || Math.abs(to - from) < 0.05) {
      el.textContent = to.toFixed(decimals || 0);
      return;
    }
    cancelAnimationFrame(tweens.get(el));
    const start = performance.now(), dur = 750;
    const step = (now) => {
      const t = clamp((now - start) / dur, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = (from + (to - from) * eased).toFixed(decimals || 0);
      if (t < 1) tweens.set(el, requestAnimationFrame(step));
    };
    tweens.set(el, requestAnimationFrame(step));
  }
  function setDelta(el, now, prev, invert) {
    if (!el || prev == null) return;
    const d = now - prev;
    if (Math.abs(d) < 0.4) { el.textContent = '— steady'; el.className = 'kpi-delta'; return; }
    const up = d > 0;
    el.textContent = (up ? '▲ ' : '▼ ') + Math.abs(d).toFixed(Math.abs(d) < 10 ? 1 : 0);
    el.className = 'kpi-delta ' + ((up !== !!invert) ? 'up' : 'down');
  }

  /* ── rendering: roster, chips ─────────────────────────────────── */
  function renderRoster() {
    const list = $('#agentRoster');
    if (!list) return;
    const ids = Object.keys(agentDefs);
    $('#agentCount').textContent = ids.length + ' online';
    list.innerHTML = ids.map((id) => {
      const a = agentDefs[id] || {};
      const color = safeColor(a.color);
      const tools = Array.isArray(a.tools) ? a.tools.slice(0, 4) : [];
      return '<li class="agent-card" data-agent="' + esc(id) + '" style="--agent-color:' + color + '">' +
        '<span class="agent-icon" aria-hidden="true">' + esc(a.icon || '◆') + '</span>' +
        '<div class="agent-info"><div class="agent-name-row">' +
        '<span class="agent-status" aria-hidden="true"></span>' +
        '<span class="agent-name">' + esc(a.name || id) + '</span>' +
        '<span class="agent-state">idle</span></div>' +
        '<p class="agent-desc">' + esc(a.description || '') + '</p>' +
        (tools.length ? '<div class="agent-tools">' + tools.map((t) =>
          '<span class="tool-chip">' + esc(t) + '</span>').join('') + '</div>' : '') +
        '</div></li>';
    }).join('');
  }
  function setAgentActive(id, active, label) {
    const card = $('.agent-card[data-agent="' + CSS.escape(id) + '"]');
    if (!card) return;
    card.classList.toggle('active', !!active);
    const st = $('.agent-state', card);
    if (st) st.textContent = active ? (label || 'working') : 'idle';
  }
  function renderSampleChips() {
    const wrap = $('#sampleChips');
    if (!wrap) return;
    const icons = ['✦', '◎', '≋', '⬡', '◐', '✧'];
    wrap.innerHTML = sampleQuestions.slice(0, 6).map((q, i) =>
      '<button type="button" class="chip" data-question="' + esc(q) + '">' +
      '<span class="chip-icon" aria-hidden="true">' + icons[i % icons.length] + '</span>' + esc(q) + '</button>'
    ).join('');
  }

  /* ── rendering: KPIs + feeds ──────────────────────────────────── */
  function renderMetrics() {
    const m = state.metrics, prev = state.prevMetrics;
    if (!m) return;
    animateNumber($('#kpiCongestion'), m.congestion, 0);
    animateNumber($('#kpiTemp'), m.temp, 1);
    animateNumber($('#kpiAqi'), m.aqi, 0);
    $('#kpiAqiBand').textContent = aqiBand(m.aqi);
    $('#kpiMetro').textContent = m.metroStatus;
    $('#kpiCongestionSub').textContent =
      m.congestion >= 80 ? 'Severe — prefer metro' :
      m.congestion >= 62 ? 'Heavy peak load' :
      m.congestion >= 45 ? 'Moderate flow' : 'Roads flowing well';
    $('#kpiTempSub').textContent = 'Feels like ' + m.feels.toFixed(1) + '°C · humidity ' + m.humidity + '%';
    const headways = metroLines.map((l) => firstNum(l.headwayMin, l.headway, l.frequencyMin)).filter((n) => n != null);
    $('#kpiMetroSub').textContent = headways.length
      ? 'Trains every ' + Math.min.apply(null, headways) + '–' + Math.max.apply(null, headways) + ' min'
      : 'Blue + Green lines';
    if (prev) {
      setDelta($('#kpiCongestionDelta'), m.congestion, prev.congestion, false);
      setDelta($('#kpiTempDelta'), m.temp, prev.temp, true);
      setDelta($('#kpiAqiDelta'), m.aqi, prev.aqi, false);
    }
    drawSpark($('#sparkCongestion'), state.history.congestion, '#f4f2ec');
    drawSpark($('#sparkTemp'), state.history.temp, '#f4f2ec');
    drawSpark($('#sparkAqi'), state.history.aqi, '#c8f542');
    drawSpark($('#sparkMetro'), state.history.metro, '#c8f542');

    /* weather card */
    $('#weatherTemp').textContent = m.temp.toFixed(1);
    $('#weatherCond').textContent = m.condition;
    $('#weatherHumidity').textContent = m.humidity + '%';
    $('#weatherRain').textContent = m.rain + '%';
    $('#weatherWind').textContent = m.wind + ' km/h';
    $('#weatherFeels').textContent = m.feels.toFixed(1) + '°C';
    drawGauge($('#weatherGauge'), m.rain, 'rain chance');
  }

  function buildCorridorFeed() {
    const list = $('#corridorFeed');
    if (!list) return;
    list.innerHTML = corridors.slice(0, 7).map((c) => {
      const key = c.id || c.name;
      return '<li class="corridor-row" data-corridor="' + esc(key) + '">' +
        '<span class="corridor-name">' + esc(c.name || key) + '</span>' +
        '<span class="corridor-val">—</span>' +
        '<div class="corridor-bar-track"><div class="corridor-bar" style="width:0%"></div></div>' +
        '<canvas class="corridor-spark" width="260" height="22" aria-hidden="true"></canvas></li>';
    }).join('');
  }
  function renderCorridors() {
    corridors.slice(0, 7).forEach((c, i) => {
      const key = c.id || c.name;
      const entry = state.corridorState.get(key) || { value: 50, history: [] };
      entry.value = corridorValue(c, i, false);
      entry.history.push(entry.value);
      if (entry.history.length > 24) entry.history.shift();
      state.corridorState.set(key, entry);
      const row = $('.corridor-row[data-corridor="' + CSS.escape(String(key)) + '"]');
      if (!row) return;
      const lvl = levelOf(entry.value);
      const val = $('.corridor-val', row);
      val.textContent = Math.round(entry.value) + '%';
      val.className = 'corridor-val level-' + lvl;
      const bar = $('.corridor-bar', row);
      bar.style.width = entry.value + '%';
      bar.className = 'corridor-bar bar-' + lvl;
      drawSpark($('.corridor-spark', row), entry.history,
        lvl === 'bad' ? '#f4f2ec' : lvl === 'warn' ? '#f4f2ec' : '#c8f542');
    });
  }

  function renderMetro() {
    const list = $('#metroFeed');
    if (!list) return;
    list.innerHTML = metroLines.slice(0, 4).map((l, i) => {
      const name = String(l.name || l.id || ('Line ' + (i + 1)));
      const kind = /blue/i.test(name) ? 'blue' : /green/i.test(name) ? 'green' : 'other';
      const route = l.route || ((l.from || l.origin || '') && (l.to || l.destination || '')
        ? (l.from || l.origin) + ' ↔ ' + (l.to || l.destination) : (l.description || 'Chennai Metro'));
      const headway = firstNum(l.headwayMin, l.headway, l.frequencyMin);
      const status = l.status || state.metrics.metroStatus;
      return '<li class="metro-row">' +
        '<span class="metro-line-badge ' + kind + '">' + esc(name.replace(/\s*line\s*/i, '')) + '</span>' +
        '<div class="metro-info"><div class="metro-route">' + esc(route) + '</div>' +
        '<div class="metro-detail">' + esc(status) + '</div></div>' +
        (headway != null ? '<span class="metro-headway">every ' + headway + ' min</span>' : '') +
        '</li>';
    }).join('') || '<li class="feed-empty">Metro data unavailable.</li>';
  }

  function normaliseLevel(level) {
    const s = String(level || 'low').toLowerCase();
    if (s.includes('high') || s.includes('crit') || s.includes('severe') || s === 'red') return 'high';
    if (s.includes('med') || s.includes('mod') || s.includes('warn') || s === 'amber' || s === 'orange') return 'medium';
    return 'low';
  }
  function getAlerts() {
    if (Agents && typeof Agents.deriveAlerts === 'function' && state.sim) {
      try {
        const a = Agents.deriveAlerts(state.sim);
        if (Array.isArray(a) && a.length) return a;
      } catch (e) { /* fall through to local derivation */ }
    }
    const m = state.metrics;
    const alerts = [];
    const worst = corridors.map((c, i) => ({ c, v: corridorValue(c, i, false) }))
      .sort((a, b) => b.v - a.v)[0];
    if (worst && worst.v >= 72) alerts.push({
      level: worst.v >= 86 ? 'high' : 'medium',
      title: worst.c.name + ' approaching saturation',
      message: 'Simulated load at ' + Math.round(worst.v) + '%. Expect spillback at major junctions; metro or a parallel arterial will be faster.',
      area: worst.c.name, etaMin: 25
    });
    const floodZone = zones.slice().sort((a, b) => (pct(b.floodRisk) || 0) - (pct(a.floodRisk) || 0))[0];
    if (floodZone && m.rain >= 45) alerts.push({
      level: m.rain >= 65 ? 'high' : 'medium',
      title: 'Waterlogging watch — ' + floodZone.name,
      message: 'Rain chance ' + m.rain + '% over a high flood-risk zone. Low-lying stretches may pond within an hour of heavy rain.',
      area: floodZone.name, etaMin: 60
    });
    if (m.aqi >= 150) alerts.push({
      level: 'medium', title: 'Air quality dipping',
      message: 'AQI ' + m.aqi + ' (' + aqiBand(m.aqi) + '). Sensitive groups should limit prolonged outdoor exertion near arterials.',
      area: 'Citywide', etaMin: 90
    });
    if (m.feels >= 40) alerts.push({
      level: 'medium', title: 'Heat stress risk',
      message: 'Feels-like ' + m.feels.toFixed(1) + '°C with ' + m.humidity + '% humidity. Hydrate; shade breaks for outdoor work.',
      area: 'Citywide', etaMin: 45
    });
    if (!alerts.length) alerts.push({
      level: 'low', title: 'City within normal bounds',
      message: 'No threshold breaches predicted in the next two simulated hours.',
      area: 'Citywide', etaMin: 120
    });
    return alerts.slice(0, 4);
  }
  function renderAlerts() {
    const list = $('#alertsFeed');
    if (!list) return;
    const alerts = getAlerts();
    $('#alertsCount').textContent = alerts.length + ' active';
    list.innerHTML = alerts.map((a) => {
      const lvl = normaliseLevel(a.level);
      return '<li class="alert-card level-' + lvl + '">' +
        '<div class="alert-head"><span class="sev-pill sev-' + lvl + '">' + lvl + '</span>' +
        '<span class="alert-title">' + esc(a.title || 'Alert') + '</span>' +
        (a.etaMin != null ? '<span class="alert-eta">~' + esc(a.etaMin) + ' min</span>' : '') + '</div>' +
        '<p class="alert-msg">' + esc(a.message || '') + '</p>' +
        (a.area ? '<div class="alert-area">' + esc(a.area) + '</div>' : '') + '</li>';
    }).join('');
  }

  const INCIDENT_POOL = [
    { level: 'medium', title: 'Slow traffic near Kathipara interchange', message: 'Merging volumes from GST Road and Anna Salai causing queues on the ramps.' },
    { level: 'low', title: 'Signal timing optimised at Guindy', message: 'Adaptive cycle extended green for the airport-bound flow.' },
    { level: 'medium', title: 'Water ponding reported, Velachery main road', message: 'One lane slowed near the lake bund stretch; pumps on standby.' },
    { level: 'low', title: 'Metro crowd easing at Central', message: 'Platform density back to normal after the peak surge.' },
    { level: 'high', title: 'Vehicle breakdown on OMR near Sholinganallur', message: 'Left lane blocked; expect 15–20 min additional delay northbound.' },
    { level: 'low', title: 'Beach road flowing freely', message: 'Kamarajar Salai clear in both directions.' }
  ];
  function renderIncidents() {
    const list = $('#incidentsFeed');
    if (!list) return;
    let incidents = null;
    if (state.sim && Array.isArray(state.sim.incidents) && state.sim.incidents.length) {
      incidents = state.sim.incidents;
    } else {
      const start = state.tick % INCIDENT_POOL.length;
      incidents = [0, 1, 2].map((i) => INCIDENT_POOL[(start + i * 2) % INCIDENT_POOL.length]);
    }
    list.innerHTML = incidents.slice(0, 4).map((inc) => {
      const lvl = normaliseLevel(inc.level || inc.severity);
      return '<li class="incident-card level-' + lvl + '">' +
        '<div class="alert-head"><span class="sev-pill sev-' + lvl + '">' + lvl + '</span>' +
        '<span class="alert-title">' + esc(inc.title || inc.type || 'Incident') + '</span></div>' +
        '<p class="incident-msg">' + esc(inc.message || inc.description || '') + '</p>' +
        (inc.area || inc.location ? '<div class="alert-area">' + esc(inc.area || inc.location) + '</div>' : '') +
        '</li>';
    }).join('') || '<li class="feed-empty">No incidents reported.</li>';
  }

  /* ── map (module first, SVG fallback) ─────────────────────────── */
  function renderMap() {
    const container = $('#mapContainer');
    if (!container) return;
    if (MapMod && typeof MapMod.render === 'function') {
      try {
        container.innerHTML = '';
        MapMod.render(container, {
          zones: zones, corridors: corridors, metroLines: metroLines,
          sim: state.sim, onZoneSelect: openZoneDrawer
        });
        return;
      } catch (e) { /* fall through to SVG fallback */ }
    }
    renderFallbackMap(container);
  }
  function zoneXY(z) {
    let x = firstNum(z.x, z.lng, z.lon), y = firstNum(z.y, z.lat);
    if (x == null) x = 50;
    if (y == null) y = 50;
    if (x <= 1.5) x *= 100;
    if (y <= 1.5) y *= 100;
    if (x > 100 || y > 100) { /* raw coords — scale into view */
      const xs = zones.map((o) => firstNum(o.x) || 0), ys = zones.map((o) => firstNum(o.y) || 0);
      const sx = (Math.max.apply(null, xs) - Math.min.apply(null, xs)) || 1;
      const sy = (Math.max.apply(null, ys) - Math.min.apply(null, ys)) || 1;
      x = 8 + ((x - Math.min.apply(null, xs)) / sx) * 84;
      y = 8 + ((y - Math.min.apply(null, ys)) / sy) * 84;
    }
    return { x: clamp(x, 4, 96), y: clamp(y, 6, 94) };
  }
  function renderFallbackMap(container) {
    const W = 820, H = 470;
    const pos = new Map(zones.map((z) => [z.id, zoneXY(z)]));
    const px = (p) => (p.x / 100) * W, py = (p.y / 100) * H;
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" role="group" aria-label="Chennai zone map (schematic)">';
    svg += '<defs><radialGradient id="seaGrad" cx="85%" cy="50%" r="70%">' +
      '<stop offset="0%" stop-color="rgba(34,211,238,.20)"/><stop offset="100%" stop-color="rgba(34,211,238,0)"/>' +
      '</radialGradient></defs>';
    svg += '<rect width="' + W + '" height="' + H + '" fill="url(#seaGrad)"/>';
    svg += '<path d="M ' + W * 0.80 + ' 0 Q ' + W * 0.74 + ' ' + H * 0.5 + ' ' + W * 0.82 + ' ' + H +
      ' L ' + W + ' ' + H + ' L ' + W + ' 0 Z" fill="rgba(14,80,120,.35)"/>';
    svg += '<text x="' + W * 0.90 + '" y="' + H * 0.52 + '" fill="rgba(125,211,252,.75)" font-size="13" ' +
      'font-family="Poppins,sans-serif" letter-spacing="3" text-anchor="middle" transform="rotate(90 ' +
      W * 0.90 + ' ' + H * 0.52 + ')">BAY OF BENGAL</text>';
    /* corridor links between named zones when endpoints resolve */
    corridors.forEach((c) => {
      const a = pos.get(c.from) || pos.get(c.fromZone) || pos.get(c.startZone);
      const b = pos.get(c.to) || pos.get(c.toZone) || pos.get(c.endZone);
      if (a && b) svg += '<line x1="' + px(a) + '" y1="' + py(a) + '" x2="' + px(b) + '" y2="' + py(b) +
        '" stroke="rgba(251,191,36,.35)" stroke-width="2.5" stroke-linecap="round"/>';
    });
    /* metro polylines when stations carry coords */
    metroLines.forEach((l) => {
      const stations = Array.isArray(l.stations) ? l.stations : [];
      const pts = stations.map((s) => {
        if (typeof s === 'string') { const p = pos.get(s); return p ? px(p) + ',' + py(p) : null; }
        if (s && (s.x != null || s.zoneId)) {
          const p = s.zoneId ? pos.get(s.zoneId) : zoneXY(s);
          return p ? px(p) + ',' + py(p) : null;
        }
        return null;
      }).filter(Boolean);
      if (pts.length > 1) svg += '<polyline points="' + pts.join(' ') + '" fill="none" stroke="' +
        safeColor(l.color, '#c8f542') + '" stroke-width="3" stroke-dasharray="7 5" stroke-linecap="round" opacity=".85"/>';
    });
    zones.forEach((z) => {
      const p = pos.get(z.id);
      const cong = state.zoneCongestion.get(z.id) != null ? state.zoneCongestion.get(z.id) : 55;
      const lvl = levelOf(cong);
      const color = lvl === 'bad' ? '#f4f2ec' : lvl === 'warn' ? '#f4f2ec' : '#c8f542';
      const r = 13 + cong / 9;
      svg += '<g class="zone-node" data-zone="' + esc(z.id) + '" tabindex="0" role="button" ' +
        'aria-label="' + esc(z.name) + ', congestion ' + Math.round(cong) + ' percent">' +
        '<circle cx="' + px(p) + '" cy="' + py(p) + '" r="' + (r + 9) + '" fill="' + color + '" opacity=".14">' +
        (reducedMotion ? '' : '<animate attributeName="r" values="' + (r + 5) + ';' + (r + 13) + ';' + (r + 5) +
          '" dur="3.2s" repeatCount="indefinite"/>') + '</circle>' +
        '<circle cx="' + px(p) + '" cy="' + py(p) + '" r="' + r + '" fill="rgba(7,11,20,.88)" stroke="' + color + '" stroke-width="2.2"/>' +
        '<text x="' + px(p) + '" y="' + (py(p) + 4) + '" text-anchor="middle" fill="' + color +
        '" font-size="11" font-weight="700" font-family="Poppins,sans-serif">' + Math.round(cong) + '</text>' +
        '<text x="' + px(p) + '" y="' + (py(p) + r + 15) + '" text-anchor="middle" fill="#d8d5cc" ' +
        'font-size="11.5" font-weight="600" font-family="Poppins,sans-serif">' + esc(z.name) + '</text></g>';
    });
    svg += '</svg>';
    container.innerHTML = svg;
    $$('.zone-node', container).forEach((node) => {
      const open = () => {
        const zone = zones.find((z) => String(z.id) === node.dataset.zone);
        if (zone) openZoneDrawer(zone);
      };
      node.addEventListener('click', open);
      node.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
  }
  function updateMap() {
    if (MapMod && typeof MapMod.update === 'function') {
      try { MapMod.update(state.sim); return; } catch (e) { /* fall through */ }
    }
    const container = $('#mapContainer');
    if (container && $('.zone-node', container)) renderFallbackMap(container);
  }

  /* ── tick loop ────────────────────────────────────────────────── */
  function refreshAll() {
    state.prevMetrics = state.metrics;
    state.metrics = deriveMetrics(false);
    ['congestion', 'temp', 'aqi', 'metro'].forEach((k) => {
      state.history[k].push(state.metrics[k]);
      if (state.history[k].length > 28) state.history[k].shift();
    });
    renderMetrics();
    renderCorridors();
    renderMetro();
    renderAlerts();
    renderIncidents();
    updateMap();
    if (state.selectedZone && !$('#zoneDrawer').classList.contains('hidden')) {
      fillZoneStats(state.selectedZone);
    }
  }
  function startTicking() {
    setInterval(() => {
      state.tick += 1;
      if (Agents && typeof Agents.tickSimulation === 'function' && state.sim) {
        try { Agents.tickSimulation(state.sim, 5); } catch (e) { /* keep local model */ }
      }
      refreshAll();
    }, 4000);
  }

  /* ── RAG ──────────────────────────────────────────────────────── */
  function initRAG() {
    if (RAG && documents.length) {
      try {
        const chunks = typeof RAG.chunkDocuments === 'function'
          ? RAG.chunkDocuments(documents) : documents;
        state.ragIndex = typeof RAG.buildIndex === 'function' ? RAG.buildIndex(chunks) : chunks;
      } catch (e) { state.ragIndex = null; }
    }
  }
  function searchKB(query, k) {
    if (RAG && typeof RAG.search === 'function' && state.ragIndex) {
      try {
        const hits = RAG.search(state.ragIndex, query, k || 5);
        if (Array.isArray(hits)) return hits.map(normaliseHit).filter(Boolean);
      } catch (e) { /* fall through */ }
    }
    /* keyword fallback over raw documents */
    const terms = query.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/)
      .filter((t) => t.length > 2);
    return documents.map((doc) => {
      const hay = ((doc.title || '') + ' ' + (doc.category || '') + ' ' + (doc.area || '') + ' ' +
        (doc.text || doc.content || doc.body || '')).toLowerCase();
      const matched = terms.filter((t) => hay.includes(t));
      return { doc, matched, score: matched.length / Math.max(terms.length, 1) };
    }).filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k || 5)
      .map((h) => normaliseHit({ chunk: h.doc, score: h.score, matchedTerms: h.matched }))
      .filter(Boolean);
  }
  function normaliseHit(hit) {
    if (!hit) return null;
    const c = hit.chunk || hit.doc || hit;
    if (!c || !(c.text || c.content || c.body || c.title)) return null;
    return {
      chunk: {
        id: c.id || c.title || Math.random().toString(36).slice(2),
        title: c.title || 'Chennai knowledge',
        category: c.category || 'general',
        area: c.area || 'Chennai',
        text: c.text || c.content || c.body || ''
      },
      score: typeof hit.score === 'number' ? hit.score : 0,
      matchedTerms: hit.matchedTerms || []
    };
  }

  /* ── routing + agent results ──────────────────────────────────── */
  function routeQuestion(q) {
    if (Agents && typeof Agents.routeQuestion === 'function') {
      try {
        const r = Agents.routeQuestion(q);
        if (r && Array.isArray(r.agents) && r.agents.length) {
          return {
            intents: r.intents || [], agents: r.agents.filter((a) => agentDefs[a] || a === 'knowledge'),
            areas: r.areas || [], language: r.language || 'en'
          };
        }
      } catch (e) { /* fall through */ }
    }
    const s = q.toLowerCase();
    const picked = [];
    if (/traffic|road|drive|congestion|route|fastest|jam|anna salai|omr|ecr|gst/.test(s)) picked.push('traffic');
    if (/rain|flood|weather|hot|heat|waterlog|monsoon|temperature/.test(s)) picked.push('weather');
    if (/metro|train|bus|mrts|transit|station|airport/.test(s)) picked.push('transit');
    if (/event|concert|festival|crowd|match|show/.test(s)) picked.push('events');
    if (!picked.length) picked.push('knowledge');
    else if (!picked.includes('knowledge')) picked.push('knowledge');
    const areas = zones.filter((z) => s.includes(String(z.name).toLowerCase().split(' ')[0])).map((z) => z.name);
    return { intents: picked.slice(), agents: picked, areas, language: /[\u0B80-\u0BFF]/.test(q) ? 'ta' : 'en' };
  }

  function buildAgentResult(agentId, route, sources) {
    const m = state.metrics;
    const topCorridors = corridors.map((c, i) => ({ name: c.name, v: corridorValue(c, i, false) }))
      .sort((a, b) => b.v - a.v);
    const alerts = getAlerts();
    switch (agentId) {
      case 'traffic':
        return { agentId, summary: 'Citywide congestion index ' + m.congestion + '/100. Heaviest: ' +
          topCorridors.slice(0, 3).map((c) => c.name + ' ' + Math.round(c.v) + '%').join(', ') + '.',
          data: { congestion: m.congestion, corridors: topCorridors.slice(0, 4) } };
      case 'weather':
        return { agentId, summary: m.condition + ', ' + m.temp.toFixed(1) + '°C (feels ' + m.feels.toFixed(1) +
          '°C), humidity ' + m.humidity + '%, rain chance ' + m.rain + '%, wind ' + m.wind + ' km/h.',
          data: { temp: m.temp, rain: m.rain, humidity: m.humidity } };
      case 'transit':
        return { agentId, summary: 'Metro: ' + m.metroStatus + '. ' + metroLines.map((l) =>
          (l.name || l.id) + (firstNum(l.headwayMin, l.headway) != null
            ? ' every ' + firstNum(l.headwayMin, l.headway) + ' min' : '')).join('; ') + '.',
          data: { metroStatus: m.metroStatus } };
      case 'events':
        return { agentId, summary: alerts.length
          ? 'Watch items: ' + alerts.map((a) => a.title).join('; ') + '.'
          : 'No major crowd events flagged in the simulation window.',
          data: { alerts: alerts.length } };
      case 'knowledge':
        return { agentId, summary: 'Retrieved ' + sources.length + ' grounded source' +
          (sources.length === 1 ? '' : 's') + (sources.length
            ? ': ' + sources.map((s) => s.chunk.title).join('; ') : '') + '.',
          data: { sources: sources.length } };
      default: {
        const def = agentDefs[agentId] || {};
        return { agentId, summary: (def.name || agentId) + ' checked its feeds; city congestion ' +
          m.congestion + '/100, metro ' + m.metroStatus.toLowerCase() + '.', data: {} };
      }
    }
  }

  function estimateTokens(text) {
    if (Agents && typeof Agents.estimateTokens === 'function') {
      try { const n = Agents.estimateTokens(text); if (isFinite(n)) return Math.round(n); } catch (e) { /* fallback */ }
    }
    return Math.max(1, Math.round(String(text).length / 4));
  }

  /* ── markdown-lite (escape first, then format) ────────────────── */
  function renderMarkdownLite(text, sourceCount) {
    const lines = esc(text).split(/\r?\n/);
    let html = '', inList = false;
    const inline = (s) => s
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\[(\d{1,2})\]/g, (whole, n) => {
        const num = Number(n);
        return (num >= 1 && num <= sourceCount)
          ? '<button type="button" class="cite-chip" data-cite="' + num +
            '" aria-label="Jump to source ' + num + '">' + num + '</button>'
          : whole;
      });
    lines.forEach((raw) => {
      const line = raw.trim();
      if (/^[-•*]\s+/.test(line)) {
        if (!inList) { html += '<ul>'; inList = true; }
        html += '<li>' + inline(line.replace(/^[-•*]\s+/, '')) + '</li>';
      } else if (/^#{1,4}\s+/.test(line)) {
        if (inList) { html += '</ul>'; inList = false; }
        html += '<h4 class="answer-heading">' + inline(line.replace(/^#{1,4}\s+/, '')) + '</h4>';
      } else {
        if (inList) { html += '</ul>'; inList = false; }
        if (line) html += '<p>' + inline(line) + '</p>';
      }
    });
    if (inList) html += '</ul>';
    return html;
  }
  function stripMarkdown(text) {
    return String(text).replace(/\*\*/g, '').replace(/\[(\d+)\]/g, '').replace(/^[-•*]\s+/gm, '');
  }

  /* ── trace timeline ───────────────────────────────────────────── */
  function traceReset(question) {
    const panel = $('#tracePanel');
    panel.classList.remove('hidden');
    $('#traceList').innerHTML = '';
    $('#traceMeta').textContent = 'routing…';
  }
  function traceStep(agentId, title) {
    const def = agentDefs[agentId] || {};
    const li = document.createElement('li');
    li.className = 'trace-step running';
    li.style.setProperty('--step-color', safeColor(def.color));
    li.innerHTML = '<span class="trace-node" aria-hidden="true">' + esc(def.icon || '◆') + '</span>' +
      '<div class="trace-title">' + esc(title) + '<span class="trace-latency"></span></div>' +
      '<div class="shimmer" aria-hidden="true"></div><div class="trace-detail"></div>' +
      '<div class="trace-tools"></div>';
    $('#traceList').appendChild(li);
    return li;
  }
  function traceDone(li, detailHtml, latencyMs, tools) {
    li.classList.remove('running');
    li.classList.add('done');
    const node = $('.trace-node', li);
    if (node) node.textContent = '✓';
    const shimmer = $('.shimmer', li);
    if (shimmer) shimmer.remove();
    $('.trace-detail', li).innerHTML = detailHtml;
    $('.trace-latency', li).textContent = Math.round(latencyMs) + ' ms';
    if (tools && tools.length) {
      $('.trace-tools', li).innerHTML = tools.map((t) =>
        '<span class="tool-chip">' + esc(t) + '</span>').join('');
    }
  }

  /* ── answer rendering ─────────────────────────────────────────── */
  function showAnswerPanel(question, engineLabel) {
    const panel = $('#answerPanel');
    panel.classList.remove('hidden');
    $('#answerQuestion').textContent = question;
    $('#answerEngine').textContent = engineLabel;
    $('#answerBody').innerHTML = '';
    $('#answerBody').classList.add('streaming');
    $('#citationsWrap').classList.add('hidden');
    $('#followUpsWrap').classList.add('hidden');
    setConfidence(null);
    panel.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'nearest' });
  }
  function setConfidence(value) {
    const fill = $('#confidenceFill'), label = $('#confidenceValue'), meter = $('#confidenceMeter');
    if (value == null) {
      fill.style.width = '0%'; label.textContent = '—';
      meter.setAttribute('aria-valuenow', '0');
      return;
    }
    const v = clamp(value <= 1 ? value * 100 : value, 0, 100);
    requestAnimationFrame(() => { fill.style.width = v + '%'; });
    label.textContent = Math.round(v) + '%';
    meter.setAttribute('aria-valuenow', String(Math.round(v)));
  }
  function renderCitations(sources) {
    const wrap = $('#citationsWrap');
    if (!sources.length) { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');
    $('#citationsCount').textContent = '· ' + sources.length + ' retrieved';
    $('#citationsList').innerHTML = sources.map((s, i) => {
      const c = s.chunk;
      const snippet = c.text.length > 300 ? c.text.slice(0, 300).trim() + '…' : c.text;
      return '<li class="citation-card" id="citation-' + (i + 1) + '">' +
        '<span class="citation-num">' + (i + 1) + '</span>' +
        '<div class="citation-main"><div class="citation-title">' + esc(c.title) + '</div>' +
        '<div class="citation-meta">' + esc(c.category) + ' · ' + esc(c.area) + '</div>' +
        '<p class="citation-text">' + esc(snippet) + '</p></div>' +
        (s.score ? '<span class="citation-score" title="Retrieval score">' + s.score.toFixed(2) + '</span>' : '') +
        '</li>';
    }).join('');
  }
  function renderFollowUps(followUps) {
    const wrap = $('#followUpsWrap');
    const list = (followUps || []).filter(Boolean).slice(0, 4);
    if (!list.length) { wrap.classList.add('hidden'); return; }
    wrap.classList.remove('hidden');
    $('#followUps').innerHTML = list.map((q) =>
      '<button type="button" class="chip" data-question="' + esc(q) + '">' + esc(q) + '</button>').join('');
  }
  async function typewriter(text, sourceCount) {
    const body = $('#answerBody');
    if (reducedMotion) {
      body.innerHTML = renderMarkdownLite(text, sourceCount);
      body.classList.remove('streaming');
      return;
    }
    const words = text.split(/(\s+)/);
    let shown = '';
    const chunk = Math.max(2, Math.round(words.length / 90));
    for (let i = 0; i < words.length; i += chunk) {
      shown += words.slice(i, i + chunk).join('');
      body.innerHTML = renderMarkdownLite(shown, sourceCount);
      await sleep(24);
    }
    body.innerHTML = renderMarkdownLite(text, sourceCount);
    body.classList.remove('streaming');
  }

  /* Local demo synthesis — only if agents.synthesizeDemoAnswer absent */
  function localSynthesize(question, agentResults, sources) {
    const m = state.metrics;
    const lines = [];
    lines.push('Here is what the PulseGrid fleet sees for Chennai right now (simulated telemetry, curated knowledge):');
    agentResults.forEach((r) => {
      const def = agentDefs[r.agentId] || {};
      lines.push('- **' + (def.name || r.agentId) + ':** ' + r.summary);
    });
    if (sources.length) {
      lines.push('From the knowledge base: ' + sources[0].chunk.text.slice(0, 280).trim() + ' [1]' +
        (sources[1] ? ' Related context is in source [2].' : ''));
    }
    lines.push(m.congestion >= 70
      ? 'Bottom line: roads are heavy (' + m.congestion + '/100) — the metro is likely your fastest, calmest option.'
      : 'Bottom line: conditions are manageable (' + m.congestion + '/100 congestion); keep an eye on rain chance at ' + m.rain + '%.');
    return {
      answer: lines.join('\n'),
      confidence: sources.length ? 0.78 : 0.58,
      followUps: sampleQuestions.filter((q) => q !== question).slice(0, 3)
    };
  }

  /* ── the ask flow ─────────────────────────────────────────────── */
  async function ask(question) {
    const q = String(question || '').trim();
    if (!q || state.asking) return;
    state.asking = true;
    state.lastQuestion = q;
    const askBtn = $('#askBtn');
    askBtn.disabled = true;
    $('.ask-btn-text', askBtn).textContent = 'Thinking…';
    const started = performance.now();
    const useGemini = state.settings.mode === 'gemini' && !!getApiKey() && Gemini &&
      typeof Gemini.generate === 'function';

    try {
      traceReset(q);
      /* 1 — orchestrator routing */
      setAgentActive('orchestrator', true, 'routing');
      let t0 = performance.now();
      const route = routeQuestion(q);
      const routeStep = traceStep('orchestrator', 'Orchestrator · routing');
      await sleep(reducedMotion ? 30 : 420);
      const agentNames = route.agents.map((a) => (agentDefs[a] || {}).name || a).join(', ');
      traceDone(routeStep,
        'Intents: <span class="mono">' + esc((route.intents || []).join(', ') || 'general') + '</span>' +
        ' · language <span class="mono">' + esc(route.language || 'en') + '</span>' +
        (route.areas && route.areas.length ? ' · areas <span class="mono">' + esc(route.areas.join(', ')) + '</span>' : '') +
        '<br>Dispatching → ' + esc(agentNames),
        performance.now() - t0, ['routeQuestion']);
      setAgentActive('orchestrator', false);

      /* 2 — RAG retrieval */
      t0 = performance.now();
      const ragStep = traceStep('knowledge', 'Knowledge · retrieval (RAG)');
      setAgentActive('knowledge', true, 'searching');
      await sleep(reducedMotion ? 30 : 380);
      const sources = searchKB(q, 5);
      traceDone(ragStep, sources.length
        ? 'Retrieved <strong>' + sources.length + '</strong> chunks · top: ' + esc(sources[0].chunk.title) +
          (sources[0].matchedTerms && sources[0].matchedTerms.length
            ? ' · matched <span class="mono">' + esc(sources[0].matchedTerms.slice(0, 5).join(', ')) + '</span>' : '')
        : 'No strong KB match — answering from live simulation state.',
        performance.now() - t0, ['chunkDocuments', 'search']);
      setAgentActive('knowledge', false);

      /* 3 — specialist agents, sequentially */
      const agentResults = [];
      for (const agentId of route.agents) {
        if (agentId === 'knowledge') {
          agentResults.push(buildAgentResult('knowledge', route, sources));
          continue;
        }
        const def = agentDefs[agentId] || {};
        t0 = performance.now();
        const step = traceStep(agentId, (def.name || agentId) + ' · analysing');
        setAgentActive(agentId, true, 'working');
        await sleep(reducedMotion ? 30 : 460 + Math.random() * 380);
        const result = buildAgentResult(agentId, route, sources);
        agentResults.push(result);
        traceDone(step, esc(result.summary), performance.now() - t0,
          Array.isArray(def.tools) ? def.tools.slice(0, 3) : []);
        setAgentActive(agentId, false);
      }

      /* 4 — synthesis */
      t0 = performance.now();
      const synthStep = traceStep('orchestrator',
        useGemini ? 'Orchestrator · Gemini synthesis' : 'Orchestrator · demo synthesis');
      setAgentActive('orchestrator', true, 'synthesising');
      showAnswerPanel(q, useGemini ? 'Gemini · ' + (state.settings.model || 'default model') : 'Demo synthesis');
      renderCitations(sources);

      let answerText = '', confidence = null, followUps = [];
      if (useGemini) {
        try {
          const prompt = typeof Gemini.buildPrompt === 'function'
            ? Gemini.buildPrompt(q, agentResults, sources)
            : q;
          let streamed = '';
          const body = $('#answerBody');
          const result = await Gemini.generate({
            apiKey: getApiKey(),
            model: state.settings.model || undefined,
            prompt: prompt,
            onChunk: (chunk) => {
              streamed += String(chunk || '');
              body.innerHTML = renderMarkdownLite(streamed, sources.length);
            }
          });
          answerText = (typeof result === 'string' && result) ? result : streamed;
          if (!answerText) throw new Error('Empty response from Gemini');
          body.innerHTML = renderMarkdownLite(answerText, sources.length);
          body.classList.remove('streaming');
          confidence = sources.length ? 0.86 : 0.7;
          followUps = sampleQuestions.filter((s) => s !== q).slice(0, 3);
        } catch (err) {
          toast('Gemini request failed — fell back to Demo synthesis. Check your key in Settings.', 'warn');
          $('#answerEngine').textContent = 'Demo synthesis (Gemini fallback)';
          const demo = demoAnswer(q, agentResults, sources);
          answerText = demo.answer; confidence = demo.confidence; followUps = demo.followUps;
          await typewriter(answerText, sources.length);
        }
      } else {
        await sleep(reducedMotion ? 20 : 320);
        const demo = demoAnswer(q, agentResults, sources);
        answerText = demo.answer; confidence = demo.confidence; followUps = demo.followUps;
        await typewriter(answerText, sources.length);
      }

      const tokens = estimateTokens(q + answerText);
      traceDone(synthStep,
        'Fused <strong>' + agentResults.length + '</strong> agent reports + <strong>' + sources.length +
        '</strong> sources · ~<span class="mono">' + tokens + ' tokens</span> · engine ' +
        (useGemini ? 'Gemini (streamed)' : 'demo (offline)'),
        performance.now() - t0, useGemini ? ['gemini.generate'] : ['synthesizeDemoAnswer']);
      setAgentActive('orchestrator', false);
      $('#traceMeta').textContent = route.agents.length + ' agents · ' +
        ((performance.now() - started) / 1000).toFixed(1) + 's total';

      state.lastAnswerText = stripMarkdown(answerText);
      setConfidence(confidence);
      renderFollowUps(followUps);
      if (state.settings.tts) speak(state.lastAnswerText);
    } catch (err) {
      toast('Something went wrong while answering. Please try again.', 'error');
      $('#answerBody').classList.remove('streaming');
    } finally {
      state.asking = false;
      askBtn.disabled = false;
      $('.ask-btn-text', askBtn).textContent = 'Ask PulseGrid';
      Object.keys(agentDefs).forEach((id) => setAgentActive(id, false));
    }
  }
  function demoAnswer(q, agentResults, sources) {
    if (Agents && typeof Agents.synthesizeDemoAnswer === 'function') {
      try {
        const r = Agents.synthesizeDemoAnswer(q, agentResults, sources);
        if (r && r.answer) {
          return {
            answer: String(r.answer),
            confidence: r.confidence != null ? r.confidence : 0.75,
            followUps: Array.isArray(r.followUps) ? r.followUps : []
          };
        }
      } catch (e) { /* fall through */ }
    }
    return localSynthesize(q, agentResults, sources);
  }

  /* ── voice ────────────────────────────────────────────────────── */
  let recognition = null;
  function toggleVoice() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = $('#voiceBtn');
    if (!SR) {
      toast('Voice input is not supported in this browser. Try Chrome or Edge.', 'warn');
      return;
    }
    if (recognition) { recognition.stop(); return; }
    recognition = new SR();
    recognition.lang = state.settings.voiceLang || 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    const input = $('#askInput');
    btn.classList.add('listening');
    btn.setAttribute('aria-label', 'Stop listening');
    recognition.onresult = (event) => {
      let transcript = '';
      for (const res of event.results) transcript += res[0].transcript;
      input.value = transcript;
      if (event.results[event.results.length - 1].isFinal && transcript.trim()) {
        ask(transcript.trim());
      }
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        toast('Voice input error (' + event.error + '). Check microphone permission.', 'error');
      }
    };
    recognition.onend = () => {
      recognition = null;
      btn.classList.remove('listening');
      btn.setAttribute('aria-label', 'Ask by voice');
    };
    try { recognition.start(); toast('Listening… speak in ' +
      (recognition.lang === 'ta-IN' ? 'Tamil' : 'English') + '.', 'info'); }
    catch (e) { recognition = null; btn.classList.remove('listening'); }
  }
  function speak(text) {
    if (!('speechSynthesis' in window)) {
      toast('Text-to-speech is not supported in this browser.', 'warn');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text).slice(0, 900));
    utter.lang = state.settings.voiceLang || 'en-IN';
    utter.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const match = voices.find((v) => v.lang === utter.lang) ||
      voices.find((v) => v.lang && v.lang.startsWith(utter.lang.slice(0, 2)));
    if (match) utter.voice = match;
    window.speechSynthesis.speak(utter);
  }

  /* ── zone drawer ──────────────────────────────────────────────── */
  function fillZoneStats(zone) {
    const cong = state.zoneCongestion.get(zone.id);
    const flood = pct(zone.floodRisk);
    const base = pct(zone.baseCongestion);
    $('#zoneCongestion').textContent = cong != null ? Math.round(cong) + '%' : '—';
    $('#zoneCongestionBar').style.width = (cong || 0) + '%';
    $('#zoneFlood').textContent = flood != null
      ? (flood >= 70 ? 'High' : flood >= 45 ? 'Moderate' : 'Low') + ' · ' + Math.round(flood) + '%' : '—';
    $('#zoneFloodBar').style.width = (flood || 0) + '%';
    $('#zoneBase').textContent = base != null ? Math.round(base) + '%' : '—';
    $('#zoneBaseBar').style.width = (base || 0) + '%';
  }
  function openZoneDrawer(zoneOrId) {
    const zone = typeof zoneOrId === 'object' && zoneOrId !== null
      ? (zones.find((z) => z.id === zoneOrId.id) || zoneOrId)
      : zones.find((z) => String(z.id) === String(zoneOrId));
    if (!zone) return;
    state.selectedZone = zone;
    $('#zoneDrawerTitle').textContent = zone.name || zone.id;
    $('#zoneDrawerType').textContent = String(zone.type || 'zone').replace(/-/g, ' ');
    $('#zoneDrawerDesc').textContent = zone.description || '';
    fillZoneStats(zone);
    const nameKey = String(zone.name || '').toLowerCase();
    const docs = documents.filter((d) =>
      String(d.area || '').toLowerCase().includes(nameKey.split(' ')[0]) ||
      String(d.title || '').toLowerCase().includes(nameKey.split(' ')[0]) ||
      String(d.text || d.content || '').toLowerCase().includes(nameKey)).slice(0, 4);
    const fallbackDocs = docs.length ? docs : searchKB(zone.name + ' ' + (zone.type || ''), 3)
      .map((h) => h.chunk);
    $('#zoneDocs').innerHTML = fallbackDocs.length ? fallbackDocs.map((d) =>
      '<li class="drawer-doc"><h4>' + esc(d.title || 'Local note') + '</h4><p>' +
      esc(String(d.text || d.content || '').slice(0, 220)) + '</p></li>').join('')
      : '<li class="feed-empty">No curated notes for this zone yet.</li>';
    $('#zoneAskBtn').onclick = () => {
      closeZoneDrawer();
      const q = 'What is happening in ' + zone.name + ' right now — traffic, flood risk and best way in or out?';
      $('#askInput').value = q;
      ask(q);
    };
    $('#drawerScrim').classList.remove('hidden');
    const drawer = $('#zoneDrawer');
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
    if (MapMod && typeof MapMod.highlightZone === 'function') {
      try { MapMod.highlightZone(zone.id); } catch (e) { /* optional */ }
    }
    $('#zoneDrawerClose').focus();
  }
  function closeZoneDrawer() {
    $('#drawerScrim').classList.add('hidden');
    const drawer = $('#zoneDrawer');
    drawer.classList.add('hidden');
    drawer.setAttribute('aria-hidden', 'true');
    state.selectedZone = null;
  }

  /* ── command palette ──────────────────────────────────────────── */
  const palette = { items: [], filtered: [], index: 0 };
  function paletteItems() {
    const items = [
      { kind: 'Action', icon: '✦', title: 'Ask a question', sub: 'Focus the ask box', run: () => $('#askInput').focus() },
      { kind: 'Action', icon: '⚙', title: 'Open settings', sub: 'Gemini key, model, voice', run: openSettings },
      { kind: 'Action', icon: '🎙', title: 'Ask by voice', sub: state.settings.voiceLang, run: toggleVoice },
      { kind: 'Action', icon: '◎', title: 'Jump to live grid map', sub: 'Zone congestion map', run: () => $('#mapPanel').scrollIntoView({ behavior: 'smooth' }) },
      { kind: 'Action', icon: '≋', title: 'Jump to live feeds', sub: 'Corridors, weather, alerts', run: () => $('#feedsPanel').scrollIntoView({ behavior: 'smooth' }) },
      { kind: 'Action', icon: '⬡', title: 'Jump to agent fleet', sub: 'Specialist roster', run: () => $('#agentsPanel').scrollIntoView({ behavior: 'smooth' }) }
    ];
    sampleQuestions.forEach((q) => items.push({
      kind: 'Question', icon: '？', title: q, sub: 'Ask PulseGrid',
      run: () => { $('#askInput').value = q; ask(q); }
    }));
    zones.forEach((z) => items.push({
      kind: 'Zone', icon: '⌖', title: z.name,
      sub: String(z.type || 'zone').replace(/-/g, ' ') + ' · congestion ' +
        Math.round(state.zoneCongestion.get(z.id) || 0) + '%',
      run: () => openZoneDrawer(z)
    }));
    return items;
  }
  function fuzzyScore(query, text) {
    const q = query.toLowerCase(), t = text.toLowerCase();
    if (!q) return 1;
    if (t.includes(q)) return 100 - t.indexOf(q);
    let qi = 0, score = 0, streak = 0;
    for (let i = 0; i < t.length && qi < q.length; i++) {
      if (t[i] === q[qi]) { qi++; streak++; score += 2 + streak; }
      else streak = 0;
    }
    return qi === q.length ? score : -1;
  }
  function renderPalette() {
    const list = $('#paletteList');
    if (!palette.filtered.length) {
      list.innerHTML = '<li class="palette-empty">No matches — press Enter to ask PulseGrid directly.</li>';
      return;
    }
    list.innerHTML = palette.filtered.map((item, i) =>
      '<li class="palette-item' + (i === palette.index ? ' selected' : '') +
      '" role="option" aria-selected="' + (i === palette.index) + '" data-index="' + i + '">' +
      '<span class="pi-icon" aria-hidden="true">' + esc(item.icon) + '</span>' +
      '<span class="pi-main"><span class="pi-title">' + esc(item.title) + '</span><br>' +
      '<span class="pi-sub">' + esc(item.sub || '') + '</span></span>' +
      '<span class="pi-kind">' + esc(item.kind) + '</span></li>').join('');
    const selected = $('.palette-item.selected', list);
    if (selected) selected.scrollIntoView({ block: 'nearest' });
  }
  function filterPalette(query) {
    palette.filtered = palette.items
      .map((item) => ({ item, score: fuzzyScore(query, item.title + ' ' + item.kind) }))
      .filter((x) => x.score >= 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 14)
      .map((x) => x.item);
    palette.index = 0;
    renderPalette();
  }
  function openPalette() {
    palette.items = paletteItems();
    $('#paletteModal').classList.remove('hidden');
    const input = $('#paletteInput');
    input.value = '';
    filterPalette('');
    setTimeout(() => input.focus(), 30);
  }
  function closePalette() { $('#paletteModal').classList.add('hidden'); }
  function runPaletteItem(item) {
    closePalette();
    if (item) setTimeout(item.run, 40);
  }

  /* ── settings ─────────────────────────────────────────────────── */
  function modelOptions() {
    if (Gemini && Array.isArray(Gemini.MODELS) && Gemini.MODELS.length) return Gemini.MODELS;
    return [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash (fast)' },
      { id: 'gemini-2.5-pro', label: 'Gemini 2.5 Pro (deep)' }
    ];
  }
  function syncModeUI() {
    const gemini = state.settings.mode === 'gemini';
    const pill = $('#modePill');
    pill.classList.toggle('mode-gemini', gemini);
    pill.classList.toggle('mode-demo', !gemini);
    $('#modePillText').textContent = gemini ? 'Gemini Mode' : 'Demo Mode';
    $('#askEngineTag').textContent = gemini
      ? 'Multi-agent · RAG · Gemini streamed' : 'Multi-agent · RAG grounded';
    $('#modeDemoBtn').setAttribute('aria-checked', String(!gemini));
    $('#modeGeminiBtn').setAttribute('aria-checked', String(gemini));
    updateFooter();
  }
  function openSettings() {
    $('#apiKeyInput').value = getApiKey();
    const select = $('#modelSelect');
    select.innerHTML = modelOptions().map((m) =>
      '<option value="' + esc(m.id) + '">' + esc(m.label || m.id) + '</option>').join('');
    if (state.settings.model) select.value = state.settings.model;
    $('#voiceLangSelect').value = state.settings.voiceLang;
    $('#ttsToggle').checked = !!state.settings.tts;
    syncModeUI();
    $('#settingsModal').classList.remove('hidden');
    setTimeout(() => $('#settingsClose').focus(), 30);
  }
  function closeSettings() { $('#settingsModal').classList.add('hidden'); }
  function saveSettingsFromUI() {
    const key = $('#apiKeyInput').value.trim();
    try {
      if (key) localStorage.setItem(LS_KEY, key);
      else localStorage.removeItem(LS_KEY);
    } catch (e) { /* storage unavailable */ }
    state.settings.model = $('#modelSelect').value;
    state.settings.voiceLang = $('#voiceLangSelect').value;
    state.settings.tts = $('#ttsToggle').checked;
    if (state.settings.mode === 'gemini' && !key) {
      state.settings.mode = 'demo';
      toast('Gemini mode needs an API key — staying in Demo Mode. Get a free key from Google AI Studio.', 'warn');
    } else {
      toast(state.settings.mode === 'gemini'
        ? 'Settings saved — Gemini mode active.' : 'Settings saved — Demo mode active.', 'success');
    }
    saveSettings();
    syncModeUI();
    closeSettings();
  }
  function updateFooter() {
    const el = $('#footerMeta');
    if (!el) return;
    el.textContent = 'Knowledge base: ' + documents.length + ' documents · ' +
      zones.length + ' zones · ' + Object.keys(agentDefs).length + ' agents · Engine: ' +
      (state.settings.mode === 'gemini' ? 'Gemini (' + (state.settings.model || 'default') + ')' : 'Demo synthesis (offline)');
  }

  /* ── wiring ───────────────────────────────────────────────────── */
  function wireEvents() {
    $('#askForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const q = $('#askInput').value.trim();
      if (q) ask(q);
    });
    document.addEventListener('click', (e) => {
      const chip = e.target.closest('[data-question]');
      if (chip) {
        $('#askInput').value = chip.dataset.question;
        ask(chip.dataset.question);
        return;
      }
      const cite = e.target.closest('[data-cite]');
      if (cite) {
        const card = $('#citation-' + cite.dataset.cite);
        if (card) {
          card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
          card.classList.add('flash');
          setTimeout(() => card.classList.remove('flash'), 1600);
        }
      }
    });
    $('#voiceBtn').addEventListener('click', toggleVoice);
    $('#speakBtn').addEventListener('click', () => {
      if (state.lastAnswerText) speak(state.lastAnswerText);
      else toast('Ask a question first, then I can read the answer aloud.', 'info');
    });
    $('#copyBtn').addEventListener('click', async () => {
      if (!state.lastAnswerText) { toast('Nothing to copy yet.', 'info'); return; }
      try {
        await navigator.clipboard.writeText(
          'Q: ' + state.lastQuestion + '\n\n' + state.lastAnswerText + '\n\n— PulseGrid');
        toast('Answer copied to clipboard.', 'success');
      } catch (e) { toast('Copy failed — your browser blocked clipboard access.', 'error'); }
    });

    $('#settingsBtn').addEventListener('click', openSettings);
    $('#modePill').addEventListener('click', openSettings);
    $('#settingsClose').addEventListener('click', closeSettings);
    $('#settingsSave').addEventListener('click', saveSettingsFromUI);
    $('#modeDemoBtn').addEventListener('click', () => { state.settings.mode = 'demo'; syncModeUI(); });
    $('#modeGeminiBtn').addEventListener('click', () => { state.settings.mode = 'gemini'; syncModeUI(); });
    $('#clearKeyBtn').addEventListener('click', () => {
      $('#apiKeyInput').value = '';
      try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
      if (state.settings.mode === 'gemini') { state.settings.mode = 'demo'; saveSettings(); }
      syncModeUI();
      toast('Gemini API key cleared from this browser.', 'info');
    });
    $('#settingsModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closeSettings();
    });

    $('#paletteBtn').addEventListener('click', openPalette);
    $('#paletteModal').addEventListener('click', (e) => {
      if (e.target === e.currentTarget) closePalette();
    });
    $('#paletteInput').addEventListener('input', (e) => filterPalette(e.target.value.trim()));
    $('#paletteInput').addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        palette.index = Math.min(palette.index + 1, palette.filtered.length - 1);
        renderPalette();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        palette.index = Math.max(palette.index - 1, 0);
        renderPalette();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const item = palette.filtered[palette.index];
        if (item) runPaletteItem(item);
        else {
          const q = e.target.value.trim();
          closePalette();
          if (q) { $('#askInput').value = q; ask(q); }
        }
      }
    });
    $('#paletteList').addEventListener('click', (e) => {
      const li = e.target.closest('.palette-item');
      if (li) runPaletteItem(palette.filtered[Number(li.dataset.index)]);
    });

    $('#zoneDrawerClose').addEventListener('click', closeZoneDrawer);
    $('#drawerScrim').addEventListener('click', closeZoneDrawer);

    document.addEventListener('keydown', (e) => {
      const tag = (document.activeElement || {}).tagName;
      const typing = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $('#paletteModal').classList.contains('hidden') ? openPalette() : closePalette();
      } else if (e.key === 'Escape') {
        closePalette(); closeSettings(); closeZoneDrawer();
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        $('#askInput').focus();
        $('#askPanel').scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
      }
    });
  }

  /* ── init ─────────────────────────────────────────────────────── */
  function init() {
    loadSettings();
    if (!state.settings.model) {
      const models = modelOptions();
      state.settings.model = models.length ? models[0].id : '';
    }
    initSimulation();
    initRAG();
    renderRoster();
    renderSampleChips();
    buildCorridorFeed();
    state.metrics = deriveMetrics(false);
    renderMap();
    refreshAll();
    syncModeUI();
    wireEvents();
    tickClock();
    setInterval(tickClock, 1000);
    startTicking();
    if (!Data) {
      toast('City knowledge module not loaded — running on built-in fallback data.', 'warn');
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
