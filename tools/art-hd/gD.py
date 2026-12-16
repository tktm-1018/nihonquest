import sys, math, random; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ, paint, eyes, smile, sheet
OUT={}
def senbein():
    # 汁用の おつゆせんべい：まるい きつね色、まわりの うすい「耳」、ごま
    c=C()
    c.rect((24,52,27,61),'brown'); c.rect((37,52,40,61),'brown')
    random.seed(1)
    for i in range(28):
        a=i/28*2*math.pi; r=27+random.randint(-1,2); x=32+r*math.cos(a); y=30+r*math.sin(a)*0.92
        c.ell((x-3,y-3,x+3,y+3),'beige')
    c.ell((4,3,60,57),'beige')
    c.ell((9,7,55,53),'tan'); c.shade('tan','brown',2)
    c.ell((13,10,30,22),'sand')
    for x,y in [(18,30),(44,18),(40,42),(22,44),(48,32),(30,14),(14,38),(36,48)]: c.px(x,y,'bark'); c.px(x+1,y,'paper')
    eyes(c,22,37,25,5,6); smile(c,32,35,3); c.ell((15,33,20,36),'berry'); c.ell((44,33,49,36),'berry')
    c.outline(); return c

def nabeshogun():
    c=C()
    c.rect((20,54,27,61),'bark'); c.rect((37,54,44,61),'bark')
    # 鍋の からだ（汁）
    c.ell((8,28,56,58),'gray'); c.shade('gray','slate',2)
    c.ell((10,26,54,36),'apricot'); c.ell((12,27,52,34),'orange')
    c.rect((2,30,9,33),'slate'); c.rect((55,30,62,33),'slate')
    # 具：ねぎ・ごぼう・にんじん・せんべい
    c.ell((16,28,20,31),'sprout'); c.ell((42,27,46,30),'sprout'); c.rect((26,28,34,29),'brown'); c.ell((36,29,40,32),'orange')
    # 顔（鍋の 正面）
    eyes(c,21,37,38,5,6); c.line([(28,48),(36,48)],'ink'); c.line([(20,36),(27,38)],'ink',2); c.line([(44,36),(37,38)],'ink',2)
    # 鍋ぶたの かぶと と ゆげ
    c.ell((14,10,50,26),'slate'); c.shade('slate','night',1); c.ell((28,6,36,12),'gold')
    c.poly([(14,18),(4,8),(10,6),(20,16)],'gold'); c.poly([(50,18),(60,8),(54,6),(44,16)],'gold')
    for x in (20,32,44): c.line([(x,4),(x-2,0)],'cloud'); c.line([(x-2,0),(x,-2)],'cloud')
    # せんべいの たて と ねぎの やり
    c.ell((0,36,16,52),'tan'); c.ell((2,38,14,50),'apricot'); c.px(6,42,'bark'); c.px(10,46,'bark')
    c.line([(58,56),(60,6)],'sprout',3); c.poly([(57,10),(60,0),(63,10)],'leaf')
    c.outline(); return c

def nurin():
    c=C()
    c.ell((22,50,42,60),'night'); c.rect((24,50,40,56),'night')
    c.ell((4,12,60,58),'bark'); c.rect((4,12,60,30),(0,0,0,0)) if False else None
    # おわんの かたち：上は 平ら
    c.d.rectangle((0,0,63,21),fill=(0,0,0,0))
    c.ell((4,14,60,30),'red'); c.ell((8,16,56,27),'brick')
    c.shade('bark','ink',2)
    # 唐塗の まだら（赤・黄・緑の 重なり）
    random.seed(4)
    for x,y,col in [(9,34,'red'),(13,44,'gold'),(51,35,'leaf'),(47,47,'red'),(26,53,'gold'),(39,52,'leaf'),(8,41,'leaf'),(55,42,'gold'),(18,50,'red'),(52,30,'red')]:
        c.poly([(x-3,y-1),(x-1,y-3),(x+3,y-2),(x+2,y+2),(x-2,y+3)],col); c.px(x,y,'brown'); c.px(x+1,y-1,'brown')
    eyes(c,21,38,33,5,6); smile(c,32,43,3); c.ell((15,42,19,44),'blush'); c.ell((45,42,49,44),'blush')
    c.line([(12,18),(20,17)],'apricot')
    c.ell((52,2,58,8),'cream'); c.px(55,0,'yellow'); c.px(55,10,'yellow')
    c.outline(); return c

