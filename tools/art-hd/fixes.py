"""変換後の 手なおし（目・口・輪郭を 見やすく）。

書き方（1 行 1 命令）:
  <色> x,y x,y ...        その マスを <色> に（色は NQ-48 の 名前、 '.' は 透明）
  <色> x0-x1,y            横に ならべて 塗る
  <色> x,y0-y1            縦に ならべて 塗る
  rect <色> x0,y0,x1,y1   四角を 塗る（両はし ふくむ）
  map <行0> <文字列>…     ではなく、map ブロック（下）を つかうと 絵で 書ける

map ブロック:
  map x0,y0
  <行の 文字列>            1 文字 = 1 マス。' ' は そのまま、'.' は 透明、それ以外は KEY の 色
  end
"""
from PIL import Image

KEY = {'I': 'ink', 'W': 'white', 'A': 'aqua', 'P': 'apricot', 'R': 'red', 'B': 'blush',
       'V': 'vermilion', 'G': 'gold', 'Y': 'yellow', 'K': 'bark', 'S': 'sky', 'C': 'ice',
       'p': 'paper', 'c': 'cream', 'a': 'amber', 't': 'tan', 'n': 'sand', 'o': 'orange', 'g': 'leaf',
       'f': 'forest', 'N': 'navy', 'U': 'blue', 'Z': 'azure', 'E': 'gray', 'X': 'silver', 'k': 'skinLight',
       'm': 'skinMid', 'r': 'brick', 'b': 'brown', 'l': 'lavender', 'T': 'teal', 'M': 'mint', 'O': 'ochre'}

FIXES = {
    # 神楽火：白い まが玉の 目に 黒目を 入れ、しっぽを とって 目と わかるように
    'iwate-kagurabi': """
map 26,30
WWWW
WIIW
VWWV
VVVV
VVV
end
map 35,29
WWW
WIIW
VWIW
VVVV
end
""",
    # ハチマンタイタン：顔の まわりの ごちゃごちゃを けして、つり目と 口を 描きなおす
    'iwate-hachimantaitan': """
rect white 22,17,39,23
map 23,18
  II        II
  IIII    IIII
  IAAI    IAAI
   II      II
 P    I  I    P
       II
end
""",
    # はごろもうどん：線だらけの 顔を あけて、みどりの 目と 口を 描く
    'akita-hagoromo-udon': """
rect paper 30,14,39,19
map 30,15
 II   II
 Ig   gI
B       B
    II
end
""",
    # きりたんぽ鍋：まるい めがね目と 大きな 口
    'akita-kiritanpo-nabe': """
rect paper 24,21,37,28
map 24,21
 IIII  IIII
IWWWWIIWWWWI
IWWIIWWWIIWI
IWWIIWWWIIWI
 IIII  IIII
B  IIIIIIII  B
   IRRBBRRI
    IIIIII
end
""",
    # 白灯王：つり眉と 青い 目、にやり口
    'fukushima-hakutou-oh': """
rect white 22,20,41,26
map 23,20
II              II
 III          III
  IIII      IIII
  IWSI      ISWI
  ISSI      ISSI
   II    II  II
          II
end
""",
    # ジュヒョン：黒い 仮面に 光る 2つの 目
    'yamagata-midboss-juhyon': """
map 32,22
  IIIIIIIIIIII
 IIIIIIIIIIIIII
 IICWWIIIIWWCII
 IIICCIIIICCIII
  IIIIIIIIIIII
end
""",
    # ジュヒョウノカミ：雪に うもれた 顔に 太い まゆと 青く 光る 目
    'yamagata-boss-juhyo-no-kami': """
rect white 43,24,59,31
map 43,25
 II           II
  IIII     IIII
   IIII   IIII
   IZSI   ISZI
   ISSI   ISSI
    II     II
end
""",
    # 羽黒大天狗：赤い 顔・白い まゆ・黄色い 目・長い 鼻
    'yamagata-haguro-daitengu': """
rect red 25,16,38,22
map 25,16
 WWWWW  WWWWW
  IIII  IIII
  IYYI  IYYI
  IIYI  IYII
end
map 31,20
IRRRRRRRRRRI
 IrrrrrrrrI
end
map 25,22
 WWWWWWWWWWWW
end
""",

    # きぬはね姫：顔の 線を 整理して、こはく色の 目と 小さな 口
    'gunma-kinuhane-hime': """
rect paper 36,17,43,24
map 36,20
 II  II
 Ia  aI
B      B
   IRI
end
""",
    # ネギランサー：つり眉と みどりの 目、あけた 口
    'saitama-negi-lancer': """
rect paper 28,23,37,30
map 28,25
II     II
 IIg gII
  Ig gI

  IIRII
   III
end
""",
    # あおぞら姫：顔の 線を 整理して、青い 大きな 目と わらった 口
    'ibaraki-aozora-hime': """
rect paper 27,19,37,24
map 27,20
 III   III
 IWU   IWU
 IUZ   IUZ
B         B
    IRI
end
""",
    # スワッピ：目に ハイライト
    'fukushima-swappi': """
white 33,23
""",
    # たわらっぴ：こまり眉・点の 目・へにゃっとした 口
    'yamagata-tawarappi': """
rect gold 23,29,40,36
map 23,30
    II      II
  II          II

    II      II
    II      II
  B    IIII    B
      I    I
end
""",
    # まゆまる：点の 目と 口、ほっぺ
    'gunma-mayumaru': """
rect paper 27,29,40,36
map 27,31
  II     II
  II     II
 B         B
     IRRI
      II
end
""",
    # 竿燈マン：はちまきと、光る 目・大きな にっこり口
    'akita-midboss-kanto-man': """
rect orange 30,45,41,50
map 29,43
RRWWRRWWRRWWRR
RRWWRRWWRRWWRR
end
map 30,46
 IIII  IIII
 IYYI  IYYI
  II    II
 IYYYYYYYYI
  IIIIIIII
end
ink 30,50 41,50
""",
    # ちぢれ麺：自信まんまんの まゆ・目・歯を 見せた 笑顔
    'fukushima-chijiremen': """
rect cream 27,34,42,44
map 27,35
  III      III
   III    III
   III    III
   IWI    IWI
   III    III

  IIIIIIIIIIII
  IWWWWWWWWWWI
   IRRRRRRRRI
    IIIIIIII
end
""",
    # ジュヒョウノカミ（後半）：同じく 目を はっきり
    'yamagata-boss-juhyo-no-kami.p0': """
rect white 43,25,59,31
map 43,25
 II           II
  IIII     IIII
   IIII   IIII
   IZSI   ISZI
   ISSI   ISSI
    II     II
end
""",
}

