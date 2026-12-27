"""できあがった 64×64 の 絵に 目を 描きなおす（soft_outline の あと、最後に かける）。

座標は できあがった 絵の マス目 そのまま（拡大・ずらし なし）。
書き方は map ブロックだけ:
  map x0,y0
  <行の 文字列>   1 文字 = 1 マス。' ' は そのまま、'.' は 透明、それ以外は KEY の 色
  end
色数が 15 を こえると テストで 落ちるので、なるべく その絵に もう ある 色を つかう。
"""
from PIL import Image

KEY = {'I': 'ink', 'W': 'white', 'Y': 'yellow', 'G': 'gold', 'R': 'red', 'e': 'berry', 'B': 'blush',
       'S': 'sprout', 'g': 'green', 'L': 'leaf', 'C': 'ice', 'c': 'cloud', 'b': 'blue', 'k': 'bark', 'O': 'ochre', 'A': 'apricot', 's': 'sky'}

EYES = {
    # ヒメマッス：黒目が まわりの 線と つながって 黒い かたまりに なっていた → 下半分を 赤く
    'aomori-himemassu': """
map 38,33
 eeeeee
 RRRRRR
  RRRR
end
""",
    # マグロード：金の ふちの 大きな 目が 黒く つぶれていた
    'aomori-magurodo': """
map 38,21
   IIIII
  IGGGGGI
 IGGIIIGGI
IGGIWWIIGGI
IGIIWWIIIGI
IGIIIIIIIGI
IGIIIIIIIGI
IGGIIIIIGGI
 IGGIIIGGI
  IGGGGGI
   IIIII
end
""",
    # クロマグロード：きいろい つり目が 消えていた
    'aomori-kuro-magurodo': """
map 50,41
II
 III
 IWYYI
  IIII
end
""",
    # おいらせコケジン：目の 中が こけと 同じ 黄緑で 見えなかった → 白目と 黒目
    'aomori-oirase-kokejin': """
map 31,24
WIW
WIW
end
map 40,24
WIWI
WIWI
end
""",
    # ミヤギガキング：真珠色の 目が 白っぽく とけて 見えなかった → 白目と 黒目を はっきり
    'ibaraki-aozora-hime': """
map 36,17
 III
IWbbI
IbbbI
IbbbI
 III
end
""",
    'fukushima-hakutou-oh': """
map 25,20
kkWWWWWWWWWkk
WkkWWWWWWWkkW
WWkkkWWWkkkWW
WkssIkWkIsskW
WkssIkWkIsskW
WWkkkWWWkkkWW
WWWWWkkkWWWWW
end
""",
    'fukushima-tomoshibin': """
map 25,32
kkkkk
Wkbbk
 Wkk
end
map 33,31
WWWWWWW
Wkkkkk
WkbbkWW
WWkkWWW
WWWWWW
WWWWWW
end
""",
    'saitama-negi-boya': """
map 31,31
II
WI
II
II
end
map 36,30
II
WI
II
II
end
""",
    'saitama-negi-lancer': """
map 32,26
IIII
IWgI
IggI
 II
end
map 38,26
III
WgI
ggI
II
end
""",
    'gunma-kinuhane-hime': """
map 33,21
WG
GG
end
map 41,21
WG
GG
end
""",
    'tochigi-go-bellmoo': """
map 33,17
III
IIIIIII
IWWWIIW
IWWWIIW
 IIIIII
end
map 42,17
    III
IIIIIII
WIIWWWI
WIIWWWI
WWWWWWI
end
""",
    'yamagata-tawarappi': """
map 31,28
 kk
kWkk
kkkk
 kk
end
map 39,28
 kk
kWkk
kkkk
 kk
end
""",
    'miyagi-miyagi-gaking': """
map 25,26
 kkkk
kWWIIk
kWWIWk
kWWIIk
 kkkk
end
map 35,26
 kkkk
kWWIIk
kWWIWk
kWWIIk
 kkkk
end
""",
    # マゲワッパン：輪っかの 目が にじんで 読めなかった → 黄土色の 輪と こげ茶の 黒目
    'akita-magewappan': """
map 21,38
AAAAAAA
AAOOOAA
AOWkkOA
AOkkkOA
AOkkkOA
AAOOOAA
AAAAAAA
end
map 34,38
AAAAAAA
AAOOOAA
AOWkkOA
AOkkkOA
AOkkkOA
AAOOOAA
AAAAAAA
end
""",
}


def apply(key, im, PAL):
    spec = EYES.get(key)
    if not spec:
        return im
    im = im.copy()
    px = im.load()
    lines = spec.strip('\n').split('\n')
    i = 0
    while i < len(lines):
        ln = lines[i]
        if ln.startswith('map '):
            x0, y0 = map(int, ln[4:].split(','))
            i += 1
            dy = 0
            while lines[i].strip() != 'end':
                for dx, ch in enumerate(lines[i]):
                    if ch == ' ':
                        continue
                    x, y = x0 + dx, y0 + dy
                    if 0 <= x < im.width and 0 <= y < im.height:
                        px[x, y] = (0, 0, 0, 0) if ch == '.' else PAL[KEY[ch]] + (255,)
                dy += 1
                i += 1
        i += 1
    return im
