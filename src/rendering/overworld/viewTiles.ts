/**
 * フィールドの 見た目用の タイル（ドラクエのような すっきりした 地図）。データの background（地面の 種類）は そのままで、
 * Overworld が その上に 見た目だけの レイヤーを しき、ここの タイルで 描く（overworldView.ts が どれを 使うか きめる）。
 *  - つなぎめが 見えない（くり返しても マス目が 出ない）ひかえめな もよう
 *  - 海と 陸の さかいに 白い 波と あさせ。森は ひとかたまりの こずえ（ふちは まるく、下に かげ）
 *  - 果樹園は 1 マスに 1 本の 実の なる 木（ならぶと 畑の 列）
 *  - 山は ならぶと 山なみ。田んぼは 草原に 近い 色で なえの 列
 * 色は NQ-48 だけ。番号（VIEW）は この テクスチャの 中の 番号（0 から。8 列）
 */
import type Phaser from 'phaser';
import { NQ } from '../palette';
import { addImage } from '../sheet';
import { scale2xSheet } from '../upscale';
import { fineApi } from './fieldArt';
import { themeViewTile, VIEW, VIEW_COUNT } from './overworldView';
import { drawRegionGroundViews } from './regionTiles';

export const VIEW_COLS = 8;

type Px = (x: number, y: number, col: string) => void;

// ───── つなぎめの ない もよう（x・y は 0〜15。となりの マスと 同じ 位置関係で くり返す） ─────
const grassAt = (x: number, y: number, v: number): string => {
  // 草の 小さな かげを まばらに（v で 位置を ずらす）
  const k = (x * 7 + y * 13 + v * 5) % 47;
  if (k === 0) return NQ.green;
  return NQ.leaf;
};
const waterAt = (x: number, y: number, glint: boolean, flow = 0): string => {
  const upperY = 4 + flow;
  const upperX = 2 + flow * 2;
  const lowerY = 11 + flow;
  const lowerX = 9 - flow * 2;
  if ((y === upperY && x >= upperX && x <= upperX + 3) || (y === lowerY && x >= lowerX && x <= lowerX + 3))
    return NQ.sky;
  if (glint && y === 8 && x >= 5 && x <= 6) return NQ.ice;
  return NQ.azure;
};
const sandAt = (x: number, y: number, v: number): string =>
  (x * 5 + y * 9 + v * 3) % 29 === 0 ? NQ.sand : NQ.beige;

/** まるい こずえが ならぶ もよう（16 ドットで くり返す）。hi 光・mid・lo かげ、pine は とがった 木 */
const canopy =
  (hi: string, mid: string, lo: string, pine = false) =>
  (x: number, y: number) => {
    const centers: [number, number][] = [
      [3, 3],
      [11, 3],
      [7, 10],
      [15, 10],
    ];
    for (const [cx, cy] of centers)
      for (const ox of [-16, 0, 16])
        for (const oy of [-16, 0, 16]) {
          const dx = x - (cx + ox);
          const dy = y - (cy + oy);
          if (dx * dx + dy * dy <= 12) {
            if (pine && dy <= -2 && Math.abs(dx) <= 1) return hi;
            if (dx <= -1 && dy <= -1) return hi;
            if (dx >= 2 || dy >= 2) return lo;
            return mid;
          }
        }
    return lo;
  };
const forestAt = canopy(NQ.leaf, NQ.green, NQ.forest);
const pineAt = canopy(NQ.leaf, NQ.green, NQ.forest, true);

/**
 * ひとかたまりの こずえ（森・果樹園）。mask は となりが 同じ なかまの がわ（北 1・東 2・南 4・西 8）。
 * なかまで ない がわは 草で、ふちは まるく、下の ふちの 下に かげ
 */
