import type Phaser from 'phaser';
import { cameraScrollForPoint, type CameraBounds, type CameraPoint } from './fieldCameraMath';

/**
 * カメラの 拡大。タイルは 1 マス 32 ドット（2 倍で 1 ドットが 画面の 1 ドット）。
 * 2026-12-01「表示が 広すぎて 主人公が 小さい」と 言われ 2.4 倍（3 倍より 広く、2 倍より せまく）
 */
export const FIELD_CAMERA_ZOOM = 2.4;

export interface FieldCameraController {
  followPlayer(target: Phaser.GameObjects.Components.Transform): void;
  focusAt(point: CameraPoint, durationMs: number): Promise<void>;
  returnToPlayer(durationMs: number): Promise<void>;
  resetForMap(): void;
  destroy(): void;
}

interface CameraTask {
  resolve: () => void;
}

/** Owns field-camera scroll without touching fade, flash, or other visual effects. */
export class PhaserFieldCameraController implements FieldCameraController {
  private player: Phaser.GameObjects.Components.Transform | null = null;
  private following = false;
  private task: CameraTask | null = null;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly getBounds: () => CameraBounds,
    private readonly camera = scene.cameras.main,
  ) {
    scene.events.on('postupdate', this.updateFollow);
    scene.events.once('shutdown', this.onShutdown);
  }

  followPlayer(target: Phaser.GameObjects.Components.Transform): void {
    if (this.destroyed) return;
    this.player = target;
    this.cancelTask();
    this.startFollow();
  }

  focusAt(point: CameraPoint, durationMs: number): Promise<void> {
    return this.moveTo({ ...point }, durationMs, false);
  }

  returnToPlayer(durationMs: number): Promise<void> {
    if (!this.player) {
      this.cancelTask();
      return Promise.resolve();
    }
    return this.moveTo({ x: this.player.x, y: this.player.y }, durationMs, true);
  }

  resetForMap(): void {
    if (this.destroyed) return;
    this.cancelTask();
    this.following = false;
    this.camera.stopFollow();
    const bounds = this.getBounds();
    this.camera.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    this.camera.setZoom(FIELD_CAMERA_ZOOM);
    this.camera.setRotation(0);
    // Phaser の roundPixels は スクロールを ワールドの 1 ドットに 切りすてる（拡大が 整数で ない ときは 描画にも きかない）。
    // 拡大 2.4 倍では オフに して、cameraScrollForPoint が 画面の 1 ドットに そろえる
    this.camera.setRoundPixels(Number.isInteger(FIELD_CAMERA_ZOOM));
    if (this.player) this.startFollow();
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancelTask();
    this.following = false;
    this.camera.stopFollow();
    this.player = null;
    this.scene.events.off('postupdate', this.updateFollow);
    this.scene.events.off('shutdown', this.onShutdown);
  }

  private moveTo(point: CameraPoint, durationMs: number, resumeFollow: boolean): Promise<void> {
    if (this.destroyed) return Promise.resolve();
    this.cancelTask();
    this.following = false;
    this.camera.stopFollow();
    if (durationMs <= 0) {
      this.snapTo(resumeFollow && this.player ? this.player : point);
      if (resumeFollow) this.startFollow();
      return Promise.resolve();
    }
    return new Promise((resolve) => {
      const task = { resolve };
      this.task = task;
      this.camera.pan(point.x, point.y, durationMs, 'Linear', true, (_camera, progress) => {
        if (progress < 1 || this.task !== task) return;
        this.task = null;
        this.snapTo(resumeFollow && this.player ? this.player : point);
        if (resumeFollow) this.startFollow();
        resolve();
      });
    });
  }

  private startFollow(): void {
    if (!this.player) return;
    this.following = true;
    this.snapTo(this.player);
  }

  private readonly updateFollow = (): void => {
    if (!this.following || !this.player || this.destroyed) return;
    const target = cameraScrollForPoint(
      this.player,
      { width: this.camera.width, height: this.camera.height, zoom: this.camera.zoom },
      this.getBounds(),
    );
    this.camera.setScroll(target.x, target.y);
  };

  private snapTo(point: CameraPoint): void {
    const scroll = cameraScrollForPoint(
      point,
      { width: this.camera.width, height: this.camera.height, zoom: this.camera.zoom },
      this.getBounds(),
    );
    this.camera.setScroll(scroll.x, scroll.y);
  }

  private cancelTask(): void {
    const task = this.task;
    if (!task) return;
    this.task = null;
    this.camera.panEffect.reset();
    task.resolve();
  }

  private readonly onShutdown = (): void => this.destroy();
}

export function attachFieldCamera(
  scene: Phaser.Scene,
  player: Phaser.GameObjects.Components.Transform,
  map: Pick<Phaser.Tilemaps.Tilemap, 'width' | 'height'>,
): FieldCameraController {
  // マップの 広さは 16 ドットの マス（タイルの 絵は こまかいので widthInPixels は つかわない）。
  // 画面より 小さい マップ（建物の 中）は 画面の まん中に
  const controller = new PhaserFieldCameraController(scene, () => {
    const [mw, mh] = [map.width * 16, map.height * 16];
    const camera = scene.cameras.main;
    const [bw, bh] = [
      Math.max(mw, camera.width / FIELD_CAMERA_ZOOM),
      Math.max(mh, camera.height / FIELD_CAMERA_ZOOM),
    ];
    return { x: (mw - bw) / 2, y: (mh - bh) / 2, width: bw, height: bh };
  });
  controller.resetForMap();
  controller.followPlayer(player);
  return controller;
}
