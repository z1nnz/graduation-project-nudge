import * as THREE from './vendor/three.module.min.js';

const readerImage = new URL('./avatar/poses/pose_0_read.png', import.meta.url).href;

export function startDeskPreview(preview) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false });
  if (!context) return null;

  const renderer = new THREE.WebGLRenderer({ canvas, context, alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.75, 0.75, 0.5, -0.5, 0.1, 10);
  camera.position.z = 2;
  canvas.setAttribute('aria-hidden', 'true');
  preview.append(canvas);

  let disposed = false;
  const pose = new THREE.TextureLoader().load(readerImage, () => {
    if (disposed) return;
    renderer.render(scene, camera);
    preview.dataset.animated = 'true';
  });
  pose.colorSpace = THREE.SRGBColorSpace;
  pose.magFilter = THREE.NearestFilter;
  const ink = new THREE.SpriteMaterial({ map: pose, depthWrite: false });
  const reader = new THREE.Sprite(ink);
  reader.scale.set(0.235, 0.388, 1);
  reader.position.set(0.255, -0.085, 0);
  scene.add(reader);

  const dust = new Float32Array(18 * 3);
  const dustShape = new THREE.BufferGeometry();
  const coordinates = new THREE.BufferAttribute(dust, 3);
  dustShape.setAttribute('position', coordinates);
  const glow = new THREE.PointsMaterial({
    color: 0xffd580, size: 2, sizeAttenuation: false,
    opacity: 0.7, transparent: true, depthWrite: false,
  });
  const motes = new THREE.Points(dustShape, glow);
  motes.frustumCulled = false;
  scene.add(motes);

  const resize = new ResizeObserver(() => {
    const { clientWidth, clientHeight } = preview;
    if (clientWidth && clientHeight) {
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
      renderer.setSize(clientWidth, clientHeight, false);
    }
  });
  resize.observe(preview);
  renderer.setAnimationLoop(time => {
    if (document.hidden) return;
    const seconds = time / 1000;
    reader.position.y = -0.085 + Math.sin(seconds * 1.8) * 0.006;
    reader.material.rotation = Math.sin(seconds * 1.15) * 0.014;
    for (let index = 0; index < coordinates.count; index++) {
      const phase = (seconds * (0.05 + index % 3 * 0.012) + index * 0.37) % 1;
      const x = -0.54 + ((index * 13) % 17) / 17 * 1.1;
      coordinates.setXYZ(index, x + Math.sin(seconds + index) * 0.018, -0.23 + phase * 0.58, 0.1);
    }
    coordinates.needsUpdate = true;
    glow.opacity = 0.45 + (1 + Math.sin(seconds * 1.4)) * 0.12;
    renderer.render(scene, camera);
  });

  const stop = () => {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', stop);
    resize.disconnect();
    renderer.setAnimationLoop(null);
    pose.dispose();
    ink.dispose();
    dustShape.dispose();
    glow.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    delete preview.dataset.animated;
    canvas.remove();
  };
  canvas.addEventListener('webglcontextlost', stop, { once: true });
  return stop;
}