function grove(
  p: Px,
  mask: number,
  fill: (x: number, y: number) => string,
  rim: string,
  shadow = true,
): void {
  const open = { n: !(mask & 1), e: !(mask & 2), s: !(mask & 4), w: !(mask & 8) };
  const inside = (x: number, y: number) => {
    if (x < 0 || y < 0 || x > 15 || y > 15) return false;
    if ((open.n && y < 2) || (open.s && y > 12) || (open.w && x < 1) || (open.e && x > 14)) return false;
    for (const cx of [open.w ? 4 - x : -1, open.e ? x - 11 : -1])
      for (const cy of [open.n ? 5 - y : -1, open.s ? y - 9 : -1])
        if (cx > 0 && cy > 0 && cx * cx + cy * cy > 12) return false;
    return true;
  };
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      if (inside(x, y)) {
        const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1);
        const border =
          (open.n && y === 2) || (open.s && y === 12) || (open.w && x === 1) || (open.e && x === 14);
        p(x, y, edge && border ? rim : fill(x, y));
      } else p(x, y, shadow && open.s && y >= 13 && y <= 14 && inside(x, 12) ? NQ.green : grassAt(x, y, 0));
    }
}

/** 果樹園の 木：草の 上に 1 本（まるい こずえ・みき・足もとの かげ・2×2 の 実）。alternate は 実の 位置、ox だけ 横に ずらす */
function fruitTree(base: Px, fruit: string, fruitShade: string, alternate = false, ox = 0): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) base(x, y, grassAt(x, y, 0));
  const p: Px = (x, y, col) => {
    if (x + ox >= 0 && x + ox < 16) base(x + ox, y, col);
  };
  for (let y = 13; y <= 14; y++)
    for (let x = 4; x <= 11; x++) if (y === 13 || (x > 4 && x < 11)) p(x, y, NQ.green);
  for (let y = 10; y <= 13; y++) {
    p(7, y, NQ.brown);
    p(8, y, NQ.bark);
  }
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const dx = x - 7.5;
      const dy = y - 6;
      const d = dx * dx + dy * dy;
      if (d > 26) continue;
      p(x, y, d > 16 && dx + dy > 1 ? NQ.forest : d < 12 && dx + dy < -2 ? NQ.leaf : NQ.green);
    }
  p(5, 3, NQ.lime);
  p(6, 3, NQ.lime);
  for (const [fx, fy] of alternate
    ? ([
        [5, 4],
        [10, 6],
        [6, 9],
      ] as const)
    : ([
        [4, 6],
        [9, 3],
        [9, 8],
      ] as const)) {
    p(fx, fy, fruit);
    p(fx + 1, fy, fruit);
    p(fx, fy + 1, fruitShade);
    p(fx + 1, fy + 1, fruitShade);
  }
}

/** 山の 形（草の 上。すそが マスの はばいっぱい → ならぶと 山なみ）。左が 日なた・右が かげ */
function peak(p: Px, apexX: number, apexY: number, snow: boolean): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 1));
  for (let y = apexY; y < 16; y++) {
    const t = (y - apexY) / (15 - apexY);
    const left = Math.round(apexX - t * apexX);
    const right = Math.round(apexX + t * (15 - apexX));
    for (let x = left; x <= right; x++) {
      let col: string = x <= apexX ? NQ.sand : NQ.brown;
      if (snow && y <= apexY + 3) col = x <= apexX ? NQ.white : NQ.cloud;
      if (x === left || x === right) col = NQ.bark;
      if (y === 15 && (x + apexX) % 4 === 0) col = NQ.bark;
      p(x, y, col);
    }
  }
  for (let k = 3; k < 9; k++) p(apexX - 1 - Math.floor(k / 3), apexY + k + 2, NQ.tan);
}

