import {
  BoxGeometry, ConeGeometry, CylinderGeometry, DirectionalLight, Group,
  HemisphereLight, IcosahedronGeometry, Mesh, MeshLambertMaterial,
  OrthographicCamera, Scene, WebGLRenderer,
} from './vendor/three.module.min.js';

const canvas = document.querySelector('#landingTown');
const stage = canvas.parentElement;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const context = canvas.getContext('webgl2', { alpha: true, antialias: true });

if (context) mount();

function mount() {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new Scene();
  const camera = new OrthographicCamera(-10, 10, 10, -10, 0.1, 100);
  scene.add(new HemisphereLight(0xffead1, 0xa45183, 2.4));
  const sun = new DirectionalLight(0xffd193, 2.2);
  sun.position.set(-6, 12, 4);
  scene.add(sun);

  const town = new Group();
  scene.add(town);
  const box = new BoxGeometry(1, 1, 1);
  const leaf = new IcosahedronGeometry(1, 0);
  const roof = new ConeGeometry(1, 1, 4);
  roof.rotateY(Math.PI / 4);
  const ground = new CylinderGeometry(1, 0.78, 1, 18);
  const materials = new Map();

  function shape(group, geometry, color, x, y, z, w, h, d) {
    if (!materials.has(color)) materials.set(color, new MeshLambertMaterial({ color, flatShading: true }));
    const mesh = new Mesh(geometry, materials.get(color));
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    group.add(mesh);
    return mesh;
  }

  shape(town, ground, 0x593843, 0, -1.06, 0, 8.3, 1.9, 6.6);
  shape(town, ground, 0x777751, 0, -0.17, 0, 8.45, 0.46, 6.7);
  shape(town, box, 0xc39b74, 0, 0.067, 1.47, 12.6, 0.1, 1.2);
  shape(town, box, 0xc39b74, 0, 0.07, -0.4, 1.25, 0.1, 4.6);

  function house(x, z, size, height, walls, tiles) {
    shape(town, box, walls, x, height / 2, z, size, height, size);
    shape(town, box, tiles, x, height - .01, z, size * 1.21, .14, size * 1.21);
    shape(town, roof, tiles, x, height + size * 0.35, z, size * 0.91, size * 0.8, size * 0.91);
    shape(town, box, 0x644439, x, size * 0.22, z + size * .51, size * .25, size * .44, .12);
    for (let y = .82; y < height - .1; y += .7) {
      for (const side of [-1, 1]) {
        shape(town, box, 0x775142, x + side * size * .27, y, z + size * .507, size * .22, .43, .08);
        shape(town, box, 0xffc469, x + side * size * .27, y, z + size * .51, size * .15, .34, .13);
      }
      shape(town, box, 0xc49568, x + size * .51, y, z, .12, .34, size * .23);
    }
  }

  house(-3.45, -.8, 2.65, 1.85, 0xd7a77c, 0x81424d);
  house(3.6, -1.13, 2.55, 1.9, 0xc89c77, 0x755364);
  house(-.5, -3.03, 1.75, 3.65, 0xcab09d, 0x663653);
  house(3.68, 3.15, 1.55, 1.26, 0xcead80, 0xa55d4b);
  house(-3.72, 3.05, 1.5, 1.12, 0xdcc298, 0x6c695e);
  shape(town, box, 0x543441, -.5, 5.15, -3.03, .075, .7, .075);
  shape(town, box, 0xe3aa5f, -.19, 5.3, -3.03, .57, .23, .08);
  for (const [x, z] of [[-4.8, 1], [4.8, 1], [-1.7, 2.15], [1.9, 2.15]]) {
    shape(town, box, 0x614450, x, .36, z, .08, .61, .08);
    shape(town, box, 0xf0bb6a, x, .72, z, .18, .2, .18);
  }

  for (const [x, z, size] of [[-6, -1, 1.2], [-5, -3, .9], [3, -4, 1.1], [5.9, 0, 1.2], [6.25, 2.7, .75], [-5.8, 2.75, 1.2], [-2, 4.7, .64], [1.55, -3.7, .67], [1.15, 4.35, .86]]) {
    shape(town, box, 0x684639, x, size * .45, z, .18, size * .9, .18);
    shape(town, leaf, 0xa0a164, x, size * 1.13, z, size * .78, size * .91, size * .78);
    shape(town, leaf, 0x606b55, x + size * .32, size * .81, z, size * .66, size * .57, size * .62);
  }

  const fountain = new Group();
  fountain.position.set(.18, .1, 2.55);
  town.add(fountain);
  shape(fountain, ground, 0xa2919d, 0, .09, 0, 1.07, .35, 1.07);
  shape(fountain, ground, 0x6b9cab, 0, .29, 0, .85, .12, .85);
  const lantern = shape(fountain, leaf, 0xffc46f, 0, .74, 0, .27, .4, .27);

  const walker = new Group();
  town.add(walker);
  shape(walker, box, 0xe8ba72, 0, .54, 0, .46, .44, .36);
  shape(walker, box, 0xffd0a1, 0, .9, 0, .48, .42, .41);
  shape(walker, box, 0x61354c, 0, 1.15, 0, .56, .16, .5);
  const feet = [-1, 1].map(side => shape(walker, box, 0x5f4355, side * .12, .16, 0, .17, .26, .24));

  let frame = 0;
  let visible = true;
  let lost = false;
  let pointer = 0;

  function size() {
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;
    const tall = width < 620;
    const half = tall ? Math.max(8, 9 / (width / height)) : 8.7;
    camera.left = -half * width / height;
    camera.right = -camera.left;
    camera.top = half;
    camera.bottom = -half;
    camera.position.set(13, 12, 17);
    camera.lookAt(0, .7, 0);
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    if (!lost) paint(performance.now());
  }

  function paint(now) {
    const time = motion.matches ? 0 : now / 1000;
    const pace = time * .51;
    town.rotation.y = .08 + (motion.matches ? 0 : Math.sin(time * .26) * .08 + pointer * .12);
    walker.position.set(Math.sin(pace) * 5.5, .15 + Math.abs(Math.sin(time * 7)) * .07, 1.12);
    walker.rotation.y = Math.cos(pace) >= 0 ? Math.PI / 2 : -Math.PI / 2;
    feet[0].position.z = Math.sin(time * 7) * .12;
    feet[1].position.z = -feet[0].position.z;
    lantern.rotation.y = time * .7;
    lantern.position.y = .84 + Math.sin(time * 1.6) * .12;
    renderer.render(scene, camera);
  }

  function update(now) {
    frame = 0;
    if (lost || !visible || document.hidden) return;
    paint(now);
    if (!motion.matches) frame = requestAnimationFrame(update);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'mouse') pointer = event.offsetX / stage.clientWidth - .5;
  });
  stage.addEventListener('pointerleave', () => { pointer = 0; });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    lost = true;
    stage.classList.remove('ls-has-model');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false;
    size();
    stage.classList.add('ls-has-model');
    schedule();
  });
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; schedule(); }).observe(canvas);
  motion.addEventListener('change', schedule);
  document.addEventListener('visibilitychange', schedule);
  size();
  stage.classList.add('ls-has-model');
  schedule();
}
