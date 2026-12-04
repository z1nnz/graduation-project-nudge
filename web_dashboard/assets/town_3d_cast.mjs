import * as T from './vendor/three.module.min.js';
import './sprite_player.js?v=1';

const { character, frameAt, CATALOG } = globalThis.NudgeSpritePlayer;
const loader = new T.TextureLoader();
const shadeGeometry = new T.CircleGeometry(.53, 18).rotateX(-Math.PI / 2);
const shadeMaterial = new T.MeshBasicMaterial({
  color: 0x2d1f33, opacity: .23, transparent: true, depthWrite: false,
});

function characterBillboard(id, height, invalidate) {
  const info = character(id);
  const texture = loader.load(info.src, invalidate);
  texture.colorSpace = T.SRGBColorSpace;
  texture.minFilter = T.LinearFilter;
  texture.magFilter = T.NearestFilter;
  texture.generateMipmaps = false;
  const inset = .5 / CATALOG.frameSize;
  texture.repeat.set((1 - 2 * inset) / info.columns, (1 - 2 * inset) / info.rows);
  const sprite = new T.Sprite(new T.SpriteMaterial({
    map: texture, toneMapped: false, alphaTest: .18, depthWrite: true,
  }));
  // The artwork leaves a four-pixel bottom margin below the boots.
  sprite.center.set(.5, .04);
  sprite.scale.set(height, height, 1);
  const object = new T.Group();
  object.add(sprite);
  const shadow = new T.Mesh(shadeGeometry, shadeMaterial);
  shadow.position.y = .035;
  shadow.scale.set(1, 1, .68);
  object.add(shadow);

  let previousAnimation;
  let previousFrame = -1;
  function play(name, seconds) {
    const clip = info.animations[name] || info.animations.idle;
    const frame = frameAt(seconds * 1000, clip.frames, clip.fps, clip.loop);
    if (previousAnimation === clip && frame === previousFrame) return;
    previousAnimation = clip;
    previousFrame = frame;
    texture.offset.set((frame + inset) / info.columns, 1 - (clip.row + 1 - inset) / info.rows);
  }
  play('idle', 0);
  return { object, sprite, shadow, play };
}

export function buildTownCast(scene, invalidate) {
  const companion = characterBillboard('companion', 2.3, invalidate);
  scene.add(companion.object);
  const residents = [
    { id: 'scroll', x: -8.7, z: -1.05, dx: 1.45, dz: .1, period: 11, phase: .26 },
    { id: 'chestnut', x: -17, z: 13.51, dx: 1.5, dz: .63, period: 10, phase: .61 },
    { id: 'bounce', x: 10.7, z: 14.85, dx: -1.6, dz: .71, period: 9, phase: .34 },
    { id: 'sprout', x: 22.8, z: 21, dx: 1.8, dz: -.35, period: 12, phase: .57 },
    { id: 'inky', x: 20.2, z: 3.4, dx: 1.49, dz: .38, period: 13, phase: .11 },
  ].map(resident => {
    const actor = characterBillboard(resident.id, 1.92, invalidate);
    scene.add(actor.object);
    return { ...resident, ...actor };
  });

  function animate(time, tour, position, moving, direction, riding) {
    for (const actor of residents) {
      const cycle = (time / actor.period + actor.phase) % 1;
      const progress = (.5 - .5 * Math.cos(cycle * 2 * Math.PI));
      actor.object.position.set(actor.x + actor.dx * progress, .04, actor.z + actor.dz * progress);
      const motion = Math.sin(cycle * 2 * Math.PI);
      const clip = Math.abs(motion) < .27 ? 'idle' : motion * actor.dx > 0 ? 'walk_right' : 'walk_left';
      actor.play(clip, time);
    }
    companion.shadow.visible = !riding;
    if (!tour) {
      const axis = Math.abs(direction.x) >= Math.abs(direction.y);
      const clip = axis ? (direction.x < 0 ? 'walk_left' : 'walk_right') :
        (direction.y < 0 ? 'walk_up' : 'walk_down');
      companion.play(moving ? clip : 'idle', time);
      return;
    }

    // A short promenade around the fountain, with a pause to greet visitors.
    const cycle = time % 16;
    if (cycle < 4.5 || cycle >= 14) {
      companion.object.position.set(position.x - 2.9, .12, position.y - .65);
      const greet = cycle >= 1.05 && cycle < 2.1;
      companion.play(greet ? 'wave' : 'idle', greet ? cycle - 1.05 : time);
    } else {
      const direction = cycle < 9.3 ? 1 : -1;
      const progress = direction === 1 ? (cycle - 4.5) / 4.8 : (14 - cycle) / 4.7;
      companion.object.position.set(position.x - 2.9 + progress * 5.8, .12, position.y - .65 + Math.sin(progress * Math.PI) * .68);
      companion.play(direction === 1 ? 'walk_right' : 'walk_left', cycle);
    }
  }
  return { companion, animate };
}
