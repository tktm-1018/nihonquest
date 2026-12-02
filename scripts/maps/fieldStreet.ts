/**
 * フィールドの 町の 通り（scripts/data/mapLooks.ts の FieldLook.street。いまは 青森だけ）。
 * 町へ ワープする 入口（to_town）の かわりに、その そばの 道ぞいに お店の 建物を ならべる。
 *  - お店は 1 けんずつ 形・大きさが ちがう（src/shared/streetBuildings.ts）。とびらの マスを ふむと 中（<県>-house-<お店>）へ
 *  - とびらの 前から いちばん 近い 道まで 道を のばす（通りが 道で つながる）
 *  - あいた ところは 入れない 家（アパート・そうこ など）と、ふんすい・街灯・花だん などで うめる。
 *    どれも 1 マス あけて 建て、歩ける 所が 切れない（どこにも 行けない マスが できない）ときだけ 置く
 *  - 建物の まわりは 石だたみ。通りに 町の 人（けいじばん・はなす 人）が 立つ。通りの 中（townZone）は モンスターが 出ない
 * 何回 よんでも 同じに なるよう、きめた 場所は マップの townStreet に のこし、2 回目からは それを つかう。
 * 地面・通れるかを かえた マスは streetUndo に もとの 値を のこし、つぎに よぶ ときは まず もとに もどす。
 */
import type { StreetLook } from '../data/mapLooks.js';
import type { TiledJson } from './fieldDecor.js';
import {
  SHOP_BUILDINGS,
  STREET_FIRST,
  STREET_PAVING,
  STREET_SPECS,
  type FillerKind,
  type PropKind,
  type ShopKind,
  type StreetKind,
} from '../../src/shared/streetBuildings.js';

type TiledObject = NonNullable<TiledJson['layers'][number]['objects']>[number];
type Prop = NonNullable<TiledJson['properties']>[number];

/** background の 番号（fieldArt.ts） */
const ROAD = 163;
const LAND = new Set([1, 13, 14, 155, 156, 157, 158]);
const GRASS = new Set([1, 13, 14]);
const PAVE = new Set<number>(STREET_PAVING);
const BLOCK = 3;
/** お店は 町の 入口から この マス数 いないに 建てる */
const RADIUS = 28;
/** すきまを うめる 家は 町の まん中から この マス数 いないに 建てる */
const FILL_RADIUS = 18;
/** すきまを うめる 家の じゅん（同じ 形が となりに ならびにくい ように まぜる） */
const FILLERS: FillerKind[] = [
  'wahouse',
  'apartment',
  'cottage',
  'warehouse',
  'hut',
  'cottage',
  'wahouse',
  'apartment',
  'hut',
  'warehouse',
  'cottage',
  'wahouse',
  'hut',
  'apartment',
  'warehouse',
  'cottage',
  'hut',
  'wahouse',
];
/** 建物の かべぎわに 置く かざりの じゅん */
const SMALL_PROPS: PropKind[] = ['flowerbed', 'tree', 'vending', 'bench', 'flowerbed', 'tree', 'bench', 'flowerbed'];
const MAX_LAMPS = 6;
/**
 * 3：2026-12-02「町が せまくて 動きにくい」→ 建物の あいだを 2 マス あける。
 * 4・5：県庁所在地の エリアが せまい 県は お店だけ 1 マス・0 マスでも よい（とびらの 前は あける）
 */
const PLAN_VERSION = 8;
/** 建物の まわりに あける マス数（となりの 建物とは この 2 ばい いじょう はなれる ことも ある） */
const GAP = 2;

interface Placed {
  kind: StreetKind;
  x: number;
  y: number;
}
interface StreetPlan {
  v: number;
  town: [number, number];
  /** お店（kind が お店の 役目） */
  houses: Placed[];
  /** すきまを うめる 家と かざり */
  fillers: Placed[];
  folks: { name: string; role: string; x: number; y: number }[];
  /** 道に する マス・石だたみに する マス */
  roads: number[];
  paved: number[];
}

