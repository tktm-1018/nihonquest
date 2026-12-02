/**
 * エリアの テーマを 地形から 自動で きめる（2026-12-02「エリアで 画面が 統一されて いないので 統一して」）。
 * mapLooks.ts に テーマを 書いて いない エリアは、いまの 地面で いちばん 多い 性質（草原・森・山・浜・岸・たはた）の
 * テーマに そろえる。モンスターの 出方（地面の 性質）は ほぼ かわらない。県庁所在地の エリアは 町の 石だたみ。
 */
import { existsSync, readFileSync } from 'node:fs';
import type { RegionTheme } from '../data/mapLooks.js';
import { GROUND_TILES, GROUNDS, groundOfTile, type Ground } from '../../src/core/world/ground.js';
import { regionIdAt, type RegionGrid } from './regionThemes.js';

/** 地面の 性質 → テーマ */
const BY_GROUND: Record<Ground, RegionTheme> = {
  grass: {
    ground: 'meadow',
    decor: [
      { kind: 'flowers', rate: 1 / 22 },
      { kind: 'chestnut', rate: 1 / 60 },
    ],
  },
  forest: {
    ground: 'beech',
    decor: [
      { kind: 'beechTree', rate: 1 / 6 },
      { kind: 'fern', rate: 1 / 10 },
    ],
  },
  mountain: {
    ground: 'mountain',
    decor: [
      { kind: 'mossRock', rate: 1 / 16 },
      { kind: 'fern', rate: 1 / 24 },
    ],
  },
  beach: {
    ground: 'cape',
    decor: [
      { kind: 'gull', rate: 1 / 20 },
      { kind: 'buoy', rate: 1 / 60 },
    ],
  },
  shore: { ground: 'lakeside', decor: [{ kind: 'reeds', rate: 1 / 12 }] },
  farm: {
    ground: 'paddy',
    decor: [
      { kind: 'straw', rate: 1 / 30 },
      { kind: 'scarecrow', rate: 1 / 45 },
    ],
  },
};

/** 同じ 性質の エリアが 2 つめ に なった ときの べつの 見た目（地面の 性質は 同じ） */
const SECOND: Partial<Record<Ground, RegionTheme>> = {
  grass: {
    ground: 'lawn',
    decor: [
      { kind: 'flowers', rate: 1 / 18 },
      { kind: 'sakura', rate: 1 / 70 },
    ],
  },
  forest: {
    ground: 'moss',
    decor: [
      { kind: 'mossRock', rate: 1 / 9 },
      { kind: 'fern', rate: 1 / 7 },
    ],
  },
  mountain: {
    ground: 'ash',
    decor: [
      { kind: 'mossRock', rate: 1 / 18 },
      { kind: 'jizo', rate: 1 / 120 },
    ],
  },
};

/** 県庁所在地の 町 */
const CAPITAL: RegionTheme = {
  ground: 'paving',
  decor: [
    { kind: 'flowers', rate: 1 / 30 },
    { kind: 'stall', rate: 1 / 90 },
  ],
};

/** 果樹園（りんご・もも）が 多い エリア */
const ORCHARD: RegionTheme = {
  ground: 'orchard',
  decor: [
    { kind: 'apple', rate: 1 / 14 },
    { kind: 'flowers', rate: 1 / 26 },
  ],
};
const ORCHARD_TILES = new Set([157, 158]);
const SHORE_TILES = new Set([147, 148, 153, 154]);

const total = (c: Map<unknown, number>) => [...c.values()].reduce((a, b) => a + b, 0);

