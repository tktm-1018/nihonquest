import Phaser from 'phaser';
import {
  ELEVATION_UNIT_PX,
  elevationAt,
  FIELD_ELEVATION_DATA_KEY,
  type TerrainElevation,
} from '../../core/world/terrainElevation';
import { NQ } from '../palette';
import { addImage, addSheet } from '../sheet';
import {
  CLIFF_FACE_BANDS,
  CLIFF_FACE_HEIGHT,
  CLIFF_FACE_SIDES,
  CLIFF_FACE_WIDTH,
  cliffFacePixels,
  cliffFaceTextureWidth,
  cliffFaceUvs,
} from './terrainFaceMaterial';
import { createField3dCamera, projectField3dPoint, type Field3dPoint } from './field3dProjection';
import {
  buildTerrainGeometry,
  fieldPointForBillboard,
  PLAYER_BILLBOARD_DATA_KEY,
  treeOverlapsPlayer,
  shouldRenderTerrainProp,
  type TerrainBounds,
} from './terrainMeshGeometry';
import { VIEW } from './overworldView';
import { standingDecorGroups, type DecorGroup } from './standingDecor';
import { isOceanTile, oceanTextureTile, startOceanMotion } from './oceanMotion';
import { VIEW_COLS } from './viewTiles';

const FACE_TEXTURE = 'overworld-3d-stone-face';
const PROP_TEXTURE = 'overworld-3d-orchard-props';
const CAMERA_HORIZONTAL_MARGIN_TILES = 4;
const CAMERA_VERTICAL_MARGIN_TILES = 4;
// Keep one overscanned chunk alive until the camera reaches its inner guard band. This prevents
// a full geometry rebuild on every 16px player step while retaining enough offscreen terrain.
const CAMERA_BOUNDS_CHUNK_TILES = 4;
const CAMERA_REBUILD_GUARD_TILES = 2;
const ORCHARD_TILES = new Set<number>([
  VIEW.ORCHARD,
  VIEW.ORCHARD_ALT,
  VIEW.ORCHARD_PEACH,
  VIEW.ORCHARD_PEACH_ALT,
]);

function buildCliffFaceTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(FACE_TEXTURE)) return;
  const canvas = document.createElement('canvas');
  canvas.width = cliffFaceTextureWidth();
  canvas.height = CLIFF_FACE_HEIGHT;
  const context = canvas.getContext('2d')!;
  for (const side of CLIFF_FACE_SIDES) {
    for (const band of CLIFF_FACE_BANDS) {
      const sideIndex = CLIFF_FACE_SIDES.indexOf(side);
      const bandIndex = CLIFF_FACE_BANDS.indexOf(band);
      const offsetX = (sideIndex * CLIFF_FACE_BANDS.length + bandIndex) * CLIFF_FACE_WIDTH;
      cliffFacePixels(side, band).forEach((color, index) => {
        context.fillStyle = color;
        context.fillRect(offsetX + (index % CLIFF_FACE_WIDTH), Math.floor(index / CLIFF_FACE_WIDTH), 1, 1);
      });
    }
  }
  addImage(scene.textures, FACE_TEXTURE, canvas);
}

function buildOrchardPropTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(PROP_TEXTURE)) return;
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 24;
  const context = canvas.getContext('2d')!;
  const draw = (offsetX: number, fruit: string, fruitShade: string) => {
    const pixel = (x: number, y: number, color: string, width = 1, height = 1) => {
      context.fillStyle = color;
      context.fillRect(offsetX + x, y, width, height);
    };
    pixel(5, 21, NQ.forest, 7, 2);
    pixel(7, 12, NQ.bark, 2, 10);
    pixel(8, 12, NQ.brown, 2, 9);
    pixel(3, 5, NQ.forest, 11, 9);
    pixel(5, 2, NQ.green, 7, 13);
    pixel(2, 7, NQ.green, 13, 5);
    pixel(5, 3, NQ.leaf, 5, 4);
    pixel(3, 6, NQ.leaf, 4, 3);
    for (const [x, y] of [
      [4, 9],
      [10, 6],
      [9, 11],
    ] as const) {
      pixel(x, y, fruit, 2, 2);
      pixel(x, y + 1, fruitShade, 2, 1);
    }
  };
  draw(0, NQ.red, NQ.brick);
  draw(16, NQ.blush, NQ.berry);
  addSheet(scene.textures, PROP_TEXTURE, canvas, 16, 24);
}

