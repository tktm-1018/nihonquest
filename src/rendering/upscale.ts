/**
 * ドット絵を 2 倍の こまかさに する（Scale2x / EPX）。ななめの 線や まるい 形の かどが なめらかに なり、
 * 色は もとの 絵の 色だけ（パレットの 外の 色を 作らない）。
 * タイルセットは タイルごとに 切って あつかう（となりの タイルの 色が にじまない）。
 */

/** sheet（tile ドット四方の タイルを ならべた 絵）を 2 倍に した 新しい canvas */
export function scale2xSheet(sheet: HTMLCanvasElement, tile: number): HTMLCanvasElement {
  const { width: w, height: h } = sheet;
  const src = sheet.getContext('2d')!.getImageData(0, 0, w, h);
  const s = new Uint32Array(src.data.buffer);
  const out = document.createElement('canvas');
  out.width = w * 2;
  out.height = h * 2;
  const octx = out.getContext('2d')!;
  const dst = octx.createImageData(w * 2, h * 2);
  const d = new Uint32Array(dst.data.buffer);
  scale2x(s, d, w, h, tile);
  octx.putImageData(dst, 0, 0);
  return out;
}

/** 純粋な 計算（テスト用に 分ける）。s は w×h、d は 2w×2h の 色（RGBA を 1 つの 数に） */
export function scale2x(s: Uint32Array, d: Uint32Array, w: number, h: number, tile: number): void {
  const W = w * 2;
  for (let y = 0; y < h; y++) {
    const ty0 = y - (y % tile);
    for (let x = 0; x < w; x++) {
      const tx0 = x - (x % tile);
      const p = s[y * w + x]!;
      // となり（タイルの 外は 自分と 同じ あつかい）
      const a = y > ty0 ? s[(y - 1) * w + x]! : p;
      const dn = y < ty0 + tile - 1 && y < h - 1 ? s[(y + 1) * w + x]! : p;
      const l = x > tx0 ? s[y * w + x - 1]! : p;
      const r = x < tx0 + tile - 1 && x < w - 1 ? s[y * w + x + 1]! : p;
      const o = y * 2 * W + x * 2;
      d[o] = l === a && l !== dn && a !== r ? a : p;
      d[o + 1] = a === r && a !== l && r !== dn ? r : p;
      d[o + W] = dn === l && dn !== r && l !== a ? l : p;
      d[o + W + 1] = r === dn && r !== a && dn !== l ? dn : p;
    }
  }
}
