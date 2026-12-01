/**
 * フィールドの 町の 通り（scripts/data/mapLooks.ts の FieldLook.street。いまは 青森だけ）。
 * 町へ ワープする 入口（to_town）の かわりに、その そばの 道ぞいに お店の 建物を ならべる。
 *  - 建物（5×4）：屋根 2 だん・まどの ある かべ・とびらの ある かべ。とびらの マスを ふむと 中（<県>-house-<お店>）へ
 *  - とびらの 前から いちばん 近い 道まで 道を のばす（通りが 道で つながる）
 *  - 通りに 町の 人（けいじばん・はなす 人）が 立つ。通りの 中（townZone）は モンスターが 出ない
 * 何回 よんでも 同じに なるよう、きめた 場所は マップの townStreet に のこし、2 回目からは それを つかう。
 */
import type { StreetLook } from '../data/mapLooks.js';
import type { TiledJson } from './fieldDecor.js';

type TiledObject = NonNullable<TiledJson['layers'][number]['objects']>[number];
type Prop = NonNullable<TiledJson['properties']>[number];

/** background の 番号（fieldArt.ts） */
const ROAD = 163;
const GRASS = 1;
const LAND = new Set([1, 13, 14, 155, 156, 157, 158]);
const BLOCK = 3;
/** 建物の タイル（fieldArt.ts：6・16〜18 屋根、19 かべ、20 まど、21 とびら） */
const ROOF: Record<string, number> = { shop: 6, inn: 16, smith: 18, barber: 17, dex: 17, arena: 6 };
const WALL = 19;
const WINDOW = 20;
const DOOR = 21;
/** 建物の 大きさ（町の 小さな 家と おなじ） */
const BW = 5;
const BH = 4;
/** 町の 入口から この マス数 いないに 建てる */
const RADIUS = 20;

