/** ターン制バトルの Scene。計算は core、文字と操作は DOM、Scene は演出と進行を担当する。 */
import Phaser from 'phaser';
import { h, render } from 'preact';
import type { ContentIndex } from '../core/content/loader';
import type { Element, Monster, Skill } from '../core/content/schemas';
import { comboBonus } from '../core/battle/damage';
import { act, battleSkills, createBattle, isHeroReady, type BattleDeps } from '../core/battle/engine';
import { makeMonster } from '../core/battle/factory';
import { partyFromGameState } from '../core/battle/setup';
import type { ActionResult, BattleEvent, BattleState, Command } from '../core/battle/types';
import { applyBattleResult } from '../core/progression/battleResult';
import { evolutionStage } from '../core/progression/bag';
import { settleBattleBag, type BattleSettlement } from '../core/progression/battleSettlement';
import { withSpecialtyDrops } from '../core/progression/specialty';
import { createRng, freshSeed } from '../core/rng';
import type { GameState } from '../core/state/schema';
import { scoreBand, type QuestionQuery } from '../questions/contracts';
import { filterCandidates, MasteryStore, type QuestionBank } from '../questions/engine';
import { BattleHud } from '../ui/battle/BattleHud';
import {
  HudStore,
  type AllyView,
  type BannerKind,
  type CommandOption,
  type EnemyView,
  type ItemOption,
  type PopupView,
  type SkillOption,
  type StripPopView,
  type SubjectGaugeView,
  type SwapOption,
  type UiAction,
} from '../ui/battle/store';
import { t, tOpt } from '../ui/i18n';
import { createSpeaker } from '../ui/overlay';
import { playSfx, prepareBattleSfx } from '../ui/sfx';
import {
  BATTLE_POSE,
  battleBackSheet,
  battleSheet,
  HERO_H,
  HERO_W,
  heroKey,
  heroLook,
} from '../rendering/characters';
import { fineItemIconUrl, itemIconGrid } from '../rendering/itemIcons';
import { designedMonsterArt } from '../rendering/monsters';
import { addFineImage, addFineSheet } from '../rendering/sheet';
import { asFine, FINE } from '../rendering/battle/fine';
import { heroStrike } from './battle/heroStrike';
import { Motions, type EnemyStyle, type MotifFx } from './battle/motions';
import { backdropPads } from './battle/platforms';
import { backTexture, faceFront } from './battle/backTexture';
import { toCanvas } from '../rendering/grid';
import { motifArtGrid } from '../rendering/motifArt';
import { skillLook } from '../rendering/battle/skillLook';
import { normalizeEvents, type NarrateCtx } from './battle/narrate';
import { playBattleEvents } from './battle/eventPlayback';
import { specialtyRewardViews } from './battle/specialtyRewards';
import {
  ELEMENT_FX,
  MONSTER_SIZE,
  backdropArt,
  monsterArt,
  particleArt,
  shadowArt,
  slashSheet,
  type BackdropKind,
} from '../rendering/battle/pixelArt';
import {
  buildAllyViews,
  buildCommandOptions,
  buildEnemyView,
  buildGaugeViews,
  buildItemOptions,
  buildSkillOptions,
  buildSwapOptions,
} from './battle/hudViews';
import { battleEndEvent, type BattleEndPayload, type BattleLaunchData } from './battle/contracts';
import { battleSummary, defeatResultView, victoryResultView } from './battle/resultView';
import { questionQueryForSkill, recruitQuestionQuery } from './battle/questionQueries';
import { prepareMusubiDamaCommand } from './battle/musubiDamaFlow';
import { canRecruitByCommand, recruitGiftId } from './battle/recruitFlow';
import { runBattleQuestion } from './battle/questionFlow';
import { skillLockBanner } from './battle/skillLockPresentation';
import { BattleHudFlow } from './battle/hudFlow';
import { hasStoryCompanion } from '../core/progression/storyCompanion';
import { monsterMenuArtUrl } from '../rendering/menuArt';
import { BossAura, enemyScaleFor, enemySizeFor } from './battle/bossPresence';
import { attackStance, registerStanceSource } from './battle/stance';
import { BATTLE_SCALE as S, battleLayout, type BattleLayout, OFF_RIGHT, READY_STEP } from './battle/layout';
import { createBattleClouds, createBattleWinds, moveBattleClouds, moveBattleWinds } from './battle/clouds';
import { attachBattleBgm, finishBattleBgm } from './battle/bgm';
import {
  BAND_TEXT,
  battleSkillStillUsable,
  combatantName,
  type Intent,
  type MenuAction,
  type Phase,
} from './battle/sceneModel';
/** 2 倍の こまかさの テクスチャ（rendering/battle/fine.ts）の 表示倍率 */
const FS = S / FINE;
type Sprite = Phaser.GameObjects.Image;
export class BattleScene extends Phaser.Scene {
  private content!: ContentIndex;
  private bank!: QuestionBank;
  private gs!: GameState;
  private deps!: BattleDeps;
  private state!: BattleState;
  private opts!: BattleLaunchData;
  private mastery!: MasteryStore;
  private readonly speak = createSpeaker();
  private readonly qRng = createRng(freshSeed());

  // ↓ シーンのインスタンスは使い回されるので、1 戦ごとに init() で作り直す
  private hud = new HudStore();
  private hudFlow!: BattleHudFlow;
  private hudRoot: HTMLDivElement | null = null;
  private enemySprite!: Sprite;
  private heroSprite!: Sprite;
  private palSprite: Sprite | null = null;
  private enemySize: number = MONSTER_SIZE.normal;
  private enemyFront = 0;
  private bossAura: BossAura | null = null;
  /** 敵の絵の倍率。ボス戦だけ一回り大きく（scaleOf） */
  private enemyScale: number = S;
  private enemyDef!: Monster;
  private layout!: BattleLayout;
  private shadows = new Map<Sprite, Phaser.GameObjects.Image>();
  private clouds: Phaser.GameObjects.Image[] = [];
  private winds: Phaser.GameObjects.Image[] = [];
  private bobs = new Map<Sprite, Phaser.Tweens.Tween>();
  private perfectBySubject: Record<string, number> = {};
  private lastElement: Element = 'none';
  /** いまの 行動の モンスターの モチーフ（主人公の 行動は null）。ふつうの こうげきが 当たった ときに アイコンが とぶ */
  private lastMotif: MotifFx | null = null;
  /** 攻撃・必殺技などの 動き（battle/motions.ts） */
  private fx!: Motions;
  /** 動きを かわりばんこに するための 回数 */
  private swings = 0;
  private enemyAttacks = 0;
  /** 敵の さいごの こうげきの しかた（味方に 当たったときの しるしが かわる） */
  private lastEnemyStyle: EnemyStyle = 'claw';
  private victory: Extract<BattleEvent, { t: 'victory' }> | null = null;

  // ── ターンの 進行 ──
  private phase: Phase = 'intro';
  /** 再生を 待って いる・再生中の 演出の 数 */
  private playing = 0;
  private chain: Promise<void> = Promise.resolve();
  /** 主人公の 行動（問題・演出）を 実行中 */
  private busy = false;
  private overResolve: (() => void) | null = null;
  /** 問題を とじる（全滅したとき） */
  private abort: AbortController | null = null;
  /** 主人公が 一歩 前に 出て いるか（えらべる） */
  private stepped = false;
  private cmdCursor = 0;
  /** シーンが おわった あと（もう さわらない） */
  private stopped = false;
  /** 例外後の終了処理を一度だけ行う。 */
  private recovering = false;

  constructor() {
    super('Battle');
  }

  init(data: BattleLaunchData): void {
    // ?battleView=side / depth で ほかの 見た目と くらべられる（ふつうの 戦闘でも きく）
    const viewParam = new URLSearchParams(window.location.search).get('battleView');
    const urlView = (['side', 'depth', 'front'] as const).find((v) => v === viewParam);
    this.opts = { ...data, presentation: data.presentation ?? urlView ?? 'front' };
    this.hud = new HudStore();
    this.hudFlow = new BattleHudFlow(
      this.hud,
      (ms) => this.wait(ms),
      (ms, done) => void this.time.delayedCall(ms, done),
    );
    this.hudRoot = null;
    this.palSprite = null;
    this.shadows = new Map();
    this.clouds = [];
    this.winds = [];
    this.bobs = new Map();
    this.perfectBySubject = {};
    this.lastElement = 'none';
    this.swings = 0;
    this.enemyAttacks = 0;
    this.lastEnemyStyle = 'claw';
    this.victory = null;
    this.phase = 'intro';
    this.playing = 0;
    this.chain = Promise.resolve();
    this.busy = false;
    this.overResolve = null;
    this.abort = null;
    this.stepped = false;
    this.cmdCursor = 0;
    this.stopped = false;
    this.recovering = false;
  }

