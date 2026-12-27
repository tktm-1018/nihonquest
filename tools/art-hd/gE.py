import sys, math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ, paint, eyes, smile, sheet
from gA import nebuta_musha
OUT={}
def nushi(phase=0):
    # 十和田湖と 津軽海峡を まもる 大蛇。りんごの 王冠、とげの ひれ、縄文の 縄もようの とぐろ。第2形態は 海峡の 風
    c=C(92,64)
    B,D,L = ('blue','navy','azure') if phase==0 else ('teal','forest','aqua')
    # 波（下）
    c.ell((0,48,64,64),'sky' if phase==0 else 'mint'); c.shade('sky' if phase==0 else 'mint','azure' if phase==0 else 'aqua',2)
    # とぐろ
    c.ell((4,40,60,60),B); c.ell((12,34,52,50),B)
    c.shade(B,D,2)
    for x in range(8,58,5): c.line([(x,46),(x+2,49),(x+4,46)],L)
    for x in range(14,50,5): c.line([(x,40),(x+2,43),(x+4,40)],L)
    # 首と 頭
    c.poly([(24,40),(22,22),(42,20),(40,40)],B); c.ell((26,24,38,40),'ice' if phase==0 else 'mint')
    c.ell((12,6,52,28),B); c.ell((18,16,46,32),L); c.shade(B,D,2)
    # とげの ひれ
    for sx in (1,-1):
        cx=32+sx*20
        c.poly([(cx,10),(cx+sx*12,2),(cx+sx*9,10),(cx+sx*14,12),(cx+sx*8,18),(cx+sx*12,22),(cx,20)],L)
    # りんごの 王冠
    c.poly([(20,8),(22,0),(27,5),(32,-1),(37,5),(42,0),(44,8)],'gold'); c.shade('gold','ochre',1)
    c.ell((29,1,35,7),'red'); c.px(32,0,'leaf'); c.px(33,-1,'leaf')
    # 目・口
    c.ell((17,13,27,20),'yellow'); c.ell((37,13,47,20),'yellow'); c.ell((21,14,25,20),'ink'); c.ell((39,14,43,20),'ink')
    c.poly([(15,11),(28,13),(27,15),(16,14)],D); c.poly([(49,11),(36,13),(37,15),(48,14)],D)
    c.line([(22,28),(42,28)],'ink'); c.poly([(25,28),(27,32),(29,28)],'white'); c.poly([(35,28),(37,32),(39,28)],'white')
    if phase==1:
        for cx,cy in [(4,14),(60,16),(6,36),(58,36)]:
            c.line([(cx-4,cy),(cx+2,cy-3),(cx+4,cy+1),(cx,cy+3)],'white')
    c.outline(); return c

def tamenobu():
    # 弘前藩の 祖 津軽為信。黒い よろい、赤い ひも、大きな ひげ、牡丹の 前立て、卍の 旗
    c=C(92,64)
    # 旗（うしろ）
    c.line([(52,60),(52,2)],'bark',2); c.rect((53,4,62,24),'paper')
    for dx,dy in [(0,-3),(-3,0),(3,0),(-2,3),(2,3)]: c.ell((56+dx,12+dy,59+dx,15+dy),'red')
    c.px(57,13,'gold')
    # 足
    c.rect((20,52,28,62),'night'); c.rect((36,52,44,62),'night'); c.rect((18,59,29,62),'bark'); c.rect((35,59,46,62),'bark')
    # よろい
    c.poly([(12,32),(52,32),(56,54),(8,54)],'night'); c.shade('night','ink',1)
    for y in (36,40,44,48,52): c.line([(10,y),(54,y)],'red')
    c.ell((2,28,18,42),'night'); c.ell((46,28,62,42),'night')
    for x in (4,8,12): c.line([(x,32),(x,40)],'red')
    for x in (50,54,58): c.line([(x,32),(x,40)],'red')
    # 顔・ひげ
    c.ell((20,12,44,34),'skinMid'); c.shade('skinMid','skinDark',1)
    c.poly([(20,26),(32,44),(44,26),(40,30),(32,32),(24,30)],'hairBlack')
    c.line([(24,25),(30,26)],'hairBlack'); c.line([(40,25),(34,26)],'hairBlack')
    c.line([(22,17),(29,18)],'ink',2); c.line([(42,17),(35,18)],'ink',2)
    c.ell((23,19,28,23),'ink'); c.ell((36,19,41,23),'ink'); c.px(24,20,'white'); c.px(37,20,'white')
    # かぶと と 牡丹の 前立て
    c.poly([(14,18),(18,6),(32,2),(46,6),(50,18),(44,14),(32,11),(20,14)],'night')
    c.poly([(14,18),(6,24),(12,26),(20,18)],'night'); c.poly([(50,18),(58,24),(52,26),(44,18)],'night')
    c.poly([(26,6),(14,-2),(12,0),(24,8)],'gold'); c.poly([(38,6),(50,-2),(52,0),(40,8)],'gold')
    for dx,dy in [(0,-3),(-3,0),(3,0),(-2,3),(2,3)]: c.ell((30+dx,2+dy,34+dx,6+dy),'red')
    c.ell((31,3,33,5),'gold')
    # 刀
    c.ell((4,40,11,47),'skinMid'); c.poly([(6,42),(0,10),(2,9),(9,41)],'silver'); c.rect((3,41,11,43),'gold')
    c.outline(); return c

if __name__=='__main__':
    OUT['ネブタイショウ（中ボス 80）']=nebuta_musha(80,flames=True,big=True).im
    OUT['ネブタイショウ（フィールド 64）']=nebuta_musha(64,flames=False,big=True).im
    OUT['ツガルのぬし（96）']=nushi(0).im
    OUT['ツガルのぬし 第2形態']=nushi(1).im
    OUT['津軽為信（96）']=tamenobu().im
    sheet(list(OUT.items()),OUTDIR+'/gE.png',scale=2,cols=3)
