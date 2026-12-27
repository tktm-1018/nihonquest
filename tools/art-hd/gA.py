import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ, paint, eyes, smile, sheet
from PIL import Image
OUT={}

def ringo_knight():
    c=C()
    # 盾の後ろの腕・足
    c.ell((21,53,30,61),'bark'); c.ell((34,53,43,61),'bark')
    # からだ（りんご）
    c.ell((12,19,40,56),'red'); c.ell((24,19,52,56),'red'); c.ell((16,30,48,58),'red'); c.rect((22,20,42,30),'red')
    c.shade('red','brick',3)
    # かぶとの ふち（銀）
    c.poly([(14,30),(20,22),(32,19),(44,22),(50,30),(46,29),(32,25),(18,29)],'silver')
    c.line([(18,29),(32,25),(46,29)],'gray')
    # くぼみ・軸・葉の前立て
    c.ell((28,16,36,21),'brick'); c.line([(32,18),(32,11)],'bark',2)
    c.poly([(32,12),(26,4),(28,2),(34,6),(40,2),(42,4),(36,11)],'leaf'); c.line([(32,11),(32,5)],'green')
    c.poly([(28,3),(31,6),(29,6)],'lime'); c.poly([(40,3),(37,6),(39,6)],'lime')
    # 顔
    eyes(c,22,38,31,5,7); c.ell((16,39,21,42),'blush'); c.ell((43,39,48,42),'blush'); smile(c,32,41,3)
    # むねの りんごの花の紋章
    for dx,dy in [(0,-3),(-3,-1),(3,-1),(-2,2),(2,2)]: c.ell((30+dx,46+dy,34+dx,50+dy),'white')
    c.ell((31,47,33,49),'gold')
    # つや
    c.ell((15,32,18,37),'apricot'); c.px(16,33,'white')
    # 左手：りんご箱の 木の盾
    c.rect((3,33,17,55),'tan'); c.rect((3,33,17,35),'gold'); 
    for y in (40,47): c.line([(3,y),(17,y)],'brown')
    c.line([(3,55),(17,55)],'brown'); c.line([(17,33),(17,55)],'brown')
    c.ell((7,42,13,48),'red'); c.px(10,41,'green'); c.px(11,40,'leaf')
    # 右手：葉の つるぎ
    c.ell((48,42,54,48),'red')
    c.poly([(53,44),(51,20),(54,10),(57,20),(55,44)],'leaf'); c.line([(54,14),(54,42)],'lime')
    c.rect((48,43,59,45),'gold'); c.rect((52,46,55,50),'bark')
    c.outline(); return c

def nebutan():
    c=C()
    c.ell((22,53,29,61),'denim'); c.ell((35,53,42,61),'denim')
    # 灯籠の からだ（和紙）
    c.ell((12,16,52,60),'paper'); c.rect((14,24,50,52),'paper')
    c.shade('paper','cream',3)
    # よろいの 色（青と赤を ぬった 和紙）
    c.poly([(14,45),(50,45),(51,52),(46,57),(18,57),(13,52)],'azure'); c.line([(14,49),(50,49)],'red',2); c.line([(16,54),(48,54)],'blue')
    # 骨組み（墨の線）
    for x in (23,32,41): c.line([(x,45),(x,57)],'ink')
    # かぶと（黒）と 金の くわがた
    c.poly([(14,22),(20,12),(32,9),(44,12),(50,22),(46,20),(32,17),(18,20)],'night')
    c.poly([(26,12),(18,2),(16,4),(23,13)],'gold'); c.poly([(38,12),(46,2),(48,4),(41,13)],'gold')
    c.ell((29,9,35,15),'red'); c.px(32,11,'gold')
    # くまどりの 顔
    c.poly([(18,27),(28,25),(29,28),(19,30)],'ink'); c.poly([(46,27),(36,25),(35,28),(45,30)],'ink')  # まゆ
    c.ell((19,30,29,37),'white'); c.ell((35,30,45,37),'white')
    c.ell((23,31,28,36),'ink'); c.ell((36,31,41,36),'ink'); c.px(24,32,'white'); c.px(37,32,'white')
    c.line([(18,38),(22,43)],'red',2); c.line([(46,38),(42,43)],'red',2)
    c.line([(16,29),(14,35)],'red'); c.line([(48,29),(50,35)],'red')
    c.ell((28,38,36,43),'berry'); c.rect((29,38,35,39),'white')
    # 内側の 光
    c.px(15,26,'white'); c.px(15,27,'white')
    c.outline(); return c