function visibleBounds(
  camera: Phaser.Cameras.Scene2D.Camera,
  tileSize: number,
  mapWidth: number,
  mapHeight: number,
): TerrainBounds {
  const width = camera.width / camera.zoom;
  const height = camera.height / camera.zoom;
  const left = camera.scrollX + (camera.width - width) / 2;
  const top = camera.scrollY + (camera.height - height) / 2;
  const snapDown = (tile: number) => Math.floor(tile / CAMERA_BOUNDS_CHUNK_TILES) * CAMERA_BOUNDS_CHUNK_TILES;
  const snapUp = (tile: number) => Math.ceil(tile / CAMERA_BOUNDS_CHUNK_TILES) * CAMERA_BOUNDS_CHUNK_TILES;
  const x = Math.max(0, snapDown(Math.floor(left / tileSize) - CAMERA_HORIZONTAL_MARGIN_TILES));
  const y = Math.max(0, snapDown(Math.floor(top / tileSize) - CAMERA_VERTICAL_MARGIN_TILES));
  const right = Math.min(
    mapWidth,
    snapUp(Math.ceil((left + width) / tileSize) + CAMERA_HORIZONTAL_MARGIN_TILES + 1),
  );
  const bottom = Math.min(
    mapHeight,
    snapUp(Math.ceil((top + height) / tileSize) + CAMERA_VERTICAL_MARGIN_TILES + 1),
  );
  return {
    x,
    y,
    width: right - x,
    height: bottom - y,
  };
}

function boundsCoverCamera(
  bounds: TerrainBounds,
  camera: Phaser.Cameras.Scene2D.Camera,
  tileSize: number,
  mapWidth: number,
  mapHeight: number,
): boolean {
  const width = camera.width / camera.zoom;
  const height = camera.height / camera.zoom;
  const left = camera.scrollX + (camera.width - width) / 2;
  const top = camera.scrollY + (camera.height - height) / 2;
  const visibleLeft = Math.floor(left / tileSize);
  const visibleTop = Math.floor(top / tileSize);
  const visibleRight = Math.ceil((left + width) / tileSize);
  const visibleBottom = Math.ceil((top + height) / tileSize);
  const boundsRight = bounds.x + bounds.width;
  const boundsBottom = bounds.y + bounds.height;
  const safeLeft = bounds.x === 0 ? 0 : bounds.x + CAMERA_REBUILD_GUARD_TILES;
  const safeTop = bounds.y === 0 ? 0 : bounds.y + CAMERA_REBUILD_GUARD_TILES;
  const safeRight = boundsRight === mapWidth ? mapWidth : boundsRight - CAMERA_REBUILD_GUARD_TILES;
  const safeBottom = boundsBottom === mapHeight ? mapHeight : boundsBottom - CAMERA_REBUILD_GUARD_TILES;
  return (
    visibleLeft >= safeLeft &&
    visibleTop >= safeTop &&
    visibleRight <= safeRight &&
    visibleBottom <= safeBottom
  );
}

/** 建物・かざりの 影の たての つぶれぐあい（板の 高さの この わりあいで 手前の 地面に のびる） */
const SHADOW_SQUASH = 0.3;
/** 影を 右へ ずらす マス数（左上からの 光） */
const SHADOW_SHIFT = 0.45;

