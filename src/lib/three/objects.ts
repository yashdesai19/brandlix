/**
 * The 3D objects of the homepage still life: per-brand packaging, business-card stacks and phones,
 * Brandlix's own kit, and the service props (cake box, social grid, guidelines, billboard, poster).
 * Ported from the build3D() section of homepage/main.js. Geometry and materials are unchanged.
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";
import { MARK_BOX, MARK_CENTRE } from "@/components/brand/geometry";
import { LOGO_INK_D, LOGO_ORANGE_D } from "@/components/brand/paths";
import { BRANDS, BX, KETTLE } from "@/data/home";
import * as A from "./art";

export interface StageObject {
  o: THREE.Object3D;
  /** Current pose [x, y, z, rx, ry, rz, scale, explode], eased towards the target each frame. */
  cur: number[] | null;
  /** For objects that assemble: 0 = assembled, 1 = exploded. */
  explode?: (e: number) => void;
  /** Explode value used while the object enters from below. */
  enterE?: number;
}

export type StageObjects = Record<string, StageObject>;

type Vec3 = [number, number, number];

const M = (o: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ roughness: .6, metalness: 0, ...o });

export function buildStageObjects(scene: THREE.Scene): StageObjects {
  const objs: StageObjects = {};
  const add = (n: string, o: THREE.Object3D, extra: Partial<StageObject> = {}) => {
    o.traverse((m) => { if ((m as THREE.Mesh).isMesh) m.castShadow = true; });
    scene.add(o);
    objs[n] = { o, cur: null, ...extra };
    return o;
  };

  // packaging, business cards and a phone for every concept brand
  for (const b of BRANDS) {
    const [c0, c1, , c3] = b.pal;
    let o: THREE.Object3D;
    if (b.pack === "carton") {
      const f = A.packFront(b, 512, 800), s = A.side(b, 256, 800);
      o = new THREE.Mesh(new RoundedBoxGeometry(1.25, 1.95, .62, 3, .03), [M({ map: s }), M({ map: s }), M({ color: c0 }), M({ color: c0 }), M({ map: f }), M({ map: f })]);
    } else if (b.pack === "pouch") {
      const f = A.packFront(b, 600, 900);
      o = new THREE.Mesh(new RoundedBoxGeometry(1.4, 2.15, .5, 4, .16), [M({ color: c0 }), M({ color: c0 }), M({ color: c0 }), M({ color: c0 }), M({ map: f, roughness: .45 }), M({ map: f, roughness: .45 })]);
    } else if (b.pack === "bottle") {
      const pts = [[0, -1.1], [.5, -1.1], [.56, -1], [.56, .45], [.42, .75], [.24, .95], [.24, 1.18], [0, 1.18]].map(([x, y]) => new THREE.Vector2(x, y));
      o = new THREE.Group();
      o.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 64), M({ color: c0, roughness: .15 })));
      const l = new THREE.Mesh(new THREE.CylinderGeometry(.565, .565, .9, 64, 1, true), M({ map: A.wrapLabel(b, 1024, 400), roughness: .55 }));
      l.position.y = -.35; l.rotation.y = -Math.PI / 2; o.add(l);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, .26, 48), M({ color: "#2C2416" }));
      cap.position.y = 1.28; o.add(cap);
    } else if (b.pack === "box") {
      const top = A.packFront(b, 900, 700);
      o = new THREE.Mesh(new RoundedBoxGeometry(2.0, .55, 1.55, 3, .03), [M({ color: c0 }), M({ color: c0 }), M({ map: top }), M({ color: c0 }), M({ color: c0 }), M({ color: c0 })]);
      const ribbon = new THREE.Mesh(new THREE.BoxGeometry(.14, .56, 1.56), M({ color: c1, metalness: .4, roughness: .3 }));
      ribbon.position.x = .7; o.add(ribbon);
    } else if (b.pack === "can") {
      o = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 1.7, 64, 1, true), M({ map: A.canWrap(b, 1200, 500), roughness: .35, metalness: .25 }));
      body.rotation.y = -Math.PI / 2;
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(.5, .55, .1, 64), M({ color: "#c8c8cc", metalness: 1, roughness: .25 }));
      lid.position.y = .9;
      const bot = lid.clone(); bot.position.y = -.9; bot.rotation.x = Math.PI;
      o.add(body, lid, bot);
    } else {
      const cov = A.packFront(b, 600, 820, true);
      o = new THREE.Mesh(new RoundedBoxGeometry(1.45, 1.95, .26, 2, .02), [M({ color: "#ece8e0" }), M({ color: c0 }), M({ color: "#ece8e0" }), M({ color: "#ece8e0" }), M({ map: cov, roughness: .8 }), M({ color: c0 })]);
    }
    add("pk-" + b.key, o);

    // business card stack
    const cm = [M({ color: c3 }), M({ color: c3 }), M({ color: c3 }), M({ color: c3 }), M({ map: A.cardFront(b), roughness: .75 }), M({ map: A.cardBack(b), roughness: .75 })];
    const cs = new THREE.Group();
    for (let k = 0; k < 3; k++) {
      const c = new THREE.Mesh(new RoundedBoxGeometry(1.75, 1, .025, 2, .01), cm);
      c.position.set(k * .05, k * .03, -k * .05); c.rotation.z = (k - 1) * .07;
      if (k === 2) c.rotation.y = Math.PI;
      cs.add(c);
    }
    add("cd-" + b.key, cs);

    // phone with social feed
    const ph = new THREE.Group();
    ph.add(new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.15, .1, 4, .14), M({ color: "#111", roughness: .3, metalness: .4 })));
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(.94, 2.02), new THREE.MeshBasicMaterial({ map: A.screen(b), toneMapped: false }));
    scr.position.z = .052; ph.add(scr);
    add("ph-" + b.key, ph);
  }

  // Brandlix kit: card stack, letterhead, extruded logo mark
  {
    const bm = M({ color: "#EFEAE1" });
    const cm = [bm, bm, bm, bm, M({ map: A.bxCard(), roughness: .7 }), M({ map: A.bxCardBack(), roughness: .7 })];
    const g = new THREE.Group();
    for (let k = 0; k < 4; k++) {
      const c = new THREE.Mesh(new RoundedBoxGeometry(1.75, 1, .025, 2, .01), cm);
      c.position.set(k * .04, k * .025, -k * .045); c.rotation.z = (k - 1.5) * .05;
      g.add(c);
    }
    add("bx-cards", g);
    add("bx-letter", new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.26, .01), [bm, bm, bm, bm, M({ map: A.letterhead(), roughness: .85 }), bm]));

    // The final mark (ink ring + orange crescent), extruded from the logo paths. Same height (1.52) and centre
    // (.135, .01) as the old "b", so the choreography poses still fit.
    const [cx, cy] = MARK_CENTRE;
    const k = 1.52 / MARK_BOX[3]; // world units per source pixel
    const ex = { depth: .22 / k, bevelEnabled: true, bevelThickness: .03 / k, bevelSize: .012 / k, bevelSegments: 4, curveSegments: 16 };
    const lg = new THREE.Group();
    const ink = M({ color: "#161513", roughness: .35, metalness: .1 });
    const acc = M({ color: "#A8420A", roughness: .5 }); // darker than #ED711D: the scene lighting lifts it back to the logo orange
    for (const [d, mat] of [[LOGO_INK_D, ink], [LOGO_ORANGE_D, acc]] as const) {
      const { paths } = new SVGLoader().parse(`<svg xmlns="http://www.w3.org/2000/svg"><path fill-rule="evenodd" d="${d}"/></svg>`);
      for (const shape of paths.flatMap((p) => p.toShapes())) {
        if (Math.max(...shape.getPoints().map((pt) => pt.y)) > MARK_BOX[1] + MARK_BOX[3] + 4) continue; // wordmark, not the mark
        const geo = new THREE.ExtrudeGeometry(shape, ex);
        geo.translate(-cx, -cy, 0);
        geo.scale(k, -k, -k); // SVG y points down: flip y, and z too so the faces keep their winding
        geo.translate(.135, .01, .11);
        lg.add(new THREE.Mesh(geo, mat));
      }
    }
    add("bx-logo", lg);
  }

  // Packaging assembly: Kettle & Crumb cake box (6 panels fly in and close)
  {
    const kb = KETTLE;
    const W = 1.7, H = 1.1, D = 1.3;
    const g = new THREE.Group();
    const top = A.tex(800, 620, (c, w, h) => {
      c.fillStyle = kb.pal[3]; c.fillRect(0, 0, w, h);
      A.mark(c, "kettle", w / 2, h * .36, 90, kb.pal[0], kb.pal[3]);
      A.T(c, "KETTLE & CRUMB", w / 2, h * .7, 64, kb.pal[0], "Fraunces Variable", 500, 6);
      A.T(c, "BAKED THIS MORNING · CONCEPT", w / 2, h * .8, 22, kb.pal[2], "Inter Variable", 600, 4);
    });
    const sideT = A.tex(800, 520, (c, w, h) => {
      c.fillStyle = kb.pal[0]; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 14; i++) { c.fillStyle = i % 2 ? kb.pal[1] : kb.pal[2]; c.beginPath(); c.arc(30 + i * 60, h / 2, 16, 0, 7); c.fill(); }
      A.T(c, "KETTLE & CRUMB", w / 2, h * .82, 40, kb.pal[3], "Fraunces Variable", 500, 4);
    });
    const mk = (w: number, h: number, map: THREE.Texture, pos: Vec3, rot: Vec3, dir: Vec3) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, .015), M({ map, roughness: .8 }));
      m.userData = { pos: new THREE.Vector3(...pos), rot: new THREE.Euler(...rot), dir: new THREE.Vector3(...dir) };
      g.add(m);
      return m;
    };
    mk(W, D, A.tex(8, 8, (c) => { c.fillStyle = kb.pal[3]; c.fillRect(0, 0, 8, 8); }), [0, -H / 2, 0], [-Math.PI / 2, 0, 0], [0, -1.6, 0]);
    mk(W, H, sideT, [0, 0, D / 2], [0, 0, 0], [0, 0, 2.2]);
    mk(W, H, sideT, [0, 0, -D / 2], [0, Math.PI, 0], [0, 0, -2.2]);
    mk(D, H, sideT, [-W / 2, 0, 0], [0, -Math.PI / 2, 0], [-2.4, 0, 0]);
    mk(D, H, sideT, [W / 2, 0, 0], [0, Math.PI / 2, 0], [2.4, 0, 0]);
    mk(W, D, top, [0, H / 2, 0], [-Math.PI / 2, 0, 0], [0, 2.2, .6]);
    const explode = (e: number) => g.children.forEach((m, i) => {
      const t = Math.min(Math.max(e * 1.7 - (5 - i) * .12, 0), 1);
      const u = m.userData as { pos: THREE.Vector3; rot: THREE.Euler; dir: THREE.Vector3 };
      m.position.copy(u.pos).addScaledVector(u.dir, t);
      m.rotation.set(u.rot.x + t * .9 * (i % 2 ? 1 : -1), u.rot.y + t * .6, u.rot.z + t * .4);
    });
    explode(0);
    add("kbox", g, { explode, enterE: 1 });
  }

  // Social grid: 9 posts assemble into a feed grid
  {
    const g = new THREE.Group();
    const list = [...BRANDS, BRANDS[0], BRANDS[2], BRANDS[4]];
    list.forEach((b, i) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(.78, .78, .02), M({ map: A.post(b, i), roughness: .7 }));
      m.userData = { gx: (i % 3 - 1) * .84, gy: (1 - Math.floor(i / 3)) * .84, sx: (Math.sin(i * 12.9) * 2.6), sy: (Math.cos(i * 7.3) * 2.0), sr: Math.sin(i * 3.1) * 1.4 };
      g.add(m);
    });
    const explode = (e: number) => g.children.forEach((m) => {
      const u = m.userData as { gx: number; gy: number; sx: number; sy: number; sr: number };
      m.position.set(u.gx + u.sx * e, u.gy + u.sy * e, e * Math.sin(u.sr) * 1.5);
      m.rotation.set(u.sr * e * .4, u.sr * e * .6, u.sr * e);
    });
    explode(0);
    add("tiles", g, { explode, enterE: 1 });
  }
  {
    const ph = new THREE.Group();
    ph.add(new THREE.Mesh(new RoundedBoxGeometry(1.05, 2.15, .1, 4, .14), M({ color: "#111", roughness: .3, metalness: .4 })));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(.94, 2.02), new THREE.MeshBasicMaterial({ map: A.screen(BX), toneMapped: false }));
    s.position.z = .052; ph.add(s);
    add("ph-bx", ph);
  }

  // Identity: guidelines spread + swatch chips (Nestwell)
  {
    const nw = BRANDS[3];
    add("guide", new THREE.Mesh(new THREE.BoxGeometry(3.2, 2, .02), [M({ color: "#eee" }), M({ color: "#eee" }), M({ color: "#eee" }), M({ color: "#eee" }), M({ map: A.guidelines(nw), roughness: .8 }), M({ color: "#eee" })]));
    const g = new THREE.Group();
    nw.pal.forEach((c, i) => {
      const m = new THREE.Mesh(new RoundedBoxGeometry(.5, .8, .03, 2, .01), M({ color: c, roughness: .55 }));
      m.position.set(i * .32, 0, i * .04); m.rotation.z = (i - 1.5) * .18;
      g.add(m);
    });
    add("chips", g);
  }

  // Marketing: billboard + poster
  {
    const or = BRANDS[2], fe = BRANDS[4];
    const bb = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.8, .08), [M({ color: "#222" }), M({ color: "#222" }), M({ color: "#222" }), M({ color: "#222" }), M({ map: A.billboard(or), roughness: .7 }), M({ color: "#222" })]);
    const leg1 = new THREE.Mesh(new THREE.BoxGeometry(.08, 1.2, .08), M({ color: "#2a2a2e" }));
    leg1.position.set(-1, -1.5, -.05);
    const leg2 = leg1.clone(); leg2.position.x = 1;
    bb.add(board, leg1, leg2);
    add("bill", bb);
    add("poster", new THREE.Mesh(new THREE.BoxGeometry(1.4, 2, .01), [M({ color: "#fff" }), M({ color: "#fff" }), M({ color: "#fff" }), M({ color: "#fff" }), M({ map: A.poster(fe), roughness: .75 }), M({ color: "#fff" })]));
  }

  return objs;
}
