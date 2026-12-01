import { expect, test } from '@playwright/test';
import type Phaser from 'phaser';
import type { PixelBounds } from '../../src/rendering/monsterImageScale';

// 2026-12-02：バトルは 自分の 版の キャラデザ（手描きの 絵・うしろ姿の 主人公・bossPresence.ts の 大きさ）に もどし、
// 待機は その 絵から 作る のび ちぢみ・まばたき（rendering/battle/idleFrames.ts）に した。
// この 検査は いまこーの 完成PNG・コマ絵・身長の 大きさ を バトルで 使う 前提なので、もどす まで とめて おく
test.skip(() => true, 'バトルは自分の版のキャラデザ（手描きの絵）を使うため、完成PNG・コマ絵の検査は休止');

type Battle = Phaser.Scene & {
  enemySprite: Phaser.GameObjects.Image;
  layout: { enemy: { y: number; minBodyTop: number } };
};

const cases = [
  { id: 'kanagawa-pichirasu', heightCm: 10, target: 60 },
  { id: 'yamanashi-suzurin', heightCm: 32, target: 60 },
  { id: 'yamanashi-suzuri-tatsujin', heightCm: 120, target: 96 * 1.2 ** 0.55 },
  { id: 'yamanashi-boss-suisho-ryu', heightCm: 350, target: 96 * 3.5 ** 0.55 },
  { id: 'toyama-boss-tateyama-ou', heightCm: 580, target: 250 },
] as const;

for (const viewport of [
  { width: 960, height: 540 },
  { width: 640, height: 360 },
]) {
  test(`設定身長を視認可能な敵サイズへ圧縮する ${viewport.width}x${viewport.height}`, async ({
    page,
  }, testInfo) => {
    test.setTimeout(240_000);
    await page.setViewportSize(viewport);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    const observed: { id: string; heightCm: number; bodyHeight: number }[] = [];
    for (const expected of cases) {
      await page.goto(`/?debug=battle&enemy=${expected.id}&lv=5`);
      await page.waitForFunction(() => window.__nq?.scene.isActive('Battle'), undefined, {
        timeout: 60_000,
      });
      const body = await page.evaluate(() => {
        const battle = window.__nq.scene.getScene('Battle') as Battle;
        const sprite = battle.enemySprite;
        const bounds = sprite.getData('visibleBodyBounds') as PixelBounds;
        const targetBodyHeight = sprite.getData('targetBodyHeight') as number;
        const bodyHeightCm = sprite.getData('bodyHeightCm') as number;
        const frameHeight = sprite.height;
        const visibleTop = sprite.y + (bounds.y - sprite.originY * frameHeight) * sprite.scaleY;
        const visibleFoot =
          sprite.y + (bounds.y + bounds.height - sprite.originY * frameHeight) * sprite.scaleY;
        const canvas = window.__nq.canvas;
        const screenScale = canvas.getBoundingClientRect().width / canvas.width;
        return {
          bodyHeightCm,
          targetBodyHeight,
          renderedBodyHeight: bounds.height * sprite.scaleY,
          screenBodyHeight: bounds.height * sprite.scaleY * screenScale,
          visibleTop,
          visibleFoot,
          groundY: sprite.y,
          baseGroundY: battle.layout.enemy.y,
          minBodyTop: battle.layout.enemy.minBodyTop,
        };
      });

      expect(body.bodyHeightCm).toBe(expected.heightCm);
      expect(body.targetBodyHeight).toBeCloseTo(expected.target, 1);
      expect(body.renderedBodyHeight).toBeCloseTo(body.targetBodyHeight, 3);
      expect(body.screenBodyHeight).toBeGreaterThanOrEqual(viewport.width === 640 ? 40 : 60);
      expect(body.visibleFoot).toBeCloseTo(body.groundY, 3);
      expect(body.groundY).toBeCloseTo(
        Math.max(body.baseGroundY, body.minBodyTop + body.targetBodyHeight),
        3,
      );
      expect(body.visibleTop).toBeGreaterThanOrEqual(body.minBodyTop - 0.001);
      observed.push({ id: expected.id, heightCm: body.bodyHeightCm, bodyHeight: body.renderedBodyHeight });
    }

    for (let index = 1; index < observed.length; index += 1) {
      expect(observed[index]!.bodyHeight).toBeGreaterThanOrEqual(observed[index - 1]!.bodyHeight - 0.001);
    }
    expect(observed.find(({ id }) => id === 'yamanashi-suzuri-tatsujin')!.bodyHeight).toBeGreaterThan(
      observed.find(({ id }) => id === 'yamanashi-suzurin')!.bodyHeight * 1.7,
    );
    expect(errors).toEqual([]);
    await page.screenshot({ path: testInfo.outputPath('largest-enemy.png') });
  });
}
