"""ChatGPT で 作った 元画像 → tools/art-hd/gpt/<id>.png（輪郭なし。輪郭は ゲーム側の designGrid が 付ける）。
元画像は プロジェクトファイル aomori/gpt-src/（約 440px の 白背景 PNG）。
  SRC=/mnt/project-files/aomori/gpt-src python3 tools/art-hd/gpt_build.py
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['NOOUTLINE'] = '1'
from topixel import convert

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.environ.get('SRC', '/mnt/project-files/aomori/gpt-src')
# id: (元画像の 名前, 大きさ, 使わない 色)
D = {
    'aomori-ringoron': ('ringoron', 64, ()), 'aomori-ringo-knight': ('ringo-knight', 64, ()),
    'aomori-nebutan': ('nebutan', 64, ()), 'aomori-nebuta-musha': ('nebuta-musha', 64, ()),
    'aomori-nebuta-taisho': ('nebuta-taisho', 64, ()), 'aomori-midboss-nebuta-taisho': ('nebuta-taisho', 80, ()),
    'aomori-magurodo': ('magurodo', 64, ()), 'aomori-kuro-magurodo': ('kuro-magurodo', 64, ()),
    'aomori-doguukun': ('doguukun', 64, ()), 'aomori-dogu-jin': ('dogu-jin', 64, ()),
    'aomori-itakodori': ('itakodori', 64, ()), 'aomori-kaza-mimizuku': ('kaza-mimizuku', 64, ()),
    'aomori-himemassu': ('himemassu', 64, ()), 'aomori-himemasu-lord': ('himemasu-lord', 64, ()),
    'aomori-hachiro-ryu': ('hachiro-ryu', 64, ()),
    'aomori-bunakko': ('bunakko', 64, ()), 'aomori-buna-taiju': ('buna-taiju', 64, ('beige', 'paper', 'sand', 'cream')),
    'aomori-kokeppi': ('kokeppi', 64, ()), 'aomori-oirase-kokejin': ('oirase-kokejin', 64, ()),
    'aomori-sakurapon': ('sakurapon', 64, ()), 'aomori-hanaikada': ('hanaikada', 64, ()), 'aomori-oka-musha': ('oka-musha', 64, ()),
    'aomori-senbein': ('senbein', 64, ()), 'aomori-nabe-shogun': ('nabe-shogun', 64, ()),
    'aomori-tsugaru-nurin': ('tsugaru-nurin', 64, ()), 'aomori-nuri-kagayaki': ('nuri-kagayaki', 64, ()),
    'aomori-umi-nyan': ('umi-nyan', 64, ()), 'aomori-umineko-taicho': ('umineko-taicho', 64, ()),
    'aomori-boss-tsugaru-no-nushi': ('boss-tsugaru-no-nushi', 96, ()),
    'aomori-boss-tsugaru-no-nushi.p0': ('boss-tsugaru-no-nushi.p0', 96, ()),
    'aomori-lastboss-tsugaru-tamenobu': ('lastboss-tsugaru-tamenobu', 96, ('brick',)),
}
DEFAULT_EX = ('skinLight', 'skinMid', 'skinDark', 'hairBlond', 'hairBrown', 'hairBlack', 'denim', 'night')

if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'gpt'), exist_ok=True)
    for key, (name, size, ex) in D.items():
        im = convert(os.path.join(SRC, name + '.png'), size, exclude=DEFAULT_EX + ex)
        im.save(os.path.join(HERE, 'gpt', key + '.png'))
        print(key, size)
