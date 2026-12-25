"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const Agents = require("../js/agents.js");

function avgCongestion(sim) {
  const vals = Object.values(sim.corridors).map((c) => c.congestion);
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

test("simulation is deterministic for a given seed", () => {
  const a = Agents.createSimulation(123, 510);
  const b = Agents.createSimulation(123, 510);
  Agents.tickSimulation(a, 60);
  Agents.tickSimulation(b, 60);
  assert.deepStrictEqual(
    JSON.parse(JSON.stringify(a.corridors)),
    JSON.parse(JSON.stringify(b.corridors))
  );
  assert.deepStrictEqual(a.weather, b.weather);
  assert.strictEqual(a.time, b.time);
});

test("different seeds diverge", () => {
  const a = Agents.createSimulation(1, 510);
  const b = Agents.createSimulation(999, 510);
  Agents.tickSimulation(a, 120);
  Agents.tickSimulation(b, 120);
  assert.notDeepStrictEqual(
    JSON.parse(JSON.stringify(a.corridors)),
    JSON.parse(JSON.stringify(b.corridors))
  );
});

test("tick advances time and keeps all values in bounds", () => {
  const sim = Agents.createSimulation(42, 510);
  Agents.tickSimulation(sim, 180);
  assert.strictEqual(sim.time, 690);
  for (const c of Object.values(sim.corridors)) {
    assert.ok(c.congestion >= 0 && c.congestion <= 1, "congestion bounds");
    assert.ok(c.speedKmh >= 5 && c.speedKmh <= 60, "speed bounds");
    assert.ok(typeof c.trend === "number");
  }
  for (const z of Object.values(sim.zones)) {
    assert.ok(z.congestion >= 0 && z.congestion <= 1);
    assert.ok(z.aqi >= 0 && z.aqi <= 400);
  }
  assert.ok(sim.weather.rainChance >= 0 && sim.weather.rainChance <= 1);
  assert.ok(sim.metro.blue.headwayMin > 0 && sim.metro.green.headwayMin > 0);
  assert.ok(Array.isArray(sim.incidents));
});

test("rush hour congestion exceeds midday tendency", () => {
  const rush = Agents.createSimulation(7, 8 * 60 + 30);   // 08:30
  const midday = Agents.createSimulation(7, 13 * 60);      // 13:00
  Agents.tickSimulation(rush, 60);    // -> 09:30 peak
  Agents.tickSimulation(midday, 60);  // -> 14:00
  assert.ok(
    avgCongestion(rush) > avgCongestion(midday),
    `rush ${avgCongestion(rush).toFixed(2)} should exceed midday ${avgCongestion(midday).toFixed(2)}`
  );
  assert.ok(Agents.rushCurve(9 * 60) > Agents.rushCurve(13 * 60));
  assert.ok(Agents.rushCurve(18 * 60 + 30) > Agents.rushCurve(3 * 60));
});

test("deriveAlerts returns well-shaped alerts", () => {
  const sim = Agents.createSimulation(42, 510);
  Agents.tickSimulation(sim, 45);
  const alerts = Agents.deriveAlerts(sim);
  assert.ok(alerts.length >= 1);
  for (const a of alerts) {
    assert.ok(a.id && a.title && a.message && a.area);
    assert.ok(["info", "warning", "critical"].includes(a.level));
    assert.ok(a.etaMin === null || typeof a.etaMin === "number");
  }
});

test("deriveAlerts raises flood watch when rain chance is high", () => {
  const sim = Agents.createSimulation(42, 510);
  sim.weather.rainChance = 0.9;
  const alerts = Agents.deriveAlerts(sim);
  const flood = alerts.find((a) => /flood/i.test(a.title));
  assert.ok(flood, "expected a flood-watch alert");
  assert.strictEqual(flood.level, "critical");
  assert.ok(/Velachery|Perungudi|OMR/.test(flood.message));
});

test("deriveAlerts raises AQI and metro delay alerts", () => {
  const sim = Agents.createSimulation(42, 510);
  const firstZone = Object.values(sim.zones)[0];
  firstZone.aqi = 210;
  sim.metro.blue.status = "delayed";
  sim.metro.blue.headwayMin = 14;
  const alerts = Agents.deriveAlerts(sim);
  assert.ok(alerts.some((a) => /air quality/i.test(a.title)));
  assert.ok(alerts.some((a) => /metro blue/i.test(a.title)));
});
