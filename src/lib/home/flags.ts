/**
 * Runtime switches of the homepage, kept from the approved build for testing:
 *   ?3d=0  force the 2D fallback      ?3d=1  force 3D (no automatic fallback)
 *   ?lenis=0  native scrolling        ?snap=1  no easing (deterministic screenshots)
 */
export interface HomeFlags {
  reducedMotion: boolean;
  snap: boolean;
  lenis: boolean;
  force3d: boolean;
  no3d: boolean;
}

export function readFlags(): HomeFlags {
  const q = new URLSearchParams(location.search);
  return {
    reducedMotion: matchMedia("(prefers-reduced-motion: reduce)").matches,
    snap: q.get("snap") === "1",
    lenis: q.get("lenis") !== "0",
    force3d: q.get("3d") === "1",
    no3d: q.get("3d") === "0",
  };
}

export const isMobile = () => innerWidth < 760;

/** True if the browser can create a WebGL context. The probe context is released right away. */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}