  create(): void {
    this.content = this.registry.get('content') as ContentIndex;
    this.bank = this.registry.get('bank') as QuestionBank;
    this.gs = this.registry.get('game') as GameState;
    const def = this.content?.monsters.get(this.opts.enemyId);
    if (!def || !this.gs) {
      console.error('[battle] 敵かセーブデータが見つかりません', this.opts);
      this.scene.stop();
      this.game.events.emit('battle:end', battleEndEvent(this.opts.encounterId, 'fled', 0));
      return;
    }
    this.enemyDef = def;
    const c = this.content;
    this.deps = {
      settings: c.settings,
      elements: c.elements,
      skills: c.skills,
      items: c.items,
      // モンスターは その県の特産品も落とす（合わせて settings.specialtyDropRate の確率）
      monsters: withSpecialtyDrops(c.monsters, c.areas, c.items, c.settings.specialtyDropRate),
    };
    this.mastery = new MasteryStore(this.gs.learning.mastery);
    void prepareBattleSfx(this.gs.settings.seVolume);

    const isBoss = this.opts.isBoss ?? def.isBoss;
    this.layout = battleLayout(this.opts.presentation, isBoss);
    this.state = createBattle(
      {
        ally: partyFromGameState(this.gs, c),
        enemy: makeMonster(def, this.opts.level, 'enemy'),
        seed: freshSeed(),
        isBossBattle: isBoss,
        // 開発者モードの ときだけ ボス戦でも にげられる
        canFleeBoss: this.opts.devMode ?? false,
      },
      this.deps,
    );
    if (this.opts.forceRecruitOffer) this.state.enemy.hp = 1;

    this.cameras.main.setBackgroundColor('#000000');
    this.fx = new Motions(this, (x, y, tint, texture, count, gravityY) =>
      this.burst(x, y, tint, texture, count, gravityY),
    );
    this.buildStage(isBoss);
    this.mountHud();
    // タブを ほかに して いる あいだは Phaser の フェードや タイマーが とまるので、もどったら 立て直す
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('focus', this.onVisible);
    attachBattleBgm(this, isBoss, () => this.teardown());
    void this.run().catch((e: unknown) => {
      void this.recoverFromError('進行中', e);
    });
  }

  override update(_time: number, delta: number): void {
    // 足もとのかげは、走ったり跳んだりしても地面にとどまる
    for (const [sp, sh] of this.shadows) {
      sh.x = sp.x;
      sh.setVisible(sp.active && sp.alpha > 0.05);
    }
    this.bossAura?.update(delta);
    moveBattleClouds(this.clouds, this.scale.width, delta);
    moveBattleWinds(this.winds, this.scale.width, delta);
  }

  // ───────────────────────── 舞台づくり ─────────────────────────

  private buildStage(isBoss: boolean): void {
    const ground = this.opts.ground;
    const kind: BackdropKind = isBoss
      ? 'boss'
      : this.opts.zone === 'dungeon'
        ? 'dungeon'
        : ground && ground !== 'grass'
          ? ground
          : 'field';
    const def = this.enemyDef;
    const size = enemySizeFor(def, this.content, isBoss);
    const eKey = this.monsterTexture(def, this.state.enemy.element, size, isBoss);
    this.enemySize = this.textures.get(eKey).getSourceImage().height / FINE; // じっさいの 絵の ドット数
    this.enemyScale = enemyScaleFor(this.layout, this.enemySize, isBoss);
    const pads = this.front ? backdropPads(this.layout, this.enemySize * this.enemyScale) : undefined;
    const bgKey = `bt.bg.${kind}${pads ? `.front.${pads[0]!.w}` : ''}`;
    addFineImage(this.textures, bgKey, () => backdropArt(kind, pads));
    this.add.image(0, 0, bgKey).setOrigin(0).setScale(FS).setDepth(0);
    this.clouds = createBattleClouds(this, kind);
    this.winds = createBattleWinds(this, kind);
    for (const p of ['px', 'star', 'heart'] as const)
      addFineImage(this.textures, `bt.fx.${p}`, () => particleArt(p));
    addFineSheet(this.textures, 'bt.fx.slash', slashSheet(), 32, 32);

    // 主人公が 切りかかる ときに 立つ 場所（大きな ボスほど 手前で 止まる）
    this.enemyFront = this.layout.enemy.x + Math.max(0, (this.enemySize * this.enemyScale) / 2 - 64);
    this.enemySprite = this.add
      .image(this.layout.enemy.x, this.layout.enemy.y, eKey)
      .setOrigin(0.5, 1)
      .setScale(this.enemyScale / FINE)
      // 絵は 右むき。front では 敵が 右おくに いるので 左（主人公の ほう）を むかせる
      .setFlipX(this.front)
      .setDepth(10);
    this.bossAura = isBoss ? new BossAura(this, this.enemySprite) : null;
    this.addShadow(
      this.enemySprite,
      this.layout.enemy.y,
      Math.round((this.enemySize * 0.7 * this.enemyScale) / S),
    );

    const ap = this.gs.player.appearance;
    const eq = this.gs.player.equipment;
    // モンスター RPG ふう（front）は 後ろすがた（敵の ほうを むく）、サイドビューは 左むき
    const hk = `${heroKey(ap, eq, true)}${this.front ? '.back' : ''}`;
    const look = heroLook(ap, eq);
    addFineSheet(this.textures, hk, this.front ? battleBackSheet(look) : battleSheet(look), HERO_W, HERO_H);
    this.heroSprite = this.add
      .image(this.layout.hero.x, this.layout.hero.y, hk, BATTLE_POSE.idle)
      .setOrigin(0.5, 1)
      .setScale(this.layout.hero.scale / FINE)
      .setDepth(12);
    this.addShadow(this.heroSprite, this.layout.hero.y, 12);
    this.palSprite = this.makePartnerSprite(this.layout.partner.x);
  }

  /**
   * 本番の PNG が同じキー（mon.<id>）で読み込まれていればそれを使い、無ければ仮のドット絵を作る
   * （手描きの絵 art/monsters があればそれ、無ければ属性の形で自動生成）。ボスの第 2 形態などは `<key>.p<番号>`。
   */
  private monsterTexture(def: Monster, element: Element, size: number, boss: boolean, suffix = ''): string {
    const key = `${def.spriteKey}${suffix}`;
    registerStanceSource(key, def.id, suffix);
    if (!this.textures.exists(key))
      this.textures.addCanvas(
        key,
        asFine(
          designedMonsterArt(def.id, suffix) ?? monsterArt(`${def.id}${suffix}`, { element, size, boss }),
        ),
      );
    return key;
  }

  private makePartnerSprite(x: number): Sprite | null {
    const m = this.state.ally.monsters[this.state.ally.activeMonsterIndex];
    const def = m && this.content.monsters.get(m.refId);
    if (!m || !def) return null;
    // front では 主人公と おなじく 敵の ほう（おく）を むいた うしろ姿
    const key = this.monsterTexture(def, def.element, MONSTER_SIZE.normal, false);
    const sp = this.add
      .image(x, this.layout.partner.y, this.front ? backTexture(this.textures, key, def) : key)
      .setOrigin(0.5, 1)
      .setScale(this.layout.partner.scale / FINE)
      // 絵は 右向きで 描いて いるので、右に 立つ 仲間は 左右を 反転して 敵の ほうを むかせる
      .setFlipX(!this.front)
      .setDepth(11)
      .setAlpha(m.hp > 0 ? 1 : 0.35);
    this.addShadow(sp, this.layout.partner.y, 22);
    return sp;
  }

  /** モンスター RPG ふう（front）か。敵が 右おく・味方が 左てまえ */
  private get front(): boolean {
    return this.opts.presentation === 'front';
  }

  /** 敵が 味方の ほうへ とびかかる 向き（サイドビューは 右へ、front は 左へ） */
  private get foeDir(): 1 | -1 {
    return this.front ? -1 : 1;
  }

  private addShadow(sp: Sprite, y: number, w: number): void {
    const key = `bt.shadow.${w}`;
    addFineImage(this.textures, key, () => shadowArt(w));
    this.shadows.set(sp, this.add.image(sp.x, y, key).setScale(FS).setAlpha(0.3).setDepth(5));
  }

  private destroySprite(sp: Sprite): void {
    this.bobs.get(sp)?.stop();
    this.bobs.delete(sp);
    this.shadows.get(sp)?.destroy();
    this.shadows.delete(sp);
    sp.destroy();
  }

  private startIdle(): void {
    this.tweens.add({
      targets: this.enemySprite,
      scaleY: (this.enemyScale * 0.95) / FINE,
      duration: 460,
      yoyo: true,
      repeat: -1,
      ease: 'Stepped',
      easeParams: [1],
    });
    this.idleBob(this.heroSprite, this.layout.hero.y);
    if (this.palSprite) this.idleBob(this.palSprite, this.layout.partner.y);
  }

