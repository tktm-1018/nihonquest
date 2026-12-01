import Phaser from 'phaser';
import type { TerrainElevation } from '../../core/world/terrainElevation';
import { NQ } from '../palette';
import { addSheet } from '../sheet';
import { buildElevationView, type ElevationFace } from './elevationView';
import { buildEntranceIcons } from './entranceIcons';
import { overworldView, VIEW } from './overworldView';
import { oceanTextureTile, startOceanMotion } from './oceanMotion';
import { addTerrainMesh } from './terrainMesh';
import { buildViewTexture } from './viewTiles';
import { FINE } from './fieldArt';

/** Tiledのbackgroundを保ったまま、フィールド用の見た目レイヤーをSceneへ重ねる。 */
const FACE_TEXTURE = {
  cliff: 'overworld-elevation-cliff',
  stairs: 'overworld-elevation-stairs',
} as const;

function faceColor(style: ElevationFace['style'], x: number, y: number, height: number): string {
  if (style === 'stairs') {
    if (y === 0) return NQ.cloud;
    if (y === height - 1) return NQ.gray;
    return NQ.silver;
  }
  if (y === 0) return NQ.bark;
  if (y === height - 1) return NQ.night;
  return (x + Math.floor(y / 3) * 5) % 7 === 0 ? NQ.brown : NQ.tan;
}

function buildFaceTexture(scene: Phaser.Scene, style: ElevationFace['style']): void {
  const key = FACE_TEXTURE[style];
  if (scene.textures.exists(key)) return;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 16;
  const context = canvas.getContext('2d')!;
  for (let frame = 0; frame < 4; frame++) {
    const height = (frame + 1) * 4;
    const left = frame * 16;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < 16; x++) {
        context.fillStyle = faceColor(style, x, y, height);
        context.fillRect(left + x, y, 1, 1);
      }
    }
  }
  addSheet(scene.textures, key, canvas, 16, 16);
}

/** フィールドの 見え方（2.5 次元＝立体の 地面、2 次元＝平らな タイル） */
export type FieldView = '2.5d' | '2d';

/**
 * 見た目の 層を しく。'mesh' は 2.5 次元（地面・建物・かざりを 立体の 面で 描いた。decor の 層は 作らない）、
 * 'flat' は 2 次元（見た目用の タイルの 層）、false は 見た目の 層なし
 */
export function addOverworldViewLayer(
  scene: Phaser.Scene,
  map: Phaser.Tilemaps.Tilemap,
  tileSize: number,
  elevation: TerrainElevation = {
    width: map.width,
    height: map.height,
    tiles: Array<number>(map.width * map.height).fill(0),
  },
  fieldView: FieldView = '2.5d',
): 'mesh' | 'flat' | false {
  buildViewTexture(scene);
  buildEntranceIcons(scene);
  const background = map.getLayer('background');
  if (!background) return false;
  // マップの mapLook が 'natural'（scripts/maps/fieldDecor.ts）なら さかいの 山なみ・すそを 自然に
  const props = Array.isArray(map.properties) ? (map.properties as { name?: string; value?: unknown }[]) : [];
  const natural = props.some((p) => p.name === 'mapLook' && p.value === 'natural');
  const ids = overworldView(
    background.data.flatMap((row) => row.map((tile) => tile.index)),
    map.width,
    map.height,
    { natural },
  );
  const blockedTiles =
    map.getLayer('collision')?.data.flatMap((row) => row.map((tile) => tile.index > 0)) ?? [];
  // 建物・かざり（decor の 層。'overworld-tiles' の 番号）も 立体の 面に のせる（地面と ずれない）
  const decor = map.getLayer('decor')?.data.flatMap((row) => row.map((tile) => tile.index)) ?? [];
  if (fieldView === '2.5d' && addTerrainMesh(scene, ids, elevation, tileSize, blockedTiles, decor))
    return 'mesh';
  if (ids.some((tile) => tile >= VIEW.WATER && tile <= VIEW.WATER_GLINT)) startOceanMotion(scene);
  buildFaceTexture(scene, 'cliff');
  buildFaceTexture(scene, 'stairs');
  // 見た目用の 絵は 1 マス FINE × 16 ドット。レイヤーを 1 / FINE に ちぢめて しく
  const fineSize = tileSize * FINE;
  const viewMap = scene.make.tilemap({
    tileWidth: fineSize,
    tileHeight: fineSize,
    width: map.width,
    height: map.height,
  });
  const tiles = viewMap.addTilesetImage('overworld-view', 'overworld-view', fineSize, fineSize, 0, 0, 0);
  if (!tiles) {
    viewMap.destroy();
    return false;
  }
  const animatedIds = ids.map((tile, index) =>
    oceanTextureTile(tile, index % map.width, Math.floor(index / map.width)),
  );
  const view = buildElevationView(animatedIds, elevation, tileSize);
  for (const band of view.bands) {
    const layer = viewMap.createBlankLayer(`view-${band.elevation}`, tiles, 0, band.offsetY);
    if (!layer) continue;
    layer.setScale(1 / FINE);
    const rows = Array.from({ length: map.height }, (_, y) =>
      band.tiles.slice(y * map.width, (y + 1) * map.width),
    );
    layer.putTilesAt(rows, 0, 0);
  }
  for (const face of view.faces)
    scene.add
      .image(face.x, face.y, FACE_TEXTURE[face.style], face.height / 4 - 1)
      .setOrigin(0, 0)
      .setDepth(0);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => viewMap.destroy());
  return 'flat';
}
