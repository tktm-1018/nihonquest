import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { groundOfTile } from '../../src/core/world/ground';
import { AOMORI_FIRST_WILD_COUNTER } from '../../src/core/progression/battleTutorial';
import { completeNewGameSetup } from './newGame';

type Arrow = 'ArrowRight' | 'ArrowUp' | 'ArrowLeft' | 'ArrowDown';
type Tile = readonly [number, number];

interface MapObject {
  name: string;
  type: string;
  x: number;
  y: number;
  properties?: { name: string; value: unknown }[];
}

/** 青森の フィールドの はじまりの 場所と、最初の ぬし（ねぶた）の 場所・となりの マス（マップの データから もとめる） */
function aomoriFirstBoss(): { spawn: Tile; boss: Tile; side: Tile; key: Arrow; bossRegion: string } {
  const map = JSON.parse(readFileSync(new URL('../../maps/aomori-field.json', import.meta.url), 'utf8')) as {
    width: number;
    tilewidth: number;
    properties: { name: string; value: unknown }[];
    layers: { name: string; data?: number[]; objects?: MapObject[] }[];
  };
  const area = JSON.parse(
    readFileSync(new URL('../../content/prefectures/aomori.json', import.meta.url), 'utf8'),
  ) as { regions: { id: string; boss?: unknown }[] };
  const objects = map.layers.find((layer) => layer.name === 'objects')?.objects ?? [];
  const background = map.layers.find((layer) => layer.name === 'background')?.data ?? [];
  const collision = map.layers.find((layer) => layer.name === 'collision')?.data ?? [];
  const regions = JSON.parse(String(map.properties.find((p) => p.name === 'regions')?.value)) as {
    ids: string[];
    rows: string[];
  };
  const tileOf = (object: MapObject): Tile => [
    Math.floor(object.x / map.tilewidth),
    Math.floor(object.y / map.tilewidth),
  ];
  const regionAt = ([x, y]: Tile) => regions.ids[(regions.rows[y]?.charCodeAt(x) ?? 0) - 97];
  const occupied = new Set(objects.map((object) => tileOf(object).join(',')));
  const spawnObject = objects.find((object) => object.type === 'spawn' && object.name === 'spawn');
  const bossRegion = area.regions.find((region) => region.boss)?.id;
  const bossObject = objects.find(
    (object) =>
      object.type === 'regionBoss' &&
      object.properties?.find((p) => p.name === 'region')?.value === bossRegion,
  );
  if (!spawnObject || !bossRegion || !bossObject)
    throw new Error('aomori-field に spawn か 最初の ぬしが ありません');
  const boss = tileOf(bossObject);
  const steps: { dx: number; dy: number; key: Arrow }[] = [
    { dx: 0, dy: 1, key: 'ArrowUp' },
    { dx: -1, dy: 0, key: 'ArrowRight' },
    { dx: 1, dy: 0, key: 'ArrowLeft' },
    { dx: 0, dy: -1, key: 'ArrowDown' },
  ];
  for (const { dx, dy, key } of steps) {
    const side: Tile = [boss[0] + dx, boss[1] + dy];
    const index = side[1] * map.width + side[0];
    if (
      regionAt(side) === bossRegion &&
      collision[index] !== 3 &&
      groundOfTile(background[index]) !== null &&
      !occupied.has(side.join(','))
    )
      return { spawn: tileOf(spawnObject), boss, side, key, bossRegion };
  }
  throw new Error(`${bossObject.name} に 同じ エリアから となりあえません`);
}

