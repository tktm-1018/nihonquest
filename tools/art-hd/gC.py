import sys, math; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ, paint, eyes, smile, sheet
OUT={}
def leafball(c, box, base, dark, light):
    x0,y0,x1,y1=box; c.ell(box,base)
    # ギザギザの ふち（ブナの 葉の 波形）
    cx,cy=(x0+x1)/2,(y0+y1)/2; rx,ry=(x1-x0)/2,(y1-y0)/2
    for i in range(18):
        a=i/18*2*math.pi; px_,py_=cx+rx*math.cos(a),cy+ry*math.sin(a)
        c.ell((px_-3,py_-3,px_+3,py_+3),base)
    c.shade(base,dark,2)
    for i in range(7):
        a=i/7*2*math.pi+0.3; px_,py_=cx+rx*0.5*math.cos(a),cy+ry*0.5*math.sin(a)
        c.line([(px_-2,py_+1),(px_+2,py_-1)],light)

def bark_mottle(c, pts):
    for x,y in pts: c.ell((x,y,x+3,y+2),'paper'); c.px(x+1,y,'sprout')

def bunakko():
    c=C()
    c.poly([(22,54),(16,61),(26,58),(32,61),(38,58),(48,61),(42,54)],'brown')
    c.rect((22,34,42,56),'silver'); c.shade('silver','gray',2)
    bark_mottle(c,[(24,48),(36,40),(26,38),(37,52)])
    leafball(c,(8,4,56,38),'leaf','green','lime')
    eyes(c,25,35,42,4,5); smile(c,32,49,2)
    # ブナの 実（三角の からと 実）
    c.poly([(50,40),(56,40),(53,47)],'tan'); c.poly([(51,41),(55,41),(53,45)],'brown'); c.line([(50,38),(46,32)],'bark')
    c.outline(); return c

def bunataiju():
    c=C()
    c.poly([(16,52),(4,62),(20,58),(26,62),(32,58),(38,62),(44,58),(60,62),(48,52)],'brown')
    c.rect((18,30,46,56),'silver'); c.poly([(18,30),(10,22),(16,30)],'silver'); c.poly([(46,30),(54,22),(48,30)],'silver')
    c.shade('silver','gray',2)
    bark_mottle(c,[(20,50),(40,46),(22,36),(42,34),(30,52)])
    leafball(c,(2,0,62,30),'green','forest','leaf')
    leafball(c,(14,-2,50,14),'leaf','green','lime')
    # かしこい 顔（まゆ と ひげの ような こけ）
    c.line([(22,36),(28,35)],'gray',2); c.line([(36,35),(42,36)],'gray',2)
    c.ell((23,38,28,43),'ink'); c.ell((36,38,41,43),'ink'); c.px(24,39,'white'); c.px(37,39,'white')
    c.line([(28,48),(36,48)],'ink')
    # クマゲラ（黒い 体、赤い 頭）
    c.ell((48,36,56,46),'ink'); c.ell((50,33,56,39),'red'); c.poly([(56,36),(60,37),(56,38)],'cloud'); c.px(53,36,'white')
    c.outline(); return c

def kokeppi():
    c=C()
    c.ell((8,42,56,62),'gray'); c.shade('gray','slate',2); c.ell((14,44,24,48),'silver')
    c.ell((10,16,54,54),'leaf')
    for i in range(22):
        a=i/22*math.pi*2; x=32+22*math.cos(a); y=35+19*math.sin(a)
        if y<50: c.ell((x-3,y-3,x+3,y+3),'leaf')
    c.shade('leaf','green',2)
    for x,y in [(18,24),(28,20),(40,22),(46,30),(16,34),(24,30),(36,28)]: c.line([(x,y),(x+2,y-2)],'lime')
    eyes(c,23,37,32,4,5); smile(c,32,40,2)
    c.ell((15,38,19,41),'blush'); c.ell((45,38,49,41),'blush')
    # タマゴケの 実（まるい 胞子体）
    for x,h in [(22,4),(32,0),(42,6)]:
        c.line([(x,18),(x,h+6)],'brown'); c.ell((x-3,h,x+3,h+6),'lime'); c.px(x-1,h+1,'sprout')
    # 水の しずく
    c.ell((50,10,54,16),'sky'); c.px(51,11,'ice')
    c.outline(); return c

def kokejin():
    c=C()
    c.rect((14,48,26,61),'gray'); c.rect((38,48,50,61),'gray')
    c.ell((6,12,58,54),'gray'); c.ell((0,22,14,46),'gray'); c.ell((50,22,64,46),'gray')
    c.shade('gray','slate',3)
    # こけの マント
    c.ell((8,8,56,28),'leaf')
    for x in range(8,58,6): c.ell((x-3,24,x+3,32),'leaf')
    c.ell((0,20,12,30),'leaf'); c.ell((52,20,64,30),'leaf')
    c.shade('leaf','green',2)
    # むねの 滝
    c.rect((26,30,38,54),'sky'); c.line([(28,30),(28,54)],'ice'); c.line([(33,30),(33,54)],'ice'); c.line([(36,32),(36,54)],'azure')
    c.ell((22,52,42,58),'ice')
    # 目
    c.ell((16,32,23,37),'ink'); c.ell((41,32,48,37),'ink'); c.px(17,33,'mint'); c.px(42,33,'mint')
    for x,h in [(18,0),(32,-2),(46,2)]:
        c.line([(x,10),(x,h+5)],'brown'); c.ell((x-3,h,x+3,h+6),'lime'); c.px(x-1,h+1,'sprout')
    c.outline(); return c

