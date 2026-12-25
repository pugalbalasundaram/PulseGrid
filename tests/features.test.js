const test = require("node:test");
const assert = require("node:assert");
const F = require("../js/features.js");
const Data = require("../data/chennai.js");
const zone = (id) => Data.zones.find((z) => z.id === id);

test("planTrip returns 4 sorted modes with one recommendation", () => {
  const opts = F.planTrip(zone("anna-nagar"), zone("tambaram"), {});
  assert.equal(opts.length, 4);
  assert.equal(opts.filter((o) => o.recommended).length, 1);
  assert.ok(opts[0].score <= opts[3].score);
  opts.forEach((o) => { assert.ok(o.minutes > 0 && o.cost > 0 && o.co2 >= 0); });
});
test("planTrip same zone returns empty; traffic slows road modes", () => {
  assert.deepEqual(F.planTrip(zone("adyar"), zone("adyar"), {}), []);
  const calm = F.planTrip(zone("egmore"), zone("guindy"), { egmore: 10, guindy: 10 });
  const jam = F.planTrip(zone("egmore"), zone("guindy"), { egmore: 95, guindy: 95 });
  const bus = (o) => o.find((x) => x.mode === "MTC bus").minutes;
  assert.ok(bus(jam) > bus(calm));
});
test("whatIf heavy rain raises flood risk most in Velachery", () => {
  const dry = F.whatIf(Data.zones, 0, 1);
  const wet = F.whatIf(Data.zones, 45, 1.4);
  const v = (r) => r.find((z) => z.id === "velachery");
  assert.ok(v(wet).floodRisk > v(dry).floodRisk + 30);
  assert.ok(v(wet).congestion > v(dry).congestion);
  assert.ok(wet.every((z) => z.congestion <= 99 && z.floodRisk <= 99));
});
test("compareZones picks calmer zone", () => {
  const c = F.compareZones(zone("t-nagar"), zone("besant-nagar"), {});
  assert.equal(c.calmer, "Besant Nagar");
  assert.ok(c.a.calmScore < c.b.calmScore);
});
test("alertMatches area and type", () => {
  const alert = { area: "Velachery", title: "Waterlogging risk", message: "Heavy rain near Velachery lake", level: "high" };
  assert.ok(F.alertMatches({ area: "Velachery", type: "weather" }, alert));
  assert.ok(!F.alertMatches({ area: "Porur", type: "weather" }, alert));
  assert.ok(F.alertMatches({ area: "All Chennai", type: "all" }, alert));
  assert.ok(!F.alertMatches({ area: "Velachery", type: "transit" }, alert));
});
test("pushHistory dedupes and caps", () => {
  let h = [];
  for (let i = 0; i < 12; i++) h = F.pushHistory(h, "q" + i, 8);
  assert.equal(h.length, 8); assert.equal(h[0], "q11");
  h = F.pushHistory(h, "Q11", 8); assert.equal(h.filter((x) => x.toLowerCase() === "q11").length, 1);
});
test("reportMarkdown includes question, sources, brand", () => {
  const md = F.reportMarkdown("PulseGrid Report", "Traffic?", "Slow on OMR [1].", ["OMR corridor doc"]);
  assert.match(md, /Traffic\?/); assert.match(md, /1\. OMR corridor doc/); assert.match(md, /PulseGrid/);
});
