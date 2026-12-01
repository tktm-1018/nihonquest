import { describe, expect, it } from 'vitest';
import { standingDecorGroups } from '../../src/rendering/overworld/standingDecor';

describe('2.5 次元で 立てる 建物・かざりの まとまり', () => {
  it('下の はしが そろう となりの 列を 1 まいの 板に し、ほかの まとまりの マスは 入れない', () => {
    // 5×4：2×3 の 建物（左上 0,0）と、1 マスの かざり（右下 4,3）
    const w = 5;
    const decor = [1, 2, 0, 0, 0, 3, 4, 0, 0, 0, 5, 6, 0, 0, 0, 0, 0, 0, 0, 9];
    const groups = standingDecorGroups(decor, w, 4);
    expect(groups).toEqual([
      { x0: 0, x1: 1, yt: 0, yb: 2, tiles: [1, 2, 3, 4, 5, 6] },
      { x0: 4, x1: 4, yt: 3, yb: 3, tiles: [9] },
    ]);
  });

  it('下の はしが ちがう 列は 別の 板（手前・おくの じゅんに かさなる）', () => {
    const decor = [7, 0, 8, 0, 0, 8];
    const groups = standingDecorGroups(decor, 3, 2);
    expect(groups.map((g) => [g.x0, g.x1, g.yb])).toEqual([
      [0, 0, 0],
      [2, 2, 1],
    ]);
  });
});
