/**
 * 県庁所在地の エリア（2026-12-02「各都道府県に 県庁所在地の エリアを 作って、そこが 今の 町に なるように」）。
 * 名所エリアに わけた あとで、県庁所在地の まわりを まるく 切り出す（どの エリアからでも とる）。
 *  - 広さは size マス（町の 通りが 入る 広さ）。むりな ときは 3/4・1/2 に して やりなおす
 *  - 関所の まわり 3 マスは とらない。とられた エリアは ひとつながりの まま：はなれた かけらは 町の エリアに する
 *  - 町の 中に のこった 前の さかいの 山なみは 町に し、町の まわりを 1 マス 山なみに する
 *  - 町と はじめの エリア の さかいに 関所（まわり 5 マス はばで あける）。のまれた ほかの 関所は
 *    おなじ 2 つの エリアの さかいの べつの マスへ うつす（moved：前の マス → 新しい マス）
 *  - 名所が 町の 中に あった ときは、マップ作りが その エリアの いちばん ちかい マスへ 置きなおす
 */

export interface CapitalCarveInput {
  region: Int32Array;
  w: number;
  cellCount: number;
  around: (i: number) => number[];
  /** 歩ける マス（エリアの さかいの 山なみも ふくむ） */
  walkable: (i: number) => boolean;
  capIdx: number;
  firstIdx: number;
  /** 県庁所在地に いちばん ちかい マス */
  capSeed: number;
  /** 町の エリアの マス数の めやす */
  size: number;
  /**
   * すでに 置いた ほかの 関所（マスと、つなぐ 2 つの エリアの 番号）。toCapital は content で
   * 県庁所在地の エリアに つけかえた 関所（いつも 町の エリアと となりの エリアの さかいに 置く）
   */
  gates: { i: number; between: [number, number]; toCapital?: boolean }[];
  /** とらない マス（離島への 港の 場所など。まわり 3 マスも とらない） */
  protect?: number[];
}

type Gate = CapitalCarveInput['gates'][number];

