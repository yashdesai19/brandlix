/**
 * Homepage choreography: where every 3D object sits in each scroll chapter.
 * Keys are `data-scene` values on the page; poses are [x, y, z, rx, ry, rz, scale, explode].
 * Ported from the "choreography" block of homepage/main.js. Values are unchanged.
 */
import { BRANDS, type PackType } from "@/data/home";
import type { Pose, PoseTable } from "../director";

export function homePoses(): PoseTable {
  const ON: PoseTable = {};
  const on = (n: string, k: string, v: Pose) => {
    (ON[n] ??= {})[k] = v.length === 7 ? [...v, 0] : v;
  };
  const PK = (k: string) => "pk-" + k;

  // Ch01 hero still life (deliberate composition, not floating)
  on(PK("lumora"), "hero", [-.3, -1.05, .7, 0, .38, 0, .95]); on(PK("bruvo"), "hero", [1.05, -.85, -.2, 0, -.22, 0, 1]);
  on(PK("orchard"), "hero", [2.3, -1.25, 1.0, 0, .5, 0, .85]); on(PK("nestwell"), "hero", [3.75, -2.15, .3, .5, -.55, 0, .85]);
  on(PK("fennec"), "hero", [3.6, -.95, -.9, 0, .7, 0, .95]); on(PK("mira"), "hero", [-1.55, -1.3, 1.4, 0, .55, -.06, .8]);
  on("bx-cards", "hero", [1.0, -2.15, 2.5, -1.2, 0, -.25, .78]);

  // Ch03 project chapters
  const packPose: Record<PackType, Pose> = {
    carton: [2.15, -.05, .9, .03, -.38, 0, 1.4], pouch: [2.2, 0, .9, .03, -.3, .03, 1.35], bottle: [2.2, -.15, 1.2, .02, .45, -.04, 1.35],
    box: [2.1, -.55, .9, .55, -.5, 0, 1.2], can: [2.15, -.2, 1.1, .02, .55, -.03, 1.35], book: [2.1, 0, 1, .05, -.42, .02, 1.35],
  };
  for (const b of BRANDS) {
    const k = "b-" + b.key;
    on(PK(b.key), k, packPose[b.pack]);
    on("cd-" + b.key, k, [.55, -1.85, 2.1, -1.0, 0, -.22, .85]);
    on("ph-" + b.key, k, [4.15, .25, -.7, 0, -.42, .05, .95]);
  }

  // Ch04 services
  on("guide", "svc1", [2.15, .3, 0, -.08, -.28, 0, 1.0, 0]); on("chips", "svc1", [1.5, -1.65, 1.7, -.2, .1, 0, 1]); on("cd-nestwell", "svc1", [4.0, -1.55, 1.2, -1.0, 0, -.3, .75]);
  on("bx-logo", "svc2", [2.5, -.05, 1, .05, -.35, 0, 1.75]);
  on("kbox", "svc3", [2.5, -.3, 1, .45, -.6, 0, 1.15, 0]);
  on("bx-letter", "svc4", [1.9, .1, .3, -.12, -.25, .04, 1.05]); on("bx-cards", "svc4", [3.7, -1.45, 1.4, -1.0, 0, -.32, .9]); on(PK("mira"), "svc4", [4.3, .45, -.6, .05, -.5, .04, .85]);
  on("tiles", "svc5", [2.0, 0, .5, 0, -.22, 0, 1, 0]); on("ph-bx", "svc5", [4.25, -.3, 1.3, 0, -.5, .02, .85]);
  on("bill", "svc6", [2.0, .55, -.6, 0, -.25, 0, 1]); on("poster", "svc6", [4.25, -1.0, 1.3, 0, -.45, .05, .8]);

  // Ch06 final composition: the whole portfolio together
  const row = ["mira", "lumora", "bruvo", "orchard", "fennec", "nestwell"];
  row.forEach((k, i) => on(PK(k), "cta", [-1.9 + i * 1.18, k === "nestwell" ? -1.75 : -1.25, (i % 2) * .5, k === "nestwell" ? .5 : 0, (i - 2.5) * -.12, 0, k === "nestwell" ? .7 : .8]));
  on("bx-cards", "cta", [1.1, -2.2, 2.6, -1.2, 0, .2, .75]); on("bx-logo", "cta", [4.9, -1.15, .6, 0, -.5, 0, .7]);

  for (const n in ON) if (ON[n].cta) ON[n].foot = ON[n].cta;
  return ON;
}

const CENTER_X: Record<string, number> = { hero: 1.1, cta: 1.2, foot: 1.2 };
const WIDE_SCENES = new Set(["hero", "cta", "foot"]);

/** Mobile layout: objects move below the copy and shrink. */
export function homeMobilePose(scene: string, v: Pose): Pose {
  const cx = CENTER_X[scene] ?? 2.5;
  const wide = WIDE_SCENES.has(scene);
  const [x, y, z, a, b, c, s, e] = v;
  return [(x - cx) * .4, y * .5 - (wide ? 1.0 : 2.1), z * .6, a, b, c, s * (wide ? .6 : .68), e];
}
