import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ, paint, eyes, smile, sheet
OUT={}
def doguukun():
    # 三内丸山の 十字形の 板状土偶：平たい 十字、穴の 目と 口、細い 線の もよう
    c=C(); B='brown'
    c.poly([(18,50),(46,50),(48,61),(16,61)],B)
    c.rect((20,14,44,54),B); c.rect((4,24,60,36),B)
    c.ell((18,2,46,24),B)
    c.shade(B,'bark',2)
    c.ell((24,10,28,15),'bark'); c.ell((36,10,40,15),'bark'); c.px(25,11,'sand'); c.px(37,11,'sand'); c.ell((30,17,34,20),'bark'); c.ell((20,15,24,17),'berry'); c.ell((40,15,44,17),'berry')
    c.line([(22,7),(28,6)],'tan'); c.line([(42,7),(36,6)],'tan')
    for y in (27,30,33): c.line([(8,y),(18,y)],'tan'); c.line([(46,y),(56,y)],'tan')
    for y in range(38,52,4): c.line([(24,y),(32,y+3),(40,y)],'tan')
    c.px(32,30,'sand'); c.px(31,29,'sand'); c.px(33,29,'sand')
    c.outline(); return c

def dogujin():
    # 亀ヶ岡の 遮光器土偶：大きな ゴーグルの 目、冠、ふくらんだ 手足、うずまき（雲形文）
    c=C(); B='brown'
    c.ell((14,44,28,61),B); c.ell((36,44,50,61),B)
    c.ell((12,24,52,56),B); c.ell((2,26,18,42),B); c.ell((46,26,62,42),B)
    c.ell((10,4,54,32),B)
    c.shade(B,'bark',2)
    # 冠
    c.poly([(16,8),(20,0),(26,6),(32,0),(38,6),(44,0),(48,8)],'tan'); c.shade('tan','brown',1)
    # 遮光器の 目
    for ex in (12,34):
        c.ell((ex,12,ex+18,24),'tan'); c.ell((ex+2,14,ex+16,22),'sand'); c.line([(ex+3,18),(ex+15,18)],'bark',2)
    c.ell((28,24,36,29),'bark')
    # 雲形文の うずまき（赤い 顔料）
    for cx,cy in [(24,38),(40,38),(32,48),(8,33),(56,33)]:
        c.ell((cx-4,cy-4,cx+4,cy+4),'tan'); c.ell((cx-2,cy-2,cx+2,cy+2),B); c.px(cx,cy,'berry')
    c.line([(14,44),(50,44)],'tan')
    # ヒスイの まがたま
    c.ell((29,52,35,58),'leaf'); c.px(31,54,'lime')
    c.outline(); return c

def itakodori():
    # 恐山の 黒い 鳥。頭に 風車、首に イタコの 数珠
    c=C()
    c.rect((25,54,27,61),'gold'); c.rect((37,54,39,61),'gold'); c.rect((22,60,29,61),'gold'); c.rect((35,60,42,61),'gold')
    c.ell((12,24,52,58),'night'); c.ell((16,10,48,38),'night')
    c.poly([(12,34),(2,50),(14,52)],'night'); c.poly([(52,34),(62,50),(50,52)],'night')
    c.shade('night','ink',2)
    c.ell((22,34,42,54),'indigo')
    # くちばし
    c.poly([(28,26),(36,26),(32,34)],'gold')
    eyes(c,21,37,17,6,7)
    # 数珠
    for i,x in enumerate(range(16,50,4)):
        y=33+int(0.03*(x-32)**2)
        c.ell((x-2,y-2,x+1,y+1),'berry' if i%3 else 'paper')
    # 風車（頭の上）
    c.line([(32,12),(32,2)],'gray')
    c.poly([(32,4),(25,0),(28,6)],'red'); c.poly([(32,4),(39,-1),(36,6)],'gold'); c.poly([(32,4),(30,11),(35,9)],'aqua'); c.poly([(32,4),(26,8),(29,2)],'azure')
    c.outline(); return c

def kazamimizuku():
    # 風車の 耳の ミミズク。硫黄の 黄色い 目、宇曽利山湖の 青い むね
    c=C()
    c.rect((22,56,28,61),'gold'); c.rect((36,56,42,61),'gold')
    c.ell((8,14,56,60),'violet'); c.shade('violet','indigo',3)
    c.ell((16,36,48,58),'lavender')
    for y in (42,48,54):
        for x in range(20,46,6): c.line([(x,y),(x+2,y+2),(x+4,y)],'violet')
    c.ell((20,40,44,50),'azure'); c.line([(22,45),(42,45)],'sky')
    # 顔の おめん
    c.ell((12,18,32,38),'indigo'); c.ell((32,18,52,38),'indigo')
    c.ell((15,21,29,35),'yellow'); c.ell((35,21,49,35),'yellow'); c.ell((19,25,25,31),'ink'); c.ell((39,25,45,31),'ink'); c.px(20,26,'white'); c.px(40,26,'white')
    c.poly([(29,34),(35,34),(32,40)],'gold')
    # 風車の 耳
    for cx in (12,52):
        c.line([(cx,18),(cx,8)],'gray')
        c.poly([(cx,6),(cx-7,1),(cx-3,8)],'red'); c.poly([(cx,6),(cx+6,0),(cx+3,8)],'gold'); c.poly([(cx,6),(cx+7,11),(cx+2,10)],'aqua'); c.poly([(cx,6),(cx-5,12),(cx-2,4)],'azure')
    # つばさ
    c.poly([(8,30),(0,50),(10,54)],'violet'); c.poly([(56,30),(63,50),(54,54)],'violet')
    c.outline(); return c

