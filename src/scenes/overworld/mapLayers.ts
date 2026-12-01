import type Phaser from 'phaser';
import { FINE } from '../../rendering/overworld/fieldArt';
import { fineTilemapData } from './fineMap';
import { terrainElevationFromObjects, type TerrainElevation } from '../../core/world/terrainElevation';
import { addOverworldViewLayer, type FieldView } from '../../rendering/overworld/viewLayer';
import type { MapKind } from './geography';
import { addTownDecor, addTownViewLayer } from './townPresentation';

type PresentedMap = [Phaser.Tilemaps.Tilemap, TerrainElevation, Phaser.Tilemaps.TilemapLayer | null];

export function createMapLayers(
  scene: Phaser.Scene,
  mapKey: string,
  kind: MapKind,
  tileSize: number,
  view: FieldView = '2.5d',
): PresentedMap | null {
  // タイルは こまかい 絵（1 マス FINE × 16 ドット）。レイヤーを 1 / FINE に ちぢめて しく（座標は 16 ドットの マスの まま）
  fineTilemapData(scene.cache.tilemap, mapKey, FINE);
  const map = scene.make.tilemap({ key: mapKey });
  const elevation = terrainElevationFromObjects(
    map.width,
    map.height,
    tileSize,
    map.getObjectLayer('elevation')?.objects ?? [],
  );
  const tileset = map.addTilesetImage('overworld-tiles', 'overworld-tiles');
  if (!tileset) {
    console.error('[Overworld] タイルセットを読み込めません');
    return null;
  }

  const background = map.createLayer('background', tileset, 0, 0)?.setScale(1 / FINE) ?? null;
  const look =
    kind === 'field' || kind === 'enclave'
      ? addOverworldViewLayer(scene, map, tileSize, elevation, view)
      : false;
  if (look) background?.setVisible(false);
  if (kind === 'town') addTownViewLayer(scene, map, tileSize);
  // 2.5 次元（mesh）では 建物・かざりも 立体の 面に のせた ので decor の 層は 作らない
  if (look !== 'mesh' && map.getLayer('decor') && !(kind === 'town' && addTownDecor(scene, map, tileSize)))
    map.createLayer('decor', tileset, 0, 0)?.setScale(1 / FINE);

  const collision = map.createLayer('collision', tileset, 0, 0)?.setScale(1 / FINE) ?? null;
  collision?.setVisible(map.getLayer('collision')?.visible ?? true);
  return [map, elevation, collision];
}
