/* PulseGrid — City Life modules: departures, parking, beaches, food, emergency, events.
   Pure logic + curated/simulated datasets. Browser + Node. Not live feeds. */
(function (root) {
  "use strict";
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function seeded(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646;
    return function () { s = s * 16807 % 2147483647; return (s - 1) / 2147483646; }; }

  /* ---- Departure board (simulated headways) ---- */
  var SERVICES = [
    { id: "metro-blue", mode: "Metro", line: "Blue Line", from: "Chennai Central", to: "Chennai Airport", headway: 7, platform: "P1" },
    { id: "metro-blue-r", mode: "Metro", line: "Blue Line", from: "Chennai Airport", to: "Wimco Nagar", headway: 7, platform: "P2" },
    { id: "metro-green", mode: "Metro", line: "Green Line", from: "Chennai Central", to: "St Thomas Mount", headway: 8, platform: "P3" },
    { id: "metro-green-r", mode: "Metro", line: "Green Line", from: "St Thomas Mount", to: "Chennai Central", headway: 8, platform: "P4" },
    { id: "bus-29c", mode: "MTC Bus", line: "29C", from: "Perambur", to: "Besant Nagar", headway: 12, platform: "Bay 4" },
    { id: "bus-21g", mode: "MTC Bus", line: "21G", from: "Broadway", to: "Tambaram", headway: 10, platform: "Bay 7" },
    { id: "bus-570", mode: "MTC Bus", line: "570", from: "CMBT Koyambedu", to: "Siruseri IT Park", headway: 15, platform: "Bay 2" },
    { id: "bus-47d", mode: "MTC Bus", line: "47D", from: "Thiruvanmiyur", to: "Avadi", headway: 18, platform: "Bay 9" },
    { id: "mrts", mode: "MRTS", line: "MRTS", from: "Chennai Beach", to: "Velachery", headway: 20, platform: "P5" },
    { id: "suburban", mode: "Suburban", line: "South Line", from: "Chennai Beach", to: "Tambaram", headway: 14, platform: "P6" }
  ];
  function departures(nowMinutes, count) {
    var rnd = seeded(Math.floor(nowMinutes / 5) + 42);
    var rows = SERVICES.map(function (s, i) {
      var phase = (nowMinutes + i * 3) % s.headway;
      var wait = Math.max(1, Math.round(s.headway - phase + rnd() * 2 - 1));
      var crowd = clamp(Math.round(35 + rnd() * 60), 5, 98);
      return { id: s.id, mode: s.mode, line: s.line, from: s.from, to: s.to,
        platform: s.platform, waitMin: wait, crowd: crowd,
        status: wait <= 2 ? "Boarding" : wait <= 5 ? "On time" : "Scheduled" };
    }).sort(function (a, b) { return a.waitMin - b.waitMin; });
    return count ? rows.slice(0, count) : rows;
  }

  /* ---- Parking (simulated availability) ---- */
  var PARKING = [
    { id: "p-tnagar", name: "Pondy Bazaar Multi-Level", area: "T Nagar", capacity: 420, priceHr: 40, walkMin: 3, ev: true },
    { id: "p-marina", name: "Marina Promenade Lot", area: "Mylapore", capacity: 650, priceHr: 30, walkMin: 5, ev: false },
    { id: "p-anna", name: "Tower Park Parking", area: "Anna Nagar", capacity: 280, priceHr: 30, walkMin: 4, ev: true },
    { id: "p-velachery", name: "Phoenix MarketCity Deck", area: "Velachery", capacity: 1800, priceHr: 50, walkMin: 2, ev: true },
    { id: "p-guindy", name: "Guindy Station Parking", area: "Guindy", capacity: 350, priceHr: 25, walkMin: 6, ev: false },
    { id: "p-adyar", name: "Adyar Depot Lot", area: "Adyar", capacity: 190, priceHr: 25, walkMin: 7, ev: false },
    { id: "p-besant", name: "Elliot's Beach Lot", area: "Besant Nagar", capacity: 240, priceHr: 30, walkMin: 4, ev: false },
    { id: "p-omr", name: "Sholinganallur Junction Deck", area: "OMR / Sholinganallur", capacity: 520, priceHr: 35, walkMin: 5, ev: true },
    { id: "p-egmore", name: "Egmore Station Parking", area: "Egmore", capacity: 460, priceHr: 30, walkMin: 3, ev: true },
    { id: "p-porur", name: "Porur Toll Plaza Lot", area: "Porur", capacity: 300, priceHr: 25, walkMin: 8, ev: false }
  ];
  function parkingStatus(nowMinutes, area) {
    var rnd = seeded(Math.floor(nowMinutes / 10) + 7);
    return PARKING.filter(function (p) { return !area || area === "All" || p.area === area; })
      .map(function (p) {
        var peak = (nowMinutes % 1440) / 60;
        var load = 0.35 + 0.45 * Math.exp(-Math.pow(peak - 18, 2) / 18) + rnd() * 0.25;
        var free = clamp(Math.round(p.capacity * (1 - clamp(load, 0.05, 0.99))), 0, p.capacity);
        return { id: p.id, name: p.name, area: p.area, capacity: p.capacity, free: free,
          priceHr: p.priceHr, walkMin: p.walkMin, ev: p.ev,
          level: free === 0 ? "Full" : free / p.capacity < 0.12 ? "Almost full" : free / p.capacity < 0.35 ? "Filling" : "Available" };
      }).sort(function (a, b) { return b.free - a.free; });
  }

  /* ---- Beach & weather safety (simulated) ---- */
  var BEACHES = [
    { id: "marina", name: "Marina Beach", area: "Mylapore", swim: "No swimming — strong currents" },
    { id: "elliots", name: "Elliot's Beach", area: "Besant Nagar", swim: "Wading only, lifeguard hours" },
    { id: "thiruvanmiyur", name: "Thiruvanmiyur Beach", area: "Adyar", swim: "No swimming advised" },
    { id: "kovalam", name: "Kovalam (ECR)", area: "OMR / Sholinganallur", swim: "Surf zone — trained swimmers" }
  ];
  function beachSafety(nowMinutes, rainMm) {
    var rnd = seeded(Math.floor(nowMinutes / 15) + 99);
    var hour = (nowMinutes % 1440) / 60;
    return BEACHES.map(function (b, i) {
      var wave = +(0.5 + rnd() * 0.9 + (rainMm || 0) * 0.02).toFixed(1);
      var crowd = clamp(Math.round((hour > 16 && hour < 20 ? 65 : 25) + rnd() * 30 - i * 6), 3, 98);
      var wind = Math.round(12 + rnd() * 18 + (rainMm || 0) * 0.4);
      var status = wave >= 1.6 || wind >= 38 ? "Avoid" : wave >= 1.1 || crowd >= 85 ? "Caution" : "Pleasant";
      return { id: b.id, name: b.name, area: b.area, swim: b.swim, waveM: wave,
        crowd: crowd, windKmh: wind, status: status,
        advice: status === "Avoid" ? "Stay off the sand near water. Follow official warnings."
          : status === "Caution" ? "Enjoy the promenade; keep distance from waves and crowds."
          : "Good window for a walk. Sunset is the peak crowd hour." };
    });
  }

  /* ---- Food spots (curated sample) ---- */
  var FOOD = [
    { name: "Ratna Cafe", area: "T Nagar", cuisine: "South Indian", budget: 1, rating: 4.6, signature: "Idli + sambar flood", veg: true },
    { name: "Murugan Idli Shop", area: "T Nagar", cuisine: "South Indian", budget: 1, rating: 4.5, signature: "Ghee podi idli", veg: true },
    { name: "Sangeetha Veg", area: "Adyar", cuisine: "South Indian", budget: 2, rating: 4.4, signature: "Masala dosa, filter coffee", veg: true },
    { name: "Amma Mess", area: "Anna Nagar", cuisine: "Chettinad", budget: 2, rating: 4.5, signature: "Chicken biryani", veg: false },
    { name: "Dindigul Thalappakatti", area: "Velachery", cuisine: "Biryani", budget: 2, rating: 4.3, signature: "Seeraga samba biryani", veg: false },
    { name: "Jonah's Bistro", area: "Besant Nagar", cuisine: "Continental", budget: 3, rating: 4.4, signature: "Wood-fired pizza", veg: false },
    { name: "Murugan Idli Shop", area: "Besant Nagar", cuisine: "South Indian", budget: 1, rating: 4.4, signature: "Kuzhi paniyaram", veg: true },
    { name: "A2B Adyar Ananda Bhavan", area: "Adyar", cuisine: "South Indian", budget: 2, rating: 4.3, signature: "Mini tiffin", veg: true },
    { name: "Kaidi Kitchen", area: "Mylapore", cuisine: "North Indian", budget: 3, rating: 4.2, signature: "Paneer tikka", veg: true },
    { name: "Buhari", area: "Egmore", cuisine: "Biryani", budget: 2, rating: 4.4, signature: "Chicken 65, biryani", veg: false },
    { name: "Mathsya", area: "T Nagar", cuisine: "South Indian", budget: 2, rating: 4.3, signature: "Rasam vadai", veg: true },
    { name: "Ciclo Cafe", area: "OMR / Sholinganallur", cuisine: "Cafe", budget: 3, rating: 4.2, signature: "Cold brew, pasta", veg: false },
    { name: "Kumarakom", area: "Anna Nagar", cuisine: "Kerala", budget: 2, rating: 4.3, signature: "Appam + stew", veg: false },
    { name: "Hotel Saravana Bhavan", area: "Egmore", cuisine: "South Indian", budget: 2, rating: 4.2, signature: "South Indian meals", veg: true },
    { name: "Bayleaf", area: "Porur", cuisine: "North Indian", budget: 2, rating: 4.1, signature: "Butter chicken", veg: false },
    { name: "Sangeetha Veg", area: "Guindy", cuisine: "South Indian", budget: 2, rating: 4.2, signature: "Onion rava dosa", veg: true }
  ];
  function recommendFood(opts) {
    opts = opts || {};
    var list = FOOD.filter(function (f) {
      return (!opts.area || opts.area === "All" || f.area === opts.area) &&
        (!opts.cuisine || opts.cuisine === "All" || f.cuisine === opts.cuisine) &&
        (!opts.maxBudget || f.budget <= opts.maxBudget) &&
        (!opts.vegOnly || f.veg);
    }).map(function (f) {
      var score = f.rating * 20 - f.budget * 4 + (opts.area && f.area === opts.area ? 8 : 0);
      return { name: f.name, area: f.area, cuisine: f.cuisine, budget: f.budget,
        rating: f.rating, signature: f.signature, veg: f.veg, score: Math.round(score),
        why: "Rated " + f.rating + " · " + f.cuisine + " · " + "₹".repeat(f.budget) +
          (f.veg ? " · pure veg" : "") + " · known for " + f.signature.toLowerCase() };
    }).sort(function (a, b) { return b.score - a.score; });
    return list;
  }

  /* ---- Emergency (informational; sample facility data) ---- */
  var EMERGENCY = {
    helplines: [
      { label: "Emergency (all-in-one)", number: "112" },
      { label: "Ambulance", number: "108" },
      { label: "Police", number: "100" },
      { label: "Fire", number: "101" },
      { label: "Women helpline", number: "1091" },
      { label: "Disaster / flood control room", number: "1070" }
    ],
    facilities: [
      { name: "Rajiv Gandhi Govt General Hospital", area: "Egmore", type: "Hospital · 24×7 emergency", note: "Sample listing — verify before travel" },
      { name: "Apollo Hospitals, Greams Road", area: "T Nagar", type: "Hospital · 24×7 emergency", note: "Sample listing — verify before travel" },
      { name: "MIOT International", area: "Porur", type: "Hospital · trauma care", note: "Sample listing — verify before travel" },
      { name: "Govt Royapettah Hospital", area: "Mylapore", type: "Hospital · emergency", note: "Sample listing — verify before travel" },
      { name: "Chennai Traffic Police", area: "Egmore", type: "Police · traffic", note: "For corridor incidents and diversions" },
      { name: "Greater Chennai Corporation", area: "Mylapore", type: "Civic · flood/waterlogging", note: "Report waterlogging and fallen trees" }
    ]
  };

  /* ---- Events (curated sample calendar) ---- */
  var EVENTS = [
    { id: "margazhi", title: "Margazhi Music Season", category: "Music", area: "Mylapore", when: "Dec 15 – Jan 1", venue: "Sabhas across Mylapore", note: "Carnatic concerts, kutcheri canteens, dawn walks." },
    { id: "pongal", title: "Pongal Celebrations", category: "Festival", area: "All Chennai", when: "Jan 14 – Jan 17", venue: "Citywide", note: "Harvest festival; kolam streets and temple events." },
    { id: "ipl", title: "IPL at Chepauk", category: "Cricket", area: "Egmore", when: "Mar – May (season)", venue: "MA Chidambaram Stadium", note: "CSK home games; expect Wallajah Road closures." },
    { id: "bookfair", title: "Chennai Book Fair", category: "Culture", area: "Anna Nagar", when: "January", venue: "YMCA Nandanam grounds", note: "Tamil + English publishers, author sessions." },
    { id: "foodfest", title: "Chennai Food Festival", category: "Food", area: "Besant Nagar", when: "February", venue: "Elliot's Beach promenade", note: "Street food stalls and chef demos." },
    { id: "marathon", title: "Chennai Marathon", category: "Sport", area: "Mylapore", when: "January", venue: "Marina → ECR route", note: "Early-morning road closures along the coast." },
    { id: "aadi", title: "Aadi Festival Season", category: "Festival", area: "T Nagar", when: "Jul – Aug", venue: "Retail districts", note: "Shopping season; T Nagar parking fills by noon." },
    { id: "deepavali", title: "Deepavali Shopping Peak", category: "Festival", area: "T Nagar", when: "Oct – Nov", venue: "Pondy Bazaar / Ranganathan St", note: "Heaviest retail crowds of the year." },
    { id: "navaratri", title: "Navaratri Golu Displays", category: "Culture", area: "Mylapore", when: "Sep – Oct", venue: "Homes & temples", note: "Doll displays and evening music." },
    { id: "monsoon", title: "North-East Monsoon Watch", category: "Weather", area: "All Chennai", when: "Oct – Dec", venue: "Citywide", note: "Flood-prone zones on alert; follow IMD updates." }
  ];
  function filterEvents(category, area) {
    return EVENTS.filter(function (e) {
      return (!category || category === "All" || e.category === category) &&
        (!area || area === "All" || e.area === area || e.area === "All Chennai");
    });
  }
  function togglePlan(plan, id) {
    plan = (plan || []).slice();
    var i = plan.indexOf(id);
    if (i >= 0) plan.splice(i, 1); else plan.push(id);
    return plan;
  }

  var api = { SERVICES: SERVICES, departures: departures, PARKING: PARKING,
    parkingStatus: parkingStatus, BEACHES: BEACHES, beachSafety: beachSafety,
    FOOD: FOOD, recommendFood: recommendFood, EMERGENCY: EMERGENCY,
    EVENTS: EVENTS, filterEvents: filterEvents, togglePlan: togglePlan, clamp: clamp };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridCityLife = api;
})(typeof window !== "undefined" ? window : globalThis);
