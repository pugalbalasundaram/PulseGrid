/* PulseGrid — Power Tools UI + motion layer. Additive; core app untouched. */
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.from((r || document).querySelectorAll(s)); };
  var Data = window.PulseGridData, F = window.PulseGridFeatures;
  if (!Data || !F) return;
  var zones = Data.zones || [];
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function toast(msg) {
    var wrap = $("#toasts"); if (!wrap) return;
    var el = document.createElement("div"); el.className = "toast toast-info";
    el.innerHTML = '<span class="toast-icon" aria-hidden="true">●</span><span>' + esc(msg) + "</span>";
    wrap.appendChild(el);
    setTimeout(function () { el.classList.add("leaving"); setTimeout(function () { el.remove(); }, 380); }, 5200);
  }
  function liveCongestion() {
    var out = {};
    zones.forEach(function (z) {
      var el = document.querySelector('[data-zone="' + z.id + '"]');
      if (el) { var m = /(\d+)%|(\d+) congestion|congestion (\d+)/i.exec(el.getAttribute("aria-label") || "");
        if (m) out[z.id] = +(m[1] || m[2] || m[3]); }
    });
    return out;
  }
  /* ---- tabs ---- */
  $$(".feat-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      $$(".feat-tab").forEach(function (t) { t.classList.toggle("active", t === tab); });
      $$(".feat-pane").forEach(function (p) { p.classList.toggle("hidden", p.id !== "pane-" + tab.dataset.feat); });
      if (tab.dataset.feat === "whatif") renderWhatIf();
    });
  });
  function fillSelect(sel, extra) {
    if (!sel) return;
    sel.innerHTML = (extra || "") + zones.map(function (z) {
      return '<option value="' + esc(z.id) + '">' + esc(z.name) + "</option>"; }).join("");
  }
  ["tripFrom", "tripTo", "cmpA", "cmpB"].forEach(function (id) { fillSelect($("#" + id)); });
  fillSelect($("#subArea"), '<option value="All Chennai">All Chennai</option>');
  var setVal = function (id, v) { var el = $("#" + id); if (el) el.value = v; };
  setVal("tripFrom", "anna-nagar"); setVal("tripTo", "omr");
  setVal("cmpA", "t-nagar"); setVal("cmpB", "besant-nagar");
  var zoneById = function (id) { return zones.find(function (z) { return z.id === id; }); };

  /* ---- trip planner + animated route on map ---- */
  function drawRoute(a, b) {
    var svg = $("#mapContainer svg"); if (!svg) return;
    var old = svg.querySelector(".np-route"); if (old) old.remove();
    var NS = "http://www.w3.org/2000/svg";
    var g = document.createElementNS(NS, "g"); g.setAttribute("class", "np-route");
    var mx = (a.x + b.x) / 2 * 10, my = (a.y + b.y) / 2 * 10 - 60;
    var d = "M" + a.x * 10 + "," + a.y * 10 + " Q" + mx + "," + my + " " + b.x * 10 + "," + b.y * 10;
    g.innerHTML = '<path d="' + d + '" fill="none" stroke="#d8d5cc" stroke-width="7" stroke-opacity="0.25" stroke-linecap="round"/>' +
      '<path class="np-route-line" d="' + d + '" fill="none" stroke="#d8d5cc" stroke-width="3.5" stroke-linecap="round"/>' +
      (reduced ? "" : '<circle r="8" fill="#fff" stroke="#d8d5cc" stroke-width="3.5"><animateMotion dur="3.2s" repeatCount="indefinite" path="' + d + '"/></circle>');
    svg.appendChild(g);
  }
  function planTrip() {
    var a = zoneById($("#tripFrom").value), b = zoneById($("#tripTo").value);
    var box = $("#tripResults");
    if (!a || !b || a.id === b.id) { box.innerHTML = '<p class="feat-hint">Pick two different areas.</p>'; return; }
    var opts = F.planTrip(a, b, liveCongestion());
    box.innerHTML = '<p class="trip-head">' + esc(a.name) + " → " + esc(b.name) + " · " + opts[0].km + " km schematic</p>" +
      '<div class="trip-grid">' + opts.map(function (o, i) {
        return '<article class="trip-card' + (o.recommended ? " best" : "") + '" style="animation-delay:' + i * 90 + 'ms">' +
          (o.recommended ? '<span class="best-tag">Recommended</span>' : "") +
          '<h4>' + o.icon + " " + esc(o.mode) + "</h4>" +
          '<p class="trip-time">' + o.minutes + '<small> min</small></p>' +
          '<p class="trip-meta">₹' + o.cost + " · " + o.co2 + " kg CO₂</p>" +
          '<p class="trip-note">' + esc(o.note) + "</p></article>";
      }).join("") + "</div>";
    drawRoute(a, b);
    $("#mapPanel").scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" });
  }
  var tripGo = $("#tripGo"); if (tripGo) tripGo.addEventListener("click", planTrip);
  var swap = $("#tripSwap"); if (swap) swap.addEventListener("click", function () {
    var f = $("#tripFrom"), t = $("#tripTo"), v = f.value; f.value = t.value; t.value = v; });

  /* ---- what-if simulator ---- */
  function renderWhatIf() {
    var rain = +$("#rainSlider").value, peak = +$("#peakSlider").value / 100;
    $("#rainVal").textContent = rain + " mm/hr";
    $("#peakVal").textContent = peak.toFixed(1) + "×";
    var rows = F.whatIf(zones, rain, peak);
    $("#whatifResults").innerHTML = '<div class="whatif-grid">' + rows.map(function (r, i) {
      return '<div class="whatif-row lvl-' + r.level + '" style="animation-delay:' + i * 45 + 'ms">' +
        '<span class="wi-name">' + esc(r.name) + '</span>' +
        '<span class="wi-bar"><i style="width:' + r.congestion + '%"></i></span>' +
        '<span class="wi-num">' + r.congestion + '% traffic</span>' +
        '<span class="wi-flood">🌊 ' + r.floodRisk + "%</span></div>";
    }).join("") + '</div><p class="feat-hint">Simulated prediction from base load, flood risk and your sliders — not a live forecast.</p>';
    rows.forEach(function (r) {
      var core = document.querySelector('[data-zone-core="' + r.id + '"]');
      if (core) core.setAttribute("fill", r.level === "severe" ? "#f4f2ec" : r.level === "high" ? "#c8f542" : r.level === "moderate" ? "#c8f542" : "#c8f542");
    });
  }
  ["rainSlider", "peakSlider"].forEach(function (id) {
    var el = $("#" + id); if (el) el.addEventListener("input", renderWhatIf); });

  /* ---- compare zones ---- */
  function compare() {
    var c = F.compareZones(zoneById($("#cmpA").value), zoneById($("#cmpB").value), liveCongestion());
    function card(z) {
      return '<article class="cmp-card"><h4>' + esc(z.name) + '</h4><p class="cmp-type">' + esc(z.type) + " · " + esc(z.density) + ' density</p>' +
        '<p class="cmp-score">' + z.calmScore + '<small> calm score</small></p>' +
        '<ul><li>Traffic now <strong>' + z.congestion + '%</strong></li><li>Flood risk <strong>' + z.floodRisk +
        '%</strong></li><li>Base load <strong>' + z.baseLoad + '%</strong></li></ul><p class="trip-note">' + esc(z.description) + "</p></article>";
    }
    $("#cmpResults").innerHTML = '<div class="cmp-grid">' + card(c.a) + card(c.b) + '</div>' +
      '<p class="feat-hint">Calmer right now: <strong>' + esc(c.calmer) + "</strong></p>";
  }
  var cmpGo = $("#cmpGo"); if (cmpGo) cmpGo.addEventListener("click", compare);

  /* ---- smart alert subscriptions ---- */
  var LS_SUBS = "pulsegrid.subscriptions", LS_HIST = "pulsegrid.history";
  function load(key, dflt) { try { return JSON.parse(localStorage.getItem(key)) || dflt; } catch (e) { return dflt; } }
  function save(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} }
  var subs = load(LS_SUBS, []), seenAlerts = {};
  function renderSubs() {
    $("#subList").innerHTML = subs.length ? subs.map(function (s, i) {
      return '<span class="sub-chip">● ' + esc(s.area) + " · " + esc(s.type) +
        ' <button type="button" data-unsub="' + i + '" aria-label="Remove subscription">✕</button></span>';
    }).join("") : '<span class="feat-hint">No subscriptions yet.</span>';
    $$("[data-unsub]").forEach(function (b) { b.addEventListener("click", function () {
      subs.splice(+b.dataset.unsub, 1); save(LS_SUBS, subs); renderSubs(); }); });
  }
  renderSubs();
  var subGo = $("#subGo"); if (subGo) subGo.addEventListener("click", function () {
    var areaSel = $("#subArea");
    var area = areaSel.value === "All Chennai" ? "All Chennai" : (zoneById(areaSel.value) || {}).name;
    subs.push({ area: area, type: $("#subType").value }); save(LS_SUBS, subs); renderSubs();
    toast("Subscribed: " + area + " (" + $("#subType").value + ") alerts");
  });
  setInterval(function () {
    if (!subs.length) return;
    $$("#alertsFeed li").forEach(function (li) {
      var text = li.textContent.trim(); if (!text || seenAlerts[text]) return;
      seenAlerts[text] = 1;
      var alert = { area: "", title: text, message: text };
      if (subs.some(function (s) { return F.alertMatches(s, alert); })) toast("PulseGrid alert: " + text.slice(0, 110));
    });
  }, 5000);

  /* ---- history + export ---- */
  var history = load(LS_HIST, []);
  function renderHistory() {
    var box = $("#historyChips"); if (!box) return;
    box.innerHTML = history.length ? history.map(function (q) {
      return '<button type="button" class="chip hist-chip">' + esc(q) + "</button>"; }).join("")
      : '<span class="feat-hint">Ask something — it will appear here for one-tap rerun.</span>';
    $$(".hist-chip", box).forEach(function (chip) { chip.addEventListener("click", function () {
      var input = $("#askInput"); input.value = chip.textContent;
      $("#askForm").requestSubmit(); }); });
  }
  renderHistory();
  var form = $("#askForm");
  if (form) form.addEventListener("submit", function () {
    var q = $("#askInput").value.trim(); if (!q) return;
    history = F.pushHistory(history, q, 8); save(LS_HIST, history); renderHistory();
  });
  var answerHead = $("#answerPanel .panel-head");
  if (answerHead && !$("#exportBtn")) {
    var btn = document.createElement("button");
    btn.id = "exportBtn"; btn.type = "button"; btn.className = "btn btn-ghost";
    btn.textContent = "⬇ Export .md";
    btn.addEventListener("click", function () {
      var q = ($("#answerQuestion") || {}).textContent || "";
      var a = ($("#answerBody") || {}).innerText || "";
      var cites = $$("#citationsList li").map(function (li) { return li.textContent.trim(); });
      var blob = new Blob([F.reportMarkdown("PulseGrid Report", q, a, cites)], { type: "text/markdown" });
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob); link.download = "pulsegrid-report.md"; link.click();
      setTimeout(function () { URL.revokeObjectURL(link.href); }, 2000);
      toast("Report downloaded as Markdown");
    });
    answerHead.appendChild(btn);
  }

  /* ---- motion: traffic particles speed + trace packet + counters ---- */
  if (!reduced) {
    setInterval(function () {
      $$("[data-corridor-flow]").forEach(function (el, i) {
        el.style.animationDuration = (0.7 + (i % 4) * 0.35) + "s";
      });
    }, 4000);
    var trace = $("#tracePanel");
    if (trace) new MutationObserver(function () {
      if (!trace.classList.contains("hidden")) {
        trace.classList.remove("trace-running"); void trace.offsetWidth;
        trace.classList.add("trace-running");
      }
    }).observe(trace, { attributes: true, attributeFilter: ["class"] });
  }
})();
