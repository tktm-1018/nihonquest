import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { TiledJson } from '../../scripts/maps/fieldDecor';
import { FIELD_LOOKS } from '../../scripts/data/mapLooks';
import { STRUCTURE_OPEN, STRUCTURE_SIZE, type StructureKind } from '../../scripts/data/geo';
import { REGION_GROUNDS } from '../../src/shared/regionTiles';
import { KEEP_GROUND } from '../../scripts/maps/regionThemes';

const field = JSON.parse(
  readFileSync(new URL('../../maps/aomori-field.json', import.meta.url), 'utf8'),
) as TiledJson;
const layer = (name: string) => field.layers.find((l) => l.name === name)!;
const prop = (name: string) => field.properties?.find((p) => p.name === name)?.value;
const KEEP = KEEP_GROUND;

describe('青森の 名所エリアの テーマ', () => {
  const { ids, rows } = JSON.parse(String(prop('regions'))) as { ids: string[]; rows: string[] };
  const bg = layer('background').data!;
  const w = field.width;

  it('エリアごとに 地面が 1 しゅるい（道・海・さかいの 山なみ・ゆけむり は のぞく）', () => {
    const themes = FIELD_LOOKS.aomori!.regionThemes!;
    // 県庁所在地の エリア（町）は テーマ なし（町の 通りの 地面）
    expect(Object.keys(themes).sort()).toEqual(ids.filter((id) => id !== 'aomori-capital').sort());
    for (let y = 0; y < field.height; y++)
      for (let x = 0; x < w; x++) {
        const ch = rows[y]![x]!;
        if (ch === '.') continue;
        const t = bg[y * w + x]!;
        if (KEEP.has(t)) continue;
        const region = ids[ch.charCodeAt(0) - 97]!;
        if (!themes[region]) continue;
        expect(REGION_GROUNDS[themes[region]!.ground] as readonly number[], `${region} ${x},${y}`).toContain(
          t,
        );
      }
  });

  it('名所の 建物は 絵が ほとんど 透明な マスだけ 通れる', () => {
    const col = layer('collision').data!;
    const structures = layer('objects').objects!.filter((o) => o.type === 'structure');
    expect(structures.length).toBeGreaterThan(0);
    for (const o of structures) {
      const kind = o.properties!.find((p) => p.name === 'kind')!.value as StructureKind;
      const [sw, sh] = STRUCTURE_SIZE[kind];
      for (let y = 0; y < sh; y++)
        for (let x = 0; x < sw; x++) {
          const open = STRUCTURE_OPEN[kind].some(([ox, oy]) => ox === x && oy === y);
          expect(col[(o.y / 16 + y) * w + o.x / 16 + x], `${o.name} ${x},${y}`).toBe(open ? 0 : 3);
        }
    }
  });
});
