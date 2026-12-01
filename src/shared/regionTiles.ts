/**
 * 名所エリアの テーマ（地面・かざり）の タイル（タイルセット 'overworld-tiles' の 727〜）。
 * エリアごとに 地面を 1 しゅるいに そろえ（道・海・さかいの 山なみ は のぞく）、名所らしい かざりを 置く。
 * 絵は src/rendering/overworld/regionTiles.ts、置き方は scripts/maps/regionThemes.ts、
 * どの エリアに どれを 使うかは scripts/data/mapLooks.ts（FieldLook.regionThemes）。
 */
import { STREET_PAVING } from './streetBuildings';

/** エリアの 地面（2 しゅるいの もよう。2 つめは ときどき まぜる） */
export const REGION_GROUNDS = {
  /** 町の 石だたみ（ねぶたの 町） */
  paving: [STREET_PAVING[0], STREET_PAVING[1]],
  /** 縄文の むらの ふみかためた 土（三内丸山） */
  jomon: [727, 728],
  /** こがね色の 田んぼ（津軽平野） */
  paddy: [729, 730],
  /** さくらの 花びらが ちった 芝生（弘前） */
  petal: [731, 732],
  /** ブナの 森の こけと 落ち葉（白神山地） */
  beech: [733, 734],
  /** 湖の ほとりの 草地（十和田湖） */
  lakeside: [735, 736],
  /** 渓流の こけ（奥入瀬） */
  moss: [737, 738],
  /** 海べの 天然の 芝生（種差海岸・八戸） */
  lawn: [739, 740],
  /** はいいろの 砂地と いおう（恐山） */
  ash: [741, 742],
  /** 岬の 草と 岩（大間崎） */
  cape: [743, 744],
  /** 草原（三内丸山。2026-12-02「砂っぽい 地面を 草原に」） */
  meadow: [764, 765],
} as const;
export type RegionGround = keyof typeof REGION_GROUNDS;

/** 地面の 性質（モンスターの 出方・バトルの 背景。src/core/world/ground.ts の Ground と 同じ 名前） */
export const REGION_GROUND_KIND: Record<
  RegionGround,
  'grass' | 'forest' | 'mountain' | 'beach' | 'shore' | 'farm'
> = {
  paving: 'grass',
  jomon: 'grass',
  paddy: 'farm',
  petal: 'grass',
  beech: 'forest',
  lakeside: 'shore',
  moss: 'forest',
  lawn: 'grass',
  ash: 'mountain',
  cape: 'beach',
  meadow: 'grass',
};

/** エリアの かざり（1 マス。block なら 通れない） */
export const REGION_DECOR = {
  /** クリの 木 */
  chestnut: { id: 745, block: true },
  /** 縄文土器 */
  jomonPot: { id: 746, block: true },
  /** わらの 山 */
  straw: { id: 747, block: true },
  /** さくらの 木 */
  sakura: { id: 748, block: true },
  /** りんごの 木 */
  apple: { id: 749, block: true },
  /** ブナの 木 */
  beechTree: { id: 750, block: true },
  /** シダ（通れる） */
  fern: { id: 751, block: false },
  /** あし（通れる） */
  reeds: { id: 752, block: false },
  /** 乙女の像 */
  maiden: { id: 753, block: true },
  /** こけむした 岩 */
  mossRock: { id: 754, block: true },
  /** 朝市の 屋台 */
  stall: { id: 755, block: true },
  /** ウミネコ（通れる） */
  gull: { id: 756, block: false },
  /** マグロの 像 */
  tuna: { id: 757, block: true },
  /** 漁の 浮き玉と あみ */
  buoy: { id: 758, block: true },
  /** 金魚ねぶた（ちょうちん） */
  kingyo: { id: 759, block: true },
  /** 風車（恐山） */
  pinwheel: { id: 760, block: true },
  /** お地蔵さま（恐山） */
  jizo: { id: 761, block: true },
  /** かかし（津軽） */
  scarecrow: { id: 762, block: true },
  /** 花の 咲いた 草（通れる。弘前・八戸） */
  flowers: { id: 763, block: false },
} as const;
export type RegionDecor = keyof typeof REGION_DECOR;

/** いちばん 大きい 番号（タイルセットの 800 まいに おさまるか テストで しらべる） */
export const REGION_TILE_LAST = 765;

/** 番号 → 地面の 性質（エリアの 地面の タイル） */
export const REGION_GROUND_OF_TILE: ReadonlyMap<number, (typeof REGION_GROUND_KIND)[RegionGround]> = new Map(
  (Object.keys(REGION_GROUNDS) as RegionGround[]).flatMap((g) =>
    REGION_GROUNDS[g].map((t) => [t, REGION_GROUND_KIND[g]] as const),
  ),
);