  /** 待機中は 1 ドットだけ上下（コマ送り） */
  private idleBob(sp: Sprite, baseY: number): void {
    this.bobs.get(sp)?.stop();
    sp.y = baseY;
    this.bobs.set(
      sp,
      this.tweens.add({
        targets: sp,
        y: baseY - S,
        duration: 520,
        yoyo: true,
        repeat: -1,
        ease: 'Stepped',
        easeParams: [1],
      }),
    );
  }

  private stopBob(sp: Sprite, baseY: number): void {
    this.bobs.get(sp)?.stop();
    this.bobs.delete(sp);
    sp.y = baseY;
  }

  // ───────────────────────── HUD ─────────────────────────

  private mountHud(): void {
    const layer = document.getElementById('ui-layer');
    if (!layer) return;
    this.hudRoot = document.createElement('div');
    this.hudRoot.className = `nq-battle-root nq-battle-root-${this.opts.presentation}`;
    layer.appendChild(this.hudRoot);
    this.hud.onAction = (a) => this.onUi(a);
    render(h(BattleHud, { store: this.hud }), this.hudRoot);
  }

  private teardown(): void {
    this.stopped = true;
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('focus', this.onVisible);
    this.abort?.abort();
    this.hud.onAction = null;
    this.hudFlow.dispose();
    this.overResolve = null;
    if (this.hudRoot) {
      render(null, this.hudRoot);
      this.hudRoot.remove();
      this.hudRoot = null;
    }
  }

  private onUi(a: UiAction): void {
    if (a.t === 'command' || a.t === 'skill' || a.t === 'item' || a.t === 'swap' || a.t === 'back') {
      if (this.phase === 'command' && !this.busy) this.onMenu(a);
      return;
    }
    this.hudFlow.receive(a);
  }

  private waitFor(pred: (a: UiAction) => boolean): Promise<UiAction> {
    return this.hudFlow.waitFor(pred);
  }

  private say(text: string, mode: 'auto' | 'wait' = 'auto'): Promise<void> {
    return this.hudFlow.say(text, mode);
  }

  /** たたかいの ようす（待たない。次の 文が きたら 入れかわる） */
  private log(text: string): void {
    this.hudFlow.log(text);
  }

  private async showBanner(
    kind: BannerKind,
    text: string,
    sub?: string,
    subject?: string,
    ms = 1000,
  ): Promise<void> {
    await this.hudFlow.showBanner(kind, text, sub, subject, ms);
  }

  private popup(x: number, y: number, text: string, kind: PopupView['kind']): void {
    this.hudFlow.popup(x, y, text, kind);
  }

  /** 問題の 枠の 見出しの 帯に「-12」など */
  private stripPop(text: string, kind: StripPopView['kind']): void {
    this.hudFlow.stripPop(text, kind);
  }

  // ───────────────────────── 表示用の状態 ─────────────────────────

  private enemyView(hp = this.state.enemy.hp): EnemyView {
    return buildEnemyView(this.state, hp);
  }

  private allyViews(): AllyView[] {
    return buildAllyViews(this.state, this.gs, this.content);
  }

  /** 教科ゲージ：主人公・オトモの わざに ある 教科の ぶん */
  private gaugeViews(): SubjectGaugeView[] {
    return buildGaugeViews(this.state, this.deps, this.content, this.hud.get().gauges);
  }

  /** 演出に あわせて 教科ゲージの 1 本を 書きかえる（gain = 「+n」を 出す） */
  private patchGauge(subject: string, value: number, gain?: number): void {
    this.hud.set((s) => ({
      gauges: s.gauges.map((g) =>
        g.subject === subject
          ? { ...g, value, gain: gain ? { id: this.hudFlow.nextGainId(), amount: gain } : g.gain }
          : g,
      ),
    }));
  }

  private syncViews(): void {
    const s = this.state;
    const c = s.player.comboCount;
    this.hud.set({
      enemy: this.enemyView(),
      turn: s.outcome === 'ongoing' ? s.turn : null,
      allies: this.allyViews(),
      gauges: this.gaugeViews(),
      combo: { count: c, percent: Math.round((comboBonus(c, this.content.settings) - 1) * 100) },
    });
  }

  private patchAllyHp(id: string, delta: number): void {
    this.hud.set((s) => ({
      allies: s.allies.map((a) =>
        a.id === id ? { ...a, hp: Math.max(0, Math.min(a.maxHp, a.hp + delta)) } : a,
      ),
    }));
  }

  private patchEnemy(patch: Partial<EnemyView>): void {
    this.hud.set((s) => ({ enemy: s.enemy ? { ...s.enemy, ...patch } : s.enemy }));
  }

  /** 問題の 問い合わせ。教科の 固有スキルは プレイヤーの 学年（と ひとつ下）から。無ければ だんだん ひろげる */
  private queryFor(sk: Skill): QuestionQuery {
    return questionQueryForSkill({
      skill: sk,
      grade: this.gs.learning.grade,
      uniqueSkillIds: Object.values(this.content.settings.subjectGauge.uniqueSkills),
      hasCandidate: (query) => filterCandidates(this.bank, query).length > 0,
    });
  }

  private hasQuestion(sk: Skill): boolean {
    return filterCandidates(this.bank, this.queryFor(sk)).length > 0;
  }

  private canRecruit(): boolean {
    return canRecruitByCommand({
      state: this.state,
      enemy: this.enemyDef,
      storyCompanion: hasStoryCompanion(this.gs),
      hpThreshold: this.content.settings.recruitHpThreshold,
    });
  }

  private recruitGiftId(): string | undefined {
    return recruitGiftId(this.state, this.enemyDef);
  }

  private itemOptions(): ItemOption[] {
    return buildItemOptions(this.state, this.content);
  }

  private swapOptions(): SwapOption[] {
    return buildSwapOptions(this.state, this.deps);
  }

  /** 必殺技一覧。教科ゲージ不足や「しばり」中の選択可否も表示モデルへ反映する。 */
  private skillOptions(): SkillOption[] {
    return buildSkillOptions({
      state: this.state,
      deps: this.deps,
      queryFor: (skill) => this.queryFor(skill),
      hasQuestion: (skill) => this.hasQuestion(skill),
      nameOf: (id) => this.nameOf(id),
      preparingLabel: t('battle.preparing'),
    });
  }

  private commandOptions(): CommandOption[] {
    return buildCommandOptions({
      state: this.state,
      deps: this.deps,
      hasQuestion: (skill) => this.hasQuestion(skill),
      itemCount: this.itemOptions().length,
      canRecruit: this.canRecruit(),
    });
  }

  private nameOf(id: string): string {
    return combatantName(this.state, id);
  }

  private narrateCtx(): NarrateCtx {
    const s = this.state;
    return {
      nameOf: (id) => this.nameOf(id),
      skillName: (id) => this.content.skills.get(id)?.name ?? id,
      itemName: (id) => this.content.items.get(id)?.name ?? id,
      elementName: (el) => t(`elements.${el}`),
      subjectName: (sub) => t(`subjects.${sub}`),
      enemyName: s.enemy.name,
      isBossBattle: s.isBossBattle,
    };
  }

  // ───────────────────────── 進行 ─────────────────────────

  private async run(): Promise<void> {
    await this.intro();
    this.hud.set({ intro: false });
    if (this.state.outcome === 'ongoing') {
      this.phase = 'command';
      this.syncViews();
      this.showCommands();
      await new Promise<void>((resolve) => {
        this.overResolve = resolve;
        this.checkOver();
      });
    }
    this.phase = 'over';
    this.setStep(false);
    this.hud.set({ turn: null, menu: 'none', actorId: null });
    await this.finish();
  }

  /** 暗転からあける → 敵がちらちら光って現れ、味方は右から歩いて入ってくる */
  private async intro(): Promise<void> {
    // まえの フェードが のこって いる ことが ある（タブを ほかに して いた とき）ので、まず 消す
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(350, 0, 0, 0);
    const allies: [Sprite, number][] = [[this.heroSprite, this.layout.hero.x]];
    if (this.palSprite) allies.push([this.palSprite, this.layout.partner.x]);
    // サイドビューは 右から、front は 左から 歩いて 入って くる
    allies.forEach(
      ([sp], i) => (sp.x = this.front ? -120 - (allies.length - 1 - i) * 120 : OFF_RIGHT + i * 120),
    );
    this.enemySprite.setAlpha(0);
    await this.wait(250);
    const shimmer = async () => {
      this.enemySprite.setAlpha(1);
      for (let i = 0; i < 3; i++) {
        this.enemySprite.setTintFill(0xffffff);
        await this.wait(70);
        this.enemySprite.clearTint();
        await this.wait(70);
      }
    };
    await Promise.all([shimmer(), ...allies.map(([sp, x], i) => this.walk(sp, x, 650 + i * 150))]);
    this.startIdle();
    this.syncViews();
    const name = this.state.enemy.name;
    await this.say(t(this.state.isBossBattle ? 'battle.appearBoss' : 'battle.appear', { name }), 'wait');
  }

