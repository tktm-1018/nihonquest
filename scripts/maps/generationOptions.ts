import { PREFECTURES } from '../data/prefectures.js';

export function mapGenerationOptions(args: readonly string[]) {
  const force = args.includes('--force');
  const townsOnly = args.includes('--towns-only');
  const worldMapOnly = args.includes('--worldmap-only');
  const linksOnly = args.includes('--links-only');
  /** フィールドを 作りなおさず かざり・道しるべ・地名だけ 足しなおす（scripts/maps/fieldDecor.ts） */
  const decorateOnly = args.includes('--decorate-only');
  /** 全県の フィールド（と 通りの 建物）・離島・にほんちず だけ 作りなおす（町・ダンジョンは さわらない） */
  const fieldsOnly = args.includes('--fields-only');
  /** --only=<県> の ときに 作る マップ（field・town・dungeon・secret。ないときは field） */
  const kinds = args
    .find((arg) => arg.startsWith('--kinds='))
    ?.slice('--kinds='.length)
    .split(',') ?? ['field'];
  const selections = args.filter((arg) => arg.startsWith('--only='));
  const only = selections[0]?.slice('--only='.length);
  if (
    args.includes('--only') ||
    selections.length > 1 ||
    (only !== undefined && !PREFECTURES.some((pref) => pref.id === only))
  )
    throw new Error('Specify exactly one known prefecture with --only=<id>.');
  if (
    [townsOnly, worldMapOnly, linksOnly, decorateOnly, fieldsOnly].filter(Boolean).length > 1 ||
    ((worldMapOnly || fieldsOnly) && only)
  )
    throw new Error('Map generation modes conflict; --worldmap-only cannot select a prefecture.');
  return { force, townsOnly, worldMapOnly, linksOnly, decorateOnly, fieldsOnly, kinds, only };
}