async function pulseDirection(page: Page, key: Arrow): Promise<void> {
  await page.evaluate(async (arrow) => {
    const canvas = document.querySelector<HTMLCanvasElement>('canvas[data-player-tile]');
    if (!canvas) throw new Error('フィールドの canvas が見つかりません');
    const before = canvas.dataset.playerTile;
    const direction = ({ ArrowRight: 'right', ArrowUp: 'up', ArrowLeft: 'left', ArrowDown: 'down' } as const)[
      arrow
    ];
    const field = window.__nq.scene.getScene('Overworld') as unknown as {
      fieldInput: { setTouchDirection(direction: 'right' | 'up' | 'left' | 'down' | null): void };
      playerLocomotion: { phase: string };
      events: { on(event: string, fn: () => void): void; off(event: string, fn: () => void): void };
    };
    await new Promise<void>((resolve) => {
      let timeout = 0;
      // 歩きはじめた フレームで はなす（おしつづけると マスの さかいで つづけて 歩く）
      const release = () => {
        if (field.playerLocomotion.phase === 'stepping') field.fieldInput.setTouchDirection(null);
      };
      field.events.on('postupdate', release);
      const finish = () => {
        observer.disconnect();
        window.clearTimeout(timeout);
        field.events.off('postupdate', release);
        field.fieldInput.setTouchDirection(null);
        resolve();
      };
      const observer = new MutationObserver(() => {
        const decision = canvas.dataset.lastMovement;
        if (canvas.dataset.playerTile !== before || (decision && decision !== 'move')) finish();
      });
      observer.observe(canvas, {
        attributes: true,
        attributeFilter: ['data-last-movement', 'data-player-tile'],
      });
      timeout = window.setTimeout(finish, 1_000);
      field.fieldInput.setTouchDirection(direction);
    });
  }, key);
}

async function walk(
  page: Page,
  key: Arrow,
  tiles: number,
  expected: 'move' | 'regionBoss' = 'move',
): Promise<void> {
  for (let tile = 0; tile < tiles; tile += 1) {
    const player = page.locator('canvas[data-player-tile]');
    const before = await player.getAttribute('data-player-tile');
    let decision: string | null = null;
    let moved = false;
    let sawExpected = false;
    for (let attempt = 0; attempt < 10 && !(sawExpected && (expected !== 'move' || moved)); attempt += 1) {
      await player.evaluate((canvas) => delete (canvas as HTMLElement).dataset.lastMovement);
      await pulseDirection(page, key);
      decision = await player.getAttribute('data-last-movement');
      moved = (await player.getAttribute('data-player-tile')) !== before;
      // つづけて 歩く ときは 1 歩 おわった フレームで つぎの 判定が 入る（行きどまりなら blocked に かわる）ので、
      // move は 実際に 1 マス 動いた ことで みる
      // ぬしの ほうを 向いて いない ときは 1 回めで 向きが かわるだけ。会話が 出るまで おす
      sawExpected ||=
        expected === 'move'
          ? decision === expected || moved
          : decision === expected && (await page.locator('.nq-dlg').isVisible());
    }
    expect(sawExpected, `移動判定 ${expected}（${before} から ${key}）`).toBe(true);
    if (expected === 'move') expect(moved, `${before} から ${key} で実際に移動する`).toBe(true);
  }
}

async function markIntroductionDone(page: Page): Promise<void> {
  await page.evaluate(async (firstWild) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('nihonquest');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction('saves', 'readwrite');
      const store = transaction.objectStore('saves');
      const request = store.get('save:1');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const state = request.result;
        state.player.name = 'ハル';
        state.progress.counters['story.prologue'] = 1;
        state.progress.counters['story.hero-identity'] = 1;
        // 青森の 最初の 戦い（道の ない 所を 歩くと はじまる）は すませて おく
        state.progress.counters[firstWild] = 2;
        delete state.progress.counters['tutorial.battle-basics.pending'];
        if (!state.progress.eventsDone.includes('tutorial.battle-basics'))
          state.progress.eventsDone.push('tutorial.battle-basics');
        state.updatedAt = Date.now();
        store.put(state, 'save:1');
      };
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  }, AOMORI_FIRST_WILD_COUNTER);
}

