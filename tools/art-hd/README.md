# 高解像度モンスターの絵（Python）

`src/rendering/monsters/aomoriHd.ts` の元になる絵です。64×64（中ボス 80、県ボス・ラスボス 96）のドット絵を NQ-48 の色だけで文字の地図に書き出します。

## いまの絵：ChatGPT のキャラ画像 → ドット絵

1. ChatGPT にキャラ画像を作ってもらう（白背景・全身・自然な斜め向きのポーズ。モチーフは Claude Doc「青森キャラ モチーフ設計書」）。
2. 元画像（約 440px の PNG）をプロジェクトファイル `aomori/gpt-src/<名前>.png` に置く。
3. ドット絵にしてゲームのデータへ書き出す。

```bash
python3 tools/art-hd/gpt_build.py iwate   # /mnt/project-files/<県>/gpt-src/ の 元画像 → tools/art-hd/gpt/<id>.png（輪郭なし）
python3 tools/art-hd/gpt_export.py iwate  # gpt/*.png → src/rendering/monsters/<県>Hd.ts（index.ts に <県>_HD を 足す）
npx prettier --write src/rendering/monsters/aomoriHd.ts
```

- `topixel.py`：背景を消す → マスごとの最頻色 → k-means で 13 色にまとめて NQ-48 へ → 小さなノイズ取り → 暗いふちを ink に。1 枚だけ試すときは `python3 tools/art-hd/topixel.py 元.png 出力.png 64`（`出力_x6.png` が確認用）。
- 新しい県は `gpt_build.py` の D（元画像名・大きさ・使わない色）と SIZE（S/M/L）に 足す。岩手からは こげ茶の 細い 線も ink に のこす（dark_lum=42）。
- しぶきが 多くて ノイズが 出る 絵は OPTS で blur、輪っかの 内がわの 白い 背景は OPTS の holes（元画像の 座標）で ぬく。
- 色がうまく合わないキャラは `gpt_build.py` の表で「使わない色」を指定する（例：ブナタイジュは灰色の幹がベージュにならないよう beige などを外す）。
- 外周の ink は designGrid が付けるので、ゲーム用の PNG は輪郭なしで書き出す。

## 前の絵：図形で描いたもの

`export.py` と `gA.py`〜`gE.py`・`ringo64.py` は、だ円や多角形で描いた最初の版です（いまは使っていません）。

```bash
OUT=/tmp/art-hd python3 tools/art-hd/export.py png  # 確認用の PNG
```

Pillow が必要です。