function drawView(px: (n: number) => Px): void {
  // 海（陸の がわに 白い 波と あさせ）
  for (let mask = 0; mask < 17; mask++) {
    const p = px(VIEW.WATER + mask);
    const land = mask === 16 ? 0 : mask;
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const edge = Math.min(
          land & 1 ? y : 99,
          land & 2 ? 15 - x : 99,
          land & 4 ? 15 - y : 99,
          land & 8 ? x : 99,
        );
        p(x, y, edge === 0 && (x + y) % 4 !== 0 ? NQ.white : edge <= 2 ? NQ.sky : waterAt(x, y, mask === 16));
      }
  }
  // 沖の通常の波線も固定画ではなく流れるよう、位置をずらした2フレームを用意する。
  [VIEW.WATER_FLOW_1, VIEW.WATER_FLOW_2].forEach((tile, i) => {
    const p = px(tile);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, waterAt(x, y, false, i + 1));
  });
  // 草原（ふつう・草・花）
  [0, 1, 2].forEach((v) => {
    const p = px(VIEW.GRASS + v);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, v));
    if (v === 1)
      for (const [x, y] of [
        [4, 6],
        [11, 12],
      ] as const) {
        p(x, y, NQ.green);
        p(x + 1, y - 1, NQ.green);
        p(x + 2, y, NQ.green);
      }
    if (v === 2)
      for (const [x, y, c] of [
        [4, 5, NQ.white],
        [11, 10, NQ.cream],
      ] as const) {
        p(x, y, c);
        p(x, y + 1, NQ.green);
      }
  });
  // すなはま（まん中）と、ふち（となりが 草の がわを まるく。海の がわは そのまま）
  [0, 1].forEach((v) => {
    const p = px(VIEW.SAND + v);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, sandAt(x, y, v));
  });
  for (let mask = 0; mask < 16; mask++)
    grove(px(VIEW.SAND_EDGE + mask), mask, (x, y) => sandAt(x, y, 0), NQ.sand, false);
  // 森（16 の ふち）・とがった 木の 森
  for (let mask = 0; mask < 16; mask++) grove(px(VIEW.FOREST + mask), mask, forestAt, NQ.forest);
  {
    const p = px(VIEW.FOREST_PINE);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, pineAt(x, y));
  }
  // 山（ならぶと 山なみ）・雪の 山
  peak(px(VIEW.PEAK), 8, 2, false);
  peak(px(VIEW.PEAK2), 6, 4, false);
  peak(px(VIEW.PEAK_SNOW), 8, 1, true);
  // みずべ（小さな 池と あし・あしだけ）
  [0, 1].forEach((v) => {
    const p = px(VIEW.MARSH + v);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, v + 1));
    if (v === 0)
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const d = ((x - 6) / 3.5) ** 2 + ((y - 9) / 2) ** 2;
          if (d <= 1) p(x, y, d > 0.55 ? NQ.teal : NQ.aqua);
        }
    const reeds: [number, number][] =
      v === 0
        ? [[11, 4]]
        : [
            [4, 5],
            [12, 10],
          ];
    for (const [rx, ry] of reeds)
      for (let k = 0; k < 4; k++) {
        p(rx, ry + k, k === 0 ? NQ.brown : NQ.green);
        if (k > 1) p(rx + 2, ry + k, NQ.green);
      }
  });
  // 田んぼ（草原と 同じ 色に なえの 列）・こがね色の 田んぼ（黄色い 穂の 列）。
  // なえは 2 ドットずつ、列ごとに ずらす（線に ならず、広い 田んぼでも うるさく ならない）。
  // 地の 色は 草原と 同じ（ちがう 色だと マスの かどが カクカクに 見える）
  (
    [
      [VIEW.FARM, NQ.lime],
      [VIEW.FARM_GOLD, NQ.yellow],
    ] as const
  ).forEach(([n, mark]) => {
    const p = px(n);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        p(x, y, y % 4 === 2 && (x + (y % 8 === 2 ? 0 : 2)) % 4 === 0 ? mark : NQ.leaf);
  });
  // 果樹園（1 本ずつ 実の なる 木）。natural は 左右に ずれた 木と 若い 木も
  fruitTree(px(VIEW.ORCHARD), NQ.red, NQ.brick);
  fruitTree(px(VIEW.ORCHARD_PEACH), NQ.blush, NQ.berry);
  fruitTree(px(VIEW.ORCHARD_ALT), NQ.red, NQ.brick, true);
  fruitTree(px(VIEW.ORCHARD_PEACH_ALT), NQ.blush, NQ.berry, true);
  fruitTree(px(VIEW.ORCHARD_LEFT), NQ.red, NQ.brick, false, -3);
  fruitTree(px(VIEW.ORCHARD_RIGHT), NQ.red, NQ.brick, false, 3);
  youngTree(px(VIEW.ORCHARD_YOUNG));
  drawNatural(px);
  // 道：草原の 上の 土の 道。まん中と、となりが 道の がわへ のびる（ふちは 草に なじむ こげ茶の 点）
  for (let mask = 0; mask < 16; mask++) {
    const p = px(VIEW.ROAD + mask);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 0));
    // マス いっぱいの 土。となりが 道で ない がわだけ 草に なじむ ふち（1 ドットの 草・1 ドットの こい 土）
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = Math.min(
          mask & 1 ? 99 : y,
          mask & 2 ? 99 : 15 - x,
          mask & 4 ? 99 : 15 - y,
          mask & 8 ? 99 : x,
        );
        if (d === 0) continue;
        p(x, y, d === 1 && (x + y) % 3 === 0 ? NQ.tan : (x * 5 + y * 3) % 11 === 0 ? NQ.beige : NQ.sand);
      }
  }
  // 名所エリアの さかいの 山なみ：くらい 岩の 山に 雪。マスの はばいっぱいで すきま なく ならぶ（歩ける 茶色の 山と 見わけ）
  ridge(px(VIEW.RIDGE), 8, 1);
  ridge(px(VIEW.RIDGE2), 6, 2);
  // 県境の石垣：門の正面以外を切れ目なく塞ぐ。
  {
    const p = px(VIEW.PREFECTURE_BORDER);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        p(x, y, y < 2 ? NQ.silver : y === 7 ? NQ.slate : y >= 14 ? NQ.night : NQ.gray);
    for (const [x, y] of [
      [5, 2],
      [11, 2],
      [2, 8],
      [8, 8],
      [14, 8],
    ] as const)
      for (let yy = y; yy < Math.min(y + 5, 13); yy++) p(x, yy, NQ.slate);
  }
  // さくらの 木（ピンクの まるい こずえに 白い 花）
  sakuraTree(px(VIEW.SAKURA));
  // 恐山の はいいろの 砂地（小石と いおうの 黄色）・ゆけむりの 出る あな
  [0, 1].forEach((v) => {
    const p = px(VIEW.ASH + v);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, ashAt(x, y, v));
  });
  {
    const p = px(VIEW.STEAM);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, ashAt(x, y, 0));
    for (let y = 11; y < 15; y++)
      for (let x = 4; x < 12; x++)
        if ((x - 7.5) ** 2 / 16 + (y - 13) ** 2 / 3 <= 1) p(x, y, y === 11 ? NQ.gray : NQ.yellow);
    for (const [x, y] of [
      [7, 9],
      [8, 8],
      [7, 7],
      [6, 6],
      [7, 5],
      [8, 4],
      [9, 3],
      [8, 2],
    ] as const) {
      p(x, y, NQ.white);
      p(x + 1, y, NQ.cloud);
    }
  }
  // 段丘：上端の草、縦に続く岩肌、下端の濃い影で高さを色だけでなく形でも示す。
  {
    const p = px(VIEW.CLIFF);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        if (y < 2) p(x, y, y === 0 ? NQ.leaf : NQ.green);
        else if (y === 2 || y >= 14) p(x, y, NQ.bark);
        else p(x, y, (x + Math.floor(y / 3) * 5) % 7 === 0 ? NQ.brown : NQ.tan);
      }
  }
  // 3マス幅の石段：1タイルを1段の天面にし、実高さのriserと重ねても金属板に見せない。
  for (const [tile, rail] of [
    [VIEW.STAIRS_LEFT, 'left'],
    [VIEW.STAIRS, 'none'],
    [VIEW.STAIRS_RIGHT, 'right'],
  ] as const) {
    const p = px(tile);
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const side = (rail === 'left' && x < 2) || (rail === 'right' && x > 13);
        const frontEdge = y >= 14;
        const chip = (x * 5 + y * 3) % 29 === 0;
        p(x, y, side ? NQ.night : frontEdge ? NQ.slate : chip ? NQ.silver : NQ.gray);
      }
  }
}

