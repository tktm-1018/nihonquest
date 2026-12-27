import os, sys, json; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from px import C, NQ
import ringo64, gA, gB, gC, gD, gE
D = {
 'aomori-ringoron': (ringo64.ringoron, 64), 'aomori-ringo-knight': (gA.ringo_knight, 64),
 'aomori-nebutan': (gA.nebutan, 64), 'aomori-nebuta-musha': (lambda: gA.nebuta_musha(), 64),
 'aomori-nebuta-taisho': (lambda: gA.nebuta_musha(flames=True,big=True), 64),
 'aomori-magurodo': (gA.magurodo, 64), 'aomori-kuro-magurodo': (lambda: gA.magurodo(True), 64),
 'aomori-doguukun': (gB.doguukun, 64), 'aomori-dogu-jin': (gB.dogujin, 64),
 'aomori-itakodori': (gB.itakodori, 64), 'aomori-kaza-mimizuku': (gB.kazamimizuku, 64),
 'aomori-himemassu': (gB.himemassu, 64), 'aomori-himemasu-lord': (gB.himemasu_lord, 64), 'aomori-hachiro-ryu': (gB.hachiro, 64),
 'aomori-bunakko': (gC.bunakko, 64), 'aomori-buna-taiju': (gC.bunataiju, 64), 'aomori-kokeppi': (gC.kokeppi, 64),
 'aomori-oirase-kokejin': (gC.kokejin, 64), 'aomori-sakurapon': (gC.sakurapon, 64), 'aomori-hanaikada': (gC.hanaikada, 64),
 'aomori-oka-musha': (gC.okamusha, 64), 'aomori-senbein': (gD.senbein, 64), 'aomori-nabe-shogun': (gD.nabeshogun, 64),
 'aomori-tsugaru-nurin': (gD.nurin, 64), 'aomori-nuri-kagayaki': (gD.kagayaki, 64),
 'aomori-umi-nyan': (gD.umi_nyan, 64), 'aomori-umineko-taicho': (lambda: gD.umi_nyan(True), 64),
 'aomori-midboss-nebuta-taisho': (lambda: gE.nebuta_musha(80,flames=True,big=True), 80),
 'aomori-boss-tsugaru-no-nushi': (lambda: gE.nushi(0), 96), 'aomori-boss-tsugaru-no-nushi.p0': (lambda: gE.nushi(1), 96),
 'aomori-lastboss-tsugaru-tamenobu': (gE.tamenobu, 96),
}
inv = {}
for k,v in NQ.items(): inv[tuple(int(v[i:i+2],16) for i in (1,3,5))]=k
CH='ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijklmnpqrstuvwxyz'
OUT=os.environ.get('OUT','/tmp/art-hd'); os.makedirs(OUT, exist_ok=True)
ROOT=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..'))

def render(key, fn, size):
    im=fn().im
    if im.width!=size:
        canvas=Image.new('RGBA',(size,size),(0,0,0,0)); canvas.alpha_composite(im,((size-im.width)//2, size-im.height)); im=canvas
    # 足もとを 下端に そろえる（docs/06：足の裏は 下端から 0〜2 ドット。輪郭の 1 ドットを のこす）
    bottom=im.getbbox()[3]-1; want=size-1-(1 if os.environ.get('NOOUTLINE') else 0)
    if bottom<want:
        moved=Image.new('RGBA',(size,size),(0,0,0,0)); moved.alpha_composite(im,(0,want-bottom)); im=moved
    return im

def to_ts(designs):
    L=['/**',' * 青森のモンスター 高解像度版（通常 64×64、中ボス 80、県ボス・ラスボス 96）。docs/06 の規格の 2 倍の細かさ（res: 2）。',' * 画面での大きさは 32×32 版と ほぼ同じに なるよう、表示側で 倍率を 半分に する（Battle の hdScale）。',' * モチーフの 調査と 形の ポイントは Claude Doc「青森キャラ モチーフ設計書」。',' * 自動生成：NOOUTLINE=1 python3 tools/art-hd/export.py ts（手で 直さない）。外周の ink は designGrid が 付ける。',' */',"import { NQ } from '../palette';","import type { MonsterDesign } from './design';",'']
    names={}
    for key,v in designs.items():
        var='hd_'+key.replace('aomori-','').replace('.','_').replace('-','_')
        var=''.join(p if i==0 else p.capitalize() for i,p in enumerate(var.split('_')))
        names[key]=var
        cols=', '.join(f"{ch}: NQ.{n}" for ch,n in v['colors'].items())
        L += [f'const {var}: MonsterDesign = {{', f"  size: {v['size']},", '  res: 2,', f'  colors: {{ {cols} }},', '  layers: [', '    {', '      rows: [']
        L += [f"        '{r}'," for r in v['rows']]
        L += ['      ],', '    },', '  ],', '};', '']
    L.append('export const AOMORI_HD: Readonly<Record<string, MonsterDesign>> = {')
    for k,var in names.items(): L.append(f"  '{k}': {var},")
    L.append('};')
    return '\n'.join(L)+'\n'

mode=sys.argv[1] if len(sys.argv)>1 else 'png'
designs={}
for key,(fn,size) in D.items():
    im=render(key, fn, size)
    if mode=='png':
        im.save(f'{OUT}/{key}.png'); continue
    px=im.load(); cmap={}; rows=[]
    for y in range(size):
        r=''
        for x in range(size):
            p=px[x,y]
            if p[3]==0: r+='.'; continue
            name=inv[p[:3]]
            if name=='ink': r+='o'; continue
            if name not in cmap: cmap[name]=CH[len(cmap)]
            r+=cmap[name]
        rows.append(r)
    designs[key]=dict(size=size, colors={v:k for k,v in cmap.items()}, rows=rows)
if mode=='ts':
    assert os.environ.get('NOOUTLINE'), 'ts は NOOUTLINE=1 で（輪郭は designGrid が 付ける）'
    open(os.path.join(ROOT,'src/rendering/monsters/aomoriHd.ts'),'w').write(to_ts(designs))
