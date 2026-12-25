/* PulseGrid — presentation polish layer.
 * Purely visual: staggered entrances, cursor spotlight, signal ticker,
 * map overlay mirroring, magnetic primary button. No app logic lives here;
 * every value shown is mirrored from the DOM app.js already rendered. */
(function () {
  'use strict';
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ── staggered entrance delays ─────────────────────────────── */
  var cards = document.querySelectorAll('.layout .panel, .layout .kpi-card');
  cards.forEach(function (el, i) {
    el.style.setProperty('--d', Math.min(i * 55, 550) + 'ms');
  });

  /* ── cursor spotlight on glass cards ───────────────────────── */
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    var ticking = false, lastEvent = null;
    document.addEventListener('pointermove', function (e) {
      lastEvent = e;
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        ticking = false;
        var card = lastEvent.target.closest && lastEvent.target.closest('.spot, .kpi-card, .weather-card');
        if (!card) return;
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', ((lastEvent.clientX - r.left) / r.width * 100) + '%');
        card.style.setProperty('--my', ((lastEvent.clientY - r.top) / r.height * 100) + '%');
      });
    }, { passive: true });

    /* magnetic pull on the primary ask button */
    var askBtn = document.getElementById('askBtn');
    if (askBtn) {
      askBtn.addEventListener('pointermove', function (e) {
        var r = askBtn.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) / r.width;
        var dy = (e.clientY - r.top - r.height / 2) / r.height;
        askBtn.style.transform = 'translate(' + (dx * 6) + 'px,' + (dy * 4 - 2) + 'px)';
      });
      askBtn.addEventListener('pointerleave', function () { askBtn.style.transform = ''; });
    }
  }

  /* ── map overlay mirrors the congestion KPI ────────────────── */
  var overlayVal = document.getElementById('overlayCongestion');
  var overlaySub = document.getElementById('overlayCongestionSub');
  var kpiVal = document.getElementById('kpiCongestion');
  var kpiSub = document.getElementById('kpiCongestionSub');
  function syncOverlay() {
    if (overlayVal && kpiVal) overlayVal.textContent = kpiVal.textContent;
    if (overlaySub && kpiSub) overlaySub.textContent = kpiSub.textContent;
  }
  if (kpiVal && window.MutationObserver) {
    new MutationObserver(syncOverlay).observe(kpiVal, { childList: true, characterData: true, subtree: true });
    if (kpiSub) new MutationObserver(syncOverlay).observe(kpiSub, { childList: true, characterData: true, subtree: true });
  }
  syncOverlay();

  /* ── ticker mirrors corridor + metro + weather feeds ───────── */
  var track = document.getElementById('tickerTrack');
  function tickerItems() {
    var items = [];
    document.querySelectorAll('#corridorFeed .corridor-row').forEach(function (row) {
      var name = row.querySelector('.corridor-name');
      var val = row.querySelector('.corridor-val');
      if (name && val && val.textContent.trim() !== '—') {
        items.push([name.textContent.trim() + ' ', val.textContent.trim()]);
      }
    });
    var metro = document.getElementById('kpiMetro');
    if (metro && metro.textContent.trim() !== '—') items.push(['Metro ', metro.textContent.trim()]);
    var temp = document.getElementById('weatherTemp');
    var cond = document.getElementById('weatherCond');
    if (temp && temp.textContent.trim() !== '—') {
      items.push(['Chennai ', temp.textContent.trim() + '°C' + (cond ? ' · ' + cond.textContent.trim() : '')]);
    }
    var aqi = document.getElementById('kpiAqi');
    if (aqi && aqi.textContent.trim() !== '—') items.push(['AQI ', aqi.textContent.trim()]);
    items.push(['Simulated telemetry · ', 'cited knowledge base']);
    return items;
  }
  function renderTicker() {
    if (!track) return;
    var items = tickerItems();
    if (items.length < 3) return;
    var key = items.map(function (t) { return t[0] + t[1]; }).join('|');
    if (track.dataset.key === key) return;
    track.dataset.key = key;
    track.textContent = '';
    /* duplicate once for a seamless -50% marquee loop */
    for (var copy = 0; copy < 2; copy++) {
      items.forEach(function (t) {
        var span = document.createElement('span');
        span.appendChild(document.createTextNode(t[0]));
        var b = document.createElement('b');
        b.textContent = t[1];
        span.appendChild(b);
        track.appendChild(span);
      });
    }
  }
  renderTicker();
  setInterval(renderTicker, 1200);
})();