test('青森の最初のぬしは開始地点から離れた奥地にいて、ボス影で待ち構える', async ({ page }) => {
  test.setTimeout(90_000);
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));

  await page.goto('/?dev');
  await expect(page.getByRole('menuitem', { name: /はじめから/ })).toBeVisible({ timeout: 30_000 });
  await page.getByRole('menuitem', { name: /はじめから/ }).click();
  await page.getByRole('button', { name: /スロット 1/ }).click();
  await completeNewGameSetup(page);
  await expect(page.getByRole('button', { name: 'メニュー' })).toBeVisible({ timeout: 30_000 });
  await page.reload();
  await expect(page.getByRole('menuitem', { name: 'つづきから' })).toBeEnabled({ timeout: 30_000 });
  await markIntroductionDone(page);
  await page.getByRole('menuitem', { name: 'つづきから' }).click();
  await page.getByRole('button', { name: /スロット 1/ }).click();
  await expect(page.getByRole('button', { name: 'メニュー' })).toBeVisible({ timeout: 30_000 });

  // 通常状態のボス配置を確認するため、説明を閉じてランダム戦闘の乱数判定だけを止める。
  const dialogue = page.locator('.nq-dlg');
  for (let step = 0; step < 12 && (await dialogue.isVisible()); step += 1) {
    await dialogue.click();
    await page.waitForTimeout(100);
  }
  await expect(dialogue).toHaveCount(0);
  await page.evaluate(() => {
    const game = (
      window as unknown as {
        __nq: { scene: { getScene(key: string): unknown } };
      }
    ).__nq;
    const field = game.scene.getScene('Overworld') as { rng: { chance: () => boolean } };
    field.rng.chance = () => false;
  });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const game = (
            window as unknown as {
              __nq: { scene: { getScene(key: string): unknown } };
            }
          ).__nq;
          return (game.scene.getScene('Overworld') as { busy: boolean }).busy;
        }),
      { timeout: 10_000 },
    )
    .toBe(false);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());

  const layout = aomoriFirstBoss();
  const player = page.locator('canvas[data-player-tile]');
  await expect(player).toHaveAttribute('data-player-tile', layout.spawn.join(','));
  // はじまりは 県庁所在地（青森市）の 町。最初の ぬしは 町の 外の 奥地に いる
  const regionOfPlayer = () =>
    page.evaluate(
      () =>
        (window.__nq.scene.getScene('Overworld') as unknown as { currentRegion: string | null })
          .currentRegion,
    );
  expect(await regionOfPlayer()).toBe('aomori-capital');
  expect(
    Math.abs(layout.boss[0] - layout.spawn[0]) + Math.abs(layout.boss[1] - layout.spawn[1]),
  ).toBeGreaterThanOrEqual(30);

  // ぬしの となりから 1 歩 ふみこむ
  await page.evaluate(
    (spawnTile) =>
      new Promise<void>((resolve) => {
        const field = window.__nq.scene.getScene('Overworld') as unknown as {
          events: { once(event: string, fn: () => void): void };
          scene: { restart(data: unknown): void };
        };
        field.events.once('create', () => resolve());
        field.scene.restart({ mapKey: 'aomori-field', spawnTile, exactSpawn: true });
      }),
    layout.side,
  );
  await expect(player).toHaveAttribute('data-player-tile', layout.side.join(','), { timeout: 30_000 });
  expect(await regionOfPlayer()).toBe(layout.bossRegion);
  await page.evaluate(() => {
    (window.__nq.scene.getScene('Overworld') as unknown as { rng: { chance: () => boolean } }).rng.chance =
      () => false;
    (document.activeElement as HTMLElement | null)?.blur();
  });

  await page.screenshot({ path: 'test-results/aomori-remote-boss.png' });
  await walk(page, layout.key, 1, 'regionBoss');
  await expect(page.locator('.nq-dlg')).toContainText('ねぶたまつりエリアの ぬし');
  for (
    let step = 0;
    step < 3 && !(await page.getByRole('menuitem', { name: 'はい' }).isVisible());
    step += 1
  ) {
    await page.locator('.nq-dlg').click();
    await page.waitForTimeout(100);
  }
  await expect(page.getByRole('menuitem', { name: 'はい' })).toBeVisible();
  expect(errors).toEqual([]);
});
