import './town_core.js';
import { bounds, byId, blockers, places, playerRadius, spawn, worldDoors } from './town_3d_plan.mjs?v=4';

const canvas = document.getElementById('landingTown');
const stage = canvas.parentElement;
const hero = document.getElementById('lsPreview');
const explore = document.getElementById('lsExplore');
const desktop = matchMedia('(min-width: 860px)');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let world;
let starting;
let unavailable = false;
let inView = false;

function prepareWorld() {
  if (!desktop.matches || unavailable) return Promise.resolve(false);
  if (world) return Promise.resolve(world.show());
  if (starting) return starting;
  starting = Promise.all([
    import('./vendor/three.module.min.js'),
    import('./town_3d_model.mjs?v=10'),
    import('./town_3d_cast.mjs?v=2'),
  ]).then(([T, models, cast]) => {
    if (!desktop.matches) return false;
    world = createWorld(T, models, cast);
    return world.show();
  }).catch(error => {
    unavailable = true;
    console.warn('Nudge town could not start', error);
    return false;
  }).finally(() => { starting = undefined; });
  return starting;
}

// The 3D town (about 750 KB) starts once the page is idle. With data saver or a slow
// network the picture stays until the visitor chooses to explore.
function lightweight() {
  const connection = navigator.connection;
  return connection?.saveData === true || /(^|-)[23]g$/.test(connection?.effectiveType || '');
}
function startWhenIdle() {
  if (lightweight()) return;
  const later = window.requestIdleCallback || (work => setTimeout(work, 1200));
  later(() => { if (inView) prepareWorld(); }, { timeout: 2500 });
}

new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  if (inView) startWhenIdle();
  else world?.pause();
}, { rootMargin: '160px' }).observe(hero);

