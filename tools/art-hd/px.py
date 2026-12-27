# 64x64 pixel art helper: NQ-48 palette, no antialias
from PIL import Image, ImageDraw
NQ=dict(ink='#1a1428',night='#2e2a45',slate='#4a5063',gray='#6b6f80',silver='#a3aabb',cloud='#d2d7e2',paper='#f4f1e8',white='#ffffff',brick='#a8341f',red='#e5484d',vermilion='#f0603c',apricot='#ff9e5e',gold='#ffd23f',ochre='#c79a1a',yellow='#ffd447',cream='#fff3a3',forest='#1f5a2e',green='#2a7a36',leaf='#4cbf4c',lime='#8fe36f',sprout='#e8f7a0',teal='#2c8b80',aqua='#58d0bd',mint='#a4f0e2',navy='#1a2b5e',blue='#1f4fa3',azure='#3d8ef0',sky='#80c6ff',ice='#c8f4ff',denim='#34406b',indigo='#3a2672',violet='#6e4fc4',lavender='#a28be6',bark='#3a2a22',brown='#7a5230',tan='#c08a55',sand='#e2b27a',beige='#f4dfb3',skinLight='#f6d2b0',skinMid='#e0ac7e',skinDark='#a86e4a',hairBrown='#5a3a22',hairBlack='#2b2440',hairBlond='#d9a441',blush='#ff8fb1',berry='#c2405a',orange='#f2a93b',amber='#b8741f')
class C:
    def __init__(s,n=64,base=64):
        s.n=n; s.k=n/base; s.im=Image.new('RGBA',(n,n),(0,0,0,0)); s.d=ImageDraw.Draw(s.im)
    def _b(s,b): return [round(v*s.k) for v in b]
    def _p(s,pts): return [(round(x*s.k),round(y*s.k)) for x,y in pts]
    def ell(s,box,c): s.d.ellipse(s._b(box),fill=NQ[c])
    def poly(s,pts,c): s.d.polygon(s._p(pts),fill=NQ[c])
    def rect(s,box,c): s.d.rectangle(s._b(box),fill=NQ[c])
    def px(s,x,y,c):
        x,y=round(x*s.k),round(y*s.k)
        if 0<=x<s.n and 0<=y<s.n: s.im.putpixel((x,y),s._rgb(c))
    def rawpx(s,x,y,c):
        if 0<=x<s.n and 0<=y<s.n: s.im.putpixel((x,y),s._rgb(c))
    def line(s,pts,c,w=1): s.d.line(s._p(pts),fill=NQ[c],width=max(1,round(w*s.k)))
    def _rgb(s,c): h=NQ[c]; return (int(h[1:3],16),int(h[3:5],16),int(h[5:7],16),255)
    def get(s,x,y): return s.im.getpixel((x,y))
    def mask(s): return [[s.im.getpixel((x,y))[3]>0 for x in range(s.n)] for y in range(s.n)]
    def shade(s, base, dark, depth=2, light=None, ldepth=2):
        """右と下のふち depth を dark、左上のふちを light に（base 色のマスだけ）"""
        b=s._rgb(base); px=s.im.load(); n=s.n; src=[[px[x,y] for x in range(n)] for y in range(n)]
        def out(x,y): return not(0<=x<n and 0<=y<n) or src[y][x]!=b
        for y in range(n):
            for x in range(n):
                if src[y][x]!=b: continue
                if any(out(x+k,y) or out(x,y+k) or out(x+k,y+k) for k in range(1,depth+1)): px[x,y]=s._rgb(dark)
                elif light and any(out(x-k,y) or out(x,y-k) for k in range(1,ldepth+1)) : px[x,y]=s._rgb(light)
    def outline(s, c='ink'):
        import os
        if os.environ.get('NOOUTLINE'): return
        m=s.mask(); n=s.n
        for y in range(n):
            for x in range(n):
                if m[y][x]: continue
                if any(0<=x+dx<n and 0<=y+dy<n and m[y+dy][x+dx] for dx,dy in ((1,0),(-1,0),(0,1),(0,-1))): s.rawpx(x,y,c)
    def save(s,p): s.im.save(p)

def paint(c, rows, cols, x0=0, y0=0, mirror=False):
    for y,row in enumerate(rows):
        for x,ch in enumerate(row):
            if ch=='.': continue
            col = 'ink' if ch=='o' else cols[ch]
            c.rawpx(x0+x,y0+y,col)
            if mirror: c.rawpx(c.n-1-(x0+x),y0+y,col)

def eyes(c, lx, rx, y, w=4, h=6, hi='white'):
    for ex in (lx, rx):
        c.ell((ex,y,ex+w-1,y+h-1),'ink'); c.rect((ex+1,y+1,ex+1+(w>4),y+2),hi)

def smile(c, cx, y, w=3):
    for i in range(-w, w+1):
        yy = y + (1 if abs(i) < w else 0)
        c.px(cx+i, yy, 'ink')

def sheet(items, path, scale=4, cols=6):
    from PIL import Image, ImageDraw, ImageFont
    f=ImageFont.truetype('/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf',20)
    cw = max(im.width for _,im in items)*scale+20; ch = max(im.height for _,im in items)*scale+44
    rows=(len(items)+cols-1)//cols
    out=Image.new('RGBA',(cols*cw, rows*ch),(20,20,30,255)); d=ImageDraw.Draw(out)
    for i,(name,im) in enumerate(items):
        x=(i%cols)*cw+10; y=(i//cols)*ch+6
        bg=Image.new('RGBA',(im.width*scale, im.height*scale),(10,11,26,255)); bg.alpha_composite(im.resize((im.width*scale, im.height*scale),Image.NEAREST))
        out.paste(bg,(x,y)); d.text((x, y+im.height*scale+4), name, fill='#ffffff', font=f)
    out.save(path)