/** さかいの 岩山：すそが マスいっぱい、上は 雪。左が 日なた（gray）、右が かげ（night） */
function ridge(p: Px, apexX: number, apexY: number): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, NQ.slate);
  for (let y = apexY; y < 16; y++) {
    const t = (y - apexY) / (15 - apexY);
    const left = Math.round(apexX - t * (apexX + 1));
    const right = Math.round(apexX + t * (16 - apexX));
    for (let x = Math.max(0, left); x <= Math.min(15, right); x++) {
      let col: string = x <= apexX ? NQ.gray : NQ.night;
      if (y <= apexY + 3) col = x <= apexX ? NQ.white : NQ.cloud;
      p(x, y, col);
    }
  }
}

/** さくらの 木：草の 上に ピンクの まるい こずえ、白い 花の 点、茶色の みき */
function sakuraTree(p: Px): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 0));
  for (let y = 11; y < 15; y++) {
    p(7, y, NQ.brown);
    p(8, y, NQ.bark);
  }
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = ((x - 7.5) / 6.5) ** 2 + ((y - 6) / 5.5) ** 2;
      if (d > 1) continue;
      p(x, y, d > 0.7 && x > 8 ? NQ.berry : (x * 3 + y * 5) % 7 === 0 ? NQ.white : NQ.blush);
    }
}

