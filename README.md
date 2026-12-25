<div align="center">

<img src="assets/banner.svg" alt="PulseGrid — The city, in real time." width="100%"/>

# PulseGrid

### The city, in real time.

### AI City Intelligence Command Center

**Ask Chennai anything — in English, Tamil, or Tanglish — and watch a team of AI agents
reason over traffic, weather, transit, and events, with cited answers.**

[![JavaScript](https://img.shields.io/badge/JavaScript-Vanilla_ES6-C8F542?style=for-the-badge&logo=javascript&logoColor=black)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Gemini](https://img.shields.io/badge/Google_Gemini-Bring_Your_Own_Key-0A0A0B?style=for-the-badge&logo=googlegemini&logoColor=white)](https://aistudio.google.com/apikey)
[![RAG](https://img.shields.io/badge/RAG-Cited_Answers-C8F542?style=for-the-badge)](#-architecture)
[![Multi-Agent](https://img.shields.io/badge/Multi--Agent-Orchestrated-F4F2EC?style=for-the-badge)](#-architecture)
[![No Build Step](https://img.shields.io/badge/No_Build_Step-Open_%26_Run-C8F542?style=for-the-badge)](#-quick-start)
[![MIT License](https://img.shields.io/badge/License-MIT-0A0A0B?style=for-the-badge)](LICENSE)

Built by **[Pugal Balasundaram](https://github.com/pugalbalasundaram)** · Chennai, India

</div>

---

## ⬡ The problem

Running — or simply moving through — a city like Chennai means stitching together
fragments that never meet:

- ◉ **Traffic** lives in one app, ◐ **weather** in another, ⬢ **metro** timings in a
  third, and ✦ **events** somewhere else entirely.
- A single real question — *"Anna Nagar la irundhu Airport poganum, mazhai varuma,
  traffic eppadi irukku?"* ("I need to get from Anna Nagar to the Airport — will it
  rain, and how is the traffic?") — needs **all four** sources at once.
- Most city tools assume formal English. Chennai speaks **English, Tamil, and
  Tanglish** (Tamil written in Latin script), often in the same sentence.
- And when an AI does answer, it rarely shows its work — no sources, no reasoning,
  no way to trust it.

**PulseGrid** unifies those fragments into one command center. A multi-agent
orchestrator routes your question to specialist agents, grounds every claim in a
retrieval-augmented (RAG) knowledge base with **visible citations**, blends in
simulated real-time city feeds, and synthesises one clear, cited answer — while you
watch the agents work in a live trace.

> **Honest by design:** PulseGrid runs on a curated sample knowledge base and
> simulated city feeds — it is a working demonstration of the architecture, not a
> live government data product. See [Data honesty](#-data-honesty--limitations).

---

## ✨ Features

| | Feature | What it does |
|---|---|---|
| 🤖 | **Multi-agent orchestration** | An orchestrator classifies intent and dispatches Traffic, Weather, Transit, and Events agents in parallel — with a **live agent trace** showing every step, tool call, and hand-off. |
| ▦ | **RAG with citations** | Answers are grounded in a Chennai knowledge base. Every factual claim carries a citation chip you can inspect — no citation, no claim. |
| 🔑 | **Gemini, bring your own key** | Paste a free Google Gemini API key in Settings for full LLM synthesis. The key lives only in your browser's `localStorage` — never committed, never sent anywhere except Google. |
| 🛰️ | **Demo Mode (fully offline)** | No key? No problem. Demo Mode answers from the local RAG index and simulation with zero network calls. The whole app is vanilla JS/SVG with **no CDN and no build step**. |
| 🗺️ | **Schematic live map** | Hand-built SVG map of Chennai: Bay of Bengal coastline, Cooum & Adyar rivers, Blue/Green metro lines with stations, and congestion-coloured corridors and zone heat halos that update as the simulation ticks. |
| 📡 | **Simulated real-time feeds** | Zone congestion, corridor speeds, weather, and AQI evolve on a simulation clock, driving sparklines, gauges, and **predictive alerts** (e.g. "OMR congestion likely severe in 30 min"). |
| 🗣️ | **Voice in English & Tamil** | Ask by voice and hear answers read back, with English/Tamil speech support where the browser provides it. Tanglish text queries are understood too. |
| ⌨️ | **Command palette** | `Ctrl/⌘ + K` to jump to zones, agents, settings, and actions without touching the mouse. |
| 📊 | **Canvas charts** | Dependency-free, devicePixelRatio-aware sparklines, bar charts, donuts, and gauges with animated draw-in. |
| 🌑 | **Command-center UI** | Clean dark command-center theme, Poppins typography, calm glass panels and a strict monochromatic system — ink black, off-white and one electric-lime accent — with an isometric 3D city hero, floating glass cards and perspective tilt throughout. |
| ◎ | **Trip Planner** | From → to any two areas: metro, MTC bus, auto/cab and two-wheeler compared on time, cost and CO₂, with an animated route drawn on the map. |
| ◐ | **What-If Simulator** | Rain-intensity and peak-load sliders predict per-zone congestion and flood risk, recolouring the map live. |
| ⬡ | **Compare Zones** | Two areas side by side — traffic, flood risk, base load and a calm score. |
| ● | **Smart Alerts + History** | Subscribe to area/type alerts (toast on match), one-tap rerun of recent questions, and Markdown report export. |
| ⬢ | **3D isometric city** | Canvas-rendered isometric Chennai skyline with lit windows, moving traffic packets, a rotating wireframe orb and pointer parallax — plus floating glass stat cards and 3D tilt on cards. No WebGL, no dependencies. |
| ◉ | **Departure board** | Metro, MTC bus, MRTS and suburban services with flip-animated rows, platform, crowd meter and boarding status (simulated headways). |
| ▦ | **Parking finder** | Zones with live-simulated availability, price, walk time and EV charging; reserve-a-spot demo stored locally. |
| ◐ | **Beach & weather safety** | Marina, Elliot's and more — wave height, crowd, wind and a clear Pleasant / Caution / Avoid verdict. |
| ✦ | **Food recommender** | Curated spots filtered by area, cuisine, budget and pure-veg, ranked with a plain-English "why this pick". |
| ● | **Emergency panel** | One-tap helplines (112, 108, 100, 101…) and sample facility listings, clearly labelled informational. |
| ⬡ | **Event calendar** | Margazhi, IPL at Chepauk, Pongal, book fair and more — filter by category and build your own plan. |
| ⬢ | **Living motion** | Metro trains travel the Blue/Green lines, traffic particles flow along corridors, zone pulse rings, agent-trace packets — all reduced-motion aware. |

---

## 🏗️ Architecture

```mermaid
flowchart TD
    U["👤 User<br/>English · Tamil · Tanglish · Voice"] --> O["◎ Orchestrator<br/>intent routing + live trace"]

    O --> TA["◉ Traffic Agent"]
    O --> WA["◐ Weather Agent"]
    O --> TRA["⬢ Transit Agent"]
    O --> EA["✦ Events Agent"]

    TA --> SIM["📡 Simulation Feeds<br/>zones · corridors · weather · AQI"]
    WA --> SIM
    TRA --> SIM
    EA --> SIM

    TA --> RAG["▦ RAG Index<br/>curated Chennai knowledge base"]
    WA --> RAG
    TRA --> RAG
    EA --> RAG

    SIM --> SYN["⬡ Synthesis"]
    RAG --> SYN
    SYN --> DEMO["🛰️ Demo Mode<br/>local, offline, no key"]
    SYN --> GEM["✨ Google Gemini<br/>bring your own key"]

    DEMO --> UI["💬 Cited Answer UI<br/>answer + citation chips + agent trace"]
    GEM --> UI
    SIM --> MAP["🗺️ Schematic Map + Charts<br/>congestion halos · corridors · gauges"]
    UI --> U
    SIM --> PT["◎ Power Tools<br/>trip planner · what-if · compare · alerts"]
    PT --> UI
    SIM --> CL["◉ City Life<br/>departures · parking · beaches · food · emergency · events"]
    CL --> UI
```

**How a question flows:** the Orchestrator reads your question (any of the three
languages), decides which specialist agents are relevant, and runs them in parallel.
Each agent pulls from two sources — the **simulation feeds** for "what is happening
now" and the **RAG index** for "what is known" — then Synthesis merges their findings
into one answer. In Demo Mode that merge happens locally; with a Gemini key, Gemini
writes the final answer from the same retrieved, cited context. Either way, the UI
shows the answer, its citations, and the full agent trace.

### The agents

| Agent | Role | Tools | Data |
|---|---|---|---|
| ◎ **Orchestrator** | Intent classification, routing, trace, final hand-off | Intent router, trace bus | Query (EN/Tamil/Tanglish), agent registry |
| ◉ **Traffic** | Congestion, corridor speeds, route advice, predictive alerts | Corridor lookup, congestion model, alert engine | Simulated zone/corridor feeds, RAG road & junction notes |
| ◐ **Weather** | Conditions, rain outlook, heat & flood-risk context | Forecast lookup, risk rules | Simulated weather feed, RAG monsoon/seasonal knowledge |
| ⬢ **Transit** | Metro lines, stations, first/last-mile guidance | Station lookup, line planner | Blue/Green line schematic, RAG transit knowledge |
| ✦ **Events** | What's on, crowd impact on nearby zones | Event lookup, crowd-impact rules | Curated events, RAG venue/area knowledge |
| ▦ **RAG (shared)** | Retrieval + citation for every agent | Local index, chunk ranking | Curated Chennai knowledge base in `data/chennai.js` |
| ⬡ **Synthesis** | One cited answer from agent findings | Demo composer *or* Gemini client | Agent findings + retrieved chunks |

---

## 🛠️ Tech stack

| Layer | Choice | Why |
|---|---|---|
| UI | Vanilla HTML/CSS/JS, Poppins typography, no framework | Zero build step, instant load, works offline from a folder |
| Map | Hand-authored inline SVG (`js/map.js`) | Full control of the schematic, animations, and theming — no tile server needed |
| Charts | Canvas 2D (`js/charts.js`) | DPR-aware, animated, dependency-free |
| Agents | Plain-JS modules (`js/agents.js`) | Transparent orchestration you can read end-to-end |
| RAG | Local index over `data/chennai.js` (`js/rag.js`) | Cited answers with no server and no vector DB |
| LLM | Google Gemini, bring-your-own-key (`js/gemini.js`) | Free tier is plenty; key stays in your browser |
| Tests | Node's built-in test runner (`node --test`) | No test dependencies to install |

---

## 🎨 Design system

Strictly monochromatic: **ink black `#0a0a0b`**, **off-white `#f4f2ec`** and one
accent, **electric lime `#c8f542`** — charts, map, alerts and severity are encoded
with tints and intensity of those three, never rainbow colour. **Poppins** is the
only typeface. Depth comes from an isometric 3D city hero (canvas), floating glass
stat cards, perspective tilt on cards, layered shadows and parallax — all
reduced-motion aware.

---

## 📁 Project structure

```text
PulseGrid/
├── index.html              # App shell — open this
├── css/
│   └── styles.css          # Monochromatic ink/off-white/lime system + 3D depth
├── js/
│   ├── app.js              # UI wiring, command palette, voice, settings
│   ├── agents.js           # Orchestrator + Traffic/Weather/Transit/Events agents
│   ├── rag.js              # Local RAG index, retrieval, citations
│   ├── gemini.js           # Gemini client (BYO key) + Demo Mode synthesis
│   ├── map.js              # Schematic SVG Chennai map (window.PulseGridMap)
│   ├── charts.js           # Canvas charts (window.PulseGridCharts)
│   ├── features.js         # Trip planner / what-if / compare / alerts logic
│   ├── enhance.js          # Power Tools UI + motion layer
│   ├── polish.js           # Presentation polish
│   ├── citylife.js         # Departures/parking/beaches/food/emergency/events logic
│   ├── citylife-ui.js      # City Life tabs UI
│   └── iso3d.js            # Isometric 3D city hero (canvas)
├── data/
│   └── chennai.js          # Zones, corridors, metro, KB, simulated-feed seeds
├── assets/
│   ├── logo.svg            # Logo mark + wordmark
│   ├── favicon.svg         # Favicon (legible at 32px)
│   └── banner.svg          # This README's hero banner
├── tests/                  # node --test suites
├── screenshots/            # README screenshots
├── README.md
├── LICENSE                 # MIT
└── .gitignore
```

---

## 🚀 Quick start

No install, no build, no dependencies.

**Option 1 — just open it**

```bash
# clone, then double-click index.html — or:
open index.html        # macOS
xdg-open index.html    # Linux
```

**Option 2 — serve it locally** (recommended, so every browser feature behaves)

```bash
git clone https://github.com/pugalbalasundaram/PulseGrid.git
cd PulseGrid
python3 -m http.server 8000
# → http://localhost:8000
```

PulseGrid starts in **Demo Mode**: fully functional, fully offline, no API key
required. Try asking:

- *"How is traffic from Guindy to OMR right now?"*
- *"Anna Nagar la mazhai varuma?"* (Will it rain in Anna Nagar?)
- *"Fastest way from Central to the Airport by metro?"*
- *"What's happening near Marina Beach this evening?"*

### Run the tests

```bash
node --test
```

---

## 🔑 Enabling Gemini (optional, free)

Demo Mode needs nothing. For full LLM-written synthesis:

1. Get a **free** API key from [Google AI Studio](https://aistudio.google.com/apikey).
2. Open PulseGrid → **Settings** → paste the key → save.
3. Ask away — synthesis now runs through Gemini, still grounded in the same RAG
   context and citations.

**Your key stays yours.** It is stored only in your browser's `localStorage`, is sent
only to Google's Gemini API, and is never committed to this repository (`.gitignore`
also excludes `.env` files). Clear it any time from Settings. Without a key, the app
simply stays in Demo Mode — nothing breaks.

---

## 📸 Screenshots

| Dashboard | Schematic map |
|---|---|
| ![PulseGrid dashboard](screenshots/dashboard.png) | ![Schematic Chennai map](screenshots/map.png) |
| **Live agent trace** | **Trip Planner** |
|---|---|
| ![Live agent trace](screenshots/agent-trace.png) | ![Trip planner](screenshots/trip-planner.png) |
| **What-If Simulator** | **Departure board** |
|---|---|
| ![What-if simulator](screenshots/what-if.png) | ![Departure board](screenshots/departures.png) |
| **Parking finder** | **Food recommender** |
|---|---|
| ![Parking finder](screenshots/parking.png) | ![Food recommender](screenshots/food.png) |
| **Emergency panel** | **Settings (Gemini key)** |
|---|---|
| ![Emergency panel](screenshots/emergency.png) | ![Settings](screenshots/settings.png) |

---

## 🔎 Data honesty & limitations

PulseGrid is a **demonstration of an architecture**, and it says so in the UI:

- ▦ The knowledge base is **curated sample content** about Chennai (areas, metro,
  roads, seasons, venues) — written for this project, not scraped from any authority.
- 📡 Traffic, weather, and AQI feeds are **simulated** on a local clock so the map,
  charts, and alerts behave like a live system. They are **not** live government or
  commercial data, and the map is **schematic — not to scale**.
- 🚫 Nothing here is deployed as a production city service, and answers should not be
  used for real travel or safety decisions.

The point is the pattern: **orchestrated agents + grounded retrieval + cited
synthesis + a live city surface**, in a codebase small enough to read in an afternoon
and honest enough to label its own limits.

---

## 🗺️ Roadmap

- [ ] **Real data adapters** — Tamil Nadu traffic feeds, IMD weather, CMRL metro
      timings, and CPCB AQI behind the same agent tool interfaces the simulation uses today
- [ ] **Vector RAG** — embeddings-based retrieval alongside the local index, with a
      larger, source-attributed Chennai corpus
- [ ] **Route planning** — door-to-door multi-modal routes (metro + bus + walk) with
      congestion-aware ETAs
- [ ] **More languages** — richer Tamil speech voices and transliteration handling
- [ ] **Alert subscriptions** — watch a zone/corridor and get predictive alerts
- [ ] **PWA packaging** — installable, offline-first command center for phones
- [ ] **More cities** — the agent/RAG/map pattern generalised beyond Chennai

---

## 🤝 Contributing

Contributions are welcome — especially Chennai knowledge-base entries (with sources),
Tamil/Tanglish query handling, and real-data adapter prototypes.

1. Fork the repo and create a branch: `git checkout -b feat/your-idea`
2. Keep it vanilla: no build step, no CDN dependencies, offline-capable.
3. Run the tests: `node --test`
4. Open a pull request describing what changed and why.

Please never commit API keys — Gemini keys belong in your browser's Settings, and
`.env` files are git-ignored for a reason.

---

## 📄 License

Released under the [MIT License](LICENSE) © 2026 **Pugal Balasundaram**.

<div align="center">

<img src="assets/logo.svg" alt="PulseGrid" width="340"/>

**PulseGrid** — one brain for the whole city. ⬡🌆

</div>
