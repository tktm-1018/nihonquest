export interface CameraPoint {
  x: number;
  y: number;
}

export interface CameraViewport {
  width: number;
  height: number;
  zoom: number;
}

export interface CameraBounds extends CameraPoint {
  width: number;
  height: number;
}

/**
 * 画面の 1 ドット（ワールドの 1 / zoom）に そろえた スクロール位置。
 * ワールドの 1 ドットに そろえると、拡大が 整数で ない とき（2.4 倍）カメラが 2〜3 ドットずつ がたがた 動き、
 * なめらかに 歩く 主人公が 画面の 上で 左右に ゆれて 見える（2026-12-01「歩き方が ぎこちない」）
 */
const axisScroll = (
  point: number,
  viewport: number,
  displaySize: number,
  start: number,
  size: number,
  zoom: number,
): number => {
  const grid = (value: number, round: (n: number) => number) => round(value * zoom) / zoom;
  const min = grid(start + (displaySize - viewport) / 2, Math.ceil);
  const max = Math.max(min, grid(min + size - displaySize, Math.floor));
  return Math.min(max, Math.max(min, grid(point - viewport / 2, Math.round)));
};

/** A centered scroll position on the screen-pixel grid, constrained to the current map. */
export function cameraScrollForPoint(
  point: CameraPoint,
  viewport: CameraViewport,
  bounds: CameraBounds,
): CameraPoint {
  const worldWidth = viewport.width / viewport.zoom;
  const worldHeight = viewport.height / viewport.zoom;
  return {
    x: axisScroll(point.x, viewport.width, worldWidth, bounds.x, bounds.width, viewport.zoom),
    y: axisScroll(point.y, viewport.height, worldHeight, bounds.y, bounds.height, viewport.zoom),
  };
}