/** エリアごとの テーマ（bg は テーマを あてる 前の 地面） */
export function autoThemes(
  w: number,
  h: number,
  bg: readonly number[],
  grid: RegionGrid,
  /** 出現表の ある 地面（どれかの エリアに かならず のこす。森の モンスターが 出なく ならない よう） */
  need: readonly Ground[] = [],
): Record<string, RegionTheme> {
  const counts = new Map<string, Map<Ground | 'orchard', number>>();
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const id = regionIdAt(grid, x, y);
      const t = bg[y * w + x]!;
      // 道は 草原 あつかい、浜・岸は そのまま のこるので 数えない
      const g = t === 163 || SHORE_TILES.has(t) ? null : ORCHARD_TILES.has(t) ? 'orchard' : groundOfTile(t);
      if (!id || !g) continue;
      const c = counts.get(id) ?? new Map();
      c.set(g, (c.get(g) ?? 0) + 1);
      counts.set(id, c);
    }
  const themes: Record<string, RegionTheme> = {};
  // 同じ 県の エリアどうしが 同じ 見た目に ならないよう、まだ 使って いない 性質（2 わり以上 ある もの）を 先に えらぶ
  const used = new Set<string>();
  const sized = grid.ids
    .map((id) => ({ id, c: counts.get(id) }))
    .filter((r) => r.c && !r.id.endsWith('-capital'))
    .sort((a, b) => total(b.c!) - total(a.c!));
  for (const id of grid.ids) if (id.endsWith('-capital')) themes[id] = CAPITAL;
  // 出現表の ある 地面は、その 地面の わりあいが いちばん 多い エリアに あてる
  // 浜・岸は どの エリアでも のこすので、ここでは あてない
  const keep: number[] = [...SHORE_TILES];
  // ある エリアが 少ない 地面から 先に（山が 1 エリアにしか ない ときに 森で うめない）
  const holders = (g: Ground) => sized.filter((r) => (r.c!.get(g) ?? 0) > 0).length;
  const needed = [...new Set(need)].filter((n) => n !== 'beach' && n !== 'shore');
  for (const g of needed.sort((a, b) => holders(a) - holders(b))) {
    const best = sized
      .filter((r) => !themes[r.id] && (r.c!.get(g) ?? 0) > 0)
      .sort((a, b) => (b.c!.get(g) ?? 0) / total(b.c!) - (a.c!.get(g) ?? 0) / total(a.c!))[0];
    if (!best) {
      // あてる エリアが ない 地面は、どの エリアでも そのまま のこす
      for (const t of GROUND_TILES[g]) keep.push(t);
      if (g === 'forest') keep.push(11);
      if (g === 'mountain') keep.push(12);
      continue;
    }
    themes[best.id] = BY_GROUND[g];
    used.add(g);
  }
  for (const { id, c } of sized) {
    if (themes[id]) continue;
    // 果樹園は たはたの 一つ。たはたと 果樹園を あわせて 数え、多い ほうの 見た目
    const farm = (c!.get('farm') ?? 0) + (c!.get('orchard') ?? 0);
    const entries = [...c!.entries()].filter(([g]) => g !== 'farm' && g !== 'orchard');
    entries.push([(c!.get('orchard') ?? 0) > (c!.get('farm') ?? 0) ? 'orchard' : 'farm', farm]);
    entries.sort((a, b) => b[1] - a[1]);
    const sum = total(c!);
    const fresh = entries.find(([g, n]) => !used.has(g) && n >= sum * 0.2)?.[0];
    const pick = fresh ?? entries[0]![0];
    const second = !fresh && !used.has(`${pick}2`) && pick !== 'orchard' ? SECOND[pick] : undefined;
    used.add(second ? `${pick}2` : pick);
    themes[id] = second ?? (pick === 'orchard' ? ORCHARD : BY_GROUND[pick]);
  }
  for (const id of Object.keys(themes)) themes[id] = { ...themes[id]!, keep };
  return themes;
}

/** 県の 出現表に ある 地面（content/prefectures/<県>.json の encounters の zone） */
export function encounterGrounds(prefId: string): Ground[] {
  const file = `content/prefectures/${prefId}.json`;
  if (!prefId || !existsSync(file)) return [];
  const pref = JSON.parse(readFileSync(file, 'utf8')) as { encounters?: { zone: string }[] };
  return (pref.encounters ?? [])
    .map((e) => e.zone)
    .filter((z): z is Ground => (GROUNDS as readonly string[]).includes(z));
}