export interface StreetCtx {
  map: TiledJson;
  bg: number[];
  col: number[];
  decor: number[];
  objects: TiledObject[];
  /** その マスの 名所エリア（同じ エリアの 中にだけ 建てる） */
  regionAt: (x: number, y: number) => string;
}

/** 前に 足した 物の 名前（はずすときに 使う） */
export const isStreetObject = (o: TiledObject): boolean =>
  o.name.startsWith('door_') || !!o.properties?.some((p) => p.name === 'street');

const prop = (o: { properties?: Prop[] }, name: string) => o.properties?.find((p) => p.name === name)?.value;

/** 前に 通りで かえた 地面・通れるかを もとに もどす（addStreet の 前に よぶ） */
export function undoStreet(map: TiledJson, bg: number[], col: number[]): void {
  const undoRaw = prop(map, 'streetUndo');
  for (const [i, b, c] of typeof undoRaw === 'string' ? (JSON.parse(undoRaw) as [number, number, number][]) : []) {
    bg[i] = b;
    col[i] = c;
  }
}

export function addStreet(ctx: StreetCtx, prefId: string, look: StreetLook): void {
  const { map, bg, col, decor, objects } = ctx;
  const w = map.width;
  const saved = prop(map, 'townStreet');
  const old: StreetPlan | null = typeof saved === 'string' ? (JSON.parse(saved) as StreetPlan) : null;
  let plan = old?.v === PLAN_VERSION ? old : null;
  if (!plan) {
    // 町の 入口の 場所（前の 通りが あれば その 場所）
    const gate = objects.find((o) => o.name === 'to_town');
    const town: [number, number] | undefined = gate ? [Math.floor(gate.x / 16), Math.floor(gate.y / 16)] : old?.town;
    if (!town) return;
    plan = planStreet(ctx, town, look);
  }
  // 町への ワープは なくす（町は フィールドの 通りに なる）
  for (let k = objects.length - 1; k >= 0; k--) if (objects[k]!.name === 'to_town') objects.splice(k, 1);

  const at = (x: number, y: number) => y * w + x;
  const undo = new Map<number, [number, number, number]>();
  const keep = (i: number) => {
    if (!undo.has(i)) undo.set(i, [i, bg[i]!, col[i]!]);
  };
  const setBg = (i: number, v: number) => {
    keep(i);
    bg[i] = v;
  };
  const setCol = (i: number, v: number) => {
    keep(i);
    col[i] = v;
  };
  const obj = (name: string, type: string, x: number, y: number, properties: Prop[]): void => {
    objects.push({ id: map.nextobjectid++, name, type, x: x * 16, y: y * 16, width: 16, height: 16, properties });
  };
  const s = (name: string, value: string): Prop => ({ name, type: 'string', value });
  const n = (name: string, value: number): Prop => ({ name, type: 'int', value });

  for (const i of plan.roads) setBg(i, ROAD);
  for (const i of plan.paved) setBg(i, STREET_PAVING[(i * 7 + (i >> 3)) % 5 === 0 ? 1 : 0]);
  /** 通れる まま に した 屋根の かど（あとで どこからも 行けない ものは ふさぐ） */
  const openCells: number[] = [];
  /** 建物・かざりの 絵を 置き、とびら いがいを 通れなく する */
  const build = ({ kind, x: bx, y: by }: Placed) => {
    const spec = STREET_SPECS[kind];
    const first = STREET_FIRST[kind];
    for (let y = 0; y < spec.h; y++)
      for (let x = 0; x < spec.w; x++) {
        const i = at(bx + x, by + y);
        decor[i] = first + y * spec.w + x;
        const door = spec.door !== undefined && x === spec.door && y === spec.h - 1;
        // とびらと、絵が ほとんど 透明な マス（屋根の かど など）は 通れる
        const open = spec.open?.some(([ox, oy]) => ox === x && oy === y);
        setCol(i, door || open ? 0 : BLOCK);
        if (open && !door) openCells.push(i);
      }
  };
  for (const p of plan.fillers) build(p);
  for (const house of plan.houses) {
    build(house);
    const role = house.kind;
    const spec = STREET_SPECS[role];
    const doorX = house.x + spec.door!;
    const doorY = house.y + spec.h - 1;
    const [sx, sy] = spec.sign ?? [spec.door! + 1, spec.h - 2];
    obj(`door_${role}`, 'transition', doorX, doorY, [
      s('targetMap', `${prefId}-house-${role}`),
      s('targetSpawn', 'from_field'),
      { name: 'door', type: 'bool', value: true },
      s('role', role),
      n('signX', house.x + sx),
      n('signY', house.y + sy),
    ]);
    // 中から 出て きた ときに 立つ マス（とびらの 前）
    obj(`door_${role}_out`, 'spawn', doorX, doorY + 1, []);
  }
  for (const f of plan.folks)
    obj(f.name, 'npc', f.x, f.y, [s('role', f.role), { name: 'street', type: 'bool', value: true }]);
  // 建物に かこまれて どこからも 行けない 屋根の かどは ふさぐ
  if (openCells.length) {
    const seen = new Uint8Array(w * map.height);
    const start = at(plan.town[0], plan.town[1]);
    const queue = [start];
    seen[start] = 1;
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!;
      const x = i % w;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w])
        if (j >= 0 && j < seen.length && !seen[j] && col[j] !== BLOCK && bg[j] !== 3) {
          seen[j] = 1;
          queue.push(j);
        }
    }
    for (const i of openCells) if (!seen[i]) setCol(i, BLOCK);
  }

  // 通り：建物・かざり・町の 人を かこむ 四角（モンスターが 出ない）
  const all = [...plan.houses, ...plan.fillers];
  const xs = [...all.flatMap((p) => [p.x - 1, p.x + STREET_SPECS[p.kind].w]), ...plan.folks.map((f) => f.x)];
  const ys = [...all.flatMap((p) => [p.y - 1, p.y + STREET_SPECS[p.kind].h + 1]), ...plan.folks.map((f) => f.y)];
  const zone = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  map.properties = [
    ...(map.properties ?? []).filter((p) => !['townStreet', 'townZone', 'streetUndo'].includes(p.name)),
    s('townStreet', JSON.stringify(plan)),
    s('townZone', JSON.stringify(zone)),
    s('streetUndo', JSON.stringify([...undo.values()].sort((a, b) => a[0] - b[0]))),
  ];
}

