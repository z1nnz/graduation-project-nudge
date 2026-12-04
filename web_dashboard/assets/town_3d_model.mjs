import * as T from './vendor/three.module.min.js';
import { places, roads, river, lampPositions } from './town_3d_plan.mjs?v=4';

const palette = {
  grass: 0x78856a, stone: 0xdcbfae, ivory: 0xffe3bf, wood: 0x75443d,
  trim: 0x9a6150, purple: 0x694c76, plum: 0x49374e, gold: 0xd5a259, water: 0x448ca4,
  deepWater: 0x3d637d, leaf: 0x536854,
};
const box = new T.BoxGeometry();
const ball = new T.IcosahedronGeometry(1, 1);
const column = new T.CylinderGeometry(1, 1, 1, 12);
const cone = new T.ConeGeometry(1, 1, 8);
const ring = new T.TorusGeometry(1, .045, 8, 40);
const materialCache = new Map();
function material(color, glow = false) {
  const key = color + ':' + glow;
  if (!materialCache.has(key)) materialCache.set(key, new T.MeshStandardMaterial({
    color, roughness: .84, emissive: glow ? color : 0, emissiveIntensity: glow ? .38 : 0,
  }));
  return materialCache.get(key);
}
function piece(parent, geometry, color, x, y, z, sx, sy, sz, glow = false) {
  const mesh = new T.Mesh(geometry, material(color, glow));
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}
const brick = (g, c, x, y, z, w, h, d, glow) => piece(g, box, c, x, y, z, w, h, d, glow);
const sphere = (g, c, x, y, z, w, h, d, glow) => piece(g, ball, c, x, y, z, w, h, d, glow);
const cylinder = (g, c, x, y, z, r, h, glow) => piece(g, column, c, x, y, z, r, h, r, glow);
function groupAt(parent, x, y, z) {
  const g = new T.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
function beam(g, c, a, b, radius) {
  const start = new T.Vector3(...a);
  const delta = new T.Vector3(...b).sub(start);
  const mid = start.addScaledVector(delta, .5);
  const bar = cylinder(g, c, mid.x, mid.y, mid.z, radius, delta.length());
  bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize());
  return bar;
}
function starGeometry(points, depth, ratio) {
  const shape = new T.Shape();
  for (let i = 0; i < points * 2; i++) {
    const angle = Math.PI / 2 + i * Math.PI / points;
    const radius = i % 2 === 0 ? 1 : ratio;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  shape.closePath();
  return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
}
const star = starGeometry(5, .22, .5);
const poolStar = starGeometry(8, .16, .82);

function surface(g, color, points, y, depth = 0) {
  const shape = new T.Shape(points.map(([x, z]) => new T.Vector2(x, -z)));
  const geometry = depth ? new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false }) : new T.ShapeGeometry(shape);
  const mesh = piece(g, geometry, color, 0, y, 0, 1, 1, 1);
  mesh.rotation.x = -Math.PI / 2;
  mesh.receiveShadow = true;
  return mesh;
}
function strip(g, color, points, width, y) {
  const curve = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)));
  const forward = [], back = [];
  for (let i = 0; i <= 36; i++) {
    const at = curve.getPoint(i / 36);
    const tangent = curve.getTangent(i / 36);
    forward.push([at.x + tangent.z * width / 2, at.z - tangent.x * width / 2]);
    back.push([at.x - tangent.z * width / 2, at.z + tangent.x * width / 2]);
  }
  surface(g, color, [...forward, ...back.reverse()], y);
  return curve;
}
function litGround(g) {
  const shape = new T.PlaneGeometry(3.35, 3.35);
  shape.rotateX(-Math.PI / 2);
  const glow = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint: { value: new T.Color(0xffc780) }, time: { value: 0 }, dusk: { value: 0 } },
    vertexShader: [
      'varying vec2 vSpot;',
      'varying float vPhase;',
      'void main() { vSpot = uv; vPhase = modelMatrix[3].x * 0.73 + modelMatrix[3].z * 0.21;',
      'gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    ].join('\n'),
    fragmentShader: [
      'uniform vec3 tint;',
      'uniform float time;',
      'uniform float dusk;',
      'varying float vPhase;',
      'varying vec2 vSpot;',
      'void main() { float falloff = max(0.0, 1.0 - distance(vSpot, vec2(0.5)) * 2.0);',
      'gl_FragColor = vec4(tint, falloff * falloff * (0.57 + 0.63 * dusk + sin(time * 2.4 + vPhase) * 0.11));',
      '#include <colorspace_fragment>',
      '}',
    ].join('\n'),
  });
  for (const [x, z] of lampPositions) {
    const light = new T.Mesh(shape, glow);
    light.position.set(x, Math.hypot(x, z) < 5.8 ? .128 : .059, z);
    g.add(light);
  }
  return glow.uniforms;
}
function roofTileLines(g, x, y, z, w, d, rise, color) {
  const slope = Math.atan2(rise, w / 2);
  const panel = Math.hypot(rise, w / 2);
  for (const side of [-1, 1]) {
    const section = groupAt(g, x + side * w / 4, y + rise / 2, z);
    section.rotation.z = -side * slope;
    for (let row = 1; row < 5; row++) {
      const px = ((row - 2.5) / 5) * panel;
      brick(section, color, px, .083, 0, .032, .016, d + .02);
      if (d < 2) continue;
      const count = Math.ceil(d / .94);
      for (let n = 1; n < count; n++) {
        brick(section, color, px + panel * .094, .084, (n / count - .5) * d + (row % 2 ? .12 : -.12),
          panel * .173, .013, .023);
      }
    }
  }
}