interface Placed {
  role: string;
  x: number;
  y: number;
}
interface StreetPlan {
  town: [number, number];
  houses: Placed[];
  folks: { name: string; role: string; x: number; y: number }[];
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

export function addStreet(ctx: StreetCtx, prefId: string, look: StreetLook): void {
  const { map, bg, col, decor, objects } = ctx;
  const w = map.width;
  const saved = prop(map, 'townStreet');
  let plan: StreetPlan | null = typeof saved === 'string' ? (JSON.parse(saved) as StreetPlan) : null;
  if (!plan) {
    const gate = objects.find((o) => o.name === 'to_town');
    if (!gate) return;
    plan = planStreet(ctx, [Math.floor(gate.x / 16), Math.floor(gate.y / 16)], look);
  }
  // 町への ワープは なくす（町は フィールドの 通りに なる）
  for (let k = objects.length - 1; k >= 0; k--) if (objects[k]!.name === 'to_town') objects.splice(k, 1);

  const at = (x: number, y: number) => y * w + x;
  const obj = (name: string, type: string, x: number, y: number, properties: Prop[]): void => {
    objects.push({ id: map.nextobjectid++, name, type, x: x * 16, y: y * 16, width: 16, height: 16, properties });
  };
  const s = (name: string, value: string): Prop => ({ name, type: 'string', value });
  const n = (name: string, value: number): Prop => ({ name, type: 'int', value });

  for (const { role, x: bx, y: by } of plan.houses) {
    const doorX = bx + 2;
    const doorY = by + BH - 1;
    for (let y = by - 1; y <= by + BH; y++)
      for (let x = bx - 1; x <= bx + BW; x++) if (LAND.has(bg[at(x, y)]!) && bg[at(x, y)] !== GRASS) bg[at(x, y)] = GRASS;
    for (let y = by; y < by + BH; y++)
      for (let x = bx; x < bx + BW; x++) {
        const row = y - by;
        const i = at(x, y);
        decor[i] =
          row < BH - 2
            ? ROOF[role] ?? 6
            : row === BH - 2
              ? (x - bx) % 3 === 1
                ? WINDOW
                : WALL
              : x === doorX
                ? DOOR
                : x - bx === BW - 2
                  ? WINDOW
                  : WALL;
        col[i] = x === doorX && y === doorY ? 0 : BLOCK;
      }
    obj(`door_${role}`, 'transition', doorX, doorY, [
      s('targetMap', `${prefId}-house-${role}`),
      s('targetSpawn', 'from_field'),
      { name: 'door', type: 'bool', value: true },
      s('role', role),
      n('signX', doorX + 1),
      n('signY', doorY - 1),
    ]);
    // 中から 出て きた ときに 立つ マス（とびらの 前）
    obj(`door_${role}_out`, 'spawn', doorX, doorY + 1, []);
  }
  for (const f of plan.folks)
    obj(f.name, 'npc', f.x, f.y, [s('role', f.role), { name: 'street', type: 'bool', value: true }]);

  // 通り：建物と 町の 人を かこむ 四角（モンスターが 出ない）
  const xs = [...plan.houses.flatMap((p) => [p.x - 1, p.x + BW]), ...plan.folks.map((f) => f.x)];
  const ys = [...plan.houses.flatMap((p) => [p.y - 1, p.y + BH + 1]), ...plan.folks.map((f) => f.y)];
  const zone = [Math.min(...xs) - 1, Math.min(...ys) - 1, Math.max(...xs) + 1, Math.max(...ys) + 1];
  map.properties = [
    ...(map.properties ?? []).filter((p) => p.name !== 'townStreet' && p.name !== 'townZone'),
    s('townStreet', JSON.stringify(plan)),
    s('townZone', JSON.stringify(zone)),
  ];
}

/**
 * 建てる 場所を きめる：町の 入口に 近い じゅんに、建物と まわり 1 マスが ぜんぶ 陸で 何も ない 所。
 * とびらの 前から 道まで 歩いて 行けない 所は つかわない。きまったら とびらの 前から 道を のばす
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
  const taken = new Set<number>();
  const land = (x: number, y: number) =>
    inside(x, y) &&
    regionAt(x, y) === home &&
    !nearSpawn(x, y) &&
    LAND.has(bg[at(x, y)]!) &&
    col[at(x, y)] !== BLOCK &&
    !objectAt.has(at(x, y));
  const walk = (x: number, y: number) =>
    inside(x, y) &&
    !taken.has(at(x, y)) &&
    col[at(x, y)] !== BLOCK &&
    (LAND.has(bg[at(x, y)]!) || bg[at(x, y)] === ROAD);
  // 建物が 陸に のり、まわり 1 マスが 歩ける（道でも よい。となりの 建物と 1 マス あけて ならべる）
  const fits = (bx: number, by: number) => {
    for (let y = by - 1; y <= by + BH; y++)
      for (let x = bx - 1; x <= bx + BW; x++) {
        if (taken.has(at(x, y))) return false;
        const inner = x >= bx && x < bx + BW && y >= by && y < by + BH;
        const ok = inner ? land(x, y) && bg[at(x, y)] !== ROAD : walk(x, y) && regionAt(x, y) === home;
        if (!ok) return false;
      }
    return true;
  };
  /** (x, y) から いちばん 近い 道までの 道すじ（道に つく まで。見つからなければ null） */
  const pathToRoad = (sx: number, sy: number): number[] | null => {
    const prev = new Map<number, number>([[at(sx, sy), -1]]);
    const queue = [at(sx, sy)];
    for (let q = 0; q < queue.length && q < 4000; q++) {
      const i = queue[q]!;
      if (bg[i] === ROAD) {
        const path: number[] = [];
        for (let j = i; j !== -1; j = prev.get(j)!) path.push(j);
        return path;
      }
      const x = i % w;
      const y = (i - x) / w;
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [-1, 0],
        [0, -1],
      ] as const) {
        const j = at(x + dx, y + dy);
        if (!walk(x + dx, y + dy) || prev.has(j)) continue;
        prev.set(j, i);
        queue.push(j);
      }
    }
    return null;
  };
  const houses: Placed[] = [];
  for (const role of look.shops) {
    // 町の 入口に 近く、道まで みじかい（道ぞいに ならぶ）所を えらぶ
    let best: { bx: number; by: number; path: number[]; score: number } | null = null;
    for (let by = town[1] - RADIUS; by <= town[1] + RADIUS; by++)
      for (let bx = town[0] - RADIUS; bx <= town[0] + RADIUS; bx++) {
        const d = Math.abs(bx + 2 - town[0]) + Math.abs(by + BH - town[1]);
        if (best && d >= best.score) continue;
        if (!fits(bx, by)) continue;
        const path = pathToRoad(bx + 2, by + BH);
        if (!path) continue;
        const score = d + 4 * (path.length - 1);
        if (!best || score < best.score) best = { bx, by, path, score };
      }
    if (!best) continue;
    const { bx, by, path } = best;
    houses.push({ role, x: bx, y: by });
    for (let y = by; y < by + BH; y++) for (let x = bx; x < bx + BW; x++) taken.add(at(x, y));
    for (const i of path) if (bg[i] !== ROAD) bg[i] = ROAD;
    taken.add(at(bx + 2, by + BH));
  }
  // 町の 人：通りの 道の となり（道は ふさがない）、建物の 前や 道すじでは ない 所
  const folks: StreetPlan['folks'] = [];
  const nearRoad = (x: number, y: number) =>
    [
      [0, 1],
      [1, 0],
      [-1, 0],
      [0, -1],
    ].some(([dx, dy]) => inside(x + dx!, y + dy!) && bg[at(x + dx!, y + dy!)] === ROAD);
  const used = new Set<number>();
  const spots: [number, number, number][] = [];
  for (const hs of houses)
    for (let y = hs.y - 2; y <= hs.y + BH + 3; y++)
      for (let x = hs.x - 3; x <= hs.x + BW + 2; x++) spots.push([x, y, Math.abs(x - town[0]) + Math.abs(y - town[1])]);
  spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]);
  for (const folk of look.folks) {
    const spot = spots.find(
      ([x, y]) =>
        land(x, y) &&
        bg[at(x, y)] !== ROAD &&
        !taken.has(at(x, y)) &&
        !used.has(at(x, y)) &&
        nearRoad(x, y) &&
        ![...used].some((u) => Math.abs((u % w) - x) + Math.abs(Math.floor(u / w) - y) < 3),
    );
    if (!spot) continue;
    used.add(at(spot[0], spot[1]));
    folks.push({ name: folk.name, role: folk.role, x: spot[0], y: spot[1] });
  }
  return { town, houses, folks };
}
