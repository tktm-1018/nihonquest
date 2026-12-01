/**
 * モンスターごとの「たたかう」の 動き（Battle.ts から よぶ）。見た目だけで、ゲームの 計算には さわらない。
 * かまえの 絵（<id>.atk）が ある 青森の 30 体は、その 絵に あわせた 自分だけの こうげきを する：
 *  きる（刀）・つく（やり・さお）・まわし切り（大将）・なげる（もっている 物）・はっぱ・かぜ・ほうし・
 *  ドシン（こぶし）・とびこみ（魚・鳥）・かみつき（竜）・ころがる（りんご・せんべい）・花びら。
 * ここに ない モンスターは いままでどおり（敵は ひっかく・たいあたり・かみつく、仲間は たいあたり）。
 */
import type Phaser from 'phaser';
import { FINE } from '../../rendering/battle/fine';
import { fxArt, type FxKind } from '../../rendering/battle/fxArt';
import { BACKDROP_SCALE } from '../../rendering/battle/pixelArt';
import { addFineImage } from '../../rendering/sheet';
import { tweenPromise } from './tweenPromise';

type Actor = Phaser.GameObjects.Image;
interface Pt {
  x: number;
  y: number;
}
/** あいてに 当たった ときの しるし（motions.ts の EnemyStyle と おなじ） */
type EnemyStyle = 'claw' | 'bite' | 'bash' | 'quake' | 'skill';
/** なげる モチーフの アイコン（motions.ts の MotifFx の 一部） */
interface MotifIcon {
  icon: string;
  iconScale: number;
}
/** つかう 体の 動き・きめ（motions.ts の Motions が もつ。循環 import を さけて 形だけ 書く） */
interface MoveFx {
  swing(kind: 'cross' | 'thrust' | 'spin', at: Pt, tint: number): Promise<void>;
  dash(sp: Actor, dx: number): Promise<void>;
  stomp(sp: Actor, dx: number, baseY: number): Promise<void>;
  hopTo(sp: Actor, x: number, baseY: number, h: number, ms: number): Promise<void>;
  hop(sp: Actor, baseY: number): Promise<void>;
  impact(at: Pt, tint: number, big: boolean): void;
}

const S = BACKDROP_SCALE;
const P = S / FINE;
const snap = (v: number): number => Math.round(v / S) * S;

export type MoveKind =
  | 'slash'
  | 'thrust'
  | 'spin'
  | 'toss'
  | 'leaf'
  | 'gust'
  | 'spore'
  | 'slam'
  | 'dive'
  | 'bite'
  | 'roll'
  | 'petal';

export interface SignatureMove {
  kind: MoveKind;
  /** 光・かけらの 色 */
  tint: number;
  /** なげる 物（toss）。なければ モチーフの アイコン */
  item?: FxKind;
}

const m = (kind: MoveKind, tint: number, item?: FxKind): SignatureMove => ({ kind, tint, item });