  /** 演出を じゅんばんに 再生する */
  private enqueue(events: BattleEvent[]): Promise<void> {
    this.playing++;
    const run = this.chain.then(() => this.play(normalizeEvents(events)));
    this.chain = run
      .catch((e: unknown) => console.error('[battle] 演出で エラー', e))
      .then(() => {
        this.playing--;
        this.afterPlay();
      });
    return this.chain;
  }

  private afterPlay(): void {
    if (this.playing > 0 || this.phase === 'over') return;
    this.syncViews();
    if (this.state.outcome !== 'ongoing') {
      this.checkOver();
      return;
    }
    if (this.phase === 'command' && !this.busy) {
      if (this.hud.get().menu === 'none') this.showCommands();
      else {
        this.refreshMenu();
        this.refreshPrompt();
      }
    }
  }

  /** ひらいて いる 窓の 中身を 今の 状態に（オトモが 入れかわった・さそえるように なった など） */
  private refreshMenu(): void {
    const cur = this.hud.get();
    const clampCursor = (n: number) => Math.max(0, Math.min(cur.cursor, n - 1));
    if (cur.menu === 'skills') {
      const skills = this.skillOptions();
      this.hud.set({ skills, cursor: clampCursor(skills.length) });
    } else if (cur.menu === 'items') {
      const items = this.itemOptions();
      this.hud.set({ items, cursor: clampCursor(items.length) });
    } else if (cur.menu === 'swap') {
      const swaps = this.swapOptions();
      this.hud.set({ swaps, cursor: clampCursor(swaps.length) });
    }
  }

  private checkOver(): void {
    if (this.state.outcome === 'ongoing' || this.playing > 0 || this.busy || this.phase === 'question')
      return;
    const resolve = this.overResolve;
    this.overResolve = null;
    resolve?.();
  }

  private canActNow(): boolean {
    return isHeroReady(this.state) && this.playing === 0 && !this.busy && this.phase === 'command';
  }

  /** コマンドの 窓を 出す（主人公の 行動の あと・もどる） */
  private showCommands(): void {
    if (this.state.outcome !== 'ongoing' || this.phase !== 'command') return;
    // 主人公が たおれて いる ターンは えらべないので、オトモ → てき だけ すすめる
    if (this.state.ally.hero.hp <= 0) {
      void this.waitTurn();
      return;
    }
    this.hud.set({ menu: 'commands', cursor: this.cmdCursor, commands: this.commandOptions() });
    this.refreshPrompt();
  }

  /** 主人公が たおれて いる ターン：コマンドを 出さずに ターンだけ すすめる */
  private async waitTurn(): Promise<void> {
    if (this.busy || this.playing > 0 || this.phase !== 'command') return;
    this.busy = true;
    this.hud.set({ menu: 'none', actorId: null });
    try {
      const { state, events } = act(this.state, { kind: 'wait' }, this.deps);
      this.state = state;
      await this.enqueue(events);
    } catch (e) {
      await this.recoverFromError('ターンの すすめかた', e);
    } finally {
      this.busy = false;
      this.showCommands();
      this.checkOver();
    }
  }

  /** 「〇〇は どうする？」（行動を 待たせて いる ときは「じゅんびちゅう…」）。演出中は ようすの 文を のこす */
  private refreshPrompt(): void {
    const s = this.state;
    if (s.outcome !== 'ongoing' || this.phase !== 'command' || this.busy) return;
    const hero = s.ally.hero;
    const ready = isHeroReady(s) && this.playing === 0;
    this.setStep(ready);
    this.hud.set({ actorId: ready ? hero.id : null, commands: this.commandOptions() });
    if (this.playing > 0) return;
    const giftId = this.recruitGiftId();
    const recruitHint = giftId
      ? t('battle.recruitGiftHint', { item: this.content.items.get(giftId)?.name ?? giftId })
      : t('battle.recruitHint');
    const text = ready
      ? t('battle.whatWillDo', { name: hero.name }) + (this.canRecruit() ? `\n${recruitHint}` : '')
      : null;
    const cur = this.hud.get().message;
    if (text && !(cur?.mode === 'prompt' && cur.text === text)) this.hudFlow.prompt(text);
  }

  /** 動ける ときは 主人公が 一歩 前に 出る（SFC の RPG のように） */
  private setStep(on: boolean): void {
    if (on === this.stepped) return;
    this.stepped = on;
    const sp = this.heroSprite;
    if (!sp?.active) return;
    this.tweens.add({
      targets: sp,
      x: on ? this.layout.hero.x - READY_STEP : this.layout.hero.x,
      duration: 120,
      ease: 'Stepped',
      easeParams: [3],
    });
  }

  private onMenu(a: MenuAction): void {
    switch (a.t) {
      case 'command':
        this.cmdCursor = this.hud.get().cursor;
        if (a.kind === 'skill') this.hud.set({ menu: 'skills', cursor: 0, skills: this.skillOptions() });
        else if (a.kind === 'item') {
          const items = this.itemOptions();
          if (items.length === 0) this.hudFlow.prompt(t('battle.noItems'));
          else this.hud.set({ menu: 'items', cursor: 0, items });
        } else if (a.kind === 'swap') {
          const swaps = this.swapOptions();
          if (!swaps.some((option) => !option.disabled)) this.hudFlow.prompt(t('battle.noPartner'));
          else this.hud.set({ menu: 'swap', cursor: 0, swaps });
        } else void this.runIntent({ kind: a.kind });
        return;
      case 'skill': {
        const entry = battleSkills(this.state, this.deps).find((b) => `${b.actorId}:${b.skill.id}` === a.key);
        if (entry) void this.runIntent({ kind: 'skill', entry });
        return;
      }
      case 'item':
        void this.runIntent({ kind: 'item', itemId: a.id });
        return;
      case 'swap':
        void this.runIntent({ kind: 'swap', index: a.index });
        return;
      case 'back':
        this.showCommands();
        return;
    }
  }

  /** 行動を 出す（ターン制：主人公の ばんなので すぐ 動く。そのあと オトモ → てき が 1 回ずつ） */
  private async runIntent(intent: Intent): Promise<void> {
    if (this.busy || this.phase !== 'command' || !this.canActNow()) return;
    this.busy = true;
    try {
      await this.execute(intent);
    } catch (e) {
      await this.recoverFromError('行動中', e);
    } finally {
      this.busy = false;
      this.showCommands();
      this.checkOver();
    }
  }

  private async execute(intent: Intent): Promise<void> {
    // 「◯◯は どうする？」を消してから行動に移る
    this.hud.set({ menu: 'none', message: null, actorId: null });
    this.setStep(false);
    await this.wait(130);
    let cmd: Command;
    switch (intent.kind) {
      case 'attack':
        cmd = { kind: 'attack' };
        break;
      case 'flee':
        cmd = { kind: 'flee' };
        break;
      case 'item': {
        const item = this.content.items.get(intent.itemId);
        if (!item?.use?.recruit) {
          cmd = { kind: 'item', itemId: intent.itemId };
          break;
        }
        const prepared = await prepareMusubiDamaCommand(
          item,
          this.state.ally.hero.skills,
          this.content.skills,
          this.gs.learning.grade,
          this.enemyDef.area,
          this.gs.settings.timeLimitScale,
          t('battle.musubiQuestionHint'),
          (query) => filterCandidates(this.bank, query).length > 0,
          (query, title, subject, hint) => this.runQuestion(query, title, subject, hint),
        );
        if (!prepared || this.state.outcome !== 'ongoing') return;
        cmd = prepared;
        break;
      }
      case 'swap':
        cmd = { kind: 'swap', monsterIndex: intent.index };
        break;
      case 'recruit': {
        const itemId = this.recruitGiftId();
        const result = itemId ? { score: 1, timeMs: 0, attempts: 0 } : await this.askRecruit();
        if (this.state.outcome !== 'ongoing') return;
        cmd = { kind: 'recruit', result, itemId };
        break;
      }
      case 'skill': {
        const { skill: sk, actorId } = intent.entry;
        await this.showBanner('skill', sk.name, t('battle.questionLead'), sk.subject, 900);
        const result = await this.askSkill(sk);
        // 問題の あいだに 決着（オトモが たおした・全滅）したら、そのまま 決着の 演出へ
        if (this.state.outcome !== 'ongoing') return;
        // 問題の あいだに オトモが たおれて いたら、その オトモの 必殺技は もう 使えない
        if (!battleSkillStillUsable(this.state, battleSkills(this.state, this.deps), intent.entry)) {
          this.log(t('battle.skillGone'));
          await this.wait(900);
          return;
        }
        const band = scoreBand(result.score);
        playSfx(band === 'perfect' ? 'combo' : band === 'miss' ? 'miss' : 'select');
        const m = this.content.settings.scoreMultipliers[band].toFixed(1);
        await this.showBanner(
          band,
          t(BAND_TEXT[band]),
          t(band === 'miss' ? 'battle.bandSubMiss' : 'battle.bandSub', { m }),
          undefined,
          900,
        );
        cmd = { kind: 'skill', skillId: sk.id, result, actorId };
        break;
      }
    }
    const { state, events } = act(this.state, cmd, this.deps);
    this.state = state;
    await this.enqueue(events);
  }