export function carveCapitalArea(
  input: CapitalCarveInput,
): { gate: number; town: number; moved: Map<number, { i: number; between: [number, number] }> } | null {
  const linked = (region: Int32Array, { i, between }: { i: number; between: [number, number] }) =>
    between.every((r) => input.around(i).some((j) => region[j] === r));
  // もともと つながって いる 関所だけ 見る
  const watch = input.gates.filter((gate) => linked(input.region, gate));
  // いくつかの わけかた（広さ・はじめの エリアから とる 多さ）を ためし、町の エリアが いちばん 広い ものに する
  let chosen: {
    region: Int32Array;
    out: { gate: number; town: number };
    moved: Map<number, { i: number; between: [number, number] }>;
    size: number;
  } | null = null;
  for (const [share, penalty] of [1, 0.75, 0.5, 0.35, 0.25].flatMap((sh) =>
    [0, 10, 30].map((pe) => [sh, pe] as const),
  )) {
    const region = input.region.slice();
    const out = carveOnce({ ...input, region }, Math.round(input.size * share), penalty);
    if (!out) continue;
    const moved = new Map<number, { i: number; between: [number, number] }>();
    const taken = new Set(input.gates.map((gate) => gate.i));
    const oldCells = new Set(input.gates.map((gate) => gate.i));
    taken.add(out.gate);
    /** その 2 つの エリアの さかいで、もとの 関所に いちばん ちかい 山なみの マス */
    const nearest = (gate: Gate, between: [number, number]) => {
      const [gx, gy] = [gate.i % input.w, Math.floor(gate.i / input.w)];
      let best = -1;
      let bestD = Infinity;
      for (let i = 0; i < input.cellCount; i++) {
        if (region[i] !== -1 || taken.has(i) || !input.walkable(i)) continue;
        // もとの 関所の マス（山なみに もどす）を とおして つながる のは だめ
        if (!between.every((r) => input.around(i).some((j) => region[j] === r && !oldCells.has(j)))) continue;
        // ほかの エリアにも となりあう マスには 置かない（関所を 通らずに 3 つめの エリアへ 行けて しまう）
        if (input.around(i).some((j) => region[j]! >= 0 && !between.includes(region[j]!))) continue;
        const d = ((i % input.w) - gx) ** 2 + (Math.floor(i / input.w) - gy) ** 2;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
      return best;
    };
    let ok = true;
    for (const gate of watch) {
      const other = gate.between.find((r) => r !== input.firstIdx)!;
      // 町の エリアと となりの エリアを つなぐ 関所（content で 県庁所在地の エリアに つけかえた もの）
      const toTown: [number, number] = [input.capIdx, other];
      if (!gate.toCapital && linked(region, gate)) continue;
      let to: [number, number] = gate.toCapital ? toTown : gate.between;
      let best = nearest(gate, to);
      // おなじ 2 つの エリアが もう となりあって いない：町の エリアと となりの エリアの 関所に つけかえる
      if (best < 0 && !gate.toCapital && gate.between.includes(input.firstIdx)) {
        to = toTown;
        best = nearest(gate, to);
      }
      // 町の エリアが となりの エリアに とどかない：もとの 2 つの エリアの 関所に もどす
      if (gate.toCapital && best < 0) {
        to = gate.between;
        best = linked(region, gate) ? gate.i : nearest(gate, to);
      }
      if (best < 0) {
        ok = false;
        break;
      }
      moved.set(gate.i, { i: best, between: to });
      taken.add(best);
      // もとの 関所の マスは 山なみに する（のこすと 関所を 通らずに となりの エリアへ 行けて しまう）
      if (best !== gate.i) region[gate.i] = -1;
    }
    if (!ok) continue;
    const size = region.reduce((k, v) => (v === input.capIdx ? k + 1 : k), 0);
    if (!chosen || size > chosen.size) chosen = { region, out, moved, size };
    if (size >= input.size * 0.8) break;
  }
  if (!chosen) return null;
  input.region.set(chosen.region);
  return { ...chosen.out, moved: chosen.moved };
}

function carveOnce(
  input: CapitalCarveInput,
  target: number,
  penalty: number,
): { gate: number; town: number } | null {
  const { region, w, cellCount, around, walkable, capIdx, firstIdx } = input;
  const xy = (i: number) => [i % w, Math.floor(i / w)] as const;
  const dist2 = (a: number, b: number) => {
    const [ax, ay] = xy(a);
    const [bx, by] = xy(b);
    return (ax - bx) ** 2 + (ay - by) ** 2;
  };
  const steps = (start: number, ok: (i: number) => boolean) => {
    const d = new Int32Array(cellCount).fill(-1);
    const queue = [start];
    d[start] = 0;
    for (let head = 0; head < queue.length; head++)
      for (const j of around(queue[head]!))
        if (d[j]! < 0 && ok(j)) {
          d[j] = d[queue[head]!]! + 1;
          queue.push(j);
        }
    return d;
  };
  const before = new Map<number, number>();
  for (let i = 0; i < cellCount; i++)
    if (region[i]! >= 0) before.set(region[i]!, (before.get(region[i]!) ?? 0) + 1);

  // 県庁所在地に いちばん ちかい エリアの マス
  let seed = -1;
  for (let i = 0; i < cellCount; i++)
    if (region[i]! >= 0 && (seed < 0 || dist2(i, input.capSeed) < dist2(seed, input.capSeed))) seed = i;
  if (seed < 0) return null;

  // 関所の まわり 3 マスは とらない（関所の 前が 細く ならない）
  const nearGate = new Set<number>();
  for (const { i: gateCell } of input.gates) {
    const [gx] = xy(gateCell);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= 4 && gx + dx >= 0 && gx + dx < w)
          nearGate.add(gateCell + dy * w + dx);
  }
  for (const p of input.protect ?? []) {
    const [px] = xy(p);
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++)
        if (Math.abs(dx) + Math.abs(dy) <= 3 && px + dx >= 0 && px + dx < w) nearGate.add(p + dy * w + dx);
  }
  // 1. まるく とる（県庁所在地から 近い じゅん）。県庁所在地と つながった かたまりだけ
  // 近さは 歩く きょり（海や 湖の 向こうは 遠い）。同じ 歩数なら まっすぐの きょり
  const walkSteps = steps(seed, walkable);
  const order: number[] = [];
  // 前の さかいの 山なみ（-1。関所は のぞく）も とる（町の 中を 横切らない）
  const isGateCell = new Set(input.gates.map((g) => g.i));
  const takeable = (i: number) => region[i]! >= 0 || (walkable(i) && !isGateCell.has(i));
  for (let i = 0; i < cellCount; i++)
    if (takeable(i) && !nearGate.has(i) && walkSteps[i]! >= 0) order.push(i);
  // penalty：はじめの エリアの マスを その ぶん 遠く みる（はじめの エリアが 小さい 県は となりから 多めに とる）
  const firstPenalty = penalty;
  const key = (i: number) =>
    walkSteps[i]! * 0.5 + Math.sqrt(dist2(i, seed)) + (region[i] === firstIdx ? firstPenalty : 0);
  order.sort((a, b) => key(a) - key(b) || a - b);
  const take = new Set(order.slice(0, target));
  if (!take.has(seed)) return null;
  const owner = new Map<number, number>();
  for (const i of take) if (region[i]! >= 0) owner.set(i, region[i]!);
  const linkedTake = steps(seed, (i) => take.has(i));
  for (const i of take) if (linkedTake[i]! >= 0) region[i] = capIdx;

  // 2. とられた エリアを ひとつながりに：いちばん 大きい かたまりを のこし、ほかの かけらは 町の エリアへ
  const donors = [...new Set(owner.values())];
  const farOf = new Map<number, number>();
  for (const r of donors) {
    const seen = new Uint8Array(cellCount);
    let keep: Int32Array | null = null;
    let keepSize = 0;
    let keepStart = -1;
    for (let i = 0; i < cellCount; i++) {
      if (region[i] !== r || seen[i]) continue;
      const piece = steps(i, (j) => region[j] === r);
      let size = 0;
      for (let j = 0; j < cellCount; j++)
        if (piece[j]! >= 0) {
          seen[j] = 1;
          size++;
        }
      if (size > keepSize) {
        keep = piece;
        keepSize = size;
        keepStart = i;
      }
    }
    if (!keep) return null; // エリアが まるごと のまれた
    for (let i = 0; i < cellCount; i++) if (region[i] === r && keep[i]! < 0) region[i] = capIdx;
    farOf.set(r, keepStart);
    // エリアが 小さく なりすぎる ときは だめ
    // （はじめの エリアには ぬし・名所・港が 立つので 多めに のこす）
    const minimum =
      r === firstIdx ? Math.max(100, (before.get(r) ?? 0) * 0.3) : Math.max(50, (before.get(r) ?? 0) * 0.15);
    if (keepSize < minimum) return null;
  }

  // 3. 町の 中に のこった 前の さかいの 山なみは 町に、町の まわりは 1 マス 山なみに
  const isGate = new Set(input.gates.map((g) => g.i));
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < cellCount; i++)
      if (
        region[i] === -1 &&
        walkable(i) &&
        !isGate.has(i) &&
        around(i).some((j) => region[j] === capIdx) &&
        around(i).every((j) => region[j] === capIdx || region[j] === -1 || !walkable(j))
      )
        region[i] = capIdx;
  const wall = new Uint8Array(cellCount);
  for (let i = 0; i < cellCount; i++)
    if (region[i] === capIdx && around(i).some((j) => region[j]! >= 0 && region[j] !== capIdx)) wall[i] = 1;
  for (let i = 0; i < cellCount; i++) if (wall[i]) region[i] = -1;
  if (region[seed] !== capIdx) return null;
  const townReach = steps(seed, (i) => region[i] === capIdx);
  for (let i = 0; i < cellCount; i++)
    if (region[i] === capIdx && townReach[i]! < 0) {
      region[i] = -1;
      wall[i] = 0;
    }

  // 4. 関所：町の まん中から はじめの エリアの 奥まで いちばん 近道に なる さかいの マス
  const inFirst = (i: number) => region[i] === firstIdx;
  const firstFar =
    farOf.get(firstIdx) ??
    (() => {
      let far = -1;
      for (let i = 0; i < cellCount; i++)
        if (inFirst(i) && (far < 0 || dist2(i, seed) > dist2(far, seed))) far = i;
      return far;
    })();
  if (firstFar < 0) return null;
  const fromTown = steps(seed, (i) => region[i] === capIdx);
  const fromFirst = steps(firstFar, inFirst);
  const near = (i: number, d: Int32Array) =>
    Math.min(...around(i).map((j) => (d[j]! >= 0 ? d[j]! : Infinity)));
  let gate = -1;
  let gateCost = Infinity;
  for (let i = 0; i < cellCount; i++) {
    if (!wall[i]) continue;
    // 町と はじめの エリア いがいに となりあう マスには 置かない
    if (around(i).some((j) => region[j]! >= 0 && region[j] !== capIdx && region[j] !== firstIdx)) continue;
    const cost = near(i, fromTown) + near(i, fromFirst);
    if (cost < gateCost) {
      gateCost = cost;
      gate = i;
    }
  }
  if (gate < 0 || !Number.isFinite(gateCost)) return null;

  // 5. 関所の りょうがわの 山なみも あけて 5 マス はばに（町の エリアに もどす）
  const opened = new Set([gate]);
  let ring = [gate];
  for (let step = 0; step < 2; step++) {
    const next: number[] = [];
    for (const i of ring) {
      const [x] = xy(i);
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (x + dx < 0 || x + dx >= w) continue;
          const j = i + dy * w + dx;
          if (j < 0 || j >= cellCount || opened.has(j) || !wall[j]) continue;
          if (near(j, fromTown) === Infinity || near(j, fromFirst) === Infinity) continue;
          // ほかの エリアと となりあう マスは あけない
          if (around(j).some((k) => region[k]! >= 0 && region[k] !== capIdx && region[k] !== firstIdx))
            continue;
          opened.add(j);
          next.push(j);
        }
    }
    ring = next;
  }
  for (const i of opened) if (i !== gate) region[i] = capIdx;

  const town = townSpot(region, w, cellCount, around, capIdx, input.capSeed);
  return { gate, town };
}

