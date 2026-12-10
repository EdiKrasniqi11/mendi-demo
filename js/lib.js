// Pure helpers shared by the pages and tools/check.mjs. Coordinates in cm, areas in m².
window.MENDI_LIB = {
  polygonArea(poly) {
    let a = 0;
    poly.forEach(([x, z], i) => { const [x2, z2] = poly[(i + 1) % poly.length]; a += x * z2 - x2 * z; });
    return Math.abs(a) / 2 / 1e4;
  },

  // Area centroid, so L-shaped rooms get their real middle, not the vertex average.
  centroid(poly) {
    let a = 0, cx = 0, cz = 0;
    poly.forEach(([x, z], i) => {
      const [x2, z2] = poly[(i + 1) % poly.length], k = x * z2 - x2 * z;
      a += k; cx += (x + x2) * k; cz += (z + z2) * k;
    });
    return [cx / (3 * a), cz / (3 * a)];
  },

  bbox(poly) {
    const xs = poly.map((p) => p[0]), zs = poly.map((p) => p[1]);
    return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
  },

  // An axis-aligned wall footprint cut into solid pieces around its openings, along its long axis.
  wallPieces([x0, z0, x1, z1, ops = []], H) {
    const alongX = x1 - x0 >= z1 - z0, end = alongX ? x1 : z1;
    const openings = [...ops].sort((a, b) => a[0] - b[0]), solids = [];
    let at = alongX ? x0 : z0;
    for (const [s, e, sill, head] of openings) {
      if (s > at) solids.push([at, s, 0, H]);
      if (sill > 0) solids.push([s, e, 0, sill]);
      if (head < H) solids.push([s, e, head, H]);
      at = e;
    }
    if (end > at) solids.push([at, end, 0, H]);
    return { alongX, solids, openings };
  },

  parseUnitQuery(search) {
    const q = new URLSearchParams(search), nr = (q.get("nr") || "").padStart(2, "0");
    if (!/^0[5-9]$/.test(nr)) return null;
    return { nr, kati: /^[1-8]$/.test(q.get("kati")) ? Number(q.get("kati")) : null };
  },

  // Real availability from MENDI's Google Sheet, once loadStatuses() has read it; a unit missing from the sheet
  // reads "reserved", so a typo never shows a sold apartment as free.
  live: null,

  // Sample availability: FNV-1a 32-bit over "floor-nr", stable between visits. Change only SEED to reshuffle.
  status(floor, nr) {
    if (this.live) return this.live[`${floor}-${nr}`] || "reserved";
    const SEED = 2166136261;
    let h = SEED;
    for (const c of `${floor}-${nr}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    // FNV's top bits barely move when only the last digit changes, so a whole floor would share one
    // status. Murmur3's fmix32 spreads every input bit over the output.
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    const u = (h >>> 0) / 2 ** 32;
    return u < 0.6 ? "available" : u < 0.85 ? "reserved" : "sold";
  },

  statusLabel: { available: "E lirë", reserved: "E rezervuar", sold: "E shitur" },

  // The sheet published as CSV: Kati, Banesa, Statusi first (more columns may follow). Sheets drops the "0" of "05",
  // and accents or capitals in the status don't matter. Returns { "floor-nr": status }.
  parseStatuses(csv) {
    const words = { "e lire": "available", "e rezervuar": "reserved", "e shitur": "sold" }, out = {};
    for (const line of csv.split(/\r?\n/).slice(1)) {
      const [kati = "", banesa = "", statusi = ""] = line.split(",").map((c) => c.replace(/"/g, "").trim());
      const s = words[statusi.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")];
      if (/^[1-8]$/.test(kati) && /^\d{1,2}$/.test(banesa) && s) out[`${kati}-${banesa.padStart(2, "0")}`] = s;
    }
    return out;
  },

  // Reads the sheet (at most 4 s). On failure it uses this browser's last good copy; with none, the sample stays.
  async loadStatuses(url) {
    if (!url) return;
    try {
      const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(4000) });
      const map = this.parseStatuses(await r.text());
      if (!r.ok || !Object.keys(map).length) throw new Error("sheet");
      this.live = map;
      try { localStorage.setItem("mendi-statuses", JSON.stringify(map)); } catch {}
    } catch {
      try { this.live = JSON.parse(localStorage.getItem("mendi-statuses")); } catch {}
    }
  },

  // Sample free count on a floor: the units with plans (05–09) whose status is "available".
  free(floor) {
    return ["05", "06", "07", "08", "09"].filter((nr) => this.status(floor, nr) === "available").length;
  },

  // Albanian singular for one (R7): "1 banesë e lirë", otherwise "K banesa të lira".
  freeLabel(k) { return k === 1 ? "1 banesë e lirë" : `${k} banesa të lira`; },

  // The explorer's selected floor lives in the hash: "#kati-N", N 1–8; anything else selects nothing.
  floorFromHash(hash) { const m = /^#kati-([1-8])$/.exec(hash); return m ? Number(m[1]) : null; },

  // The apartment page's WhatsApp text; without a floor it drops ", Kati N" (R10).
  whatsappText(nr, kati) {
    return `Përshëndetje, jam i interesuar për Banesën ${nr}${kati ? `, Kati ${kati}` : ""}, në Objektin 26.`;
  },

  // Previous/next apartment with a plan, wrapping round 05–09.
  cycleUnit(nr, step) {
    const all = ["05", "06", "07", "08", "09"];
    return all[(all.indexOf(nr) + step + all.length) % all.length];
  },

  bedrooms(n) { return n === 1 ? "1 dhomë gjumi" : `${n} dhoma gjumi`; },

  // The home page shows a building only once it has an exterior photo or render (R46).
  withCover(projects) { return projects.filter((p) => p.cover); },
};
