"""画面に出る文字だけを抜き出して、軽いフォントを作る。

使いかた: python tools/fonts.py <@fontsource を入れた node_modules>
    npm i @fontsource/zen-maru-gothic @fontsource/mochiy-pop-one @fontsource/klee-one
    pip install fonttools brotli
文字を足したら(画面の文、駅名、看板など)、もう一度これを動かす。
"""
import glob
import io
import re
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
SRC = Path(sys.argv[1]) / "@fontsource"
ASCII = "".join(chr(c) for c in range(0x20, 0x7F))
# (出力名, パッケージ, 太さ)
FACES = [
    ("maru-900", "zen-maru-gothic", 900),
    ("maru-700", "zen-maru-gothic", 700),
    ("pop-400", "mochiy-pop-one", 400),
    ("klee-600", "klee-one", 600),
]


def used_chars():
    text = ""
    for f in [ROOT / "index.html", *sorted((ROOT / "js").glob("*.js")), *sorted((ROOT / "css").glob("*.css"))]:
        if not f.exists():
            continue
        s = f.read_text(encoding="utf-8")
        s = re.sub(r"/\*.*?\*/", "", s, flags=re.S)
        s = re.sub(r"(?m)(^|\s)//.*$", "", s)
        s = re.sub(r"<!--.*?-->", "", s, flags=re.S)
        text += s
    return "".join(sorted(set(text + ASCII) - set("\n\r\t")))


def cut(path, chars):
    o = subset.Options()
    o.layout_features = []
    o.name_IDs = [1, 2, 13, 14]
    o.notdef_outline = True
    o.drop_tables += ["GSUB", "GPOS", "GDEF", "BASE", "vhea", "vmtx", "gasp"]
    o.hinting = False
    font = TTFont(path)
    s = subset.Subsetter(o)
    s.populate(text=chars)
    s.subset(font)
    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    buf.seek(0)
    return buf


def tabular(font):
    """数字の幅をそろえる(時計や速度の表示が左右に揺れないように)"""
    cmap, hmtx, glyf = font.getBestCmap(), font["hmtx"], font["glyf"]
    names = [cmap[ord(c)] for c in "0123456789"]
    wide = max(hmtx[n][0] for n in names)
    for n in names:
        adv, lsb = hmtx[n]
        dx = (wide - adv) // 2
        g = glyf[n]
        if dx and g.numberOfContours > 0:
            g.coordinates.translate((dx, 0))
            g.recalcBounds(glyf)
        hmtx[n] = (wide, lsb + dx)


def make(job):
    out, pkg, w, chars = job
    base = SRC / pkg / "files"
    jp = base / f"{pkg}-japanese-{w}-normal.woff2"
    la = base / f"{pkg}-latin-{w}-normal.woff2"
    lcm = set(TTFont(la).getBestCmap())
    jcm = set(TTFont(jp).getBestCmap())
    lat = "".join(c for c in chars if ord(c) in lcm)
    jpn = "".join(c for c in chars if ord(c) in jcm and ord(c) not in lcm)
    missing = "".join(c for c in chars if ord(c) not in lcm and ord(c) not in jcm)
    font = Merger().merge([cut(la, lat), cut(jp, jpn)])
    tabular(font)
    font.flavor = "woff2"
    p = ROOT / "fonts" / f"{out}.woff2"
    font.save(p)
    (ROOT / "fonts" / f"{pkg}.LICENSE.txt").write_bytes((SRC / pkg / "LICENSE").read_bytes())
    return f"{out} {p.stat().st_size} bytes 無い文字: {missing or 'なし'}"


def main():
    chars = used_chars()
    print("文字の種類:", len(chars))
    (ROOT / "fonts").mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as ex:
        for line in ex.map(make, [(*f, chars) for f in FACES]):
            print(line)


if __name__ == "__main__":
    main()
