import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TiledJson } from '../../scripts/maps/fieldDecor';
import { inTownZone, isHouseMap, mapKind } from '../../src/scenes/overworld/geography';
import { SHOP_BUILDINGS, STREET_FIRST, STREET_LAST, STREET_SPECS } from '../../src/shared/streetBuildings';

const MAPS = new URL('../../maps/', import.meta.url);
const load = (key: string) => JSON.parse(readFileSync(new URL(`${key}.json`, MAPS), 'utf8')) as TiledJson;
const layer = (m: TiledJson, name: string) => m.layers.find((l) => l.name === name);
const objects = (m: TiledJson) => layer(m, 'objects')!.objects!;
const prop = (o: { properties?: { name: string; value: unknown }[] }, name: string) =>
  o.properties?.find((p) => p.name === name)?.value;
const tileOf = (o: { x: number; y: number }): [number, number] => [o.x / 16, o.y / 16];
const SHOPS = ['shop', 'inn', 'smith', 'dex', 'arena', 'barber'];

/** start から 歩いて 行ける マス（collision と 人・物の マスは 通れない） */
function reachable(m: TiledJson, start: [number, number]): Set<number> {
  const w = m.width;
  const col = layer(m, 'collision')!.data!;
  const stand = new Set(
    objects(m)
      .filter((o) => ['npc', 'regionBoss', 'signpost', 'structure', 'landmark'].includes(o.type))
      .map((o) => (o.y / 16) * w + o.x / 16),
  );
  const seen = new Set([start[1] * w + start[0]]);
  const queue = [...seen];
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]!;
    const x = i % w;
    for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (j < 0 || j >= col.length || seen.has(j) || col[j] || stand.has(j)) continue;
      seen.add(j);
      queue.push(j);
    }
  }
  return seen;
}

describe('青森の 町の 通り（フィールドの 道ぞいの 建物に 入る）', () => {
  const field = load('aomori-field');
  const w = field.width;

  it('町へ ワープする 入口は なく、6 けんの 建物の とびらに 最初の 場所から 歩いて 行ける', () => {
    expect(objects(field).some((o) => o.name === 'to_town')).toBe(false);
    const spawn = objects(field).find((o) => o.name === 'spawn')!;
    const walk = reachable(field, tileOf(spawn));
    for (const role of SHOPS) {
      const door = objects(field).find((o) => o.name === `door_${role}`)!;
      expect(door, role).toBeDefined();
      expect(prop(door, 'targetMap')).toBe(`aomori-house-${role}`);
      const [x, y] = tileOf(door);
      expect(walk.has(y * w + x), `${role} の とびら`).toBe(true);
      expect(objects(field).some((o) => o.name === `door_${role}_out` && o.type === 'spawn')).toBe(true);
      // 通りの 中は モンスターが 出ない
      expect(inTownZone(field.properties, x, y)).toBe(true);
    }
  });

  it('建物の 中：お店の 人が カウンターの おくに いて、出口の マットから もとの とびらの 前に もどる', () => {
    for (const role of SHOPS) {
      const key = `aomori-house-${role}`;
      expect(existsSync(new URL(`${key}.json`, MAPS)), key).toBe(true);
      const m = load(key);
      const keeper = objects(m).find((o) => o.type === 'npc')!;
      expect(prop(keeper, 'role')).toBe(role);
      const exit = objects(m).find((o) => o.type === 'transition')!;
      expect(prop(exit, 'targetMap')).toBe('aomori-field');
      expect(prop(exit, 'targetSpawn')).toBe(`door_${role}_out`);
      const spawn = objects(m).find((o) => o.name === 'from_field')!;
      const walk = reachable(m, tileOf(spawn));
      const [ex, ey] = tileOf(exit);
      expect(walk.has(ey * m.width + ex), `${role} の 出口`).toBe(true);
      // お店の 人の 前（2 マス 下）まで 行ける（カウンターごしに はなす）
      const [kx, ky] = tileOf(keeper);
      expect(walk.has((ky + 2) * m.width + kx), `${role} の カウンターの 前`).toBe(true);
    }
  });

  it('建物の 中は 町と おなじ あつかい', () => {
    expect(isHouseMap('aomori-house-shop')).toBe(true);
    expect(isHouseMap('aomori-town')).toBe(false);
    expect(mapKind('aomori-house-inn')).toBe('town');
    expect(mapKind('aomori-field')).toBe('field');
  });

  it('お店は 1 けんずつ 形が ちがい、すきまは 入れない 家と かざりで うめる', () => {
    const plan = JSON.parse(String(prop(field, 'townStreet'))) as {
      houses: { kind: string; x: number; y: number }[];
      fillers: { kind: string; x: number; y: number }[];
    };
    const sizes = new Set(
      plan.houses.map((p) => `${STREET_SPECS[p.kind as 'shop'].w}x${STREET_SPECS[p.kind as 'shop'].h}`),
    );
    expect(sizes.size).toBeGreaterThanOrEqual(4);
    // 2026-12-02「町が せまい」→ 建物の あいだを 2 マス あけるので、すきまは 家より かざり（ふんすい・街灯・花だん）が 多い
    expect(plan.fillers.length).toBeGreaterThanOrEqual(4);
    expect(new Set(plan.fillers.map((p) => p.kind)).size).toBeGreaterThanOrEqual(3);
    // 建物の 絵が 置かれ、とびら いがいは 通れない
    const decor = layer(field, 'decor')!.data!;
    const col = layer(field, 'collision')!.data!;
    for (const p of [...plan.houses, ...plan.fillers]) {
      const spec = STREET_SPECS[p.kind as 'shop'];
      for (let y = 0; y < spec.h; y++)
        for (let x = 0; x < spec.w; x++) {
          const i = (p.y + y) * w + p.x + x;
          expect(decor[i]).toBe(STREET_FIRST[p.kind as 'shop'] + y * spec.w + x);
          const door = 'door' in spec && x === spec.door && y === spec.h - 1;
          const open = spec.open?.some(([ox, oy]) => ox === x && oy === y);
          expect(col[i], `${p.kind} ${x},${y}`).toBe(door || open ? 0 : 3);
        }
    }
  });

  it('通りの タイルは タイルセット（800 まい）に おさまり、お店は 6 けん ぶん ある', () => {
    expect(STREET_LAST).toBeLessThanOrEqual(800);
    expect(Object.keys(SHOP_BUILDINGS).sort()).toEqual([...SHOPS].sort());
  });
});
