/**
 * フィールドの 町の 通りの 建物・かざり・石だたみの タイル（タイルセット 'overworld-tiles' の 481〜）。
 * 絵は src/rendering/overworld/streetTiles.ts、ならべ方は scripts/maps/fieldStreet.ts。
 * 大きな 建物は 左上の 番号から 行ごとに つづく（block）。建物は ぜんぶ 通れない（とびらの マスだけ 通れる）。
 */

export interface StreetBuildingSpec {
  /** 横・縦の マス */
  w: number;
  h: number;
  /** とびらの マス（いちばん下の 行の 左から 何マス目）。ない 建物は 入れない */
  door?: number;
  /** お店の 看板（アイコン）を 出す マス（左上から） */
  sign?: [number, number];
  /**
   * 通れる マス（左上から）。絵が ほとんど 透明な マス（3 わり 未満。屋根の かど・ふんすいの しぶき など）。
   * 通れそうに 見えるのに 通れない 所を つくらない（tests/unit/streetBuildings.test.ts が 絵と くらべる）
   */
  open?: readonly (readonly [number, number])[];
}

/** お店（とびらから 中へ 入れる）。キーは お店の 役目（role） */
export const SHOP_BUILDINGS = {
  /** お店：平らな 屋根・青い 看板・しまの ひさし・大きな ガラス */
  shop: { w: 6, h: 4, door: 2, sign: [2, 1] },
  /** 宿屋：かわらの 大きな 屋根・のれん・ちょうちん */
  inn: {
    w: 7,
    h: 5,
    door: 3,
    sign: [3, 2],
    open: [
      [0, 0],
      [6, 0],
    ],
  },
  /** かじや：石の かべ・れんがの えんとつ・ほのおの 窓 */
  smith: { w: 5, h: 4, door: 2, sign: [3, 2] },
  /** 図鑑（はくぶつかん）：みどりの ドーム・白い はしら */
  dex: {
    w: 5,
    h: 5,
    door: 2,
    sign: [2, 2],
    open: [
      [0, 0],
      [1, 0],
      [3, 0],
      [4, 0],
    ],
  },
  /** たいせんじょう：アーチの 屋根・旗・星の しるし */
  arena: {
    w: 7,
    h: 5,
    door: 3,
    sign: [3, 2],
    open: [
      [0, 0],
      [1, 0],
      [2, 0],
      [4, 0],
      [5, 0],
      [6, 0],
    ],
  },
  /** とこや：ピンクの 三角屋根・くるくる ポール */
  barber: {
    w: 4,
    h: 4,
    door: 1,
    sign: [3, 2],
    open: [
      [0, 0],
      [3, 0],
    ],
  },
} as const satisfies Record<string, StreetBuildingSpec>;

/** すきまを うめる 家（入れない） */
export const FILLER_BUILDINGS = {
  /** 和風の 家：かわら屋根・白い かべ・しょうじ */
  wahouse: { w: 5, h: 4 },
  /** アパート：3 かい建て・ベランダ・屋上の タンク */
  apartment: { w: 4, h: 5 },
  /** 赤い 屋根の 家：えんとつ・花の まど */
  cottage: { w: 4, h: 4 },
  /** そうこ：なみ板の 屋根・シャッター */
  warehouse: { w: 5, h: 3 },
  /** 小さな 小屋：みどりの 屋根 */
  hut: {
    w: 3,
    h: 3,
    open: [
      [0, 0],
      [2, 0],
    ],
  },
} as const satisfies Record<string, StreetBuildingSpec>;

/** 通りの かざり（ふんすいは 2×2、ほかは 1 マス。ぜんぶ 通れない） */
export const STREET_PROPS = {
  fountain: {
    w: 2,
    h: 2,
    open: [
      [0, 0],
      [1, 0],
    ],
  },
  lamp: { w: 1, h: 1 },
  bench: { w: 1, h: 1 },
  flowerbed: { w: 1, h: 1 },
  tree: { w: 1, h: 1 },
  vending: { w: 1, h: 1 },
} as const satisfies Record<string, StreetBuildingSpec>;

export type ShopKind = keyof typeof SHOP_BUILDINGS;
export type FillerKind = keyof typeof FILLER_BUILDINGS;
export type PropKind = keyof typeof STREET_PROPS;
export type StreetKind = ShopKind | FillerKind | PropKind;

export const STREET_SPECS: Record<StreetKind, StreetBuildingSpec> = {
  ...SHOP_BUILDINGS,
  ...FILLER_BUILDINGS,
  ...STREET_PROPS,
};

/** 石だたみ（2 しゅるい。地面 = background。歩ける） */
export const STREET_PAVING = [481, 482] as const;

/** それぞれの 絵の 左上の 番号（483 から じゅんに つめる） */
export const STREET_FIRST: Record<StreetKind, number> = (() => {
  const out = {} as Record<StreetKind, number>;
  let n = 483;
  for (const [kind, spec] of Object.entries(STREET_SPECS) as [StreetKind, StreetBuildingSpec][]) {
    out[kind] = n;
    n += spec.w * spec.h;
  }
  return out;
})();

/** 使う いちばん 大きい 番号（タイルセットに おさまるか テストで しらべる） */
export const STREET_LAST: number = Math.max(
  ...(Object.entries(STREET_SPECS) as [StreetKind, StreetBuildingSpec][]).map(
    ([kind, spec]) => STREET_FIRST[kind] + spec.w * spec.h - 1,
  ),
);
