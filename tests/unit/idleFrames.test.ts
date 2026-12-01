import { describe, expect, it } from 'vitest';
import {
  blinkPixels,
  breathRows,
  contentBox,
  findEyes,
  squashPixels,
  stretchPixels,
} from '../../src/rendering/battle/idleFrames';

// 色（RGBA リトルエンディアン）
const R = 0xff3030e0; // からだ（赤）
const K = 0xff101010; // りんかく・目（黒）
const W = 0xffffffff; // 目の ハイライト（白）
const C: Record<string, number> = { '.': 0, R, K, W };

/** 文字の 絵 → ピクセル */
function art(rows: string[]): { px: Uint32Array; w: number; h: number } {
  const w = rows[0]!.length;
  const h = rows.length;
  const px = new Uint32Array(w * h);
  rows.forEach((row, y) => [...row].forEach((ch, x) => (px[y * w + x] = C[ch]!)));
  return { px, w, h };
}

// 20×20 の まるい からだ。目は 2 つ（黒に 白い ハイライト）、口は 下の ほう
const FACE = art([
  '....................',
  '....................',
  '....................',
  '....................',
  '......KKKKKKKK......',
  '....KKRRRRRRRRKK....',
  '...KRRRRRRRRRRRRK...',
  '...KRRKWRRRRKWRRK...',
  '..KRRRKKRRRRKKRRRK..',
  '..KRRRKKRRRRKKRRRK..',
  '..KRRRRRRRRRRRRRRK..',
  '..KRRRRRRKKRRRRRRK..',
  '..KRRRRRRRRRRRRRRK..',
  '...KRRRRRRRRRRRRK...',
  '...KRRRRRRRRRRRRK...',
  '....KKRRRRRRRRKK....',
  '......KKKKKKKK......',
  '....................',
  '....................',
  '....................',
]);

const rowsOf = (px: Uint32Array, w: number, h: number) =>
  Array.from({ length: h }, (_, y) =>
    [...px.subarray(y * w, y * w + w)].map((c) => Object.keys(C).find((k) => C[k] === c) ?? '?').join(''),
  );

describe('待機モーションの コマ（idleFrames）', () => {
  it('のびる コマは 足もとを うごかさず 上へ のびる', () => {
    const { px, w, h } = FACE;
    const before = contentBox(px, w, h)!;
    const after = contentBox(stretchPixels(px, w, h), w, h)!;
    expect(after.y1).toBe(before.y1);
    expect(after.y0).toBe(before.y0 - breathRows(before));
    expect(after.x0).toBe(before.x0);
  });

  it('ちぢむ コマは 背が ひくく なって 横に ひろがる（足もとは そのまま）', () => {
    const { px, w, h } = FACE;
    const before = contentBox(px, w, h)!;
    const after = contentBox(squashPixels(px, w, h), w, h)!;
    expect(after.y1).toBe(before.y1);
    expect(after.y0).toBe(before.y0 + breathRows(before));
    expect(after.x1 - after.x0).toBeGreaterThan(before.x1 - before.x0);
  });

  it('りんかくに つながらない 2 つの 目を 見つけ、口（1 つだけ）は 目に しない', () => {
    const { px, w, h } = FACE;
    const eyes = findEyes(px, w, h);
    expect(eyes).not.toBeNull();
    expect(eyes!.map((e) => e.box.y0)).toEqual([7, 7]);
    expect(eyes![0].box.x0).toBeLessThan(eyes![1].box.x0);
  });

  it('まばたきの コマは 目を からだの 色で ぬって、とじた 線に する', () => {
    const { px, w, h } = FACE;
    const closed = blinkPixels(px, w, h)!;
    const rows = rowsOf(closed, w, h);
    // もとの 目の 白い ハイライトは きえる
    expect(rows.slice(7, 10).join('')).not.toContain('W');
    // 目の あった ところに 横の 線（黒）が のこる
    expect(rows.slice(7, 10).some((r) => r.slice(6, 8) === 'KK' && r.slice(12, 14) === 'KK')).toBe(true);
    // 口は そのまま
    expect(rows[11]).toBe(rowsOf(px, w, h)[11]);
  });

  it('目の ない 絵（うしろ姿など）は まばたきの コマを 作らない', () => {
    const { px, w, h } = art([
      '..........',
      '...KKKK...',
      '..KRRRRK..',
      '..KRRRRK..',
      '..KRRRRK..',
      '...KKKK...',
    ]);
    expect(blinkPixels(px, w, h)).toBeNull();
  });
});
