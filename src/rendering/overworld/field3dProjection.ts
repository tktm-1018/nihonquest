export interface Field3dPoint {
  x: number;
  height: number;
  z: number;
}

export interface Field3dCamera {
  targetX: number;
  targetZ: number;
  focalLength: number;
  sinPitch: number;
  cosPitch: number;
}

export interface ProjectedFieldPoint {
  x: number;
  y: number;
  depth: number;
  scale: number;
}

const FIELD_CAMERA_FOV_DEGREES = 38;
const FIELD_CAMERA_PITCH_DEGREES = 65;

export function createField3dCamera(input: {
  targetX: number;
  targetZ: number;
  viewportHeight: number;
}): Field3dCamera {
  const fov = (FIELD_CAMERA_FOV_DEGREES * Math.PI) / 180;
  const pitch = (FIELD_CAMERA_PITCH_DEGREES * Math.PI) / 180;
  return {
    targetX: input.targetX,
    targetZ: input.targetZ,
    focalLength: input.viewportHeight / (2 * Math.tan(fov / 2)),
    sinPitch: Math.sin(pitch),
    cosPitch: Math.cos(pitch),
  };
}

/**
 * 見下ろしの カメラ（平行投影）。2026-12-01「上下に 動くと 建物の 大きさが かわる」と 言われ、遠近法を やめた：
 * 地面は 2 次元と 同じ 1 対 1（遠くても 近くても 同じ 大きさ）、高さは その ぶん 上へ ずらす
 * （2 次元の 段ずらし projectedWorldY と 同じ）。崖の 面・立てた 建物・影で 立体に 見せる。
 * depth は 手前ほど 小さい 値（ならびかえ 用）、scale は いつも 1
 */
export function projectField3dPoint(
  point: Field3dPoint,
  camera: Field3dCamera,
  result: ProjectedFieldPoint = { x: 0, y: 0, depth: 0, scale: 0 },
): ProjectedFieldPoint {
  const dx = point.x - camera.targetX;
  const dz = point.z - camera.targetZ;
  result.x = dx;
  result.y = dz - point.height;
  result.depth = camera.focalLength - point.height * camera.sinPitch - dz * camera.cosPitch;
  result.scale = 1;
  return result;
}
