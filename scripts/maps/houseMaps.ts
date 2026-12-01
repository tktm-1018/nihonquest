/**
 * フィールドの 通りの 建物の 中（<県>-house-<お店>。scripts/maps/fieldStreet.ts の とびらから 入る）。
 * 11×9 の 小さな へや：おくに お店の 人と カウンター、お店ごとの 家具、下の まん中に 出口の マット。
 * カウンターごしに はなしかけられる（Overworld の interact は 町の 中なら 2 マス さきも 見る）。
 * タイル番号は src/rendering/overworld/fieldArt.ts（50 木の 床、372〜381 は houseTiles.ts）。
 */

/** 屋内の タイル（src/rendering/overworld/houseTiles.ts と おなじ 番号） */
export const HOUSE_TILE = {
  floor: 50,
  wall: 372,
  goods: 373,
  counter: 374,
  bed: 375,
  mat: 376,
  books: 377,
  forge: 378,
  mirror: 379,
  plant: 380,
  window: 381,
  barrel: 30,
  crate: 37,
  carpet: 60,
} as const;

export const HOUSE_W = 11;
export const HOUSE_H = 9;
const BLOCK = 3;

interface Prop {
  name: string;
  type: 'string' | 'int' | 'bool';
  value: string | number | boolean;
}

const T = HOUSE_TILE;
/** お店ごとの おくの かべ（1 だんめ）と 家具（[x, y, タイル]） */
const ROOMS: Record<string, { back: number[]; props: [number, number, number][]; carpet?: boolean }> = {
  shop: {
    back: [T.goods, T.goods, T.goods, T.window, T.goods, T.goods, T.goods, T.window, T.goods],
    props: [
      [1, 6, T.crate],
      [9, 6, T.barrel],
      [1, 7, T.plant],
    ],
  },
  inn: {
    back: [T.window, T.plant, T.window, T.wall, T.wall, T.wall, T.window, T.plant, T.window],
    props: [
      [1, 5, T.bed],
      [1, 6, T.bed],
      [9, 5, T.bed],
      [9, 6, T.bed],
    ],
  },
  smith: {
    back: [T.forge, T.forge, T.wall, T.window, T.wall, T.window, T.wall, T.goods, T.goods],
    props: [
      [1, 6, T.barrel],
      [9, 6, T.crate],
      [9, 7, T.crate],
    ],
  },
  dex: {
    back: [T.books, T.books, T.books, T.window, T.books, T.window, T.books, T.books, T.books],
    props: [
      [1, 6, T.books],
      [9, 6, T.books],
      [1, 7, T.plant],
    ],
  },
  arena: {
    back: [T.window, T.goods, T.window, T.wall, T.wall, T.wall, T.window, T.goods, T.window],
    props: [
      [1, 7, T.plant],
      [9, 7, T.plant],
    ],
    carpet: true,
  },
  barber: {
    back: [T.mirror, T.mirror, T.window, T.wall, T.wall, T.wall, T.window, T.mirror, T.mirror],
    props: [
      [1, 6, T.plant],
      [9, 6, T.plant],
    ],
  },
};

/** 中の マップ（Tiled の JSON）。tileset は ほかの マップと おなじ もの */
export function houseMap(prefId: string, role: string, keeper: string, tileset: object): object {
  const w = HOUSE_W;
  const h = HOUSE_H;
  const bg = new Array<number>(w * h).fill(T.floor);
  const decor = new Array<number>(w * h).fill(0);
  const col = new Array<number>(w * h).fill(0);
  const at = (x: number, y: number) => y * w + x;
  const room = ROOMS[role] ?? ROOMS.shop!;
  const solid = (x: number, y: number, tile: number) => {
    bg[at(x, y)] = tile;
    col[at(x, y)] = BLOCK;
  };
  const put = (x: number, y: number, tile: number) => {
    decor[at(x, y)] = tile;
    col[at(x, y)] = BLOCK;
  };
  const mid = (w - 1) / 2;
  for (let x = 0; x < w; x++) {
    solid(x, 0, T.wall);
    solid(x, h - 1, T.wall);
  }
  for (let y = 0; y < h; y++) {
    solid(0, y, T.wall);
    solid(w - 1, y, T.wall);
  }
  // はちうえは すけるので、かべの 上に かさねる
  room.back.forEach((tile, k) => {
    solid(k + 1, 1, tile === T.plant ? T.wall : tile);
    if (tile === T.plant) put(k + 1, 1, tile);
  });
  // カウンター（お店の 人の 前）
  for (let x = mid - 2; x <= mid + 2; x++) put(x, 3, T.counter);
  for (const [x, y, tile] of room.props) put(x, y, tile);
  if (room.carpet) for (let y = 4; y < h - 1; y++) bg[at(mid, y)] = T.carpet;
  // 出口の マット（ふむと 外へ）
  bg[at(mid, h - 1)] = T.mat;
  col[at(mid, h - 1)] = 0;

  const str = (name: string, value: string): Prop => ({ name, type: 'string', value });
  const objects = [
    { name: keeper, type: 'npc', x: mid, y: 2, properties: [str('role', role)] },
    { name: 'spawn', type: 'spawn', x: mid, y: h - 2 },
    { name: 'from_field', type: 'spawn', x: mid, y: h - 2 },
    {
      name: 'to_field',
      type: 'transition',
      x: mid,
      y: h - 1,
      properties: [
        str('targetMap', `${prefId}-field`),
        str('targetSpawn', `door_${role}_out`),
        { name: 'door', type: 'bool', value: true } as Prop,
      ],
    },
  ].map((o, k) => ({ id: k + 1, width: 16, height: 16, ...o, x: o.x * 16, y: o.y * 16 }));

  const layer = (id: number, name: string, data: number[], visible = true) => ({
    id,
    name,
    type: 'tilelayer',
    visible,
    opacity: 1,
    x: 0,
    y: 0,
    width: w,
    height: h,
    data,
  });
  return {
    compressionlevel: -1,
    width: w,
    height: h,
    infinite: false,
    tilewidth: 16,
    tileheight: 16,
    orientation: 'orthogonal',
    renderorder: 'right-down',
    tiledversion: '1.10.2',
    version: '1.10',
    layers: [
      layer(1, 'background', bg),
      layer(2, 'decor', decor),
      layer(3, 'collision', col, false),
      {
        id: 4,
        name: 'objects',
        type: 'objectgroup',
        visible: true,
        opacity: 1,
        x: 0,
        y: 0,
        draworder: 'topdown',
        objects,
      },
    ],
    nextlayerid: 5,
    nextobjectid: objects.length + 1,
    tilesets: [tileset],
    type: 'map',
    properties: [str('house', role)],
  };
}
