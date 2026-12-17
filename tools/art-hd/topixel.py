"""ChatGPT の キャラ画像 → NQ-48 の ドット絵（64×64 など）。使い方は README。"""
import os, sys, colorsys
from collections import deque, Counter
from PIL import Image
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from px import NQ
PAL={k:tuple(int(v[i:i+2],16) for i in (1,3,5)) for k,v in NQ.items()}

def remove_bg(im, clear_rects=(), holes=(), hole_min=0):
    im=im.convert('RGBA'); w,h=im.size; p=im.load()
    for x0,y0,x1,y1 in clear_rects:
        for y in range(y0,y1):
            for x in range(max(0,x0),min(w,x1)):
                if 0<=y<h: p[x,y]=(255,255,255,255)
    def bgish(c):
        r,g,b,_=c; mx,mn=max(r,g,b),min(r,g,b)
        return mx>150 and (mx-mn)<28
    seen=bytearray(w*h); q=deque()
    for x in range(w): q.append((x,0)); q.append((x,h-1))
    for y in range(h): q.append((0,y)); q.append((w-1,y))
    q.extend(holes)  # 輪っかの 内がわ など、まわりを 線で かこまれた 背景（元画像の 座標）
    while q:
        x,y=q.popleft()
        if not(0<=x<w and 0<=y<h) or seen[y*w+x]: continue
        seen[y*w+x]=1
        if not bgish(p[x,y]): continue
        p[x,y]=(0,0,0,0)
        q.extend(((x+1,y),(x-1,y),(x,y+1),(x,y-1)))
    if hole_min:  # かこまれた 背景（まっ白で hole_min 画素 以上の かたまり）も ぬく
        def pure(c): return min(c[:3])>=246
        for y0 in range(h):
            for x0 in range(w):
                if seen[y0*w+x0] or not pure(p[x0,y0]): continue
                comp=[]; st=[(x0,y0)]; seen[y0*w+x0]=1
                while st:
                    x,y=st.pop(); comp.append((x,y))
                    for nx,ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                        if 0<=nx<w and 0<=ny<h and not seen[ny*w+nx] and pure(p[nx,ny]):
                            seen[ny*w+nx]=1; st.append((nx,ny))
                if len(comp)>=hole_min:
                    for x,y in comp: p[x,y]=(0,0,0,0)
    return im

def dist(a,b):
    r=(a[0]+b[0])/2; dr,dg,db=a[0]-b[0],a[1]-b[1],a[2]-b[2]
    return (2+r/256)*dr*dr+4*dg*dg+(2+(255-r)/256)*db*db

def nearest(c, keys):
    return min(keys, key=lambda k: dist(c,PAL[k]))

