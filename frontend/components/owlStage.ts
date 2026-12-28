"use client";
import { rankColor, rankModel } from "@/lib/ranks";

/* One 3D stage for Buffy, shared by the inspector on the profile (Owl3D) and the rank-up screen (RankUp).
   three.js and the web-sized model (about 750 KB, scripts/blender/buffy/owl_web.py) load only when a stage mounts.
   intro: the owl drops in spinning, lands with a squash, a shockwave ring and sparks in the era colour, then can be turned. */
export type OwlStageOpts = {
  intro?: boolean;
  distance?: number;
  lift?: number; // how far up the frame the owl sits, as a share of the height (view offset), so text can stand under it
  zoom?: boolean;
  onReady?: () => void;
  onLanded?: () => void;
  onFail?: () => void;
};

const easeIn = (t: number) => t * t * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export function mountOwl(host: HTMLElement, name: string, o: OwlStageOpts = {}): () => void {
  let gone = false, raf = 0, cleanup = () => {};
  (async () => {
    const [T, { GLTFLoader }, { DRACOLoader }, { OrbitControls }, { RoomEnvironment }] = await Promise.all([
      import("three"), import("three/examples/jsm/loaders/GLTFLoader.js"), import("three/examples/jsm/loaders/DRACOLoader.js"),
      import("three/examples/jsm/controls/OrbitControls.js"), import("three/examples/jsm/environments/RoomEnvironment.js"),
    ]);
    if (gone) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, intro = !!o.intro && !still;
    const color = new T.Color(rankColor(name));
    let renderer: import("three").WebGLRenderer;
    try { renderer = new T.WebGLRenderer({ antialias: true, alpha: true }); } catch { o.onFail?.(); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    host.appendChild(renderer.domElement);
    const scene = new T.Scene(), pmrem = new T.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture;
    const dist = o.distance ?? 4.7;
    const camera = new T.PerspectiveCamera(30, 1, .1, 60); camera.position.set(.19 * dist, 1 + .065 * dist, .98 * dist);
    const key = new T.DirectionalLight(0xfff2e6, 1.6); key.position.set(-2.5, 3.5, 4); scene.add(key);
    const rim = new T.DirectionalLight(color, 3.2); rim.position.set(1, 2.5, -4); scene.add(rim);
    const rim2 = new T.DirectionalLight(color, 1.6); rim2.position.set(-3.5, 1, -2); scene.add(rim2);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1, 0); controls.enablePan = false; controls.enableDamping = true; controls.enableZoom = o.zoom ?? true;
    controls.minDistance = 2.6; controls.maxDistance = Math.max(8, dist + 2); controls.minPolarAngle = .35; controls.maxPolarAngle = 1.75;
    controls.autoRotateSpeed = .8; controls.enabled = !intro;
    let touched = false; controls.addEventListener("start", () => { touched = true; controls.autoRotate = false; });
    let spin = 0;
    const startSpin = (ms: number) => { if (!still) spin = window.setTimeout(() => { if (!touched) controls.autoRotate = true; }, ms); };
    const fit = () => {
      const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
      renderer.setSize(w, h, false); camera.aspect = w / h;
      if (o.lift) camera.setViewOffset(w, h, 0, o.lift * h, w, h); else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    };
    const ro = new ResizeObserver(fit); ro.observe(host); fit();

    /* The stage under the owl: a soft glow, the shockwave ring, and sparks */
    const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(.4, "rgba(255,255,255,.35)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
    const glow = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), new T.MeshBasicMaterial({ map: glowTex, color, transparent: true, opacity: intro ? 0 : .5, blending: T.AdditiveBlending, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = .005; scene.add(glow);
    const ring = new T.Mesh(new T.RingGeometry(.92, 1, 96), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = .01; scene.add(ring);
    const N = 90, pos = new Float32Array(N * 3), vel = new Float32Array(N * 3);
    const sparkGeo = new T.BufferGeometry(); sparkGeo.setAttribute("position", new T.BufferAttribute(pos, 3));
    const sparkMat = new T.PointsMaterial({ color, size: .055, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false });
    const sparks = new T.Points(sparkGeo, sparkMat); scene.add(sparks);
    const burst = () => { for (let i = 0; i < N; i++) { const a = Math.random() * Math.PI * 2, s = .9 + Math.random() * 2.2; pos.set([Math.cos(a) * .45, .05 + Math.random() * .3, Math.sin(a) * .45], i * 3); vel.set([Math.cos(a) * s, 1.2 + Math.random() * 2.6, Math.sin(a) * s], i * 3); } sparkGeo.attributes.position.needsUpdate = true; };

    const rig = new T.Group(); scene.add(rig);
    const draco = new DRACOLoader(); draco.setDecoderPath("/draco/");
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    let t0 = 0; // when the drop starts
    const WAIT = 380, FALL = 720, SETTLE = 900, H0 = 6.5, TURNS = -3 * Math.PI;
    loader.load(rankModel(name), (g) => {
      if (gone) return;
      const owl = g.scene, b = new T.Box3().setFromObject(owl), s = new T.Vector3(); b.getSize(s);
      const k = 2 / s.y; owl.scale.setScalar(k);
      const c = new T.Vector3(); b.getCenter(c); owl.position.set(-c.x * k, -b.min.y * k, -c.z * k);
      rig.add(owl);
      if (intro) { rig.position.y = H0; rig.rotation.y = TURNS; t0 = performance.now() + WAIT; }
      else { startSpin(1600); o.onLanded?.(); }
      o.onReady?.();
    }, undefined, () => { if (!gone) o.onFail?.(); });

    let landed = !intro, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(.05, (now - last) / 1000); last = now;
      if (intro && t0 && rig.children.length) {
        const e = now - t0;
        if (e < 0) { /* waiting above the frame */ }
        else if (e < FALL) {
          const p = e / FALL; rig.position.y = H0 * (1 - easeIn(p)); rig.rotation.y = TURNS * (1 - easeOut(p));
          glow.material.opacity = .5 * p * p;
        } else {
          const l = e - FALL;
          if (!landed) { landed = true; rig.position.y = 0; rig.rotation.y = 0; burst(); controls.enabled = true; startSpin(3200); o.onLanded?.(); }
          /* Squash on impact, then a damped spring back to shape */
          const sq = l < SETTLE ? Math.exp(-l / 170) * Math.cos(l / 62) * .16 : 0;
          rig.scale.set(1 + sq * .55, 1 - sq, 1 + sq * .55);
          const r = Math.min(1, l / 820); ring.scale.setScalar(.35 + easeOut(r) * 2.4); ring.material.opacity = (1 - r) * .95;
          const flash = Math.exp(-l / 320); rim.intensity = 3.2 + flash * 9; rim2.intensity = 1.6 + flash * 5; key.intensity = 1.6 + flash * 1.2;
          glow.material.opacity = .5 + flash * .5;
          sparkMat.opacity = Math.max(0, 1 - l / 1300);
          if (sparkMat.opacity > 0) { for (let i = 0; i < N; i++) { vel[i * 3 + 1] -= 5.5 * dt; for (let j = 0; j < 3; j++) pos[i * 3 + j] += vel[i * 3 + j] * dt; if (pos[i * 3 + 1] < 0) { pos[i * 3 + 1] = 0; vel[i * 3 + 1] *= -.3; } } sparkGeo.attributes.position.needsUpdate = true; }
        }
      }
      controls.update(); renderer.render(scene, camera); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    cleanup = () => {
      cancelAnimationFrame(raf); clearTimeout(spin); ro.disconnect(); controls.dispose(); draco.dispose(); pmrem.dispose(); glowTex.dispose();
      scene.traverse((x: any) => { x.geometry?.dispose?.(); for (const m of [].concat(x.material ?? [])) { for (const v of Object.values(m as any)) (v as any)?.isTexture && (v as any).dispose(); (m as any).dispose?.(); } });
      renderer.dispose(); renderer.domElement.remove();
    };
    if (gone) cleanup();
  })().catch(() => { if (!gone) o.onFail?.(); });
  return () => { gone = true; cleanup(); };
}
