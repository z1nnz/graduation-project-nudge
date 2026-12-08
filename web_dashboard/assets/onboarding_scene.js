(function (root) {
  'use strict';
  // The look of onboarding only (onboarding.js keeps all the logic): the
  // town gate opens, the companion runs out to meet you, and the starter you
  // pick steps into a spotlight and says its line in a speech bubble.
  const doc = root.document;
  const scene = doc?.querySelector('.ob-scene');
  if (!scene) return;
  const reduced = root.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const wide = () => root.innerWidth >= 860 && root.innerWidth / Math.max(1, root.innerHeight) >= 1.05;
  function art() {
    scene.querySelector('.ob-art').style.backgroundImage =
      `url("assets/scenes/gate/${wide() ? 'gate_wide' : 'gate'}.webp")`;
  }
  art();
  root.addEventListener('resize', art);

  // The companion runs out of the gate, then waves.
  const runner = scene.querySelector('.ob-runner');
  const player = root.NudgeSpritePlayer?.characterPlayer(runner, 'companion', { animation: reduced ? 'wave' : 'walk_down', size: 128 });
  if (player && !reduced) root.setTimeout(() => player.play('wave'), 1400);
  doc.body.classList.add(reduced ? 'ob-open' : 'ob-opening');
  root.setTimeout(() => doc.body.classList.replace('ob-opening', 'ob-open'), reduced ? 0 : 1600);

  // Picked starter: a spotlight on its pedestal and its line as a bubble.
  const host = doc.getElementById('onboardingContent');
  // The running sprite is the first starter only; once the player picks
  // someone else, that character stands in the scene for the next steps.
  let chosen = null;
  function wearChosen() {
    const picked = host.querySelector('.onboarding-character[aria-pressed="true"]');
    if (picked) chosen = Number(picked.dataset.characterIndex);
    if (chosen == null) return;
    let still = scene.querySelector('.ob-chosen');
    if (chosen === 0) {
      still?.remove();
      runner.hidden = false;
      return;
    }
    if (!still) {
      still = doc.createElement('img');
      still.className = 'ob-chosen';
      still.alt = '';
      scene.append(still);
    }
    const src = 'assets/avatar/poses/pose_' + chosen + '_cheer.png';
    if (still.getAttribute('src') !== src) still.src = src;
    runner.hidden = true;
  }
  function dress() {
    wearChosen();
    const intro = doc.getElementById('onboardingIntro');
    const chosen = host.querySelector('.onboarding-character[aria-pressed="true"]');
    const line = chosen && intro?.textContent ? intro.textContent : '';
    const grid = doc.getElementById('onboardingCharacters');
    const current = host.querySelector('.ob-bubble');
    // Only touch the DOM when the bubble really changes (the observer sees our own edits).
    if (current && current.textContent === line) return void plateUp();
    current?.remove();
    if (line) {
      const bubble = doc.createElement('span');
      bubble.className = 'ob-bubble';
      bubble.setAttribute('aria-hidden', 'true');
      bubble.textContent = line;
      grid?.append(bubble);
    }
    plateUp();
  }
  function plateUp() {
    const name = doc.getElementById('onboardingName');
    const plate = name?.closest('.onboarding-field');
    if (plate && !plate.dataset.plate) {
      plate.dataset.plate = '1';
      plate.classList.add('ob-plate');
      name.addEventListener('input', () => {
        plate.classList.remove('is-carving');
        void plate.offsetWidth;
        plate.classList.add('is-carving');
      });
    }
  }
  if (host) new root.MutationObserver(dress).observe(host, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-pressed'] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
