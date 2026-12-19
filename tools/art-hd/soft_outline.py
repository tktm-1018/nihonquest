"""ふつうの キャラ（64×64）の 外側の 輪郭を うすく する（2026-12-19 Tom「輪郭が 濃すぎる」）。

まっ黒（ink）の 外周線を、となりの 色を 暗く した 色に かえる（ドット絵の「セルアウト」）。
ChatGPT の 絵で 外周線が 無い ところは、外側に 1 ドット その 暗い 色を 足す。
ゲーム側の designGrid は outline: false の 絵には ink の 外周を 足さない。
目・口などの 内側の 黒い 線は そのまま。
"""
import numpy as np
from PIL import Image
from topixel import PAL

INK = tuple(PAL['ink'])
MAX_COLORS = 15
_KEYS = list(PAL)
_P = np.array([PAL[k] for k in _KEYS], float)


def _lab(c):
    c = np.asarray(c, float) / 255
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ M.T / np.array([0.9505, 1, 1.089])
    f = np.where(xyz > 0.008856, np.cbrt(xyz), 7.787 * xyz + 16 / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], -1)


_PL = _lab(_P)


def dark_of(rgb, f=0.33):
    """その 色を 暗く した、いちばん 近い NQ-48 の 色"""
    t = _lab(np.array(rgb, float) * f)
    return tuple(int(v) for v in _P[((_PL - t) ** 2).sum(1).argmin()])


N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))


def apply(im):
    a = np.array(im.convert('RGBA'))
    H, W = a.shape[:2]
    al = a[..., 3] > 0
    ink = al & (a[..., :3] == INK).all(-1)
    out = a.copy()

    def inside(y, x): return 0 <= y < H and 0 <= x < W

    def touches_empty(y, x): return any(not inside(y + dy, x + dx) or not al[y + dy, x + dx] for dy, dx in N4)

    def near_fill(y, x):
        for r in range(1, 4):
            for yy in range(y - r, y + r + 1):
                for xx in range(x - r, x + r + 1):
                    if inside(yy, xx) and al[yy, xx] and not ink[yy, xx]:
                        return tuple(a[yy, xx, :3])
        return None

    for y in range(H):
        for x in range(W):
            if not al[y, x] or not touches_empty(y, x):
                continue
            if ink[y, x]:
                c = near_fill(y, x)
                if c is not None:
                    out[y, x, :3] = dark_of(c)
            else:
                # 外周線が 無い ところ：外側に 1 ドット 足す（キャンバスの ふちには 置かない）
                d = dark_of(a[y, x, :3])
                for dy, dx in N4:
                    yy, xx = y + dy, x + dx
                    if 1 <= yy < H - 1 and 1 <= xx < W - 1 and not al[yy, xx]:
                        out[yy, xx] = d + (255,)
    # 色数の 上限（ボス以外 15）を こえたら、少ない 色から 近い 色へ まとめる
    flat = out[out[..., 3] > 0][:, :3]
    cols, cnt = np.unique(flat, axis=0, return_counts=True)
    while len(cols) > MAX_COLORS:
        i = cnt.argmin()
        rest = np.delete(cols, i, 0)
        j = ((_lab(rest.astype(float)) - _lab(cols[i].astype(float))) ** 2).sum(1).argmin()
        m = (out[..., :3] == cols[i]).all(-1) & (out[..., 3] > 0)
        out[m, :3] = rest[j]
        flat = out[out[..., 3] > 0][:, :3]
        cols, cnt = np.unique(flat, axis=0, return_counts=True)
    # 足もとを キャンバスの 下端に そろえる（撃破の 演出は 下端を 足もととして つぶす）。
    # 下端の 行は designGrid が ink に する（外周規格）ので、足の 裏だけは 黒い 線に なる。
    rows = np.nonzero((out[..., 3] > 0).any(1))[0]
    if len(rows) and rows[-1] < H - 1:
        d = H - 1 - rows[-1]
        out = np.concatenate([np.zeros((d, W, 4), out.dtype), out[:H - d]], 0)
    return Image.fromarray(out)
