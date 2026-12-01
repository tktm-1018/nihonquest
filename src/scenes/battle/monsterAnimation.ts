import type Phaser from 'phaser';
import { existingAssetUrl } from '../../rendering/assetCatalog';
import { monsterAnimationSpec } from '../../rendering/monsterAnimation';
import { idleFrameCanvases } from '../../rendering/battle/idleFrames';

type BattleImage = Phaser.GameObjects.Image;

export function preloadMonsterAnimation(scene: Phaser.Scene, id: string): void {
  const spec = monsterAnimationSpec(id);
  const url = spec && existingAssetUrl(spec.path);
  if (spec && url && !scene.textures.exists(spec.key))
    scene.load.spritesheet(spec.key, url, {
      frameWidth: spec.frameWidth,
      frameHeight: spec.frameHeight,
    });
}

/** Imageと同じ描画面を持つSpriteへ、制作済みのキャラだけ切り替える。 */
export function createMonsterSprite(
  scene: Phaser.Scene,
  id: string,
  x: number,
  y: number,
  fallbackKey: string,
): BattleImage {
  const spec = monsterAnimationSpec(id);
  if (!spec || !scene.textures.exists(spec.key)) return scene.add.image(x, y, fallbackKey);
  const idle = `${spec.key}.idle`;
  const attack = `${spec.key}.attack`;
  if (!scene.anims.exists(idle)) {
    scene.anims.create({
      key: idle,
      frames: spec.idle.map((frame) => ({ key: spec.key, frame })),
      frameRate: 5,
      repeat: -1,
      repeatDelay: 1200,
    });
    scene.anims.create({
      key: attack,
      frames: spec.attack.map((frame) => ({ key: spec.key, frame })),
      frameRate: 10,
    });
  }
  const sprite = scene.add.sprite(x, y, spec.key, 0);
  sprite.setData('monsterIdle', idle);
  sprite.setData('monsterAttack', attack);
  sprite.on('animationcomplete', (animation: Phaser.Animations.Animation) => {
    if (animation.key === attack && sprite.active && sprite.alpha > 0.35) sprite.play(idle);
  });
  sprite.play(idle);
  return sprite;
}

export function playMonsterIdle(sprite: BattleImage): boolean {
  const key = sprite.getData('monsterIdle') as string | undefined;
  if (!key || !('anims' in sprite)) return false;
  (sprite as Phaser.GameObjects.Sprite).play(key, true);
  return true;
}

export function startMonsterIdle(scene: Phaser.Scene, sprite: BattleImage): void {
  if (playMonsterIdle(sprite)) return;
  scene.tweens.add({
    targets: sprite,
    scaleY: sprite.scaleY * 0.95,
    duration: 460,
    yoyo: true,
    repeat: -1,
    ease: 'Stepped',
    easeParams: [1],
  });
}

export function playMonsterAttack(sprite: BattleImage): void {
  const key = sprite.getData('monsterAttack') as string | undefined;
  if (key && 'anims' in sprite) (sprite as Phaser.GameObjects.Sprite).play(key);
}

export function stopMonsterAnimation(sprite: BattleImage): void {
  if (!('anims' in sprite)) return;
  (sprite as Phaser.GameObjects.Sprite).anims.stop();
  // 待機の コマ（のびる・ちぢむ・まばたき）の とちゅうで とめたら、ふだんの 絵に もどす
  const base = sprite.getData(IDLE_BASE) as string | undefined;
  if (base && sprite.texture.key !== base && sprite.texture.key.startsWith(`${base}.i.`))
    sprite.setTexture(base);
}

const IDLE_BASE = 'idleBase';

/**
 * 自分で 描いた 1 枚の 絵（baseKey）から 待機の コマを 作って、sprite の 待機アニメに する（rendering/battle/idleFrames.ts）。
 * いまこーの リンゴロンと 同じ ならび・はやさ：ふだん → のびる → ふだん → ちぢむ → ふだん → まばたき → ふだん を
 * 1 秒 5 コマで、1.2 秒 やすんで くりかえす。blink = false（うしろ姿）は まばたき なし
 */
export function attachBreathingIdle(
  scene: Phaser.Scene,
  sprite: BattleImage,
  baseKey: string,
  blink: boolean,
): void {
  const key = `${baseKey}.breath`;
  if (!scene.anims.exists(key)) {
    const frames = idleFrameCanvases(
      scene.textures.get(baseKey).getSourceImage() as HTMLCanvasElement,
      blink,
    );
    const add = (name: string, canvas: HTMLCanvasElement): string => {
      const k = `${baseKey}.i.${name}`;
      if (!scene.textures.exists(k)) scene.textures.addCanvas(k, canvas);
      return k;
    };
    const stretch = add('stretch', frames.stretch);
    const squash = add('squash', frames.squash);
    const closed = frames.blink ? add('blink', frames.blink) : baseKey;
    scene.anims.create({
      key,
      frames: [baseKey, stretch, baseKey, squash, baseKey, closed, baseKey].map((k) => ({ key: k })),
      frameRate: 5,
      repeat: -1,
      repeatDelay: 1200,
    });
  }
  sprite.setData('monsterIdle', key);
  sprite.setData(IDLE_BASE, baseKey);
}

/** 絵を かえる（ボスの 第 2 形態・ふりむき など）。待機アニメも その 絵で 作りなおして、うごいて いたら つづける */
export function retextureMonster(
  scene: Phaser.Scene,
  sprite: BattleImage,
  key: string,
  blink: boolean,
): void {
  const playing = 'anims' in sprite && (sprite as Phaser.GameObjects.Sprite).anims.isPlaying;
  stopMonsterAnimation(sprite);
  sprite.setTexture(key);
  attachBreathingIdle(scene, sprite, key, blink);
  if (playing) playMonsterIdle(sprite);
}