desktop.addEventListener('change', () => {
  if (desktop.matches && inView) startWhenIdle();
  else if (!desktop.matches) world?.hide();
});
explore.addEventListener('click', async event => {
  if (!desktop.matches || unavailable || event.button ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (!await prepareWorld()) {
    location.assign(explore.href);
    return;
  }
  world.explore();
  hero.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth' });
});

function makeStop(place, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = className;
  button.dataset.previewStop = place.id;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('aria-hidden', 'true');
  const use = document.createElementNS(svg.namespaceURI, 'use');
  use.setAttribute('href', 'assets/town_icons.svg?v=2#' + place.icon);
  svg.append(use);
  button.append(svg, document.createTextNode(place.name));
  return button;
}

function createWorld(T, { buildTownModel, landmarkColliders, bridgeHeight }, { buildTownCast }) {
  const core = globalThis.NudgeTownCore;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const sky = new T.HemisphereLight(0xffe5d5, 0xbfabc8, 1.75);
  const sunsetSky = new T.Color(0xffe5d5);
  const duskSky = new T.Color(0xa7a5ef);
  scene.add(sky);
  const sunlight = new T.DirectionalLight(0xffd4ab, 2.15);
  sunlight.position.set(-46, 59, 40);
  sunlight.castShadow = true;
  Object.assign(sunlight.shadow.camera, { left: -43, right: 43, top: 40, bottom: -38, near: 5, far: 153 });
  sunlight.shadow.mapSize.set(2048, 2048);
  sunlight.shadow.normalBias = .088;
  sunlight.shadow.bias = -.00022;
  sunlight.shadow.intensity = .69;
  scene.add(sunlight);
  const dusk = new T.DirectionalLight(0xbbc9fa, .7);
  dusk.position.set(18, 9, -17);
  scene.add(dusk);

  const model = buildTownModel();
  const colliders = landmarkColliders();
  scene.add(model.town);
  const pathColor = new T.MeshBasicMaterial({ color: 0xffecc5, toneMapped: false });
  const pathMarks = new T.InstancedMesh(new T.CircleGeometry(.085, 7).rotateX(-Math.PI / 2), pathColor, 80);
  pathMarks.frustumCulled = false;
  pathMarks.count = 0;
  scene.add(pathMarks);
  const marker = new T.Mesh(new T.RingGeometry(.45, .53, 30).rotateX(-Math.PI / 2), pathColor);
  marker.visible = false;
  scene.add(marker);

  const camera = new T.OrthographicCamera();
  const focus = new T.Vector3(0, 0, 2);
  const cameraTarget = new T.Vector3();
  const raycaster = new T.Raycaster();
  const plane = new T.Plane(new T.Vector3(0, 1, 0));
  const point = new T.Vector3();
  const mount = new T.Vector3();
  const pauseTour = document.getElementById('lsTourPause');
  const placeStatus = document.getElementById('lsPlaceStatus');
  const placeName = document.getElementById('lsPlaceName');
  const placeNote = document.getElementById('lsPlaceNote');
  const action = document.getElementById('lsPlaceAction');
  const destination = document.getElementById('landingDestination');
  const fullscreen = document.getElementById('lsFullscreen');
  const landmarks = document.getElementById('lsLandmarks');
  const list = document.getElementById('lsPlaceList');
  const modeButtons = [...stage.querySelectorAll('[data-camera]')];
  const names = new Map();
  const visited = new Set();
  const keys = new Set();
  let position = { ...spawn };
  let selected = byId.plaza;
  let mode = 'tour';
  let tourPaused = motion.matches;
  let tourTime = 0;
  let pitch = .68;
  let zoom = 1;
  let yaw = .035;
  let drag;
  let targetPath = [];
  let destinationPoint;
  let intent;
  let riding = false;
  const sceneActions = {
    plaza: { seconds: 2.2, text: '噴水池亮起來了！' },
    garden: { seconds: 3.1, text: '花喝飽水了！' },
    observatory: { seconds: 3.3, text: '望遠鏡轉向天空' },
  };
  let effect;
  let notification;
  let elapsed = 0;
  let direction = { x: 0, y: 1 };
  let frame = 0;
  let last = 0;
  let nextRenderAt = 0;
  let live = false;
  let failed = false;
  let needsRender = true;
  let width = 1, height = 1, cameraSize = 25;
  let currentYaw = yaw;
  const actors = buildTownCast(scene, () => { needsRender = true; });
  const avatar = actors.companion;
  function syncTourPause() {
    const label = tourPaused ? '播放動畫' : '暫停動畫';
    pauseTour.textContent = label;
    pauseTour.setAttribute('aria-label', label);
    stage.dataset.playing = String(mode === 'tour' && !tourPaused);
  }
  pauseTour.addEventListener('click', () => {
    tourPaused = !tourPaused;
    syncTourPause();
    needsRender = true;
  });

  for (const place of places) {
    const pin = makeStop(place, 'ls-world-pin');
    const item = makeStop(place, 'ls-world-item');
    pin.tabIndex = -1;
    pin.hidden = true;
    pin.addEventListener('click', () => walkTo(place));
    item.addEventListener('click', () => {
      list.parentElement.open = false;
      walkTo(place);
    });
    names.set(place.id, { pin, item });
    landmarks.append(pin);
    list.append(item);
  }

  const reach = 2.28;
  const near = place => Math.hypot(position.x - place.door[0], position.y - place.door[1]) <= reach;
  function announce(text) {
    notification = { text, until: elapsed + 2.5 };
    updateHUD();
  }

  function updateHUD() {
    const here = near(selected);
    const walking = intent === selected && targetPath.length > 0;
    let status = '點地面走走，或挑一處地標';
    if (here) status = '已抵達';
    if (walking) status = '正在前往';
    if (riding) status = '木馬轉了一圈又一圈';
    if (notification) status = notification.text;
    if (placeStatus.textContent !== status) placeStatus.textContent = status;
    placeName.textContent = selected.name;
    placeNote.textContent = selected.note;
    action.disabled = walking;
    action.textContent = riding ? '下馬' : walking ? '走路中…' : here ? selected.action || selected.link :
      selected === byId.plaza ? '走到噴水池' : '走過去';
    destination.hidden = !selected.action;
    destination.textContent = selected.link;
    destination.href = selected.href;
    stage.dataset.place = selected.id;
    stage.dataset.arrived = String(here);
    stage.dataset.riding = String(riding);
    for (const [id, { pin, item }] of names) {
      for (const button of [pin, item]) button.setAttribute('aria-pressed', String(id === selected.id));
      item.toggleAttribute('data-visited', visited.has(id));
    }
  }

  function setMode(nextMode) {
    if (mode === nextMode) return;
    if (riding && nextMode === 'tour') leaveRide();
    if (nextMode === 'tour') {
      keys.clear();
      targetPath = [];
      intent = undefined;
      notification = undefined;
      effect = undefined;
      updateHUD();
    }
    mode = nextMode;
    canvas.tabIndex = mode === 'tour' ? -1 : 0;
    if (mode === 'tour') canvas.removeAttribute('aria-describedby');
    else canvas.setAttribute('aria-describedby', 'lsWorldHelp');
    syncTourPause();
    zoom = 1;
    stage.dataset.camera = mode;
    modeButtons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.camera === mode)));
    needsRender = true;
  }
  for (const button of modeButtons) button.addEventListener('click', () => {
    setMode(button.dataset.camera);
    (mode === 'tour' ? pauseTour : canvas).focus({ preventScroll: true });
  });
  function zoomBy(step) {
    zoom = T.MathUtils.clamp(zoom * Math.exp(step * .18), .75, 2.15);
    needsRender = true;
  }
  for (const button of stage.querySelectorAll('[data-zoom]')) button.addEventListener('click', () => zoomBy(Number(button.dataset.zoom)));

  function pathTo(target, place) {
    if (riding) leaveRide();
    const path = core.walkPath(position, target, blockers, bounds, playerRadius);
    targetPath = path;
    destinationPoint = path.at(-1);
    intent = place;
    notification = undefined;
    if (place) selected = place;
    if (!path.length) announce('這段路走不過去');
    updateHUD();
    needsRender = true;
  }
  function walkTo(place) {
    pathTo({ x: place.door[0], y: place.door[1] }, place);
    canvas.focus({ preventScroll: true });
  }
  function leaveRide() {
    riding = false;
    position = { x: byId.park.door[0], y: byId.park.door[1] };
    announce('回到旋轉木馬旁');
    needsRender = true;
  }
  function interact() {
    if (riding) {
      leaveRide();
    } else if (!near(selected)) {
      walkTo(selected);
    } else if (selected.id === 'park') {
      riding = true;
      targetPath = [];
      intent = undefined;
      destinationPoint = undefined;
      visited.add(selected.id);
      setMode('follow');
      announce('上馬了！');
    } else if (sceneActions[selected.id]) {
      const { seconds, text } = sceneActions[selected.id];
      effect = { id: selected.id, end: elapsed + seconds, seconds };
      visited.add(selected.id);
      if (selected.id !== 'plaza') setMode('follow');
      announce(text);
    } else {
      location.assign(selected.href);
    }
    needsRender = true;
  }
  action.addEventListener('click', () => {
    interact();
    canvas.focus({ preventScroll: true });
  });

  function syncFullscreen() {
    const expanded = document.fullscreenElement === stage || stage.classList.contains('is-expanded');
    fullscreen.setAttribute('aria-pressed', String(expanded));
    fullscreen.textContent = expanded ? '退出全螢幕' : '全螢幕';
    needsRender = true;
  }
  function exitFullscreen() {
    if (document.fullscreenElement === stage) document.exitFullscreen().catch(() => {});
    stage.classList.remove('is-expanded');
    syncFullscreen();
  }
  fullscreen.addEventListener('click', async () => {
    if (fullscreen.getAttribute('aria-pressed') === 'true') exitFullscreen();
    else {
      try { await stage.requestFullscreen(); }
      catch { stage.classList.add('is-expanded'); }
      syncFullscreen();
    }
    canvas.focus({ preventScroll: true });
  });
  document.addEventListener('fullscreenchange', syncFullscreen);

  const movement = new Set(['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright','shift']);
  stage.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target !== canvas) return;
    const key = event.key.toLowerCase();
    if (movement.has(key)) {
      event.preventDefault();
      keys.add(key);
    } else if (key === 'e' && !event.repeat) {
      event.preventDefault();
      interact();
    } else if (key === 'escape' && riding) {
      leaveRide();
    } else if (key === 'escape' && stage.classList.contains('is-expanded')) {
      exitFullscreen();
    }
  });
  window.addEventListener('keyup', event => keys.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || mode === 'tour') return;
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, yaw, moved: false };
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const distance = event.clientX - drag.x;
    if (!drag.moved && Math.abs(distance) < 5) return;
    drag.moved = true;
    yaw = drag.yaw - distance * .005;
    needsRender = true;
  });
  canvas.addEventListener('pointerup', event => {
    if (event.pointerId !== drag?.id) return;
    const wasDrag = drag.moved;
    drag = undefined;
    if (wasDrag || riding) return;
    const rect = canvas.getBoundingClientRect();
    const ndc = new T.Vector2((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(colliders)[0];
    if (hit) walkTo(hit.object.userData.place);
    else if (raycaster.ray.intersectPlane(plane, point)) pathTo({ x: point.x, y: point.z });
  });
  canvas.addEventListener('pointercancel', () => { drag = undefined; });
  canvas.addEventListener('wheel', event => {
    if (fullscreen.getAttribute('aria-pressed') !== 'true' || event.ctrlKey) return;
    event.preventDefault();
    zoomBy(Math.sign(-event.deltaY));
  }, { passive: false });


  function resize() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!live || !w || !h) return;
    width = w;
    height = h;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.4));
    renderer.setSize(w, h, false);
    needsRender = true;
  }
  new ResizeObserver(resize).observe(stage);

  // Camera marks share the same virtual set, so the lens can glide between landmarks.
  const marks = [
    { at: 0, x: -10, z: 2.7, yaw: -.11, pitch: .68, size: 21.4 },
    { at: 5, x: -8.8, z: 1.6, yaw: .08, pitch: .62, size: 17.5 },
    { at: 11, x: -4.9, z: 5.15, yaw: .24, pitch: .54, size: 12.9 },
    { at: 17, x: 5.8, z: 12.15, yaw: .1, pitch: .52, size: 12.5 },
    { at: 23, x: 4.3, z: 3.25, yaw: -.16, pitch: .65, size: 17.9 },
    { at: 31, x: -10, z: 2.7, yaw: -.11, pitch: .68, size: 21.4 },
  ];
  function tourCamera(aspect) {
    const time = tourTime % marks.at(-1).at;
    const next = marks.findIndex(mark => mark.at > time);
    const before = marks[next - 1];
    const after = marks[next];
    const progress = (time - before.at) / (after.at - before.at);
    const blend = T.MathUtils.smoothstep(progress, 0, 1);
    const value = key => T.MathUtils.lerp(before[key], after[key], blend);
    cameraTarget.set(value('x'), .8, value('z'));
    return { size: value('size') * Math.max(1, 1.72 / aspect), angle: value('pitch'), yaw: value('yaw') };
  }

  function updateCamera(dt, snap) {
    const ease = motion.matches || snap ? 1 : 1 - Math.exp(-dt * 7.6);
    const close = mode === 'follow';
    const aspect = width / height;
    let shot;
    if (mode === 'tour') {
      shot = tourCamera(aspect);
    } else {
      cameraTarget.copy(close ? avatar.object.position : point.set(0, .65, 1.6));
      if (close) cameraTarget.y += riding ? 1.24 : .94;
      shot = {
        size: (close ? 7.3 : Math.max(20.3, 35.4 / aspect)) / zoom,
        angle: close ? (riding ? .61 : .44) : .78,
        yaw,
      };
    }
    cameraSize = T.MathUtils.lerp(cameraSize, shot.size, ease);
    currentYaw = T.MathUtils.lerp(currentYaw, shot.yaw, ease);
    pitch = T.MathUtils.lerp(pitch, shot.angle, ease);
    focus.lerp(cameraTarget, ease);
    const horizontal = Math.cos(pitch) * 75;
    camera.position.set(focus.x + Math.sin(currentYaw) * horizontal,
      focus.y + Math.sin(pitch) * 75, focus.z + Math.cos(currentYaw) * horizontal);
    camera.left = -cameraSize * aspect;
    camera.right = cameraSize * aspect;
    camera.top = cameraSize;
    camera.bottom = -cameraSize;
    camera.near = 1;
    camera.far = 190;
    camera.lookAt(focus);
    camera.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
  }

  function projectPins() {
    const used = [];
    const order = [selected, ...places.filter(place => place !== selected)];
    for (const place of order) {
      const pin = names.get(place.id).pin;
      point.set(place.x, place.h + .45, place.z).project(camera);
      const x = Math.round((point.x + 1) * width / 2);
      const y = Math.max(49, Math.round((1 - point.y) * height / 2));
      const pinWidth = place.name.length * 13 + 33;
      const rect = { left: x - pinWidth / 2, right: x + pinWidth / 2, top: y - 28, bottom: y };
      const overlaps = used.some(other => rect.left < other.right + 7 && rect.right > other.left - 7 &&
        rect.top < other.bottom + 8 && rect.bottom > other.top - 8);
      const obscured = y > height - 153 && rect.left < 286 || y > height - 52;
      const behindToolbar = y < 81 && (rect.left < 168 || rect.right > width - 268);
      pin.hidden = obscured || overlaps || behindToolbar || point.y > 1.03 ||
        point.z < -1 || point.z > 1 || rect.left < 7 || rect.right > width - 7;
      if (pin.hidden) continue;
      pin.style.left = x + 'px';
      pin.style.top = y + 'px';
      used.push(rect);
    }
  }

  const dot = new T.Object3D();
  function drawRoute() {
    pathMarks.count = 0;
    marker.visible = targetPath.length > 0 && Boolean(destinationPoint);
    if (!marker.visible) return;
    marker.position.set(destinationPoint.x, bridgeHeight(destinationPoint.x, destinationPoint.y) + .11, destinationPoint.y);
    marker.scale.setScalar(1 + (motion.matches ? 0 : Math.sin(elapsed * 4) * .09));
    let from = position;
    for (const to of targetPath) {
      const length = Math.hypot(to.x - from.x, to.y - from.y);
      for (let distance = .46; distance < length - .14 && pathMarks.count < 80; distance += .58) {
        const x = T.MathUtils.lerp(from.x, to.x, distance / length);
        const z = T.MathUtils.lerp(from.y, to.y, distance / length);
        dot.position.set(x, bridgeHeight(x, z) + .11, z);
        dot.updateMatrix();
        pathMarks.setMatrixAt(pathMarks.count++, dot.matrix);
      }
      from = to;
    }
    pathMarks.instanceMatrix.needsUpdate = true;
  }

  function move(dt) {
    if (mode === 'tour') return false;
    const press = (...choices) => choices.some(choice => keys.has(choice));
    const x = Number(press('d', 'arrowright')) - Number(press('a', 'arrowleft'));
    const z = Number(press('s', 'arrowdown')) - Number(press('w', 'arrowup'));
    const previous = position;
    const previousNear = near(selected);
    if (x || z) {
      if (riding) leaveRide();
      if (targetPath.length) {
        targetPath = [];
        intent = undefined;
        needsRender = true;
        updateHUD();
      }
      const norm = Math.hypot(x, z);
      const dx = (x * Math.cos(yaw) + z * Math.sin(yaw)) / norm;
      const dz = (z * Math.cos(yaw) - x * Math.sin(yaw)) / norm;
      position = core.step(position, {x: dx, y: dz}, dt, keys.has('shift') ? 12.2 : 8.6, blockers, bounds, playerRadius);
    } else if (targetPath.length) {
      const next = targetPath[0];
      const distance = Math.hypot(next.x - position.x, next.y - position.y);
      const step = 13.8 * dt;
      if (distance < step || distance < .04) {
        position = next;
        targetPath.shift();
        if (!targetPath.length) {
          const door = core.nearestDoor(position, worldDoors, reach);
          if (door && !intent) selected = byId[door.id];
          if (near(selected)) visited.add(selected.id);
          intent = undefined;
          updateHUD();
        }
      } else {
        // The planner has already checked these segments against expanded blockers.
        position = { x: T.MathUtils.lerp(position.x, next.x, step / distance), y: T.MathUtils.lerp(position.y, next.y, step / distance) };
      }
    }
    if (!targetPath.length && !riding && (x || z)) {
      const door = core.nearestDoor(position, worldDoors, reach);
      if (door && byId[door.id] !== selected) {
        selected = byId[door.id];
        notification = undefined;
        visited.add(door.id);
        updateHUD();
      }
    }
    if (previousNear !== near(selected)) updateHUD();
    const dx = position.x - previous.x;
    const dz = position.y - previous.y;
    const distance = Math.hypot(dx, dz);
    const height = bridgeHeight(position.x, position.y);
    if (riding) {
      avatar.object.position.copy(model.mount.getWorldPosition(mount));
      avatar.object.position.y -= .09;
    } else {
      avatar.object.position.set(position.x, Math.hypot(position.x, position.y) <= 5.6 ? .114 : height, position.y);
      if (distance > 0) {
        direction = {
          x: dx * Math.cos(currentYaw) - dz * Math.sin(currentYaw),
          y: dz * Math.cos(currentYaw) + dx * Math.sin(currentYaw),
        };
      }
    }
    return distance > 0;
  }

  let rideTime = 0;
  function loop(timestamp) {
    frame = 0;
    if (!live) return;
    const frameInterval = 1000 / 60;
    // Schedule from a deadline so a 60 Hz display can use every refresh.
    if (nextRenderAt && timestamp + .75 < nextRenderAt) {
      frame = requestAnimationFrame(loop);
      return;
    }
    const deadline = nextRenderAt && timestamp - nextRenderAt < frameInterval
      ? nextRenderAt : timestamp;
    nextRenderAt = deadline + frameInterval;
    const dt = last ? Math.min(.055, (timestamp - last) / 1000) : .016;
    last = timestamp;
    elapsed += dt;
    if (notification && elapsed >= notification.until) {
      notification = undefined;
      updateHUD();
    }
    const ambient = mode === 'tour' ? !tourPaused : !motion.matches || riding;
    if (mode === 'tour' && !tourPaused) tourTime += dt;
    if (ambient) rideTime += dt;
    if (effect && elapsed >= effect.end) {
      effect = undefined;
      needsRender = true;
    }
    if (ambient || needsRender || effect) {
      const evening = mode === 'tour' ? .5 - .5 * Math.cos(tourTime / marks.at(-1).at * Math.PI * 2) : 0;
      sky.color.lerpColors(sunsetSky, duskSky, evening * .44);
      sky.intensity = 1.75 - evening * .27;
      sunlight.intensity = 2.15 - evening * .88;
      dusk.intensity = .7 + evening * .24;
      const strength = effect && (motion.matches ? .65 : (effect.end - elapsed) / effect.seconds);
      model.animate(rideTime, effect && { id: effect.id, strength }, evening);
    }
    const moved = move(dt);
    if (needsRender || moved || ambient || effect) {
      actors.animate(rideTime, mode === 'tour', spawn, moved, direction, riding);
      updateCamera(dt, needsRender && timestamp < 500);
      drawRoute();
      if (mode !== 'tour') projectPins();
      renderer.render(scene, camera);
      needsRender = false;
    }
    frame = requestAnimationFrame(loop);
  }

  function pause() {
    live = false;
    keys.clear();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    last = 0;
    nextRenderAt = 0;
  }
  function hide() {
    pause();
    stage.classList.remove('ls-has-model');
    canvas.tabIndex = -1;
  }
  function show() {
    if (failed) return false;
    if (live) return true;
    live = true;
    stage.classList.add('ls-has-model');
    canvas.tabIndex = mode === 'tour' ? -1 : 0;
    resize();
    move(0);
    actors.animate(rideTime, mode === 'tour', spawn, false, direction, riding);
    updateCamera(0, true);
    model.animate(rideTime);
    renderer.shadowMap.needsUpdate = true;
    if (mode !== 'tour') projectPins();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
    return true;
  }
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    failed = true;
    hide();
  });
  canvas.addEventListener('webglcontextrestored', () => {
    failed = false;
    if (desktop.matches && inView) show();
  });
  motion.addEventListener('change', () => {
    tourPaused = motion.matches;
    syncTourPause();
    needsRender = true;
  });
  stage.dataset.camera = mode;
  updateHUD();
  syncTourPause();
  return {
    show, hide, pause,
    explore() {
      setMode('overview');
      canvas.focus({ preventScroll: true });
    },
  };
}
