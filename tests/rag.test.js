"use strict";
const { test } = require("node:test");
const assert = require("node:assert");
const RAG = require("../js/rag.js");
const Data = require("../data/chennai.js");

test("tokenize lowercases and removes English stopwords", () => {
  const tokens = RAG.tokenize("What is the Traffic in Chennai?");
  assert.ok(tokens.includes("traffic"));
  assert.ok(tokens.includes("chennai"));
  assert.ok(!tokens.includes("the"));
  assert.ok(!tokens.includes("what"));
});

test("tokenize keeps Tamil script tokens", () => {
  const tokens = RAG.tokenize("வேளச்சேரியில் மழை பெய்தால் வெள்ளம் வருமா?");
  assert.ok(tokens.length >= 3, "expected Tamil tokens, got " + JSON.stringify(tokens));
  assert.ok(tokens.some((t) => /[\u0B80-\u0BFF]/.test(t)));
});

test("tokenize removes Tanglish function words but keeps content words", () => {
  const tokens = RAG.tokenize("Innaiku T Nagar pogalama? traffic epdi iruku?");
  assert.ok(tokens.includes("traffic"));
  assert.ok(tokens.includes("nagar"));
  assert.ok(!tokens.includes("innaiku"));
  assert.ok(!tokens.includes("pogalama"));
  assert.ok(!tokens.includes("epdi"));
  assert.ok(!tokens.includes("iruku"));
});

test("tokenize handles empty / null input", () => {
  assert.deepStrictEqual(RAG.tokenize(""), []);
  assert.deepStrictEqual(RAG.tokenize(null), []);
});

test("chunkDocuments produces chunks with metadata and overlap", () => {
  const chunks = RAG.chunkDocuments(Data.documents, { maxChars: 300, overlapSentences: 1 });
  assert.ok(chunks.length > Data.documents.length, "long docs should split");
  for (const c of chunks) {
    assert.ok(c.id && c.docId && c.title && c.category && c.text, "chunk metadata present");
    assert.ok(c.text.length <= 700, "chunk not wildly over budget");
  }
});

test("search finds the metro doc for a metro query", () => {
  const index = RAG.buildIndex(RAG.chunkDocuments(Data.documents));
  const results = RAG.search(index, "metro blue line airport stations", 5);
  assert.ok(results.length > 0);
  assert.strictEqual(results[0].chunk.docId, "metro-blue");
  assert.ok(results[0].score > 0 && results[0].score <= 1);
  assert.ok(results[0].matchedTerms.includes("metro"));
});

test("search ranks flood content for a flood query and sorts desc", () => {
  const index = RAG.buildIndex(RAG.chunkDocuments(Data.documents));
  const results = RAG.search(index, "flood prone Velachery monsoon waterlogging", 5);
  assert.ok(results.length > 0);
  const ids = results.map((r) => r.chunk.docId);
  assert.ok(ids.includes("flood-zones") || ids.includes("area-velachery"));
  for (let i = 1; i < results.length; i++) {
    assert.ok(results[i - 1].score >= results[i].score, "scores sorted descending");
  }
});

test("search with empty or stopword-only query returns []", () => {
  const index = RAG.buildIndex(RAG.chunkDocuments(Data.documents));
  assert.deepStrictEqual(RAG.search(index, "", 5), []);
  assert.deepStrictEqual(RAG.search(index, "what is the", 5), []);
});

test("search respects k and handles unknown terms", () => {
  const index = RAG.buildIndex(RAG.chunkDocuments(Data.documents));
  assert.ok(RAG.search(index, "Chennai", 3).length <= 3);
  assert.deepStrictEqual(RAG.search(index, "zzzqqq nonexistentterm", 5), []);
});

test("dataset shape: documents, zones, corridors, metro, questions", () => {
  assert.ok(Data.documents.length >= 28 && Data.documents.length <= 36, "28-36 docs, got " + Data.documents.length);
  assert.strictEqual(Data.zones.length, 12);
  assert.ok(Data.corridors.length >= 8);
  assert.strictEqual(Data.metroLines.length, 2);
  assert.strictEqual(Data.sampleQuestions.length, 8);
  assert.strictEqual(Data.meta.city, "Chennai");
  for (const z of Data.zones) {
    assert.ok(z.x >= 0 && z.x <= 100 && z.y >= 0 && z.y <= 100);
    assert.ok(z.floodRisk >= 0 && z.floodRisk <= 1);
    assert.ok(z.baseCongestion >= 0 && z.baseCongestion <= 1);
  }
});
