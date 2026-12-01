/**
 * 名所エリアの テーマの 地面と かざり（727〜。番号は src/shared/regionTiles.ts）。こまかい タイル（1 マス 32 ドット）で 描く。
 * 座標は 16 ドットの マスの まま、0.5 きざみが こまかい 1 ドット。地面は つなぎめが 見えない もよう（ふちを またがない）。
 * かざりは「すけ」（decor レイヤーで 地面の 上に 重ねる）。色は NQ-48 だけ。輪郭は 0.5 の ink。
 */
import { NQ } from '../palette';
import { REGION_DECOR, REGION_GROUNDS, type RegionDecor, type RegionGround } from '../../shared/regionTiles';
import type { Rect, TileApi } from './townTiles';
import { pavingArt } from './streetTiles';

const L = 0.5;

/** だ円（cx・cy 中心、rx・ry 半径）を 0.5 ずつ ぬる */
const oval = (r: Rect, cx: number, cy: number, rx: number, ry: number, col: string) => {
  for (let y = cy - ry; y <= cy + ry; y += L) {
    const hw = rx * Math.sqrt(Math.max(0, 1 - ((y - cy) / ry) ** 2));
    const x0 = Math.round((cx - hw) * 2) / 2;
    const x1 = Math.round((cx + hw) * 2) / 2;
    if (x1 > x0) r(x0, Math.round(y * 2) / 2, x1 - x0, L, col);
  }
};
/** ink の 輪郭つきの だ円 */
const blob = (r: Rect, cx: number, cy: number, rx: number, ry: number, col: string) => {
  oval(r, cx, cy, rx + L, ry + L, NQ.ink);
  oval(r, cx, cy, rx, ry, col);
};
const box = (r: Rect, x: number, y: number, w: number, h: number, fill: string) => {
  r(x, y, w, h, NQ.ink);
  r(x + L, y + L, w - 2 * L, h - 2 * L, fill);
};

/** 場所の きまった ばらばらの 点（0.5〜14.5。seed ごとに おなじ） */
const scatter = (seed: number, n: number): [number, number][] => {
  let s = seed * 2654435761;
  const out: [number, number][] = [];
  for (let k = 0; k < n; k++) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const x = 0.5 + ((s >>> 8) % 29) / 2;
    s = (Math.imul(s, 1103515245) + 12345) >>> 0;
    const y = 0.5 + ((s >>> 8) % 29) / 2;
    out.push([x, y]);
  }
  return out;
};
const dots = (r: Rect, seed: number, n: number, col: string, w = L, h = L) => {
  for (const [x, y] of scatter(seed, n)) r(x, y, w, h, col);
};
/** 草の 葉（2 本の 線） */
const tufts = (r: Rect, seed: number, n: number, col: string) => {
  for (const [x, y] of scatter(seed, n)) {
    r(x, y, L, 1, col);
    r(x + 1, y + 0.5, L, 0.5, col);
  }
};

