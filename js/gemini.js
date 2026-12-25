/**
 * PulseGrid — optional Gemini integration (bring your own key).
 * The API key is sent only in the x-goog-api-key header, never in the URL,
 * and is never hardcoded or stored by this module.
 * Browser: window.PulseGridGemini · Node: module.exports
 */
(function (root) {
  "use strict";

  var MODELS = [
    { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash (recommended)" },
    { id: "gemini-2.5-flash-lite", label: "Gemini 2.5 Flash-Lite (fastest)" },
    { id: "gemini-2.0-flash", label: "Gemini 2.0 Flash" }
  ];

  function normalizeFindings(agentResults) {
    if (!agentResults) return [];
    if (Array.isArray(agentResults)) {
      return agentResults.map(function (r) {
        return { agentId: r.agentId || r.id || r.agent || "agent",
                 text: r.text || r.finding || r.findings || r.summary || r.message || "" };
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
      return { title: chunk.title || "Source", area: chunk.area || "", text: chunk.text || "" };
    }).filter(function (s) { return s.text; });
  }

  /**
   * buildPrompt(question, agentResults, sources) -> grounded prompt string.
   */
  function buildPrompt(question, agentResults, sources) {
    var findings = normalizeFindings(agentResults);
    var srcs = normalizeSources(sources);
    var lines = [];

    lines.push("You are PulseGrid, an enterprise city-intelligence assistant for Chennai, India.");
    lines.push("Answer the user's question using ONLY the agent findings and numbered sources below.");
    lines.push("Rules:");
    lines.push("- Cite sources inline like [1], [2] matching the numbered list. Every factual claim needs a citation.");
    lines.push("- Agent findings marked as simulation are simulated demo data, not live feeds — say so if you use them.");
    lines.push("- If the sources do not answer the question, say so honestly instead of inventing facts.");
    lines.push("- Reply in the same language style as the question (English, Tanglish, or Tamil).");
    lines.push("- Be concise and practical: lead with the answer, then key details, then a tip.");
    lines.push("");
    lines.push("Question: " + String(question || ""));
    lines.push("");

    if (findings.length) {
      lines.push("Agent findings (simulation / routing):");
      findings.forEach(function (f) { lines.push("- [" + f.agentId + "] " + f.text); });
      lines.push("");
    }

    if (srcs.length) {
      lines.push("Sources:");
      srcs.forEach(function (s, i) {
        lines.push("[" + (i + 1) + "] " + s.title + (s.area ? " (" + s.area + ")" : "") + ": " + s.text);
      });
    } else {
      lines.push("Sources: (none retrieved — be explicit that you have no grounded source.)");
    }

    return lines.join("\n");
  }

  function friendlyError(status, bodyText) {
    var detail = "";
    try {
      var parsed = JSON.parse(bodyText);
      if (parsed && parsed.error && parsed.error.message) detail = " " + parsed.error.message;
    } catch (e) { /* non-JSON error body */ }
    if (status === 400 || status === 403) {
      return new Error("Gemini rejected the request (HTTP " + status + "). Your API key may be invalid or lack access to this model. Check the key in Settings and try again." + detail);
    }
    if (status === 429) {
      return new Error("Gemini quota / rate limit reached (HTTP 429). Wait a minute, switch to Flash-Lite, or check your quota in Google AI Studio." + detail);
    }
    if (status === 404) {
      return new Error("Gemini model not found (HTTP 404). Pick a different model in Settings." + detail);
    }
    return new Error("Gemini request failed (HTTP " + status + ")." + detail);
  }

  function sleep(ms, signal) {
    return new Promise(function (resolve, reject) {
      if (signal && signal.aborted) return reject(new Error("Aborted"));
      var t = setTimeout(resolve, ms);
      if (signal && signal.addEventListener) {
        signal.addEventListener("abort", function () { clearTimeout(t); reject(new Error("Aborted")); }, { once: true });
      }
    });
  }

  /**
   * generate({ apiKey, model, prompt, onChunk, signal }) -> Promise<string>
   * Calls generateContent, then simulates streaming by chunking the text
   * to onChunk(chunk, fullSoFar) with small delays.
   */
  async function generate(options) {
    options = options || {};
    var apiKey = options.apiKey;
    var model = options.model || MODELS[0].id;
    var prompt = options.prompt || "";
    var onChunk = options.onChunk;
    var signal = options.signal;

    if (!apiKey) throw new Error("No Gemini API key provided. Add your key in Settings, or use Demo mode.");
    if (!prompt) throw new Error("Empty prompt — nothing to send to Gemini.");
    if (typeof fetch === "undefined") throw new Error("fetch is not available in this environment.");

    var url = "https://generativelanguage.googleapis.com/v1beta/models/" +
      encodeURIComponent(model) + ":generateContent";

    var response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.4, maxOutputTokens: 1024 }
        }),
        signal: signal
      });
    } catch (err) {
      if (err && err.name === "AbortError") throw new Error("Gemini request was cancelled.");
      throw new Error("Could not reach Gemini (network error). Check your connection and try again.");
    }

    if (!response.ok) {
      var bodyText = "";
      try { bodyText = await response.text(); } catch (e) { /* ignore */ }
      throw friendlyError(response.status, bodyText);
    }

    var data = await response.json();
    var candidate = data && data.candidates && data.candidates[0];
    var parts = candidate && candidate.content && candidate.content.parts;
    var text = (parts || []).map(function (p) { return p.text || ""; }).join("").trim();

    if (!text) {
      var reason = candidate && candidate.finishReason;
      throw new Error("Gemini returned an empty response" + (reason ? " (finishReason: " + reason + ")" : "") + ". Try rephrasing the question.");
    }

    if (typeof onChunk === "function") {
      // Simulate streaming: emit word-group chunks with small delays.
      var tokens = text.match(/\S+\s*/g) || [text];
      var buffer = "", full = "";
      for (var i = 0; i < tokens.length; i++) {
        buffer += tokens[i];
        if (buffer.length >= 24 || i === tokens.length - 1) {
          full += buffer;
          onChunk(buffer, full);
          buffer = "";
          if (i !== tokens.length - 1) await sleep(18, signal);
        }
      }
    }

    return text;
  }

  var api = { MODELS: MODELS, buildPrompt: buildPrompt, generate: generate };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.PulseGridGemini = api;
})(typeof window !== "undefined" ? window : globalThis);
