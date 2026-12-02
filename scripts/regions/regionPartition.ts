/**
 * 名所エリアの エリアわけ（scripts/scaffold-maps.ts の fieldMap から）。content の regions と geo.ts の たねから
 * エリアを わけ、県庁所在地の エリアを 切り出す（capitalPartition.ts）。
 */
import { existsSync, readFileSync } from 'node:fs';
import { ENCLAVES } from '../data/prefectures.js';
import {
  CAPITALS,
  ENCLAVE_GEO,
  EVENT_SPOTS,
  LANDMARK_SPOTS,
  REGION_SEEDS,
  type LonLat,
} from '../data/geo.js';
import { partitionWithCapital, type CapitalPartition } from './capitalPartition.js';
import {
  deriveRegionSeedCoordinates,
  filterRegionSeedCoordinates,
  type SeedEvent,
  type SeedRegion,
} from './seedCoordinates.js';

type Pt = [number, number];

/** scaffold-maps.ts の Land の うち、エリアわけに つかう ところ */
export interface PartitionLand {
  w: number;
  h: number;
  cells: string;
  label: Int32Array;
  largest: number;
  contains: (ll: LonLat) => boolean;
  tile: (ll: LonLat) => Pt;
  best: (ok: (i: number) => boolean, score: (i: number) => number) => Pt;
  coastal: (i: number) => boolean;
}

interface RegionDef extends SeedRegion {
  boss?: unknown;
}
export interface RegionPartition extends Omit<CapitalPartition, 'gates'> {
  ids: string[];
  /** マスごとの エリアの 番号（歩けない マスは -1） */
  region: Int32Array;
  /** 関所（エリアの さかいの 通れる 1 マス） */
  gates: { i: number; between: [string, string]; openedBy: string }[];
  /** エリアの ぬしが 立つ 目じるし（たねの 1 つ目） */
  bossAt: Map<string, Pt>;
  /** motif と event 物体を、content で宣言したエリア内へ置くための対応 */
  motifRegion: Map<string, number>;
  eventRegion: Map<string, number>;
}

/**
 * 名所エリア（content の regions）：たね（geo.ts の REGION_SEEDS）から 陸を 歩いて ちかい じゅんに エリアを わけ、
 * エリアの さかいの マスを 山なみ（'W'：通れない）に する。regionGates の 2 つの エリアの さかいに 関所を 1 マス あける
 * （2 つの たねから 歩いて いちばん ちかい さかい＝しぜんな 道）。エリアの 無い 県は null
 */
export function regionPartition(
  land: PartitionLand,
  prefId: string,
  opts: { root: string; mapsDir: string; enclaveLand: { contains: (ll: LonLat) => boolean } | null },
): RegionPartition | null {
  const file = `${opts.root}content/prefectures/${prefId}.json`;
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, 'utf8')) as {
    regions?: RegionDef[];
    regionGates?: { between: [string, string]; openedBy: string }[];
    events?: SeedEvent[];
  };
  const regions = data.regions ?? [];
  if (!regions.length) return null;
  const enclaveLand = opts.enclaveLand;
  const seedIsUsable = (coordinate: LonLat) =>
    land.contains(coordinate) && !enclaveLand?.contains(coordinate);
  const seeds = Object.fromEntries(
    regions.map((region) => {
      const candidates = deriveRegionSeedCoordinates(prefId, region, {
        explicitSeeds: REGION_SEEDS[prefId],
        landmarkSpots: LANDMARK_SPOTS[prefId],
        events: data.events ?? [],
        eventSpots: EVENT_SPOTS,
        capital: CAPITALS[prefId],
      });
      // 県庁所在地の エリア（ぬしの いない start）は 県庁所在地そのものが たね（離島の 範囲と かさなっても よい）
      if (region.start && !region.boss && CAPITALS[prefId]) return [region.id, [CAPITALS[prefId]!]];
      const usable = filterRegionSeedCoordinates(prefId, region, candidates, seedIsUsable, CAPITALS[prefId]);
      return [region.id, usable];
    }),
  );
  const ids = regions.map((r) => r.id);
  const motifRegion = new Map(
    regions.flatMap((region, index) => region.motifs.map((motifId) => [motifId, index] as const)),
  );
  const eventRegion = new Map(
    (data.events ?? []).flatMap((event) => {
      const index = event.motifId ? motifRegion.get(event.motifId) : undefined;
      return event.trigger && index !== undefined ? [[event.trigger.objectName, index] as const] : [];
    }),
  );
  const n = land.cells.length;
  const main = land.largest;
  const around = (i: number) => {
    const x = i % land.w;
    return [
      x > 0 ? i - 1 : -1,
      x < land.w - 1 ? i + 1 : -1,
      i - land.w,
      i >= n - land.w ? -1 : i + land.w,
    ].filter((j) => j >= 0 && j < n);
  };
  // たね → いちばん ちかい 本土の マス
  const seedIdx = ids.map((id) => {
    const list = seeds[id];
    if (!list?.length) throw new Error(`${prefId}: エリア ${id} の たねが ありません`);
    return list.map((ll) => {
      const [x, y] = land.best(
        (i) => land.label[i] === main,
        (i) =>
          ((i % land.w) + 0.5 - land.tile(ll)[0]) ** 2 +
          (Math.floor(i / land.w) + 0.5 - land.tile(ll)[1]) ** 2,
      );
      return Math.floor(y) * land.w + Math.floor(x);
    });
  });
  const enclaveBox = ENCLAVES.find((e) => e.prefId === prefId);
  const box = enclaveBox ? ENCLAVE_GEO[enclaveBox.enclaveId]?.panels[0] : undefined;
  const { region, gates, capIdx, firstIdx, townAt, plan } = partitionWithCapital({
    prefId,
    file: `${opts.mapsDir}${prefId}-field.json`,
    ids,
    regions,
    regionGates: data.regionGates ?? [],
    w: land.w,
    h: land.h,
    cellCount: n,
    walkable: (i) => land.label[i] === main,
    around,
    seeds: seedIdx,
    // 離島への 港が 立つ 海ぞいの マス（県庁所在地の エリアに しない）
    portTarget: box ? land.tile([(box[0] + box[2]) / 2, (box[1] + box[3]) / 2]) : null,
    coastal: (i) => land.coastal(i),
  });
  const bossAt = new Map<string, Pt>();
  ids.forEach((id, r) => {
    const s = seedIdx[r]![0]!;
    bossAt.set(id, [(s % land.w) + 0.5, Math.floor(s / land.w) + 0.5]);
  });
  return { ids, region, gates, bossAt, motifRegion, eventRegion, capIdx, firstIdx, townAt, plan };
}
