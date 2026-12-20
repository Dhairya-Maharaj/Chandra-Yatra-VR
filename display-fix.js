/**
 * Chandra Yatra VR - Display sharpness fix (desktop window + full screen)
 * - Renders at a higher pixel ratio (1.5x - 2x) so the 3D view is not blurry
 * - Re-sizes the A-Frame canvas after entering/leaving full screen or resizing
 * - Uses maximum anisotropic filtering on model textures
 * Does not touch the VR (Meta Quest) framebuffer.
 */
(function () {
  const MIN_RATIO = 1.5;
  const MAX_RATIO = 2;
  let timers = [];

  function targetRatio() {
    return Math.min(MAX_RATIO, Math.max(window.devicePixelRatio || 1, MIN_RATIO));
  }

  function applySharpness(sceneEl) {
    const r = sceneEl && sceneEl.renderer;
    if (!r) return;
    if (sceneEl.is && sceneEl.is("vr-mode")) return;
    try {
      r.setPixelRatio(targetRatio());
      if (sceneEl.resize) sceneEl.resize();
    } catch (e) {}
  }

  function scheduleApply(sceneEl) {
    timers.forEach(clearTimeout);
    // Full screen animates for a moment, so re-apply a few times
    timers = [60, 300, 800].map((ms) => setTimeout(() => applySharpness(sceneEl), ms));
  }

  function sharpenTextures(sceneEl, root) {
    const r = sceneEl.renderer;
    if (!r || !root) return;
    const maxA = Math.min(16, r.capabilities.getMaxAnisotropy());
    root.traverse((child) => {
      if (!child.isMesh || !child.material) return;
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      mats.forEach((m) => {
        ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap"].forEach((k) => {
          if (m[k] && m[k].anisotropy !== maxA) {
            m[k].anisotropy = maxA;
            m[k].needsUpdate = true;
          }
        });
      });
    });
  }

  function init() {
    const sceneEl = document.getElementById("cy-scene");
    if (!sceneEl) return;

    const start = () => {
      applySharpness(sceneEl);
      scheduleApply(sceneEl);
    };
    if (sceneEl.hasLoaded) start();
    else sceneEl.addEventListener("loaded", start, { once: true });
    sceneEl.addEventListener("renderstart", start);

    window.addEventListener("resize", () => scheduleApply(sceneEl));
    document.addEventListener("fullscreenchange", () => scheduleApply(sceneEl));
    document.addEventListener("webkitfullscreenchange", () => scheduleApply(sceneEl));
    sceneEl.addEventListener("exit-vr", () => scheduleApply(sceneEl));

    sceneEl.addEventListener("model-loaded", (e) => {
      const mesh = e.target && e.target.getObject3D && e.target.getObject3D("mesh");
      sharpenTextures(sceneEl, mesh);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
