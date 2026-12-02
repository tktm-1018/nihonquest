import { existsSync, readFileSync } from 'node:fs';
import { FIELD_LOOKS, type FieldLook } from '../data/mapLooks.js';
import type { TiledJson } from './fieldDecor.js';

/**
 * 県の フィールドの 見た目。mapLooks.ts に 書いた 県（青森）は それ、ほかの 県は 町の 通りだけ
 * （2026-12-02「各都道府県に 県庁所在地の エリアを 作って、そこが 今の 町に なるように」）。
 * 通りに 立つ 町の 人は、前の 町の マップ（<県>-town）に いた けいじばん・はなす 人
 */
export function fieldLookOf(prefId: string, mapsDir: string): FieldLook | undefined {
  const own = FIELD_LOOKS[prefId];
  if (own) return own;
  const file = `${mapsDir}${prefId}-town.json`;
  if (!existsSync(file)) return undefined;
  const town = JSON.parse(readFileSync(file, 'utf8')) as TiledJson;
  const folks = town.layers
    .flatMap((layer) => layer.objects ?? [])
    .filter((o) => o.type === 'npc')
    .map((o) => ({ name: o.name, role: String(o.properties?.find((p) => p.name === 'role')?.value ?? '') }))
    .filter((f) => f.role === 'board' || f.role === 'talk');
  return {
    natural: false,
    decor: false,
    signposts: false,
    compass: false,
    spots: [],
    geoNames: [],
    street: { shops: ['shop', 'inn', 'smith', 'barber'], folks },
  };
}
