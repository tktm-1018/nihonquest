/**
 * 2.5 次元で 地面に 立てる 建物・かざり（decor の 層）の まとまり（Phaser を 使わない 計算。terrainMesh.ts が 板に する）。
 */

/** 立てる 建物・かざりの まとまり：同じ 行で 下の はしが そろい、となりあう 列の decor（x0〜x1 列、yt〜yb 行） */
export interface DecorGroup {
  x0: number;
  x1: number;
  yt: number;
  yb: number;
  tiles: number[];
}

/**
 * decor の マスを 立てる まとまりに 分ける。列ごとに 上から 下へ つづく マス（たて の ならび）を 1 本とし、
 * となりの 列で 下の はしが 同じ ものを つなげて 1 まいの 板に する（板の あいだに すきまが できない）
 */
export function standingDecorGroups(decor: readonly number[], width: number, height: number): DecorGroup[] {
  const runs: { x: number; yt: number; yb: number }[] = [];
  for (let x = 0; x < width; x++)
    for (let y = 0; y < height; y++) {
      if ((decor[y * width + x] ?? 0) <= 0) continue;
      const yt = y;
      while (y + 1 < height && (decor[(y + 1) * width + x] ?? 0) > 0) y++;
      runs.push({ x, yt, yb: y });
    }
  runs.sort((a, b) => a.yb - b.yb || a.x - b.x);
  const groups: DecorGroup[] = [];
  for (const run of runs) {
    const last = groups[groups.length - 1];
    if (last && last.yb === run.yb && last.x1 + 1 === run.x) {
      last.x1 = run.x;
      last.yt = Math.min(last.yt, run.yt);
    } else groups.push({ x0: run.x, x1: run.x, yt: run.yt, yb: run.yb, tiles: [] });
  }
  for (const group of groups) {
    for (let y = group.yt; y <= group.yb; y++)
      for (let x = group.x0; x <= group.x1; x++) {
        // 同じ 列の ならびの 中だけ（ほかの まとまりの マスは 入れない）
        const run = runs.find((r) => r.x === x && r.yb === group.yb);
        group.tiles.push(run && y >= run.yt ? (decor[y * width + x] ?? 0) : 0);
      }
  }
  return groups;
}
