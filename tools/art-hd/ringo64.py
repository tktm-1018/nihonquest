import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
OUTDIR=__import__('os').environ.get('OUT','/tmp/art-hd')
from px import C, NQ
def ringoron():
    c=C()
# 足
    c.ell((19,53,28,60),'brick'); c.ell((36,53,45,60),'brick')
# からだ（2つの肩＋下すぼまり）
    c.ell((7,15,39,55),'red'); c.ell((25,15,57,55),'red'); c.ell((12,26,52,58),'red'); c.rect((20,18,44,30),'red')
    c.shade('red','brick',depth=3)
# 上のくぼみ
    c.ell((27,15,37,21),'brick'); c.ell((29,14,35,18),'brick')
# 軸
    c.line([(32,18),(33,12),(35,6)],'bark',2); c.px(35,5,'brown'); c.px(32,17,'brown')
# 葉
    c.poly([(35,10),(40,5),(47,3),(53,4),(50,9),(44,12),(38,12)],'leaf')
    c.line([(37,11),(44,8),(51,5)],'green'); c.poly([(40,6),(46,4),(42,7)],'lime')
# つや
    c.ell((13,24,19,33),'apricot'); c.ell((14,25,17,29),'white')
# 果点（小さな点）
    for x,y in [(22,22),(42,24),(48,32),(12,40),(26,50),(40,50),(50,44),(18,30),(46,40)]: c.px(x,y,'cream')
# 顔
    for ex in (21,38):
        c.ell((ex,31,ex+5,39),'ink'); c.rect((ex+1,32,ex+2,33),'white')
    c.ell((14,40,20,43),'blush'); c.ell((44,40,50,43),'blush')
    for x,y in [(28,42),(29,43),(30,44),(31,44),(32,44),(33,44),(34,43),(35,42)]: c.px(x,y,'ink')
    c.px(31,45,'berry'); c.px(32,45,'berry')
    c.outline()
    return c
if __name__=='__main__':
    ringoron().save(OUTDIR+'/ringo64.png')
