const preview = document.querySelector('.desk-preview');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let cleanup;
let request = 0;

async function updateAnimation() {
  const current = ++request;
  cleanup?.();
  cleanup = undefined;
  if (motion.matches) return;
  try {
    const { startDeskPreview } = await import('./town_desk_preview.mjs?v=1');
    if (request === current) cleanup = startDeskPreview(preview);
  } catch {
    // The illustration and App link also work on devices without WebGL.
  }
}

motion.addEventListener('change', updateAnimation);
window.addEventListener('pagehide', () => { request++; cleanup?.(); cleanup = undefined; });
window.addEventListener('pageshow', event => { if (event.persisted) updateAnimation(); });
updateAnimation();
