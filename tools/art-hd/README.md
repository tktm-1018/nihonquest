# 高解像度モンスターの絵（Python）

`src/rendering/monsters/aomoriHd.ts` の元になる絵です。図形（だ円・多角形）で 64×64（中ボス 80、県ボス・ラスボス 96）のドット絵を描き、NQ-48 の色だけで文字の地図に書き出します。

```bash
NOOUTLINE=1 python3 tools/art-hd/export.py ts   # aomoriHd.ts を作り直す（外周の ink は designGrid が付ける）
OUT=/tmp/art-hd python3 tools/art-hd/export.py png  # 確認用の PNG
npx prettier --write src/rendering/monsters/aomoriHd.ts
```

Pillow が必要です。モチーフの調査と形のポイントは Claude Doc「青森キャラ モチーフ設計書」にあります。
