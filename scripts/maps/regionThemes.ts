/**
 * 名所エリアの テーマ（scripts/data/mapLooks.ts の FieldLook.regionThemes。書いて いない エリアは autoThemes.ts）。
 *  - 地面：エリアの 中の 陸を 1 しゅるいに そろえる（道・海・湖・さかいの 山なみ・ゆけむり は のぞく）。
 *    2 しゅるいの もようを 場所で まぜる（同じ 絵が ならばない）
 *  - かざり：名所らしい 物（クリの 木・わらの 山・さくら・ブナ …）を まく
 * かえた マスは もとの 地面を groundUnified に のこし、つぎに よぶ ときは まず もとに もどす（何回 よんでも 同じ）。
 */
import type { RegionTheme } from '../data/mapLooks.js';
import { REGION_GROUNDS, type RegionGround } from '../../src/shared/regionTiles.js';

/** テーマの 絵の ない 地面（もとの フィールドの タイルで そろえる）：山の 地面・果樹園 */
const BASE_GROUNDS = { mountain: [151, 152], orchard: [157, 158] } as const;
/** エリアの テーマの 地面 */
export type ThemeGround = RegionGround | keyof typeof BASE_GROUNDS;
const groundTiles = (g: ThemeGround): readonly [number, number] =>
  g in BASE_GROUNDS ? BASE_GROUNDS[g as keyof typeof BASE_GROUNDS] : REGION_GROUNDS[g as RegionGround];

/**
 * そろえない 地面：海・湖（3）・さかいの 山なみ（159）・恐山の ゆけむり（162）・道（163）、
 * 県境の 石垣（301）・都市の 道路（302〜304）・崖（305）・段々の 階段（306）
 */
export const KEEP_GROUND = new Set([0, 3, 159, 162, 163, 301, 302, 303, 304, 305, 306]);
const KEEP = KEEP_GROUND;

export interface RegionGrid {
  ids: string[];
  rows: string[];
}

/** 場所で きまる 0〜1 の 数 */
const rand = (x: number, y: number, salt: number) =>
  ((Math.imul(x * 7919 + salt * 104729, 73856093) ^ Math.imul(y * 6271 + salt, 19349663)) >>> 0) / 2 ** 32;

/** その マスの エリアの id（エリアの 外は ''） */
export const regionIdAt = (grid: RegionGrid, x: number, y: number): string => {
  const ch = grid.rows[y]?.[x];
  if (!ch || ch === '.') return '';
  return grid.ids[ch.charCodeAt(0) - 97] ?? '';
};

/** 前に そろえた 地面を もとに もどす */
export function undoGround(raw: unknown, bg: number[]): void {
  for (const [i, t] of typeof raw === 'string' ? (JSON.parse(raw) as [number, number][]) : []) bg[i] = t;
}

/** エリアごとに 地面を そろえる。もどすための [マス, もとの 地面] を かえす */
export function unifyGround(
  w: number,
  h: number,
  bg: number[],
  grid: RegionGrid,
  themes: Record<string, RegionTheme>,
): [number, number][] {
  const undo: [number, number][] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const theme = themes[regionIdAt(grid, x, y)];
      if (!theme || KEEP.has(bg[i]!) || theme.keep?.includes(bg[i]!)) continue;
      const [a, b] = groundTiles(theme.ground);
      // 2 つめの もようは ゆっくり かわる まとまりで ときどき（ばらばらの 点に しない）
      const t = rand(Math.floor(x / 3), Math.floor(y / 3), 11) < 0.22 && rand(x, y, 12) < 0.7 ? b : a;
      if (bg[i] === t) continue;
      undo.push([i, bg[i]!]);
      bg[i] = t;
    }
  return undo;
}