/** かまえの 絵に あわせた こうげき（id → 動き） */
const SIGNATURE: Readonly<Record<string, SignatureMove>> = {
  'aomori-bunakko': m('leaf', 0x8fe36f),
  'aomori-buna-taiju': m('leaf', 0x5fc24f),
  'aomori-doguukun': m('slam', 0xe2b27a),
  'aomori-dogu-jin': m('slam', 0xf0c88a),
  'aomori-himemassu': m('dive', 0x80c6ff),
  'aomori-himemasu-lord': m('bite', 0xff8a7a),
  'aomori-hachiro-ryu': m('bite', 0x6fe0c8),
  'aomori-itakodori': m('gust', 0xc8a8ff),
  'aomori-kaza-mimizuku': m('gust', 0xa4f0e2),
  'aomori-kokeppi': m('spore', 0x8fe36f),
  'aomori-oirase-kokejin': m('slam', 0x9fd88a),
  'aomori-magurodo': m('thrust', 0xd8ecff),
  'aomori-kuro-magurodo': m('slash', 0x80c6ff),
  'aomori-nebutan': m('toss', 0xff9e5e),
  'aomori-nebuta-musha': m('slash', 0xffd75a),
  'aomori-nebuta-taisho': m('spin', 0xffd75a),
  'aomori-midboss-nebuta-taisho': m('spin', 0xff9e5e),
  'aomori-ringoron': m('roll', 0xff6b6b),
  'aomori-ringo-knight': m('slash', 0xff8a7a),
  'aomori-sakurapon': m('petal', 0xffb3d1),
  'aomori-hanaikada': m('thrust', 0xffb3d1),
  'aomori-oka-musha': m('thrust', 0xffd75a),
  'aomori-senbein': m('roll', 0xe2b27a),
  'aomori-nabe-shogun': m('toss', 0xff9e5e, 'drop'),
  'aomori-tsugaru-nurin': m('toss', 0xffd75a),
  'aomori-nuri-kagayaki': m('toss', 0xfff3a3),
  'aomori-umi-nyan': m('dive', 0xffffff),
  'aomori-umineko-taicho': m('dive', 0xd8ecff),
  'aomori-boss-tsugaru-no-nushi': m('bite', 0x80c6ff),
  'aomori-lastboss-tsugaru-tamenobu': m('spin', 0xff6b6b),
};

export function signatureOf(monsterId: string | undefined): SignatureMove | undefined {
  return monsterId ? SIGNATURE[monsterId] : undefined;
}

/** あいてに 当たった ときの しるし（敵の こうげきが 味方に 当たったとき Motions.enemyHit に わたす） */
const MARK: Record<MoveKind, EnemyStyle> = {
  slash: 'claw',
  thrust: 'bash',
  spin: 'quake',
  toss: 'bash',
  leaf: 'claw',
  gust: 'claw',
  spore: 'skill',
  slam: 'quake',
  dive: 'bash',
  bite: 'bite',
  roll: 'bash',
  petal: 'skill',
};

export class SignatureMoves {
  constructor(
    private readonly scene: Phaser.Scene,
    private readonly fx: MoveFx,
  ) {}

  /** その モンスターだけの こうげきが あれば して、当たった ときの しるしを かえす（なければ null で 何も しない） */
  async tryPlay(
    id: string | undefined,
    sp: Phaser.GameObjects.Image,
    to: Pt,
    motif: MotifIcon | null,
  ): Promise<EnemyStyle | null> {
    const mv = signatureOf(id);
    return mv ? this.play(mv, sp, to, motif) : null;
  }

