# contact sheet of stills (with labels), optional reference frames appended. usage: stinksheet.py out.jpg cols h img...
import sys, cv2, numpy as np
out, cols, H = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]); ims = []
for p in sys.argv[4:]:
    im = cv2.imread(p); im = cv2.resize(im, (int(im.shape[1] * H / im.shape[0]), H)); cv2.putText(im, p.split('/')[-1][:-4], (6, 18), 0, 0.5, (255, 255, 255), 2); cv2.putText(im, p.split('/')[-1][:-4], (6, 18), 0, 0.5, (0, 0, 0), 1); ims.append(im)
w = max(i.shape[1] for i in ims); ims = [cv2.copyMakeBorder(i, 0, 0, 0, w - i.shape[1], cv2.BORDER_CONSTANT) for i in ims]
while len(ims) % cols: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(out, np.vstack([np.hstack(ims[r * cols:(r + 1) * cols]) for r in range(len(ims) // cols)]), [cv2.IMWRITE_JPEG_QUALITY, 88])