  private async play(events: BattleEvent[]): Promise<void> {
    await playBattleEvents(events, this.narrateCtx(), {
      log: (text) => this.log(text),
      say: (text, mode) => this.say(text, mode),
      wait: (ms) => this.wait(ms),
      animate: (event, next) => this.animate(event, next),
    });
  }

  // ───────────────────────── 問題 ─────────────────────────

  /**
   * 問題を出して 成績を返す。ロジックに 使うのは score だけ（docs/01 §3.3）。かかった 時間は シーンが はかる。
   * 出せる問題が無ければ score 0（行動は必ず成立する）。問題の あいだも 時間は すすむ
   */
  private async runQuestion(
    query: QuestionQuery,
    title: string,
    subject: string,
    hint: string,
  ): Promise<ActionResult> {
    this.phase = 'question';
    this.syncGame();
    try {
      return await runBattleQuestion({
        query,
        title,
        subject,
        hint,
        game: this.gs,
        content: this.content,
        bank: this.bank,
        mastery: this.mastery,
        rng: this.qRng,
        speak: this.speak,
        now: () => this.time.now,
        getGame: () => this.syncGame(),
        port: {
          show: ({ host, skillName, subject: questionSubject, hint: questionHint, abort }) => {
            this.abort = abort;
            this.hud.set({
              menu: 'none',
              message: null,
              stripPops: [],
              shake: 0,
              question: { host, skillName, subject: questionSubject, hint: questionHint },
            });
          },
          hide: () => {
            this.abort = null;
            this.hud.set({ question: null, stripPops: [] });
          },
        },
      });
    } finally {
      this.phase = 'command';
      this.syncViews();
    }
  }

  private async askSkill(sk: Skill): Promise<ActionResult> {
    const hint = t(sk.effect === 'scan' ? 'battle.scanHint' : 'battle.powerUpHint');
    const result = await this.runQuestion(this.queryFor(sk), sk.name, sk.subject, hint);
    if (result.score >= 1) this.perfectBySubject[sk.subject] = (this.perfectBySubject[sk.subject] ?? 0) + 1;
    return result;
  }

  /** なかまにさそう：主人公の わざ の教科で、敵の県にちなんだ問題を 1 問 */
  private async askRecruit(): Promise<ActionResult> {
    const sk = this.state.ally.hero.skills
      .map((id) => this.content.skills.get(id))
      .find((x): x is Skill => !!x && this.hasQuestion(x));
    if (!sk) return { score: 0, timeMs: 0, attempts: 0 };
    return this.runQuestion(
      recruitQuestionQuery(sk, this.enemyDef.area),
      t('cmd.recruit'),
      sk.subject,
      t('battle.recruitQuestionHint'),
    );
  }

  // ───────────────────────── 演出 ─────────────────────────

  private spriteOf(id: string): Sprite | null {
    const s = this.state;
    if (id === s.enemy.id) return this.enemySprite;
    if (id === s.ally.hero.id) return this.heroSprite;
    return this.palSprite;
  }

  private anchorOf(id: string): { x: number; y: number } {
    const sp = this.spriteOf(id) ?? this.heroSprite;
    return { x: sp.x, y: sp.y - sp.displayHeight * 0.6 };
  }

