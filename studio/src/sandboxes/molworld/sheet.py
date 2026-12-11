# usage: python3 sheet.py out.jpg img1 img2 ... (4 per row, 270 px wide each)
import sys
from PIL import Image, ImageDraw
out, ims = sys.argv[1], sys.argv[2:]
w, h = 270, 480; cols = min(4, len(ims)); rows = (len(ims) + cols - 1) // cols
S = Image.new("RGB", (w * cols, h * rows), "black"); d = ImageDraw.Draw(S)
for i, p in enumerate(ims):
    im = Image.open(p).convert("RGB").resize((w, h)); S.paste(im, ((i % cols) * w, (i // cols) * h)); d.text(((i % cols) * w + 4, (i // cols) * h + 4), p.split("/")[-1], fill="yellow")
S.save(out, quality=90)