def convert(src, size=64, fill=0.94, inset=16, k_colors=13, max_colors=14, clear_rects=(), holes=(), hole_min=0, dark_lum=35, dark_frac=0.3, blur=0, dark_chroma=60, thin_lum=int(os.environ.get('THIN_LUM',110)), thin_frac=float(os.environ.get('THIN_FRAC',0.22)), feat_lum=int(os.environ.get('FEAT_LUM',90)), feat_max=float(os.environ.get('FEAT_MAX',0.006)), exclude=('skinLight','skinMid','skinDark','hairBlond','hairBrown','hairBlack','denim','night')):
    src_im=Image.open(src).convert('RGBA'); W,H=src_im.size
    inset=round(W*0.02)
    src_im=src_im.crop((inset,inset,W-inset,H-inset))
    im=remove_bg(src_im, [(x0-inset,y0-inset,x1-inset,y1-inset) for x0,y0,x1,y1 in clear_rects], [(x-inset,y-inset) for x,y in holes], hole_min)
    im=im.crop(im.getbbox())
    w,h=im.size; t=round(size*fill); s=t/max(w,h)
    nw,nh=max(1,round(w*s)),max(1,round(h*s))
    exclude=tuple(exclude)+tuple(x for x in os.environ.get('EXCLUDE','').split(',') if x)
    keys=[k for k in PAL if k not in exclude]
    # 元画像を 先に 少ない色へ（ノイズを 減らす）
    rgb=Image.new('RGB',im.size,(255,255,255)); rgb.paste(im,mask=im.split()[3])
    if blur:  # グラデーションや 細かい しぶきを ならしてから 色を えらぶ（暗い 線の 判定は ぼかす 前の 画像で）
        from PIL import ImageFilter
        lines=rgb.point(lambda v: min(255,v//16*16+8)).load()
        rgb=rgb.filter(ImageFilter.GaussianBlur(blur))
    # 細い 暗い 線（輪郭・目・まゆ）を 見つける：暗い 画素の うち、5×5 の オープニングで 消えるもの＝細い もの
    from PIL import ImageFilter
    src_rgb=Image.new('RGB',im.size,(255,255,255)); src_rgb.paste(im,mask=im.split()[3])
    lumim=src_rgb.convert('L')
    dk=lumim.point(lambda v: 255 if v<thin_lum else 0)
    opened=dk.filter(ImageFilter.MinFilter(5)).filter(ImageFilter.MaxFilter(5))
    tp=dk.load(); op_=opened.load()
    q=rgb.point(lambda v: min(255,v//16*16+8))
    qp=q.load(); ap=im.load()
    grid=[[None]*nw for _ in range(nh)]
    for y in range(nh):
        for x in range(nw):
            x0,x1=int(x/s),max(int(x/s)+1,int((x+1)/s)); y0,y1=int(y/s),max(int(y/s)+1,int((y+1)/s))
            cnt=Counter(); dark=0; tot=0; opaque=0; thin=0
            for yy in range(y0,min(y1,h)):
                for xx in range(x0,min(x1,w)):
                    tot+=1
                    if ap[xx,yy][3]<128: continue
                    opaque+=1; c=qp[xx,yy]; d=lines[xx,yy] if blur else c; lum=0.3*d[0]+0.59*d[1]+0.11*d[2]
                    if tp[xx,yy] and not op_[xx,yy]: thin+=1
                    if lum<dark_lum or (lum<52 and max(d)-min(d)<dark_chroma): dark+=1
                    else: cnt[c]+=1
            if opaque*2<tot: continue
            if dark>=tot*dark_frac or not cnt or (thin_frac and thin>=tot*thin_frac): grid[y][x]='ink'; continue
            grid[y][x]=cnt.most_common(1)[0][0]
    # 目・口・まゆ など、小さな 暗い かたまり（輪郭線と つながっていない もの）は 1 マスでも ink で のこす
    if feat_max:
        fl=lumim.load(); seen=bytearray(w*h); amax=feat_max*w*h; cell=1/s
        for y0 in range(h):
            for x0 in range(w):
                if seen[y0*w+x0] or ap[x0,y0][3]<128 or fl[x0,y0]>=feat_lum: continue
                comp=[]; st=[(x0,y0)]; seen[y0*w+x0]=1
                while st:
                    x,y=st.pop(); comp.append((x,y))
                    if len(comp)>amax+1: pass
                    for nx,ny in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                        if 0<=nx<w and 0<=ny<h and not seen[ny*w+nx] and ap[nx,ny][3]>=128 and fl[nx,ny]<feat_lum:
                            seen[ny*w+nx]=1; st.append((nx,ny))
                if not(4<=len(comp)<=amax): continue
                per=Counter((min(nw-1,int(x*s)),min(nh-1,int(y*s))) for x,y in comp)
                best=per.most_common(1)[0][0]
                for (cx,cy),n in per.items():
                    if ((cx,cy)==best or n>=0.12*cell*cell) and grid[cy][cx]: grid[cy][cx]='ink'
    # k-means（k-means++ の 初期値）で 色を まとめてから NQ-48 へ。各マスは 最頻色なので 口の ピンクなど 小さな 差し色も のこる
    pts=[(y,x) for y in range(nh) for x in range(nw) if isinstance(grid[y][x],tuple)]
    allc=[grid[y][x] for y,x in pts]; cents=[max(set(allc),key=allc.count)]
    while len(cents)<min(k_colors,len(set(allc))):
        cents.append(max(allc,key=lambda c: min(dist(c,q) for q in cents)))
    for _ in range(12):
        groups=[[] for _ in cents]
        for c in allc: groups[min(range(len(cents)),key=lambda j: dist(c,cents[j]))].append(c)
        cents=[tuple(sum(v[i] for v in g)/len(g) for i in range(3)) if g else cents[j] for j,g in enumerate(groups)]
    cmap=[nearest(c,keys) for c in cents]
    for y,x in pts:
        c=grid[y][x]; grid[y][x]=cmap[min(range(len(cents)),key=lambda j: dist(c,cents[j]))]
    # ノイズ取り：まわり 8 マスの 多数派と ちがう 孤立した 色を そろえる（ink は のこす）
    for _ in range(2):
        g2=[row[:] for row in grid]
        for y in range(nh):
            for x in range(nw):
                c=grid[y][x]
                if not c or c=='ink': continue
                nb=Counter(grid[y+dy][x+dx] for dy in (-1,0,1) for dx in (-1,0,1) if (dx or dy) and 0<=y+dy<nh and 0<=x+dx<nw and grid[y+dy][x+dx] not in (None,'ink'))
                if nb and nb[c]<=1 and nb.most_common(1)[0][1]>=4: g2[y][x]=nb.most_common(1)[0][0]
        grid=g2
    cnt=Counter(c for row in grid for c in row if c)
    keep=[k for k,_ in cnt.most_common() if k!='ink'][:max_colors-1]+['ink']
    for y in range(nh):
        for x in range(nw):
            c=grid[y][x]
            if c and c not in keep: grid[y][x]=nearest(PAL[c],keep)
    # ふちの 暗い にじみは ink に
    for y in range(nh):
        for x in range(nw):
            c=grid[y][x]
            if not c or c=='ink': continue
            edge=any(not(0<=x+dx<nw and 0<=y+dy<nh) or grid[y+dy][x+dx] is None for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)))
            r,g,b=PAL[c]
            if edge and 0.3*r+0.59*g+0.11*b<95: grid[y][x]='ink'
    out=Image.new('RGBA',(size,size),(0,0,0,0)); op=out.load()
    ox=(size-nw)//2; oy=size-1-nh
    for y in range(nh):
        for x in range(nw):
            if grid[y][x]: op[ox+x,oy+y]=PAL[grid[y][x]]+(255,)
    # 外周 1px を ink（NOOUTLINE=1 なら 付けない：ゲームでは designGrid が 付ける）
    if os.environ.get('NOOUTLINE'): return out
    m=[[op[x,y][3]>0 for x in range(size)] for y in range(size)]
    for y in range(size):
        for x in range(size):
            if m[y][x]: continue
            if any(0<=x+dx<size and 0<=y+dy<size and m[y+dy][x+dx] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): op[x,y]=PAL['ink']+(255,)
    return out

if __name__=='__main__':
    src,dst=sys.argv[1],sys.argv[2]; size=int(sys.argv[3]) if len(sys.argv)>3 else 64
    im=convert(src,size); im.save(dst)
    bg=Image.new('RGBA',im.size,(200,210,220,255)); bg.alpha_composite(im); bg.resize((size*6,size*6),Image.NEAREST).save(dst.replace('.png','_x6.png'))
