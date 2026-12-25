const test = require("node:test");
const assert = require("node:assert/strict");
const CL = require("../js/citylife.js");

test("departures are sorted, bounded and labelled", () => {
  const rows = CL.departures(18 * 60 + 5, 8);
  assert.equal(rows.length, 8);
  for (let i = 1; i < rows.length; i++) assert.ok(rows[i].waitMin >= rows[i - 1].waitMin);
  rows.forEach(r => {
    assert.ok(r.waitMin >= 1 && r.waitMin <= 25);
    assert.ok(r.crowd >= 5 && r.crowd <= 98);
    assert.ok(["Boarding", "On time", "Scheduled"].includes(r.status));
    assert.ok(r.from && r.to && r.platform);
  });
});

test("parking status filters by area and never exceeds capacity", () => {
  const all = CL.parkingStatus(19 * 60, "All");
  assert.equal(all.length, CL.PARKING.length);
  all.forEach(p => { assert.ok(p.free >= 0 && p.free <= p.capacity); assert.ok(p.priceHr > 0); });
  const tn = CL.parkingStatus(19 * 60, "T Nagar");
  assert.ok(tn.length >= 1 && tn.every(p => p.area === "T Nagar"));
});

test("beach safety worsens with heavy rain", () => {
  const calm = CL.beachSafety(17 * 60, 0);
  const storm = CL.beachSafety(17 * 60, 50);
  assert.equal(calm.length, 4);
  const avg = a => a.reduce((s, b) => s + b.waveM, 0) / a.length;
  assert.ok(avg(storm) > avg(calm));
  calm.forEach(b => assert.ok(["Pleasant", "Caution", "Avoid"].includes(b.status)));
});

test("food recommendation respects filters and ranks top pick first", () => {
  const veg = CL.recommendFood({ area: "T Nagar", vegOnly: true, maxBudget: 2 });
  assert.ok(veg.length >= 2);
  veg.forEach(f => { assert.equal(f.area, "T Nagar"); assert.ok(f.veg); assert.ok(f.budget <= 2); assert.ok(f.why.includes("Rated")); });
  for (let i = 1; i < veg.length; i++) assert.ok(veg[i].score <= veg[i - 1].score);
  assert.equal(CL.recommendFood({ cuisine: "Kerala" })[0].name, "Kumarakom");
});

test("emergency helplines include the certain national numbers", () => {
  const nums = CL.EMERGENCY.helplines.map(h => h.number);
  ["112", "108", "100", "101"].forEach(n => assert.ok(nums.includes(n), n));
  assert.ok(CL.EMERGENCY.facilities.length >= 5);
});

test("events filter and plan toggling", () => {
  assert.ok(CL.filterEvents("Festival", "All").length >= 3);
  assert.ok(CL.filterEvents("All", "Mylapore").some(e => e.id === "margazhi"));
  let plan = CL.togglePlan([], "ipl");
  assert.deepEqual(plan, ["ipl"]);
  plan = CL.togglePlan(plan, "ipl");
  assert.deepEqual(plan, []);
});