  /**
   * sp が to（あいての 体の まんなか）へ こうげきする。当たる しゅんかんまで まって、当たった ときの しるしを かえす。
   * motif は なげる 物が きまって いない とき（toss）に とばす モチーフの アイコン
   */
  async play(
    mv: SignatureMove,
    sp: Phaser.GameObjects.Image,
    to: Pt,
    motif: MotifIcon | null,
  ): Promise<EnemyStyle> {
    const dir = to.x >= sp.x ? 1 : -1;
    // とびだす きょり：あいてまでの 3 わり（遠すぎない ように）
    const reach = Math.min(Math.abs(to.x - sp.x) * 0.3, 30 * S) * dir;
    const from: Pt = { x: sp.x, y: sp.y - sp.displayHeight * 0.6 };
    const { tint } = mv;
    switch (mv.kind) {
      case 'slash':
        await this.step(sp, reach, -3 * S, 110);
        await this.fx.swing('cross', to, tint);
        await this.step(sp, 0, 0, 160);
        break;
      case 'thrust':
        await Promise.all([
          this.fx.dash(sp, reach * 1.2),
          this.later(70, () => this.fx.swing('thrust', to, tint)),
        ]);
        break;
      case 'spin':
        await this.fx.stomp(sp, reach, sp.y);
        await this.fx.swing('spin', to, tint);
        break;
      case 'toss': {
        await this.step(sp, -4 * S * dir, 0, 90);
        const fly = mv.item
          ? this.flyFx(mv.item, from, to, 380, 20 * S, tint)
          : motif
            ? this.flyKey(motif.icon, from, to, 380, 20 * S, P * motif.iconScale * 1.5)
            : this.flyFx('orb', from, to, 380, 20 * S, tint);
        await Promise.all([this.step(sp, 2 * S * dir, 0, 90).then(() => this.step(sp, 0, 0, 120)), fly]);
        this.fx.impact(to, tint, true);
        break;
      }
      case 'leaf':
        await Promise.all([
          this.wiggle(sp, 6, 3),
          ...[0, 1, 2, 3, 4].map((i) =>
            this.flyFx(
              'leaf',
              this.near(from, i),
              this.near(to, i + 2),
              360,
              (8 + i * 3) * S,
              tint,
              i * 60,
              3 * S,
            ),
          ),
        ]);
        break;
      case 'gust':
        await Promise.all([
          this.fx.hop(sp, sp.y),
          ...[0, 1, 2, 3].map((i) =>
            this.flyFx('wind', this.near(from, i), this.near(to, i), 240, 0, tint, i * 70, 2 * S),
          ),
        ]);
        this.fx.impact(to, tint, false);
        break;
      case 'spore':
        await Promise.all([
          this.squash(sp),
          ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) =>
            this.flyFx(
              'leafbit',
              this.near(from, i),
              this.near(to, i),
              460,
              (14 + (i % 3) * 6) * S,
              tint,
              i * 40,
              2 * S,
            ),
          ),
        ]);
        break;
      case 'slam':
        await this.fx.stomp(sp, reach, sp.y);
        break;
      case 'dive': {
        const [x0, y0] = [sp.x, sp.y];
        await this.fx.hopTo(sp, x0 + reach * 1.6, y0, 26 * S, 300);
        this.fx.impact(to, tint, false);
        await this.fx.hopTo(sp, x0, y0, 10 * S, 240);
        break;
      }
      case 'bite':
        await this.step(sp, reach * 0.6, -2 * S, 90);
        await this.step(sp, reach * 0.2, 0, 70);
        await this.step(sp, reach, -2 * S, 80);
        await this.step(sp, 0, 0, 160);
        break;
      case 'roll':
        await this.roll(sp, reach * 1.5);
        break;
      case 'petal':
        await Promise.all([
          this.fx.hop(sp, sp.y),
          ...[0, 1, 2, 3, 4, 5].map((i) =>
            this.flyFx(
              'twinkle',
              this.near(from, i),
              this.near(to, i),
              420,
              (10 + i * 2) * S,
              tint,
              i * 50,
              4 * S,
            ),
          ),
        ]);
        this.fx.impact(to, tint, false);
        break;
    }
    return MARK[mv.kind];
  }

  // ───────────────────────── 体の 動き ─────────────────────────

  /** もとの 位置から (dx, dy) へ うごく（0, 0 で もとに もどる）。もとの 位置は 最初に よんだ とき おぼえる */
  private home = new WeakMap<Phaser.GameObjects.Image, Pt>();
  private step(sp: Phaser.GameObjects.Image, dx: number, dy: number, ms: number): Promise<void> {
    const h = this.home.get(sp) ?? { x: sp.x, y: sp.y };
    if (dx === 0 && dy === 0) this.home.delete(sp);
    else this.home.set(sp, h);
    return this.tween({ targets: sp, x: h.x + dx, y: h.y + dy, duration: ms, ease: 'Quad.easeOut' });
  }

  /** 左右に ゆれる（はっぱを ふる） */
  private wiggle(sp: Phaser.GameObjects.Image, deg: number, times: number): Promise<void> {
    return this.tween({
      targets: sp,
      angle: { from: -deg, to: deg },
      duration: 70,
      yoyo: true,
      repeat: times - 1,
    }).then(() => void sp.setAngle(0));
  }

  /** ぎゅっと ちぢんで ぽんと ひろがる（ほうしを ふきだす） */
  private squash(sp: Phaser.GameObjects.Image): Promise<void> {
    const [sx, sy] = [sp.scaleX, sp.scaleY];
    return this.tween({ targets: sp, scaleX: sx * 1.15, scaleY: sy * 0.85, duration: 120, yoyo: true }).then(
      () => void sp.setScale(sx, sy),
    );
  }

  /** ころがって つっこむ（体の まんなかで まわる）→ もどる */
  private async roll(sp: Phaser.GameObjects.Image, dx: number): Promise<void> {
    const [ox, oy] = [sp.originX, sp.originY];
    const [x0, y0] = [sp.x, sp.y];
    // 足もと基準の まま まわすと 体が 大きく ふれるので、まんなかを じくに する
    sp.setOrigin(0.5, 0.5).setPosition(x0, y0 - sp.displayHeight * (oy - 0.5));
    const cy = sp.y;
    await this.tween({
      targets: sp,
      x: x0 + dx,
      angle: 360 * Math.sign(dx),
      duration: 260,
      ease: 'Quad.easeIn',
    });
    sp.setAngle(0);
    await this.tween({ targets: sp, x: x0, y: cy, duration: 220, ease: 'Quad.easeOut' });
    sp.setOrigin(ox, oy).setPosition(x0, y0);
  }

  // ───────────────────────── とぶ もの ─────────────────────────

  /** まわりに すこし ずらした 点（いくつも とばす とき かさならない ように） */
  private near(p: Pt, i: number): Pt {
    return { x: p.x + (((i * 5) % 3) - 1) * 5 * S, y: p.y + (((i * 3) % 4) - 1.5) * 4 * S };
  }

  private flyFx(
    kind: FxKind,
    from: Pt,
    to: Pt,
    ms: number,
    arc: number,
    tint: number,
    delay = 0,
    wave = 0,
  ): Promise<void> {
    const key = `bt.fx.${kind}`;
    addFineImage(this.scene.textures, key, () => fxArt(kind));
    return this.fly(
      this.scene.add.image(snap(from.x), snap(from.y), key).setScale(P).setTint(tint),
      from,
      to,
      ms,
      arc,
      delay,
      wave,
      false,
    );
  }

  private flyKey(key: string, from: Pt, to: Pt, ms: number, arc: number, scale: number): Promise<void> {
    return this.fly(
      this.scene.add.image(snap(from.x), snap(from.y), key).setScale(scale),
      from,
      to,
      ms,
      arc,
      0,
      0,
      true,
    );
  }

  private fly(
    im: Phaser.GameObjects.Image,
    from: Pt,
    to: Pt,
    ms: number,
    arc: number,
    delay: number,
    wave: number,
    spin: boolean,
  ): Promise<void> {
    im.setDepth(24).setVisible(false);
    return this.wait(delay)
      .then(() => {
        im.setVisible(true);
        return this.counter(ms, (t) => {
          const x = from.x + (to.x - from.x) * t;
          const y =
            from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * arc + Math.sin(t * Math.PI * 3) * wave;
          im.setPosition(snap(x), snap(y));
          if (spin) im.setAngle(t * 540);
        });
      })
      .then(() => void im.destroy());
  }

  // ───────────────────────── 道具 ─────────────────────────

  private async later(ms: number, f: () => Promise<void>): Promise<void> {
    await this.wait(ms);
    await f();
  }

  private counter(ms: number, onUpdate: (t: number) => void): Promise<void> {
    return tweenPromise(this.scene.tweens, {
      targets: { t: 0 },
      t: 1,
      duration: ms,
      onUpdate: (tw) => onUpdate(tw.progress),
    });
  }

  private tween(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return tweenPromise(this.scene.tweens, cfg);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, () => resolve()));
  }
}
