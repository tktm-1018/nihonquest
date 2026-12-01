/**
 * こまかい タイル（1 マス FINE × 16 ドット。src/rendering/overworld/fieldArt.ts）で マップを 描く ための 下ごしらえ。
 * Tiled の マップは 16 ドットの マスの まま なので、よみこんだ データの タイルの 大きさだけ FINE 倍に して、
 * レイヤーを 1 / FINE に ちぢめて しく（ゲームの 座標は 16 ドットの マスの まま）。
 */
import type Phaser from 'phaser';

const DONE = '__fine';

/** キャッシュの マップ（Tiled JSON）の タイルの 大きさを fine 倍に する（何回 よんでも 1 回だけ） */
export function fineTilemapData(cache: Phaser.Cache.BaseCache, key: string, fine: number): void {
  const entry = cache.get(key) as { data?: Record<string, unknown> } | undefined;
  const data = entry?.data as
    | {
        tilewidth: number;
        tileheight: number;
        tilesets?: { tilewidth: number; tileheight: number; imagewidth?: number; imageheight?: number }[];
        [DONE]?: boolean;
      }
    | undefined;
  if (!data || data[DONE]) return;
  data[DONE] = true;
  data.tilewidth *= fine;
  data.tileheight *= fine;
  for (const t of data.tilesets ?? []) {
    t.tilewidth *= fine;
    t.tileheight *= fine;
    if (t.imagewidth) t.imagewidth *= fine;
    if (t.imageheight) t.imageheight *= fine;
  }
}
