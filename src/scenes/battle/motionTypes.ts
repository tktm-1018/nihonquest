/** モンスターの モチーフ（名物・特産品）の 絵を わざの 演出に 出す ときの 指定（motions.ts） */
export interface MotifFx {
  icon: string;
  big: string;
  /** icon を S の 何ばいで 出すか（16 ドットの アイコンは 1、32 ドットの 絵は 0.5） */
  iconScale: number;
  bigScale: number;
}