const GROUND_ART: Record<Exclude<RegionGround, 'paving'>, (r: Rect, v: number) => void> = {
  // 縄文の むらの 土：ふみかためた 茶色に 小石と 草
  jomon: (r, v) => {
    r(0, 0, 16, 16, NQ.tan);
    dots(r, 1 + v, 22, NQ.brown);
    dots(r, 3 + v, 10, NQ.sand, 1, L);
    for (const [x, y] of scatter(5 + v, 3)) {
      r(x, y, 1, L, NQ.silver);
      r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.gray);
    }
    if (v) tufts(r, 7, 5, NQ.green);
  },
  // 草原：みどりの 草に こい 草の 葉、ときどき クローバー
  meadow: (r, v) => {
    r(0, 0, 16, 16, NQ.leaf);
    tufts(r, 71 + v, 9, NQ.green);
    dots(r, 73 + v, 6, NQ.lime, 1, L);
    if (v)
      for (const [x, y] of scatter(75, 3)) {
        r(x, y, 1, 1, NQ.green);
        r(x + 0.5, y, 0.5, 0.5, NQ.lime);
      }
  },
  // こがね色の 田んぼ：みのった いねの 列
  paddy: (r, v) => {
    r(0, 0, 16, 16, NQ.ochre);
    for (let y = 0.5; y < 16; y += 4)
      for (let x = y % 8 < 4 ? 0.5 : 2.5; x < 16; x += 4) {
        r(x, y, L, 2, NQ.amber);
        r(x + 0.5, y - 0.5, L, 2, NQ.gold);
        r(x + 1, y, L, 1.5, NQ.yellow);
      }
    if (v) dots(r, 9, 8, NQ.cream);
  },
  // さくらの 花びらが ちった 芝生
  petal: (r, v) => {
    r(0, 0, 16, 16, NQ.lime);
    tufts(r, 11, 7, NQ.leaf);
    dots(r, 13 + v, v ? 20 : 10, NQ.blush);
    dots(r, 15 + v, v ? 8 : 4, NQ.white);
  },
  // ブナの 森の 落ち葉
  beech: (r, v) => {
    r(0, 0, 16, 16, NQ.amber);
    dots(r, 17, 12, NQ.brown, 1, L);
    dots(r, 19, 10, NQ.ochre, 1, L);
    dots(r, 21, 8, NQ.tan, L, 1);
    if (v)
      for (const [x, y] of scatter(23, 3)) {
        r(x, y, 1.5, 1, NQ.green);
        r(x + 0.5, y, 0.5, 0.5, NQ.leaf);
      }
  },
  // 湖の ほとりの 砂浜：小石と 草
  lakeside: (r, v) => {
    r(0, 0, 16, 16, NQ.beige);
    dots(r, 25, 16, NQ.sand);
    for (const [x, y] of scatter(27 + v, 4)) {
      r(x, y, 1, L, NQ.cloud);
      r(x, y + 0.5, 1, L, NQ.silver);
    }
    if (v) tufts(r, 29, 6, NQ.leaf);
  },
  // 渓流の こけ：あおみどりに 明るい こけの かたまり
  moss: (r, v) => {
    r(0, 0, 16, 16, NQ.teal);
    for (const [x, y] of scatter(31 + v, 7)) {
      r(x, y, 1.5, 1, NQ.aqua);
      r(x, y, 0.5, 0.5, NQ.mint);
    }
    dots(r, 33, 6, NQ.forest);
    if (v) dots(r, 35, 4, NQ.white);
  },
  // 海べの 天然の 芝生：みじかい 草と シロツメクサ
  lawn: (r, v) => {
    r(0, 0, 16, 16, NQ.leaf);
    tufts(r, 37, 12, NQ.lime);
    dots(r, 39, 5, NQ.green, 1, L);
    dots(r, 41 + v, v ? 8 : 3, v ? NQ.yellow : NQ.white);
  },
  // はいいろの 砂地：小石と いおう
  ash: (r, v) => {
    r(0, 0, 16, 16, NQ.silver);
    dots(r, 43, 12, NQ.cloud, 1, L);
    for (const [x, y] of scatter(45, 6)) {
      r(x, y, 1, L, NQ.gray);
      r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.slate);
    }
    if (v)
      for (const [x, y] of scatter(47, 3)) {
        r(x, y, 1.5, 1, NQ.yellow);
        r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.ochre);
      }
  },
  // 岬の 草地：かぜに ふかれた 草と 岩
  cape: (r, v) => {
    r(0, 0, 16, 16, NQ.green);
    tufts(r, 49, 10, NQ.leaf);
    dots(r, 51, 6, NQ.forest, 1, L);
    if (v)
      for (const [x, y] of scatter(53, 2)) {
        r(x, y, 2.5, 1.5, NQ.slate);
        r(x, y, 2, 1, NQ.silver);
        r(x + 0.5, y, 1, 0.5, NQ.cloud);
      }
  },
};

/** 足もとの かげ（ink の こまかい ごばんの 目。地面の 色を のこす） */
const shade = (r: Rect, cx: number, cy: number, rx: number, ry: number) => {
  for (let y = cy - ry; y <= cy + ry; y += L)
    for (let x = cx - rx; x <= cx + rx; x += L) {
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 > 1) continue;
      const [px, py] = [Math.round(x * 2), Math.round(y * 2)];
      if ((px + py) % 2 === 0) r(px / 2, py / 2, L, L, NQ.ink);
    }
};
const shadow = (r: Rect, cx: number, w: number) => shade(r, cx, 14.75, w, 1);

