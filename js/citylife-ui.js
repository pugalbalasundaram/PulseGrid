/* PulseGrid — City Life UI: departures, parking, beaches, food, emergency, events. */
(function () {
  "use strict";
  var CL = window.PulseGridCityLife; if (!CL) return;
  var $ = function (s) { return document.querySelector(s); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  function nowMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function load(k, fb) { try { return JSON.parse(localStorage.getItem(k)) || fb; } catch (e) { return fb; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function toast(msg) {
    var box = $("#toasts"); if (!box) return;
    var el = document.createElement("div"); el.className = "toast";
    el.innerHTML = '<span class="toast-icon">●</span><span>' + esc(msg) + "</span>";
    box.appendChild(el); setTimeout(function () { el.remove(); }, 4200);
  }
  var AREAS = ["All", "T Nagar", "Anna Nagar", "Adyar", "Velachery", "Guindy", "Mylapore",
    "Besant Nagar", "Egmore", "Porur", "OMR / Sholinganallur"];
  function fillAreas(sel) { if (sel) sel.innerHTML = AREAS.map(function (a) {
    return '<option value="' + esc(a) + '">' + esc(a === "All" ? "All areas" : a) + "</option>"; }).join(""); }

  /* Departures */
  function renderDepartures() {
    var el = $("#departureBoard"); if (!el) return;
    el.innerHTML = CL.departures(nowMin(), 8).map(function (r) {
      return '<div class="dep-row"><span class="dep-mode">' + esc(r.mode) + '</span>' +
        '<span class="dep-line">' + esc(r.line) + '</span>' +
        '<span class="dep-route">' + esc(r.from) + ' <span class="dep-arrow">→</span> ' + esc(r.to) + '</span>' +
        '<span class="dep-plat">' + esc(r.platform) + '</span>' +
        '<span class="dep-crowd" title="Crowd ' + r.crowd + '%"><i style="width:' + r.crowd + '%"></i></span>' +
        '<span class="dep-wait' + (r.waitMin <= 2 ? " dep-now" : "") + '">' +
        (r.waitMin <= 2 ? "Boarding" : r.waitMin + " min") + "</span></div>";
    }).join("");
    var stamp = $("#depStamp");
    if (stamp) stamp.textContent = "Simulated headways · updated " +
      new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  }

  /* Parking */
  function renderParking() {
    var el = $("#parkingList"); if (!el) return;
    var area = ($("#parkingArea") || {}).value || "All";
    var reserved = load("pulsegrid.parking", {});
    el.innerHTML = CL.parkingStatus(nowMin(), area).map(function (p) {
      var pct = Math.round(p.free / p.capacity * 100);
      var mine = reserved[p.id];
      return '<article class="life-card tilt"><div class="life-card-top"><h3>' + esc(p.name) + '</h3>' +
        '<span class="life-pill' + (p.free === 0 ? " pill-dark" : "") + '">' + esc(p.level) + '</span></div>' +
        '<p class="life-sub">' + esc(p.area) + " · ₹" + p.priceHr + "/hr · " + p.walkMin + " min walk" +
        (p.ev ? " · EV charging" : "") + '</p>' +
        '<div class="life-meter"><i style="width:' + pct + '%"></i></div>' +
        '<div class="life-row"><strong>' + p.free + "</strong><span>of " + p.capacity + " spots free</span>" +
        '<button class="btn ' + (mine ? "btn-ghost" : "btn-primary") + ' btn-sm" data-reserve="' + p.id + '"' +
        (p.free === 0 && !mine ? " disabled" : "") + ">" + (mine ? "Reserved ✓ tap to cancel" : "Reserve a spot") +
        "</button></div></article>";
    }).join("") || '<p class="feat-hint">No parking zones in this area yet.</p>';
    el.querySelectorAll("[data-reserve]").forEach(function (b) {
      b.addEventListener("click", function () {
        var r = load("pulsegrid.parking", {});
        if (r[b.dataset.reserve]) { delete r[b.dataset.reserve]; toast("Reservation cancelled"); }
        else { r[b.dataset.reserve] = Date.now(); toast("Spot held for 30 minutes (demo, stored on this device)"); }
        save("pulsegrid.parking", r); renderParking();
      });
    });
  }

  /* Beaches */
  function renderBeaches() {
    var el = $("#beachList"); if (!el) return;
    el.innerHTML = CL.beachSafety(nowMin(), 0).map(function (b) {
      return '<article class="life-card tilt"><div class="life-card-top"><h3>' + esc(b.name) + '</h3>' +
        '<span class="life-pill' + (b.status === "Avoid" ? " pill-dark" : "") + '">' + esc(b.status) + '</span></div>' +
        '<p class="life-sub">' + esc(b.area) + " · " + esc(b.swim) + '</p>' +
        '<div class="life-stats"><div><strong>' + b.waveM + ' m</strong><span>waves</span></div>' +
        '<div><strong>' + b.crowd + '%</strong><span>crowd</span></div>' +
        '<div><strong>' + b.windKmh + ' km/h</strong><span>wind</span></div></div>' +
        '<p class="life-note">' + esc(b.advice) + "</p></article>";
    }).join("");
  }

  /* Food */
  function renderFood() {
    var el = $("#foodList"); if (!el) return;
    var opts = { area: ($("#foodArea") || {}).value, cuisine: ($("#foodCuisine") || {}).value,
      maxBudget: +(($("#foodBudget") || {}).value || 3), vegOnly: !!($("#foodVeg") || {}).checked };
    var list = CL.recommendFood(opts).slice(0, 9);
    el.innerHTML = list.map(function (f, i) {
      return '<article class="life-card tilt' + (i === 0 ? " life-card-top-pick" : "") + '">' +
        '<div class="life-card-top"><h3>' + esc(f.name) + '</h3>' +
        (i === 0 ? '<span class="life-pill pill-accent">Top pick</span>' :
          '<span class="life-pill">★ ' + f.rating + "</span>") + '</div>' +
        '<p class="life-sub">' + esc(f.area) + " · " + esc(f.cuisine) + " · " + "₹".repeat(f.budget) +
        (f.veg ? " · Pure veg" : "") + '</p><p class="life-note">' + esc(f.why) + "</p></article>";
    }).join("") || '<p class="feat-hint">No matches — widen the filters.</p>';
  }

  /* Emergency */
  function renderEmergency() {
    var h = $("#helplineGrid"), f = $("#facilityList");
    if (h) h.innerHTML = CL.EMERGENCY.helplines.map(function (x) {
      return '<a class="helpline tilt" href="tel:' + esc(x.number) + '"><strong>' + esc(x.number) +
        "</strong><span>" + esc(x.label) + "</span></a>";
    }).join("");
    if (f) f.innerHTML = CL.EMERGENCY.facilities.map(function (x) {
      return '<article class="life-card"><div class="life-card-top"><h3>' + esc(x.name) + '</h3></div>' +
        '<p class="life-sub">' + esc(x.area) + " · " + esc(x.type) + '</p>' +
        '<p class="life-note">' + esc(x.note) + "</p></article>";
    }).join("");
  }

  /* Events */
  function renderEvents() {
    var el = $("#eventList"); if (!el) return;
    var cat = ($("#eventCategory") || {}).value || "All";
    var plan = load("pulsegrid.plan", []);
    el.innerHTML = CL.filterEvents(cat, "All").map(function (e) {
      var inPlan = plan.indexOf(e.id) >= 0;
      return '<article class="life-card tilt"><div class="life-card-top"><h3>' + esc(e.title) + '</h3>' +
        '<span class="life-pill">' + esc(e.category) + '</span></div>' +
        '<p class="life-sub">' + esc(e.when) + " · " + esc(e.venue) + " · " + esc(e.area) + '</p>' +
        '<p class="life-note">' + esc(e.note) + '</p>' +
        '<button class="btn ' + (inPlan ? "btn-ghost" : "btn-primary") + ' btn-sm" data-plan="' + e.id + '">' +
        (inPlan ? "In my plan ✓" : "Add to my plan") + "</button></article>";
    }).join("") || '<p class="feat-hint">No events in this category.</p>';
    el.querySelectorAll("[data-plan]").forEach(function (b) {
      b.addEventListener("click", function () {
        var p = CL.togglePlan(load("pulsegrid.plan", []), b.dataset.plan);
        save("pulsegrid.plan", p);
        toast(p.indexOf(b.dataset.plan) >= 0 ? "Added to your plan" : "Removed from your plan");
        renderEvents();
      });
    });
  }

  /* Tabs */
  function initTabs() {
    var tabs = document.querySelectorAll("[data-life-tab]");
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        tabs.forEach(function (t) { t.classList.toggle("active", t === tab); });
        document.querySelectorAll("[data-life-pane]").forEach(function (p) {
          p.classList.toggle("hidden", p.dataset.lifePane !== tab.dataset.lifeTab);
        });
      });
    });
  }
  function init() {
    fillAreas($("#parkingArea")); fillAreas($("#foodArea"));
    var cuisines = ["All"].concat(Array.from(new Set(CL.FOOD.map(function (f) { return f.cuisine; }))));
    var fc = $("#foodCuisine");
    if (fc) fc.innerHTML = cuisines.map(function (c) { return '<option>' + esc(c) + "</option>"; }).join("");
    var cats = ["All"].concat(Array.from(new Set(CL.EVENTS.map(function (e) { return e.category; }))));
    var ec = $("#eventCategory");
    if (ec) ec.innerHTML = cats.map(function (c) { return '<option>' + esc(c) + "</option>"; }).join("");
    ["parkingArea"].forEach(function (id) { var s = $("#" + id); if (s) s.addEventListener("change", renderParking); });
    ["foodArea", "foodCuisine", "foodBudget", "foodVeg"].forEach(function (id) {
      var s = $("#" + id); if (s) s.addEventListener("change", renderFood); });
    if (ec) ec.addEventListener("change", renderEvents);
    renderDepartures(); renderParking(); renderBeaches(); renderFood();
    renderEmergency(); renderEvents(); initTabs();
    function syncHero() { var k = $("#kpiCongestion"), h = $("#heroCongestion");
      if (k && h && k.textContent.trim() !== "—") h.textContent = k.textContent.trim() + " / 100"; }
    syncHero(); setInterval(syncHero, 2000);
    setInterval(function () { renderDepartures(); renderParking(); renderBeaches(); }, 30000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
