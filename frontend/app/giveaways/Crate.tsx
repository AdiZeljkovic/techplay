"use client";
import { useEffect, useRef, useState, type RefObject } from "react";

/* Worn metal, drawn on the spot: the scratches catch the light, so the crate stops looking like plastic */
function wear(T: typeof import("three")) {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const g = c.getContext("2d")!; g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) { const v = 90 + Math.random() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  for (let i = 0; i < 150; i++) { const x = Math.random() * 512, y = Math.random() * 512, a = Math.random() * 6.3, l = 12 + Math.random() * 90, v = 150 + Math.random() * 105 | 0; g.strokeStyle = `rgba(${v},${v},${v},${.14 + Math.random() * .3})`; g.lineWidth = .5 + Math.random(); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1.4, 1.4); return t;
}

/* The portal's loot crate as a real object. It turns under the pointer, strains when held, unlocks, and its lid opens on a hinge.
   three.js loads only here, and a device without WebGL gets the portal's picture. */
export function Crate({ charge, open, full, prize, name = "" }: { charge: RefObject<number>; open: boolean; full: boolean; prize?: string; name?: string }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const live = useRef({ open, full }); live.current = { open, full };
  const [bad, setBad] = useState(false);
  useEffect(() => {
    let stop = () => {}, gone = false;
    (async () => {
      const [T, { RoundedBoxGeometry: RB }, { RoomEnvironment }, { EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all([import("three"), import("three/examples/jsm/geometries/RoundedBoxGeometry.js"), import("three/examples/jsm/environments/RoomEnvironment.js"), import("three/examples/jsm/postprocessing/EffectComposer.js"), import("three/examples/jsm/postprocessing/RenderPass.js"), import("three/examples/jsm/postprocessing/UnrealBloomPass.js"), import("three/examples/jsm/postprocessing/OutputPass.js")]);
      if (gone || !cv.current || !box.current) return;
      const canvas = cv.current, wrap = box.current;
      let r: InstanceType<typeof T.WebGLRenderer>;
      try { r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { setBad(true); return; }
      const px = Math.min(devicePixelRatio, 1.75);
      r.setPixelRatio(px); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.12;
      r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
      const scene = new T.Scene(), pm = new T.PMREMGenerator(r);
      scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .7;

      /* The room behind it, lit from where the crate stands */
      const paint = (cx: number) => { const c = document.createElement("canvas"); c.width = 1024; c.height = 576; const g = c.getContext("2d")!, q = g.createRadialGradient(cx * 1024, 220, 40, cx * 1024, 240, 660); q.addColorStop(0, "#7A1A30"); q.addColorStop(.42, "#330F1B"); q.addColorStop(1, "#0D0B12"); g.fillStyle = q; g.fillRect(0, 0, 1024, 576); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };

      const cam = new T.PerspectiveCamera(26, 1, .1, 60);
      const scratch = wear(T);
      const steel = new T.MeshStandardMaterial({ color: 0x3a3944, metalness: 1, roughness: .9, roughnessMap: scratch, bumpMap: scratch, bumpScale: .4 });
      const coal = new T.MeshStandardMaterial({ color: 0x0c0b10, metalness: .7, roughness: .55 });
      const red = new T.MeshStandardMaterial({ color: 0xa30c27, metalness: .85, roughness: .8, roughnessMap: scratch, bumpMap: scratch, bumpScale: .25 });
      const deep = new T.MeshStandardMaterial({ color: 0x5e0717, metalness: .85, roughness: .6, roughnessMap: scratch });
      const seam = new T.MeshBasicMaterial({ color: 0xff2e5a, transparent: true, opacity: .2, toneMapped: false });
      const add = (p: any, m: any, w: number, h: number, d: number, x: number, y: number, z: number, rad = .03) => { const o = new T.Mesh(new RB(w, h, d, 3, Math.min(rad, w / 2.1, h / 2.1, d / 2.1)), m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; p.add(o); return o; };

      const crate = new T.Group(); scene.add(crate);
      const W = 2.5, D = 2, H = 1.34, LH = .6, hw = W / 2, hd = D / 2;
      /* Hollow body, so there is really something to look into */
      add(crate, red, W, H, .12, 0, H / 2, hd - .06); add(crate, red, W, H, .12, 0, H / 2, -hd + .06);
      add(crate, red, .12, H, D, hw - .06, H / 2, 0); add(crate, red, .12, H, D, -hw + .06, H / 2, 0);
      add(crate, coal, W - .1, .1, D - .1, 0, .08, 0);
      const liner = new T.Mesh(new T.BoxGeometry(W - .3, H - .14, D - .3), new T.MeshStandardMaterial({ color: 0x1a1014, metalness: .3, roughness: .8, side: T.BackSide })); liner.position.y = H / 2 + .02; crate.add(liner);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        add(crate, steel, .34, H, .34, sx * (hw - .1), H / 2, sz * (hd - .1), .05);
        add(crate, steel, .52, .3, .52, sx * (hw - .14), .15, sz * (hd - .14), .06);
        add(crate, coal, .2, .2, .04, sx * (hw - .1), H * .55, sz * (hd + .08), .02);
      }
      for (const sz of [-1, 1]) { add(crate, steel, W - .4, .15, .1, 0, .1, sz * (hd + .01)); add(crate, steel, W - .4, .13, .1, 0, H - .08, sz * (hd + .01)); }
      for (const sx of [-1, 1]) { add(crate, steel, .1, .15, D - .4, sx * (hw + .01), .1, 0); add(crate, steel, .1, .13, D - .4, sx * (hw + .01), H - .08, 0); add(crate, steel, .12, .16, .86, sx * (hw + .06), H * .55, 0, .06); add(crate, coal, .05, .46, 1.04, sx * (hw + .015), H * .55, 0, .02); }
      add(crate, deep, 1.34, .78, .05, 0, H * .5, hd + .015, .02);
      add(crate, steel, .1, .78, .08, -.58, H * .5, hd + .03); add(crate, steel, .1, .78, .08, .58, H * .5, hd + .03);
      /* The lock swings down on its own hinge before the lid can move */
      const lock = new T.Group(); lock.position.set(0, H - .58, hd + .06); crate.add(lock);
      add(lock, steel, .56, .56, .14, 0, .28, 0, .05);
      const gem = new T.Mesh(new T.OctahedronGeometry(.15, 0), new T.MeshStandardMaterial({ color: 0xff1f4b, emissive: 0xd8123c, emissiveIntensity: .8, metalness: .4, roughness: .2, flatShading: true })); gem.scale.set(1, 1, .5); gem.position.set(0, .28, .09); lock.add(gem);
      const bolt = new T.SphereGeometry(.042, 12, 8), rivet = (p: any, x: number, y: number, z: number, ax: "x" | "y" | "z") => { const o = new T.Mesh(bolt, steel); o.position.set(x, y, z); o.scale.set(ax === "x" ? .5 : 1, ax === "y" ? .5 : 1, ax === "z" ? .5 : 1); p.add(o); };
      for (let x = -.95; x <= .96; x += .38) { rivet(crate, x, .1, hd + .07, "z"); rivet(crate, x, H - .08, hd + .07, "z"); }
      for (let z = -.6; z <= .61; z += .3) { rivet(crate, hw + .07, .1, z, "x"); rivet(crate, hw + .07, H - .08, z, "x"); }
      for (const sx of [-1, 1]) for (const y of [.42, .7, .98]) rivet(crate, sx * (hw - .1), y, hd + .08, "z");
      const line = (w: number, d: number, x: number, z: number) => { const o = new T.Mesh(new T.BoxGeometry(w, .025, d), seam); o.position.set(x, H + .004, z); crate.add(o); };
      line(W - .12, .03, 0, hd + .04); line(W - .12, .03, 0, -hd - .04); line(.03, D - .12, hw + .04, 0); line(.03, D - .12, -hw - .04, 0);

      /* The lid, hinged on the back edge */
      const lid = new T.Group(); lid.position.set(0, H + .012, -hd); crate.add(lid);
      const lz = hd;
      add(lid, red, W + .02, LH, D + .02, 0, LH / 2, lz, .07);
      add(lid, coal, W - .3, .03, D - .3, 0, .005, lz, .01);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(lid, steel, .54, LH + .1, .54, sx * (hw - .14), LH / 2 + .03, lz + sz * (hd - .14), .07);
      for (const sz of [-1, 1]) add(lid, steel, W - .6, .16, .2, 0, LH - .02, lz + sz * (hd - .02), .05);
      for (const sx of [-1, 1]) add(lid, steel, .2, .16, D - .6, sx * (hw - .02), LH - .02, lz, .05);
      add(lid, steel, 1.32, .08, 1.32, 0, LH + .03, lz, .03);
      add(lid, coal, 1.16, .05, 1.16, 0, LH + .06, lz, .02);
      for (let x = -.84; x <= .85; x += .42) { rivet(lid, x, LH + .065, lz + hd - .02, "y"); rivet(lid, x, LH + .065, lz - hd + .02, "y"); }
      for (let z = -.5; z <= .51; z += .25) { rivet(lid, hw - .02, LH + .065, lz + z, "y"); rivet(lid, -hw + .02, LH + .065, lz + z, "y"); }
      const word = new T.Mesh(new T.PlaneGeometry(1.5, .25), new T.MeshStandardMaterial({ transparent: true, metalness: .5, roughness: .4 })); word.position.set(0, LH / 2 - .03, lz + hd + .016); lid.add(word);
      const logo = new T.Mesh(new T.PlaneGeometry(.9, .9), new T.MeshStandardMaterial({ transparent: true, emissive: 0xff1f4b, emissiveIntensity: .55, metalness: .4, roughness: .3 }));
      logo.rotation.x = -Math.PI / 2; logo.position.set(0, LH + .09, lz); lid.add(logo);

      /* What rises out: the prize, a ticket with its name when there is no picture of it, or one holding the place for the next */
      const face = new T.MeshBasicMaterial({ color: 0xd8d8d8, toneMapped: false });
      const card = new T.Mesh(new T.BoxGeometry(1.92, 1.08, .03), [steel, steel, steel, steel, face, steel]); card.visible = false; crate.add(card);
      const ticket = (pic?: HTMLImageElement) => {
        const c = document.createElement("canvas"); c.width = 768; c.height = 432; const g = c.getContext("2d")!, f = getComputedStyle(document.documentElement).getPropertyValue("--head") || "sans-serif";
        g.fillStyle = "#15121B"; g.fillRect(0, 0, 768, 432); g.fillStyle = "#DC143C"; g.fillRect(0, 0, 768, 10); g.fillRect(0, 422, 768, 10);
        if (pic) g.drawImage(pic, 0, 0, pic.height * 1.04, pic.height, 56, 62, 66, 62);
        g.fillStyle = "#fff"; g.font = `600 104px ${f}`; g.fillText(full ? "The prize" : "Reserved", 52, 262); g.font = `500 46px ${f}`; g.fillStyle = "#F2F0F4"; g.fillText(full ? name : "for the next giveaway", 56, 336, 660);
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; face.map = t; face.needsUpdate = true;
      };
      const pic = new Image(); pic.onload = () => {
        const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!, s = pic.height;
        g.drawImage(pic, 0, 0, s * 1.04, s, 14, 20, 228, 216 * (1 / 1.04));
        const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
        const m = logo.material; m.map = t; m.emissiveMap = t; m.needsUpdate = true;
        const wt = new T.Texture(pic); wt.colorSpace = T.SRGBColorSpace; wt.anisotropy = 8; wt.needsUpdate = true; word.material.map = wt; word.material.needsUpdate = true;
        if (!prize) ticket(pic);
      }; pic.src = "/brand/logo.png";
      /* A canvas can only wear a picture from this origin, so ours comes through the site */
      if (prize) new T.TextureLoader().setCrossOrigin("anonymous").load(/^https:\/\/api-beta\.techplay\.gg\//.test(prize) ? `/api/img?u=${encodeURIComponent(prize)}` : prize, (t) => { t.colorSpace = T.SRGBColorSpace; face.map = t; face.needsUpdate = true; }, undefined, () => ticket());

      /* The stage */
      const base = new T.Mesh(new T.CylinderGeometry(2.3, 2.42, .16, 96), new T.MeshStandardMaterial({ color: 0x17161d, metalness: .95, roughness: .5, roughnessMap: scratch })); base.position.y = -.08; base.receiveShadow = true; scene.add(base);
      const ring = new T.Mesh(new T.TorusGeometry(2.3, .012, 8, 128), seam); ring.rotation.x = Math.PI / 2; scene.add(ring);
      const floor = new T.Mesh(new T.CircleGeometry(16, 48), new T.ShadowMaterial({ opacity: .55 })); floor.rotation.x = -Math.PI / 2; floor.position.y = -.16; floor.receiveShadow = true; scene.add(floor);

      const key = new T.SpotLight(0xffffff, 200, 22, .5, .7, 1.6); key.position.set(-4, 7.4, 5); key.target.position.set(0, .8, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .03; scene.add(key, key.target);
      const rim = new T.SpotLight(0xff2e5a, 230, 20, .7, .8, 1.5); rim.position.set(4.6, 3.6, -4.4); rim.target.position.set(0, .9, 0); scene.add(rim, rim.target);
      const rim2 = new T.SpotLight(0x8f9bff, 42, 20, .7, .8, 1.5); rim2.position.set(-5, 2.6, -3.4); rim2.target.position.set(0, .9, 0); scene.add(rim2, rim2.target);
      const fill = new T.DirectionalLight(0xffffff, .34); fill.position.set(2, 3, 7); scene.add(fill);
      const core = new T.PointLight(0xff3b63, 0, 7, 1.7); core.position.set(0, H - .1, 0); crate.add(core);

      const strip = document.createElement("canvas"); strip.width = 4; strip.height = 128; { const g = strip.getContext("2d")!, q = g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, "#000"); q.addColorStop(.72, "#777"); q.addColorStop(1, "#fff"); g.fillStyle = q; g.fillRect(0, 0, 4, 128); }
      const fade = new T.CanvasTexture(strip);
      const beam = new T.Mesh(new T.CylinderGeometry(1.3, .8, 3.6, 48, 1, true), new T.MeshBasicMaterial({ color: 0xff3b63, alphaMap: fade, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); beam.position.y = H + 1.8; crate.add(beam);
      /* Shafts of light from above, turning slowly */
      const down_ = fade.clone(); down_.center.set(.5, .5); down_.rotation = Math.PI;
      const shaftMat = new T.MeshBasicMaterial({ color: 0xff8aa0, alphaMap: down_, transparent: true, opacity: .05, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false });
      const shafts = [[-1.6, .16], [1.2, -.12], [.1, .05]].map(([x, tilt]) => { const m = new T.Mesh(new T.CylinderGeometry(.5, 1.5, 10, 32, 1, true), shaftMat); m.position.set(x, 5.2, -1.4); m.rotation.z = tilt; scene.add(m); return m; });

      const round = document.createElement("canvas"); round.width = round.height = 128; { const g = round.getContext("2d")!, q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,.9)"); q.addColorStop(.4, "rgba(255,255,255,.3)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }
      const soft = new T.CanvasTexture(round);
      /* Dust that is always in the air, sparks when it opens, smoke that rolls out from under the lid */
      const NM = 170, mp = new Float32Array(NM * 3); for (let i = 0; i < NM; i++) { mp[i * 3] = (Math.random() - .5) * 13; mp[i * 3 + 1] = Math.random() * 7; mp[i * 3 + 2] = (Math.random() - .5) * 9; }
      const motes = new T.BufferGeometry(); motes.setAttribute("position", new T.BufferAttribute(mp, 3));
      scene.add(new T.Points(motes, new T.PointsMaterial({ color: 0xffb3c0, map: soft, size: .07, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })));
      const COUNT = 180, pos = new Float32Array(COUNT * 3), vel: number[][] = []; for (let i = 0; i < COUNT; i++) vel.push([0, 0, 0]);
      const dust = new T.BufferGeometry(); dust.setAttribute("position", new T.BufferAttribute(pos, 3));
      const sparks = new T.Points(dust, new T.PointsMaterial({ color: 0xff7f96, map: soft, size: .09, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false })); crate.add(sparks);
      const puffs = Array.from({ length: 18 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: soft, color: 0xc23a54, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; crate.add(s); return { s, a: Math.random() * 6.3, v: .5 + Math.random() * .9, life: 0 }; });

      const composer = new EffectComposer(r, new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }));
      composer.addPass(new RenderPass(scene, cam));
      const bloom = new UnrealBloomPass(new T.Vector2(256, 256), .38, .7, .92); composer.addPass(bloom);
      composer.addPass(new OutputPass());

      const t0 = performance.now();
      let prev = t0, px_ = 0, py = 0, tx = 0, ty = 0, drag = 0, spin = 0, down = false, lastX = 0, o = 0, was = false, burst = 0, kick = 0, run = true, raf = 0, lastLid = 0;
      const size = () => {
        const w = wrap.clientWidth, h = wrap.clientHeight, wide = w / h > 1.25;
        r.setSize(w, h, false); composer.setPixelRatio(px); composer.setSize(w, h);
        cam.aspect = w / h; cam.fov = w / h < 1 ? 34 : 26;
        if (wide) cam.setViewOffset(w, h, -w * .17, 0, w, h); else cam.clearViewOffset();
        cam.updateProjectionMatrix();
        (scene.background as any)?.dispose?.(); scene.background = paint(wide ? .67 : .5);
      };
      const ro = new ResizeObserver(size); ro.observe(wrap); size();
      const io = new IntersectionObserver(([e]) => { run = e.isIntersecting; if (run) { prev = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); } }); io.observe(wrap);
      const move = (e: PointerEvent) => { tx = e.clientX / innerWidth - .5; ty = e.clientY / innerHeight - .5; if (down) { spin += (e.clientX - lastX) * .012; lastX = e.clientX; } };
      const press = (e: PointerEvent) => { down = true; lastX = e.clientX; canvas.setPointerCapture(e.pointerId); };
      const lift = () => { down = false; };
      addEventListener("pointermove", move, { passive: true }); canvas.addEventListener("pointerdown", press); canvas.addEventListener("pointerup", lift); canvas.addEventListener("pointercancel", lift);
      const back = (x: number) => { const c = 1.4; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
      const part = (a: number, b: number) => Math.max(0, Math.min(1, (o - a) / (b - a)));

      function frame(now: number) {
        if (!run) return;
        const dt = Math.min(.1, (now - prev) / 1000), t = (now - t0) / 1000; prev = now;
        const c = charge.current ?? 0, s = live.current;
        px_ += (tx - px_) * .06; py += (ty - py) * .06; drag += (spin - drag) * .12;
        crate.rotation.y = -.52 + px_ * .55 + Math.sin(t * .45) * .05 + drag;
        crate.rotation.x = py * .08;
        const shake = c * c * .03 + kick * .05; crate.position.x = Math.sin(t * 71) * shake; crate.position.z = Math.cos(t * 83) * shake; crate.position.y = Math.abs(Math.sin(t * 47)) * shake * .7;
        kick = Math.max(0, kick - dt * 2.6);

        if (s.open && !was) { burst = 0; for (const p of puffs) p.life = 0; }
        was = s.open;
        o = s.open ? Math.min(1, o + dt / 1.7) : Math.max(0, o - dt / .55);

        /* First the lock lets go, then the lid, then whatever is inside */
        const un = part(0, .2), up = part(.16, .8), rise = part(.5, 1);
        lock.rotation.x = un * 1.25;
        const lidNow = back(up);
        if (s.open && lastLid === 0 && lidNow > 0) { kick = 1; burst = 1; for (let i = 0; i < COUNT; i++) { const a = Math.random() * 6.28, q = Math.random() * .8; pos[i * 3] = Math.cos(a) * q; pos[i * 3 + 1] = H; pos[i * 3 + 2] = Math.sin(a) * q * .8; vel[i] = [Math.cos(a) * (.3 + Math.random()), 2 + Math.random() * 3.4, Math.sin(a) * (.3 + Math.random())]; } for (const p of puffs) { p.life = 1; p.s.visible = true; p.s.position.set(Math.cos(p.a) * 1.1, H + .05, Math.sin(p.a) * .9); p.s.scale.setScalar(.5); } }
        lastLid = lidNow;
        lid.rotation.x = -lidNow * 1.78 - c * .035 + (up === 0 ? Math.sin(t * 61) * c * c * .012 : 0);
        cam.position.set(0, 4.3 + up * .5, 10.6 + up * 3); cam.lookAt(0, .88 + up * .62, 0);
        card.visible = rise > 0;
        if (card.visible) { const e = 1 - (1 - rise) ** 3; card.position.set(0, H - .5 + e * 2.05 + Math.sin(t * 1.3) * .03, .1); card.rotation.set(-.1, Math.sin(t * .7) * .1 + .46, Math.sin(t * .9) * .015); }

        burst = Math.max(0, burst - dt * .5);
        const stay = s.full ? .85 : .24, glow = up > 0 ? Math.max(stay * up, burst) : c * .55;
        const heat = 1 + c * 4 + burst * 3; seam.color.setRGB(heat, .18 * heat, .35 * heat);
        seam.opacity = up > 0 ? .4 : .22 + c * .78;
        core.intensity = glow * 44;
        bloom.strength = .38 + c * .35 + burst * .9;
        (beam.material as any).opacity = (up > 0 ? Math.max(stay * .3, burst * .6) : 0) * up;
        gem.rotation.z += dt * (.3 + c * 9); (gem.material as any).emissiveIntensity = (.8 + c * 5 + Math.sin(t * 2) * .15) * (1 - un * .8);
        shaftMat.opacity = .05 + glow * .05; shafts.forEach((m, i) => { m.rotation.y = t * .05 * (i + 1); });
        const mpos = motes.attributes.position; for (let i = 0; i < NM; i++) { let y = mp[i * 3 + 1] + dt * (.1 + (i % 7) * .02 + burst * .9); if (y > 7) y = 0; mp[i * 3 + 1] = y; mp[i * 3] += Math.sin(t * .3 + i) * dt * .04; } mpos.needsUpdate = true;
        if (burst > 0) { for (let i = 0; i < COUNT; i++) { const v = vel[i]; pos[i * 3] += v[0] * dt; pos[i * 3 + 1] += v[1] * dt; pos[i * 3 + 2] += v[2] * dt; v[1] -= 2.4 * dt; } dust.attributes.position.needsUpdate = true; }
        (sparks.material as any).opacity = Math.min(1, burst * 1.6);
        for (const p of puffs) { if (p.life <= 0) { p.s.visible = false; continue; } p.life -= dt * .42; p.s.position.x += Math.cos(p.a) * p.v * dt; p.s.position.z += Math.sin(p.a) * p.v * dt; p.s.position.y += dt * .12 - (1 - p.life) * dt * .3; p.s.scale.setScalar(.5 + (1 - p.life) * 2.6); p.s.material.opacity = p.life * .26; }

        composer.render(dt);
        canvas.dataset.ready = "1"; canvas.dataset.lid = up.toFixed(2);
        raf = requestAnimationFrame(frame);
      }
      raf = requestAnimationFrame(frame);
      stop = () => { cancelAnimationFrame(raf); run = false; ro.disconnect(); io.disconnect(); removeEventListener("pointermove", move); pm.dispose(); composer.dispose(); r.dispose(); };
    })().catch(() => setBad(true));
    return () => { gone = true; stop(); };
  }, [charge, prize, full, name]);
  return <div className="cr" ref={box} aria-hidden="true">{bad ? <img className="cr__f" src="/community/loot.webp" alt="" /> : <canvas ref={cv} />}</div>;
}