  private async animate(e: BattleEvent, next?: BattleEvent): Promise<void> {
    const s = this.state;
    switch (e.t) {
      case 'act': {
        // この 行動を うける キャラクター（act の あとに つづく ダメージ・回復・まもりの あいて）
        const targetId =
          next && (next.t === 'damage' || next.t === 'heal' || next.t === 'buff') ? next.targetId : undefined;
        const sp = this.spriteOf(e.actorId);
        const sk = e.skillId ? this.content.skills.get(e.skillId) : undefined;
        const actorEl = e.side === 'enemy' ? s.enemy.element : this.allyElement(e.actorId);
        this.lastElement = sk?.element ?? actorEl;
        // 主人公の ターン（auto で ない 味方の 行動）は、オトモの わざを えらんでも 主人公から うつ
        const heroTurn = e.side === 'ally' && !e.auto;
        const def = heroTurn ? undefined : this.monsterDefOf(e.actorId);
        this.lastMotif = def ? this.motifFx(def) : null;
        if (!sp) return;
        // モンスターの こうげき・わざは、かまえの 絵（<id>.atk）で 少し ためてから
        const unstance =
          !heroTurn && (e.command === 'attack' || e.command === 'skill')
            ? await attackStance(this, sp)
            : null;
        if (e.command === 'defend') {
          playSfx('buff');
          void this.fx.guardRing(this.anchorOf(e.actorId), 0x80c6ff);
          await this.flash(sp, 0x80c6ff, 2);
        } else if (e.command === 'skill') {
          await this.skillMotion(
            heroTurn ? s.ally.hero.id : e.actorId,
            e.side === 'enemy',
            heroTurn ? this.heroSprite : sp,
            sk?.gauge ?? 1,
            targetId,
            sk,
            this.tierOf(def),
            this.lastMotif,
          );
        } else if (e.command === 'scan') {
          playSfx('scan');
          const a = this.anchorOf(s.enemy.id);
          this.burst(a.x, a.y, 0xc8f4ff, 'bt.fx.star', 10, 0);
          await this.wait(350);
        } else if (e.command === 'attack') {
          if (e.side === 'enemy') await this.enemyAttack(sp, targetId);
          else if (sp === this.heroSprite) await this.heroAttack();
          else await this.partnerTackle(sp, def);
        }
        unstance?.();
        return;
      }
      case 'damage': {
        // かいしん・クリティカル（問題が かんぺき）は 大きく
        const big = e.critical || e.scoreBand === 'perfect';
        const target = e.side === 'enemy' ? this.enemySprite : this.spriteOf(e.targetId);
        const a = e.side === 'enemy' ? this.anchorOf(s.enemy.id) : this.anchorOf(e.targetId);
        if (e.side === 'enemy') {
          playSfx(big ? 'crit' : 'hit');
          this.burst(a.x, a.y, ELEMENT_FX[this.lastElement], big ? 'bt.fx.star' : 'bt.fx.px', big ? 18 : 14);
          this.fx.hit(a, this.lastElement, big);
          if (this.lastMotif) this.fx.motifPop(a, this.lastMotif);
          // かいしんは ふつうの こうげきより すこし だけ はでに（小さく ゆれる）
          if (big) this.cameras.main.shake(120, 0.006);
          this.popup(a.x, a.y, String(e.amount), big ? 'crit' : 'damage');
          this.patchEnemy({ hp: Math.max(0, (this.hud.get().enemy?.hp ?? 0) - e.amount) });
          await Promise.all([
            this.flash(this.enemySprite, 0xffffff, 2),
            this.shake(this.enemySprite, big ? 16 : 10),
          ]);
        } else {
          playSfx('hurt');
          this.cameras.main.shake(180, 0.008);
          this.fx.enemyHit(a, this.lastEnemyStyle, s.enemy.element);
          if (this.lastMotif) this.fx.motifPop(a, this.lastMotif);
          this.popup(a.x, a.y, String(e.amount), 'hurt');
          this.patchAllyHp(e.targetId, -e.amount);
          if (target) {
            const hero = target === this.heroSprite;
            if (hero) target.setFrame(BATTLE_POSE.hurt);
            await Promise.all([this.blink(target), this.knock(target, 12)]);
            if (hero && s.ally.hero.hp > 0) target.setFrame(BATTLE_POSE.idle);
          }
        }
        await this.wait(big ? 300 : 220);
        return;
      }
      case 'heal': {
        playSfx('heal');
        const a = this.anchorOf(e.targetId);
        this.burst(a.x, a.y + 30, 0x8fe36f, 'bt.fx.star', 12, -160);
        this.fx.healRing(a, 0x8fe36f);
        this.popup(a.x, a.y, `+${e.amount}`, 'heal');
        if (e.side === 'enemy')
          this.patchEnemy({ hp: Math.min(s.enemy.stats.hp, (this.hud.get().enemy?.hp ?? 0) + e.amount) });
        else this.patchAllyHp(e.targetId, e.amount);
        await this.wait(500);
        return;
      }
      case 'buff': {
        playSfx(e.mult >= 1 ? 'buff' : 'miss');
        const sp = e.side === 'enemy' ? this.enemySprite : this.spriteOf(e.targetId);
        const a = e.side === 'enemy' ? this.anchorOf(s.enemy.id) : this.anchorOf(e.targetId);
        this.burst(a.x, a.y, e.mult >= 1 ? 0x80c6ff : 0xa28be6, 'bt.fx.px', 10, e.mult >= 1 ? -200 : 200);
        if (e.mult >= 1) void this.fx.guardRing(a, 0x80c6ff);
        if (e.side === 'enemy') this.patchEnemy({ defMult: e.mult });
        if (sp) await this.flash(sp, e.mult >= 1 ? 0x80c6ff : 0xa28be6, 1);
        return;
      }
      case 'status': {
        // 敵の うごきが おそく なった：青い 光の わと きらめき
        playSfx('scan');
        const a = this.anchorOf(s.enemy.id);
        this.burst(a.x, a.y, 0x80c6ff, 'bt.fx.star', 12, 60);
        void this.fx.guardRing(a, 0x80c6ff);
        await this.flash(this.enemySprite, 0x80c6ff, 2);
        return;
      }
      case 'weaknessRevealed': {
        playSfx('scan');
        this.patchEnemy({ weaknessRevealed: true, weakness: e.element });
        await this.flash(this.enemySprite, ELEMENT_FX[e.element], 3);
        return;
      }
      case 'scanFailed':
      case 'gaugeShort':
        playSfx('miss');
        await this.wait(200);
        return;
      case 'turnStart':
        this.hud.set({ turn: e.turn });
        return;
      case 'skipTurn': {
        // 休んで いて 動けない：ちいさく ゆれて 青く 光る
        playSfx('miss');
        void this.fx.guardRing(this.anchorOf(e.targetId), 0x80c6ff);
        await this.shake(this.enemySprite, 6);
        return;
      }
      case 'combo':
        playSfx('combo');
        await this.showBanner(
          'combo',
          t('battle.comboBanner', { n: e.count }),
          t('battle.comboPower', { p: Math.round((e.bonus - 1) * 100) }),
          undefined,
          800,
        );
        return;
      case 'gaugeCharge':
        playSfx(e.unlocked.length > 0 || e.value >= e.max ? 'combo' : 'select');
        this.patchGauge(e.subject, e.value, e.amount);
        await this.wait(150);
        return;
      case 'gaugeUse':
        playSfx('buff');
        this.patchGauge(e.subject, e.value);
        return;
      case 'skillLock': {
        playSfx(e.remain > 0 ? 'buff' : 'select');
        const lockBanner = skillLockBanner(e.remain, t);
        await this.showBanner('skill', lockBanner.title, lockBanner.detail, 'kokugo', 800);
        return;
      }
      case 'itemUsed':
        playSfx('select');
        return;
      case 'recruitGift':
        playSfx('select');
        return;
      case 'swap': {
        // 今の相棒は右へさがり、次の相棒が右から出てくる
        const old = this.palSprite;
        if (old) {
          await this.walk(old, OFF_RIGHT, 300);
          this.destroySprite(old);
        }
        this.palSprite = this.makePartnerSprite(OFF_RIGHT);
        this.syncViews();
        if (this.palSprite) {
          await this.walk(this.palSprite, this.layout.partner.x, 360);
          this.idleBob(this.palSprite, this.layout.partner.y);
        }
        return;
      }
      case 'recruitAttempt': {
        const a = this.anchorOf(s.enemy.id);
        this.burst(a.x, a.y, 0xff8fb1, 'bt.fx.heart', 10, -80);
        playSfx(e.success ? 'recruit' : 'miss');
        if (!e.success) await this.shake(this.enemySprite, 8);
        await this.wait(400);
        return;
      }
      case 'recruited': {
        const a = this.anchorOf(s.enemy.id);
        this.burst(a.x, a.y, 0xff8fb1, 'bt.fx.heart', 18, -120);
        await this.tweenP({
          targets: this.enemySprite,
          y: this.layout.enemy.y - 26,
          duration: 160,
          yoyo: true,
          repeat: 1,
        });
        return;
      }
      case 'fleeAttempt': {
        if (!e.success) {
          playSfx('miss');
          await this.shake(this.heroSprite, 6);
          return;
        }
        // うしろを向いて、右へ走ってにげる
        playSfx('run');
        // front は 後ろすがたの まま 左（画面の 外）へ
        if (!this.front) {
          this.heroSprite.setFlipX(true);
          this.palSprite?.setFlipX(false);
        }
        const out = [this.heroSprite, this.palSprite].filter((x): x is Sprite => !!x);
        await Promise.all(out.map((sp) => this.walk(sp, sp.x + (this.front ? -520 : 420), 450)));
        return;
      }
      case 'ko': {
        playSfx('ko');
        if (e.side === 'enemy') {
          // 白くなって、ちりになって消える
          const sp = this.enemySprite;
          this.tweens.killTweensOf(sp);
          sp.setTintFill(0xffffff);
          const a = this.anchorOf(s.enemy.id);
          this.burst(a.x, a.y + 20, 0xd2d7e2, 'bt.fx.px', 36, -140);
          await this.tweenP({
            targets: sp,
            scaleY: 0,
            alpha: 0,
            duration: 700,
            ease: 'Stepped',
            easeParams: [7],
          });
        } else {
          const sp = this.spriteOf(e.targetId);
          if (!sp) return;
          const hero = sp === this.heroSprite;
          this.stopBob(sp, hero ? this.layout.hero.y : this.layout.partner.y);
          if (hero) sp.setFrame(BATTLE_POSE.hurt);
          sp.setTint(0x6b6f80);
          await this.tweenP({ targets: sp, alpha: hero ? 0.7 : 0.3, y: sp.y + 2 * S, duration: 320 });
        }
        return;
      }
      case 'bossPhase': {
        playSfx('crit');
        this.cameras.main.flash(420, 229, 72, 77);
        this.cameras.main.shake(420, 0.014);
        await this.shake(this.enemySprite, 14);
        const key = this.monsterTexture(
          this.enemyDef,
          s.enemy.element,
          this.enemySize,
          true,
          `.p${e.phaseIndex}`,
        );
        this.enemySprite.setTexture(key);
        this.patchEnemy({ element: s.enemy.element });
        await this.flash(this.enemySprite, 0xffffff, 2);
        return;
      }
      case 'bossEnrage':
        playSfx('crit');
        this.cameras.main.flash(360, 255, 58, 26);
        this.cameras.main.shake(520, 0.016);
        this.bossAura?.enrage();
        await this.flash(this.enemySprite, 0xff3a1a, 3);
        return;
      case 'victory':
        this.victory = e;
        return;
      case 'defeat':
        finishBattleBgm('defeat');
        this.cameras.main.fadeOut(900, 0, 0, 0);
        await this.wait(900);
        return;
      case 'fled':
        return;
    }
  }

  /** 主人公の「たたかう」：5 しゅるいを じゅんばんに（横切り → ジャンプ切り → 二連切り → つき → 回転切り。heroStrike.ts） */
  private heroAttack(): Promise<void> {
    const sp = this.heroSprite;
    const home = this.layout.hero;
    const at = { x: this.layout.enemy.x, y: this.layout.enemy.y - (this.enemySize * this.enemyScale) / 2 };
    const tint = ELEMENT_FX[this.lastElement];
    return heroStrike(
      {
        front: this.front,
        sprite: sp,
        home,
        enemyFront: this.enemyFront,
        walk: (x, ms) => this.walk(sp, x, ms),
        hopTo: (x, h, ms) => this.fx.hopTo(sp, x, home.y, h * S, ms),
        tween: (cfg) => this.tweenP(cfg),
        stopBob: () => this.stopBob(sp, home.y),
        slash: async (flipX, flipY) => {
          const fx = this.add
            .sprite(at.x, at.y, 'bt.fx.slash', 0)
            .setScale(FS)
            .setDepth(25)
            .setFlipX(flipX)
            .setFlipY(flipY)
            .setTint(tint);
          for (let f = 0; f < 3; f++) {
            fx.setFrame(f);
            await this.wait(60);
          }
          fx.destroy();
        },
        swing: (kind) => this.fx.swing(kind, at, tint),
        sfx: () => playSfx('slash'),
        later: (ms, fn) => void this.time.delayedCall(ms, fn),
        settle: () => {
          sp.setFrame(BATTLE_POSE.idle);
          if (this.state.ally.hero.hp > 0) this.idleBob(sp, home.y);
        },
      },
      this.swings++ % 5,
    );
  }

  /** 味方の 属性（仲間モンスターなら その属性、主人公は むぞくせい）。エフェクトの 色と かけらに 使う */
  private allyElement(id: string): Element {
    return this.state.ally.monsters.find((m) => m.id === id)?.element ?? 'none';
  }

