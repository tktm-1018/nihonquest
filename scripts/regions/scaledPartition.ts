/**
 * 名所エリアの エリアわけを、前に 作った マップ（maps/<県>-field.json の regions）の 形から つくる。
 * マップの 大きさが かわっても（2026-12-01 青森を 縦横 1.3 倍）、エリアの 形と ならびは そのまま のびる。
 * 並べ方の 総当たり（connectedPartition.ts）は 10 エリアだと 何時間も かかるので、前の マップが あれば こちらを 先に ためす。
 *  1. 新しい マスを 前の マップの 同じ わりあいの マスに あわせ、その エリアに する（さかいの 山なみは あとで うめる）
 *  2. hard anchor（エリアの たね）は かならず 自分の エリア
 *  3. のこりの 歩ける マスは となりの エリアから のばして うめる
 *  4. たねと つながって いない かけらは いったん 空けて のばしなおす（エリアは ひとつながり）
 * 関所で となりあう エリアが となりあって いなければ null（総当たりに まかせる）
 */
import { existsSync, readFileSync } from 'node:fs';

interface Options {
  file: string;
  ids: string[];
  w: number;
  cellCount: number;
  walkable: (i: number) => boolean;
  around: (i: number) => number[];
  anchors: number[][];
  requiredAdjacencies?: [number, number][];
  /** 前の マップの エリアを べつの エリアに まぜて 読む（県庁所在地の エリア → となりの エリア） */
  merge?: Record<string, string>;
}

