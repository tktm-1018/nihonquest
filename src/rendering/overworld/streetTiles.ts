/**
 * フィールドの 町の 通りの 建物・かざり・石だたみ（481〜。番号は src/shared/streetBuildings.ts）。
 * お店ごとに 形・大きさ・屋根が ちがう（同じ 形が ならばない）。すきまを うめる 家と、ふんすい・街灯 などの かざりも。
 * 建物と かざりは「すけ」（decor レイヤーで 地面の 上に 重ねる）。色は NQ-48 だけ。輪郭は ink。
 */
import { NQ } from '../palette';
import { STREET_FIRST, STREET_PAVING, STREET_SPECS, type StreetKind } from '../../shared/streetBuildings';
import type { Rect, TileApi } from './townTiles';

/** 輪郭の 太さ（こまかい タイルでは 0.5 = 1 ドット） */
const L = 0.5;

/** ink の わくで かこんだ 四角 */
const box = (r: Rect, x: number, y: number, w: number, h: number, fill: string, line: string = NQ.ink) => {
  r(x, y, w, h, line);
  r(x + L, y + L, w - 2 * L, h - 2 * L, fill);
};

/** だ円（cx・cy 中心、rx・ry 半径）を 1 行ずつ ぬる。top なら 上 半分だけ */
const oval = (r: Rect, cx: number, cy: number, rx: number, ry: number, col: string, top = false) => {
  for (let y = Math.ceil(cy - ry); y <= Math.floor(top ? cy : cy + ry); y++) {
    const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2)));
    if (hw > 0) r(Math.round(cx - hw), y, hw * 2, 1, col);
  }
};

/** まど（わく・ガラス・光の すじ） */
const win = (r: Rect, x: number, y: number, w: number, h: number, frame: string, glass: string = NQ.sky) => {
  box(r, x, y, w, h, frame);
  r(x + 2, y + 2, w - 4, h - 4, glass);
  r(x + 3, y + 2, Math.max(1, Math.floor((w - 6) / 3)), 1, NQ.white);
  r(x + 2, y + 3, 1, Math.max(1, Math.floor((h - 6) / 3)), NQ.white);
};

/** こうしの まど（しょうじ・ざしき） */
const lattice = (r: Rect, x: number, y: number, w: number, h: number, frame: string, paper: string) => {
  box(r, x, y, w, h, frame);
  r(x + 2, y + 2, w - 4, h - 4, paper);
  for (let k = x + 5; k < x + w - 2; k += 4) r(k, y + 2, 1, h - 4, frame);
  for (let k = y + 5; k < y + h - 2; k += 4) r(x + 2, k, w - 4, 1, frame);
};

/**
 * かわらの 屋根（top から bottom。上ほど 内がわに すぼむ 寄棟）。
 * base の 地に line の 段、ticks の たての すじ、いちばん上に むね
 */
const kawara = (
  r: Rect,
  w: number,
  top: number,
  bottom: number,
  slope: number,
  base: string,
  line: string,
  ridge: string,
) => {
  for (let y = top; y <= bottom; y++) {
    const inset = Math.max(0, Math.round((slope - (y - top)) * 1.1));
    r(inset, y, w - inset * 2, 1, NQ.ink);
    if (w - inset * 2 > 2) r(inset + 1, y, w - inset * 2 - 2, 1, (y - top) % 5 === 4 ? line : base);
    if ((y - top) % 5 !== 4)
      for (let x = inset + 3 + (Math.floor((y - top) / 5) % 2) * 3; x < w - inset - 2; x += 6)
        r(x, y, 1, 1, line);
  }
  const ri = Math.round(slope * 1.1);
  r(ri - 2, top - 2, w - ri * 2 + 4, 3, NQ.ink);
  r(ri - 1, top - 1, w - ri * 2 + 2, 1, ridge);
};

