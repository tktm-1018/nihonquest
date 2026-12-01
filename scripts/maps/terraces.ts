/**
 * 高さの ある 段々（2.5 次元の 見どころ。src/core/world/terrainElevation.ts の 'elevation' レイヤー）。
 * 段々と その まわり 1 マスには かざりを 置かない（坂・階段の 出口を ふさがない。fieldDecor.ts が terraceZone を 見る）。
 * 2026-12-01 まで 青森の 町の そばに あった「りんご畑の 段々」を、町の 通りと かさならない よう
 * 名所エリア（いまは 弘前）の 中の 広い 所へ うつした（scripts/data/mapLooks.ts の FieldLook.terraces）。
 *  - 台地（14×8）は 高さ 4。西の 2 だん目に のぼり坂（1→2→3）、東の 3 だん目に くだり坂（3→2→1）
 *  - 南の まん中 3 マスが 階段（3→2→1。地面は 階段の タイル 306）。南の ほかの マスは 崖（通れない）
 * かえた マスは terraceUndo に もとの 値を のこし、つぎに よぶ ときは まず もとに もどす（何回 よんでも 同じ）。
 */
import type { TiledJson } from './fieldDecor.js';

type TiledObject = NonNullable<TiledJson['layers'][number]['objects']>[number];

export interface TerraceLook {
  /** 物の 名前の 頭（orchard → orchard_terrace・orchard_stair_3 …） */
  name: string;
  /** 置く 名所エリアの id */
  region: string;
}

const W = 14;
const H = 8;
const TOP = 4;
const BLOCK = 3;
const ROAD = 163;
const STAIRS_TILE = 306;
const WATER = 3;
const RIDGE = 159;
/** 階段の 列（台地の 左から） */
const STAIR_X = 7;
const STAIR_W = 3;

interface Rect {
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  elevation: number;
}

/** 台地の 左上（x0, y0）からの 段々の 四角（あとの 物ほど 上書き） */
function shape(name: string, x0: number, y0: number): Rect[] {
  const r = (n: string, x: number, y: number, w: number, h: number, elevation: number): Rect => ({
    name: `${name}_${n}`,
    x: x0 + x,
    y: y0 + y,
    w,
    h,
    elevation,
  });
  return [
    r('terrace', 0, 0, W, H, TOP),
    r('west_ramp_1', 0, 1, 1, 1, 1),
    r('west_ramp_2', 1, 1, 1, 1, 2),
    r('west_ramp_3', 2, 1, 1, 1, 3),
    r('east_ramp_3', W - 3, 2, 1, 1, 3),
    r('east_ramp_2', W - 2, 2, 1, 1, 2),
    r('east_ramp_1', W - 1, 2, 1, 1, 1),
    r('stair_3', STAIR_X, H, STAIR_W, 1, 3),
    r('stair_2', STAIR_X, H + 1, STAIR_W, 1, 2),
    r('stair_1', STAIR_X, H + 2, STAIR_W, 1, 1),
  ];
}

/** 前に 段々で かえた マスを もどし、段々の レイヤーを はずす（addTerraces の 前、通りを もどす 前に よぶ）。前の レイヤーの id を かえす */
export function undoTerraces(map: TiledJson, bg: number[], col: number[]): number | undefined {
  const undoRaw = map.properties?.find((p) => p.name === 'terraceUndo')?.value;
  for (const [i, b, c] of typeof undoRaw === 'string' ? (JSON.parse(undoRaw) as [number, number, number][]) : []) {
    bg[i] = b;
    col[i] = c;
  }
  map.properties = (map.properties ?? []).filter((p) => p.name !== 'terraceUndo' && p.name !== 'terraceZone');
  const oldId = map.layers.find((l) => l.name === 'elevation')?.id;
  map.layers = map.layers.filter((l) => l.name !== 'elevation');
  return oldId;
}