/**
 * 町を 置く マス：町の エリアの さかいから 8 マス いじょう はなれた マスの うち、県庁所在地に いちばん ちかい マス
 * （そんな マスが なければ いちばん はなれた マス）
 */
export function townSpot(
  region: Int32Array,
  w: number,
  cellCount: number,
  around: (i: number) => number[],
  capIdx: number,
  capSeed: number,
): number {
  const dist2 = (a: number, b: number) =>
    ((a % w) - (b % w)) ** 2 + (Math.floor(a / w) - Math.floor(b / w)) ** 2;
  const inner = new Int32Array(cellCount).fill(-1);
  const queue: number[] = [];
  for (let i = 0; i < cellCount; i++)
    if (region[i] === capIdx && (around(i).length < 4 || around(i).some((j) => region[j] !== capIdx))) {
      inner[i] = 0;
      queue.push(i);
    }
  for (let head = 0; head < queue.length; head++)
    for (const j of around(queue[head]!))
      if (inner[j]! < 0 && region[j] === capIdx) {
        inner[j] = inner[queue[head]!]! + 1;
        queue.push(j);
      }
  let deepest = 0;
  for (let i = 0; i < cellCount; i++) deepest = Math.max(deepest, inner[i]!);
  const room = Math.min(8, deepest);
  let town = -1;
  for (let i = 0; i < cellCount; i++)
    if (inner[i]! >= room && (town < 0 || dist2(i, capSeed) < dist2(town, capSeed))) town = i;
  return town;
}
