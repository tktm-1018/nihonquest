/**
 * 名所エリアの エリアわけ ＋ 県庁所在地の エリアの 切り出し（scripts/scaffold-maps.ts の regionPartition から）。
 * 県庁所在地の エリア（ぬしの いない start）は、ほかの エリアを わけた あとで まわりの エリアから 切り出す
 * （scripts/regions/capitalArea.ts）。町の エリアに つけかえた 関所が content と ちがう ときは 警告を 出す。
 */
import { GROUND_TILES } from '../../src/core/world/ground.js';
import { carveCapitalArea } from './capitalArea.js';
import { planRegions } from './regionPlan.js';
import type { PlacedRegionGate, RegionGateSpec } from './partitionWalls.js';

export interface CapitalPartitionInput {
  prefId: string;
  file: string;
  ids: string[];
  regions: { id: string; start?: boolean; boss?: unknown }[];
  regionGates: RegionGateSpec[];
  w: number;
  h: number;
  cellCount: number;
  walkable: (i: number) => boolean;
  around: (i: number) => number[];
  seeds: number[][];
  /** 離島への 港を 置く 目あて（タイル座標）。いちばん ちかい 海ぞいの マスは 町の エリアに しない */
  portTarget: [number, number] | null;
  coastal: (i: number) => boolean;
}

export interface CapitalPartition {
  region: Int32Array;
  gates: PlacedRegionGate[];
  /** 県庁所在地の エリアの 番号（無ければ -1）と、町を 出て さいしょに 行く エリアの 番号 */
  capIdx: number;
  firstIdx: number;
  /** 町を 置く マス（無ければ -1） */
  townAt: number;
  /** 切り出す 前の エリアわけ（マップの regionPlan に のこす） */
  plan: { ids: string[]; rows: string[]; gates: PlacedRegionGate[] } | null;
}

