import { describe, expect, it } from 'vitest';
import { drawStreetTiles } from '../../src/rendering/overworld/streetTiles';
import { drawRegionTiles } from '../../src/rendering/overworld/regionTiles';
import { STREET_FIRST, STREET_LAST, STREET_SPECS, type StreetKind } from '../../src/shared/streetBuildings';
import { REGION_DECOR, REGION_GROUNDS, REGION_TILE_LAST } from '../../src/shared/regionTiles';
import { groundOfTile } from '../../src/core/world/ground';
import { scale2x } from '../../src/rendering/upscale';

/** 建物の 絵を こまかく（1 マス 32 ドット）ぬって、マスごとの ぬった わりあいを はかる */
function coverage(): Map<number, number> {
  const cov = new Map<number, number>();
  drawStreetTiles({
    tile() {},
    block(first, w, h, draw) {
      const W = w * 32;
      const H = h * 32;
      const a = new Uint8Array(W * H);
      draw((x, y, ww, hh) => {
        const [x0, y0] = [Math.round(x * 2), Math.round(y * 2)];
        for (let j = y0; j < y0 + Math.round(hh * 2); j++)
          for (let i = x0; i < x0 + Math.round(ww * 2); i++)
            if (i >= 0 && j >= 0 && i < W && j < H) a[j * W + i] = 1;
      });
      for (let k = 0; k < w * h; k++) {
        const [cx, cy] = [(k % w) * 32, Math.floor(k / w) * 32];
        let n = 0;
        for (let j = 0; j < 32; j++) for (let i = 0; i < 32; i++) n += a[(cy + j) * W + cx + i]!;
        cov.set(first + k, n / 1024);
      }
    },
  });
  return cov;
}

describe('通りの 建物と エリアの テーマの タイル', () => {
  it('絵が ほとんど 透明な マス（3 わり 未満）だけが 通れる マス（open）', () => {
    const cov = coverage();
    for (const [kind, spec] of Object.entries(STREET_SPECS) as [
      StreetKind,
      (typeof STREET_SPECS)[StreetKind],
    ][]) {
      for (let y = 0; y < spec.h; y++)
        for (let x = 0; x < spec.w; x++) {
          const c = cov.get(STREET_FIRST[kind] + y * spec.w + x)!;
          const open = !!spec.open?.some(([ox, oy]) => ox === x && oy === y);
          expect(open, `${kind} ${x},${y}（${Math.round(c * 100)}%）`).toBe(c < 0.3);
        }
    }
  });

  it('タイルセット（800 まい）に おさまり、番号が かさならない', () => {
    expect(REGION_TILE_LAST).toBeLessThanOrEqual(800);
    const region = [...Object.values(REGION_GROUNDS).flat(), ...Object.values(REGION_DECOR).map((d) => d.id)];
    const own = region.filter((n) => n > STREET_LAST);
    expect(new Set(own).size).toBe(own.length);
    expect(Math.min(...own)).toBeGreaterThan(STREET_LAST);
    expect(Math.max(...own)).toBeLessThanOrEqual(REGION_TILE_LAST);
  });

  it('エリアの 地面・かざりは ぜんぶ 絵が あり、地面は モンスターの 出る 地面に 数える', () => {
    const drawn = new Set<number>();
    drawRegionTiles({ tile: (n) => void drawn.add(n), block() {} });
    for (const [g, ids] of Object.entries(REGION_GROUNDS)) {
      for (const n of ids) {
        if (g !== 'paving') expect(drawn.has(n), `${g} ${n}`).toBe(true);
        expect(groundOfTile(n), `${g} ${n}`).not.toBeNull();
      }
    }
    for (const [d, def] of Object.entries(REGION_DECOR)) expect(drawn.has(def.id), d).toBe(true);
  });

  it('Scale2x：ななめの かどを なめらかに し、タイルの さかいを こえて にじまない', () => {
    // 2×2 の タイル 2 まい（左は ななめ、右は ぜんぶ 2）
    const [A, B] = [1, 2];
    const s = new Uint32Array([A, B, B, B, B, A, B, B]);
    const d = new Uint32Array(16);
    scale2x(s, d, 4, 2, 2);
    // 左の タイルの 右上の 点（B）の まわりは B の まま、右の タイルは もとの 色だけ
    expect([...d.slice(4, 8)].every((c) => c === B)).toBe(true);
    expect(d[0]).toBe(A);
    expect(new Set(d).size).toBe(2);
  });
});