def sakura_shape(c, cx, cy, R, base, inner, rin):
    for y in range(c.n):
        for x in range(c.n):
            dx,dy=x-cx,y-cy; r=math.hypot(dx,dy); th=math.degrees(math.atan2(dy,dx))
            rel=((th+90)%72+72)%72
            if rel>36: rel-=72
            a=abs(rel); rr=R*(0.52+0.48*abs(math.cos(math.radians(a*2.5))))
            if a<7: rr-=R*0.2*(1-a/7)
            if r<=rr: c.rawpx(x,y, inner if r<=rin else base)

def sakurapon():
    c=C()
    sakura_shape(c,31.5,32,30,'blush','blush',0)
    c.shade('blush','berry',2)
    for a in range(5):
        t=math.radians(-90+72*a); c.line([(32+16*math.cos(t),32+16*math.sin(t)),(32+24*math.cos(t),32+24*math.sin(t))],'paper')
    eyes(c,25,35,27,4,6); smile(c,31.5,36,2)
    c.ell((20,34,24,36),'berry'); c.ell((39,34,43,36),'berry')
    for a in range(5):
        t=math.radians(-54+72*a); c.ell((32+15*math.cos(t)-1,32+15*math.sin(t)-1,32+15*math.cos(t)+1,32+15*math.sin(t)+1),'gold')
    c.outline(); return c

def hanaikada():
    c=C()
    c.ell((0,40,63,63),'azure'); c.shade('azure','blue',2)
    for x in range(4,60,8): c.line([(x,58),(x+4,58)],'sky')
    # 水面に うかぶ 花びらの いかだ（1まい ずつ）
    import random; random.seed(3)
    for y in range(40,54,3):
        for x in range(4,60,5):
            if (x-32)**2/900+(y-47)**2/60>1: continue
            ox=random.randint(-1,1); col='blush' if random.random()<0.7 else 'paper'
            c.ell((x+ox-3,y-2,x+ox+3,y+2),col); c.px(x+ox+3,y,'azure')
    # のっている 桜の 花（サクラポンの すがた）
    sk=C(); sakura_shape(sk,31.5,32,30,'blush','blush',0); sk.shade('blush','berry',2)
    small=sk.im.resize((44,44)).crop((0,0,44,44))
    from PIL import Image
    # 小さく 描きなおす
    s2=C(44,44); sakura_shape(s2,21.5,22,20.5,'blush','blush',0); s2.shade('blush','berry',2)
    c.im.alpha_composite(s2.im,(10,2))
    eyes(c,26,35,19,3,5); smile(c,31.5,26,2); c.ell((22,24,25,26),'berry'); c.ell((38,24,41,26),'berry')
    c.outline(); return c

def okamusha():
    c=C()
    c.rect((22,52,28,61),'bark'); c.rect((36,52,42,61),'bark')
    # よろい（ピンクの ひも）
    c.poly([(14,34),(50,34),(54,54),(10,54)],'navy'); c.shade('navy','ink',1)
    for y in (38,42,46,50): c.line([(12,y),(52,y)],'blush')
    c.ell((4,30,18,42),'navy'); c.ell((46,30,60,42),'navy'); c.line([(5,34),(17,34)],'blush'); c.line([(47,34),(59,34)],'blush')
    # 顔と かぶと
    c.ell((20,16,44,36),'skinLight'); c.shade('skinLight','skinMid',1)
    c.poly([(14,22),(18,10),(32,6),(46,10),(50,22),(44,18),(32,15),(20,18)],'navy')
    c.poly([(12,22),(6,26),(14,28),(20,22)],'navy'); c.poly([(52,22),(58,26),(50,28),(44,22)],'navy')
    # 桜の 前立て
    sakura=[(0,-4),(-4,-1),(4,-1),(-3,3),(3,3)]
    for dx,dy in sakura: c.ell((30+dx,4+dy,34+dx,8+dy),'blush')
    c.ell((31,5,33,7),'gold')
    eyes(c,25,35,23,4,5); c.line([(30,32),(34,32)],'ink'); c.ell((22,29,25,31),'blush'); c.ell((39,29,42,31),'blush')
    # 桜の 枝
    c.line([(52,44),(60,10)],'bark',2)
    for x,y in [(58,14),(56,22),(60,26),(54,32)]: c.ell((x-3,y-3,x+3,y+3),'blush'); c.px(x,y,'paper')
    c.ell((50,40,56,46),'skinLight')
    c.outline(); return c

if __name__=='__main__':
    for name,fn in [('ブナッコ',bunakko),('ブナタイジュ',bunataiju),('コケッピ',kokeppi),('オイラセコケジン',kokejin),('サクラポン',sakurapon),('ハナイカダ',hanaikada),('オウカムシャ',okamusha)]:
        OUT[name]=fn().im
    sheet(list(OUT.items()),OUTDIR+'/gC.png',scale=3,cols=4)
