"""tools/art-hd/gpt/*.png → src/rendering/monsters/<県>Hd.ts（自動生成）。
  python3 tools/art-hd/gpt_export.py [県...]
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
from px import NQ
from gpt_build import D

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
INV = {tuple(int(v[i:i + 2], 16) for i in (1, 3, 5)): k for k, v in NQ.items()}
CH = 'ABCDEFGHIJKLMNPQRSTUVWXYZabcdefghijklmnpqrstuvwxyz'


def grid(key):
    im = Image.open(os.path.join(HERE, 'gpt', key + '.png')).convert('RGBA'); px = im.load(); size = im.width
    cmap = {}; rows = []
    for y in range(size):
        r = ''
        for x in range(size):
            p = px[x, y]
            if p[3] == 0: r += '.'; continue
            name = INV[p[:3]]
            if name == 'ink': r += 'o'; continue
            if name not in cmap: cmap[name] = CH[len(cmap)]
            r += cmap[name]
        rows.append(r)
    return dict(size=size, colors={v: k for k, v in cmap.items()}, rows=rows)


PREF_JA = {'aomori': '青森', 'iwate': '岩手', 'miyagi': '宮城', 'akita': '秋田', 'yamagata': '山形', 'fukushima': '福島', 'ibaraki': '茨城', 'tochigi': '栃木', 'gunma': '群馬', 'saitama': '埼玉', 'chiba': '千葉'}


def to_ts(pref, designs):
    L = ['/**',
         f' * {PREF_JA.get(pref, pref)}のモンスター 高解像度版（通常 64×64、中ボス 80、県ボス・ラスボス 96）。docs/06 の規格の 2 倍の細かさ（res: 2）。',
         ' * 画面での大きさは 32×32 版と ほぼ同じに なるよう、表示側で 倍率を 半分に する（Battle の hdScale）。',
         ' * 絵は ChatGPT で 作った キャラ画像を tools/art-hd/topixel.py で NQ-48 の ドット絵に したもの。',
         ' * 自動生成：python3 tools/art-hd/gpt_export.py（手で 直さない）。外周の ink は designGrid が 付ける（64×64 は outline: false：外周は 絵の 中で うすい 色に して ある）。',
         ' */', "import { NQ } from '../palette';", "import type { MonsterDesign } from './design';", '']
    names = {}
    for key, v in designs.items():
        var = 'hd_' + key.replace(pref + '-', '').replace('.', '_').replace('-', '_')
        var = ''.join(p if i == 0 else p.capitalize() for i, p in enumerate(var.split('_')))
        names[key] = var
        cols = ', '.join(f"{ch}: NQ.{n}" for ch, n in v['colors'].items())
        L += [f'const {var}: MonsterDesign = {{', f"  size: {v['size']},", '  res: 2,'] + (['  outline: false,'] if v['size'] == 64 else []) + [f'  colors: {{ {cols} }},', '  layers: [', '    {', '      rows: [']
        L += [f"        '{r}'," for r in v['rows']]
        L += ['      ],', '    },', '  ],', '};', '']
    L.append(f'export const {pref.upper()}_HD: Readonly<Record<string, MonsterDesign>> = {{')
    for k, var in names.items(): L.append(f"  '{k}': {var},")
    L.append('};')
    return '\n'.join(L) + '\n'


if __name__ == '__main__':
    prefs = sys.argv[1:] or sorted({k.split('-')[0] for k in D})
    for pref in prefs:
        designs = {k: grid(k) for k in D if k.split('-')[0] == pref and os.path.exists(os.path.join(HERE, 'gpt', k + '.png'))}
        out = os.path.join(ROOT, f'src/rendering/monsters/{pref}Hd.ts')
        open(out, 'w').write(to_ts(pref, designs))
        print('wrote', out, len(designs))
