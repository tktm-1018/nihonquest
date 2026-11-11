/**
 * ボスが ダメージを うけた あとの 変化（actionResolver.ts から よぶ）。
 *   - いかり：ボス戦で HP が 半分 いかに なると、オーラを まとって こうげきが 少し あがる（1 回だけ）
 */
import type { BattleActionRef, BattleEvent, BattleState } from './types';

/** この HP 割合 いかで いかる */
export const ENRAGE_HP_RATIO = 0.5;
/** いかった あとの こうげき（文系・理系）の 倍率 */
export const ENRAGE_ATK_MULT = 1.2;

/** ボス戦の いかり：HP が 半分 いかで 1 回だけ。こうげきを ENRAGE_ATK_MULT 倍に する */
export function checkEnrage(s: BattleState, ev: BattleEvent[], action: BattleActionRef): void {
  const enemy = s.enemy;
  if (!s.isBossBattle || enemy.enraged || enemy.hp <= 0) return;
  if (enemy.hp > enemy.stats.hp * ENRAGE_HP_RATIO) return;
  enemy.enraged = true;
  enemy.stats = {
    ...enemy.stats,
    scienceAtk: Math.ceil(enemy.stats.scienceAtk * ENRAGE_ATK_MULT),
    humanitiesAtk: Math.ceil(enemy.stats.humanitiesAtk * ENRAGE_ATK_MULT),
  };
  ev.push({ t: 'bossEnrage', ...action });
}