/** まとまりの 絵（'overworld-tiles' から 切りだす。同じ 絵は 1 回だけ 作る） */
function decorBoardTexture(
  scene: Phaser.Scene,
  source: CanvasImageSource & { width: number; height: number },
  cell: number,
  group: DecorGroup,
): string {
  const key = `decor-board:${group.x1 - group.x0 + 1}x${group.yb - group.yt + 1}:${group.tiles.join(',')}`;
  if (scene.textures.exists(key)) return key;
  const columns = group.x1 - group.x0 + 1;
  const canvas = document.createElement('canvas');
  canvas.width = columns * cell;
  canvas.height = (group.yb - group.yt + 1) * cell;
  const context = canvas.getContext('2d')!;
  group.tiles.forEach((gid, k) => {
    if (gid <= 0) return;
    const sx = ((gid - 1) % 8) * cell;
    const sy = Math.floor((gid - 1) / 8) * cell;
    context.drawImage(
      source,
      sx,
      sy,
      cell,
      cell,
      (k % columns) * cell,
      Math.floor(k / columns) * cell,
      cell,
      cell,
    );
  });
  addImage(scene.textures, key, canvas);
  return key;
}

/** 画面の 1 ドットに そろえる（ワールド座標を 拡大率で きざむ） */
const snap = (value: number, zoom: number): number => Math.round(value * zoom) / zoom;

const boundsKey = (bounds: TerrainBounds): string =>
  `${bounds.x}:${bounds.y}:${bounds.width}:${bounds.height}`;

function topUvs(
  tileId: number,
  secondTriangle: boolean,
  textureWidth: number,
  textureHeight: number,
): number[] {
  const col = tileId % VIEW_COLS;
  const row = Math.floor(tileId / VIEW_COLS);
  // 1 マスの ドット数（見た目用の 絵は こまかい タイル。幅から もとめる）
  const cell = textureWidth / VIEW_COLS;
  const inset = cell / 64;
  const u0 = (col * cell + inset) / textureWidth;
  const u1 = ((col + 1) * cell - inset) / textureWidth;
  const v0 = (row * cell + inset) / textureHeight;
  const v1 = ((row + 1) * cell - inset) / textureHeight;
  return secondTriangle ? [u1, v0, u0, v1, u1, v1] : [u0, v0, u0, v1, u1, v0];
}

function addMeshVertices(
  mesh: Phaser.GameObjects.Mesh,
  points: readonly Field3dPoint[],
  uvs: readonly number[],
  colors?: readonly number[],
): void {
  mesh.clear();
  mesh.addVertices(
    points.flatMap((point) => [point.x, point.height, point.z]),
    [...uvs],
    undefined,
    true,
    undefined,
    colors ? [...colors] : undefined,
  );
}