def nebuta_musha(n=64, flames=False, big=False):
    c=C(n)
    if flames:
        for pts in [[(6,58),(2,30),(10,38),(8,14),(18,30),(20,6),(28,24),(32,4),(36,24),(44,6),(46,30),(56,14),(54,38),(62,30),(58,58)]]:
            c.poly(pts,'vermilion')
        c.poly([(12,58),(9,38),(16,44),(18,24),(26,38),(32,18),(38,38),(46,24),(48,44),(55,38),(52,58)],'gold')
    # 足
    c.rect((22,52,28,61),'denim'); c.rect((36,52,42,61),'denim'); c.rect((20,58,29,61),'bark'); c.rect((35,58,44,61),'bark')
    # よろい の からだ
    arm='vermilion' if big else 'azure'; c.poly([(16,34),(48,34),(52,54),(12,54)],arm); c.shade(arm,'brick' if big else 'blue',2)
    for y in (39,44,49): c.line([(14,y),(50,y)],'gold' if big else 'red')
    c.rect((28,34,36,54),'red'); c.line([(32,34),(32,54)],'brick')
    # 肩よろい
    c.ell((6,30,20,42),'red'); c.ell((44,30,58,42),'red'); c.line([(7,36),(19,36)],'gold'); c.line([(45,36),(57,36)],'gold')
    # 顔（灯籠の 和紙）
    c.ell((18,12,46,36),'paper'); c.shade('paper','cream',2)
    c.poly([(18,16),(24,6),(32,4),(40,6),(46,16),(40,13),(32,11),(24,13)],'night')
    c.poly([(26,7),(16,-2),(14,1),(23,9)],'gold'); c.poly([(38,7),(48,-2),(50,1),(41,9)],'gold'); c.ell((29,4,35,10),'gold')
    c.poly([(20,19),(29,17),(30,20),(21,22)],'ink'); c.poly([(44,19),(35,17),(34,20),(43,22)],'ink')
    c.ell((21,21,29,27),'white'); c.ell((35,21,43,27),'white'); c.ell((24,22,28,26),'ink'); c.ell((36,22,40,26),'ink')
    c.px(25,23,'white'); c.px(37,23,'white')
    c.line([(20,28),(24,32)],'red',2); c.line([(44,28),(40,32)],'red',2)
    c.ell((28,28,36,33),'berry'); c.rect((29,28,35,29),'white')
    # 刀
    c.ell((50,38,57,45),'paper'); c.poly([(54,40),(60,2),(62,3),(57,40)],'silver'); c.line([(58,36),(61,6)],'white')
    c.rect((51,40,58,42),'gold'); c.rect((53,43,56,48),'bark')
    c.ell((7,40,14,47),'paper')
    if big:
        c.poly([(28,34),(32,38),(36,34)],'gold')
    c.outline(); return c

def magurodo(kuro=False):
    c=C()
    back='navy' if kuro else 'blue'; mid='denim' if kuro else 'azure'
    # 足（立って 歩く）
    c.rect((22,50,26,60),back); c.rect((34,50,38,60),back); c.rect((19,59,27,61),'ink'); c.rect((31,59,39,61),'ink')
    # 三日月の 尾びれ（右）
    c.poly([(50,32),(62,16),(60,30),(56,34),(60,40),(63,54),(50,38)],back)
    # 体（よこむき、頭は 左）：ラグビーボール形
    c.ell((2,20,56,52),'silver'); c.ell((4,18,54,38),back)
    c.rect((40,28,52,42),'silver'); c.poly([(40,20),(54,30),(54,36),(40,40)],back)
    c.shade('silver','gray',2)
    c.line([(6,36),(50,36)],mid)
    # 背びれ・しりびれ（黄色）と 小離鰭
    c.poly([(20,19),(28,6),(32,19)],'gold' if not kuro else 'yellow'); c.poly([(24,51),(30,58),(32,50)],'gold' if not kuro else 'yellow')
    for x,y in [(38,19),(43,21),(48,24)]: c.poly([(x,y+2),(x+2,y-2),(x+4,y+2)],'yellow')
    for x,y in [(38,50),(43,48),(48,45)]: c.poly([(x,y-2),(x+2,y+2),(x+4,y-2)],'yellow')
    # 目と 口・えら
    c.ell((8,25,17,34),'white'); c.ell((10,27,16,33),'ink'); c.px(11,28,'white'); c.px(12,28,'white')
    c.line([(3,38),(9,39)],'ink')
    c.line([(20,24),(17,34),(20,44)],'ink')
    # 胸びれの 腕と 刀
    c.poly([(22,36),(30,44),(26,46),(20,40)],back)
    if kuro:
        c.line([(34,20),(46,0)],'brown',2); c.line([(46,0),(54,10)],'cloud'); c.line([(54,10),(54,14),(52,15)],'silver')
        c.poly([(6,24),(18,19),(19,22),(7,27)],'white'); c.poly([(18,19),(24,14),(25,17),(19,22)],'white')
        c.ell((24,41,30,47),back)
    else:
        c.line([(30,16),(40,2)],'bark',2); c.rect((28,15,33,17),'gold')
        c.ell((24,41,30,47),back)
    c.outline(); return c

if __name__=='__main__':
    for name,fn in [('リンゴナイト',ringo_knight),('ネブタン',nebutan),('ネブタムシャ',lambda: nebuta_musha()),('ネブタイショウ',lambda: nebuta_musha(flames=True,big=True)),('マグロード',magurodo),('クロマグロード',lambda: magurodo(True))]:
        OUT[name]=fn().im
    items=[('リンゴロン',Image.open(OUTDIR+'/ringo64.png'))]+list(OUT.items())
    sheet(items,OUTDIR+'/gA.png',scale=3,cols=4)
