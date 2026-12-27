"""ChatGPT で 作った 元画像 → tools/art-hd/gpt/<id>.png（輪郭なし。輪郭は ゲーム側の designGrid が 付ける）。
元画像は プロジェクトファイル aomori/gpt-src/（約 440px の 白背景 PNG）。
  python3 tools/art-hd/gpt_build.py [県...]   （元画像は /mnt/project-files/<県>/gpt-src/）
"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
os.environ['NOOUTLINE'] = '1'
from topixel import convert, PAL
import fixes
import eyes
import soft_outline

HERE = os.path.dirname(os.path.abspath(__file__))
SRC_ROOT = os.environ.get('SRC_ROOT', '/mnt/project-files')
# id: (元画像の 名前, 大きさ, 使わない 色)。元画像は SRC_ROOT/<県>/gpt-src/<名前>.png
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
D.update({
    'iwate-iwa-kamoshika': ('iwa-kamoshika', 64, ()), 'iwate-hayate-kamoshika': ('hayate-kamoshika', 64, ()),
    'iwate-shirahamaru': ('shirahamaru', 64, ()), 'iwate-jodoiwa': ('jodoiwa', 64, ()), 'iwate-gokuraku-o': ('gokuraku-o', 64, ()),
    'iwate-ryusen-uo': ('ryusen-uo', 64, ()), 'iwate-dragon-blue': ('dragon-blue', 64, ()), 'iwate-izumiko': ('izumiko', 64, ()),
    'iwate-tono-kappa': ('tono-kappa', 64, ()), 'iwate-oo-kappa': ('oo-kappa', 64, ()),
    'iwate-undaman': ('undaman', 64, ()), 'iwate-geibi-shishi': ('geibi-shishi', 64, ()),
    'iwate-reimenbo': ('reimenbo', 64, ()), 'iwate-men-daio': ('men-daio', 64, ()),
    'iwate-wakamekko': ('wakamekko', 64, ()), 'iwate-wakame-ryu': ('wakame-ryu', 64, ()),
    'iwate-wankosobat': ('wankosobat', 64, ()), 'iwate-okawari-bat': ('okawari-bat', 64, ()),
    'iwate-yukipocchi': ('yukipocchi', 64, ()), 'iwate-yuki-kairo': ('yuki-kairo', 64, ()), 'iwate-hachimantaitan': ('hachimantaitan', 64, ()),
    'iwate-kagurabi': ('kagurabi', 64, ()), 'iwate-kodamaru': ('kodamaru', 64, ()),
    'iwate-midboss-tetsubin-game': ('midboss-tetsubin-game', 80, ('amber', 'orange')),
    'iwate-midboss-tetsubin-game.p0': ('midboss-tetsubin-game.p0', 80, ('amber', 'orange', 'yellow', 'tan')),
    'iwate-boss-konjiki-no-tora': ('boss-konjiki-no-tora', 96, ()),
    'iwate-boss-konjiki-no-tora.p0': ('boss-konjiki-no-tora.p0', 96, ()),
    'iwate-lastboss-minamoto-yoshitsune': ('lastboss-minamoto-yoshitsune', 96, ()),
})
D.update({
    'miyagi-sasakama-uo': ('sasakama-uo', 64, ()), 'miyagi-sasakama-bushi': ('sasakama-bushi', 64, ()),
    'miyagi-zundamaru': ('zundamaru', 64, ('yellow', 'gold', 'cream')), 'miyagi-zundagon': ('zundagon', 64, ('yellow', 'gold', 'cream', 'orange', 'amber', 'ochre', 'apricot')),
    'miyagi-kokeshina': ('kokeshina', 64, ()), 'miyagi-kokeshi-hime': ('kokeshi-hime', 64, ()),
    'miyagi-shiratorin': ('shiratorin', 64, ()), 'miyagi-oohakucho': ('oohakucho', 64, ()),
    'miyagi-tanyakki': ('tanyakki', 64, ()), 'miyagi-oo-sumibitan': ('oo-sumibitan', 64, ()),
    'miyagi-samecchi': ('samecchi', 64, ()), 'miyagi-kesen-zame': ('kesen-zame', 64, ()), 'miyagi-fukahire-ou': ('fukahire-ou', 64, ()),
    'miyagi-momippi': ('momippi', 64, ()), 'miyagi-tsumuji-momiji': ('tsumuji-momiji', 64, ()), 'miyagi-naruko-fujin': ('naruko-fujin', 64, ()),
    'miyagi-matsukojima': ('matsukojima', 64, ()), 'miyagi-niojiman': ('niojiman', 64, ()),
    'miyagi-kakikko': ('kakikko', 64, ()), 'miyagi-miyagi-gaking': ('miyagi-gaking', 64, ()),
    'miyagi-midboss-tanabata-dori': ('midboss-tanabata-dori', 80, ()),
    'miyagi-boss-mikazuki-shogun': ('boss-mikazuki-shogun', 96, ('yellow',)),
    'miyagi-boss-mikazuki-shogun.p0': ('boss-mikazuki-shogun.p0', 96, ('yellow',)),
    'miyagi-lastboss-date-masamune': ('lastboss-date-masamune', 96, ('yellow',)),
})
D.update({
    'akita-kiritanpon': ('kiritanpon', 64, ()),
    'akita-kiritanpo-nabe': ('kiritanpo-nabe', 64, ()),
    'akita-magewappan': ('magewappan', 64, ()),
    'akita-wappa-toride': ('wappa-toride', 64, ()),
    'akita-akitainu': ('akitainu', 64, ()),
    'akita-chuken-maru': ('chuken-maru', 64, ()),
    'akita-hanabii': ('hanabii', 64, ()),
    'akita-oodama-hanabi': ('oodama-hanabi', 64, ()),
    'akita-kunikko': ('kunikko', 64, ()),
    'akita-ruri-iro-masu': ('ruri-iro-masu', 64, ()),
    'akita-tatsuko-hime': ('tatsuko-hime', 64, ()),
    'akita-kometsubun': ('kometsubun', 64, ()),
    'akita-inaho-kakashi': ('inaho-kakashi', 64, ()),
    'akita-minori-oh': ('minori-oh', 64, ()),
    'akita-chokaikko': ('chokaikko', 64, ()),
    'akita-dewa-fuji-maru': ('dewa-fuji-maru', 64, ()),
    'akita-inaniwan': ('inaniwan', 64, ()),
    'akita-hagoromo-udon': ('hagoromo-udon', 64, ()),
    'akita-midboss-kanto-man': ('midboss-kanto-man', 80, ('yellow',)),
    'akita-boss-namahage-ou': ('boss-namahage-ou', 96, ()),
    'akita-boss-namahage-ou.p0': ('boss-namahage-ou.p0', 96, ()),
    'akita-lastboss-satake-yoshinobu': ('lastboss-satake-yoshinobu', 96, ('yellow', 'orange', 'amber')),
})
D.update({
    'yamagata-sakuranboy': ('sakuranboy', 64, ('ochre', 'gold', 'yellow')),
    'yamagata-double-cherry': ('double-cherry', 64, ('ochre', 'gold', 'yellow', 'amber', 'orange')),
    'yamagata-shogi-commander': ('shogi-commander', 64, ()),
    'yamagata-ryuo-koma': ('ryuo-koma', 64, ()),
    'yamagata-imoni-nabe': ('imoni-nabe', 64, ()),
    'yamagata-jumbo-imoni': ('jumbo-imoni', 64, ()),
    'yamagata-yukemurin': ('yukemurin', 64, ()),
    'yamagata-yunohana-ryu': ('yunohana-ryu', 64, ()),
    'yamagata-horakko': ('horakko', 64, ()),
    'yamagata-yamabushin': ('yamabushin', 64, ()),
    'yamagata-haguro-daitengu': ('haguro-daitengu', 64, ()),
    'yamagata-sasabunen': ('sasabunen', 64, ()),
    'yamagata-sendobune': ('sendobune', 64, ()),
    'yamagata-mogami-no-nushi': ('mogami-no-nushi', 64, ()),
    'yamagata-tawarappi': ('tawarappi', 64, ()),
    'yamagata-namikigura': ('namikigura', 64, ()),
    'yamagata-yonegyun': ('yonegyun', 64, ()),
    'yamagata-yonezawa-ogyu': ('yonezawa-ogyu', 64, ()),
    'yamagata-midboss-juhyon': ('midboss-juhyon', 80, ('yellow','amber','orange')),
    'yamagata-boss-juhyo-no-kami': ('boss-juhyo-no-kami', 96, ('yellow',)),
    'yamagata-boss-juhyo-no-kami.p0': ('boss-juhyo-no-kami.p0', 96, ('brick','yellow')),
    'yamagata-lastboss-matsuo-basho': ('lastboss-matsuo-basho', 96, ('amber','yellow','ochre','tan','sand','orange','apricot')),
    'fukushima-koboshi': ('koboshi', 64, ()),
    'fukushima-yaoki-koboshi': ('yaoki-koboshi', 64, ()),
    'fukushima-akabekon': ('akabekon', 64, ()),
    'fukushima-akabeko-don': ('akabeko-don', 64, ()),
    'fukushima-momorin': ('momorin', 64, ()),
    'fukushima-akatsuki-momo': ('akatsuki-momo', 64, ()),
    'fukushima-chijiremen': ('chijiremen', 64, ()),
    'fukushima-kura-donburi': ('kura-donburi', 64, ()),
    'fukushima-nomakko': ('nomakko', 64, ()),
    'fukushima-hatakaze-uma': ('hatakaze-uma', 64, ()),
    'fukushima-shinki-musha': ('shinki-musha', 64, ()),
    'fukushima-kayabukin': ('kayabukin', 64, ()),
    'fukushima-ookaya-yashiki': ('ookaya-yashiki', 64, ()),
    'fukushima-swappi': ('swappi', 64, ()),
    'fukushima-shirayuki-swan': ('shirayuki-swan', 64, ()),
    'fukushima-tenkyo-swan': ('tenkyo-swan', 64, ()),
    'fukushima-tomoshibin': ('tomoshibin', 64, ()),
    'fukushima-hakutou-oh': ('hakutou-oh', 64, ()),
    'fukushima-midboss-goshiki-slime': ('midboss-goshiki-slime', 80, ('brick','cream','beige','sand','yellow')),
    'fukushima-midboss-goshiki-slime.p0': ('midboss-goshiki-slime.p0', 80, ('brick','cream','beige','sand','yellow')),
    'fukushima-boss-tsurugajo-no-nushi': ('boss-tsurugajo-no-nushi', 96, ()),
    'fukushima-boss-tsurugajo-no-nushi.p0': ('boss-tsurugajo-no-nushi.p0', 96, ()),
    'fukushima-lastboss-gamo-ujisato': ('lastboss-gamo-ujisato', 96, ('yellow',)),
    'ibaraki-nemofin': ('nemofin', 64, ()),
    'ibaraki-aozora-hime': ('aozora-hime', 64, ()),
    'ibaraki-renkonta': ('renkonta', 64, ()),
    'ibaraki-hasu-kabuto': ('hasu-kabuto', 64, ()),
    'ibaraki-hobikin': ('hobikin', 64, ()),
    'ibaraki-hobiki-maru': ('hobiki-maru', 64, ()),
    'ibaraki-natton': ('natton', 64, ()),
    'ibaraki-warazuto-musha': ('warazuto-musha', 64, ()),
    'ibaraki-midboss-harutsuge-dori': ('midboss-harutsuge-dori', 80, ('yellow','orange','amber')),
    'ibaraki-boss-tsukuba-gama-o': ('boss-tsukuba-gama-o', 96, ('yellow','vermilion')),
    'ibaraki-boss-tsukuba-gama-o.p0': ('boss-tsukuba-gama-o.p0', 96, ('yellow',)),
    'ibaraki-lastboss-tokugawa-nariaki': ('lastboss-tokugawa-nariaki', 96, ('yellow',)),
    'tochigi-bellmoo': ('bellmoo', 64, ()),
    'tochigi-go-bellmoo': ('go-bellmoo', 64, ()),
    'tochigi-gyozan': ('gyozan', 64, ()),
    'tochigi-gyozamurai': ('gyozamurai', 64, ()),
    'tochigi-ichigoro': ('ichigoro', 64, ('ochre','amber','tan')),
    'tochigi-ichigo-ouji': ('ichigo-ouji', 64, ()),
    'tochigi-midboss-oyaishi-don': ('midboss-oyaishi-don', 80, ('yellow','amber','orange')),
    'tochigi-boss-kegon-ryuo': ('boss-kegon-ryuo', 96, ('yellow','teal','aqua','mint')),
    'tochigi-boss-kegon-ryuo.p0': ('boss-kegon-ryuo.p0', 96, ('yellow','teal','aqua','mint','indigo','violet','vermilion')),
    'tochigi-lastboss-nasu-no-yoichi': ('lastboss-nasu-no-yoichi', 96, ('yellow',)),
    'gunma-purukon': ('purukon', 64, ()),
    'gunma-dosshirikon': ('dosshirikon', 64, ('beige','sand','cream')),
    'gunma-mayumaru': ('mayumaru', 64, ()),
    'gunma-kinuhane-hime': ('kinuhane-hime', 64, ()),
    'gunma-kyabezukin': ('kyabezukin', 64, ('yellow','gold','ochre','cream')),
    'gunma-kyabe-yoroi': ('kyabe-yoroi', 64, ('gold','ochre','amber','apricot','tan','sand','brown')),
    'gunma-midboss-yumomi-daisho': ('midboss-yumomi-daisho', 80, ('yellow',)),
    'gunma-boss-gankake-daruma': ('boss-gankake-daruma', 96, ('yellow',)),
    'gunma-boss-gankake-daruma.p0': ('boss-gankake-daruma.p0', 96, ('yellow','brick','berry','vermilion')),
    'gunma-lastboss-nitta-yoshisada': ('lastboss-nitta-yoshisada', 96, ('yellow','brick','berry')),
    'saitama-parissen': ('parissen', 64, ()),
    'saitama-dai-barissen': ('dai-barissen', 64, ()),
    'saitama-haniwaltz': ('haniwaltz', 64, ('berry','red','gold','ochre','amber','tan')),
    'saitama-haniwa-musha': ('haniwa-musha', 64, ('berry','red','ochre')),
    'saitama-negi-boya': ('negi-boya', 64, ()),
    'saitama-negi-lancer': ('negi-lancer', 64, ()),
    'saitama-midboss-gon-yagura': ('midboss-gon-yagura', 80, ('yellow','ochre','amber','orange')),
    'saitama-boss-yomatsuri-daio': ('boss-yomatsuri-daio', 96, ('yellow',)),
    'saitama-boss-yomatsuri-daio.p0': ('boss-yomatsuri-daio.p0', 96, ('yellow',)),
    'saitama-lastboss-shibusawa-eiichi': ('lastboss-shibusawa-eiichi', 96, ('yellow','brick','berry')),
    'chiba-horipii': ('horipii', 64, ()),
    'chiba-peanight': ('peanight', 64, ()),
    'chiba-sharirin': ('sharirin', 64, ()),
    'chiba-kousui-hime': ('kousui-hime', 64, ()),
    'chiba-kujukurin': ('kujukurin', 64, ()),
    'chiba-naminori-gai': ('naminori-gai', 64, ()),
    'chiba-midboss-inubouken': ('midboss-inubouken', 80, ('yellow',)),
    'chiba-boss-shoyu-ryu': ('boss-shoyu-ryu', 96, ('yellow',)),
    'chiba-boss-shoyu-ryu.p0': ('boss-shoyu-ryu.p0', 96, ('yellow',)),
    'chiba-lastboss-ino-tadataka': ('lastboss-ino-tadataka', 96, ('yellow',)),
})
# 画面での大きさ（キャンバスの中で キャラが しめる 割合）。小さい子は 小さく、進化すると 大きく。
# S＝小さい生き物・1段目、M＝ふつう・2段目、L＝大きい・最終形（ボスは キャンバス自体が 大きいので L）
FILL = {'S': 0.78, 'M': 0.87, 'L': 0.95}
# 2026-12-19：ふつうの キャラ（64×64）は 小さくて 見づらいので 大きく する（S/M/L の 差は 少し 残す）。ボスは FILL の まま。
FILL_NORMAL = {'S': 0.88, 'M': 0.93, 'L': 0.97}
def fill_of(key, size):
    return (FILL_NORMAL if size == 64 else FILL)[SIZE.get(key, 'L')]
SIZE = {
    'aomori-ringoron': 'S', 'aomori-ringo-knight': 'M',
    'aomori-nebutan': 'S', 'aomori-nebuta-musha': 'M', 'aomori-nebuta-taisho': 'L',
    'aomori-magurodo': 'S', 'aomori-kuro-magurodo': 'L',
    'aomori-doguukun': 'S', 'aomori-dogu-jin': 'M',
    'aomori-itakodori': 'S', 'aomori-kaza-mimizuku': 'M',
    'aomori-himemassu': 'S', 'aomori-himemasu-lord': 'M', 'aomori-hachiro-ryu': 'L',
    'aomori-bunakko': 'S', 'aomori-buna-taiju': 'L',
    'aomori-kokeppi': 'S', 'aomori-oirase-kokejin': 'L',
    'aomori-sakurapon': 'S', 'aomori-hanaikada': 'M', 'aomori-oka-musha': 'L',
    'aomori-senbein': 'S', 'aomori-nabe-shogun': 'M',
    'aomori-tsugaru-nurin': 'S', 'aomori-nuri-kagayaki': 'M',
    'aomori-umi-nyan': 'S', 'aomori-umineko-taicho': 'M',
    'iwate-iwa-kamoshika': 'S', 'iwate-hayate-kamoshika': 'L',
    'iwate-shirahamaru': 'S', 'iwate-jodoiwa': 'M', 'iwate-gokuraku-o': 'L',
    'iwate-ryusen-uo': 'S', 'iwate-dragon-blue': 'L', 'iwate-izumiko': 'S',
    'iwate-tono-kappa': 'S', 'iwate-oo-kappa': 'L', 'iwate-undaman': 'S', 'iwate-geibi-shishi': 'L',
    'iwate-reimenbo': 'S', 'iwate-men-daio': 'M', 'iwate-wakamekko': 'S', 'iwate-wakame-ryu': 'L',
    'iwate-wankosobat': 'S', 'iwate-okawari-bat': 'M',
    'iwate-yukipocchi': 'S', 'iwate-yuki-kairo': 'M', 'iwate-hachimantaitan': 'L',
    'iwate-kagurabi': 'M', 'iwate-kodamaru': 'S',
    'miyagi-sasakama-uo': 'S', 'miyagi-sasakama-bushi': 'L', 'miyagi-zundamaru': 'S', 'miyagi-zundagon': 'L',
    'miyagi-kokeshina': 'S', 'miyagi-kokeshi-hime': 'L', 'miyagi-shiratorin': 'S', 'miyagi-oohakucho': 'L',
    'miyagi-tanyakki': 'S', 'miyagi-oo-sumibitan': 'L', 'miyagi-samecchi': 'S', 'miyagi-kesen-zame': 'M', 'miyagi-fukahire-ou': 'L',
    'miyagi-momippi': 'S', 'miyagi-tsumuji-momiji': 'M', 'miyagi-naruko-fujin': 'L',
    'miyagi-matsukojima': 'S', 'miyagi-niojiman': 'L', 'miyagi-kakikko': 'S', 'miyagi-miyagi-gaking': 'L',
    'akita-kiritanpon': 'M', 'akita-kiritanpo-nabe': 'L', 'akita-magewappan': 'S', 'akita-wappa-toride': 'L', 'akita-akitainu': 'S', 'akita-chuken-maru': 'L', 'akita-hanabii': 'S', 'akita-oodama-hanabi': 'L', 'akita-kunikko': 'S', 'akita-ruri-iro-masu': 'M', 'akita-tatsuko-hime': 'L', 'akita-kometsubun': 'S', 'akita-inaho-kakashi': 'M', 'akita-minori-oh': 'L', 'akita-chokaikko': 'S', 'akita-dewa-fuji-maru': 'L', 'akita-inaniwan': 'S', 'akita-hagoromo-udon': 'L',
    'yamagata-sakuranboy': 'S', 'yamagata-double-cherry': 'L', 'yamagata-shogi-commander': 'S', 'yamagata-ryuo-koma': 'L', 'yamagata-imoni-nabe': 'S', 'yamagata-jumbo-imoni': 'L', 'yamagata-yukemurin': 'S', 'yamagata-yunohana-ryu': 'L', 'yamagata-horakko': 'S', 'yamagata-yamabushin': 'M', 'yamagata-haguro-daitengu': 'L', 'yamagata-sasabunen': 'S', 'yamagata-sendobune': 'M', 'yamagata-mogami-no-nushi': 'L', 'yamagata-tawarappi': 'S', 'yamagata-namikigura': 'L', 'yamagata-yonegyun': 'S', 'yamagata-yonezawa-ogyu': 'L',
    'fukushima-koboshi': 'S', 'fukushima-yaoki-koboshi': 'L', 'fukushima-akabekon': 'S', 'fukushima-akabeko-don': 'L', 'fukushima-momorin': 'S', 'fukushima-akatsuki-momo': 'L', 'fukushima-chijiremen': 'S', 'fukushima-kura-donburi': 'L', 'fukushima-nomakko': 'S', 'fukushima-hatakaze-uma': 'M', 'fukushima-shinki-musha': 'L', 'fukushima-kayabukin': 'S', 'fukushima-ookaya-yashiki': 'L', 'fukushima-swappi': 'S', 'fukushima-shirayuki-swan': 'M', 'fukushima-tenkyo-swan': 'L', 'fukushima-tomoshibin': 'S', 'fukushima-hakutou-oh': 'L',
    'ibaraki-nemofin': 'S', 'ibaraki-aozora-hime': 'L', 'ibaraki-renkonta': 'S', 'ibaraki-hasu-kabuto': 'L', 'ibaraki-hobikin': 'S', 'ibaraki-hobiki-maru': 'L', 'ibaraki-natton': 'S', 'ibaraki-warazuto-musha': 'L',
    'tochigi-bellmoo': 'S', 'tochigi-go-bellmoo': 'L', 'tochigi-gyozan': 'S', 'tochigi-gyozamurai': 'L', 'tochigi-ichigoro': 'S', 'tochigi-ichigo-ouji': 'L',
    'gunma-purukon': 'S', 'gunma-dosshirikon': 'L', 'gunma-mayumaru': 'S', 'gunma-kinuhane-hime': 'L', 'gunma-kyabezukin': 'S', 'gunma-kyabe-yoroi': 'L',
    'saitama-parissen': 'S', 'saitama-dai-barissen': 'L', 'saitama-haniwaltz': 'S', 'saitama-haniwa-musha': 'L', 'saitama-negi-boya': 'S', 'saitama-negi-lancer': 'L',
    'chiba-horipii': 'S', 'chiba-peanight': 'L', 'chiba-sharirin': 'S', 'chiba-kousui-hime': 'L', 'chiba-kujukurin': 'S', 'chiba-naminori-gai': 'L',
}
# 変換の 細かい 設定（topixel.convert の 引数）。岩手から：こげ茶の 細い 線（目・輪郭）も ink に のこす dark_lum=42。
# しぶきや グラデーションが 多い 絵は blur で ならして 色数を へらす
OPTS = {
    'iwate-dragon-blue': dict(blur=1.2, k_colors=9, dark_frac=0.25),
    # holes：輪っかの 内がわの 白い 背景を ぬく 点（元画像 437px の 座標）
    'iwate-midboss-tetsubin-game': dict(holes=[(205, 60)]),
    'iwate-midboss-tetsubin-game.p0': dict(holes=[(200, 55)]),
    'iwate-boss-konjiki-no-tora': dict(holes=[(170, 100), (190, 80)]),
    'iwate-boss-konjiki-no-tora.p0': dict(holes=[(175, 100), (190, 85)]),
    'miyagi-kokeshi-hime': dict(holes=[(110, 230), (115, 200), (290, 200)]),
    # hole_min：かこまれた まっ白の すきまを 大きさで まとめて ぬく（つぶつぶの あいだ など）
    'akita-oodama-hanabi': dict(hole_min=40),
    'yamagata-sakuranboy': dict(holes=[(195, 140)]),
    'yamagata-double-cherry': dict(holes=[(205, 160), (190, 380)]),
    'yamagata-shogi-commander': dict(holes=[(210, 380)]),
    'yamagata-ryuo-koma': dict(holes=[(195, 390)]),
    'yamagata-yunohana-ryu': dict(hole_min=40),
    'yamagata-horakko': dict(dark_lum=60, dark_frac=0.25),
    'yamagata-yamabushin': dict(dark_lum=60, dark_frac=0.25),
    'yamagata-haguro-daitengu': dict(dark_lum=60, dark_frac=0.25, blur=1.5, thin_frac=0.35),
    'fukushima-koboshi': dict(clear_rects=[(30, 10, 135, 135), (10, 280, 60, 380), (360, 170, 430, 270)]),
    'fukushima-akatsuki-momo': dict(holes=[(222, 45)]),
    'fukushima-tomoshibin': dict(hole_min=40),
    'ibaraki-renkonta': dict(dark_lum=60, dark_frac=0.25),
    'ibaraki-hasu-kabuto': dict(dark_lum=60, dark_frac=0.25),
    'ibaraki-nemofin': dict(dark_lum=60, dark_frac=0.25),
    'ibaraki-aozora-hime': dict(skin=True, thin_frac=0.35),
    'tochigi-midboss-oyaishi-don': dict(hole_min=40),
    'tochigi-ichigo-ouji': dict(skin=True),
    'tochigi-gyozan': dict(dark_lum=60, dark_frac=0.25),
    'gunma-mayumaru': dict(hole_min=40),
    'gunma-lastboss-nitta-yoshisada': dict(skin=True),
    'saitama-lastboss-shibusawa-eiichi': dict(skin=True, dark_lum=20, dark_chroma=25, dark_frac=0.18),
    'gunma-kinuhane-hime': dict(skin=True, hole_min=40, dark_lum=60, dark_frac=0.25, blur=1.5, thin_frac=0.35),
    'tochigi-lastboss-nasu-no-yoichi': dict(skin=True, hole_min=40),
    'tochigi-boss-kegon-ryuo.p0': dict(dark_lum=20, dark_chroma=25),
    'ibaraki-lastboss-tokugawa-nariaki': dict(skin=True, dark_lum=20, dark_chroma=25, dark_frac=0.18),
    'fukushima-lastboss-gamo-ujisato': dict(skin=True),
    'fukushima-midboss-goshiki-slime.p0': dict(dark_lum=20),
    'akita-tatsuko-hime': dict(skin=True, hole_min=40),
    # うすい クリーム色の キャラは 中くらいの 茶色の 線も ink に（dark_lum=60）
    'akita-inaniwan': dict(dark_lum=60, dark_frac=0.25),
    'akita-lastboss-satake-yoshinobu': dict(skin=True),
    'akita-hagoromo-udon': dict(hole_min=40, dark_lum=50, dark_frac=0.3, blur=1.5, thin_frac=0.35),
}
# 細い線・小さな目を 残す 新しい 変換を つかう キャラ（ほかは 模様が うるさく なるので 従来の 変換）。
# fixes.py で 顔を 手なおし した キャラも 自動で こちら。
NEW_CONV = {'miyagi-oohakucho', 'miyagi-kakikko', 'miyagi-sasakama-uo', 'akita-wappa-toride', 'akita-magewappan',
            'saitama-lastboss-shibusawa-eiichi'}
def opts(key):
    o = {} if key.startswith('aomori-') else dict(dark_lum=42)
    if key in NEW_CONV or key in fixes.FIXES:
        o.update(thin_frac=0.22, feat_max=0.006)
    o.update(OPTS.get(key, {}))
    return o
# ドット絵として 描き直して もらった 元画像 用の 変換オプション（キャラごと）
PIX_OPTS = {
    'akita-hagoromo-udon': dict(dark_lum=60),  # 淡いクリーム色で 輪郭が 消えないように
    'miyagi-matsukojima': dict(max_colors=12),  # ふちの色が 増えて 15色を こえる ため
    # 茎・足の あいだの 白い すきまを ぬく
    'yamagata-sakuranboy': dict(hole_min=40),
    'yamagata-double-cherry': dict(hole_min=40),
    'yamagata-ryuo-koma': dict(hole_min=40),
    'yamagata-yonezawa-ogyu': dict(dark_chroma=25),
    'fukushima-akatsuki-momo': dict(max_colors=12),
    'ibaraki-aozora-hime': dict(skin=True),  # 人の 顔の 肌色を のこす
    'gunma-mayumaru': dict(skin=True),
    'gunma-kinuhane-hime': dict(skin=True),
}
# ChatGPT の ドット絵は 赤が あざやかなので brick（くすんだ赤）に しない。キャラごとに 使わない 色を 足す。
PIX_EX_ALL = ('brick',)
PIX_EX = {
    'aomori-oirase-kokejin': ('yellow', 'gold', 'ochre', 'cream', 'orange', 'amber'),  # 黄緑の こけが 黄色に ならない ように
    'iwate-wakamekko': ('gold', 'ochre', 'orange', 'amber', 'tan', 'sand'),  # 黄緑の わかめが 黄土色に ならない ように
    'iwate-wakame-ryu': ('gold', 'ochre', 'orange', 'amber', 'tan', 'sand'),
    'miyagi-zundamaru': ('ochre', 'orange', 'amber', 'tan', 'sand', 'apricot'),  # ずんだの 黄緑が オレンジに ならない ように
    'miyagi-zundagon': ('tan', 'sand', 'bark'),
    'akita-kiritanpo-nabe': ('slate', 'forest'),  # 土鍋の 茶色が くすんだ 緑っぽく ならない ように
    'akita-magewappan': ('yellow', 'gold', 'cream', 'sand', 'orange'),  # 曲げわっぱの 木の色が 黄色に ならない ように
    'yamagata-sasabunen': ('yellow', 'gold', 'ochre', 'orange', 'amber', 'tan', 'sand'),  # 笹の 黄緑が 黄色に ならない ように
    'yamagata-imoni-nabe': ('bark', 'brown', 'forest', 'green', 'teal', 'navy', 'indigo', 'blue'),  # 黒い 鍋が 茶色に ならない ように
    'yamagata-sendobune': ('vermilion', 'red'),  # 木の 舟が 赤く ならない ように
    'yamagata-namikigura': ('ochre',),  # 松の 葉が 黄土色に ならない ように
    'ibaraki-natton': ('red', 'vermilion', 'berry'),  # 納豆の 茶色が 赤く ならない ように
    'ibaraki-renkonta': ('orange', 'apricot'),  # れんこんの 穴が オレンジに ならない ように
    'ibaraki-hobikin': ('mint', 'aqua'),
    'gunma-purukon': ('tan', 'sand', 'brown', 'beige', 'cream'),  # こんにゃくを 灰色に  # 帆の 水色が ミント色に ならない ように
}
DEFAULT_EX = ('skinLight', 'skinMid', 'skinDark', 'hairBlond', 'hairBrown', 'hairBlack', 'denim', 'night')

if __name__ == '__main__':
    os.makedirs(os.path.join(HERE, 'gpt'), exist_ok=True)
    only = sys.argv[1:]  # 県名を 指定すると その県だけ 作り直す（例: iwate）
    for key, (name, size, ex) in D.items():
        pref = key.split('-')[0]
        if only and pref not in only: continue
        # ChatGPT に ドット絵として 描き直して もらった 画像（<県>/gpt-pixel/<id から県を 除いた 名前>.gen.png）が あれば
        # そちらを 元画像に する。線が 太く 色も 少ないので、ふつうの 変換で 読みやすい ドット絵に なる（顔の 手なおしは 不要）。
        # （.gen.png が 無ければ ChatGPT が 縮小して くれた 版 <名前>.png でも よい）
        pix = os.path.join(SRC_ROOT, pref, 'gpt-pixel', key[len(pref) + 1:] + '.gen.png')
        if not os.path.exists(pix): pix = pix.replace('.gen.png', '.png')
        if os.path.exists(pix):
            o = dict(PIX_OPTS.get(key, {}))
            base = DEFAULT_EX
            if o.pop('skin', False):
                base = tuple(c for c in DEFAULT_EX if not c.startswith('skin'))
            im = convert(pix, size, fill=fill_of(key, size), exclude=base + ex + PIX_EX_ALL + PIX_EX.get(key, ()), **o)
            if size == 64: im = soft_outline.apply(im)
            im = eyes.apply(key, im, PAL)
            im.save(os.path.join(HERE, 'gpt', key + '.png'))
            print(key, size, SIZE.get(key, 'L'), 'pixel')
            continue
        src = os.path.join(SRC_ROOT, pref, 'gpt-src', name + '.png')
        if not os.path.exists(src): print('skip (no src)', key); continue
        o = opts(key)
        base = DEFAULT_EX
        if o.pop('skin', False):  # 人の 顔の キャラは はだ色を つかう
            base = tuple(c for c in DEFAULT_EX if not c.startswith('skin'))
        im = convert(src, size, fill=fill_of(key, size), exclude=base + ex, **o)
        im = fixes.apply(key, im, PAL, fill_of(key, size) / FILL[SIZE.get(key, 'L')])
        if size == 64: im = soft_outline.apply(im)
        im = eyes.apply(key, im, PAL)
        im.save(os.path.join(HERE, 'gpt', key + '.png'))
        print(key, size, SIZE.get(key, 'L'))
