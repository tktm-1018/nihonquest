/** scaffold-maps.ts の 地面わけに つかう ばらばらの 数（場所で きまる） */

/** 0〜1 の まぜかた（RNG を つかわないので、地面を かえても 物の 置き場所は かわらない） */
export function noise(x: number, y: number): number {
  let h = Math.imul(x + 1, 0x27d4eb2d) ^ Math.imul(y + 1, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  return ((h ^ (h >>> 13)) >>> 0) / 0x100000000;
}

/**
 * なめらかな 0〜1：size マスおきの noise を なめらかに つなぐ（半分の 大きさも 少し まぜる）。
 * これで 分けると まとまりが 四角で なく まるい 形に なる（四角い まとまりは 地図が つぎはぎに 見える）
 */
export function smooth(x: number, y: number, size: number, seed: number): number {
  const layer = (s: number, k: number) => {
    const fx = x / s;
    const fy = y / s;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const ease = (t: number) => t * t * (3 - 2 * t);
    const tx = ease(fx - x0);
    const ty = ease(fy - y0);
    const n = (i: number, j: number) => noise(x0 + i, y0 + j + k);
    const top = n(0, 0) + (n(1, 0) - n(0, 0)) * tx;
    const bottom = n(0, 1) + (n(1, 1) - n(0, 1)) * tx;
    return top + (bottom - top) * ty;
  };
  return (layer(size, seed) * 2 + layer(size / 2, seed + 7777)) / 3;
}