def kagayaki():
    # 七々子塗の 小さな 輪もようの 重箱。ふたが 王冠、金の ふち、かがやき
    c=C()
    c.rect((10,22,54,58),'red'); c.rect((8,18,56,24),'bark'); c.rect((8,40,56,42),'gold')
    c.shade('red','brick',2)
    for y in range(27,58,4):
        for x in range(13 + (y//4%2)*2,53,4): c.px(x,y,'apricot'); c.px(x+1,y,'gold')
    c.rect((12,30,52,38),'red')
    eyes(c,20,38,29,5,6); smile(c,32,36,3)
    # ふた（王冠）
    c.poly([(8,18),(12,8),(20,14),(32,4),(44,14),(52,8),(56,18)],'gold'); c.shade('gold','ochre',1)
    c.ell((29,8,35,14),'red')
    # 光
    for x,y in [(2,10),(60,30),(4,48)]:
        c.line([(x-3,y),(x+3,y)],'cream'); c.line([(x,y-3),(x,y+3)],'cream'); c.px(x,y,'white')
    c.outline(); return c

def umi_nyan(captain=False):
    c=C()
    c.rect((24,54,28,61),'gold'); c.rect((36,54,40,61),'gold')
    # 尾の 黒い 帯
    c.poly([(26,50),(38,50),(36,58),(28,58)],'white'); c.rect((27,55,37,57),'ink')
    c.ell((12,18,52,58),'white'); c.shade('white','cloud',2)
    # 灰色の つばさ（ネコの 耳の ように）
    if captain:
        c.poly([(14,30),(0,14),(2,40),(14,46)],'silver'); c.poly([(50,30),(64,14),(62,40),(50,46)],'silver')
        c.poly([(0,14),(2,22),(4,16)],'ink'); c.poly([(63,14),(61,22),(59,16)],'ink')
    else:
        c.poly([(16,26),(14,10),(26,20)],'silver'); c.poly([(48,26),(50,10),(38,20)],'silver')
        c.poly([(15,12),(17,18),(20,16)],'blush'); c.poly([(49,12),(47,18),(44,16)],'blush')
        c.ell((10,34,20,50),'silver'); c.ell((44,34,54,50),'silver')
    c.shade('silver','gray',1)
    eyes(c,22,38,28,4,5)
    # くちばし：黄色に 先の 赤と 黒
    c.poly([(27,36),(37,36),(32,44)],'yellow'); c.rect((30,40,34,41),'red'); c.rect((31,42,33,43),'ink')
    c.ell((17,36,21,38),'blush'); c.ell((43,36,47,38),'blush')
    if captain:
        c.ell((16,12,48,24),'navy'); c.rect((14,20,50,23),'navy'); c.rect((12,22,52,24),'ink'); c.ell((29,14,35,19),'gold')
        c.poly([(22,46),(42,46),(36,52),(28,52)],'red'); c.poly([(36,48),(44,56),(40,57),(34,50)],'red')
    c.outline(); return c

if __name__=='__main__':
    for name,fn in [('センベイン',senbein),('ナベショウグン',nabeshogun),('ツガルヌリン',nurin),('ヌリカガヤキ',kagayaki),('ウミニャン',umi_nyan),('ウミネコタイチョウ',lambda: umi_nyan(True))]:
        OUT[name]=fn().im
    sheet(list(OUT.items()),OUTDIR+'/gD.png',scale=3,cols=4)