  /** 仲間の「たたかう」：その 仲間だけの こうげき（signatureMoves）か、ぴょんと はねて たいあたり（もどるのは ダメージと 同時） */
  private async partnerTackle(sp: Sprite, def?: Monster): Promise<void> {
    this.stopBob(sp, this.layout.partner.y);
    if (await this.fx.sig.tryPlay(def?.id, sp, this.anchorOf(this.state.enemy.id), this.lastMotif))
      return this.idleBob(sp, this.layout.partner.y);
    // front は 敵の ほうへ 少し とびだして もどる（右おくの 敵までは 行かない）
    const reach = this.front ? this.layout.partner.x + 120 : this.enemyFront + 200;
    await this.fx.hopTo(sp, reach, this.layout.partner.y, 16 * S, 260);
    void this.fx.hopTo(sp, this.layout.partner.x, this.layout.partner.y, 8 * S, 260).then(() => {
      if (sp.active) this.idleBob(sp, this.layout.partner.y);
    });
  }

  /** 敵の「こうげき」：白く 光って、その 敵だけの こうげき（signatureMoves）か ひっかく→たいあたり→かみつく（ボスは 2 回に 1 回 ドシン） */
  private async enemyAttack(sp: Sprite, targetId?: string): Promise<void> {
    await this.flash(sp, 0xffffff, 2);
    const to = this.anchorOf(targetId ?? this.state.ally.hero.id);
    const style = await this.fx.sig.tryPlay(this.enemyDef.id, sp, to, this.lastMotif);
    if (style) return void (this.lastEnemyStyle = style);
    const k = this.enemyAttacks++;
    if (this.state.isBossBattle && k % 2 === 1) {
      this.lastEnemyStyle = 'quake';
      await this.fx.stomp(sp, 40 * S * this.foeDir, this.layout.enemy.y);
    } else if (k % 3 === 1) {
      this.lastEnemyStyle = 'bash';
      await this.fx.dash(sp, 30 * S * this.foeDir);
    } else {
      this.lastEnemyStyle = k % 3 === 2 ? 'bite' : 'claw';
      await this.lunge(sp, this.foeDir);
    }
  }

  /** 行動した モンスターの データ（敵・仲間。主人公は undefined） */
  private monsterDefOf(actorId: string): Monster | undefined {
    if (actorId === this.state.enemy.id) return this.enemyDef;
    const m = this.state.ally.monsters.find((x) => x.id === actorId);
    return m ? this.content.monsters.get(m.refId) : undefined;
  }

  /**
   * 演出の はでさ：主人公・ボス＝3。モンスターは しんか前＝1、とちゅう＝2、さいごの すがた（しんかした あと もう しんかしない）＝3。
   * しんかしない モンスターは 1（のら モンスター）
   */
  private tierOf(def: Monster | undefined): number {
    if (!def || def.isBoss) return 3;
    const stage = evolutionStage(def.id, this.content.monsters);
    if (stage >= 2 && !def.evolution) return 3;
    return Math.min(3, stage);
  }

  /** モンスターの モチーフの 絵：名産の どうぐの アイコン（16）と 名所の 絵（32）。どちらかが あれば つかう */
  private motifFx(def: Monster): MotifFx | null {
    const motif = this.content.areas.get(def.area)?.motifs.find((m) => m.id === def.motifId);
    if (!motif) return null;
    const tag = `${def.area}-${def.motifId}`;
    const item = this.content.items.get(tag);
    const iconKey = `bt.motif.icon.${tag}`;
    const bigKey = `bt.motif.big.${tag}`;
    if (item) addFineImage(this.textures, iconKey, () => toCanvas(itemIconGrid(item)));
    const scene = motifArtGrid(def.area, motif);
    if (scene) addFineImage(this.textures, bigKey, () => toCanvas(scene));
    const icon = item ? iconKey : scene ? bigKey : null;
    const big = scene ? bigKey : icon;
    if (!icon || !big) return null;
    return { icon, big, iconScale: item ? 1 : 0.5, bigScale: scene ? 1 : 2 };
  }

  /**
   * 必殺技：光って ためる（味方は その場で ジャンプ、敵は とびかかる）→ 属性ごとの 動きが あいて（targetId）へ。
   * 自分への 回復・まもり（targetId が 自分）は あいてへ とばさず、自分に 光を あつめるだけ
   */
  private async skillMotion(
    actorId: string,
    enemySide: boolean,
    sp: Sprite,
    stars: number,
    targetId?: string,
    sk?: Skill,
    tier = 3,
    motif: MotifFx | null = null,
  ): Promise<void> {
    const hero = sp === this.heroSprite;
    // 技の タイプ・教科・単元の 見た目（とぶ 字・きめ）。こうげき・よわらせる だけ 画面を くらくして あいてへ とばす
    const look = sk ? skillLook(sk, tOpt) : null;
    const attack = !look || look.kind === 'attack' || look.kind === 'weaken';
    // はでさ：しんか前の モンスター（tier 1）は ぶたい なし・字の 演出 なし、1 かい しんか（tier 2）は うすい ぶたい
    const mid = tier >= 2;
    const full = tier >= 3;
    const baseY = hero ? this.layout.hero.y : this.layout.partner.y;
    const from = this.anchorOf(actorId);
    const toId = targetId ?? (enemySide ? this.state.ally.hero.id : this.state.enemy.id);
    const self = toId === actorId || !attack;
    const to = this.anchorOf(toId);
    const tint = ELEMENT_FX[this.lastElement];
    if (hero) sp.setFrame(BATTLE_POSE.attack);
    if (enemySide) this.lastEnemyStyle = 'skill';
    // 必殺技の ぶたい：画面が くらく なって 集中線（自分への 回復・まもりは しない）
    const stage = self || !mid ? null : await this.fx.stageIn(from, this.lastElement, sp, !full);
    this.burst(from.x, from.y, tint, 'bt.fx.star', (mid ? 8 : 4) + Math.min(stars, tier) * 4, -120);
    // ため：属性の かけらが あつまって 光る
    const charge = Promise.all([
      this.fx.charge(from, this.lastElement, Math.min(stars, tier)),
      look && mid ? this.fx.subjectCharge(from, look) : undefined,
    ]);
    if (enemySide) {
      await Promise.all([this.flash(sp, tint, 2), charge]);
      if (!self) await this.lunge(sp, this.foeDir);
    } else {
      this.stopBob(sp, baseY);
      await Promise.all([this.flash(sp, tint, 2), this.fx.hop(sp, baseY), charge]);
    }
    if (self)
      // まもり・かいふく・しらべる：あいて（自分・仲間・敵）に 光の わと 字の 演出
      await Promise.all([
        this.fx.guardRing(to, tint),
        look && mid ? this.fx.subjectStream(from, to, look) : undefined,
      ]);
    else {
      // 技が とぶ ときは あいても 見えるように くらさを うすく → 当たったら きめ（属性 ＋ 教科）
      await stage?.dim(0.3);
      await Promise.all([
        this.fx.skill(this.lastElement, from, to, stars, tier),
        look && mid ? this.fx.subjectStream(from, to, look) : undefined,
        // モンスターの モチーフ（ねぶたなら ねぶたの 山車）が とんで いく
        motif ? this.fx.motifStrike(from, to, motif, tier) : undefined,
      ]);
      await Promise.all([
        this.fx.finisher(to, this.lastElement, stars, tier),
        look && full ? this.fx.subjectFinish(to, look) : undefined,
      ]);
      await stage?.end();
    }
    if (hero) sp.setFrame(BATTLE_POSE.idle);
    if (!enemySide && sp.active && (!hero || this.state.ally.hero.hp > 0)) this.idleBob(sp, baseY);
  }

