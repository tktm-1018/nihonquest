/**
 * バトルの 待機モーションの コマ（2026-12-02「待機の モーションは いまこーの 方が かわいい」）。
 * いまこーの リンゴロン（ふだん → のびる → ふだん → ちぢむ → ふだん → まばたき → ふだん を 1 秒ちょっと おきに）を
 * お手本に、自分で 描いた 1 枚の 絵から 3 コマを 作る：
 *   - のびる：からだの 下の ほうの 行を ふやして 上へ のびる（足もとは うごかさない）
 *   - ちぢむ：その 行を へらして 横に ひろがる（つぶれた おもち みたいに）
 *   - まばたき：ならんだ 2 つの 目（まわりを からだの 色で かこまれた 小さな 暗い 点）を とじた 線に する
 * 色は もとの 絵の 色だけ（にじませない）。キャンバスの 大きさは もとと 同じ（表示の 大きさ・足もとが そろう）。
 */

/** RGBA を 1 つの 数に した ピクセル（リトルエンディアン。透明は 0） */
type Px = Uint32Array;

const alpha = (c: number) => c >>> 24;
const lum = (c: number) => (c & 255) * 0.3 + ((c >>> 8) & 255) * 0.59 + ((c >>> 16) & 255) * 0.11;
const isDark = (c: number) => alpha(c) > 0 && lum(c) < 90;
const isLight = (c: number) => alpha(c) > 0 && lum(c) > 200;

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** 見えて いる ところの はんい（なければ null） */
export function contentBox(px: Px, w: number, h: number): Box | null {
  let x0 = w;
  let y0 = h;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (alpha(px[y * w + x]!) > 0) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  return x1 < 0 ? null : { x0, y0, x1, y1 };
}

/** のび ちぢみ する 行の 数（からだの 高さの 5%、すくなくとも 1） */
export function breathRows(box: Box): number {
  return Math.max(1, Math.round((box.y1 - box.y0 + 1) * 0.05));
}

/** のび ちぢみ させる 行（からだの 上から 65%：顔より 下の おなか あたり） */
const bandRow = (box: Box) => box.y0 + Math.floor((box.y1 - box.y0 + 1) * 0.65);

/** 上へ k 行 のびる（band の 行を くりかえす。上に 空きが ない ぶんは のびない） */
export function stretchPixels(px: Px, w: number, h: number): Px {
  const box = contentBox(px, w, h);
  if (!box) return px.slice();
  const k = Math.min(breathRows(box), box.y0);
  const band = bandRow(box);
  const out = new Uint32Array(w * h);
  // 行 y（出力）← もとの 行：band より 下は そのまま、band〜band-k は band を くりかえし、それより 上は k 行 上へ
  for (let y = 0; y < h; y++) {
    const from = y >= band ? y : y >= band - k ? band : y + k;
    if (from < 0 || from >= h) continue;
    out.set(px.subarray(from * w, from * w + w), y * w);
  }
  return out;
}

/** k 行 ちぢんで、横に k ドット ひろがる（足もとは そのまま） */
export function squashPixels(px: Px, w: number, h: number): Px {
  const box = contentBox(px, w, h);
  if (!box) return px.slice();
  const k = breathRows(box);
  const band = bandRow(box);
  const tall = new Uint32Array(w * h);
  // band の 上の k 行を ぬいて、上を k 行 下げる
  for (let y = 0; y < h; y++) {
    const from = y > band ? y : y - k;
    if (from < 0) continue;
    tall.set(px.subarray(from * w, from * w + w), y * w);
  }
  // まん中の 列を くりかえして 横に ひろげる（左右の 空きの ぶんまで）
  const room = Math.min(box.x0, w - 1 - box.x1);
  const left = Math.min(Math.floor(k / 2), room);
  const right = Math.min(k - left, room);
  const mid = Math.floor((box.x0 + box.x1) / 2);
  const out = new Uint32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const from = x < mid - left ? x + left : x > mid + right ? x - right : mid;
      if (from >= 0 && from < w) out[y * w + x] = tall[y * w + from]!;
    }
  return out;
}

interface Blob {
  cells: number[];
  box: Box;
  dark: number;
}

/** 目の 部品（暗い 黒目・白目・ハイライト）か */
const isEyePart = (c: number) => isDark(c) || isLight(c);

/**
 * 目の かたまり：暗い・明るい ドットが つながった ところ（4 方向）で、暗い ドットを ふくむ もの。
 * 透明に ふれる もの（りんかく・ふちの ハイライト）は のぞく
 */
function eyeBlobs(px: Px, w: number, h: number): Blob[] {
  const seen = new Uint8Array(w * h);
  const blobs: Blob[] = [];
  for (let i = 0; i < px.length; i++) {
    if (seen[i] || !isEyePart(px[i]!)) continue;
    const cells: number[] = [];
    const stack = [i];
    seen[i] = 1;
    let touchesAir = false;
    while (stack.length) {
      const c = stack.pop()!;
      cells.push(c);
      const x = c % w;
      const y = (c - x) / w;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
            touchesAir = true;
            continue;
          }
          const n = ny * w + nx;
          if (alpha(px[n]!) === 0) touchesAir = true;
          if ((dx === 0 || dy === 0) && !seen[n] && isEyePart(px[n]!)) {
            seen[n] = 1;
            stack.push(n);
          }
        }
    }
    const darks = cells.filter((c) => isDark(px[c]!));
    if (touchesAir || darks.length === 0) continue;
    const xs = cells.map((c) => c % w);
    const ys = cells.map((c) => Math.floor(c / w));
    blobs.push({
      cells,
      box: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) },
      // とじた 線の 色：いちばん 暗い ドット
      dark: px[darks.reduce((a, b) => (lum(px[b]!) < lum(px[a]!) ? b : a))]!,
    });
  }
  return blobs;
}