function windowPanel(g, x, y, z, width = .7, height = .95) {
  brick(g, palette.wood, x, y, z, width + .17, height + .19, .19);
  brick(g, 0xffbb66, x, y, z + .11, width, height, .06, true);
  brick(g, palette.trim, x, y, z + .158, .05, height, .03);
  brick(g, palette.trim, x, y, z + .159, width, .06, .03);
  brick(g, palette.ivory, x, y - height / 2 - .07, z + .15, width + .23, .12, .23);
}
function door(g, x, y, z, width = 1.1, h = 1.85) {
  brick(g, palette.wood, x, y + h / 2, z, width + .28, h + .24, .25);
  brick(g, palette.plum, x, y + h / 2, z + .15, width, h, .08);
  sphere(g, palette.gold, x + width * .31, y + h * .45, z + .24, .065, .065, .065);
  brick(g, palette.stone, x, y - .03, z + .34, width + .6, .17, 1.03);
}
function roof(g, x, y, z, w, d, rise, color = palette.purple) {
  const triangle = new T.Shape([new T.Vector2(-w / 2, 0), new T.Vector2(0, rise), new T.Vector2(w / 2, 0)]);
  const roofMesh = new T.ExtrudeGeometry(triangle, { depth: d, bevelEnabled: false });
  piece(g, roofMesh, color, x, y, z - d / 2, 1, 1, 1).castShadow = true;
  for (const side of [-1, 1]) {
    const slope = Math.atan2(rise, w / 2);
    const tile = brick(g, color, x + side * w / 4, y + rise / 2, z, Math.hypot(rise, w / 2) + .2, .16, d + .16);
    tile.rotation.z = -side * slope;
    beam(g, palette.wood, [x, y + rise, z + d / 2 + .14],
      [x + side * (w / 2 + .12), y - .02, z + d / 2 + .14], .075);
  }
  brick(g, palette.gold, x, y + rise + .03, z, .16, .12, d + .14);
  roofTileLines(g, x, y, z, w, d, rise, new T.Color(color).multiplyScalar(.82).getHex());
}
function house(g, { w, d, h, timber = true }, roofColor) {
  brick(g, palette.stone, 0, .17, 0, w + .22, .34, d + .19);
  brick(g, palette.ivory, 0, .24 + h / 2, 0, w, h, d);
  roof(g, 0, h + .24, 0, w + .58, d + .6, w * .32, roofColor);
  for (const x of [-w * .32, w * .32]) windowPanel(g, x, h * .63, d / 2 + .03);
  door(g, 0, .28, d / 2 + .04);
  if (timber) {
    for (const x of [-w / 2 + .09, w / 2 - .09]) brick(g, palette.wood, x, h / 2, d / 2, .22, h, .26);
    brick(g, palette.wood, 0, h - .14, d / 2, w, .21, .25);
    brick(g, palette.trim, 0, 1.1, d / 2, w, .16, .2);
    beam(g, palette.wood, [-w / 2 + .12, 1.15, d / 2 + .065], [-w * .25, h - .27, d / 2 + .065], .07);
    beam(g, palette.wood, [w / 2 - .12, 1.15, d / 2 + .065], [w * .25, h - .27, d / 2 + .065], .07);
  }
}
function flag(g, x, y, z) {
  cylinder(g, palette.gold, x, y + .67, z, .055, 1.5);
  const cloth = new T.Shape([new T.Vector2(0, 0), new T.Vector2(1.22, -.11), new T.Vector2(.9, -.38), new T.Vector2(1.14, -.62), new T.Vector2(0, -.53)]);
  const banner = new T.Mesh(new T.ShapeGeometry(cloth), new T.MeshStandardMaterial({ color: palette.purple, side: T.DoubleSide }));
  banner.position.set(x, y + 1.35, z);
  g.add(banner);
  return banner;
}
function tree(g, x, z, size, type, color) {
  const t = groupAt(g, x, 0, z);
  t.scale.setScalar(size);
  cylinder(t, palette.wood, 0, .96, 0, .16, 1.94);
  const canopy = groupAt(t, 0, 1.18, 0);
  if (type === 'pine') {
    for (let i = 0; i < 3; i++) piece(canopy, cone, color, 0, .22 + i * .7, 0, 1.45 - i * .3, 1.65, 1.45 - i * .3);
  } else {
    sphere(canopy, color, 0, 1.58, 0, 1.29, 1.37, 1.24);
    sphere(canopy, color, .8, 1.17, .18, .92, .98, .83);
    sphere(canopy, color, -.76, 1.07, .13, .94, .98, .83);
    sphere(canopy, color, .04, 1.16, -.63, .92, .9, .94);
  }
  return canopy;
}

function lamp(g, x, z) {
  cylinder(g, palette.plum, x, .16, z, .26, .32);
  cylinder(g, palette.wood, x, 1.21, z, .076, 2.26);
  cylinder(g, palette.plum, x, 2.24, z, .226, .13);
  brick(g, 0xffbb66, x, 2.48, z, .31, .42, .31, true);
  const hood = piece(g, cone, palette.plum, x, 2.8, z, .28, .28, .28);
  hood.rotation.y = Math.PI / 8;
  for (const dx of [-.175, .175]) for (const dz of [-.175, .175]) brick(g, palette.plum, x + dx, 2.48, z + dz, .049, .49, .049);
}
function bench(g, x, z, turn) {
  const b = groupAt(g, x, 0, z);
  b.rotation.y = turn;
  brick(b, palette.trim, 0, .48, 0, 1.56, .13, .55);
  brick(b, palette.trim, 0, .86, -.24, 1.56, .25, .11);
  for (const lx of [-.56, .56]) {
    brick(b, palette.wood, lx, .22, 0, .13, .45, .5);
    brick(b, palette.wood, lx, .64, -.23, .11, .52, .11);
  }
}


