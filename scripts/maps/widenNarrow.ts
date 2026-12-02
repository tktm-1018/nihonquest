/**
 * 細い 道を ひろげる（2026-12-02「マップに やけに 細い ところが ある」）。
 * 歩ける マスの うち、3×3 の 歩ける ます目に 入らない マス（はば 1〜2 マスの 通り道）を さがし、
 * となりの 海・湖を 歩ける 陸（'#'）に して 3 マス はばに する。
 *  - エリアの さかいの 山なみ（'W'）は かえない（エリアどうしが つながって しまう）
 *  - かえた マスが ほかの エリア・関所・べつの 島に となりあう ときは かえない（近道が できない）
 *  - マップの はしの 1 マスは かえない
 */

/** ひろげて よい マス：海・湖（県の 外の 陸 'x' は 県境の 見た目が かわるので かえない） */
const SOFT = new Set(['.', '~']);

export interface WidenInput {
  w: number;
  h: number;
  /** 地形の 文字（1 マス 1 文字） */
  cells: string[];
  /** 歩けない 地形の 文字 */
  blocked: ReadonlySet<string>;
  /** 歩ける マスの 島の 番号（歩けない マスは -1） */
  label: Int32Array;
  /** 本土の 島の 番号 */
  main: number;
  /** マスごとの エリアの 番号（エリアの 無い 県は null。関所は -1） */
  region: Int32Array | null;
}

/** cells と region を かきかえ、かえた マスの 数を かえす */
export function widenNarrow({ w, h, cells, blocked, label, main, region }: WidenInput): number {
  const open = (i: number) => !blocked.has(cells[i]!);
  const at = (x: number, y: number) => y * w + x;
  const around = (i: number) => {
    const x = i % w;
    const y = Math.floor(i / w);
    return [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1].filter(
      (j) => j >= 0,
    );
  };
  const nearOutside = (j: number) => {
    const x = j % w;
    const y = Math.floor(j / w);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (x + dx >= 0 && x + dx < w && y + dy >= 0 && y + dy < h && cells[(y + dy) * w + x + dx] === 'x') return true;
    return false;
  };
  // あとから 歩けるように した マスの 島・エリア
  const island = Int32Array.from(label);
  const areaOf = (i: number) => (region ? region[i]! : 0);
  const covered = (x: number, y: number) => {
    for (let sy = y - 2; sy <= y; sy++)
      for (let sx = x - 2; sx <= x; sx++) {
        if (sx < 0 || sy < 0 || sx + 2 >= w || sy + 2 >= h) continue;
        let ok = true;
        for (let dy = 0; dy < 3 && ok; dy++) for (let dx = 0; dx < 3 && ok; dx++) ok = open(at(sx + dx, sy + dy));
        if (ok) return true;
      }
    return false;
  };
  let changed = 0;
  for (let pass = 0; pass < 3; pass++) {
    let changedThisPass = 0;
    for (let i = 0; i < cells.length; i++) {
      if (!open(i) || island[i] !== main) continue;
      const area = areaOf(i);
      if (region && area < 0) continue; // 関所
      const x = i % w;
      const y = Math.floor(i / w);
      if (covered(x, y)) continue;
      let best: number[] | null = null;
      for (let sy = y - 2; sy <= y; sy++)
        for (let sx = x - 2; sx <= x; sx++) {
          if (sx < 1 || sy < 1 || sx + 2 >= w - 1 || sy + 2 >= h - 1) continue;
          const square: number[] = [];
          for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) square.push(at(sx + dx, sy + dy));
          const change = square.filter((j) => !open(j));
          if (!change.length || change.some((j) => !SOFT.has(cells[j]!))) continue;
          const mine = new Set(change);
          // かえた マスの となりの 歩ける マスは、ぜんぶ おなじ 島・おなじ エリア（関所でない）
          const safe = change.every(
            (j) =>
              around(j).every((k) => mine.has(k) || !open(k) || (island[k] === main && areaOf(k) === area)) &&
              // 県の 外の 陸（'x'）の となりは かえない（県境の 線の 見た目が かわる）
              !nearOutside(j),
          );
          if (safe && (!best || change.length < best.length)) best = change;
        }
      if (!best) continue;
      for (const j of best) {
        cells[j] = '#';
        island[j] = main;
        if (region) region[j] = area;
      }
      changedThisPass += best.length;
    }
    changed += changedThisPass;
    if (!changedThisPass) break;
  }
  return changed;
}

/** land の 地形を ひろげた 行（かえる マスが なければ null）。region（エリアの 番号）も かきかえる */
export function widenRows(
  land: { w: number; h: number; cells: string; label: Int32Array; largest: number },
  blocked: ReadonlySet<string>,
  region: Int32Array | null,
): string[] | null {
  const cells = [...land.cells];
  const changed = widenNarrow({ w: land.w, h: land.h, cells, blocked, label: land.label, main: land.largest, region });
  if (!changed) return null;
  const rows: string[] = [];
  for (let y = 0; y < land.h; y++) rows.push(cells.slice(y * land.w, (y + 1) * land.w).join(''));
  return rows;
}
