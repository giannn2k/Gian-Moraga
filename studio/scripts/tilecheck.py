# Detect broken frames (picture repeated in horizontal strips) and frame pops in a video. usage: tilecheck.py video.mp4
import sys, subprocess, numpy as np
W, H = 180, 320
raw = subprocess.run(["ffmpeg", "-v", "error", "-i", sys.argv[1], "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "gray", "-"], capture_output=True).stdout
F = np.frombuffer(raw, np.uint8).reshape(-1, H, W).astype(np.float32)
bad = []
for i, f in enumerate(F):
    # strip repetition: the frame correlates with itself shifted by H/5 (and H/4, H/3) far more than a normal frame does
    best = max(np.corrcoef(f[:-s].ravel(), f[s:].ravel())[0, 1] for s in (H // 5, H // 4, H // 3, H // 6))
    if best > 0.97: bad.append(i)
d = np.abs(np.diff(F, axis=0)).mean(axis=(1, 2))
med = np.array([np.median(d[max(0, i - 8):i + 9]) for i in range(len(d))])
pops = [i + 1 for i in range(len(d)) if d[i] > 3 * med[i] + 1.0]
print("frames", len(F), "tiled", bad, "pops", pops)
