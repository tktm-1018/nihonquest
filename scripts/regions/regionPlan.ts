/**
 * 名所エリアの エリアわけ・さかいの 山なみ・関所 を きめる（scripts/scaffold-maps.ts の regionPartition から）。
 *  1. 前の マップ（maps/<県>-field.json）と 同じ 大きさ なら、前の エリアわけ・山なみ・関所を そのまま つかう
 *     （作りなおしても 形が かわらず、関所の 置き場所の 総当たりも しない）
 *  2. 大きさが かわった ときは、前の エリアの 形を のばして つかう（scaledPartition.ts）
 *  3. 前の マップが ない ときだけ、並べ方の 総当たり（connectedPartition.ts）
 * 山なみは partitionWalls.ts（1 マスずつ きめる。だめな ときだけ 総当たり）
 */
import { existsSync, readFileSync } from 'node:fs';
import { partitionConnectedRegions } from './connectedPartition.js';
import { applyRegionWalls, type PlacedRegionGate, type RegionGateSpec } from './partitionWalls.js';
import { scaledPartition } from './scaledPartition.js';

export interface RegionPlanInput {
  prefId: string;
  /** 前の マップ（ないことも ある） */
  file: string;
  ids: string[];
  width: number;
  cellCount: number;
  walkable: (i: number) => boolean;
  around: (i: number) => number[];
  /** エリアごとの たね（1 つめは ぬしの 場所） */
  seeds: number[][];
  gates: RegionGateSpec[];
}

interface PrevMap {
  width: number;
  height: number;
  properties?: { name: string; value: unknown }[];
  layers: {
    name: string;
    objects?: {
      name: string;
      type: string;
      x: number;
      y: number;
      properties?: { name: string; value: unknown }[];
    }[];
  }[];
}

/** 前の マップと 同じ 大きさなら、その エリアわけ（山なみは -1）と 関所 */
function reused(input: RegionPlanInput): { region: Int32Array; gates: PlacedRegionGate[] } | null {
  if (!existsSync(input.file)) return null;
  const map = JSON.parse(readFileSync(input.file, 'utf8')) as PrevMap;
  if (map.width !== input.width || map.width * map.height !== input.cellCount) return null;
  const raw = map.properties?.find((p) => p.name === 'regions')?.value;
  if (typeof raw !== 'string') return null;
  const prev = JSON.parse(raw) as { ids: string[]; rows: string[] };
  if (prev.ids.join(',') !== input.ids.join(',')) return null;
  const objects = map.layers.flatMap((l) => l.objects ?? []);
  const gates: PlacedRegionGate[] = [];
  for (const o of objects.filter((o) => o.type === 'regionGate')) {
    const between = String(o.properties?.find((p) => p.name === 'between')?.value ?? '').split(',') as [
      string,
      string,
    ];
    const openedBy = String(o.properties?.find((p) => p.name === 'openedBy')?.value ?? '');
    gates.push({ i: Math.floor(o.y / 16) * input.width + Math.floor(o.x / 16), between, openedBy });
  }
  const want = (g: RegionGateSpec) => [...g.between].sort().join(',');
  if (gates.map(want).sort().join('|') !== input.gates.map(want).sort().join('|')) return null;
  const region = new Int32Array(input.cellCount).fill(-1);
  for (let i = 0; i < input.cellCount; i++) {
    const ch = prev.rows[Math.floor(i / input.width)]?.[i % input.width];
    if (ch && ch !== '.' && input.walkable(i)) region[i] = ch.charCodeAt(0) - 97;
  }
  // たねが エリアの 中に あるか（地形が かわって いれば つかわない）
  if (input.seeds.some((list, r) => region[list[0]!] !== r)) return null;
  return { region, gates };
}

export function planRegions(input: RegionPlanInput): { region: Int32Array; gates: PlacedRegionGate[] } {
  const same = reused(input);
  if (same) return same;
  // エリアごとの 歩く きょり（関所の 場所を きめる）
  const bfs = (starts: number[]) => {
    const d = new Int32Array(input.cellCount).fill(-1);
    const q = [...starts];
    for (const s of starts) d[s] = 0;
    for (let h = 0; h < q.length; h++)
      for (const j of input.around(q[h]!))
        if (d[j] === -1 && input.walkable(j)) {
          d[j] = d[q[h]!]! + 1;
          q.push(j);
        }
    return d;
  };
  const opts = {
    prefId: input.prefId,
    cellCount: input.cellCount,
    walkable: input.walkable,
    around: input.around,
    anchors: input.seeds,
    requiredAdjacencies: input.gates.map(
      ({ between }) => between.map((id) => input.ids.indexOf(id)) as [number, number],
    ),
  };
  const region =
    scaledPartition({ ...opts, file: input.file, ids: input.ids, w: input.width }) ??
    partitionConnectedRegions(opts);
  const gates = applyRegionWalls({
    prefId: input.prefId,
    ids: input.ids,
    region,
    distances: input.seeds.map(bfs),
    seedIndexes: input.seeds,
    protectedIndexes: new Set(input.seeds.flat()),
    width: input.width,
    around: input.around,
    gates: input.gates,
  });
  return { region, gates };
}
