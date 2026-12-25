/* PulseGrid — advanced features logic (pure, no DOM). Browser + Node. */
(function (root) {
  "use strict";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function distKm(a, b) {
    // Schematic coords are 0-100 over roughly 30km x 40km of Chennai.
    var dx = (a.x - b.x) * 0.30, dy = (a.y - b.y) * 0.40;
    return Math.sqrt(dx * dx + dy * dy);
  }
  function congestionOf(zone, live) {
    if (live && live[zone.id] != null) return clamp(live[zone.id], 0, 100);
    return Math.round((zone.baseCongestion || 0.5) * 100);
  }
  /* Multi-modal trip options between two zones. */
  function planTrip(from, to, live) {
    if (!from || !to || from.id === to.id) return [];
    var km = Math.max(1.2, distKm(from, to));
    var cong = (congestionOf(from, live) + congestionOf(to, live)) / 2; // 0-100
    var roadFactor = 1 + cong / 110; // heavy traffic ~1.9x slower
    var metroKm = km * 1.15;
    var opts = [
      { mode: "Metro + walk", icon: "⬢", minutes: Math.round(8 + metroKm / 32 * 60),
        cost: Math.round(20 + metroKm * 2.2), co2: +(metroKm * 0.03).toFixed(2),
        note: "Traffic-proof. First/last mile by walk or share auto." },
      { mode: "MTC bus", icon: "🚌", minutes: Math.round(6 + km / 20 * 60 * roadFactor),
        cost: Math.round(10 + km * 1.1), co2: +(km * 0.05).toFixed(2),
        note: "Cheapest. Shares road congestion" + (cong > 65 ? " — heavy right now." : ".") },
      { mode: "Auto / cab", icon: "🛺", minutes: Math.round(4 + km / 30 * 60 * roadFactor),
        cost: Math.round(50 + km * 18), co2: +(km * 0.16).toFixed(2),
        note: "Door to door." + (cong > 65 ? " Surge + slow corridors likely." : " Roads look manageable.") },
      { mode: "Two-wheeler", icon: "🏍️", minutes: Math.round(3 + km / 30 * 60 * (1 + cong / 90)),
        cost: Math.round(km * 3.2), co2: +(km * 0.07).toFixed(2),
        note: "Weaves through traffic; parking at destination is the catch." }
    ];
    opts.forEach(function (o) { o.km = +km.toFixed(1); o.score = o.minutes + o.cost / 12 + o.co2 * 18; });
    opts.sort(function (a, b) { return a.score - b.score; });
    opts[0].recommended = true;
    return opts;
  }
  /* What-if: rain (mm/hr) + peak multiplier -> per-zone predicted congestion & flood risk. */
  function whatIf(zones, rainMm, peak) {
    rainMm = clamp(+rainMm || 0, 0, 60); peak = clamp(+peak || 1, 0.5, 1.8);
    return zones.map(function (z) {
      var base = (z.baseCongestion || 0.5) * 100;
      var rainHit = rainMm * (0.35 + (z.floodRisk || 0) * 0.9);
      var cong = clamp(Math.round(base * (0.55 + peak * 0.45) + rainHit * 0.65), 2, 99);
      var flood = clamp(Math.round(((z.floodRisk || 0) * 55) + rainMm * 1.15 * (0.4 + (z.floodRisk || 0))), 1, 99);
      return { id: z.id, name: z.name, congestion: cong, floodRisk: flood,
        level: cong >= 80 || flood >= 80 ? "severe" : cong >= 62 || flood >= 58 ? "high" : cong >= 42 ? "moderate" : "low" };
    }).sort(function (a, b) { return b.congestion + b.floodRisk - (a.congestion + a.floodRisk); });
  }
  function compareZones(a, b, live) {
    function row(z) {
      return { id: z.id, name: z.name, type: z.type, density: z.populationDensity,
        congestion: congestionOf(z, live), floodRisk: Math.round((z.floodRisk || 0) * 100),
        baseLoad: Math.round((z.baseCongestion || 0) * 100), description: z.description };
    }
    var ra = row(a), rb = row(b);
    ra.calmScore = Math.round(100 - (ra.congestion * 0.6 + ra.floodRisk * 0.4));
    rb.calmScore = Math.round(100 - (rb.congestion * 0.6 + rb.floodRisk * 0.4));
    return { a: ra, b: rb, calmer: ra.calmScore >= rb.calmScore ? ra.name : rb.name };
  }
  /* Smart alert subscription matching. sub={area,type}; alert={area,title,message,level} */
  function alertMatches(sub, alert) {
    if (!sub || !alert) return false;
    var areaOk = !sub.area || sub.area === "All Chennai" ||
      String(alert.area || "").toLowerCase().indexOf(String(sub.area).toLowerCase()) >= 0 ||
      String(alert.title + " " + alert.message).toLowerCase().indexOf(String(sub.area).toLowerCase()) >= 0;
    if (!areaOk) return false;
    if (!sub.type || sub.type === "all") return true;
    var hay = (alert.title + " " + alert.message).toLowerCase();
    var keys = { traffic: ["congest", "traffic", "corridor", "gridlock", "slow"],
      weather: ["rain", "flood", "waterlog", "heat", "storm", "weather"],
      transit: ["metro", "train", "bus", "station", "transit"] }[sub.type] || [];
    return keys.some(function (k) { return hay.indexOf(k) >= 0; });
  }
  function pushHistory(list, q, max) {
    q = String(q || "").trim(); if (!q) return list || [];
    var out = [q].concat((list || []).filter(function (x) { return x.toLowerCase() !== q.toLowerCase(); }));
    return out.slice(0, max || 8);
  }
  function reportMarkdown(title, question, answer, citations) {
    var lines = ["# " + title, "", "**Question:** " + (question || "—"), "", answer || "", ""];
    if (citations && citations.length) {
      lines.push("## Sources");
      citations.forEach(function (c, i) { lines.push((i + 1) + ". " + c); });
      lines.push("");
    }
    lines.push("---", "_Generated by PulseGrid — The city, in real time. Curated KB + simulated telemetry; not live government feeds._");
    return lines.join("\n");
  }
  var api = { distKm: distKm, planTrip: planTrip, whatIf: whatIf, compareZones: compareZones,
    alertMatches: alertMatches, pushHistory: pushHistory, reportMarkdown: reportMarkdown, clamp: clamp };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridFeatures = api;
})(typeof window !== "undefined" ? window : globalThis);