  /** 歩く（主人公は右足・左足のコマ、モンスターはぴょこぴょこ跳ねる） */
  private async walk(sp: Sprite, x: number, ms: number): Promise<void> {
    const hero = sp === this.heroSprite;
    const baseY = hero ? this.layout.hero.y : this.layout.partner.y;
    this.stopBob(sp, baseY);
    let k = 0;
    const timer = this.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        k++;
        if (hero) sp.setFrame(k % 2 ? BATTLE_POSE.stepA : BATTLE_POSE.stepB);
        else sp.y = baseY - (k % 2) * 2 * S;
      },
    });
    await this.tweenP({ targets: sp, x, duration: ms });
    timer.remove();
    if (hero) sp.setFrame(BATTLE_POSE.idle);
    sp.y = baseY;
  }

  /** とびかかる（dir = 1 右へ / -1 左へ） */
  private lunge(sp: Sprite, dir: 1 | -1): Promise<void> {
    return this.tweenP({
      targets: sp,
      x: sp.x + 48 * dir,
      y: sp.y - 12,
      duration: 90,
      yoyo: true,
      ease: 'Quad.easeOut',
    });
  }

  /** ダメージで少し後ろへはじかれる（味方は右へ） */
  private knock(sp: Sprite, dx: number): Promise<void> {
    return this.tweenP({
      targets: sp,
      x: sp.x + dx,
      duration: 70,
      yoyo: true,
      ease: 'Stepped',
      easeParams: [2],
    });
  }

  private async flash(sp: Sprite, color: number, times: number): Promise<void> {
    for (let i = 0; i < times; i++) {
      sp.setTintFill(color);
      await this.wait(60);
      sp.clearTint();
      await this.wait(60);
    }
  }

  /** 左右に揺れて、だんだん小さく */
  private async shake(sp: Sprite, amp: number): Promise<void> {
    const x0 = sp.x;
    for (const k of [1, -1, 0.7, -0.7, 0.4, -0.4, 0]) {
      sp.x = x0 + amp * k;
      await this.wait(42);
    }
  }

  private async blink(sp: Sprite): Promise<void> {
    for (let i = 0; i < 4; i++) {
      sp.setAlpha(0.2);
      await this.wait(55);
      sp.setAlpha(1);
      await this.wait(55);
    }
  }

  private burst(x: number, y: number, tint: number, texture: string, count: number, gravityY = 220): void {
    const em = this.add
      .particles(x, y, texture, {
        speed: { min: 70, max: 240 },
        angle: { min: 0, max: 360 },
        scale: { start: 3 / FINE, end: 0.6 / FINE },
        lifespan: 600,
        tint,
        gravityY,
        emitting: false,
      })
      .setDepth(20);
    em.explode(count);
    this.time.delayedCall(1000, () => em.destroy());
  }

  private tweenP(cfg: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
    return new Promise((resolve) => this.tweens.add({ ...cfg, onComplete: () => resolve() }));
  }

  /**
   * ミリ秒 まつ。タブを ほかに して いる あいだは Scene の タイマーが とまるので、
   * もどって きても とまったままの ときのために window の タイマーでも 見はる（黒い まま 進まなく ならないように）。
   * 見えて いない あいだは 先に すすめない（もどったら つづきから）
   */
  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      let done = false;
      let guard = 0;
      const finish = () => {
        if (done || this.stopped) return;
        done = true;
        window.clearTimeout(guard);
        ev.remove();
        resolve();
      };
      const arm = () => {
        guard = window.setTimeout(
          () => (document.visibilityState === 'visible' ? finish() : arm()),
          ms + 400,
        );
      };
      const ev = this.time.delayedCall(ms, finish);
      arm();
    });
  }

  /** タブに もどった とき：とちゅうで とまった フェードイン（黒い まく）だけを 消す（わざとの 暗転は のこす） */
  private readonly onVisible = (): void => {
    if (this.stopped || document.visibilityState !== 'visible') return;
    const cam = this.cameras?.main;
    const fade = cam?.fadeEffect;
    if (fade?.isRunning && !fade.direction) cam.resetFX();
  };

  /** 勝ったとき：主人公はばんざいして 2 回ジャンプ、相棒も こちらを ふりむいて ぴょんぴょん */
  private async victoryPose(): Promise<void> {
    const hero = this.heroSprite;
    this.stopBob(hero, this.layout.hero.y);
    hero.setFrame(BATTLE_POSE.victory);
    const pal = this.palSprite?.active && this.palSprite.alpha > 0.5 ? this.palSprite : null;
    if (pal) this.stopBob(faceFront(pal), this.layout.partner.y);
    for (let i = 0; i < 2; i++)
      await Promise.all([
        this.tweenP({
          targets: hero,
          y: this.layout.hero.y - 6 * S,
          duration: 140,
          yoyo: true,
          ease: 'Quad.easeOut',
        }),
        pal
          ? this.tweenP({
              targets: pal,
              y: this.layout.partner.y - 4 * S,
              duration: 140,
              yoyo: true,
              ease: 'Quad.easeOut',
            })
          : Promise.resolve(),
      ]);
  }

  // ───────────────────────── 終了 ─────────────────────────

  /** 途中まで進んだ状態で操作へ戻さず、安全にフィールドへ退避する。 */
  private async recoverFromError(context: string, error: unknown): Promise<void> {
    console.error(`[battle] ${context}で エラー`, error);
    if (this.recovering || this.stopped) return;
    this.recovering = true;
    this.phase = 'over';
    this.busy = true;
    this.abort?.abort();
    this.hud.set({ result: null, message: null, menu: 'none', question: null, turn: null });
    try {
      await this.leave('fled', 0);
    } catch (leaveError) {
      console.error('[battle] エラーから戻れませんでした', leaveError);
      if (!this.stopped) {
        this.scene.stop();
        this.game.events.emit('battle:end', battleEndEvent(this.opts.encounterId, 'fled', 0));
      }
    }
  }

  private async finish(): Promise<void> {
    this.syncGame();
    const s = this.state;
    const v = this.opts.forceRecruitOffer
      ? this.victory && { ...this.victory, recruitOffer: true }
      : this.gs.party.owned.length === 0 && this.victory
        ? { ...this.victory, recruitOffer: false }
        : this.victory;
    const summary = battleSummary(s, v, this.perfectBySubject);
    const outcome = summary.outcome;
    finishBattleBgm(outcome);

    if (outcome === 'victory') {
      await this.victoryPose();
      // 特産品を落としたら、名前の帯 → 「とくさんひん『〇〇』を てに いれた！」→ 特産品の説明（宝箱の特産品と同じ説明）
      for (const reward of specialtyRewardViews(this.syncGame(), summary.drops, this.content)) {
        playSfx('discover');
        await this.showBanner('skill', reward.name, t('field.specialtyFound'), undefined, 1300);
        await this.say(t('battle.specialtyGet', { item: reward.name }), 'wait');
        await this.say(reward.blurb, 'wait');
        if (reward.powerText) await this.say(reward.powerText, 'wait');
        if (reward.completeText) await this.say(reward.completeText, 'wait');
      }
      const result = victoryResultView(
        summary,
        v,
        s.enemy.name,
        this.syncGame(),
        this.content,
        fineItemIconUrl,
        monsterMenuArtUrl(this.enemyDef, true),
        this.opts.forceRecruitOffer,
      );
      this.hud.set({
        menu: 'none',
        message: null,
        cursor: 0,
        result: { ...result, recruitName: undefined, recruitArt: undefined },
      });
      await this.waitFor((x) => x.t === 'resultClose');
      if (result.recruitName) {
        playSfx('discover');
        this.hud.set({ cursor: 0, result: { ...result, recruitPhase: true } });
        const a = await this.waitFor((x) => x.t === 'recruitAnswer');
        summary.recruitAccepted = a.t === 'recruitAnswer' && a.yes;
        if (summary.recruitAccepted) {
          playSfx('recruit');
          this.hud.set({ result: null });
          await this.say(t('battle.recruitSuccess', { name: s.enemy.name }), 'wait');
        }
      }
    } else if (outcome === 'defeat') {
      const { goldLost } = applyBattleResult(this.syncGame(), summary, this.content.settings);
      this.hud.set({
        menu: 'none',
        message: null,
        result: defeatResultView(goldLost),
      });
      await this.waitFor((x) => x.t === 'resultClose');
    }

    const previous = this.syncGame();
    const applied = applyBattleResult(previous, summary, this.content.settings);
    const settled = settleBattleBag(previous, applied, this.content);
    this.gs = settled.state;
    this.registry.set('game', settled.state);
    await this.announceSettlement(settled);
    await this.leave(outcome, applied.goldLost);
  }

  /** バトル後の成長と、仲間のバッグ格納・預かりを知らせる。 */
  private async announceSettlement(settled: BattleSettlement): Promise<void> {
    const say = async (text: string) => {
      this.hud.set({ result: null });
      await this.say(text, 'wait');
    };
    if (settled.level.after > settled.level.before) {
      playSfx('discover');
      await say(t('battle.levelUp', { name: settled.state.player.name, lv: settled.level.after }));
      if (settled.level.bagGrew) await say(t('battle.bagGrew', { n: settled.level.bagCapacity }));
    }
    for (const levelUp of settled.monsterLevelUps) {
      const owned = settled.state.party.owned.find((monster) => monster.uid === levelUp.uid);
      const name = owned
        ? (this.content.monsters.get(owned.monsterId)?.name ?? owned.monsterId)
        : levelUp.uid;
      await say(t('battle.monsterLevelUp', { name, lv: levelUp.after }));
    }
    if (settled.recruitStored) await say(t('battle.recruitStored', { name: this.state.enemy.name }));
  }

  /** 長い戦闘中にタイマーなどが更新した最新の GameState を取り込む。 */
  private syncGame(): GameState {
    this.gs = (this.registry.get('game') as GameState | undefined) ?? this.gs;
    return this.gs;
  }

  private async leave(outcome: BattleEndPayload['outcome'], goldLost: number): Promise<void> {
    this.hud.set({ result: null, message: null, menu: 'none', question: null, turn: null });
    this.cameras.main.fadeOut(280, 0, 0, 0);
    await this.wait(300);
    this.scene.stop();
    this.game.events.emit('battle:end', battleEndEvent(this.opts.encounterId, outcome, goldLost));
  }
}