/** 恐山の 砂地：はいいろに 小石、ところどころ いおうの 黄色 */
const ashAt = (x: number, y: number, v: number): string => {
  const h = (x * 7 + y * 13 + v * 5) % 23;
  if (h === 0) return NQ.gray;
  if (h === 11 && v === 1) return NQ.yellow;
  return (x + y * 3) % 9 === 0 ? NQ.cloud : NQ.silver;
};

/** 若い りんごの 木：細い みきに 小さな こずえと 実が 1 つ */
function youngTree(p: Px): void {
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 1));
  for (let y = 9; y <= 13; y++) p(8, y, NQ.brown);
  p(6, 13, NQ.green);
  p(10, 13, NQ.green);
  for (let y = 0; y < 16; y++)
    for (let x = 0; x < 16; x++) {
      const d = (x - 8) ** 2 + (y - 6.5) ** 2;
      if (d <= 10) p(x, y, d > 6 && x > 8 ? NQ.green : NQ.leaf);
    }
  p(9, 6, NQ.red);
  p(10, 6, NQ.red);
  p(10, 7, NQ.brick);
}

/** さかいの 山なみ（natural）と すそ */
function drawNatural(px: (n: number) => Px): void {
  // 針葉樹の 森：すきまなく ならぶ とがった 木（通れない くらい こい）
  {
    const p = px(VIEW.RIDGE_PINE);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, NQ.forest);
    for (const [cx, top] of [
      [3, 0],
      [11, 1],
      [7, 6],
      [15, 7],
      [-1, 7],
    ] as const)
      for (let y = top; y < top + 10 && y < 16; y++) {
        const hw = Math.floor((y - top) / 2) + 1;
        for (let x = cx - hw; x <= cx + hw; x++) {
          if (x < 0 || x > 15) continue;
          p(x, y, x < cx ? NQ.green : x === cx && y < top + 3 ? NQ.leaf : NQ.night);
        }
      }
  }
  // 岩の かたまり：はいいろの 大きな 岩が かさなる
  {
    const p = px(VIEW.RIDGE_ROCK);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, NQ.slate);
    for (const [cx, cy, rx, ry] of [
      [4, 4, 4, 3.5],
      [12, 6, 4, 4],
      [6, 12, 5, 3.5],
    ] as const)
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2;
          if (d > 1) continue;
          p(x, y, d > 0.6 && x >= cx ? NQ.night : x < cx && y < cy ? NQ.silver : NQ.gray);
        }
  }
  // 雪の 山：すそまで 白い（山の そばの さかい）
  {
    const p = px(VIEW.RIDGE_SNOW);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, NQ.slate);
    for (let y = 1; y < 16; y++) {
      const hw = Math.round(((y - 1) * 8) / 14);
      for (let x = 8 - hw; x <= Math.min(15, 8 + hw); x++)
        p(x, y, y < 9 ? (x <= 8 ? NQ.white : NQ.cloud) : x <= 8 ? NQ.gray : NQ.night);
    }
  }
  // すそ：小石・しげみ・長い 草
  {
    const p = px(VIEW.FOOT_ROCK);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 2));
    for (const [x, y] of [
      [3, 10],
      [10, 4],
      [12, 12],
    ] as const) {
      p(x, y, NQ.silver);
      p(x + 1, y, NQ.gray);
      p(x, y + 1, NQ.gray);
      p(x + 1, y + 1, NQ.slate);
    }
  }
  {
    const p = px(VIEW.FOOT_BUSH);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 1));
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const d = ((x - 8) / 5) ** 2 + ((y - 9) / 4) ** 2;
        if (d <= 1) p(x, y, d > 0.55 && (x > 8 || y > 10) ? NQ.forest : y < 8 && x < 8 ? NQ.lime : NQ.green);
      }
  }
  {
    const p = px(VIEW.FOOT_GRASS);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) p(x, y, grassAt(x, y, 0));
    for (const [x, y] of [
      [3, 5],
      [9, 3],
      [6, 10],
      [12, 9],
    ] as const)
      for (let k = 0; k < 4; k++) {
        p(x, y + k, NQ.green);
        if (k > 1) p(x - 1, y + k, NQ.green);
        if (k > 0) p(x + 1, y + k + 1 > 15 ? 15 : y + k + 1, NQ.forest);
      }
  }
}