/**
 * 2 つ ならんだ 目を さがす：からだの 上 3/4 に ある、同じ くらいの 高さ・大きさの 小さな 暗い かたまりの 組。
 * いちばん 上の 組を 目と する（口は ふつう 目より 下）。見つからなければ null
 */
export function findEyes(px: Px, w: number, h: number): [Blob, Blob] | null {
  const body = contentBox(px, w, h);
  if (!body) return null;
  const bw = body.x1 - body.x0 + 1;
  const bh = body.y1 - body.y0 + 1;
  const maxArea = Math.max(4, Math.round(bw * bh * 0.03));
  const eyes = eyeBlobs(px, w, h).filter(
    (b) =>
      b.cells.length >= 3 &&
      b.box.x1 - b.box.x0 >= 1 &&
      b.box.y1 - b.box.y0 >= 1 &&
      b.cells.length <= maxArea &&
      b.box.x1 - b.box.x0 + 1 <= Math.max(3, bw * 0.22) &&
      b.box.y1 - b.box.y0 + 1 <= Math.max(3, bh * 0.2) &&
      b.box.y0 < body.y0 + bh * 0.75,
  );
  let best: [Blob, Blob] | null = null;
  for (let i = 0; i < eyes.length; i++)
    for (let j = i + 1; j < eyes.length; j++) {
      const [a, b] = [eyes[i]!, eyes[j]!];
      const cy = (o: Blob) => (o.box.y0 + o.box.y1) / 2;
      const ratio = Math.max(a.cells.length, b.cells.length) / Math.min(a.cells.length, b.cells.length);
      const gap = Math.max(a.box.x0, b.box.x0) - Math.min(a.box.x1, b.box.x1);
      const cx = (o: Blob) => (o.box.x0 + o.box.x1) / 2;
      if (Math.abs(cy(a) - cy(b)) > 2 || ratio > 2.5 || gap < 2 || Math.abs(cx(a) - cx(b)) > bw * 0.6)
        continue;
      if (!best || Math.min(cy(a), cy(b)) < Math.min(cy(best[0]), cy(best[1])))
        best = a.box.x0 < b.box.x0 ? [a, b] : [b, a];
    }
  return best;
}

/** 目の まわり（となりの ドットで 暗くも 明るくも ない もの）で いちばん 多い 色 = まぶたの 色 */
function lidColor(px: Px, w: number, h: number, box: Box): number | null {
  const count = new Map<number, number>();
  for (let y = box.y0 - 1; y <= box.y1 + 1; y++)
    for (let x = box.x0 - 1; x <= box.x1 + 1; x++) {
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      if (x >= box.x0 && x <= box.x1 && y >= box.y0 && y <= box.y1) continue;
      const c = px[y * w + x]!;
      if (alpha(c) === 0 || isDark(c) || isLight(c)) continue;
      count.set(c, (count.get(c) ?? 0) + 1);
    }
  let best: number | null = null;
  let most = 0;
  for (const [c, n] of count)
    if (n > most) {
      best = c;
      most = n;
    }
  return best;
}

/** 2 つの 目を とじた 線（ー の 両はしを 少し 上げた ‿）に する。目が 見つからなければ null */
export function blinkPixels(px: Px, w: number, h: number): Px | null {
  const eyes = findEyes(px, w, h);
  if (!eyes) return null;
  const out = px.slice();
  for (const eye of eyes) {
    const { box } = eye;
    const lid = lidColor(px, w, h, box);
    if (lid === null) return null;
    // 目の かたまり（黒目・白目・ハイライト）を まぶたの 色で ぬる
    for (const c of eye.cells) out[c] = lid;
    const ew = box.x1 - box.x0 + 1;
    const line = Math.max(box.y0, box.y1 - Math.floor((box.y1 - box.y0) / 3));
    for (let x = box.x0; x <= box.x1; x++) {
      // はばが 4 いじょうの 目は 両はしを 1 行 上げて にっこり
      const up = ew >= 4 && (x === box.x0 || x === box.x1) ? 1 : 0;
      out[(line - up) * w + x] = eye.dark;
    }
  }
  return out;
}

function pixelsOf(canvas: HTMLCanvasElement): Px {
  const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
  const px = new Uint32Array(data.data.buffer.slice(0));
  for (let i = 0; i < px.length; i++) if ((data.data[i * 4 + 3] ?? 0) === 0) px[i] = 0;
  return px;
}

function canvasOf(px: Px, w: number, h: number): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  img.data.set(new Uint8ClampedArray(px.buffer, px.byteOffset, px.byteLength));
  ctx.putImageData(img, 0, 0);
  return out;
}

export interface IdleFrameCanvases {
  stretch: HTMLCanvasElement;
  squash: HTMLCanvasElement;
  /** 目が 見つからない（うしろ姿・目の ない モンスター）ときは null */
  blink: HTMLCanvasElement | null;
}

/** 1 枚の 絵から 待機の 3 コマを 作る（blink = false なら まばたき なし） */
export function idleFrameCanvases(src: HTMLCanvasElement, blink: boolean): IdleFrameCanvases {
  const { width: w, height: h } = src;
  const px = pixelsOf(src);
  const closed = blink ? blinkPixels(px, w, h) : null;
  return {
    stretch: canvasOf(stretchPixels(px, w, h), w, h),
    squash: canvasOf(squashPixels(px, w, h), w, h),
    blink: closed ? canvasOf(closed, w, h) : null,
  };
}
