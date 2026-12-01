import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { scaledPartition } from '../../scripts/regions/scaledPartition';
import { applyRegionWalls } from '../../scripts/regions/partitionWalls';

/** w×h の ぜんぶ 歩ける 地面 */
const grid = (w: number, h: number) => {
  const n = w * h;
  const around = (i: number) => {
    const x = i % w;
    return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w].filter((j) => j >= 0 && j < n);
  };
  return { n, around };
};

describe('前の エリアわけを のばす（scaledPartition）と さかいの 山なみ', () => {
  // 前の マップ（4×2）：左が a、右が b
  const dir = mkdtempSync(join(tmpdir(), 'nq-part-'));
  const file = join(dir, 'x-field.json');
  writeFileSync(
    file,
    JSON.stringify({
      width: 4,
      height: 2,
      properties: [{ name: 'regions', value: JSON.stringify({ ids: ['a', 'b'], rows: ['aabb', 'aabb'] }) }],
    }),
  );

  it('大きさが かわっても 形の わりあいは そのまま、関所の となりあわせも のこる', () => {
    const { n, around } = grid(8, 4);
    const region = scaledPartition({
      file,
      ids: ['a', 'b'],
      w: 8,
      cellCount: n,
      walkable: () => true,
      around,
      anchors: [[0], [7]],
      requiredAdjacencies: [[0, 1]],
    })!;
    expect(region).not.toBeNull();
    for (let y = 0; y < 4; y++) for (let x = 0; x < 8; x++) expect(region[y * 8 + x]).toBe(x < 4 ? 0 : 1);
  });

  it('エリアの id が ちがえば つかわない（総当たりに まかせる）', () => {
    const { n, around } = grid(8, 4);
    expect(
      scaledPartition({
        file,
        ids: ['b', 'a'],
        w: 8,
        cellCount: n,
        walkable: () => true,
        around,
        anchors: [[0], [7]],
      }),
    ).toBeNull();
  });

  it('山なみは 1 マスずつ きめて すぐ おわり、関所が 1 つ あく', () => {
    const { n, around } = grid(8, 4);
    const region = Int32Array.from({ length: n }, (_, i) => (i % 8 < 4 ? 0 : 1));
    const bfs = (s: number) => {
      const d = new Int32Array(n).fill(-1);
      d[s] = 0;
      const q = [s];
      for (let h = 0; h < q.length; h++)
        for (const j of around(q[h]!))
          if (d[j] === -1) {
            d[j] = d[q[h]!]! + 1;
            q.push(j);
          }
      return d;
    };
    const gates = applyRegionWalls({
      prefId: 'x',
      ids: ['a', 'b'],
      region,
      distances: [bfs(0), bfs(7)],
      seedIndexes: [[0], [7]],
      protectedIndexes: new Set([0, 7]),
      width: 8,
      around,
      gates: [{ between: ['a', 'b'], openedBy: 'a' }],
    });
    expect(gates).toHaveLength(1);
    // さかいの 列（x = 4）が 山なみ（-1）、関所の マスだけ あく
    const walls = [...region].filter((r) => r < 0).length;
    expect(walls).toBe(3);
  });
});