export function partitionWithCapital(input: CapitalPartitionInput): CapitalPartition {
  const { prefId, ids, regions, around } = input;
  const data = { regionGates: input.regionGates };
  const seedIdx = input.seeds;
  const n = input.cellCount;
  let portSpot: number | null = null;
  if (input.portTarget) {
    const [tx, ty] = input.portTarget;
    let best = Infinity;
    for (let i = 0; i < n; i++) {
      if (!input.walkable(i) || !input.coastal(i)) continue;
      const d = ((i % input.w) + 0.5 - tx) ** 2 + (Math.floor(i / input.w) + 0.5 - ty) ** 2;
      if (d < best) {
        best = d;
        portSpot = i;
      }
    }
  }
  // 県庁所在地の エリア（ぬしの いない start）は、ほかの エリアを わけた あとで はじめの エリアから 切り出す
  const capIdx = regions.findIndex((r) => r.start && !r.boss);
  const capId = capIdx >= 0 ? ids[capIdx]! : null;
  // 県庁所在地の エリアが ひらく 関所（町 ↔ はじめの エリア）
  const capGate = capId ? (data.regionGates ?? []).find((g) => g.openedBy === capId) : undefined;
  if (capId && !capGate) throw new Error(`${prefId}: 県庁所在地の エリア ${capId} の 関所が ありません`);
  const firstId = capGate?.between.find((id) => id !== capId);
  const inner = ids.filter((id) => id !== capId);
  const planned = planRegions({
    prefId,
    file: input.file,
    ids: inner,
    width: input.w,
    cellCount: n,
    walkable: input.walkable,
    around,
    seeds: inner.map((id) => seedIdx[ids.indexOf(id)]!),
    // 町の エリアに つけかえた 関所は、わける ときは はじめの エリアの 関所として あつかう
    gates: (data.regionGates ?? [])
      .filter((g) => g !== capGate)
      .map((g) => ({
        ...g,
        between: g.between.map((id) => (id === capId ? firstId! : id)) as [string, string],
      })),
    merge: capId && firstId ? { [capId]: firstId } : undefined,
  });
  // 切り出す 前の エリアわけ（つぎに 作りなおす ときに そのまま つかう：regionPlan.ts）
  const plan = {
    ids: inner,
    rows: Array.from({ length: input.h }, (_, y) =>
      Array.from({ length: input.w }, (_, x) => {
        const r = planned.region[y * input.w + x]!;
        return r < 0 ? '.' : String.fromCharCode(97 + r);
      }).join(''),
    ),
    gates: planned.gates,
  };
  const region = planned.region.map((r) => (r < 0 ? r : ids.indexOf(inner[r]!)));
  const gates = planned.gates.map((gate) => ({ ...gate }));
  let townAt = -1;
  if (capId && capGate && firstId) {
    const firstIdx = ids.indexOf(firstId);
    const carved = carveCapitalArea({
      region,
      w: input.w,
      cellCount: n,
      around,
      walkable: input.walkable,
      capIdx,
      firstIdx,
      capSeed: seedIdx[capIdx]![0]!,
      // 町の エリアの 広さ：エリア 1 つぶん（350〜900 マス）
      size: Math.max(
        350,
        Math.min(900, Math.round(region.reduce((k, v) => (v >= 0 ? k + 1 : k), 0) / ids.length)),
      ),
      protect: portSpot === null ? [] : [portSpot],
      gates: planned.gates.map((g) => ({
        i: g.i,
        between: g.between.map((id) => ids.indexOf(id)) as [number, number],
        toCapital: (data.regionGates ?? []).some(
          (c) =>
            c !== capGate &&
            c.between.includes(capId) &&
            c.between
              .map((id) => (id === capId ? firstId : id))
              .sort()
              .join(',') === [...g.between].sort().join(','),
        ),
      })),
    });
    if (carved === null) throw new Error(`${prefId}: 県庁所在地の エリアを 切り出せません`);
    for (const gate of gates) {
      const to = carved.moved.get(gate.i);
      if (to) gate.i = to.i;
      const between = to ? (to.between.map((r) => ids[r]!) as [string, string]) : gate.between;
      const same = (a: readonly string[], b: readonly string[]) =>
        [...a].sort().join() === [...b].sort().join();
      // content の regionGates（町の エリアに つけかえた ものも ふくむ）と おなじ ならびに する
      const declared = (data.regionGates ?? []).find((c) => c !== capGate && same(c.between, between));
      if (!declared) {
        const was = (data.regionGates ?? []).find(
          (c) =>
            c !== capGate &&
            c.openedBy === gate.openedBy &&
            same(
              c.between.map((id) => (id === capId ? firstId : id)),
              gate.between,
            ),
        );
        console.warn(
          `  ${prefId}: content の regionGates ${(was?.between ?? gate.between).join(' ↔ ')} を ${between.join(' ↔ ')} に して ください`,
        );
      }
      gate.between = declared?.between ?? between;
    }
    gates.unshift({ i: carved.gate, between: capGate.between, openedBy: capGate.openedBy });
    townAt = carved.town;
    if (process.env.NQ_DEBUG)
      console.error(
        prefId,
        ids.map((id, r) => `${id}:${region.reduce((k, v) => (v === r ? k + 1 : k), 0)}`).join(' '),
      );
  }
  const firstIdx = firstId ? ids.indexOf(firstId) : 0;
  return { region, gates, capIdx, firstIdx, townAt, plan: capId ? plan : null };
}

/** 県庁所在地の エリアは 町：森・山・砂浜・水べ・高い 山の 地面を 草原に する（町の 通りの 建物が 建てられる） */
export function cityGround(bg: number[], region: Int32Array, capIdx: number): void {
  if (capIdx < 0) return;
  const rough = new Set([
    ...GROUND_TILES.forest,
    ...GROUND_TILES.mountain,
    ...GROUND_TILES.beach,
    ...GROUND_TILES.shore,
    12,
  ]);
  for (let i = 0; i < bg.length; i++)
    if (region[i] === capIdx && rough.has(bg[i]!)) bg[i] = GROUND_TILES.grass[0]!;
}

/**
 * 関所から gap マスより はなれて いるか（ぬし・看板が 入口を ふさがない）。
 * 県庁所在地の 関所は まわり 5 マス はばで あいて いるので、看板は 4 マスより はなす
 */
export function awayFromGates(gates: readonly { i: number }[], w: number, i: number, gap = 2): boolean {
  return gates.every(
    (g) => Math.abs((g.i % w) - (i % w)) + Math.abs(Math.floor(g.i / w) - Math.floor(i / w)) > gap,
  );
}