function fountain(g) {
  cylinder(g, 0xbfa28f, 0, .14, 0, 2.99, .28);
  const rim = piece(g, poolStar, palette.stone, 0, .21, 0, 2.76, 2.76, 1.5);
  rim.rotation.x = -Math.PI / 2;
  const water = piece(g, poolStar, palette.water, 0, .453, 0, 2.5, 2.5, .05);
  water.rotation.x = -Math.PI / 2;
  cylinder(g, palette.ivory, 0, .76, 0, .44, .68);
  cylinder(g, palette.stone, 0, 1.1, 0, .68, .14);
  piece(g, star, palette.gold, 0, 1.54, 0, .52, .52, .68);
  const drops = new T.InstancedMesh(ball, material(0x9fe2e3, true), 56);
  drops.frustumCulled = false;
  g.add(drops);
  const ripples = Array.from({length: 3}, () => {
    const ripple = piece(g, ring, 0x85c8cf, 0, .477, 0, 1, 1, .1);
    ripple.rotation.x = -Math.PI / 2;
    return ripple;
  });
  return (time, boost) => {
    const drop = new T.Object3D();
    for (let i = 0; i < drops.count; i++) {
      const angle = i * Math.PI / 4;
      const t = (time * .78 + Math.floor(i / 8) / 7) % 1;
      const reach = .15 + t * (1.38 + boost * .47);
      drop.position.set(Math.cos(angle) * reach, 1.11 * (1 - t) + .47 * t + Math.sin(t * Math.PI) * (.76 + boost), Math.sin(angle) * reach);
      drop.scale.setScalar(.046 + (1 - t) * .026);
      drop.updateMatrix();
      drops.setMatrixAt(i, drop.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < ripples.length; i++) {
      const size = ((time * .38 + i / 3) % 1) * 1.85 + .19;
      ripples[i].scale.set(size, size, .12);
    }
  };
}
function carousel(g) {
  cylinder(g, palette.stone, 0, .12, 0, 3.57, .24);
  const base = groupAt(g, 0, .27, 0);
  cylinder(base, 0xb57f5b, 0, .13, 0, 3.29, .26);
  cylinder(base, palette.wood, 0, 2.1, 0, .28, 4.3);
  cylinder(base, palette.ivory, 0, 4.28, 0, 3.06, .23);
  const stripes = [palette.purple, palette.ivory];
  const horses = [];
  let mount;
  for (let i = 0; i < 12; i++) {
    const canopy = new T.CylinderGeometry(.34, 3.1, 1.15, 2, 1, false, i * Math.PI / 6, Math.PI / 6);
    // Remove the side caps from each coloured canopy segment.
    canopy.clearGroups();
    const outer = canopy.index.array.slice(0, 12);
    canopy.setIndex(new T.BufferAttribute(outer, 1));
    piece(base, canopy, stripes[i % 2], 0, 4.9, 0, 1, 1, 1);
    const a = i * Math.PI / 6;
    cylinder(base, palette.gold, Math.sin(a) * 2.96, 4.23, Math.cos(a) * 2.96, .095, .15, true);
    if (i % 2) continue;
    const stall = groupAt(base, Math.sin(a) * 2.12, 0, Math.cos(a) * 2.12);
    stall.rotation.y = a + Math.PI / 2;
    cylinder(stall, palette.gold, 0, 2.23, 0, .058, 3.68);
    const horse = groupAt(stall, 0, 1.12, 0);
    horses.push(horse);
    const color = [0xffe5cd, 0xd59586, 0xf0b575][i / 2 % 3];
    sphere(horse, color, 0, 0, 0, .32, .39, .69);
    sphere(horse, color, 0, .37, .46, .21, .5, .23);
    sphere(horse, color, 0, .65, .6, .2, .22, .34);
    sphere(horse, palette.wood, 0, .23, -.67, .1, .29, .18);
    for (const x of [-.15, .15]) {
      beam(horse, color, [x, -.13, -.39], [x, -.56, -.58], .075);
      beam(horse, color, [x, -.08, .34], [x, -.47, .61], .075);
      piece(horse, cone, color, x * .66, .88, .52, .063, .21, .068);
      sphere(horse, palette.plum, x + Math.sign(x) * .04, .71, .64, .037, .037, .037);
    }
    brick(horse, palette.purple, 0, .27, -.12, .52, .14, .38);
    if (!mount) mount = groupAt(horse, 0, .34, -.12);
  }
  cylinder(base, palette.gold, 0, 5.5, 0, .18, .17);
  piece(base, star, palette.gold, 0, 5.78, 0, .31, .31, .65);
  return {
    mount,
    animate(time) {
      base.rotation.y = time * .43;
      horses.forEach((horse, i) => { horse.position.y = 1.09 + Math.sin(time * 2.3 + i * 1.13) * .26; });
    },
  };
}
function playground(g) {
  const slide = groupAt(g, 17.6, 0, 11.5);
  for (const x of [-.61, .61]) for (const z of [-.47, .47]) cylinder(slide, palette.wood, x, 1.05, z, .09, 2.1);
  brick(slide, palette.gold, 0, 2.05, 0, 1.45, .21, 1.23);
  roof(slide, 0, 3.08, 0, 1.77, 1.53, .68, 0xa96768);
  const ramp = brick(slide, 0xd6a05b, 0, 1.13, 1.34, .7, .15, 2.57);
  ramp.rotation.x = .73;
  for (const x of [-.42, .42]) beam(slide, palette.ivory, [x, 2.07, -.47], [x, .14, -2.0], .055);
  for (let i = 0; i < 5; i++) brick(slide, palette.wood, 0, .35 + .34 * i, -1.77 + .27 * i, .87, .08, .15);
  const swing = groupAt(g, 16.8, 0, 6);
  for (const x of [-1.43, 1.43]) for (const z of [-.88, .88]) beam(swing, palette.wood, [x, 0, z], [x, 2.65, 0], .088);
  beam(swing, palette.purple, [-1.57, 2.68, 0], [1.57, 2.68, 0], .103);
  const seats = [-.69, .69].map(x => {
    const seat = groupAt(swing, x, 2.62, 0);
    for (const cord of [-.31, .31]) cylinder(seat, palette.ivory, cord, -.82, 0, .028, 1.64);
    brick(seat, palette.trim, 0, -1.63, 0, .72, .12, .37);
    return seat;
  });
  return time => seats.forEach((seat, i) => { seat.rotation.x = .13 * Math.sin(time * 1.5 + i * 1.4); });
}
function flower(g, x, z, height, color) {
  cylinder(g, palette.leaf, x, height / 2, z, .034, height);
  for (let i = 0; i < 5; i++) {
    const angle = i * Math.PI * .4;
    sphere(g, color, x + .095 * Math.cos(angle), height, z + .095 * Math.sin(angle), .091, .074, .089);
  }
  sphere(g, palette.gold, x, height + .025, z, .074, .07, .074);
}
function seeded(seed) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
function garden(g) {
  const random = seeded(316);
  for (const x of [-3.5, 0, 3.5]) {
    brick(g, 0x795958, x, .13, -.25, 2.9, .27, 4.75);
    for (let i = 0; i < 28; i++) flower(g, x + (random() - .5) * 2.5, (random() - .5) * 4.1 - .25,
      .34 + random() * .48, [0xa988bd, 0xc79abe, 0x8a729e, 0xe3b890][i % 4]);
  }
  for (const z of [-3.69, 3.69]) {
    for (let i = -4; i <= 4; i++) if (z < 0 || Math.abs(i) > 1) cylinder(g, palette.ivory, i * 1.19, .49, z, .089, .98);
    for (const y of [.29, .64]) {
      if (z < 0) brick(g, palette.stone, 0, y, z, 9.6, .09, .12);
      else for (const x of [-3.33, 3.33]) brick(g, palette.stone, x, y, z, 2.9, .09, .12);
    }
  }
  for (const x of [-4.8, 4.8]) {
    for (let z = -3.69; z <= 3.7; z += 1.23) cylinder(g, palette.ivory, x, .49, z, .089, .98);
    for (const y of [.29, .64]) brick(g, palette.stone, x, y, 0, .12, .09, 7.4);
  }
  bench(g, .18, -3.02, Math.PI);
}


function familyCourt(g) {
  cylinder(g, 0xc6a68d, 0, .12, 0, 3.63, .24);
  tree(g, 0, -.48, 1.53, 'oak', 0xcc9958);
  for (const x of [-3.45, -.85, 1.75, 4.35]) brick(g, palette.stone, x - .45, 1.22, -2.42, .64, 2.44, .77);
  for (const center of [-2.15, .45, 3.05]) {
    for (let i = 0; i <= 8; i++) {
      const angle = i * Math.PI / 8;
      const stone = brick(g, i % 2 ? palette.ivory : palette.stone,
        center - .45 + Math.cos(angle) * 1.29, 2.4 + Math.sin(angle) * 1.29, -2.42, .54, .57, .73);
      stone.rotation.z = angle - Math.PI / 2;
    }
  }
  bench(g, -2.06, 1.2, .8);
  bench(g, 2.04, 1.2, -.8);
}
function tower(g) {
  cylinder(g, 0xb3938d, 0, .51, 0, 2.17, 1.02);
  cylinder(g, palette.stone, 0, 3.406, 0, 1.72, 5.95);
  for (const y of [1.08, 3.33, 5.32, 6.34]) cylinder(g, palette.ivory, 0, y, 0, 1.86, .16);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    brick(g, palette.stone, Math.sin(a) * 1.63, 6.43, Math.cos(a) * 1.63, .55, .69, .55).rotation.y = a;
  }
  piece(g, cone, palette.purple, 0, 7.55, 0, 1.8, 2.52, 1.8);
  sphere(g, palette.gold, 0, 8.82, 0, .16, .21, .16, true);
  piece(g, star, palette.gold, 0, 9.23, 0, .41, .41, .75, true);
  windowPanel(g, 0, 4.3, 1.73, .58, 1.08);
  door(g, 0, .28, 1.74, .9);
}
function observatory(g) {
  cylinder(g, palette.stone, 0, .26, 0, 3.05, .52);
  cylinder(g, palette.ivory, 0, 1.76, 0, 2.77, 3);
  cylinder(g, palette.gold, 0, 3.25, 0, 2.91, .21);
  const dome = new T.SphereGeometry(1, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  piece(g, dome, palette.purple, 0, 3.3, 0, 2.93, 2.22, 2.93);
  const scope = groupAt(g, .59, 4.5, -.05);
  scope.rotation.z = -.94;
  cylinder(scope, palette.gold, 0, .93, 0, .47, 2.72);
  cylinder(scope, palette.wood, 0, 2.3, 0, .62, .22);
  cylinder(scope, palette.deepWater, 0, 2.42, 0, .52, .1, true);
  cylinder(scope, palette.trim, 0, .21, 0, .57, .26);
  door(g, 0, .45, 2.7);
  for (const x of [-1.6, 1.6]) windowPanel(g, x, 1.85, 2.28, .67, .77);
  return scope;
}
function animateGarden(g) {
  const drops = new T.InstancedMesh(ball, material(0xabe0dc, true), 42);
  drops.frustumCulled = false;
  drops.visible = false;
  g.add(drops);
  const drop = new T.Object3D();
  return (time, strength) => {
    drops.visible = strength > 0;
    if (!drops.visible) return;
    for (let i = 0; i < drops.count; i++) {
      const column = i % 3;
      const t = (time * .92 + i * .191) % 1;
      const local = i * 2.399963;
      drop.position.set((column - 1) * 3.5 + Math.cos(local) * t * 1.39,
        .43 + Math.sin(t * Math.PI) * (1.21 + .61 * strength),
        Math.sin(local) * t * 2.09 - .25);
      drop.scale.setScalar(.034 + strength * .033);
      drop.updateMatrix();
      drops.setMatrixAt(i, drop.matrix);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

function movingTelescope(scope) {
  return (time, strength) => {
    scope.rotation.z = -.94 + .51 * strength;
    scope.rotation.x = -.2 * Math.sin(strength * Math.PI) * (1 + Math.sin(time * 3) * .12);
  };
}
function library(g) {
  brick(g, palette.stone, 0, .25, 0, 9.8, .49, 6.32);
  brick(g, palette.ivory, 0, 2.15, -.25, 9.05, 3.7, 5.5);
  roof(g, 0, 4.05, 0, 9.65, 6.52, 2.15, 0xa06c71);
  brick(g, palette.stone, 0, 3.94, 3.12, 9.45, .28, .62);
  for (const x of [-4.05, -2.6, 2.6, 4.05]) {
    cylinder(g, palette.ivory, x, 2.17, 3.1, .195, 3.24);
    for (const y of [.55, 3.75]) brick(g, palette.stone, x, y, 3.1, .56, .23, .55);
  }
  for (const x of [-2, 2]) windowPanel(g, x, 2.05, 2.53, .91, 1.18);
  door(g, 0, .46, 2.65, 1.55, 2.45);
  const book = groupAt(g, 0, 4.87, 3.29);
  for (const side of [-1, 1]) brick(book, palette.ivory, side * .37, .02, 0, .73, .58, .18).rotation.z = side * .18;
}
function store(g) {
  house(g, {w: 6.4, d: 4.1, h: 2.73}, 0x946579);
  for (let i = 0; i < 10; i++) {
    const awning = brick(g, i % 2 ? palette.ivory : palette.purple, (i - 4.5) * .58, 2.57, 2.55, .58, .12, 1.43);
    awning.rotation.x = .24;
    brick(g, i % 2 ? palette.ivory : palette.purple, (i - 4.5) * .58, 2.32, 3.22, .56, .22, .12);
  }
  for (const x of [-2.54, 2.47, 3.22]) {
    brick(g, palette.wood, x, .39, 2.93, .68, .78, .59);
    brick(g, palette.gold, x, .42, 3.239, .54, .065, .038).rotation.z = x < 0 ? .77 : -.77;
    sphere(g, 0xb56c55, x, .81, 2.97, .23, .14, .21);
  }
}
function noticeboard(g) {
  for (const x of [-1.55, 1.55]) brick(g, palette.wood, x, 1.32, 0, .24, 2.64, .31);
  brick(g, palette.wood, 0, 1.88, 0, 3.13, 1.83, .23);
  brick(g, palette.stone, 0, 1.91, .128, 2.8, 1.51, .075);
  for (const [x, y, rotation] of [[-.78,.14,.12], [0,-.12,-.095], [.76,.09,.12]]) {
    const notice = groupAt(g, x, 1.9 + y, .177);
    notice.rotation.z = rotation;
    brick(notice, palette.ivory, 0, 0, 0, .53, .87, .025);
    for (let i = 0; i < 4; i++) brick(notice, palette.wood, -.01, .19 - i * .13, .016, .31, .025, .016);
  }
  roof(g, 0, 2.83, 0, 3.92, 1.02, .74);
}
function arch(g, x, z, radius, base, color, depth) {
  for (let i = 0; i <= 14; i++) {
    const angle = i * Math.PI / 14;
    const block = brick(g, color, x + radius * Math.cos(angle), base + radius * Math.sin(angle),
      z, .24, .31, depth);
    block.rotation.z = angle - Math.PI / 2;
  }
}
function starSign(g, x, y, z, size) {
  piece(g, star, palette.gold, x, y, z, size, size, .33, true);
}
function flowerpot(g, x, z, size, colors) {
  cylinder(g, palette.wood, x, .15 * size, z, .5 * size, .3 * size);
  cylinder(g, palette.trim, x, .29 * size, z, .52 * size, .13 * size);
  cylinder(g, 0x654752, x, .37 * size, z, .44 * size, .05 * size);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    flower(g, x + Math.cos(a) * size * .26, z + Math.sin(a) * size * .26,
      size * (.61 + i % 3 * .11), colors[i % colors.length]);
  }
}
function frontDetails(g, id) {
  const pink = [0xcb91bb, 0xe1b494, 0x9378aa];
  if (id === 'cabin') {
    const porch = groupAt(g, 0, 0, 0);
    brick(porch, 0xb98658, 0, .25, 2.92, 3.69, .38, 1.68);
    for (const side of [-1, 1]) {
      brick(porch, palette.wood, side * 1.24, .91, 3.55, 1.06, .15, .12);
      for (let i = 0; i < 4; i++) brick(porch, palette.trim, side * (.85 + i * .25), .68, 3.55, .07, .42, .09);
      flowerpot(porch, side * 3.04, 2.89, .85, pink);
    }
    windowPanel(g, 0, 4.02, 2.73, .78, .7);
  } else if (id === 'board') {
    starSign(g, 0, 3.28, .59, .43);
    flowerpot(g, -1.92, .36, .7, pink);
  } else if (id === 'guild') {
    arch(g, 0, 3.12, .87, 1.77, palette.stone, .29);
    const light = new T.CircleGeometry(.71, 16, 0, Math.PI);
    piece(g, light, 0xffb569, 0, 1.77, 3.285, 1, 1, 1, true);
    starSign(g, 0, 4.73, 3.77, .46);
    for (const side of [-1, 1]) {
      const hanger = groupAt(g, side * 1.53, 3.23, 3.55);
      const pennant = new T.Shape([new T.Vector2(-.47,0),new T.Vector2(.47,0),new T.Vector2(.47,-1.25),
        new T.Vector2(0,-1.57),new T.Vector2(-.47,-1.25)]);
      piece(hanger, new T.ShapeGeometry(pennant), palette.purple, 0, 0, .03, 1, 1, 1);
      brick(hanger, palette.gold, 0, .04, -.01, 1.11, .08, .13);
      starSign(hanger, 0, -.54, .07, .16);
      flowerpot(g, side * 3.99, 3.54, .87, pink);
    }
  } else if (id === 'library') {
    arch(g, 0, 3.06, .92, 2.31, palette.stone, .34);
    const light = new T.CircleGeometry(.78, 16, 0, Math.PI);
    piece(g, light, 0xffba78, 0, 2.26, 3.255, 1, 1, 1, true);
    for (const x of [-.45, -.14, .18, .46]) {
      for (let i = 0; i < 3; i++) brick(g, [0xbd936c,0x9978a6,0xd39d77][(i + Math.round(x * 10) + 9) % 3],
        x + i * .075, .81 + (i % 2) * .11, 2.93, .068, .44 + (i % 2) * .22, .13);
      brick(g, palette.wood, x, .58, 2.99, .41, .09, .25);
    }
    for (const side of [-1, 1]) flowerpot(g, side * 4.02, 3.66, .82, pink);
    starSign(g, 0, 5.74, 3.35, .31);
  } else if (id === 'observatory') {
    for (let i = 0; i < 15; i++) {
      const angle = (.18 + i * .188) * Math.PI;
      const x = Math.cos(angle) * 3.44;
      const z = Math.sin(angle) * 3.44;
      if (z >= 0 && Math.abs(x) < .98) continue;
      cylinder(g, palette.stone, x, .46, z, .12, .93);
    }
    for (let i = 0; i < 28; i++) {
      const angle = i * Math.PI / 14;
      const x = Math.cos(angle) * 3.44;
      const z = Math.sin(angle) * 3.44;
      if (z >= 0 && Math.abs(x) < .68) continue;
      brick(g, palette.ivory, x, .88, z, .79, .11, .13).rotation.y = -angle - Math.PI / 2;
    }
    for (const side of [-1, 1]) flowerpot(g, side * 2.33, 2.73, .75, pink);
  } else if (id === 'garden') {
    for (const x of [-1.24, 1.24]) {
      cylinder(g, palette.wood, x, .83, 3.69, .145, 1.66);
      sphere(g, palette.gold, x, 1.68, 3.69, .19, .18, .19);
    }
    for (const side of [-1, 1]) {
      // Swing each half outward so the open gate agrees with the path to the flower beds.
      const gate = groupAt(g, side * 1.13, .17, 3.69);
      gate.rotation.y = side * 1.15;
      for (let i = 1; i <= 4; i++) brick(gate, palette.trim, -side * i * .195, .52, 0, .18, 1.06, .1);
      const brace = brick(gate, palette.gold, -side * .44, .53, .064, 1.05, .08, .07);
      brace.rotation.z = side * .63;
      flowerpot(g, side * 3.95, 3.99, .8, pink);
    }
  } else if (id === 'store') {
    windowPanel(g, 0, 3.63, 2.41, .72, .66);
    for (const x of [-2.76,-2.16]) {
      cylinder(g, palette.wood, x, .39, 3.47, .33, .78);
      for (const y of [.25,.59]) cylinder(g, palette.gold, x, y, 3.47, .34, .063);
    }
    brick(g, palette.trim, 2.08, .75, 3.07, 1.58, .15, .62);
    for (let i = 0; i < 6; i++) sphere(g, [0xca734f, 0xd6a259, 0x83a360][i % 3], 1.45 + i * .23, .92, 3.08, .12, .13, .12);
  }
}
function landscape(g) {
  const random = seeded(459);
  const pale = [0xc4aa72, 0x9a9b69, 0xb0a074, 0xd6bd86];
  for (let i = 0; i < 60; i++) {
    const x = random() * 72 - 36;
    const z = random() * 43 - 19;
    if (places.some(p => Math.abs(p.x - x) < p.w / 2 + 1.2 && Math.abs(p.z - z) < p.d / 2 + 1.2)) continue;
    if (roads.some(road => road.pts.some(([rx, rz]) => Math.hypot(x - rx, z - rz) < 2.7))) continue;
    if (z > 14 && x < -7) continue;
    for (let k = 0; k < 4; k++) {
      const dx = (random() - .5) * .49;
      const dz = (random() - .5) * .42;
      const blade = piece(g, cone, pale[i % pale.length], x + dx, .12 + random() * .09, z + dz, .063, .26, .055);
      blade.rotation.z = (random() - .5) * .74;
    }
  }
  for (const [x,z] of [[-30,14.4],[-28.5,15.1],[-26,16],[-21.1,17.87],[-17.4,18.9],[-13.2,21.01],[-10,22.7],[-5,24.3],
    [-27,-8],[-11.1,-16.9],[4.2,-14.9],[16.2,-15.6],[28.8,-10.5],[26,-7],[16.7,5.3],[19.7,13.8]]) {
    sphere(g, [0xa28f9b,0x917d88,0xaf9f9c][Math.round(random() * 2)],
      x, .17, z, .34 + random() * .6, .24 + random() * .26, .24 + random() * .55).rotation.y = random() * 4;
  }
  for (let i = 0; i < 17; i++) {
    const x = -44 + i * 5.4;
    tree(g, x, -20.2 - random() * 2.8, .78 + random() * 1.1, i % 3 ? 'pine' : 'oak',
      [0x4c635b,0x58695b,0x677153][i % 3]);
  }
}

function surroundings(g, canopies) {
  const random = seeded(2047);
  const woods = [
    [-30,-16],[-27,-15],[-24,-18],[-13,-17],[-12,-13],[-13,-10],[-8,-16],[-.4,-17.3],[3,-16],
    [15,-17],[17.8,-13.8],[18.7,-9.7],[29,-16.8],[29,-11.3],[28.9,-5.7],[28.3,4.1],[28.9,8.7],
    [29.6,11.8],[30,17.7],[31,22],[-29.8,-6.8],[-27,2],[-29,7],[-31.7,10.4],[-23.8,8],
    [-20.5,4.58],[-13.1,5.2],[-10.7,13.8],[-8.2,17.1],[-6,20.5],[.7,18.3],[5.4,21],
    [12.6,20.9],[15.4,17.92],[18.4,16.6],[19.1,8.15],[7,14.5],[5.4,10.95],[19,21.6],[28,23.3],
  ];
  for (const [i, [x, z]] of woods.entries()) {
    const scale = .66 + random() * .52;
    const canopy = tree(g, x, z, scale, i % 5 < 2 ? 'pine' : 'oak',
      [0x4f6c5a, 0x728254, 0xa48d53, 0x657750, 0x916d68][i % 5]);
    if (i % 3 === 0) canopies.push(canopy);
  }
  for (const [x, z] of [[-4, 5.5], [4.8, 5.15],[-12.1,-4.4],[-24.9,3.4],[13.1,4.6],[27,8.4], [7,16.1], [-17.6,6.6]]) {
    for (let i = 0; i < 6; i++) flower(g, x + (random() - .5) * .95, z + (random() - .5) * .8,
      .26 + random() * .51, i % 2 ? 0xf0b68d : 0xc88b9f);
  }
  for (let i = 0; i < 11; i++) {
    const hill = piece(g, cone, [0x6d5874, 0x8f7286, 0x7b6483][i % 3],
      -53 + i * 10.4, -1, -46 - random() * 9, 8 + random() * 8, 7 + random() * 10, 7 + random() * 4);
    hill.rotation.y = random() * 3;
  }
}
function bridge(g) {
  for (let i = -5; i <= 5; i++) {
    const z = 18.65 + i * .43;
    const step = .68 * Math.cos(i * .23);
    brick(g, i % 2 ? palette.stone : 0xccae9c, -23.35, step / 2, z, 2.2, step + .08, .45);
    for (const x of [-24.45,-22.25]) {
      brick(g, palette.stone, x, step + .27, z, .23, .52, .44);
      brick(g, palette.ivory, x, step + .56, z, .3, .14, .45);
    }
  }
}

export function bridgeHeight(x, z) {
  if (Math.abs(x + 23.35) > 1.08 || Math.abs(z - 18.65) > 2.36) return .025;
  return .043 + .68 * Math.cos((z - 18.65) / .43 * .23);
}

function batchStatic(root) {
  const byGeometry = new Map();
  root.updateMatrixWorld(true);
  root.traverse(object => {
    if (!object.isMesh || object.material.transparent) return;
    if (!byGeometry.has(object.geometry)) byGeometry.set(object.geometry, new Map());
    const materials = byGeometry.get(object.geometry);
    if (!materials.has(object.material)) materials.set(object.material, []);
    materials.get(object.material).push(object);
  });
  for (const [geometry, materials] of byGeometry) for (const [mat, meshes] of materials) {
    if (meshes.length < 3) continue;
    const instances = new T.InstancedMesh(geometry, mat, meshes.length);
    meshes.forEach((mesh, index) => {
      instances.setMatrixAt(index, mesh.matrixWorld);
      mesh.removeFromParent();
    });
    instances.castShadow = meshes.some(mesh => mesh.castShadow);
    instances.receiveShadow = meshes.some(mesh => mesh.receiveShadow);
    root.add(instances);
  }
}

export function buildTownModel() {
  const town = new T.Group();
  const fixed = groupAt(town, 0, 0, 0);
  const canopies = [];
  const banners = [];
  const edge = [[-36,-14],[-31,-22],[-14,-23],[9,-22],[26,-22],[34,-16],[35,-2],[34,18],[28,25],[13,28],[-6,28],[-23,24],[-33,22],[-37,16],[-38,0]];
  surface(fixed, 0x65705e, [[-140,-90],[140,-90],[140,80],[-140,80]], -.54, .45);
  surface(fixed, palette.grass, edge, -.27, .27);
  for (const road of roads) {
    strip(fixed, 0xa78d79, road.pts, road.width + .21, .021);
    const curve = strip(fixed, 0xcab29c, road.pts, road.width, .029);
    const stoneCount = Math.ceil(curve.getLength() / .79);
    for (let i = 1; i < stoneCount; i++) {
      const at = curve.getPointAt(i / stoneCount);
      const heading = curve.getTangentAt(i / stoneCount);
      const line = brick(fixed, 0xb69b86, at.x, .031, at.z, road.width * .9, .009, .024);
      line.rotation.y = Math.atan2(heading.x, heading.z);
    }
  }
  strip(fixed, 0x688c89, river, 3.75, .064);
  const stream = strip(fixed, palette.deepWater, river, 3.15, .072);
  bridge(fixed);
  cylinder(fixed, 0xa27d72, 0, .034, 0, 5.8, .069);
  cylinder(fixed, 0xd6b8a5, 0, .07, 0, 5.7, .067);
  const trim = piece(fixed, ring, 0xb98e7b, 0, .117, 0, 5.45, 5.45, .12);
  trim.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    const tile = brick(fixed, i % 2 ? 0xc79d8e : 0xead0b2, Math.sin(a) * 4.1, .109, Math.cos(a) * 4.1, .25, .025, 2.32);
    tile.rotation.y = a;
  }
  bench(fixed, -3.47, 3.8, -.72);
  bench(fixed, 3.7, 3.7, .78);
  for (const [x, z] of lampPositions) lamp(fixed, x, z);
  surroundings(fixed, canopies);
  landscape(fixed);

  let scope;
  for (const place of places) {
    const { id, x, z } = place;
    if (id === 'plaza' || id === 'park') continue;
    const g = groupAt(fixed, x, 0, z);
    switch (id) {
      case 'cabin':
        house(g, {w: 6.8, d: 4.7, h: 3.05}, 0x926c70);
        brick(g, palette.wood, -1.65, 4.32, -.9, .59, 2.45, .65);
        brick(g, palette.stone, -1.65, 5.56, -.9, .73, .21, .78);
        for (const x of [-1.8, 1.8]) cylinder(g, palette.wood, x, 1.22, 3.01, .11, 2.44);
        roof(g, 0, 2.44, 2.86, 3.96, 1.68, .64, 0x8c6574);
        break;
      case 'board': noticeboard(g); break;
      case 'family': familyCourt(g); break;
      case 'tower': tower(g); break;
      case 'guild':
        house(g, {w: 9.65, d: 5.32, h: 3.56});
        for (const x of [-3.14, 3.14]) {
          brick(g, palette.ivory, x, 2.12, 1.75, 2.73, 4.22, 2.76);
          roof(g, x, 4.16, 1.75, 3.03, 3.03, 1.23);
          windowPanel(g, x, 2.8, 3.18);
          banners.push(flag(g, x, 5.37, 1.75));
        }
        roof(g, 0, 4.63, 2.02, 3.12, 3.29, 1.1, 0x856180);
        banners.push(flag(g, 0, 6.84, 0));
        break;
      case 'observatory': scope = observatory(g); break;
      case 'library': library(g); break;
      case 'store': store(g); break;
      case 'garden': garden(g); break;
    }
    frontDetails(g, id);
  }
  const lanternGlow = litGround(town);
  const softGarden = [0xd5a3c1, 0xe9c38f, 0xa689b8];
  for (const x of [-3.64, 3.64]) for (const z of [-2.98, 2.98]) flowerpot(fixed, x, z, .81, softGarden);
  for (const angle of [0, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const accent = piece(fixed, star, palette.gold, 3.58 * Math.cos(angle), .113, 3.58 * Math.sin(angle), .25, .25, .08);
    accent.rotation.x = -Math.PI / 2;
  }
  const parkFence = [[9.8,14.95],[11,15.55],[12.35,15.85],[13.8,15.85],[15.2,15.55],[16.48,15.06],[17.64,14.3],[18.46,13.22]];
  for (const [i, [x,z]] of parkFence.entries()) {
    cylinder(fixed, palette.wood, x, .37, z, .098, .75);
    sphere(fixed, palette.gold, x, .78, z, .11, .11, .11);
    if (i) {
      const [px,pz] = parkFence[i-1];
      for (const y of [.26,.54]) beam(fixed, palette.trim, [px,y,pz], [x,y,z], .059);
    }
    if (i % 2 === 0) flowerpot(fixed, x, z - .32, .67, softGarden);
  }
  const plaza = fountain(groupAt(town, 0, 0, 0));
  const parkPlace = places.find(place => place.id === 'park');
  const carouselScene = groupAt(town, parkPlace.x, 0, parkPlace.z);
  const park = carousel(carouselScene);
  carouselScene.traverse(object => {
    if (object.isMesh && object.geometry.type === 'CylinderGeometry') object.castShadow = true;
  });
  const swing = playground(town);

  const random = seeded(661);
  const points = Array.from({length: 42}, () => [random() * 61 - 30.5, random() * 43 - 19, random() * Math.PI * 2]);
  const fireflies = new T.InstancedMesh(ball, material(0xffca72, true), points.length);
  fireflies.frustumCulled = false;
  town.add(fireflies);
  const sparkle = new T.Object3D();
  const currents = Array.from({length: 8}, (_, i) => brick(town, 0x78a5a9, 0, .086, 0, .04, .017, .61 + (i % 4) * .35));
  const scopeMotion = movingTelescope(scope);
  // The telescope must keep its individual meshes to rotate independently.
  // Only the large scenery casts a static shadow. The smaller animated details stay lightweight.
  fixed.traverse(object => {
    if (!object.isMesh || object.material.transparent) return;
    if (object.geometry === ball || object.geometry === cone) object.castShadow = object.scale.y >= .72;
    if (object.geometry === box) object.castShadow = object.scale.y >= 1.35;
  });
  for (const moving of [scope, ...banners, ...canopies]) town.attach(moving);
  const gardenPosition = places.find(place => place.id === 'garden');
  const waterFlowers = animateGarden(groupAt(town, gardenPosition.x, 0, gardenPosition.z));
  batchStatic(fixed);

  return {
    town, mount: park.mount,
    animate(time, effect, dusk = 0) {
      const strength = effect?.strength || 0;
      lanternGlow.time.value = time;
      lanternGlow.dusk.value = dusk;
      canopies.forEach((canopy, i) => {
        canopy.rotation.z = .047 * Math.sin(time * 1.18 + i * .82);
        canopy.rotation.x = .025 * Math.cos(time * .89 + i);
      });
      banners.forEach((banner, i) => {
        banner.rotation.y = .23 + .29 * Math.sin(time * 2.15 + i * .8);
        banner.rotation.z = .07 * Math.sin(time * 2.72 + i);
      });
      plaza(time, effect?.id === 'plaza' ? strength : 0);
      scopeMotion(time, effect?.id === 'observatory' ? Math.sin(Math.PI * strength) : 0);
      waterFlowers(time, effect?.id === 'garden' ? strength : 0);
      park.animate(time);
      swing(time);
      points.forEach(([x, z, phase], i) => {
        sparkle.position.set(x + Math.cos(time * .34 + phase) * .62, .74 + (1 + Math.sin(time * .7 + phase)) * .57, z + Math.sin(time * .44 + phase) * .76);
        sparkle.scale.setScalar(.032 + (1 + Math.sin(time * 1.8 + phase)) * .039);
        sparkle.updateMatrix();
        fireflies.setMatrixAt(i, sparkle.matrix);
      });
      fireflies.instanceMatrix.needsUpdate = true;
      currents.forEach((current, i) => {
        const t = (time * .027 + i / currents.length) % 1;
        const point = stream.getPointAt(t);
        const heading = stream.getTangentAt(t);
        current.position.set(point.x + heading.z * (i % 3 - 1) * .61, .086, point.z - heading.x * (i % 3 - 1) * .61);
        current.rotation.y = Math.atan2(heading.x, heading.z);
      });
    },
  };
}

export function landmarkColliders() {
  const parent = new T.Group();
  const mat = new T.MeshBasicMaterial();
  const meshes = places.map(place => {
    const mesh = new T.Mesh(box, mat);
    mesh.position.set(place.x, place.h / 2, place.z);
    mesh.scale.set(place.w, place.h, place.d);
    mesh.userData.place = place;
    parent.add(mesh);
    return mesh;
  });
  parent.updateMatrixWorld(true);
  return meshes;
}