/**
 * 建てる 場所を きめる：
 *  1. お店：町の 入口に 近く、とびらの 前から 道まで みじかい 所。とびらの 前から 道を のばす
 *  2. 町の 人：通りの 道の となり
 *  3. ふんすい → すきまを うめる 家 → 道ぞいの 街灯 → かべぎわの かざり（歩ける 所が 切れない ときだけ）
 *  4. 建物の まわり 2 マスを 石だたみに
 */
function planStreet(ctx: StreetCtx, town: [number, number], look: StreetLook): StreetPlan {
  const { map, bg, col, objects, regionAt } = ctx;
  const { width: w, height: h } = map;
  const home = regionAt(town[0], town[1] + 1);
  const at = (x: number, y: number) => y * w + x;
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  const objectAt = new Set(objects.map((o) => at(Math.floor(o.x / 16), Math.floor(o.y / 16))));
  // 最初に 立つ 所（spawn など）の まわり 2 マスには 建てない（歩きだす 道を ふさがない）
  const spawns = objects.filter((o) => o.type === 'spawn').map((o) => [Math.floor(o.x / 16), Math.floor(o.y / 16)]);
  const nearSpawn = (x: number, y: number) => spawns.some(([sx, sy]) => Math.abs(sx! - x) <= 2 && Math.abs(sy! - y) <= 2);
  /** 建物・かざり・町の 人が いる マス（通れない） */
  const taken = new Set<number>();
  /** とびらの 前・のばした 道（通れるが 建てない） */
  const reserved = new Set<number>();
  const roads = new Set<number>();
  const isRoad = (i: number) => bg[i] === ROAD || roads.has(i);
  /** 町の エリアだけで お店が 入らない ときは、となりの エリアにも 建てる（townZone も そこまで ひろがる） */
  let anyRegion = false;
  // さいごの 手（となりの エリアにも 建てる）の ときは 森・山の 地面にも 建てる
  const ground = (i: number) => LAND.has(bg[i]!) || PAVE.has(bg[i]!) || (anyRegion && bg[i] !== 3 && bg[i] !== ROAD);
  const inHome = (x: number, y: number) => regionAt(x, y) === home || (anyRegion && /[a-z]/.test(regionAt(x, y)));
  const buildable = (x: number, y: number) => {
    if (!inside(x, y)) return false;
    const i = at(x, y);
    return (
      inHome(x, y) &&
      !nearSpawn(x, y) &&
      ground(i) &&
      !isRoad(i) &&
      col[i] !== BLOCK &&
      !objectAt.has(i) &&
      !taken.has(i) &&
      !reserved.has(i)
    );
  };
  const walk = (x: number, y: number) => {
    if (!inside(x, y)) return false;
    const i = at(x, y);
    return !taken.has(i) && col[i] !== BLOCK && (ground(i) || isRoad(i));
  };
  /** 建物が 建てられて、まわり GAP マスが 歩ける（道でも よい。となりの 建物と GAP マス あけて ならべる） */
  const fits = (kind: StreetKind, bx: number, by: number, gap = GAP) => {
    const { w: bw, h: bh } = STREET_SPECS[kind];
    for (let y = by - gap; y < by + bh + gap; y++)
      for (let x = bx - gap; x < bx + bw + gap; x++) {
        const inner = x >= bx && x < bx + bw && y >= by && y < by + bh;
        if (!(inner ? buildable(x, y) : walk(x, y) && inHome(x, y))) return false;
      }
    return true;
  };
  const cellsOf = (kind: StreetKind, bx: number, by: number) => {
    const { w: bw, h: bh } = STREET_SPECS[kind];
    const out: number[] = [];
    for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) out.push(at(x, y));
    return out;
  };
  const DIRS = [
    [0, 1],
    [1, 0],
    [-1, 0],
    [0, -1],
  ] as const;
  /** (x, y) から いちばん 近い 道までの 道すじ（道に つく まで。見つからなければ null） */
  const pathToRoad = (sx: number, sy: number): number[] | null => {
    const prev = new Map<number, number>([[at(sx, sy), -1]]);
    const queue = [at(sx, sy)];
    for (let q = 0; q < queue.length && q < 4000; q++) {
      const i = queue[q]!;
      if (isRoad(i)) {
        const path: number[] = [];
        for (let j = i; j !== -1; j = prev.get(j)!) path.push(j);
        return path;
      }
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of DIRS) {
        const j = at(x + dx, y + dy);
        if (!walk(x + dx, y + dy) || prev.has(j)) continue;
        prev.set(j, i);
        queue.push(j);
      }
    }
    return null;
  };

  /** その マスを ふさいでも、町から 歩いて 行ける マスが へらない（ふさいだ マス いがい） */
  const reachCount = (extra: ReadonlySet<number>) => {
    const start = at(town[0], town[1]);
    if (extra.has(start)) return -1;
    const seen = new Uint8Array(w * h);
    seen[start] = 1;
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of DIRS) {
        const j = at(x + dx, y + dy);
        if (!inside(x + dx, y + dy) || seen[j] || extra.has(j) || !walk(x + dx, y + dy)) continue;
        seen[j] = 1;
        queue.push(j);
      }
    }
    return queue.length;
  };
  const keepsWalkable = (cells: number[]) => {
    const extra = new Set(cells);
    const before = reachCount(new Set());
    let inside0 = 0;
    for (const i of cells) if (walk(i % w, Math.floor(i / w))) inside0++;
    // とびらの マスは 通れる
    return reachCount(extra) >= before - inside0;
  };

  // ───── 1. お店 ─────
  const houses: Placed[] = [];
  // 大きい 建物から 先に 場所を とる（あとの 小さい 建物は すきまに 入る）
  const area = (role: ShopKind) => SHOP_BUILDINGS[role].w * SHOP_BUILDINGS[role].h;
  // お店（shop）は いちばん だいじなので さいしょに 町の エリアに 場所を とる。のこりは 大きい じゅん
  const order = (look.shops as ShopKind[])
    .filter((role) => SHOP_BUILDINGS[role])
    .sort((a, b) => Number(b === 'shop') - Number(a === 'shop') || area(b) - area(a));
  for (const role of order) {
    const spec = SHOP_BUILDINGS[role];
    // 町の 入口に 近く、道まで みじかい（道ぞいに ならぶ）所を えらぶ。
    // まわりを 2 マス あけて 建てる。町の エリアが せまくて 入らない ときだけ 1 マス・0 マス（とびらの 前は あける）、
    // それでも 入らない ときだけ となりの エリアにも 建てる。歩ける 所が 切れる 場所には 建てない
    let best: { bx: number; by: number; path: number[]; score: number } | null = null;
    const stages: [number, boolean, number][] = [
      [GAP, false, RADIUS],
      [1, false, RADIUS],
      [0, false, RADIUS],
      [1, true, RADIUS + 16],
      [0, true, RADIUS + 16],
    ];
    for (const [gap, wide, radius] of stages) {
      if (best) break;
      anyRegion = wide;
      const found: { bx: number; by: number; path: number[]; score: number }[] = [];
      for (let by = town[1] - radius; by <= town[1] + radius; by++)
        for (let bx = town[0] - radius; bx <= town[0] + radius; bx++) {
          const fx = bx + spec.door;
          const fy = by + spec.h;
          if (!fits(role, bx, by, gap) || !walk(fx, fy) || !inHome(fx, fy)) continue;
          const path = pathToRoad(fx, fy);
          if (!path) continue;
          const d = Math.abs(fx - town[0]) + Math.abs(fy - town[1]);
          found.push({ bx, by, path, score: d + 4 * (path.length - 1) });
        }
      found.sort((p, q) => p.score - q.score || p.by - q.by || p.bx - q.bx);
      best = found.slice(0, 200).find((c) => keepsWalkable(cellsOf(role, c.bx, c.by))) ?? null;
      anyRegion = false;
    }
    if (!best) continue;
    const { bx, by, path } = best;
    houses.push({ kind: role, x: bx, y: by });
    for (const i of cellsOf(role, bx, by)) taken.add(i);
    // とびらの マスは 通れる（中に 入る）。とびらの 前と 道すじは 建てない
    taken.delete(at(bx + spec.door, by + spec.h - 1));
    reserved.add(at(bx + spec.door, by + spec.h - 1));
    for (const i of path) {
      reserved.add(i);
      if (bg[i] !== ROAD) roads.add(i);
    }
  }

  // ───── 2. 町の 人：通りの 道の となり（道は ふさがない）、建物の 前や 道すじでは ない 所 ─────
  const folks: StreetPlan['folks'] = [];
  const nearRoad = (x: number, y: number) => DIRS.some(([dx, dy]) => inside(x + dx, y + dy) && isRoad(at(x + dx, y + dy)));
  const used: number[] = [];
  const spots: [number, number, number][] = [];
  for (const hs of houses) {
    const { w: bw, h: bh } = STREET_SPECS[hs.kind];
    for (let y = hs.y - 2; y <= hs.y + bh + 3; y++)
      for (let x = hs.x - 3; x <= hs.x + bw + 2; x++) spots.push([x, y, Math.abs(x - town[0]) + Math.abs(y - town[1])]);
  }
  spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  for (const folk of look.folks) {
    const spot = spots.find(
      ([x, y]) =>
        buildable(x, y) &&
        nearRoad(x, y) &&
        !used.some((u) => Math.abs((u % w) - x) + Math.abs(Math.floor(u / w) - y) < 3),
    );
    if (!spot) continue;
    const i = at(spot[0], spot[1]);
    used.push(i);
    taken.add(i);
    // 町の 人の まわりは 建てない（話しかけられる ように）
    for (const [dx, dy] of DIRS) reserved.add(at(spot[0] + dx, spot[1] + dy));
    folks.push({ name: folk.name, role: folk.role, x: spot[0], y: spot[1] });
  }

  // ───── 3. すきまを うめる 家と かざり（歩ける 所が 切れない ときだけ） ─────
  const start = houses[0] ? at(houses[0].x + SHOP_BUILDINGS[houses[0].kind as ShopKind].door, houses[0].y + STREET_SPECS[houses[0].kind].h) : at(town[0], town[1]);
  const limit = (i: number) => {
    const x = i % w;
    const y = (i - x) / w;
    return Math.abs(x - town[0]) <= RADIUS + 8 && Math.abs(y - town[1]) <= RADIUS + 8;
  };
  /** start から 歩いて 行ける マスの 数（町の まわりだけ） */
  const reach = () => {
    const seen = new Set([start]);
    const queue = [start];
    for (let q = 0; q < queue.length; q++) {
      const i = queue[q]!;
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of DIRS) {
        const j = at(x + dx, y + dy);
        if (seen.has(j) || !walk(x + dx, y + dy) || !limit(j)) continue;
        seen.add(j);
        queue.push(j);
      }
    }
    return seen.size;
  };
  let reachable = reach();
  const fillers: Placed[] = [];
  /** 置いて みて、行けなく なる マスが なければ きめる */
  const tryPlace = (kind: StreetKind, bx: number, by: number): boolean => {
    if (!fits(kind, bx, by)) return false;
    const cells = cellsOf(kind, bx, by);
    for (const i of cells) taken.add(i);
    const now = reach();
    if (now !== reachable - cells.length) {
      for (const i of cells) taken.delete(i);
      return false;
    }
    reachable = now;
    fillers.push({ kind, x: bx, y: by });
    return true;
  };
  const centerOf = (list: Placed[]): [number, number] => {
    if (!list.length) return town;
    const c = list.map((p) => [p.x + STREET_SPECS[p.kind].w / 2, p.y + STREET_SPECS[p.kind].h / 2]);
    return [c.reduce((a, p) => a + p[0]!, 0) / c.length, c.reduce((a, p) => a + p[1]!, 0) / c.length];
  };
  const [cx, cy] = centerOf(houses);
  /** (cx, cy) に 近い じゅんに 置ける 所を さがす */
  const placeNear = (kind: StreetKind, px: number, py: number, radius: number): boolean => {
    const { w: bw, h: bh } = STREET_SPECS[kind];
    const cand: [number, number, number][] = [];
    for (let by = Math.floor(py - radius); by <= py + radius; by++)
      for (let bx = Math.floor(px - radius); bx <= px + radius; bx++) {
        const d = Math.hypot(bx + bw / 2 - px, by + bh / 2 - py);
        if (d <= radius) cand.push([bx, by, d]);
      }
    cand.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
    return cand.some(([bx, by]) => tryPlace(kind, bx, by));
  };
  // ふんすい：町の 入口の そばの ひろば
  placeNear('fountain', town[0], town[1], 8);
  // 家：お店の まん中に 近い じゅん
  for (const kind of FILLERS) placeNear(kind, cx, cy, FILL_RADIUS);
  // 道ぞいの 街灯（5 マス いじょう はなす）
  const built = [...houses, ...fillers];
  const xs = built.flatMap((p) => [p.x, p.x + STREET_SPECS[p.kind].w]);
  const ys = built.flatMap((p) => [p.y, p.y + STREET_SPECS[p.kind].h]);
  const [x0, x1, y0, y1] = [Math.min(...xs) - 1, Math.max(...xs) + 1, Math.min(...ys) - 1, Math.max(...ys) + 1];
  const lamps: number[] = [];
  for (let y = y0; y <= y1 && lamps.length < MAX_LAMPS; y++)
    for (let x = x0; x <= x1 && lamps.length < MAX_LAMPS; x++) {
      if (!nearRoad(x, y) || lamps.some((l) => Math.abs((l % w) - x) + Math.abs(Math.floor(l / w) - y) < 6)) continue;
      // 通り道を せまく しない（まわり 8 マスが ぜんぶ 歩ける 所だけ）
      if (!buildable(x, y) || !roomyAt(x, y)) continue;
      if (tryPlaceSmall('lamp', x, y)) lamps.push(at(x, y));
    }
  // かべぎわの かざり（建物の 横・うしろ。3 マス いじょう はなす）
  let k = 0;
  const near = (x: number, y: number) =>
    fillers.some((f) => STREET_SPECS[f.kind].w === 1 && Math.abs(f.x - x) + Math.abs(f.y - y) < 3);
  for (const b of built) {
    if (k >= SMALL_PROPS.length) break;
    const { w: bw, h: bh } = STREET_SPECS[b.kind];
    const side: [number, number][] = [];
    for (let y = b.y; y < b.y + bh; y++) side.push([b.x - 1, y], [b.x + bw, y]);
    for (const [x, y] of side) {
      if (k >= SMALL_PROPS.length) break;
      // かべの そとがわ 2 マスも あいている 所だけ（置いても 通り道が 2 マス のこる）
      const out = x < b.x ? -1 : 1;
      if (near(x, y) || !buildable(x, y) || !walk(x + out, y) || !walk(x + out * 2, y)) continue;
      if (tryPlaceSmall(SMALL_PROPS[k]!, x, y)) {
        k++;
        break;
      }
    }
  }
  function roomyAt(x: number, y: number): boolean {
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && !walk(x + dx, y + dy)) return false;
    return true;
  }
  function tryPlaceSmall(kind: PropKind, x: number, y: number): boolean {
    const i = at(x, y);
    taken.add(i);
    const now = reach();
    if (now !== reachable - 1) {
      taken.delete(i);
      return false;
    }
    reachable = now;
    fillers.push({ kind, x, y });
    return true;
  }

  // ───── 4. 石だたみ：建物・かざりの まわり 2 マスの 陸 ─────
  const paved = new Set<number>();
  for (const p of [...houses, ...fillers]) {
    const { w: bw, h: bh } = STREET_SPECS[p.kind];
    for (let y = p.y - 2; y < p.y + bh + 2; y++)
      for (let x = p.x - 2; x < p.x + bw + 2; x++) {
        if (!inside(x, y)) continue;
        const i = at(x, y);
        // 田畑・果樹園は のこす（その 地面の モンスターが 出る 場所が なくならない）
        if (regionAt(x, y) === home && GRASS.has(bg[i]!) && !isRoad(i) && col[i] !== BLOCK) paved.add(i);
      }
  }
  return {
    v: PLAN_VERSION,
    town,
    houses,
    fillers,
    folks,
    roads: [...roads].sort((a, b) => a - b),
    paved: [...paved].sort((a, b) => a - b),
  };
}
