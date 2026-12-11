# side-by-sides: reference crops vs our egg-style cards (out/stinkchars/<tag>_9.jpg head, _10.jpg bodies)
import sys
from PIL import Image, ImageDraw
tag = sys.argv[1]
R = "compare/rea/reverse-video/crops/"
def H(im, h): return im.resize((int(im.width * h / im.height), h), Image.LANCZOS)
def sbs(ims, labels, out, h=620):
    ims = [H(i, h) for i in ims]; W = sum(i.width for i in ims) + 10 * (len(ims) - 1)
    o = Image.new("RGB", (W, h + 24), "white"); d = ImageDraw.Draw(o); x = 0
    for im, l in zip(ims, labels): o.paste(im, (x, 24)); d.text((x + 4, 4), l, fill="black"); x += im.width + 10
    o.save(out, quality=90)
ref_head = Image.open(R + "sbs1_head.jpg").crop((0, 24, 600, 624))
ours9 = Image.open(f"out/stinkchars/{tag}_9.jpg").convert("RGB")
sbs([ref_head, ours9.crop((40, 0, 960, 1080)), ours9.crop((960, 0, 1920, 1080))], ["REF f0441 head", "OURS lawmaker1", "OURS servant0"], f"out/stinkchars/sbs_head_{tag}.jpg")
ours10 = Image.open(f"out/stinkchars/{tag}_10.jpg").convert("RGB")
sbs([Image.open(R + "ref_hero_1121.png").convert("RGB"), ours10.crop((80, 100, 640, 1080)), Image.open(R + "ref_boss_full_481.png").convert("RGB"), ours10.crop((700, 100, 1260, 1080))],
    ["REF hero f1121", "OURS worker3", "REF boss f481", "OURS lawmaker3"], f"out/stinkchars/sbs_body_{tag}.jpg", 700)
