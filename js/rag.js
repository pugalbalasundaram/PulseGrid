/**
 * PulseGrid — RAG engine: tokenization, chunking, BM25 + TF-IDF hybrid search.
 * Pure functions, no DOM. Works in browser (window.PulseGridRAG) and Node (module.exports).
 */
(function (root) {
  "use strict";

  var STOPWORDS = {};
  ("a an the and or but if then else of at by for with about into through after over between out against during without before under around among " +
   "is are was were be been being am do does did have has had will would shall should can could may might must " +
   "i you he she it we they me him her us them my your his its our their this that these those " +
   "what which who whom when where why how all any both each few more most other some such no nor not only own same so than too very just as to in on from " +
   // Tanglish function words (keep content words like traffic, metro, area names)
   "epdi eppadi iruku irukku irukka pogalama poganum ponum innaiku innaikku enna ennada eppo enga engai " +
   "sollu sollunga paaru paarunga konjam romba nalla seri sari aama illa ille venum vendam theriyuma theriyum " +
   "naan neenga ne avan aval avanga namma enakku unakku avanukku indha andha idhu adhu ippo apo appo " +
   "kuda kooda mattum dhaan thaan vera veraedhuvum po poitu vaa varanum varuma poguma irundha irundhu"
  ).split(/\s+/).forEach(function (w) { STOPWORDS[w] = true; });

  /**
   * tokenize(text) -> array of lowercase content tokens.
   * Unicode-aware: keeps Tamil (and other scripts) letters/marks/numbers.
   */
  function tokenize(text) {
    if (!text) return [];
    var lower = String(text).toLowerCase();
    // Split on anything that is not a letter, mark (Tamil vowel signs are marks) or number.
    var raw = lower.split(/[^\p{L}\p{M}\p{N}]+/u);
    var out = [];
    for (var i = 0; i < raw.length; i++) {
      var t = raw[i];
      if (!t) continue;
      if (STOPWORDS[t]) continue;
      // Drop single latin letters (noise); keep single non-latin tokens.
      if (t.length === 1 && t.charCodeAt(0) < 128) continue;
      out.push(t);
    }
    return out;
  }

  function splitSentences(text) {
    var parts = String(text || "").match(/[^.!?।]+[.!?।]+["')\]]*\s*|[^.!?।]+$/g) || [];
    return parts.map(function (s) { return s.trim(); }).filter(Boolean);
  }

  /**
   * chunkDocuments(documents, opts) -> chunks
   * opts: { maxChars=420, overlapSentences=1 }
   * Each chunk: { id, docId, title, category, area, tags, text }
   */
  function chunkDocuments(documents, opts) {
    opts = opts || {};
    var maxChars = opts.maxChars || 420;
    var overlap = (opts.overlapSentences == null) ? 1 : opts.overlapSentences;
    var chunks = [];
    (documents || []).forEach(function (doc) {
      var sentences = splitSentences(doc.text);
      if (!sentences.length) sentences = [String(doc.text || "")];
      var cur = [], curLen = 0, idx = 0;
      function flush() {
        if (!cur.length) return;
        chunks.push({
          id: doc.id + "#" + idx,
          docId: doc.id,
          title: doc.title,
          category: doc.category,
          area: doc.area,
          tags: doc.tags || [],
          text: cur.join(" ")
        });
        idx++;
      }
      for (var i = 0; i < sentences.length; i++) {
        var s = sentences[i];
        if (cur.length && curLen + s.length + 1 > maxChars) {
          flush();
          // overlap: carry last N sentences into next chunk
          cur = overlap > 0 ? cur.slice(-overlap) : [];
          curLen = cur.join(" ").length;
          // Avoid infinite loop when overlap alone exceeds budget
          while (cur.length && curLen + s.length + 1 > maxChars) {
            cur.shift();
            curLen = cur.join(" ").length;
          }
        }
        cur.push(s);
        curLen += s.length + 1;
      }
      flush();
    });
    return chunks;
  }

  /**
   * buildIndex(chunks) -> index for search()
   */
  function buildIndex(chunks) {
    chunks = chunks || [];
    var df = {};           // term -> document frequency
    var postings = {};     // term -> { chunkIndex: termFreq }
    var docLengths = [];
    var totalLen = 0;

    chunks.forEach(function (chunk, ci) {
      // Title + tags weighted by repetition (field boosting).
      var weightedText = chunk.title + " " + chunk.title + " " +
        (chunk.tags || []).join(" ") + " " + (chunk.area || "") + " " + chunk.text;
      var tokens = tokenize(weightedText);
      docLengths[ci] = tokens.length || 1;
      totalLen += docLengths[ci];
      var tf = {};
      tokens.forEach(function (t) { tf[t] = (tf[t] || 0) + 1; });
      Object.keys(tf).forEach(function (t) {
        df[t] = (df[t] || 0) + 1;
        if (!postings[t]) postings[t] = {};
        postings[t][ci] = tf[t];
      });
    });

    var N = chunks.length;
    var idf = {};
    Object.keys(df).forEach(function (t) {
      // BM25-style idf, floored positive
      idf[t] = Math.max(0.05, Math.log(1 + (N - df[t] + 0.5) / (df[t] + 0.5)));
    });

    return {
      chunks: chunks,
      df: df,
      idf: idf,
      postings: postings,
      docLengths: docLengths,
      avgDocLength: N ? totalLen / N : 1,
      size: N
    };
  }

  /**
   * search(index, query, k=5) -> [{ chunk, score, matchedTerms }]
   * Hybrid: 0.65 * normalized BM25 + 0.35 * normalized TF-IDF cosine-ish.
   * Scores are normalized to roughly 0..1 relative to the best hit.
   */
  function search(index, query, k) {
    k = (k == null) ? 5 : k;
    if (!index || !index.size || k <= 0) return [];
    var qTokens = tokenize(query);
    if (!qTokens.length) return [];

    // Unique query terms, preserving order
    var seen = {}, terms = [];
    qTokens.forEach(function (t) { if (!seen[t]) { seen[t] = true; terms.push(t); } });

    var K1 = 1.5, B = 0.75;
    var scores = {};       // ci -> { bm25, tfidf, matched: [] }
    var queryNormSq = 0;
    terms.forEach(function (t) { var w = index.idf[t] || 0; queryNormSq += w * w; });
    var queryNorm = Math.sqrt(queryNormSq) || 1;

    terms.forEach(function (term) {
      var posting = index.postings[term];
      if (!posting) return;
      var idf = index.idf[term] || 0;
      Object.keys(posting).forEach(function (ciKey) {
        var ci = +ciKey;
        var tf = posting[ciKey];
        var dl = index.docLengths[ci] || 1;
        var bm25 = idf * (tf * (K1 + 1)) / (tf + K1 * (1 - B + B * dl / index.avgDocLength));
        var tfidf = (1 + Math.log(tf)) * idf * idf / (Math.sqrt(dl) * queryNorm);
        if (!scores[ci]) scores[ci] = { bm25: 0, tfidf: 0, matched: [] };
        scores[ci].bm25 += bm25;
        scores[ci].tfidf += tfidf;
        scores[ci].matched.push(term);
      });
    });

    var entries = Object.keys(scores).map(function (ciKey) {
      return { ci: +ciKey, bm25: scores[ciKey].bm25, tfidf: scores[ciKey].tfidf, matched: scores[ciKey].matched };
    });
    if (!entries.length) return [];

    var maxBm25 = Math.max.apply(null, entries.map(function (e) { return e.bm25; })) || 1;
    var maxTfidf = Math.max.apply(null, entries.map(function (e) { return e.tfidf; })) || 1;

    var results = entries.map(function (e) {
      var coverage = e.matched.length / terms.length; // reward matching more query terms
      var hybrid = 0.65 * (e.bm25 / maxBm25) + 0.35 * (e.tfidf / maxTfidf);
      var score = hybrid * (0.55 + 0.45 * coverage);
      return { chunk: index.chunks[e.ci], score: Math.min(1, score), matchedTerms: e.matched };
    });

    results.sort(function (a, b) { return b.score - a.score; });
    return results.slice(0, k);
  }

  var api = {
    tokenize: tokenize,
    chunkDocuments: chunkDocuments,
    buildIndex: buildIndex,
    search: search
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridRAG = api;
})(typeof window !== "undefined" ? window : globalThis);
