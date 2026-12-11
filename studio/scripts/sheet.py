# usage: python sheet.py out.jpg img1 img2 ... (tiles at 270x480, labels with the frame number)
import sys, cv2, numpy as np, re
out, fs = sys.argv[1], sys.argv[2:]
ims = []
for f in fs:
    im = cv2.resize(cv2.imread(f), (270, 480), interpolation=cv2.INTER_AREA)
    cv2.putText(im, re.findall(r"(\d+)\.\w+$", f)[0], (8, 26), 0, 0.8, (0, 255, 255), 2); ims.append(im)
while len(ims) % 5: ims.append(np.zeros_like(ims[0]))
cv2.imwrite(out, np.vstack([np.hstack(ims[i:i + 5]) for i in range(0, len(ims), 5)]))
