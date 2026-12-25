/**
 * PulseGrid — multi-agent routing, deterministic city simulation,
 * predictive alerts and extractive demo synthesis. No DOM, no network.
 * Browser: window.PulseGridAgents · Node: module.exports
 */
(function (root) {
  "use strict";

  function getData() {
    if (root.PulseGridData) return root.PulseGridData;
    if (typeof require !== "undefined") {
      try { return require("../data/chennai.js"); } catch (e) { /* fall through */ }
    }
    return { zones: [], corridors: [], documents: [] };
  }

  var AGENTS = [
    { id: "orchestrator", name: "Orchestrator", icon: "⬡", color: "#c8f542",
      description: "Routes the question, coordinates specialist agents and merges their findings.",
      tools: ["routeQuestion", "synthesize"] },
    { id: "traffic", name: "Traffic Agent", icon: "◉", color: "#f4f2ec",
      description: "Corridor congestion, speeds, incidents and rush-hour prediction.",
      tools: ["simulation.corridors", "deriveAlerts"] },
    { id: "weather", name: "Weather Agent", icon: "◐", color: "#9dc72e",
      description: "Temperature, rain chance, monsoon and flood-watch signals.",
      tools: ["simulation.weather", "floodRisk"] },
    { id: "transit", name: "Transit Agent", icon: "⬢", color: "#c8f542",
      description: "Metro Blue/Green lines, MRTS, suburban rail and MTC bus guidance.",
      tools: ["metroLines", "simulation.metro"] },
    { id: "events", name: "Events Agent", icon: "✦", color: "#f4f2ec",
      description: "Festivals, Margazhi season, Pongal, IPL at Chepauk and crowd surges.",
      tools: ["knowledgeBase.events"] },
    { id: "knowledge", name: "Knowledge Agent (RAG)", icon: "▦", color: "#9dc72e",
      description: "Retrieves grounded passages from the curated Chennai knowledge base with citations.",
      tools: ["rag.search"] }
  ];

  var AREA_ALIASES = {
    "t nagar": "T Nagar", "tnagar": "T Nagar", "pondy bazaar": "T Nagar",
    "anna nagar": "Anna Nagar", "adyar": "Adyar", "velachery": "Velachery",
    "guindy": "Guindy", "kathipara": "Guindy", "tambaram": "Tambaram",
    "porur": "Porur", "omr": "OMR / Sholinganallur", "sholinganallur": "OMR / Sholinganallur",
    "mylapore": "Mylapore", "besant nagar": "Besant Nagar", "elliot": "Besant Nagar",
    "egmore": "Egmore", "perungudi": "Perungudi", "marina": "Mylapore",
    "airport": "Tambaram", "chepauk": "Egmore", "koyambedu": "Anna Nagar",
    "வேளச்சேரி": "Velachery", "அண்ணா நகர்": "Anna Nagar", "தி நகர்": "T Nagar",
    "அடையாறு": "Adyar", "மயிலாப்பூர்": "Mylapore", "தாம்பரம்": "Tambaram",
    "போரூர்": "Porur", "கிண்டி": "Guindy", "எழும்பூர்": "Egmore"
  };

  var INTENT_RULES = [
    { intent: "traffic", agent: "traffic",
      words: ["traffic", "congestion", "congested", "jam", "road", "drive", "driving", "car", "bike", "route", "reach", "travel", "pogalama", "poganum", "ponum", "epdi iruku", "speed", "slow", "peak hour", "rush", "போக்குவரத்து", "சாலை", "போகலாமா"] },
    { intent: "weather", agent: "weather",
      words: ["weather", "rain", "raining", "monsoon", "flood", "waterlogging", "temperature", "hot", "heat", "humidity", "cyclone", "aqi", "air quality", "mazhai", "vellam", "மழை", "வெள்ளம்", "வானிலை", "புயல்"] },
    { intent: "transit", agent: "transit",
      words: ["metro", "train", "bus", "mrts", "station", "airport", "blue line", "green line", "mtc", "railway", "headway", "மெட்ரோ", "ரயில்", "பேருந்து", "விமான"] },
    { intent: "events", agent: "events",
      words: ["festival", "margazhi", "pongal", "ipl", "cricket", "chepauk", "concert", "music season", "event", "celebration", "deepavali", "diwali", "திருவிழா", "பொங்கல்", "இசை"] },
    { intent: "places", agent: "knowledge",
      words: ["visit", "see", "landmark", "beach", "temple", "shopping", "food", "eat", "restaurant", "history", "about", "tell me", "சுற்றுலா", "கோவில்", "கடற்கரை"] }
  ];

  var TANGLISH_MARKERS = ["epdi", "iruku", "irukku", "pogalama", "innaiku", "innaikku", "enna", "sollu", "sollunga",
    "konjam", "romba", "mazhai", "vellam", "poganum", "venum", "theriyuma", "nalla", "seri", "aama", "eppo", "enga"];

  function detectLanguage(q) {
    if (/[\u0B80-\u0BFF]/.test(q)) return "ta";
    var lower = " " + q.toLowerCase() + " ";
    for (var i = 0; i < TANGLISH_MARKERS.length; i++) {
      if (lower.indexOf(" " + TANGLISH_MARKERS[i] + " ") !== -1 ||
          lower.indexOf(" " + TANGLISH_MARKERS[i] + "?") !== -1) return "tanglish";
    }
    return "en";
  }

  function routeQuestion(question) {
    var q = String(question || "");
    var lower = q.toLowerCase();
    var language = detectLanguage(q);

    var intents = [], agents = ["orchestrator"];
    INTENT_RULES.forEach(function (rule) {
      var hit = rule.words.some(function (w) { return lower.indexOf(w) !== -1; });
      if (hit) {
        intents.push(rule.intent);
        if (agents.indexOf(rule.agent) === -1) agents.push(rule.agent);
      }
    });

    // Area matching: zone names from data + aliases
    var areas = [];
    var data = getData();
    (data.zones || []).forEach(function (z) {
      var name = z.name.toLowerCase();
      var short = name.split("/")[0].trim();
      if (lower.indexOf(name) !== -1 || lower.indexOf(short) !== -1) {
        if (areas.indexOf(z.name) === -1) areas.push(z.name);
      }
    });
    Object.keys(AREA_ALIASES).forEach(function (alias) {
      if (lower.indexOf(alias) !== -1 && areas.indexOf(AREA_ALIASES[alias]) === -1) {
        areas.push(AREA_ALIASES[alias]);
      }
    });

    if (!intents.length) {
      intents.push("general");
      // A named area with no explicit intent usually implies "what's it like / can I go"
      if (areas.length) { intents.push("traffic"); agents.push("traffic"); }
    }
    if (agents.indexOf("knowledge") === -1) agents.push("knowledge");

    return { intents: intents, agents: agents, areas: areas, language: language };
  }

  // ---------- Deterministic simulation ----------
  function nextRandom(sim) {
    // mulberry32 step, state kept on sim for reproducibility
    sim.rngState = (sim.rngState + 0x6D2B79F5) | 0;
    var t = sim.rngState;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
  function round2(v) { return Math.round(v * 100) / 100; }

  /** Rush-hour curve: ~1.0 at 9:00 and 18:30 peaks, ~0.45 midday, ~0.15 night. */
  function rushCurve(minutes) {
    var h = (minutes % 1440) / 60;
    function gauss(center, width) {
      var d = Math.min(Math.abs(h - center), 24 - Math.abs(h - center));
      return Math.exp(-(d * d) / (2 * width * width));
    }
    return clamp(0.15 + 0.85 * gauss(9, 1.4) + 0.9 * gauss(18.5, 1.6) + 0.3 * gauss(13, 2.2), 0.1, 1.05);
  }

  var INCIDENT_TEMPLATES = [
    { type: "breakdown", message: "Vehicle breakdown slowing traffic", severity: "warning" },
    { type: "waterlogging", message: "Waterlogging reported on a low-lying stretch", severity: "warning" },
    { type: "accident", message: "Minor accident; one lane blocked", severity: "critical" },
    { type: "roadwork", message: "Roadwork / metro construction diversion in effect", severity: "info" },
    { type: "crowd", message: "Crowd surge near a commercial / event zone", severity: "info" }
  ];

  /**
   * createSimulation(seed=42, startMinutes=510) — startMinutes = minutes since midnight (510 = 08:30).
   */
  function createSimulation(seed, startMinutes) {
    var data = getData();
    var sim = {
      seed: (seed == null ? 42 : seed),
      rngState: ((seed == null ? 42 : seed) >>> 0) || 1,
      time: (startMinutes == null ? 510 : startMinutes),
      corridors: {},
      zones: {},
      weather: { tempC: 31, humidity: 68, condition: "Partly cloudy", rainChance: 0.25, windKmh: 14 },
      metro: {
        blue: { status: "normal", headwayMin: 6 },
        green: { status: "normal", headwayMin: 7 }
      },
      incidents: [],
      _incidentSeq: 0
    };
    var curve = rushCurve(sim.time);
    (data.corridors || []).forEach(function (c) {
      var congestion = clamp(0.12 + c.baseLoad * curve + (nextRandom(sim) - 0.5) * 0.06, 0.02, 0.98);
      sim.corridors[c.id] = {
        name: c.name, from: c.from, to: c.to, baseLoad: c.baseLoad,
        congestion: round2(congestion),
        speedKmh: Math.round(8 + (1 - congestion) * 42),
        trend: 0
      };
    });
    (data.zones || []).forEach(function (z) {
      var congestion = clamp(0.1 + z.baseCongestion * curve + (nextRandom(sim) - 0.5) * 0.06, 0.02, 0.98);
      sim.zones[z.id] = {
        name: z.name, floodRisk: z.floodRisk,
        congestion: round2(congestion),
        aqi: Math.round(clamp(55 + congestion * 70 + (nextRandom(sim) - 0.5) * 20, 25, 220))
      };
    });
    tickWeather(sim, 0);
    return sim;
  }

  function tickWeather(sim, minutes) {
    var h = (sim.time % 1440) / 60;
    var diurnal = Math.sin(((h - 9) / 24) * Math.PI * 2); // warmest mid-afternoon
    sim.weather.tempC = round2(clamp(30.5 + diurnal * 3.2 + (nextRandom(sim) - 0.5) * 0.6, 24, 40));
    sim.weather.humidity = Math.round(clamp(72 - diurnal * 12 + (nextRandom(sim) - 0.5) * 4, 40, 95));
    if (minutes > 0) {
      sim.weather.rainChance = round2(clamp(
        sim.weather.rainChance + (nextRandom(sim) - 0.48) * 0.08 * Math.min(4, minutes / 15), 0.02, 0.97));
      sim.weather.windKmh = Math.round(clamp(sim.weather.windKmh + (nextRandom(sim) - 0.5) * 4, 4, 55));
    }
    var rc = sim.weather.rainChance;
    sim.weather.condition = rc > 0.75 ? "Heavy rain likely" : rc > 0.55 ? "Rain showers likely"
      : rc > 0.35 ? "Cloudy, light rain possible" : rc > 0.18 ? "Partly cloudy" : "Clear and sunny";
  }

  /**
   * tickSimulation(sim, minutes) — advances sim in <=15-minute steps (mutates and returns sim).
   */
  function tickSimulation(sim, minutes) {
    minutes = (minutes == null ? 15 : minutes);
    var remaining = minutes;
    while (remaining > 0) {
      var step = Math.min(15, remaining);
      remaining -= step;
      sim.time = (sim.time + step) % 1440;
      var curve = rushCurve(sim.time);
      var rainDrag = sim.weather.rainChance > 0.6 ? 0.08 : 0;

      Object.keys(sim.corridors).forEach(function (id) {
        var c = sim.corridors[id];
        var target = clamp(0.12 + c.baseLoad * curve + rainDrag, 0.02, 0.98);
        var prev = c.congestion;
        var next = clamp(prev + (target - prev) * 0.35 + (nextRandom(sim) - 0.5) * 0.035, 0.02, 0.98);
        c.congestion = round2(next);
        c.trend = round2((next - prev) / (step / 60)); // change per hour
        c.speedKmh = Math.round(8 + (1 - next) * 42);
      });
      Object.keys(sim.zones).forEach(function (id) {
        var z = sim.zones[id];
        var data = getData();
        var meta = (data.zones || []).filter(function (x) { return x.id === id; })[0];
        var base = meta ? meta.baseCongestion : 0.5;
        var target = clamp(0.1 + base * curve + rainDrag, 0.02, 0.98);
        z.congestion = round2(clamp(z.congestion + (target - z.congestion) * 0.35 + (nextRandom(sim) - 0.5) * 0.03, 0.02, 0.98));
        z.aqi = Math.round(clamp(z.aqi + (nextRandom(sim) - 0.5) * 10 + (z.congestion - 0.5) * 4, 25, 260));
      });

      tickWeather(sim, step);

      ["blue", "green"].forEach(function (line) {
        var peak = curve > 0.75;
        var delayed = nextRandom(sim) < 0.04;
        sim.metro[line].headwayMin = delayed
          ? Math.round(10 + nextRandom(sim) * 6)
          : Math.round((peak ? 4.5 : 8) + nextRandom(sim) * 2);
        sim.metro[line].status = delayed ? "delayed" : "normal";
      });

      // Age + expire incidents, occasionally add a new one
      sim.incidents.forEach(function (inc) { inc.minutesAgo += step; });
      sim.incidents = sim.incidents.filter(function (inc) { return inc.minutesAgo <= 90; });
      if (nextRandom(sim) < 0.16 && sim.incidents.length < 5) {
        var zoneIds = Object.keys(sim.zones);
        var zid = zoneIds[Math.floor(nextRandom(sim) * zoneIds.length)];
        var tpl = INCIDENT_TEMPLATES[Math.floor(nextRandom(sim) * INCIDENT_TEMPLATES.length)];
        sim._incidentSeq += 1;
        sim.incidents.push({
          id: "inc-" + sim._incidentSeq,
          type: tpl.type,
          area: sim.zones[zid] ? sim.zones[zid].name : "Chennai",
          message: tpl.message + " near " + (sim.zones[zid] ? sim.zones[zid].name : "Chennai") + ".",
          severity: tpl.severity,
          minutesAgo: 0
        });
      }
    }
    return sim;
  }

  function deriveAlerts(sim) {
    var alerts = [];
    var seq = 0;
    function push(level, title, message, area, etaMin) {
      seq += 1;
      alerts.push({ id: "alert-" + seq, level: level, title: title, message: message, area: area || "Chennai", etaMin: (etaMin == null ? null : etaMin) });
    }

    Object.keys(sim.corridors || {}).forEach(function (id) {
      var c = sim.corridors[id];
      if (c.congestion >= 0.85) {
        push("critical", c.name + " severely congested",
          c.name + " congestion is at " + Math.round(c.congestion * 100) + "% with average speed ~" + c.speedKmh + " km/h. Prefer metro or delay travel.",
          c.from, 0);
      } else if (c.congestion >= 0.55 && c.trend > 0.08) {
        var eta = Math.max(10, Math.round(((0.85 - c.congestion) / c.trend) * 60));
        push("warning", c.name + " congestion rising",
          c.name + " congestion rising — peak expected in ~" + eta + " min. Current speed ~" + c.speedKmh + " km/h.",
          c.from, eta);
      }
    });

    if (sim.weather && sim.weather.rainChance >= 0.6) {
      var risky = Object.keys(sim.zones || {})
        .map(function (id) { return sim.zones[id]; })
        .filter(function (z) { return z.floodRisk >= 0.65; })
        .map(function (z) { return z.name; });
      if (risky.length) {
        push(sim.weather.rainChance >= 0.8 ? "critical" : "warning",
          "Flood watch — heavy rain chance",
          "Rain chance is " + Math.round(sim.weather.rainChance * 100) + "%. Flood-prone areas to watch: " + risky.join(", ") + ". Avoid underpasses and low-lying streets.",
          risky[0], 60);
      }
    }

    var worstAqi = null;
    Object.keys(sim.zones || {}).forEach(function (id) {
      var z = sim.zones[id];
      if (!worstAqi || z.aqi > worstAqi.aqi) worstAqi = z;
    });
    if (worstAqi && worstAqi.aqi > 120) {
      push(worstAqi.aqi > 180 ? "critical" : "warning",
        "Air quality alert — " + worstAqi.name,
        "AQI around " + worstAqi.aqi + " in " + worstAqi.name + ". Sensitive groups should limit outdoor exertion.",
        worstAqi.name, null);
    }

    ["blue", "green"].forEach(function (line) {
      var m = sim.metro && sim.metro[line];
      if (m && (m.status === "delayed" || m.headwayMin >= 10)) {
        push("warning", "Metro " + line + " line delays",
          "Trains on the " + line + " line are running every ~" + m.headwayMin + " min. Allow extra time or use an alternate route.",
          "Chennai", m.headwayMin);
      }
    });

    (sim.incidents || []).filter(function (i) { return i.severity === "critical"; }).forEach(function (inc) {
      push("critical", "Incident — " + inc.area, inc.message, inc.area, null);
    });

    var rank = { critical: 0, warning: 1, info: 2 };
    alerts.sort(function (a, b) { return rank[a.level] - rank[b.level]; });
    if (!alerts.length) {
      push("info", "City running smoothly",
        "No major congestion, weather or transit alerts right now (simulated).", "Chennai", null);
    }
    return alerts;
  }

  // ---------- Demo synthesis ----------
  function estimateTokens(text) {
    return Math.ceil(String(text || "").length / 4);
  }

  function normalizeAgentResults(agentResults) {
    if (!agentResults) return [];
    if (Array.isArray(agentResults)) {
      return agentResults.map(function (r) {
        return {
          agentId: r.agentId || r.id || r.agent || "agent",
          text: r.text || r.finding || r.findings || r.summary || r.message || ""
        };
      }).filter(function (r) { return r.text; });
    }
    return Object.keys(agentResults).map(function (k) {
      var v = agentResults[k];
      return { agentId: k, text: typeof v === "string" ? v : (v.text || v.summary || v.finding || "") };
    }).filter(function (r) { return r.text; });
  }

  function normalizeSources(sources) {
    return (sources || []).map(function (s) {
      var chunk = s.chunk || s;
      return {
        title: chunk.title || "Source",
        area: chunk.area || "",
        text: chunk.text || "",
        score: (typeof s.score === "number") ? s.score : null
      };
    }).filter(function (s) { return s.text; });
  }

  function topSentences(text, question, max) {
    var qWords = {};
    String(question || "").toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).forEach(function (w) {
      if (w.length > 2) qWords[w] = true;
    });
    var sentences = String(text).match(/[^.!?]+[.!?]+/g) || [text];
    return sentences
      .map(function (s, i) {
        var lower = s.toLowerCase(), hits = 0;
        Object.keys(qWords).forEach(function (w) { if (lower.indexOf(w) !== -1) hits++; });
        return { s: s.trim(), hits: hits, i: i };
      })
      .sort(function (a, b) { return b.hits - a.hits || a.i - b.i; })
      .slice(0, max)
      .sort(function (a, b) { return a.i - b.i; })
      .map(function (x) { return x.s; });
  }

  /**
   * synthesizeDemoAnswer(question, agentResults, sources)
   * Extractive, grounded, markdown-lite with [n] citations in sources order.
   * Returns { answer, confidence, followUps }.
   */
  function synthesizeDemoAnswer(question, agentResults, sources) {
    var route = routeQuestion(question);
    var findings = normalizeAgentResults(agentResults);
    var srcs = normalizeSources(sources);
    var lines = [];

    if (route.language === "tanglish") {
      lines.push("**Seri, paarunga** — unga kelvikku PulseGrid agents check panni solraanga:");
    } else if (route.language === "ta") {
      lines.push("**சரி, பாருங்கள்** — உங்கள் கேள்விக்கு PulseGrid முகவர்கள் சரிபார்த்து சொல்கிறார்கள்:");
    } else {
      lines.push("**Here's what PulseGrid found** for your question:");
    }
    lines.push("");

    if (findings.length) {
      lines.push("### Agent findings");
      findings.forEach(function (f) {
        var meta = AGENTS.filter(function (a) { return a.id === f.agentId; })[0];
        var label = meta ? meta.icon + " " + meta.name : f.agentId;
        lines.push("- **" + label + ":** " + f.text);
      });
      lines.push("");
    }

    if (srcs.length) {
      lines.push("### From the Chennai knowledge base");
      srcs.slice(0, 3).forEach(function (s, i) {
        var picked = topSentences(s.text, question, 2).join(" ");
        lines.push(picked + " [" + (i + 1) + "]");
        lines.push("");
      });
      lines.push("_Sources: " + srcs.slice(0, 3).map(function (s, i) {
        return "[" + (i + 1) + "] " + s.title;
      }).join(" · ") + "_");
    } else {
      lines.push("I couldn't find a matching source in the curated Chennai knowledge base for this question, so I won't guess. Try asking about a specific area, metro line, flood risk, or festival — or add a Gemini API key for a fuller answer.");
    }

    lines.push("");
    lines.push("_Note: live-looking figures come from PulseGrid's built-in simulation, not real government feeds._");

    var avgScore = srcs.length
      ? srcs.slice(0, 3).reduce(function (a, s) { return a + (s.score == null ? 0.5 : s.score); }, 0) / Math.min(3, srcs.length)
      : 0;
    var confidence = srcs.length
      ? round2(clamp(0.35 + avgScore * 0.5 + (findings.length ? 0.1 : 0), 0.05, 0.95))
      : 0.15;

    var area = route.areas[0];
    var followUps = [
      area ? "What is traffic like in " + area + " right now?" : "Which Chennai areas are most flood-prone?",
      "How do I reach the airport by metro?",
      area ? "Is " + area + " safe during heavy monsoon rain?" : "What events are happening in Chennai this season?"
    ];

    return { answer: lines.join("\n"), confidence: confidence, followUps: followUps };
  }

  var api = {
    AGENTS: AGENTS,
    routeQuestion: routeQuestion,
    createSimulation: createSimulation,
    tickSimulation: tickSimulation,
    deriveAlerts: deriveAlerts,
    synthesizeDemoAnswer: synthesizeDemoAnswer,
    estimateTokens: estimateTokens,
    // exposed for UI/tests
    rushCurve: rushCurve
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridAgents = api;
})(typeof window !== "undefined" ? window : globalThis);
