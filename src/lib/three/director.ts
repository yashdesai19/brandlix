/**
 * Scroll-anchored 3D director.
 *
 * Every `[data-scene]` element on the page is an anchor. Each object has a pose per scene; between
 * two anchors the pose is interpolated with smoothstep, then eased per frame. Objects without a pose
 * in a scene lift out of view towards their nearest posed scene.
 *
 * Includes the safety nets of the approved homepage: if the average frame time stays above ~70 ms the
 * director stops and hands over to the 2D fallback (unless forced on with ?3d=1 or in ?snap=1 mode).
 * Ported from homepage/main.js, plus full disposal so it can be mounted and unmounted safely.
 */
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import type { StageObjects } from "./objects";

/** [x, y, z, rx, ry, rz, scale, explode] (a 7-value pose gets explode 0). */
export type Pose = number[];
/** object name → scene key → pose */
export type PoseTable = Record<string, Record<string, Pose>>;

export interface DirectorOptions {
  canvas: HTMLCanvasElement;
  buildObjects: (scene: THREE.Scene) => StageObjects;
  poses: PoseTable;
  mobilePose: (scene: string, pose: Pose) => Pose;
  isMobile: () => boolean;
  getScroll: () => number;
  /** ?3d=1: never fall back automatically. */
  forced: boolean;
  /** ?snap=1: no easing (deterministic captures). */
  snap: boolean;
  reducedMotion: boolean;
  /** Called once if the frame-time watchdog gives up on 3D. */
  onFallback: () => void;
}

export interface Director {
  measure(): void;
  dispose(): void;
  state(): { fps: number; dead: boolean };
}

interface PlanStep { s: number[]; on: boolean }

export function createDirector(opts: DirectorOptions): Director {
  const { canvas, isMobile } = opts;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile() ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const env = pm.fromScene(room, .04);
  scene.environment = env.texture;
  pm.dispose();
  room.dispose();

  const cam = new THREE.PerspectiveCamera(30, 1, .1, 100);
  cam.position.set(0, 0, 12);
  const key = new THREE.DirectionalLight(0xfff3e0, 2.1);
  key.position.set(-4, 7, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 8;
  Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9 });
  scene.add(key, new THREE.AmbientLight(0xffffff, .22));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .13 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -2.75;
  floor.receiveShadow = true;
  scene.add(floor);

  const objs = opts.buildObjects(scene);
  const pose = (k: string, v: Pose) => (isMobile() ? opts.mobilePose(k, v) : v);

  let keys: string[] = [];
  let plan: Record<string, PlanStep[]> = {};
  let anchors: number[] = [];
  const sceneEls = () => Array.from(document.querySelectorAll<HTMLElement>("[data-scene]"));

  function buildPlan() {
    keys = sceneEls().map((el) => el.dataset.scene ?? "");
    plan = {};
    for (const [n, rec] of Object.entries(objs)) {
      const m = opts.poses[n] || {};
      const has = keys.map((k) => !!m[k]);
      const lift = isMobile() ? 11 : 9;
      plan[n] = keys.map((k, i) => {
        if (m[k]) return { s: pose(k, m[k]), on: true };
        let p = -1, q = -1;
        for (let j = i - 1; j >= 0; j--) if (has[j]) { p = j; break; }
        for (let j = i + 1; j < keys.length; j++) if (has[j]) { q = j; break; }
        const prev = p >= 0 && (q < 0 || i - p <= q - i);
        const base = prev ? pose(keys[p], m[keys[p]]) : q >= 0 ? pose(keys[q], m[keys[q]]) : [0, -20, 0, 0, 0, 0, 1, 0];
        const s = base.slice();
        s[1] += prev ? lift : -lift * (rec.enterE != null ? .55 : 1);
        if (!prev && rec.enterE != null) s[7] = rec.enterE;
        return { s, on: false };
      });
    }
  }

  function measure() {
    anchors = sceneEls().map((el) => {
      const r = el.getBoundingClientRect();
      const top = r.top + opts.getScroll();
      return top + Math.min(el.offsetHeight, innerHeight * 1.2) / 2 - innerHeight / 2;
    });
    buildPlan();
  }

  const sm = (t: number) => t * t * (3 - 2 * t);
  const ptr = { x: 0, y: 0, sx: 0, sy: 0 };
  const onPointer = (e: PointerEvent) => { ptr.x = e.clientX / innerWidth - .5; ptr.y = e.clientY / innerHeight - .5; };
  addEventListener("pointermove", onPointer, { passive: true });

  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight;
    cam.fov = isMobile() ? 44 : 30;
    cam.updateProjectionMatrix();
    measure();
  }
  addEventListener("resize", resize);
  resize();

  const RM = opts.reducedMotion, SNAP = opts.snap;
  let last = performance.now(), ema = .016, n = 0, raf = 0, dead = false;

  function frame(now: number) {
    if (dead) return;
    raf = requestAnimationFrame(frame);
    const raw = (now - last) / 1000, dt = Math.min(raw, .05);
    last = now;
    if (raw < 1 && !opts.forced && !SNAP) {
      ema += (raw - ema) * .08;
      if (++n > 40 && ema > .07) { fallback(); return; }
    }
    const sy = opts.getScroll();
    let i = 0;
    while (i < anchors.length - 1 && sy > anchors[i + 1]) i++;
    const j = Math.min(i + 1, anchors.length - 1);
    const t = j === i ? 0 : sm(Math.min(Math.max((sy - anchors[i]) / (anchors[j] - anchors[i]), 0), 1));
    const k = SNAP || RM ? 1 : 1 - Math.pow(.002, dt);
    const hw = Math.max(0, 1 - sy / innerHeight);
    ptr.sx += (ptr.x - ptr.sx) * .05;
    ptr.sy += (ptr.y - ptr.sy) * .05;
    cam.position.x = RM ? 0 : ptr.sx * .5 * hw;
    cam.position.y = RM ? 0 : -ptr.sy * .3 * hw;
    cam.lookAt(0, 0, 0);
    for (const [nm, rec] of Object.entries(objs)) {
      const a = plan[nm][i], b = plan[nm][j];
      if (!a.on && !b.on) { rec.o.visible = false; rec.cur = (t < .5 ? a : b).s.slice(); continue; }
      const tgt = a.s.map((v, q) => v + (b.s[q] - v) * t);
      rec.cur = rec.cur ? rec.cur.map((v, q) => v + (tgt[q] - v) * k) : tgt;
      const [x, y, z, rx, ry, rz, s, e] = rec.cur;
      rec.o.visible = s > .02;
      rec.o.position.set(x, y, z);
      rec.o.rotation.set(rx, ry, rz);
      rec.o.scale.setScalar(s);
      if (rec.explode) rec.explode(Math.min(Math.max(e, 0), 1));
    }
    renderer.render(scene, cam);
  }

  function stop() {
    dead = true;
    cancelAnimationFrame(raf);
  }

  function fallback() {
    stop();
    canvas.style.display = "none";
    opts.onFallback();
  }

  raf = requestAnimationFrame(frame);

  return {
    measure,
    state: () => ({ fps: Math.round(1 / ema), dead }),
    dispose() {
      stop();
      removeEventListener("resize", resize);
      removeEventListener("pointermove", onPointer);
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          for (const v of Object.values(mat)) if (v instanceof THREE.Texture) v.dispose();
          mat.dispose();
        }
      });
      key.dispose();
      env.dispose();
      renderer.dispose();
    },
  };
}