def himemassu():
    c=C()
    # 尾
    c.poly([(46,30),(60,20),(57,32),(60,44),(46,36)],'azure')
    c.ell((4,18,52,46),'silver'); c.ell((6,30,50,46),'cloud')
    c.poly([(22,19),(28,10),(34,19)],'azure'); c.poly([(40,22),(43,18),(45,23)],'azure')
    c.shade('silver','gray',2); c.shade('cloud','silver',1)
    c.line([(14,31),(48,32)],'blush',3)
    for x,y in [(20,24),(26,22),(32,23),(38,25),(30,27)]: c.px(x,y,'gray')
    c.ell((10,23,19,32),'white'); c.ell((12,25,18,31),'ink'); c.px(13,26,'white'); c.px(14,26,'white')
    c.ell((14,33,18,35),'blush')
    c.line([(5,34),(9,35)],'ink')
    c.poly([(20,44),(26,52),(30,45)],'azure'); c.poly([(34,45),(38,52),(42,44)],'azure')
    c.rect((22,52,26,54),'azure'); c.rect((36,52,40,54),'azure')
    c.ell((52,8,56,12),'ice'); c.ell((57,3,59,5),'ice')
    c.outline(); return c

def himemasu_lord():
    # 秋の オス：赤い 体、みどりの 頭、まがった あご、せなかの こぶ。金の 背びれの 王冠
    c=C()
    c.poly([(48,30),(62,18),(59,33),(62,48),(48,38)],'green')
    c.ell((6,18,54,48),'red')
    c.poly([(16,22),(30,12),(46,24)],'red'); c.ell((14,12,46,34),'red')
    c.ell((2,20,24,46),'green')
    c.ell((14,36,50,48),'brick')
    c.shade('red','brick',2); c.shade('green','forest',2)
    c.poly([(3,38),(1,46),(9,42)],'green')
    c.line([(3,35),(11,37)],'ink')
    c.ell((8,24,17,33),'white'); c.ell((10,26,16,32),'ink'); c.px(11,27,'white')
    c.line([(22,24),(19,34),(22,42)],'forest')
    c.poly([(26,13),(28,3),(31,9),(34,2),(37,9),(40,4),(41,16)],'gold'); c.shade('gold','ochre',1)
    c.line([(24,32),(50,33)],'vermilion',2)
    c.poly([(24,46),(28,54),(32,47)],'green'); c.poly([(36,47),(40,54),(44,46)],'green')
    c.outline(); return c

def hachiro():
    # 八郎太郎の 竜：イワナを 食べて 竜に なった 若者。青緑の うろこ、金の つの、白い ひげ、背に ヒメマスの ひれ
    c=C()
    # とぐろ（下）
    c.ell((6,40,58,62),'teal'); c.ell((14,44,50,58),'aqua'); c.ell((20,47,44,56),'teal')
    for x in range(10,56,6): c.line([(x,44),(x+3,48)],'mint')
    # 首
    c.poly([(26,46),(22,26),(40,24),(42,46)],'teal'); c.ell((28,30,38,46),'mint')
    for y in range(32,46,4): c.line([(29,y),(37,y)],'aqua')
    # 頭
    c.ell((12,8,52,34),'teal'); c.ell((18,22,46,38),'aqua')
    c.shade('teal','green',2)
    # つの
    c.poly([(18,12),(10,0),(14,0),(22,10)],'gold'); c.poly([(46,12),(54,0),(50,0),(42,10)],'gold')
    c.poly([(12,2),(6,4),(11,6)],'gold'); c.poly([(52,2),(58,4),(53,6)],'gold')
    # 目
    c.ell((17,15,27,23),'yellow'); c.ell((37,15,47,23),'yellow'); c.ell((20,16,25,22),'ink'); c.ell((39,16,44,22),'ink'); c.px(21,17,'white'); c.px(40,17,'white')
    c.poly([(15,13),(28,14),(27,16),(16,16)],'forest'); c.poly([(49,13),(36,14),(37,16),(48,16)],'forest')
    # 鼻と 口・きば
    c.px(28,26,'ink'); c.px(36,26,'ink'); c.line([(22,32),(42,32)],'ink'); c.poly([(25,32),(27,36),(29,32)],'white'); c.poly([(35,32),(37,36),(39,32)],'white')
    # ひげ
    c.line([(18,28),(8,30),(2,40),(4,46)],'paper'); c.line([(46,28),(56,30),(62,40),(60,46)],'paper')
    # 背びれ（ピンクの ヒメマスの ひれ）
    c.poly([(50,22),(60,14),(58,26)],'blush'); c.poly([(14,22),(4,14),(6,26)],'blush')
    c.outline(); return c

if __name__=='__main__':
    for name,fn in [('ドグウくん',doguukun),('ドグウジン',dogujin),('イタコドリ',itakodori),('カザミミズク',kazamimizuku),('ヒメマッス',himemassu),('ヒメマスロード',himemasu_lord),('ハチロウリュウ',hachiro)]:
        OUT[name]=fn().im
    sheet(list(OUT.items()),OUTDIR+'/gB.png',scale=3,cols=4)
