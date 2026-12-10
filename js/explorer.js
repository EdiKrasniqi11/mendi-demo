// Objekti 26 explorer: pick a floor on the facade or the "1"…"8" radios, then an apartment on the floor's key plan.
// A classic script after data.js, lib.js and site.js. The selected floor lives in the hash (#kati-N).
(async () => {
  const L = window.MENDI_LIB, M = window.MENDI, $ = (sel, el = document) => el.querySelector(sel);
  const root = $("[data-explorer]");
  if (!root || !L || !M) return;
  await L.loadStatuses(M.statusSheet);
  if (L.live) for (const el of document.querySelectorAll("[data-status-sample]")) el.remove();

  const B = M.building.bands, K = M.keyPlan, NRS = Object.keys(M.units);
  const facadeSvg = $(".facade svg", root), tip = $(".facade-tip", root);
  const radios = [...root.querySelectorAll("input[name=kati]")];
  const title = $("#map-title"), map = $(".map", root), card = $(".unit-card", root), say = $("[data-announce]", root);
  const upright = matchMedia("(max-width: 640px)"), stacked = matchMedia("(max-width: 980px)");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const floorText = (n) => `Kati ${n} · ${L.freeLabel(L.free(n))}`;
  const arrow = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  let floor = null, unit = null, hoverFloor = null;

  // ---- facade: one rect per floor band, in percent of the image ----
  const rect = ([top, bottom], cls) =>
    `<rect class="${cls}" x="${B.x0}" y="${top}" width="${B.x1 - B.x0}" height="${bottom - top}"/>`;
  facadeSvg.innerHTML = rect(B.ground, "ground") +
    Object.entries(B.floors).map(([n, band]) => rect(band, "band").replace("<rect", `<rect data-floor="${n}"`)).join("");
  const ground = $(".facade-ground", root);
  ground.style.top = `${(B.ground[0] + B.ground[1]) / 2}%`;
  ground.style.left = `${B.x0}%`;

  const paintFacade = () => {
    for (const r of facadeSvg.querySelectorAll("[data-floor]")) {
      const n = Number(r.dataset.floor);
      r.classList.toggle("is-on", n === floor);
      r.classList.toggle("is-hover", n === hoverFloor);
    }
    const n = hoverFloor ?? floor;
    tip.hidden = !n;
    if (n) {
      const [top, bottom] = B.floors[n];
      tip.textContent = floorText(n);
      tip.style.top = `${(top + bottom) / 2}%`;
      tip.style.left = `${B.x0}%`;
    }
  };

  facadeSvg.addEventListener("pointerover", (e) => {
    const r = e.target.closest("[data-floor]");
    if (e.pointerType !== "mouse") return; // a tap selects; it does not leave a preview behind
    hoverFloor = r ? Number(r.dataset.floor) : null;
    paintFacade();
  });
  facadeSvg.addEventListener("pointerleave", () => { hoverFloor = null; paintFacade(); });
  facadeSvg.addEventListener("click", (e) => {
    const r = e.target.closest("[data-floor]");
    if (!r) return;
    select(Number(r.dataset.floor));
    // stacked layout: the plan sits below the picture, so bring it up
    if (stacked.matches) title.scrollIntoView({ block: "start", behavior: reduce.matches ? "auto" : "smooth" });
  });

  // ---- the radios: the keyboard path, with the sample free count on each ----
  for (const r of radios) {
    const n = Number(r.value), k = L.free(n);
    $("em", r.closest("label")).textContent = k === 1 ? "1 e lirë" : `${k} të lira`;
    r.setAttribute("aria-label", `Kati ${n}, ${L.freeLabel(k)}`);
  }
  root.addEventListener("change", (e) => { if (e.target.name === "kati") select(Number(e.target.value)); });

  // ---- floor map from MENDI.keyPlan; below 640 px it turns upright (90° clockwise) ----
  const pt = ([x, y]) => (upright.matches ? [K.size[1] - y, x] : [x, y]);
  const pts = (poly) => poly.map((p) => pt(p).join(",")).join(" ");
  const label = (poly, lines, cls, dy = 0) => {
    const [x, y] = pt(L.centroid(poly));
    return `<text class="${cls}" x="${x}" y="${y + dy}">${lines.map((t, i) =>
      `<tspan x="${x}" dy="${i ? "1.2em" : `${0.35 - (lines.length - 1) * 0.6}em`}">${t}</tspan>`).join("")}</text>`;
  };

  const drawMap = () => {
    if (!floor) { map.innerHTML = '<p class="map-empty">Zgjidhni një kat në ndërtesë</p>'; return; }
    // the plan's drawn extent (13.5…634.5 × 13…239.5) with a small margin
    const vb = upright.matches ? "4 6 240 636" : "6 6 636 240";
    // the selected unit goes last, so its outline sits on top of its neighbours'
    const order = [...NRS.filter((nr) => nr !== unit), ...NRS.filter((nr) => nr === unit)];
    map.innerHTML = `<svg viewBox="${vb}" class="${upright.matches ? "is-upright" : ""}">
      <polygon class="m-corridor" points="${pts(K.corridor)}"/>
      <polygon class="m-core" points="${pts(K.core)}"/>
      ${K.unknown.map((poly) => `<g class="m-unknown"><polygon points="${pts(poly)}"/>${label(poly, ["Plani", "së shpejti"], "m-note")}</g>`).join("")}
      ${order.map((nr) => {
        const u = M.units[nr], s = L.status(floor, nr);
        return `<g class="u is-${s}${nr === unit ? " is-on" : ""}" data-nr="${nr}" tabindex="0" role="button"
          aria-pressed="${nr === unit}" aria-label="Banesa ${nr}, ${u.area.toFixed(2)} m², ${L.statusLabel[s]}">
          <polygon points="${pts(u.key)}"/>${label(u.key, [nr], "m-nr", -6)}${label(u.key, [L.statusLabel[s]], "m-st", 16)}</g>`;
      }).join("")}
    </svg>`;
  };

  // the card follows the selection only; hover previews by outline, so screen readers hear selections, not mouse moves
  const drawCard = () => {
    const nr = unit;
    card.hidden = !floor;
    if (!floor) return;
    if (!nr) { card.innerHTML = '<p class="uc-empty">Zgjidhni një banesë në plan.</p>'; return; }
    const u = M.units[nr], s = L.status(floor, nr);
    card.innerHTML = `<img class="uc-plan" src="${u.plan}-thumb-1x.jpg" srcset="${u.plan}-thumb-2x.jpg 2x" alt="Plani i Banesës ${nr}">
      <div class="uc-text">
        <p class="uc-title">Banesa ${nr} · Kati ${floor}</p>
        <p class="uc-area">${u.area.toFixed(2)}<sup>m²</sup></p>
        <p class="uc-meta">${L.bedrooms(u.bedrooms)} <span class="uc-status is-${s}">${L.statusLabel[s]}</span>${L.live ? "" : ' <span class="tag">shembull</span>'}</p>
        <a class="btn btn-green" href="banesa.html?nr=${nr}&amp;kati=${floor}">Shiko në 3D ${arrow}</a>
      </div>`;
  };

  // hover outlines a unit; a click, tap, Enter or Space selects it
  const unitOf = (e) => e.target.closest?.(".u");
  map.addEventListener("pointerover", (e) => {
    if (e.pointerType !== "mouse") return;
    const nr = unitOf(e)?.dataset.nr;
    for (const el of map.querySelectorAll(".u")) el.classList.toggle("is-hover", el.dataset.nr === nr);
  });
  map.addEventListener("pointerleave", () => {
    for (const el of map.querySelectorAll(".u.is-hover")) el.classList.remove("is-hover");
  });
  const pickUnit = (nr) => {
    unit = nr;
    drawMap(); drawCard();
    $(`.u[data-nr="${nr}"]`, map).focus({ preventScroll: true });
    say.textContent = `Banesa ${nr}, ${L.statusLabel[L.status(floor, nr)]}`;
  };
  map.addEventListener("click", (e) => { const g = unitOf(e); if (g) pickUnit(g.dataset.nr); });
  map.addEventListener("keydown", (e) => {
    const g = unitOf(e);
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickUnit(g.dataset.nr); }
  });

  // ---- selecting a floor; the unit choice carries over, so one apartment can be compared floor by floor ----
  function select(n) {
    floor = n;
    for (const r of radios) r.checked = Number(r.value) === n;
    title.textContent = floorText(n);
    history.replaceState(null, "", `#kati-${n}`);
    paintFacade(); drawMap(); drawCard();
    say.textContent = floorText(n);
  }

  // a breakpoint redraw replaces the units; keep keyboard focus on the one that had it
  upright.addEventListener("change", () => {
    const nr = map.contains(document.activeElement) ? document.activeElement.dataset.nr : null;
    drawMap();
    if (nr) $(`.u[data-nr="${nr}"]`, map).focus({ preventScroll: true });
  });
  addEventListener("hashchange", () => { const n = L.floorFromHash(location.hash); if (n && n !== floor) select(n); });
  const start = L.floorFromHash(location.hash);
  if (start) select(start);
})();
