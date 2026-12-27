import { designedMonsterContentHeight, designedMonsterRes } from '../../rendering/monsters';

/**
 * 高解像度の絵（res: 2 など）の 大きさと 倍率。画面での 大きさが ふつうの 絵と ほぼ 同じに なる 整数倍に する
 * （1 ドットの 大きさが そろうよう 小数の 倍率は 使わない）。ボスは 上の 窓に かからない 倍率まで 下げる。
 * ふつうの 絵（res 1）は そのまま 返す。
 */
export function hdEnemyScale(
  id: string,
  size: number,
  scale: number,
  isBoss: boolean,
  bossMaxHeight: number,
): [size: number, scale: number] {
  const res = designedMonsterRes(id);
  if (res <= 1) return [size, scale];
  let k = Math.max(1, Math.round(scale / res));
  const h = designedMonsterContentHeight(id);
  while (isBoss && k > 1 && h * k > bossMaxHeight) k--;
  return [size * res, k];
}

/** なかまの 絵の 倍率。高解像度の 絵は 1/res に して 大きさを そろえる */
export function hdPartnerScale(id: string, scale: number): number {
  return Math.max(1, Math.floor(scale / designedMonsterRes(id)));
}