export function addTerraces(
  map: TiledJson,
  bg: number[],
  col: number[],
  objects: TiledObject[],
  regionAt: (x: number, y: number) => string,
  terraces: readonly TerraceLook[],
  layerId?: number,
): void {
  const { width: w, height: h } = map;
  if (!terraces.length) return;

  const objectAt = new Set(objects.map((o) => Math.floor(o.y / 16) * w + Math.floor(o.x / 16)));
  const free = (x: number, y: number, region: string) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return false;
    const i = y * w + x;
    return (
      regionAt(x, y) === region &&
      col[i] !== BLOCK &&
      ![ROAD, WATER, RIDGE].includes(bg[i]!) &&
      !objectAt.has(i)
    );
  };
  const undo = new Map<number, [number, number, number]>();
  const set = (i: number, b: number, c: number) => {
    if (!undo.has(i)) undo.set(i, [i, bg[i]!, col[i]!]);
    bg[i] = b;
    col[i] = c;
  };
  const rects: Rect[] = [];
  const zones: [number, number, number, number][] = [];
  for (const terrace of terraces) {
    // エリアの 中で、段々と まわり 2 マス（南は 階段の 先 まで）が ぜんぶ あいている 所。エリアの まん中に 近い じゅん
    const cells: [number, number][] = [];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (regionAt(x, y) === terrace.region) cells.push([x, y]);
    if (!cells.length) continue;
    const cx = cells.reduce((a, c) => a + c[0], 0) / cells.length;
    const cy = cells.reduce((a, c) => a + c[1], 0) / cells.length;
    // 段々（台地と 階段）の マスが ぜんぶ あいていて、階段の 下と、西か 東の 坂の 出口が あいている 所
    const fits = (x0: number, y0: number) => {
      for (let y = y0; y < y0 + H + 3; y++)
        for (let x = x0; x < x0 + W; x++) if (!free(x, y, terrace.region)) return false;
      for (let x = x0 + STAIR_X; x < x0 + STAIR_X + STAIR_W; x++)
        if (!free(x, y0 + H + 3, terrace.region)) return false;
      return free(x0 - 1, y0 + 1, terrace.region) || free(x0 + W, y0 + 2, terrace.region);
    };
    const candidates = cells
      .map(([x, y]) => [x - (W >> 1), y - (H >> 1)] as const)
      .sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy) || a[1] - b[1] || a[0] - b[0]);
    const at = candidates.find(([x0, y0]) => fits(x0, y0));
    if (!at) {
      console.warn(`  ${terrace.region} に 段々（${terrace.name}）を おける 場所が ありません`);
      continue;
    }
    const [x0, y0] = at;
    rects.push(...shape(terrace.name, x0, y0));
    zones.push([x0 - 1, y0 - 1, x0 + W, y0 + H + 3]);
    // 階段の 地面と、南の 崖（階段 いがい は 通れない）
    for (let y = y0 + H; y < y0 + H + 3; y++)
      for (let x = x0 + STAIR_X; x < x0 + STAIR_X + STAIR_W; x++) set(y * w + x, STAIRS_TILE, 0);
    for (let x = x0; x < x0 + W; x++)
      if (x < x0 + STAIR_X || x >= x0 + STAIR_X + STAIR_W) set((y0 + H) * w + x, bg[(y0 + H) * w + x]!, BLOCK);
  }
  const objectsLayer = map.layers.findIndex((l) => l.name === 'objects');
  map.layers.splice(objectsLayer < 0 ? map.layers.length : objectsLayer, 0, {
    id: layerId ?? map.nextlayerid++,
    name: 'elevation',
    type: 'objectgroup',
    visible: true,
    opacity: 1,
    x: 0,
    y: 0,
    objects: rects.map((r) => ({
      id: map.nextobjectid++,
      name: r.name,
      type: 'elevation',
      x: r.x * 16,
      y: r.y * 16,
      width: r.w * 16,
      height: r.h * 16,
      properties: [{ name: 'elevation', type: 'int', value: r.elevation }],
    })),
  } as TiledJson['layers'][number]);
  map.properties = [
    ...(map.properties ?? []),
    { name: 'terraceUndo', type: 'string', value: JSON.stringify([...undo.values()].sort((a, b) => a[0] - b[0])) },
    { name: 'terraceZone', type: 'string', value: JSON.stringify(zones) },
  ];
}
