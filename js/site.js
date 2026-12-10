// Shared behaviour for all seven pages. A classic script (no modules, no fetch), so it works from file:// too.
// Hooks: button.nav-toggle[aria-controls][aria-expanded], a[data-lightbox="<group>"], [data-types].
(() => {
  const $ = (sel, el = document) => el.querySelector(sel);
  const icon = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  const L = window.MENDI_LIB, M = window.MENDI;

  // Phone menu: the toggle opens the header's nav; Escape or a tap outside closes it.
  const toggle = $(".nav-toggle");
  if (toggle) {
    const header = toggle.closest("header");
    const open = (on) => { toggle.setAttribute("aria-expanded", on); header.classList.toggle("nav-open", on); };
    toggle.addEventListener("click", () => open(!header.classList.contains("nav-open")));
    document.addEventListener("click", (e) => { if (!header.contains(e.target)) open(false); });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && header.classList.contains("nav-open")) { open(false); toggle.focus(); }
    });
  }

  // Lightbox: a[data-lightbox="<group>"] links to the big image; its <img> gives the alt, data-caption the caption.
  let box, items = [], at = 0, opener, swiped = false;
  const show = (i) => {
    at = (i + items.length) % items.length;
    const link = items[at], thumb = $("img", link), img = $("img", box);
    img.src = link.href;
    img.alt = thumb ? thumb.alt : "";
    $("figcaption", box).textContent = link.dataset.caption || img.alt;
    $(".lb-count", box).textContent = `${at + 1} / ${items.length}`;
  };
  const build = () => {
    box = document.createElement("dialog");
    box.className = "lightbox";
    box.setAttribute("aria-label", "Foto");
    box.innerHTML = `<figure><img alt="" draggable="false"><figcaption></figcaption></figure><p class="lb-count"></p>
      <button type="button" class="lb-btn lb-prev" aria-label="Foto e mëparshme">${icon("M15 6l-6 6 6 6")}</button>
      <button type="button" class="lb-btn lb-next" aria-label="Foto tjetër">${icon("M9 6l6 6-6 6")}</button>
      <button type="button" class="lb-btn lb-close" aria-label="Mbyll" autofocus>${icon("M6 6l12 12M18 6 6 18")}</button>`;
    document.body.append(box);
    $(".lb-prev", box).addEventListener("click", () => show(at - 1));
    $(".lb-next", box).addEventListener("click", () => show(at + 1));
    $(".lb-close", box).addEventListener("click", () => box.close());
    box.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") show(at - 1);
      if (e.key === "ArrowRight") show(at + 1);
    });
    let x0 = null;
    box.addEventListener("pointerdown", (e) => { x0 = e.clientX; });
    box.addEventListener("pointerup", (e) => {
      swiped = x0 !== null && items.length > 1 && Math.abs(e.clientX - x0) > 50;
      if (swiped) show(at + (e.clientX < x0 ? 1 : -1));
      x0 = null;
    });
    // a tap on the dark area closes; the tap that ends a swipe does not
    box.addEventListener("click", (e) => {
      if (!swiped && (e.target === box || e.target.matches("figure"))) box.close();
      swiped = false;
    });
    box.addEventListener("close", () => opener && opener.focus());
  };
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[data-lightbox]");
    if (!link || e.button || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (!box) build();
    opener = link;
    items = [...document.querySelectorAll("a[data-lightbox]")].filter((a) => a.dataset.lightbox === link.dataset.lightbox);
    box.classList.toggle("single", items.length < 2);
    show(items.indexOf(link));
    box.showModal();
  });

  if (!L || !M) return; // the widgets below need js/data.js and js/lib.js

  // Apartment type cards from MENDI.units: <div class="type-grid" data-types></div>
  const arrow = icon("M5 12h14M13 6l6 6-6 6", 2.2);
  for (const grid of document.querySelectorAll("[data-types]")) {
    grid.innerHTML = Object.entries(M.units).map(([nr, u]) => `<a class="type-card" href="banesa.html?nr=${nr}">
      <span class="type-top"><span class="type-no">Banesa ${nr}</span><span class="chip">${L.bedrooms(u.bedrooms)}</span></span>
      <span class="type-area">${u.area.toFixed(2)}<sup>m²</sup></span>
      <span class="thumb"><img src="${u.plan}-thumb-1x.jpg" srcset="${u.plan}-thumb-2x.jpg 2x" alt="Plani i Banesës ${nr}" loading="lazy"></span>
      <span class="type-go">Shiko në 3D ${arrow}</span></a>`).join("");
  }

  // "Objektet" cards: <div class="project-grid" data-projects>(no-JS link)</div>. One card per project with an
  // exterior cover, so a new building is one data.js entry. A building on sale ("status") leads the row.
  for (const grid of document.querySelectorAll("[data-projects]")) {
    grid.innerHTML = L.withCover(M.projects).map((p) => {
      const own = p.id === "objekti-26"; // the one building with its own page; the rest anchor into projektet.html
      return `<a class="project${p.status ? " lead" : ""}" href="${own ? "objekti-26.html" : `projektet.html#${p.id}`}">
      <span class="pic"><img src="${p.cover}-800.jpg" srcset="${p.cover}-800.jpg 800w, ${p.cover}-1600.jpg 1600w" sizes="(max-width: 640px) 100vw, 640px" alt="" loading="lazy"${p.focus ? ` style="object-position: ${p.focus}"` : ""}>${p.status ? `<span class="chip">${p.status}</span>` : ""}</span>
      <h3>${p.name}</h3>
      <p${p.sample && !p.summary ? ' class="sample"' : ""}>${p.summary || p.text}${p.sample && !p.summary ? '<span class="sr-only"> (shembull)</span>' : ""}</p>
      <span class="project-go">${own ? "Eksploro Objektin 26" : "Shiko objektin"} ${arrow}</span></a>`;
    }).join("");
  }

  // The Objektet page: <div data-project-list>(no-JS link)</div>. One section per project in data order, its id the
  // project's id, since the home cards link to projektet.html#<id>. The cover leads; a project without one (only plan
  // graphics so far) shows its plans uncropped. Every image opens in the project's own lightbox group.
  const pic = (p, img, sizes, attrs = "", style = "") => `<a${attrs} href="${img}-1600.jpg" data-lightbox="${p.id}"><img src="${img}-800.jpg" srcset="${img}-800.jpg 800w, ${img}-1600.jpg 1600w" sizes="${sizes}" alt="${p.alts[p.images.indexOf(img)]}" loading="lazy"${style}></a>`;
  for (const list of document.querySelectorAll("[data-project-list]")) {
    list.innerHTML = M.projects.map((p) => {
      const media = p.cover
        ? `${pic(p, p.cover, "(max-width: 980px) 100vw, 800px", ' class="proj-lead"', p.focus ? ` style="object-position: ${p.focus}"` : "")}
        <ul class="proj-strip">${p.images.filter((img) => img !== p.cover).map((img) => `<li>${pic(p, img, "200px")}</li>`).join("")}</ul>`
        : `<ul class="proj-plans">${p.images.map((img) => `<li>${pic(p, img, "(max-width: 640px) 50vw, 200px")}</li>`).join("")}</ul>`;
      return `<section class="proj" id="${p.id}" aria-labelledby="${p.id}-title">
      <div class="proj-text">
        <div class="proj-title"><h2 class="h2" id="${p.id}-title">${p.name}</h2>${p.status ? `<span class="chip">${p.status}</span>` : ""}</div>
        <p${p.sample ? ' class="sample"' : ""}>${p.text}${p.sample ? '<span class="sr-only"> (shembull)</span>' : ""}</p>${p.summary ? `\n        <p>${p.summary}</p>` : ""}
        ${p.cover ? "" : '<p>Këto janë planet 3D të banesave. Fotot e jashtme të objektit vijnë së shpejti.</p>'}
        ${p.id === "objekti-26" ? `<a class="btn btn-green" href="objekti-26.html">Eksploro Objektin 26 ${arrow}</a>` : ""}
      </div>
      <div class="proj-media">${media}</div>
    </section>`;
    }).join("");
  }
})();
