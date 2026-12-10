// The 3D apartment: MENDI's traced plan (js/units.js) as a calm cutaway model.
// Classic script with no imports: the page's module loads Three.js r160 from the CDN and passes it in `libs`.
window.MendiScene = (() => {
  const H = 270; // ceiling, cm
  const SLAB = 20; // slab edge under the walls and the balcony, cm
  const FOV = 20; // vertical, degrees: a long lens keeps the model calm and lets the camera see over the far walls
  const TOP = 0.001; // polar angle for "straight above" (0 itself leaves the screen's up undefined)
  // The three-quarter view, radians: turned a little from MENDI's sheet, and steep enough that the balcony slabs behind
  // the far facade (06, 07, 09) and the kitchen runs behind a wall (05, 07) show in the first view.
  const FULL = { polar: 0.22, azimuth: 0.4 };
  const COLOR = { ink: 0x1f2a2e, wall: 0xf5f6f4, fixture: 0xe3e6e4, glass: 0x56616a, green: 0x147c3c }; // the site's ink, mist, hairline, slate, green
  const FIXTURE_H = { kitchen: 90, basin: 85, washer: 85, wc: 40, shower: 4, tub: 55 }; // cm

  // Plan cm → world metres around the unit's middle. x stays right and z stays down the sheet, so a camera at
  // azimuth 0 looking straight down sees MENDI's sheet, not its mirror.
  const world = (unit, x, z) => [(x - unit.size[0] / 2) / 100, (z - unit.size[1] / 2) / 100];
  // A plan polygon as a flat geometry facing up at height y (m). Shape y is minus world z, so turning the shape -90°
  // about x lays it on the plan the right way round. A shape's uvs are its metres, so the textures tile at true size.
  // T is three.js; tools/check.mjs passes a stand-in to test this without WebGL.
  const shape = (T, unit, poly) => new T.Shape(poly.map(([x, z]) => { const [a, b] = world(unit, x, z); return new T.Vector2(a, -b); }));
  const flat = (T, unit, poly, y) => new T.ShapeGeometry(shape(T, unit, poly)).rotateX(-Math.PI / 2).translate(0, y, 0);

  // Camera poses { target, distance, polar, azimuth } in metres and radians. Pure, so tools/check.mjs tests it.
  function views(unit, aspect) {
    const { bbox, centroid } = window.MENDI_LIB;
    const v = (FOV / 2) * Math.PI / 180, half = Math.min(v, Math.atan(Math.tan(v) * aspect));
    const fit = (r) => r / Math.sin(half); // distance at which a sphere of radius r fills the narrower side
    const radius = Math.hypot(unit.size[0] / 200, unit.size[1] / 200, H / 100); // floor middle to a top corner
    const full = { target: [0, 0, 0], distance: fit(radius), ...FULL };
    const rooms = {};
    for (const r of unit.rooms) {
      const [x0, z0, x1, z1] = bbox(r.poly), [x, z] = world(unit, ...centroid(r.poly));
      rooms[r.id] = { // no azimuth: a room keeps the visitor's own turn
        target: [x, 0, z],
        // the room with its neighbours around it, always closer than the full view
        distance: Math.min(0.8 * full.distance, Math.max(radius, fit(0.8 * Math.hypot(x1 - x0, z1 - z0) / 100))),
        // steep enough that the near wall hides at most 40% of the floor across the room's short side
        polar: Math.min(FULL.polar, Math.atan(0.4 * Math.min(x1 - x0, z1 - z0) / H)),
      };
    }
    return { fov: FOV, top: { ...full, polar: TOP, azimuth: 0 }, full, rooms, minDistance: radius, maxDistance: 1.5 * full.distance };
  }

  // Floor textures are drawn, not loaded: browsers refuse local images as WebGL textures on file://.
  // Seeded, so the floors look the same on every visit.
  const rng = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function oak(g, s, rnd) { // 8 planks of 20 cm across a 1.6 m tile, wrapping at the edges
    const rows = 8, h = s / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * h, start = rnd() * s;
      for (let x = start; x < start + s;) {
        const len = Math.min(start + s - x, s * (0.45 + 0.5 * rnd()));
        const strip = (fill, y0, hh, w = len) => { g.fillStyle = fill; for (const o of [0, -s]) g.fillRect(x + o, y0, w, hh); };
        strip(`hsl(${30 + 4 * rnd()}, ${28 + 8 * rnd()}%, ${47 + 5 * rnd()}%)`, y, h);
        for (let i = 0; i < 12; i++) strip(`rgba(92, 58, 30, ${0.03 + 0.06 * rnd()})`, y + rnd() * h, 1 + 2 * rnd());
        strip("rgba(70, 45, 24, 0.45)", y, h, 2); // butt joint
        x += len;
      }
      g.fillStyle = "rgba(70, 45, 24, 0.4)";
      g.fillRect(0, y, s, 2); // long joint
    }
  }

  function terrazzo(g, s, rnd) { // chips on a warm light ground, 1 m tile
    g.fillStyle = "#e7e3db";
    g.fillRect(0, 0, s, s);
    const chips = ["#cfc8bc", "#b3ab9e", "#8f887d", "#6e6962", "#d8cfc0", "#a39a8b"];
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * s, y = rnd() * s, r = 0.7 + 4 * rnd() ** 3;
      g.fillStyle = chips[Math.floor(rnd() * chips.length)];
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) {
        g.beginPath();
        g.arc(x + ox, y + oy, r, 0, 2 * Math.PI);
        g.fill();
      }
    }
  }

  function tiles(g, s, rnd) { // 30 cm balcony tiles, 4 × 4 to a 1.2 m tile
    const n = 4, t = s / n;
    for (let i = 0; i < n * n; i++) {
      g.fillStyle = `hsl(40, 6%, ${77 + 4 * rnd()}%)`;
      g.fillRect((i % n) * t, Math.floor(i / n) * t, t, t);
    }
    g.fillStyle = "#a9a59c";
    for (let i = 0; i < n; i++) { g.fillRect(i * t, 0, 2, s); g.fillRect(0, i * t, s, 2); }
  }

  function create(libs, host, unit, opts = {}) {
    const T = libs.THREE, L = window.MENDI_LIB, P = (x, z) => world(unit, x, z);
    const onRoomFocus = opts.onRoomFocus || (() => {});

    // R29: without WebGL, throw before touching the host; the page shows MENDI's plan instead.
    const canvas = document.createElement("canvas"), attrs = { antialias: true, alpha: true };
    const gl = canvas.getContext("webgl2", attrs) || canvas.getContext("webgl", attrs);
    if (!gl) throw new Error("webgl");

    const renderer = new T.WebGLRenderer({ canvas, context: gl }); // transparent: the page picks the ground
    renderer.setPixelRatio(Math.min(devicePixelRatio, matchMedia("(pointer: coarse)").matches ? 1.5 : 2));
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false; // the sun and the model never move: one shadow pass
    renderer.shadowMap.needsUpdate = true;
    canvas.style.cssText = "display: block; width: 100%; height: 100%";
    const labels = new libs.CSS2DRenderer();
    Object.assign(labels.domElement.style, { position: "absolute", top: "0", left: "0", pointerEvents: "none" });
    host.append(canvas, labels.domElement);

    const scene = new T.Scene(), camera = new T.PerspectiveCamera(FOV, 1, 0.5, 300);
    const pmrem = new T.PMREMGenerator(renderer), room = new libs.RoomEnvironment(renderer);
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();

    scene.add(new T.HemisphereLight(0xffffff, 0xcfc8bb, 0.6));
    // From the camera's side, so the ground shadow falls behind the model and the floors in view stay lit.
    const sun = new T.DirectionalLight(0xffffff, 2.2), reach = Math.hypot(...unit.size) / 200 + 3;
    sun.position.set(6, 18, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 60 });
    sun.shadow.camera.updateProjectionMatrix();
    scene.add(sun);

    const texture = (draw, px, metres) => {
      const c = document.createElement("canvas");
      c.width = c.height = px;
      draw(c.getContext("2d"), px, rng(7));
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.setScalar(1 / metres); // floor uvs are world metres
      t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return t;
    };
    const matte = (o) => new T.MeshStandardMaterial({ roughness: 0.9, envMapIntensity: 0.6, ...o });
    const clear = (color, opacity) => matte({ color, opacity, roughness: 0.08, transparent: true, depthWrite: false });
    const M = {
      wall: matte({ color: COLOR.wall, transparent: true, opacity: 0.4, depthWrite: false }), // Edi: see-through walls with a visible tint; the ink caps keep the plan's outline
      slab: matte({ color: COLOR.wall }),
      cap: new T.MeshBasicMaterial({ color: COLOR.ink, toneMapped: false }), // unlit: exactly MENDI's ink
      frame: matte({ color: COLOR.ink, roughness: 0.6 }),
      fixture: matte({ color: COLOR.fixture }),
      glass: clear(COLOR.glass, 0.35),
      rail: clear(COLOR.ink, 0.55),
      wood: matte({ map: texture(oak, 1024, 1.6), roughness: 0.75 }),
      terrazzo: matte({ map: texture(terrazzo, 512, 1), roughness: 0.6 }),
      tiles: matte({ map: texture(tiles, 512, 1.2), roughness: 0.85 }),
    };

    // A box over a plan footprint [x0, z0, x1, z1] (cm), from y0 to y1 (cm).
    const box = ([x0, z0, x1, z1], y0, y1) => {
      const [ax, az] = P(x0, z0), [bx, bz] = P(x1, z1);
      return new T.BoxGeometry(bx - ax, (y1 - y0) / 100, bz - az).translate((ax + bx) / 2, (y0 + y1) / 200, (az + bz) / 2);
    };
    const rect = ([x0, z0, x1, z1]) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

    // Static geometry, merged into one mesh per material.
    const parts = { wall: [], slab: [], cap: [], frame: [], fixture: [], glass: [], rail: [], wood: [], terrazzo: [], tiles: [] };
    for (const wall of unit.walls) {
      const [x0, z0, x1, z1] = wall, { alongX, solids, openings } = L.wallPieces(wall, H);
      // the footprint from s to e along the wall and from a to b across it (by default the wall's thickness)
      const span = (s, e, a = alongX ? z0 : x0, b = alongX ? z1 : x1) => alongX ? [s, a, e, b] : [a, s, b, e];
      for (const [s, e, y0, y1] of solids) {
        parts.wall.push(box(span(s, e), y0, y1));
        if (y1 === H) parts.cap.push(flat(T, unit, rect(span(s, e)), H / 100 + 0.002)); // cut tops in flat ink, like MENDI's drawn walls
      }
      parts.wall.push(box(wall, -SLAB, 0)); // the slab edge below
      for (const [s, e, sill, head, kind] of openings) {
        if (kind === "door") continue; // doorways stay open
        const [a, b] = alongX ? [z0, z1] : [x0, x1], mid = (a + b) / 2, depth = Math.min(8, b - a) / 2, F = 6;
        const bar = (s1, e1, y0, y1) => box(span(s1, e1, mid - depth, mid + depth), y0, y1);
        parts.frame.push(bar(s, s + F, sill, head), bar(e - F, e, sill, head), bar(s, e, sill, sill + F), bar(s, e, head - F, head));
        if (e - s > 120) parts.frame.push(bar((s + e - F) / 2, (s + e + F) / 2, sill, head)); // a mullion in wide ones
        parts.glass.push(box(span(s + F, e - F, mid - 0.5, mid + 0.5), sill + F, head - F));
      }
    }
    for (const [x0, z0, x1, z1] of unit.balcony.rail) { // dark glass, 1 m high, with a slim dark top
      const strip = (t) => z0 === z1 ? [x0, z0 - t, x1, z0 + t] : [x0 - t, z0, x0 + t, z1];
      parts.rail.push(box(strip(1), 0, 96));
      parts.frame.push(box(strip(2.5), 96, 100));
    }
    for (const [kind, ...f] of unit.fixtures) parts.fixture.push(box(f, 0, FIXTURE_H[kind]));
    for (const r of unit.rooms) parts[r.floor].push(flat(T, unit, r.poly, 0));
    const balcony = unit.rooms.find((r) => r.id === "ballkoni"); // R4: the slab follows the room's outline
    parts.slab.push(new T.ExtrudeGeometry(shape(T, unit, balcony.poly), { depth: SLAB / 100, bevelEnabled: false })
      .rotateX(-Math.PI / 2).translate(0, -SLAB / 100 - 0.002, 0));
    for (const [k, geos] of Object.entries(parts)) {
      if (!geos.length) continue;
      const mesh = new T.Mesh(libs.mergeGeometries(geos), M[k]);
      geos.forEach((g) => g.dispose());
      mesh.castShadow = !M[k].transparent;
      mesh.receiveShadow = true;
      scene.add(mesh);
    }

    const ground = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.08 }));
    ground.position.y = -SLAB / 100 - 0.004;
    ground.receiveShadow = true;
    scene.add(ground);

    // The focused room's floor tint: one overlay, so the floors stay merged.
    const tint = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({
      color: COLOR.green, transparent: true, opacity: 0.4, depthWrite: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    }));
    tint.visible = false;
    tint.renderOrder = -1; // under the window glass
    scene.add(tint);
    const setTint = (r) => {
      tint.visible = !!r;
      if (r) { tint.geometry.dispose(); tint.geometry = flat(T, unit, r.poly, 0.003); }
    };

    const tags = unit.rooms.map((r) => {
      const el = document.createElement("button"), name = document.createElement("span"), area = document.createElement("span");
      el.type = "button";
      el.className = "room-label";
      el.dataset.room = r.id;
      el.style.pointerEvents = "auto";
      name.textContent = r.name;
      area.textContent = `${r.area.toFixed(2)} m²`;
      el.append(name, " ", area);
      el.addEventListener("click", () => focusRoom(r.id));
      const tag = new libs.CSS2DObject(el), [x, z] = P(...L.centroid(r.poly));
      tag.position.set(x, 1.2, z);
      tag.userData = { id: r.id, area: r.area };
      scene.add(tag);
      return tag;
    });

    // ponytail: the zoom limits keep the camera off the target, not out of the walls, so after a room focus a low drag
    // can reach inside the model. Clamp the camera outside the unit's box if visitors run into it.
    const controls = new libs.OrbitControls(camera, canvas);
    Object.assign(controls, { enablePan: false, maxPolarAngle: 1.3, enableDamping: !opts.reducedMotion, dampingFactor: 0.08 });

    // Render on demand: a frame only while the camera moves (a glide, a drag, damping).
    let raf = 0, tween = null, live = true, focused = null;
    const render = () => { if (live && !raf) raf = requestAnimationFrame(frame); };
    controls.addEventListener("change", render);
    controls.addEventListener("start", () => { tween = null; }); // a drag or a wheel takes over from a glide

    function frame(now) {
      raf = 0;
      if (tween) step(now);
      controls.update();
      renderer.render(scene, camera);
      labels.render(scene, camera);
      declutter();
    }

    // R51: a label that would touch a bigger room's label hides until its room is focused; the focused one always shows
    function declutter() {
      const kept = [], order = [...tags].sort((a, b) =>
        (b.userData.id === focused) - (a.userData.id === focused) || b.userData.area - a.userData.area);
      for (const t of order) {
        const el = t.element;
        el.classList.toggle("is-on", t.userData.id === focused);
        el.classList.remove("is-crowded");
        if (!t.visible || el.style.display === "none") continue;
        const r = el.getBoundingClientRect(), gap = 4;
        if (kept.some((k) => r.left < k.right + gap && k.left < r.right + gap && r.top < k.bottom + gap && k.top < r.bottom + gap)) el.classList.add("is-crowded");
        else kept.push(r);
      }
    }

    const sph = new T.Spherical(), off = new T.Vector3();
    const pose = (p) => { // { target, distance, polar, azimuth }
      controls.target.fromArray(p.target);
      camera.position.setFromSphericalCoords(p.distance, p.polar, p.azimuth).add(controls.target);
    };
    function glide(to, ms) {
      sph.setFromVector3(off.subVectors(camera.position, controls.target));
      const from = { target: controls.target.toArray(), distance: sph.radius, polar: sph.phi, azimuth: sph.theta };
      const turn = (to.azimuth ?? from.azimuth) - from.azimuth; // go the short way round
      tween = { from, to: { ...to, azimuth: from.azimuth + Math.atan2(Math.sin(turn), Math.cos(turn)) }, t0: performance.now(), ms: opts.reducedMotion ? 0 : ms };
      render();
    }
    function step(now) {
      const { from, to, t0, ms } = tween, k = ms ? Math.min(1, Math.max(0, (now - t0) / ms)) : 1;
      const e = k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2, mix = (a, b) => a + (b - a) * e; // ease in-out
      pose({ target: from.target.map((v, i) => mix(v, to.target[i])), distance: mix(from.distance, to.distance), polar: mix(from.polar, to.polar), azimuth: mix(from.azimuth, to.azimuth) });
      if (k < 1) render();
      else tween = null;
    }

    // A resize refits the full view (a glide to it gets the new distance). A focused room keeps the visitor's pose.
    function resize() {
      const w = host.clientWidth || 1, h = host.clientHeight || 1;
      renderer.setSize(w, h, false);
      labels.setSize(w, h);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const v = views(unit, camera.aspect);
      controls.minDistance = v.minDistance;
      controls.maxDistance = v.maxDistance;
      if (!focused) { if (tween) tween.to.distance = v.full.distance; else pose(v.full); }
      render();
    }
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    // The intro: straight above, as on MENDI's sheet, then round to the three-quarter view.
    const start = views(unit, camera.aspect);
    pose(start.top);
    glide(start.full, 2200);

    function focusRoom(id) {
      const r = unit.rooms.find((room) => room.id === id);
      if (!live || !r) return;
      focused = id;
      glide(views(unit, camera.aspect).rooms[id], 1200);
      setTint(r);
      onRoomFocus(id);
    }

    return {
      focusRoom,
      reset() {
        if (!live) return;
        focused = null;
        glide(views(unit, camera.aspect).full, 1200);
        setTint(null);
        onRoomFocus(null);
      },
      // a light preview of a room's floor tint, without moving the camera; null returns to the focused room's tint
      highlight(id) {
        if (!live) return;
        setTint(unit.rooms.find((room) => room.id === (id ?? focused)) || null);
        render();
      },
      setLabels(visible) {
        if (!live) return;
        tags.forEach((t) => { t.visible = visible; });
        render();
      },
      dispose() { // calls after this one do nothing
        if (!live) return;
        live = false;
        cancelAnimationFrame(raf);
        ro.disconnect();
        controls.dispose();
        scene.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
        env.dispose();
        renderer.dispose();
        renderer.forceContextLoss(); // after dispose(), so three logs nothing
        canvas.remove();
        labels.domElement.remove();
      },
    };
  }

  return { create, views, flat }; // views and flat are pure: tools/check.mjs tests them
})();