/** れんが（x・y から w×h。目地は ずらす） */
const bricks = (r: Rect, x: number, y: number, w: number, h: number, base: string, joint: string) => {
  r(x, y, w, h, base);
  for (let k = y + 3; k < y + h; k += 4) r(x, k, w, 1, joint);
  for (let row = 0; y + row * 4 < y + h; row++)
    for (let k = x + (row % 2 ? 2 : 5); k < x + w; k += 6)
      r(k, y + row * 4, 1, Math.min(3, h - row * 4), joint);
};

type Draw = (r: Rect, W: number, H: number) => void;

const ART: Record<StreetKind, Draw> = {
  // ───── お店：平らな 屋根・青い 看板・赤白の ひさし・大きな ガラス ─────
  shop: (r, W) => {
    // 屋上（室外機）
    box(r, 0, 3, W, 14, NQ.silver);
    r(1, 4, W - 2, 2, NQ.cloud);
    box(r, 8, 0, 16, 10, NQ.cloud);
    oval(r, 16, 5, 3, 3, NQ.gray);
    r(15, 4, 2, 2, NQ.slate);
    box(r, 72, 1, 12, 9, NQ.cloud);
    r(74, 3, 8, 1, NQ.silver);
    r(74, 6, 8, 1, NQ.silver);
    // 看板の 帯
    box(r, 0, 15, W, 16, NQ.azure);
    r(1, 16, W - 2, 2, NQ.sky);
    r(1, 26, W - 2, 2, NQ.white);
    r(1, 28, W - 2, 2, NQ.orange);
    for (const [x, w] of [
      [58, 4],
      [64, 6],
      [72, 3],
      [77, 5],
      [84, 4],
    ] as const) {
      r(x, 19, w, 5, NQ.white);
      r(x, 23, w, 1, NQ.blue);
    }
    // かべ
    box(r, 0, 30, W, 34, NQ.paper);
    // 大きな ガラス（品物の たな が 見える）
    for (const [x, w] of [
      [4, 26],
      [50, 42],
    ] as const) {
      win(r, x, 40, w, 19, NQ.silver, NQ.ice);
      for (let k = x + 3; k < x + w - 3; k += 4) {
        r(k, 47, 2, 3, [NQ.red, NQ.gold, NQ.leaf, NQ.violet][(k >> 2) % 4]!);
        r(k + 1, 53, 2, 3, [NQ.orange, NQ.sky, NQ.blush, NQ.lime][(k >> 2) % 4]!);
      }
      r(x + 2, 51, w - 4, 1, NQ.silver);
      r(x + 2, 57, w - 4, 1, NQ.silver);
    }
    // ポスター
    box(r, 56, 42, 8, 9, NQ.cream);
    r(58, 44, 4, 3, NQ.red);
    // 自動ドア（とびらの マス）
    box(r, 32, 38, 16, 26, NQ.slate);
    r(34, 40, 12, 22, NQ.ice);
    r(39, 40, 2, 22, NQ.silver);
    r(35, 41, 2, 6, NQ.white);
    // 赤白の ひさし
    for (let x = 1; x < W - 1; x += 8) {
      r(x, 31, 4, 6, NQ.red);
      r(x + 4, 31, 4, 6, NQ.white);
      r(x + 1, 37, 2, 1, NQ.red);
      r(x + 5, 37, 2, 1, NQ.cloud);
    }
    r(0, 31, W, 1, NQ.ink);
    // 足もと
    r(1, 61, W - 2, 2, NQ.silver);
  },
  // ───── 宿屋：かわらの 大きな 屋根・こうしの まど・のれん・ちょうちん ─────
  inn: (r, W) => {
    kawara(r, W, 6, 41, 16, NQ.denim, NQ.navy, NQ.slate);
    // むねの 両はしの かざり
    for (const x of [18, W - 22]) {
      box(r, x, 0, 4, 6, NQ.gold);
    }
    // のき
    box(r, 0, 40, W, 5, NQ.bark);
    // かべと はしら
    box(r, 2, 44, W - 4, 36, NQ.beige);
    for (const x of [2, 26, 84, W - 6]) r(x, 44, 4, 36, NQ.brown);
    r(2, 44, W - 4, 3, NQ.brown);
    lattice(r, 7, 52, 16, 16, NQ.brown, NQ.cream);
    lattice(r, 89, 52, 16, 16, NQ.brown, NQ.cream);
    // 入口（くらい 土間・引き戸）
    box(r, 34, 48, 44, 32, NQ.bark);
    lattice(r, 38, 58, 17, 22, NQ.brown, NQ.sand);
    lattice(r, 57, 58, 17, 22, NQ.brown, NQ.sand);
    // のれん（3 まい。まん中に しろい まる）
    for (const x of [36, 48, 62]) {
      r(x, 47, 13, 12, NQ.ink);
      r(x + 1, 47, 11, 11, NQ.indigo);
    }
    oval(r, 56, 52, 3, 3, NQ.white);
    // ちょうちん
    for (const x of [28, 78]) {
      r(x + 2, 46, 2, 2, NQ.ink);
      box(r, x, 48, 6, 10, NQ.red);
      r(x + 1, 49, 4, 1, NQ.bark);
      r(x + 1, 56, 4, 1, NQ.bark);
      r(x + 1, 51, 1, 3, NQ.vermilion);
    }
    // ふみいし
    r(36, 77, 40, 3, NQ.silver);
    // はちうえの 松
    for (const x of [6, 90]) {
      box(r, x + 4, 72, 8, 8, NQ.brick);
      oval(r, x + 8, 70, 7, 4, NQ.green);
      oval(r, x + 7, 69, 4, 2, NQ.leaf);
    }
  },
  // ───── かじや：れんがの えんとつ・板の 屋根・石の かべ・ほのおの 窓 ─────
  smith: (r, W) => {
    // 屋根（こげ茶の 板）
    box(r, 0, 10, W, 20, NQ.brown);
    for (let y = 14; y < 29; y += 4) r(1, y, W - 2, 1, NQ.bark);
    for (let x = 6; x < W; x += 10) r(x, 11, 1, 18, NQ.amber);
    r(1, 11, W - 2, 1, NQ.tan);
    // えんとつと けむり
    box(r, 58, 6, 12, 22, NQ.brick);
    bricks(r, 59, 7, 10, 20, NQ.brick, NQ.bark);
    box(r, 56, 4, 16, 4, NQ.slate);
    oval(r, 62, 2, 5, 2, NQ.cloud);
    oval(r, 70, 1, 3, 1, NQ.silver);
    // 石の かべ
    box(r, 0, 28, W, 36, NQ.gray);
    for (let y = 29; y < 63; y += 6) {
      r(1, y + 5, W - 2, 1, NQ.slate);
      for (let x = 1 + ((y / 6) % 2) * 5; x < W - 1; x += 10) {
        r(x + 1, y + 1, 7, 3, NQ.silver);
        r(x + 9, y, 1, 5, NQ.slate);
      }
    }
    // ほのおの 窓（中に かなとこ）
    box(r, 5, 36, 22, 20, NQ.bark);
    r(7, 38, 18, 16, NQ.night);
    oval(r, 16, 52, 8, 7, NQ.orange, true);
    oval(r, 16, 52, 5, 4, NQ.yellow, true);
    r(15, 48, 2, 3, NQ.white);
    r(10, 50, 12, 3, NQ.ink);
    r(14, 53, 4, 3, NQ.ink);
    // 木の とびら（鉄の 帯・びょう）
    box(r, 32, 38, 16, 26, NQ.brown);
    r(34, 40, 12, 24, NQ.amber);
    r(39, 40, 2, 24, NQ.brown);
    for (const y of [44, 56]) {
      r(34, y, 12, 2, NQ.slate);
      r(35, y, 1, 1, NQ.silver);
      r(44, y, 1, 1, NQ.silver);
    }
    // たる
    box(r, 64, 50, 12, 14, NQ.brown);
    r(65, 53, 10, 1, NQ.slate);
    r(65, 59, 10, 1, NQ.slate);
    r(66, 51, 2, 11, NQ.tan);
  },
  // ───── 図鑑（はくぶつかん）：みどりの ドーム・白い はしら・かいだん ─────
  dex: (r, W) => {
    oval(r, 40, 27, 23, 22, NQ.ink, true);
    oval(r, 40, 27, 22, 21, NQ.teal, true);
    oval(r, 36, 25, 14, 16, NQ.aqua, true);
    oval(r, 32, 22, 5, 9, NQ.mint, true);
    for (const x of [28, 40, 52]) r(x, 9, 1, 18, NQ.night);
    r(39, 0, 3, 7, NQ.ink);
    r(40, 1, 1, 5, NQ.gold);
    // のきの かざり
    box(r, 0, 24, W, 10, NQ.cloud);
    r(1, 25, W - 2, 2, NQ.white);
    for (let x = 3; x < W - 2; x += 5) r(x, 29, 2, 3, NQ.silver);
    // 正面
    box(r, 2, 33, W - 4, 41, NQ.paper);
    for (const x of [6, 22, 52, 68]) {
      r(x - 1, 34, 8, 3, NQ.cloud);
      r(x, 37, 6, 34, NQ.white);
      r(x + 4, 37, 2, 34, NQ.cloud);
      r(x - 1, 37, 8, 1, NQ.silver);
    }
    for (const x of [13, 59]) {
      win(r, x, 44, 8, 18, NQ.silver);
      r(x + 1, 43, 6, 1, NQ.ink);
    }
    // アーチの とびら
    box(r, 32, 44, 16, 30, NQ.bark);
    oval(r, 40, 47, 7, 4, NQ.amber, true);
    r(33, 47, 14, 27, NQ.amber);
    r(39, 44, 2, 30, NQ.brown);
    r(37, 60, 1, 2, NQ.gold);
    r(42, 60, 1, 2, NQ.gold);
    // かいだん
    for (const [y, c] of [
      [72, NQ.cloud],
      [75, NQ.silver],
      [78, NQ.gray],
    ] as const) {
      r(0, y, W, 3, NQ.ink);
      r(1, y, W - 2, 2, c);
    }
  },
  // ───── たいせんじょう：アーチの 屋根・旗・星の たれまく ─────
  arena: (r, W) => {
    // 旗
    for (const [x, c] of [
      [55, NQ.gold],
      [8, NQ.azure],
      [W - 9, NQ.azure],
    ] as const) {
      const top = x === 55 ? 0 : 12;
      r(x, top, 1, 14, NQ.ink);
      r(x + 1, top, 6, 2, c);
      r(x + 1, top + 2, 4, 2, c);
      r(x + 1, top + 4, 2, 1, c);
    }
    // アーチの 屋根
    oval(r, 56, 38, 54, 28, NQ.ink, true);
    oval(r, 56, 38, 53, 27, NQ.apricot, true);
    oval(r, 56, 39, 51, 25, NQ.vermilion, true);
    for (let x = 12; x < W - 8; x += 12) {
      const hw = Math.round(25 * Math.sqrt(Math.max(0, 1 - ((x - 56) / 51) ** 2)));
      r(x, 39 - hw + 1, 1, hw - 1, NQ.brick);
    }
    // 正面
    box(r, 0, 36, W, 44, NQ.cloud);
    r(1, 37, W - 2, 3, NQ.white);
    // オレンジの ななめ しま（すみ）
    for (let k = 0; k < 4; k++) {
      for (let d = 0; d < 4; d++) {
        r(1 + k * 6 + d, 76 - d * 4, 3, 4, NQ.orange);
        r(W - 4 - k * 6 - d, 76 - d * 4, 3, 4, NQ.orange);
      }
    }
    // 星の たれまく
    for (const x of [14, 78]) {
      box(r, x, 42, 20, 24, NQ.navy);
      r(x + 1, 64, 18, 1, NQ.gold);
      r(x + 9, 47, 2, 3, NQ.gold);
      r(x + 5, 50, 10, 3, NQ.gold);
      r(x + 7, 53, 6, 3, NQ.gold);
      r(x + 6, 56, 3, 3, NQ.gold);
      r(x + 11, 56, 3, 3, NQ.gold);
    }
    // 大きな とびら
    box(r, 42, 50, 28, 30, NQ.slate);
    r(44, 52, 11, 28, NQ.denim);
    r(57, 52, 11, 28, NQ.denim);
    r(45, 53, 3, 8, NQ.sky);
    r(58, 53, 3, 8, NQ.sky);
    r(53, 66, 2, 3, NQ.gold);
    r(57, 66, 2, 3, NQ.gold);
  },
  // ───── とこや：ピンクの 三角屋根・まるい 窓・くるくる ポール ─────
  barber: (r, W) => {
    for (let y = 2; y <= 29; y++) {
      const hw = Math.min(32, 3 + Math.round((y - 2) * 1.15));
      r(32 - hw, y, hw * 2, 1, NQ.ink);
      if (hw > 1) r(33 - hw, y, hw * 2 - 2, 1, (y - 2) % 5 === 4 ? NQ.berry : NQ.blush);
    }
    oval(r, 32, 17, 5, 5, NQ.ink);
    oval(r, 32, 17, 4, 4, NQ.sky);
    r(30, 14, 2, 2, NQ.white);
    // かべ
    box(r, 2, 28, W - 4, 36, NQ.cream);
    r(3, 29, W - 6, 2, NQ.beige);
    // ガラスの とびら
    box(r, 16, 36, 16, 28, NQ.berry);
    r(18, 38, 12, 26, NQ.ice);
    r(19, 39, 2, 8, NQ.white);
    r(28, 50, 1, 3, NQ.gold);
    // ポール
    box(r, 5, 34, 8, 4, NQ.gold);
    box(r, 6, 38, 6, 20, NQ.white);
    for (let y = 39; y < 57; y++) {
      const k = (y * 1) % 6;
      r(7 + (k % 4), y, 1, 1, k < 3 ? NQ.red : NQ.blue);
      r(7 + ((k + 2) % 4), y, 1, 1, k < 3 ? NQ.blue : NQ.red);
    }
    box(r, 5, 57, 8, 4, NQ.gold);
    // まど（カーテン）
    win(r, 36, 48, 22, 12, NQ.berry);
    r(38, 50, 4, 8, NQ.blush);
    r(52, 50, 4, 8, NQ.blush);
    r(3, 61, W - 6, 2, NQ.beige);
  },
  // ───── 和風の 家：はいいろの かわら・白い かべ・しょうじ・引き戸 ─────
  wahouse: (r, W) => {
    kawara(r, W, 4, 29, 12, NQ.gray, NQ.slate, NQ.silver);
    box(r, 0, 28, W, 4, NQ.bark);
    box(r, 2, 31, W - 4, 33, NQ.white);
    for (const x of [2, 40, W - 6]) r(x, 31, 4, 33, NQ.brown);
    lattice(r, 8, 37, 26, 16, NQ.brown, NQ.cream);
    lattice(r, 47, 39, 18, 25, NQ.brown, NQ.sand);
    r(1, 61, W - 2, 3, NQ.gray);
    oval(r, 72, 56, 5, 6, NQ.green);
    oval(r, 71, 55, 3, 3, NQ.leaf);
  },
  // ───── アパート：3 かい建て・ベランダ・屋上の タンク ─────
  apartment: (r, W, H) => {
    r(40, 0, 1, 8, NQ.slate);
    r(52, 0, 1, 8, NQ.slate);
    box(r, 38, 0, 16, 7, NQ.cloud);
    r(40, 2, 12, 1, NQ.silver);
    box(r, 0, 6, W, H - 6, NQ.sand);
    r(1, 7, W - 2, 3, NQ.beige);
    r(1, 10, W - 2, 1, NQ.tan);
    for (let f = 0; f < 3; f++) {
      const y = 13 + f * 18;
      for (const x of [5, 35]) {
        win(r, x, y, 24, 12, NQ.tan);
        r(x - 1, y + 12, 26, 1, NQ.ink);
        r(x - 1, y + 13, 26, 2, NQ.silver);
        for (let k = x + 1; k < x + 24; k += 3) r(k, y + 13, 1, 2, NQ.gray);
      }
      // せんたくもの
      r(9 + f * 4, y + 9, 3, 3, [NQ.red, NQ.sky, NQ.gold][f]!);
    }
    box(r, 26, 66, 12, 14, NQ.slate);
    r(28, 68, 8, 12, NQ.ice);
    r(32, 68, 1, 12, NQ.slate);
    box(r, 6, 68, 12, 6, NQ.silver);
    r(8, 70, 8, 1, NQ.gray);
  },
  // ───── 赤い 屋根の 家：えんとつ・花の まど ─────
  cottage: (r, W) => {
    box(r, 44, 0, 8, 14, NQ.brick);
    r(45, 1, 6, 1, NQ.bark);
    for (let y = 6; y <= 31; y++) {
      const inset = Math.max(0, 10 - (y - 6));
      r(inset, y, W - inset * 2, 1, NQ.ink);
      if (W - inset * 2 > 2) r(inset + 1, y, W - inset * 2 - 2, 1, (y - 6) % 4 === 3 ? NQ.brick : NQ.red);
    }
    r(10, 7, W - 20, 1, NQ.vermilion);
    box(r, 2, 30, W - 4, 34, NQ.cream);
    for (const x of [2, W - 4]) r(x, 30, 2, 34, NQ.brown);
    r(2, 30, W - 4, 2, NQ.brown);
    for (const x of [7, 43]) {
      win(r, x, 36, 14, 12, NQ.brown);
      box(r, x - 1, 48, 16, 4, NQ.brown);
      for (let k = x + 1; k < x + 13; k += 3) r(k, 46, 2, 2, k % 2 ? NQ.red : NQ.gold);
    }
    box(r, 25, 42, 14, 22, NQ.bark);
    r(27, 44, 10, 20, NQ.brown);
    r(34, 54, 1, 2, NQ.gold);
  },
  // ───── そうこ：みどりの なみ板・シャッター・木の はこ ─────
  warehouse: (r, W, H) => {
    box(r, 0, 2, W, 16, NQ.teal);
    for (let x = 2; x < W - 1; x += 4) r(x, 3, 2, 14, NQ.aqua);
    r(1, 3, W - 2, 1, NQ.mint);
    box(r, 0, 17, W, H - 17, NQ.cloud);
    for (let x = 3; x < W - 1; x += 6) r(x, 18, 1, H - 19, NQ.silver);
    box(r, 18, 23, 40, 25, NQ.gray);
    for (let y = 25; y < H; y += 3) r(19, y, 38, 1, NQ.slate);
    box(r, 30, 20, 16, 5, NQ.orange);
    box(r, 62, 34, 14, 14, NQ.tan);
    r(63, 40, 12, 1, NQ.brown);
    r(68, 35, 1, 12, NQ.brown);
    box(r, 4, 38, 10, 10, NQ.tan);
    r(5, 42, 8, 1, NQ.brown);
  },
  // ───── 小さな 小屋：みどりの 屋根・板の かべ ─────
  hut: (r, W, H) => {
    for (let y = 2; y <= 23; y++) {
      const hw = Math.min(24, 4 + (y - 2));
      r(24 - hw, y, hw * 2, 1, NQ.ink);
      if (hw > 1) r(25 - hw, y, hw * 2 - 2, 1, (y - 2) % 4 === 3 ? NQ.green : NQ.leaf);
    }
    box(r, 3, 22, W - 6, H - 22, NQ.tan);
    for (let x = 7; x < W - 4; x += 5) r(x, 23, 1, H - 24, NQ.brown);
    box(r, 17, 31, 12, 17, NQ.bark);
    r(19, 33, 8, 15, NQ.brown);
    win(r, 33, 28, 10, 9, NQ.brown);
  },
  // ───── ふんすい（2×2） ─────
  fountain: (r) => {
    oval(r, 16, 22, 15, 9, NQ.ink);
    oval(r, 16, 22, 14, 8, NQ.silver);
    oval(r, 16, 21, 11, 5, NQ.azure);
    oval(r, 13, 20, 5, 2, NQ.sky);
    r(14, 8, 4, 14, NQ.ink);
    r(15, 8, 2, 13, NQ.cloud);
    oval(r, 16, 9, 6, 2, NQ.ink);
    oval(r, 16, 9, 5, 1, NQ.silver);
    r(15, 1, 2, 7, NQ.ice);
    for (const [x, y] of [
      [11, 3],
      [20, 3],
      [9, 7],
      [22, 7],
      [10, 12],
      [21, 12],
    ] as const)
      r(x, y, 1, 2, NQ.sky);
    r(4, 28, 24, 2, NQ.gray);
  },
  // ───── 街灯 ─────
  lamp: (r) => {
    box(r, 4, 0, 8, 6, NQ.slate);
    r(5, 1, 6, 4, NQ.yellow);
    r(6, 2, 2, 2, NQ.white);
    r(7, 6, 2, 8, NQ.slate);
    box(r, 5, 13, 6, 3, NQ.slate);
  },
  // ───── ベンチ ─────
  bench: (r) => {
    box(r, 1, 3, 14, 4, NQ.brown);
    box(r, 0, 8, 16, 4, NQ.tan);
    r(1, 9, 14, 1, NQ.sand);
    r(2, 12, 2, 4, NQ.slate);
    r(12, 12, 2, 4, NQ.slate);
  },
  // ───── 花だん ─────
  flowerbed: (r) => {
    box(r, 0, 8, 16, 8, NQ.brick);
    r(1, 9, 14, 1, NQ.vermilion);
    oval(r, 8, 7, 7, 4, NQ.green);
    for (const [x, y, c] of [
      [3, 4, NQ.red],
      [7, 3, NQ.gold],
      [11, 4, NQ.blush],
      [5, 7, NQ.white],
      [10, 7, NQ.red],
    ] as const) {
      r(x, y, 2, 2, c);
    }
  },
  // ───── まるい 木（うえこみ） ─────
  tree: (r) => {
    oval(r, 8, 7, 7, 7, NQ.ink);
    oval(r, 8, 7, 6, 6, NQ.green);
    oval(r, 7, 5, 4, 3, NQ.leaf);
    r(5, 3, 2, 1, NQ.lime);
    r(7, 12, 2, 2, NQ.brown);
    box(r, 3, 13, 10, 3, NQ.silver);
  },
  // ───── じどうはんばいき ─────
  vending: (r) => {
    box(r, 2, 0, 12, 16, NQ.red);
    r(3, 1, 10, 1, NQ.vermilion);
    box(r, 4, 2, 8, 7, NQ.ice);
    for (let x = 5; x < 11; x += 2) {
      r(x, 3, 1, 2, [NQ.blue, NQ.gold, NQ.leaf][(x - 5) / 2]!);
      r(x, 6, 1, 2, [NQ.orange, NQ.sky, NQ.red][(x - 5) / 2]!);
    }
    r(4, 10, 3, 1, NQ.gold);
    box(r, 4, 12, 8, 3, NQ.night);
  },
};

/** 石だたみ（目地を ずらした 四角い 石）。dots は 小石の ある もよう */
export const pavingArt = (r: Rect, dots: boolean): void => {
  r(0, 0, 16, 16, NQ.cloud);
  r(0, 7, 16, 1, NQ.silver);
  r(0, 15, 16, 1, NQ.silver);
  r(5, 0, 1, 7, NQ.silver);
  r(13, 8, 1, 7, NQ.silver);
  r(1, 1, 3, 1, NQ.paper);
  r(7, 9, 4, 1, NQ.paper);
  if (dots) {
    r(10, 3, 1, 1, NQ.silver);
    r(3, 11, 1, 1, NQ.silver);
  }
};

export function drawStreetTiles({ tile, block }: TileApi): void {
  tile(STREET_PAVING[0], (r) => pavingArt(r, false));
  tile(STREET_PAVING[1], (r) => pavingArt(r, true));
  for (const [kind, spec] of Object.entries(STREET_SPECS) as [StreetKind, { w: number; h: number }][])
    block(STREET_FIRST[kind], spec.w, spec.h, (r) => ART[kind](r, spec.w * 16, spec.h * 16));
}
