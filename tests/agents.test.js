"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const Agents = require("../js/agents.js");
const RAG = require("../js/rag.js");
const Data = require("../data/chennai.js");
const Gemini = require("../js/gemini.js");

test("AGENTS registry has all six agents with tools", () => {
  const ids = Agents.AGENTS.map((a) => a.id);
  for (const id of ["orchestrator", "traffic", "weather", "transit", "events", "knowledge"]) {
    assert.ok(ids.includes(id), "missing agent " + id);
  }
  for (const a of Agents.AGENTS) {
    assert.ok(a.name && a.icon && a.color && a.description);
    assert.ok(Array.isArray(a.tools) && a.tools.length > 0);
  }
});

test("routeQuestion: English traffic question", () => {
  const r = Agents.routeQuestion("How is the traffic on Anna Salai right now?");
  assert.strictEqual(r.language, "en");
  assert.ok(r.intents.includes("traffic"));
  assert.ok(r.agents.includes("traffic"));
  assert.ok(r.agents.includes("knowledge"), "knowledge always included");
  assert.strictEqual(r.agents[0], "orchestrator");
});

test("routeQuestion: Tanglish question detects language, intent and area", () => {
  const r = Agents.routeQuestion("Innaiku T Nagar pogalama? traffic epdi iruku?");
  assert.strictEqual(r.language, "tanglish");
  assert.ok(r.intents.includes("traffic"));
  assert.ok(r.areas.includes("T Nagar"), "areas: " + JSON.stringify(r.areas));
});

test("routeQuestion: Tamil script question", () => {
  const r = Agents.routeQuestion("வேளச்சேரியில் மழை பெய்தால் வெள்ளம் வருமா?");
  assert.strictEqual(r.language, "ta");
  assert.ok(r.intents.includes("weather"));
  assert.ok(r.agents.includes("weather"));
  assert.ok(r.areas.includes("Velachery"), "areas: " + JSON.stringify(r.areas));
});

test("routeQuestion: metro + airport routes to transit", () => {
  const r = Agents.routeQuestion("How do I get from Anna Nagar to the airport by metro?");
  assert.ok(r.intents.includes("transit"));
  assert.ok(r.agents.includes("transit"));
  assert.ok(r.areas.includes("Anna Nagar"));
});

test("routeQuestion: unknown question gets sensible default", () => {
  const r = Agents.routeQuestion("Hello there");
  assert.ok(r.intents.length >= 1);
  assert.ok(r.agents.includes("knowledge"));
  assert.ok(r.agents.includes("orchestrator"));
});

test("synthesizeDemoAnswer contains citations, confidence and 3 follow-ups", () => {
  const index = RAG.buildIndex(RAG.chunkDocuments(Data.documents));
  const sources = RAG.search(index, "metro blue line airport", 3);
  const out = Agents.synthesizeDemoAnswer(
    "How do I reach the airport by metro?",
    [{ agentId: "transit", text: "Blue line trains are running normally (simulated)." }],
    sources
  );
  assert.ok(out.answer.includes("[1]"), "answer should cite source 1");
  assert.ok(out.answer.toLowerCase().includes("blue line") || out.answer.toLowerCase().includes("airport"));
  assert.ok(out.confidence > 0 && out.confidence <= 1);
  assert.strictEqual(out.followUps.length, 3);
});

test("synthesizeDemoAnswer is honest when no sources match", () => {
  const out = Agents.synthesizeDemoAnswer("What is the stock price of xyz?", [], []);
  assert.ok(/couldn't find|no matching/i.test(out.answer));
  assert.ok(out.confidence < 0.5);
  assert.strictEqual(out.followUps.length, 3);
});

test("estimateTokens uses chars/4 heuristic", () => {
  assert.strictEqual(Agents.estimateTokens("12345678"), 2);
  assert.strictEqual(Agents.estimateTokens(""), 0);
  assert.ok(Agents.estimateTokens("hello world, this is Chennai") >= 7);
});

test("Gemini MODELS and buildPrompt are grounded with citations", () => {
  assert.strictEqual(Gemini.MODELS.length, 3);
  assert.strictEqual(Gemini.MODELS[0].id, "gemini-2.5-flash");
  const prompt = Gemini.buildPrompt(
    "Metro to airport?",
    [{ agentId: "transit", text: "Blue line normal (simulated)." }],
    [{ chunk: { title: "Blue Line", area: "Chennai", text: "The Blue Line runs to the airport." }, score: 0.9 }]
  );
  assert.ok(prompt.includes("[1]"));
  assert.ok(prompt.includes("Blue Line"));
  assert.ok(prompt.includes("Metro to airport?"));
});

test("Gemini generate rejects without an API key (no network call)", async () => {
  await assert.rejects(() => Gemini.generate({ prompt: "hi" }), /API key/);
});
