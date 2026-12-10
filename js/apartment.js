// The 3D apartment page (banesa.html?nr=05…09&kati=1…8). A classic script after data.js, units.js, lib.js, site.js and
// scene.js. init() draws the panel and MENDI's plan in the 3D area; the page's module then calls start(libs) or fail().
window.MendiApartment = (() => {
  const L = window.MENDI_LIB, M = window.MENDI, $ = (sel, el = document) => el.querySelector(sel);
  const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const PHONE = "+38349298749", PHONE_TEXT = "+383 49 298 749";
  const FAIL = {
    cdn: "Modeli 3D nuk u ngarkua. Këtu është plani i banesës nga MENDI SHPK.",
    webgl: "Ky shfletues nuk e shfaq dot modelin 3D. Këtu është plani i banesës nga MENDI SHPK.",
  };

  let q, done = false, failed = false, view = null, stage;

  // R8: idempotent; start() and fail() call it first, so module timing never beats the panel.
  // Returns the query ({ nr, kati }) or null when the unit is unknown.
  function init() {
    if (done) return q;
    done = true;
    q = L.parseUnitQuery(location.search);
    const main = $("#main");
    if (!q) {
      main.innerHTML = `<div class="wrap apt-missing">
        <nav class="crumbs" aria-label="Gjurma"><a href="projektet.html">Objektet</a> <span aria-hidden="true">/</span> <a href="objekti-26.html">Objekti 26</a></nav>
        <h1 class="page-title">Kjo banesë nuk u gjet.</h1>
        <p>Zgjidhni katin dhe banesën në Objektin 26.</p>
        <a class="btn btn-green" href="objekti-26.html">Shko te Objekti 26 ${icon("M5 12h14M13 6l6 6-6 6")}</a>
      </div>`;
      return null;
    }

    const { nr, kati } = q, u = M.units[nr], rooms = window.MENDI_UNITS[nr].rooms;
    const name = `Banesa ${nr}`, chip = (k) => { const s = L.status(k, nr); return `<span class="uc-status is-${s}" data-st="${k}">${L.statusLabel[s]}</span>`; };
    const link = (n, k) => `banesa.html?nr=${n}${k ? `&amp;kati=${k}` : ""}`;
    const prev = L.cycleUnit(nr, -1), next = L.cycleUnit(nr, 1);
    document.title = `MENDI SHPK · ${name}${kati ? ` · Kati ${kati}` : ""}`;

    main.innerHTML = `<div class="wrap apt-head">
        <nav class="crumbs" aria-label="Gjurma">
          <a href="projektet.html">Objektet</a> <span aria-hidden="true">/</span> <a href="objekti-26.html${kati ? `#kati-${kati}` : ""}">Objekti 26</a> <span aria-hidden="true">/</span> <a href="${link(nr, kati)}" aria-current="page">${name}</a>
        </nav>
        <div class="apt-title">
          <h1 class="page-title">${name}${kati ? ` · Kati ${kati}` : ""}</h1>
          ${kati ? `<span class="sample">${chip(kati)}<span class="sr-only"> (shembull)</span></span>` : ""}
        </div>
      </div>
      <div class="wrap apt-grid">
        <div class="stage" data-stage>
          <div class="stage-wait">
            <img src="${u.plan}-800.jpg" srcset="${u.plan}-800.jpg 800w, ${u.plan}-1600.jpg 1600w" sizes="(max-width: 980px) 100vw, 800px" alt="Plani i Banesës ${nr} nga MENDI SHPK">
            <p class="stage-note" role="status"><span class="spin" aria-hidden="true"></span>Modeli 3D po ngarkohet…</p>
          </div>
        </div>
        <aside class="apt-panel" aria-label="${name}">
          <div class="apt-sum">
            <a class="apt-plan" href="${u.plan}-1600.jpg" data-lightbox="plan" data-caption="Plani i Banesës ${nr}, nga MENDI SHPK">
              <img class="uc-plan" src="${u.plan}-thumb-1x.jpg" srcset="${u.plan}-thumb-2x.jpg 2x" alt="Plani i Banesës ${nr}">
              <span>Shiko planin</span>
            </a>
            <div>
              <p class="uc-area">${u.area.toFixed(2)}<sup>m²</sup></p>
              <p class="apt-beds">${L.bedrooms(u.bedrooms)}</p>
              ${kati ? `<a class="more" href="objekti-26.html#kati-${kati}">${icon("M19 12H5M11 6l-6 6 6 6")} Kthehu te kati ${kati}</a>` : ""}
            </div>
          </div>

          ${kati ? "" : `<section class="apt-floors" aria-labelledby="floors-title">
            <h2 class="apt-h" id="floors-title">Kati 1–8 <span class="tag">shembull</span></h2>
            <ul>${[1, 2, 3, 4, 5, 6, 7, 8].map((k) => `<li><a href="${link(nr, k)}"><span>Kati ${k}</span>${chip(k)}</a></li>`).join("")}</ul>
          </section>`}

          <section class="apt-rooms" aria-labelledby="rooms-title">
            <div class="apt-rooms-head">
              <h2 class="apt-h" id="rooms-title">Dhomat</h2>
              <button type="button" class="apt-toggle" data-labels aria-pressed="true" disabled>Etiketat në 3D</button>
            </div>
            <ul>${rooms.map((r) => `<li><button type="button" class="room-btn" data-room="${r.id}" aria-pressed="false" disabled>
              <span>${r.name}</span><span>${r.area.toFixed(2)} m²</span></button></li>`).join("")}</ul>
            <button type="button" class="room-btn room-all" data-reset disabled>${icon("M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5")}<span>Pamja e plotë</span></button>
          </section>

          <div class="apt-ask">
            <a class="btn btn-green" href="tel:${PHONE}">${icon("M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z")}Kërko çmimin<span class="ask-num">${PHONE_TEXT}</span></a>
            <a class="btn btn-line" href="https://wa.me/${M.company.whatsapp}?text=${encodeURIComponent(L.whatsappText(nr, kati))}">WhatsApp</a>
          </div>

          <nav class="apt-cycle" aria-label="Banesat e tjera">
            <a href="${link(prev, kati)}">${icon("M15 6l-6 6 6 6")}<span>Banesa ${prev}</span></a>
            <a href="${link(next, kati)}"><span>Banesa ${next}</span>${icon("M9 6l6 6-6 6")}</a>
          </nav>
        </aside>
      </div>`;
    stage = $("[data-stage]", main);
    if (M.statusSheet) {
      main.classList.add("st-wait");
      L.loadStatuses(M.statusSheet).then(() => {
        if (L.live) {
          for (const el of main.querySelectorAll("[data-st]")) {
            const s = L.status(Number(el.dataset.st), nr);
            el.className = `uc-status is-${s}`;
            el.textContent = L.statusLabel[s];
          }
          for (const el of main.querySelectorAll(".apt-title .sr-only, .apt-floors .tag")) el.remove();
          main.querySelector(".apt-title .sample")?.classList.remove("sample");
        }
        main.classList.remove("st-wait");
      });
    }
    return q;
  }

  function start(libs) {
    if (!init() || failed) return; // after fail(), a late CDN arrival is ignored: the plan and message stay
    const unit = window.MENDI_UNITS[q.nr], main = $("#main");
    const buttons = [...main.querySelectorAll("[data-room]")];
    try {
      view = window.MendiScene.create(libs, stage, unit, {
        reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
        onRoomFocus: (id) => { for (const b of buttons) b.setAttribute("aria-pressed", String(b.dataset.room === id)); },
      });
    } catch (e) {
      for (const el of [...stage.children]) if (!el.matches(".stage-wait")) el.remove(); // a half-built scene
      if (e.message === "webgl") return fail("webgl");
      throw e; // anything else reaches the page's module, which falls back to the plan
    }
    $(".stage-wait", stage).remove();
    for (const b of buttons) {
      b.addEventListener("click", () => view.focusRoom(b.dataset.room));
      // R51: hovering or focusing a row previews its room's floor in the 3D
      const on = () => view.highlight(b.dataset.room), off = () => view.highlight(null);
      b.addEventListener("pointerenter", on); b.addEventListener("focus", on);
      b.addEventListener("pointerleave", off); b.addEventListener("blur", off);
    }
    $("[data-reset]", main).addEventListener("click", () => view.reset());
    // R39: phones start with the labels off; the list above names every room
    const toggle = $("[data-labels]", main), setLabels = (on) => { toggle.setAttribute("aria-pressed", String(on)); view.setLabels(on); };
    toggle.addEventListener("click", () => setLabels(toggle.getAttribute("aria-pressed") !== "true"));
    setLabels(!matchMedia("(max-width: 640px)").matches);
    // free the GPU when the page goes for good; a page kept for Back (bfcache) keeps its scene
    addEventListener("pagehide", (e) => { if (!e.persisted) view.dispose(); });
    for (const b of main.querySelectorAll(".apt-rooms button")) b.disabled = false;
  }

  // R9: the plan stays; only the line under it changes. The room list stays as a list of areas.
  function fail(reason) {
    if (!init() || view || failed) return;
    failed = true;
    stage.classList.add("is-failed");
    $(".stage-note", stage).textContent = FAIL[reason] || FAIL.cdn;
    for (const el of stage.parentNode.querySelectorAll("[data-labels], [data-reset]")) el.remove();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
  return { init, start, fail };
})();
