/**
 * 建物の 中の タイル（372〜381。scripts/maps/houseMaps.ts の HOUSE_TILE と おなじ 番号）。
 * フィールドの 通りの お店に 入ると この へや：かべ・品物の たな・カウンター・ふとん・出口の マット・
 * 本だな・かまど・かがみ・はちうえ・まどの ある かべ。床は 50（木の 床）。
 */
import { NQ } from '../palette';
import type { Rect, TileApi } from './townTiles';

export function drawHouseTiles({ tile }: TileApi): void {
  /** かべ：上が クリーム、下に 木の こしいた */
  const wall = (r: Rect) => {
    r(0, 0, 16, 16, NQ.cream);
    r(0, 10, 16, 6, NQ.brown);
    r(0, 10, 16, 1, NQ.bark);
    for (const x of [3, 8, 13]) r(x, 11, 1, 5, NQ.bark);
    r(0, 15, 16, 1, NQ.bark);
  };
  // 372 かべ
  tile(372, (r) => wall(r));
  // 373 品物の たな（びん・はこ・りんご）
  tile(373, (r) => {
    r(0, 0, 16, 16, NQ.bark);
    r(1, 1, 14, 14, NQ.brown);
    for (const y of [7, 14]) r(1, y, 14, 1, NQ.tan);
    r(2, 3, 2, 4, NQ.sky);
    r(5, 2, 3, 5, NQ.red);
    r(9, 4, 2, 3, NQ.gold);
    r(12, 3, 2, 4, NQ.leaf);
    r(2, 10, 3, 4, NQ.sand);
    r(6, 11, 2, 3, NQ.red);
    r(9, 10, 4, 4, NQ.apricot);
  });
  // 374 カウンター（木の 台）
  tile(374, (r) => {
    r(0, 0, 16, 16, NQ.brown);
    r(0, 0, 16, 4, NQ.tan);
    r(0, 4, 16, 1, NQ.bark);
    r(0, 15, 16, 1, NQ.bark);
    for (const x of [4, 11]) r(x, 6, 1, 8, NQ.bark);
  });
  // 375 ふとん（白い しきぶとんに 青い かけぶとん）
  tile(375, (r) => {
    r(1, 1, 14, 14, NQ.white);
    r(3, 2, 10, 3, NQ.cloud);
    r(1, 6, 14, 9, NQ.blue);
    r(1, 6, 14, 1, NQ.sky);
    r(1, 1, 14, 1, NQ.silver);
  });
  // 376 出口の マット（ふむと 外へ）
  tile(376, (r) => {
    r(0, 0, 16, 16, NQ.tan);
    r(2, 2, 12, 12, NQ.red);
    r(3, 3, 10, 10, NQ.vermilion);
    r(6, 5, 4, 1, NQ.gold);
    r(5, 6, 6, 1, NQ.gold);
    r(7, 7, 2, 5, NQ.gold);
  });
  // 377 本だな
  tile(377, (r) => {
    r(0, 0, 16, 16, NQ.bark);
    for (const y of [1, 8]) {
      const cols = [NQ.red, NQ.blue, NQ.leaf, NQ.gold, NQ.violet, NQ.sky, NQ.brick];
      cols.forEach((c, k) => r(1 + k * 2, y + (k % 3 === 0 ? 1 : 0), 2, 6 - (k % 3 === 0 ? 1 : 0), c));
      r(1, y + 6, 14, 1, NQ.brown);
    }
  });
  // 378 かまど（かじやの 火）
  tile(378, (r) => {
    r(0, 0, 16, 16, NQ.slate);
    r(1, 1, 14, 14, NQ.gray);
    r(0, 5, 16, 1, NQ.slate);
    r(3, 7, 10, 7, NQ.night);
    r(4, 9, 8, 5, NQ.orange);
    r(6, 8, 4, 3, NQ.yellow);
    r(7, 11, 2, 2, NQ.white);
  });
  // 379 かがみ（とこやさん）
  tile(379, (r) => {
    wall(r);
    r(3, 1, 10, 9, NQ.ochre);
    r(4, 2, 8, 7, NQ.ice);
    r(5, 3, 2, 4, NQ.white);
  });
  // 380 はちうえ
  tile(380, (r) => {
    r(5, 10, 6, 5, NQ.brick);
    r(5, 10, 6, 1, NQ.vermilion);
    r(4, 3, 8, 7, NQ.leaf);
    r(6, 1, 4, 3, NQ.green);
    r(5, 4, 2, 2, NQ.lime);
  });
  // 381 まどの ある かべ
  tile(381, (r) => {
    wall(r);
    r(3, 2, 10, 7, NQ.bark);
    r(4, 3, 8, 5, NQ.sky);
    r(7, 3, 2, 5, NQ.bark);
    r(5, 4, 2, 1, NQ.white);
  });
}