export function scaledPartition({
  file,
  ids,
  w,
  cellCount,
  walkable,
  around,
  anchors,
  requiredAdjacencies = [],
  merge = {},
}: Options): Int32Array | null {
  // エリアの 1 つめの たね（ぬしが 立つ 所）だけを かならず その エリアに する。ほかの たねは 前の マップの 形に まかせる
  // （ぜんぶの たねを むりに つなぐと、ほかの エリアを 横切って 2 つに わって しまう）
  anchors = anchors.map((list) => list.slice(0, 1));
  if (!existsSync(file)) return null;
  const map = JSON.parse(readFileSync(file, 'utf8')) as {
    width: number;
    height: number;
    properties?: { name: string; value: unknown }[];
  };
  // 県庁所在地の エリアを 切り出す 前の エリアわけ（regionPlan）が あれば そちらを のばす
  const parse = (name: string) => {
    const raw = map.properties?.find((p) => p.name === name)?.value;
    return typeof raw === 'string' ? (JSON.parse(raw) as { ids: string[]; rows: string[] }) : null;
  };
  const same = (grid: { ids: string[] } | null) =>
    !!grid && [...new Set(grid.ids.map((id) => merge[id] ?? id))].join(',') === ids.join(',');
  const prev = [parse('regionPlan'), parse('regions')].find(same);
  if (!prev) return null;
  const prevIds = prev.ids.map((id) => merge[id] ?? id);
  if ([...new Set(prevIds)].join(',') !== ids.join(',')) return null;
  const toIndex = prevIds.map((id) => ids.indexOf(id));
  const h = Math.ceil(cellCount / w);
  const region = new Int32Array(cellCount).fill(-1);
  for (let i = 0; i < cellCount; i++) {
    if (!walkable(i)) continue;
    const ox = Math.floor((((i % w) + 0.5) * map.width) / w);
    const oy = Math.floor(((Math.floor(i / w) + 0.5) * map.height) / h);
    const ch = prev.rows[oy]?.[ox];
    if (ch && ch !== '.') region[i] = toIndex[ch.charCodeAt(0) - 97] ?? -1;
  }
  const grow = () => {
    for (const [r, list] of anchors.entries()) for (const a of list) region[a] = r;
    const queue: number[] = [];
    for (let i = 0; i < cellCount; i++) if (region[i]! >= 0) queue.push(i);
    for (let head = 0; head < queue.length; head++)
      for (const j of around(queue[head]!))
        if (walkable(j) && region[j]! < 0) {
          region[j] = region[queue[head]!]!;
          queue.push(j);
        }
  };
  const anchorSet = new Set(anchors.flat());
  /** たねから つながって いない かけらを 空けて のばしなおす */
  const settle = () => {
    for (let round = 0; round < 6; round++) {
      grow();
      const reached = new Uint8Array(cellCount);
      for (const [r, list] of anchors.entries()) {
        const queue = [...list];
        for (const a of list) reached[a] = 1;
        for (let head = 0; head < queue.length; head++)
          for (const j of around(queue[head]!))
            if (!reached[j] && region[j] === r) {
              reached[j] = 1;
              queue.push(j);
            }
      }
      let cut = 0;
      for (let i = 0; i < cellCount; i++)
        if (region[i]! >= 0 && !reached[i]) {
          region[i] = -1;
          cut++;
        }
      if (!cut) return;
    }
    grow();
  };
  /** b を a まで 細く のばして となりあわせる（いちばん みじかい 道すじ。ほかの たねは とおらない） */
  const bridge = (a: number, b: number) => {
    const prev = new Int32Array(cellCount).fill(-2);
    const queue: number[] = [];
    for (let i = 0; i < cellCount; i++)
      if (region[i] === b) {
        prev[i] = -1;
        queue.push(i);
      }
    for (let head = 0; head < queue.length; head++) {
      const cur = queue[head]!;
      if (around(cur).some((j) => region[j] === a)) {
        // 3 マス はばで のばす（1 マス はばの 帯は さかいの 山なみで 切れて しまう）
        for (let k = cur; k >= 0 && region[k] !== b; k = prev[k]!)
          for (const j of [k, ...around(k)])
            if (walkable(j) && !anchorSet.has(j) && region[j] !== a) region[j] = b;
        return;
      }
      for (const j of around(cur))
        if (prev[j] === -2 && walkable(j) && !anchorSet.has(j) && region[j] !== a) {
          prev[j] = cur;
          queue.push(j);
        }
    }
  };
  const key = (a: number, b: number) => [a, b].sort((x, y) => x - y).join(':');
  const adjacency = () => {
    const out = new Set<string>();
    for (let i = 0; i < cellCount; i++)
      if (region[i]! >= 0)
        for (const j of around(i))
          if (region[j]! >= 0 && region[j] !== region[i]) out.add(key(region[i]!, region[j]!));
    return out;
  };
  /** まわり 3×3 で いちばん 多い エリアに する（1〜2 マス はばの 細い 帯を なくす） */
  const smooth = () => {
    const next = region.slice();
    for (let i = 0; i < cellCount; i++) {
      if (region[i]! < 0 || anchorSet.has(i)) continue;
      const count = new Map<number, number>();
      const x = i % w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= w) continue;
          const r = region[i + dy * w + dx] ?? -1;
          if (r >= 0) count.set(r, (count.get(r) ?? 0) + 1);
        }
      let best = region[i]!;
      for (const [r, c] of count) if (c > (count.get(best) ?? 0)) best = r;
      next[i] = best;
    }
    region.set(next);
  };
  /**
   * 同じ エリアの たねどうしを つなぐ（たねが はなれて いると エリアが 2 つに わかれる）。
   * 自分の エリアの マスを 0、ほかの マスを 1 と かぞえて いちばん 安い 道すじ（ほかの エリアを なるべく 横切らない）
   */
  const joinAnchors = () => {
    for (const [r, list] of anchors.entries()) {
      for (const target of list.slice(1)) {
        const cost = new Int32Array(cellCount).fill(-1);
        const prev = new Int32Array(cellCount).fill(-1);
        const deque: number[] = [list[0]!];
        let head = 0;
        cost[list[0]!] = 0;
        const done = new Uint8Array(cellCount);
        while (head < deque.length) {
          // いちばん 安い マス（0-1 BFS を かんたんに：安い じゅんに 取りだす）
          let best = head;
          for (let k = head + 1; k < Math.min(deque.length, head + 64); k++)
            if (cost[deque[k]!]! < cost[deque[best]!]!) best = k;
          [deque[head], deque[best]] = [deque[best]!, deque[head]!];
          const cur = deque[head++]!;
          if (done[cur]) continue;
          done[cur] = 1;
          if (cur === target) break;
          for (const j of around(cur)) {
            if (!walkable(j) || (anchorSet.has(j) && !list.includes(j))) continue;
            const c = cost[cur]! + (region[j] === r ? 0 : 1);
            if (cost[j] === -1 || c < cost[j]!) {
              cost[j] = c;
              prev[j] = cur;
              deque.push(j);
            }
          }
        }
        if (cost[target] === -1) continue;
        for (let k = target; k !== list[0]; k = prev[k]!) region[k] = r;
      }
    }
  };
  settle();
  joinAnchors();
  settle();
  // ならして 関所の となりあわせが へる ときは もとに もどして やめる
  for (let k = 0; k < 3; k++) {
    const before = region.slice();
    const had = adjacency();
    smooth();
    joinAnchors();
    settle();
    const now = adjacency();
    if (requiredAdjacencies.some(([a, b]) => had.has(key(a, b)) && !now.has(key(a, b)))) {
      region.set(before);
      break;
    }
  }
  for (let round = 0; round < 4; round++) {
    const adj = adjacency();
    const missing = requiredAdjacencies.filter(([a, b]) => !adj.has(key(a, b)));
    if (!missing.length) return region;
    for (const [a, b] of missing) bridge(a, b);
    settle();
  }
  return null;
}