/** Real terrain polygons with a fixed pitched camera; the finished 2D frame is never warped. */
export function addTerrainMesh(
  scene: Phaser.Scene,
  tileIds: readonly number[],
  elevation: TerrainElevation,
  tileSize: number,
  blockedTiles: readonly boolean[] = [],
  /** 建物・かざり（decor の 層。'overworld-tiles' の 番号。0 は なし） */
  decorTiles: readonly number[] = [],
): boolean {
  if (scene.game.renderer.type !== Phaser.WEBGL) return false;
  buildCliffFaceTexture(scene);
  buildOrchardPropTexture(scene);
  const texture = scene.textures.get('overworld-view').getSourceImage() as CanvasImageSource & {
    width: number;
    height: number;
  };
  let visibleOcean = false;
  if (tileIds.some(isOceanTile)) startOceanMotion(scene, () => visibleOcean);
  const topMesh = scene.add.mesh(0, 0, 'overworld-view').setDepth(-1000);
  // 建物・かざりは 地面の すぐ 上の 面（地面と 同じ 投影で ずれない）
  const decorTexture = scene.textures.get('overworld-tiles').getSourceImage() as CanvasImageSource & {
    width: number;
    height: number;
  };
  const faceMesh = scene.add.mesh(0, 0, FACE_TEXTURE).setDepth(-999);
  scene.sys.updateList.remove(topMesh);
  scene.sys.updateList.remove(faceMesh);
  const groundTiles = tileIds.map((tile) => (ORCHARD_TILES.has(tile) ? VIEW.GRASS : tile));
  for (const mesh of [topMesh, faceMesh]) {
    mesh.hideCCW = false;
    mesh.ignoreDirtyCache = true;
  }

  let currentBounds = '';
  let terrainBounds: TerrainBounds | null = null;
  let projectionSize = '';
  let topPoints: Field3dPoint[] = [];
  /** 立てた 建物・かざりの 板（見える はんいの ぶんだけ） */
  let decorBoards: Phaser.GameObjects.Image[] = [];
  const decorGroups = standingDecorGroups(decorTiles, elevation.width, elevation.height);
  let facePoints: Field3dPoint[] = [];
  /** 崖の 面の 三角形ごとの 向き（カメラから 見て 裏を むく 東西の 面は 描かない） */
  let faceSides: { side: 'south' | 'east' | 'west'; x: number }[] = [];
  let props: Array<{ image: Phaser.GameObjects.Image; point: Field3dPoint }> = [];
  let playerSprite: Phaser.GameObjects.Sprite | undefined;
  let projectedBillboards: Array<{
    object: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
    x: number;
    y: number;
    scaleX: number;
    scaleY: number;
  }> = [];

  const rebuild = (bounds: TerrainBounds) => {
    const geometry = buildTerrainGeometry(groundTiles, elevation, tileSize, bounds);
    visibleOcean = geometry.tops.some((triangle) => isOceanTile(triangle.tileId));
    topPoints = geometry.tops.flatMap((triangle) => triangle.vertices);
    const topUv = geometry.tops.flatMap((triangle, index) => {
      if (!isOceanTile(triangle.tileId))
        return topUvs(triangle.tileId, index % 2 === 1, texture.width, texture.height);
      const [a, b, c] = triangle.vertices;
      const x = Math.floor(Math.min(a.x, b.x, c.x) / tileSize);
      const y = Math.floor(Math.min(a.z, b.z, c.z) / tileSize);
      return topUvs(oceanTextureTile(triangle.tileId, x, y), index % 2 === 1, texture.width, texture.height);
    });
    addMeshVertices(topMesh, topPoints, topUv);

    // 建物・かざり：正面の 下の はしを 地面に 立てた 板（主人公と 同じく 手前・おくの じゅんに かさなる）
    for (const board of decorBoards) board.destroy();
    decorBoards = [];
    const cell = decorTexture.width / 8;
    for (const group of decorGroups) {
      if (group.x1 < bounds.x || group.x0 >= bounds.x + bounds.width) continue;
      if (group.yb < bounds.y || group.yt >= bounds.y + bounds.height) continue;
      const key = decorBoardTexture(scene, decorTexture, cell, group);
      const baseZ = (group.yb + 1) * tileSize;
      const board = scene.add
        .image(((group.x0 + group.x1 + 1) / 2) * tileSize, baseZ, key)
        .setOrigin(0.5, 1)
        .setScale(tileSize / cell)
        .setDepth(baseZ - 1);
      // 板の 高さは 下の はしの マスの 地面の 高さ
      const height = elevationAt(elevation, group.x0, group.yb);
      board.setData(FIELD_ELEVATION_DATA_KEY, height);
      // 地面に 落ちる 影：左上からの 光で 右下へ。同じ 形を 上下 さかさに、たてに つぶして 黒く うすく
      // （手前の 地面に 落ちる ので 立って いる ことが わかる。人は 影の 上を 歩く）
      const shadow = scene.add
        .image(board.x + tileSize * SHADOW_SHIFT, baseZ, key)
        .setOrigin(0.5, 0)
        .setFlipY(true)
        .setScale(tileSize / cell, (tileSize / cell) * SHADOW_SQUASH)
        .setTintFill(0x1a1428)
        .setAlpha(0.22)
        .setDepth(baseZ - 2);
      shadow.setData(FIELD_ELEVATION_DATA_KEY, height);
      decorBoards.push(shadow, board);
    }

    facePoints = geometry.faces.flatMap((triangle) => triangle.vertices);
    faceSides = geometry.faces.map((triangle) => ({ side: triangle.side, x: triangle.vertices[0].x }));
    const faceUv = geometry.faces.flatMap((triangle, index) => cliffFaceUvs(triangle, index % 2 === 1));
    addMeshVertices(faceMesh, facePoints, faceUv);

    for (const prop of props) prop.image.destroy();
    props = [];
    const endX = Math.min(elevation.width, bounds.x + bounds.width);
    const endY = Math.min(elevation.height, bounds.y + bounds.height);
    for (let y = bounds.y; y < endY; y++)
      for (let x = bounds.x; x < endX; x++) {
        const tile = tileIds[y * elevation.width + x] ?? -1;
        if (
          !ORCHARD_TILES.has(tile) ||
          !shouldRenderTerrainProp(x, y, blockedTiles[y * elevation.width + x] ?? false)
        )
          continue;
        const point = {
          x: x * tileSize + tileSize / 2,
          height: elevationAt(elevation, x, y) * ELEVATION_UNIT_PX,
          z: (y + 1) * tileSize,
        };
        const peach = tile === VIEW.ORCHARD_PEACH || tile === VIEW.ORCHARD_PEACH_ALT;
        const image = scene.add
          .image(point.x, point.z, PROP_TEXTURE, peach ? 1 : 0)
          .setOrigin(0.5, 1)
          .setDepth(point.z);
        props.push({ image, point });
      }
  };

  const update = () => {
    const camera = scene.cameras.main;
    const width = camera.width / camera.zoom;
    const height = camera.height / camera.zoom;
    const centerX = camera.scrollX + camera.width / 2;
    const centerZ = camera.scrollY + camera.height / 2;
    if (
      !terrainBounds ||
      !boundsCoverCamera(terrainBounds, camera, tileSize, elevation.width, elevation.height)
    ) {
      const nextBounds = visibleBounds(camera, tileSize, elevation.width, elevation.height);
      const key = boundsKey(nextBounds);
      terrainBounds = nextBounds;
      if (key !== currentBounds) {
        currentBounds = key;
        rebuild(nextBounds);
      }
    }
    const fieldCamera = createField3dCamera({ targetX: centerX, targetZ: centerZ, viewportHeight: height });
    const projectedPoint = { x: 0, y: 0, depth: 0, scale: 0 };
    for (const [mesh, points] of [
      [topMesh, topPoints],
      [faceMesh, facePoints],
    ] as const) {
      mesh.setPosition(centerX, centerZ);
      const size = `${width}:${height}`;
      if (size !== projectionSize) {
        mesh.setSize(width, height);
        mesh.setOrtho(width, height, -2000, 2000);
      }
      for (let index = 0; index < points.length; index++) {
        const projected = projectField3dPoint(points[index]!, fieldCamera, projectedPoint);
        const vertex = mesh.vertices[index]!;
        vertex.x = projected.x;
        vertex.y = -projected.y;
        vertex.z = 0;
      }
      // カメラは 南から 北を 見おろす：東むきの 面は カメラより 西に ある とき、西むきの 面は 東に ある ときだけ 見える。
      // 裏を むいた 面（見えない はずの 影）は 1 点に つぶして 描かない
      if (mesh === faceMesh)
        for (let tri = 0; tri < faceSides.length; tri++) {
          const { side, x } = faceSides[tri]!;
          const hidden = (side === 'east' && x >= centerX) || (side === 'west' && x <= centerX);
          if (!hidden) continue;
          const a = mesh.vertices[tri * 3]!;
          for (let k = 1; k < 3; k++) {
            const v = mesh.vertices[tri * 3 + k]!;
            v.x = a.x;
            v.y = a.y;
          }
        }
      // Projection happens after Phaser's UpdateList. Refresh the transformed vertex cache now,
      // including the first frame after a bounds rebuild, so an empty mesh is never presented.
      (
        mesh as unknown as {
          preUpdate(time: number, delta: number): void;
        }
      ).preUpdate(scene.time.now, scene.game.loop.delta);
    }
    projectionSize = `${width}:${height}`;
    if (!playerSprite?.active)
      playerSprite = scene.children.list.find(
        (child): child is Phaser.GameObjects.Sprite =>
          child instanceof Phaser.GameObjects.Sprite && child.getData(PLAYER_BILLBOARD_DATA_KEY) === true,
      );
    const playerElevation = playerSprite?.getData(FIELD_ELEVATION_DATA_KEY);
    const playerPoint = playerSprite
      ? fieldPointForBillboard(
          elevation,
          tileSize,
          playerSprite.x,
          playerSprite.y,
          typeof playerElevation === 'number' ? playerElevation : undefined,
        )
      : null;
    for (const prop of props) {
      prop.image.setAlpha(playerPoint && treeOverlapsPlayer(prop.point, playerPoint, tileSize) ? 0 : 1);
      const projected = projectField3dPoint(prop.point, fieldCamera);
      prop.image
        .setPosition(snap(centerX + projected.x, camera.zoom), snap(centerZ + projected.y, camera.zoom))
        .setScale(projected.scale * 0.85)
        .setDepth(prop.point.z);
    }
  };

  const projectBillboards = () => {
    const camera = scene.cameras.main;
    const height = camera.height / camera.zoom;
    const centerX = camera.scrollX + camera.width / 2;
    const centerZ = camera.scrollY + camera.height / 2;
    const bounds = terrainBounds ?? visibleBounds(camera, tileSize, elevation.width, elevation.height);
    const fieldCamera = createField3dCamera({ targetX: centerX, targetZ: centerZ, viewportHeight: height });
    const left = bounds.x * tileSize;
    const top = bounds.y * tileSize;
    const right = (bounds.x + bounds.width) * tileSize;
    const bottom = (bounds.y + bounds.height) * tileSize;
    projectedBillboards = [];
    for (const child of scene.children.list) {
      if (!(child instanceof Phaser.GameObjects.Image || child instanceof Phaser.GameObjects.Sprite))
        continue;
      if (
        !child.visible ||
        child.texture.key === PROP_TEXTURE ||
        child.scrollFactorX !== 1 ||
        child.scrollFactorY !== 1
      )
        continue;
      const storedElevation = child.getData(FIELD_ELEVATION_DATA_KEY);
      const point = fieldPointForBillboard(
        elevation,
        tileSize,
        child.x,
        child.y,
        typeof storedElevation === 'number' ? storedElevation : undefined,
      );
      if (point.x < left || point.x > right || point.z < top || point.z > bottom) continue;
      projectedBillboards.push({
        object: child,
        x: child.x,
        y: child.y,
        scaleX: child.scaleX,
        scaleY: child.scaleY,
      });
      const projected = projectField3dPoint(point, fieldCamera);
      // 画面の 1 ドットに そろえ、大きさは 1/16 きざみ（歩くたびに 絵の ドットが ゆれない）
      const scale = Math.round(projected.scale * 16) / 16;
      child
        .setPosition(snap(centerX + projected.x, camera.zoom), snap(centerZ + projected.y, camera.zoom))
        .setScale(child.scaleX * scale, child.scaleY * scale);
    }
  };

  const restoreBillboards = () => {
    for (const billboard of projectedBillboards)
      billboard.object.setPosition(billboard.x, billboard.y).setScale(billboard.scaleX, billboard.scaleY);
    projectedBillboards = [];
  };

  const prepareRender = () => {
    update();
    projectBillboards();
  };

  scene.events.on(Phaser.Scenes.Events.PRE_RENDER, prepareRender);
  scene.events.on(Phaser.Scenes.Events.RENDER, restoreBillboards);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off(Phaser.Scenes.Events.PRE_RENDER, prepareRender);
    scene.events.off(Phaser.Scenes.Events.RENDER, restoreBillboards);
    restoreBillboards();
    topMesh.destroy();
    for (const board of decorBoards) board.destroy();
    faceMesh.destroy();
    for (const prop of props) prop.image.destroy();
  });
  update();
  return true;
}