const DECOR_ART: Record<RegionDecor, (r: Rect) => void> = {
  chestnut: (r) => {
    shadow(r, 8, 6);
    box(r, 7, 9, 2, 6, NQ.brown);
    blob(r, 8, 6.5, 6.5, 5.5, NQ.green);
    oval(r, 6.5, 5, 4, 3, NQ.leaf);
    for (const [x, y] of [
      [4, 6],
      [9, 3.5],
      [10.5, 8],
      [6, 9],
    ] as const) {
      r(x, y, 1.5, 1.5, NQ.ochre);
      r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.brown);
    }
  },
  jomonPot: (r) => {
    shadow(r, 8, 4);
    box(r, 4.5, 1.5, 7, 2, NQ.tan);
    box(r, 5, 3, 6, 11.5, NQ.tan);
    for (let y = 4; y < 14; y += 1.5) r(5.5, y, 5, L, NQ.brown);
    for (let y = 4.5; y < 14; y += 3) r(6, y, 0.5, 0.5, NQ.sand);
    r(5.5, 3.5, 1, 10.5, NQ.sand);
  },
  straw: (r) => {
    shadow(r, 8, 6);
    blob(r, 8, 9.5, 6, 5, NQ.gold);
    for (let x = 3; x < 13; x += 1.5) r(x, 6, L, 8, NQ.ochre);
    oval(r, 6.5, 8, 2.5, 3, NQ.cream);
    box(r, 6.5, 2.5, 3, 3, NQ.ochre);
    r(5, 9, 6, L, NQ.amber);
  },
  sakura: (r) => {
    shadow(r, 8, 6.5);
    box(r, 7, 9.5, 2, 5.5, NQ.brown);
    blob(r, 8, 6.5, 7, 6, NQ.blush);
    oval(r, 10.5, 8.5, 3.5, 3, NQ.berry);
    oval(r, 6, 4.5, 4, 3, NQ.blush);
    dots(r, 61, 14, NQ.white);
    r(4.5, 3, 1.5, 0.5, NQ.white);
  },
  apple: (r) => {
    shadow(r, 8, 6);
    box(r, 7, 9.5, 2, 5.5, NQ.brown);
    blob(r, 8, 6.5, 6.5, 5.5, NQ.green);
    oval(r, 6.5, 5, 4, 3, NQ.leaf);
    for (const [x, y] of [
      [4.5, 6],
      [8.5, 3],
      [10.5, 7.5],
      [6.5, 9],
    ] as const) {
      r(x, y, 1.5, 1.5, NQ.red);
      r(x, y, 0.5, 0.5, NQ.white);
      r(x + 1, y + 1, 0.5, 0.5, NQ.brick);
    }
  },
  beechTree: (r) => {
    shadow(r, 8, 6);
    box(r, 6.5, 7, 3, 8, NQ.silver);
    r(7, 9, 1, 1, NQ.cloud);
    r(8, 11, 1, 1.5, NQ.gray);
    r(7, 13, 0.5, 1, NQ.gray);
    blob(r, 8, 5, 7, 4.5, NQ.leaf);
    oval(r, 6, 3.5, 4, 2.5, NQ.lime);
    oval(r, 11, 7, 3, 2, NQ.green);
  },
  fern: (r) => {
    for (const [dx, h, c] of [
      [-3, 6, NQ.green],
      [0, 8, NQ.leaf],
      [3, 6, NQ.green],
    ] as const) {
      const x = 8 + dx;
      r(x, 15 - h, L, h, NQ.forest);
      for (let y = 15 - h + 0.5; y < 15; y += 1) {
        r(x - 1.5, y, 1.5, L, c);
        r(x + 0.5, y, 1.5, L, c);
      }
    }
  },
  reeds: (r) => {
    for (const [x, h] of [
      [4, 9],
      [6.5, 12],
      [9, 10],
      [11.5, 8],
    ] as const) {
      r(x, 15 - h, L, h, NQ.green);
      r(x + 0.5, 15 - h + 2, L, h - 2, NQ.leaf);
      r(x - 0.5, 15 - h - 1.5, 1.5, 2.5, NQ.brown);
    }
  },
  maiden: (r) => {
    shadow(r, 8, 6);
    box(r, 3, 11.5, 10, 3.5, NQ.silver);
    r(3.5, 12, 9, 1, NQ.cloud);
    // 2 人が 手を あわせて 向きあう 像
    for (const [x, flip] of [
      [5, 1],
      [9, -1],
    ] as const) {
      box(r, x, 4, 2.5, 7.5, NQ.teal);
      blob(r, x + 1.25, 3, 1.25, 1.25, NQ.teal);
      r(x + (flip > 0 ? 2 : -0.5), 6, 1.5, L, NQ.teal);
      r(x + 0.5, 4.5, 0.5, 5, NQ.aqua);
    }
  },
  mossRock: (r) => {
    shadow(r, 8, 6.5);
    blob(r, 8, 10, 6.5, 4.5, NQ.gray);
    oval(r, 6.5, 9, 4, 2.5, NQ.silver);
    oval(r, 8, 6.75, 5.5, 1.75, NQ.leaf);
    dots(r, 63, 4, NQ.lime);
    r(10, 12, 2, L, NQ.slate);
  },
  stall: (r) => {
    box(r, 1.5, 4, 0.75, 11, NQ.brown);
    box(r, 13.75, 4, 0.75, 11, NQ.brown);
    box(r, 0.5, 1, 15, 4, NQ.white);
    for (let x = 1; x < 15; x += 2.5) r(x, 1.5, 1.25, 3, NQ.blue);
    r(0.5, 5, 15, L, NQ.ink);
    box(r, 2, 10, 12, 5, NQ.tan);
    // さかなと やさい
    for (const [x, c] of [
      [3, NQ.sky],
      [6, NQ.silver],
      [9, NQ.red],
      [11.5, NQ.leaf],
    ] as const) {
      r(x, 8.5, 2, 1.5, c);
      r(x, 8.5, 0.5, 0.5, NQ.white);
    }
  },
  gull: (r) => {
    shade(r, 8, 13.5, 3, 0.75);
    blob(r, 8, 10, 3.5, 2, NQ.white);
    blob(r, 10.5, 7.5, 1.5, 1.5, NQ.white);
    r(11.5, 7.5, 1.5, 0.5, NQ.gold);
    r(11, 7, 0.5, 0.5, NQ.ink);
    r(5, 9, 4, 1, NQ.gray);
    r(4.5, 8.5, 2, 0.5, NQ.slate);
    r(7.5, 12, 0.5, 1.5, NQ.gold);
    r(9, 12, 0.5, 1.5, NQ.gold);
  },
  tuna: (r) => {
    shadow(r, 8, 7);
    box(r, 2.5, 11.5, 11, 3.5, NQ.gray);
    r(3, 12, 10, 1, NQ.silver);
    // マグロ（左むき）
    blob(r, 8, 7, 6, 2.75, NQ.navy);
    oval(r, 7.5, 8, 5, 1.5, NQ.silver);
    r(13, 5, 1.5, 4, NQ.ink);
    r(13.5, 5.5, 1, 3, NQ.navy);
    r(7, 3.5, 2, 1.5, NQ.navy);
    r(3.5, 6.5, 0.5, 0.5, NQ.white);
    r(10, 9.5, 2, 0.5, NQ.gold);
  },
  buoy: (r) => {
    shadow(r, 8, 6.5);
    blob(r, 8, 11, 6.5, 3.5, NQ.teal);
    for (let x = 2.5; x < 14; x += 1.5) r(x, 8.5, L, 5, NQ.navy);
    for (const [x, y] of [
      [4, 7],
      [9.5, 6.5],
      [7, 9.5],
      [12, 9],
    ] as const) {
      blob(r, x, y, 1.5, 1.5, NQ.orange);
      r(x - 0.75, y - 0.75, 0.5, 0.5, NQ.cream);
    }
  },
  kingyo: (r) => {
    box(r, 7.5, 9, 1, 6, NQ.brown);
    // 金魚の ちょうちん
    blob(r, 7, 5.5, 4.5, 3.5, NQ.red);
    oval(r, 6, 4.5, 2.5, 1.5, NQ.white);
    r(11, 3.5, 2.5, 1.5, NQ.red);
    r(11, 6, 2.5, 1.5, NQ.red);
    r(4, 5, 0.75, 0.75, NQ.ink);
    r(5, 8.5, 4, 0.5, NQ.gold);
  },
  pinwheel: (r) => {
    r(7.75, 7, L, 8, NQ.brown);
    const blades: [number, number, string][] = [
      [5, 3, NQ.red],
      [8.5, 3, NQ.gold],
      [8.5, 6.5, NQ.azure],
      [5, 6.5, NQ.leaf],
    ];
    for (const [x, y, c] of blades) box(r, x, y, 3, 3, c);
    r(7.5, 6, 1, 1, NQ.white);
  },
  jizo: (r) => {
    shadow(r, 8, 5);
    box(r, 4.5, 12.5, 7, 2.5, NQ.gray);
    box(r, 5.5, 6.5, 5, 6.5, NQ.silver);
    blob(r, 8, 4.5, 2.25, 2.25, NQ.silver);
    r(6.5, 4.5, 0.5, 0.5, NQ.slate);
    r(9, 4.5, 0.5, 0.5, NQ.slate);
    box(r, 5.5, 6.5, 5, 2.5, NQ.red);
    r(6, 7, 4, 0.5, NQ.vermilion);
  },
  scarecrow: (r) => {
    r(7.75, 5, L, 10, NQ.brown);
    box(r, 3, 7, 10, 1, NQ.brown);
    box(r, 5, 7.5, 6, 4.5, NQ.blue);
    r(5.5, 8, 5, 1, NQ.sky);
    blob(r, 8, 5, 2, 2, NQ.cream);
    box(r, 4.5, 2, 7, 1.5, NQ.gold);
    box(r, 6, 0.5, 4, 2, NQ.gold);
    r(7, 4.5, 0.5, 0.5, NQ.ink);
    r(8.5, 4.5, 0.5, 0.5, NQ.ink);
  },
  flowers: (r) => {
    for (const [x, y, c] of [
      [3.5, 8, NQ.white],
      [7, 5, NQ.yellow],
      [10.5, 9, NQ.blush],
      [6, 11, NQ.white],
    ] as const) {
      r(x + 0.5, y + 1.5, L, 2.5, NQ.green);
      r(x, y, 1.5, 1.5, c);
      r(x + 0.5, y + 0.5, 0.5, 0.5, NQ.gold);
    }
  },
};

/**
 * テーマの 地面を 見た目用の 絵（'overworld-view'）にも 描く（2.5 次元の terrainMesh は 見た目用の 絵だけを 使う）。
 * at は 地面と もようから 見た目の 番号（overworldView.ts の themeViewTile）
 */
export function drawRegionGroundViews(
  { tile }: Pick<TileApi, 'tile'>,
  at: (ground: RegionGround, variant: number) => number,
): void {
  for (const g of Object.keys(GROUND_ART) as Exclude<RegionGround, 'paving'>[])
    REGION_GROUNDS[g].forEach((_, v) => tile(at(g, v), (r) => GROUND_ART[g](r, v)));
  [false, true].forEach((dots, v) => tile(at('paving', v), (r) => pavingArt(r, dots)));
}

export function drawRegionTiles({ tile }: TileApi): void {
  for (const g of Object.keys(GROUND_ART) as Exclude<RegionGround, 'paving'>[])
    REGION_GROUNDS[g].forEach((n, v) => tile(n, (r) => GROUND_ART[g](r, v)));
  for (const d of Object.keys(DECOR_ART) as RegionDecor[]) tile(REGION_DECOR[d].id, (r) => DECOR_ART[d](r));
}