def _pts(tok):
    xs, ys = tok.split(',')
    def rng(v):
        if '-' in v:
            a, b = v.split('-'); return range(int(a), int(b) + 1)
        return [int(v)]
    return [(x, y) for y in rng(ys) for x in rng(xs)]

def apply(key, im, PAL, k=1.0):
    """k: 手なおしを 書いた ときより 絵が k 倍に 大きく なって いれば、位置を 下中央を 中心に k 倍に ずらす
    （目や 口の 形は そのままの 大きさで 描く。rect は 位置と 大きさを k 倍）。"""
    src = FIXES.get(key)
    if not src: return im
    p = im.load(); W, H = im.size
    cx, by = W / 2, H - 1
    def sx(x): return round(cx + (x - cx) * k)
    def sy(y): return round(by - (by - y) * k)
    def put(x, y, c):
        if not (0 <= x < W and 0 <= y < H): return
        p[x, y] = (0, 0, 0, 0) if c == '.' else PAL[c] + (255,)
    lines = src.strip('\n').split('\n'); i = 0
    while i < len(lines):
        ln = lines[i]; t = ln.split()
        if not t: i += 1; continue
        if t[0] == 'map':
            x0, y0 = map(int, t[1].split(',')); x0, y0 = sx(x0), sy(y0); i += 1; row = 0
            while lines[i].strip() != 'end':
                for dx, ch in enumerate(lines[i]):
                    if ch == ' ': continue
                    put(x0 + dx, y0 + row, '.' if ch == '.' else KEY[ch])
                row += 1; i += 1
        elif t[0] == 'rect':
            c = t[1]; x0, y0, x1, y1 = map(int, t[2].split(',')); x0, y0, x1, y1 = sx(x0), sy(y0), sx(x1), sy(y1)
            for y in range(y0, y1 + 1):
                for x in range(x0, x1 + 1): put(x, y, c)
        else:
            for tok in t[1:]:
                for x, y in _pts(tok): put(sx(x), sy(y), t[0])
        i += 1
    return im