/** 見た目用の タイルの もとの 絵（1 マス 16 ドット）。buildViewTexture が こまかく する */
export function viewAtlasCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = VIEW_COLS * 16;
  c.height = Math.ceil(VIEW_COUNT / VIEW_COLS) * 16;
  const ctx = c.getContext('2d')!;
  drawView((n) => (x, y, col) => {
    ctx.fillStyle = col;
    ctx.fillRect((n % VIEW_COLS) * 16 + x, Math.floor(n / VIEW_COLS) * 16 + y, 1, 1);
  });
  return c;
}

/** 見た目用の タイル（'overworld-view'。1 マス 32 ドット）を 作る。Overworld が 見た目だけの タイルマップで つかう */
export function buildViewTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists('overworld-view')) return;
  const fine = scale2xSheet(viewAtlasCanvas(), 16);
  // テーマの 地面の となりの 道（こまかく 描く。ふちに 細い 線）
  const { tile } = fineApi(fine, VIEW_COLS, 0);
  for (let mask = 0; mask < 16; mask++)
    tile(VIEW.ROAD_PLAIN + mask, (r) => {
      r(0, 0, 16, 16, NQ.sand);
      for (const [x, y] of [
        [2.5, 3],
        [9, 1.5],
        [13, 7.5],
        [5.5, 10],
        [11, 13],
        [1.5, 14],
      ] as const) {
        r(x, y, 1, 0.5, NQ.tan);
        r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.beige);
      }
      if (!(mask & 1)) {
        r(0, 0, 16, 0.5, NQ.brown);
        r(0, 0.5, 16, 0.5, NQ.tan);
      }
      if (!(mask & 4)) {
        r(0, 15.5, 16, 0.5, NQ.brown);
        r(0, 15, 16, 0.5, NQ.tan);
      }
      if (!(mask & 8)) {
        r(0, 0, 0.5, 16, NQ.brown);
        r(0.5, 0, 0.5, 16, NQ.tan);
      }
      if (!(mask & 2)) {
        r(15.5, 0, 0.5, 16, NQ.brown);
        r(15, 0, 0.5, 16, NQ.tan);
      }
    });
  // 名所エリアの テーマの 地面・町の 石だたみ（2.5 次元でも 見えるように 見た目用の 絵にも 描く）
  drawRegionGroundViews({ tile }, themeViewTile);
  addImage(scene.textures, 'overworld-view', fine);
}
