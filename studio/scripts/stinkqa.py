# Look metrics for stills vs the merged REA spec (COMPARISON.md). usage: stinkqa.py img.jpg [...]
# Y' (Rec.601) p5/p50/p95, % px below L*25, Lab C* mean/p90, shadow tint (mean a*/b* of the darkest 25% by L*),
# vignette ratio (mean Y' of the 4 corner 12% boxes / centre 30% box).
import sys, numpy as np, cv2
print(f"{'image':38s} {'p5':>5s} {'p50':>5s} {'p95':>5s} {'<L25':>5s} {'Cmean':>6s} {'Cp90':>5s} {'sh_a':>5s} {'sh_b':>6s} {'vig':>5s}")
for p in sys.argv[1:]:
    im = cv2.imread(p); im = cv2.resize(im, (540, 960), interpolation=cv2.INTER_AREA)
    y = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
    lab = cv2.cvtColor(im.astype(np.float32) / 255, cv2.COLOR_BGR2LAB); L, a, b = lab[..., 0], lab[..., 1], lab[..., 2]
    C = np.hypot(a, b); p5, p50, p95 = np.percentile(y, [5, 50, 95]); dark = L <= np.percentile(L, 25)
    h, w = y.shape; ch, cw = int(h * .12), int(w * .12)
    corners = np.mean([y[:ch, :cw].mean(), y[:ch, -cw:].mean(), y[-ch:, :cw].mean(), y[-ch:, -cw:].mean()]); cen = y[int(h * .35):int(h * .65), int(w * .35):int(w * .65)].mean()
    print(f"{p.split('/')[-1][:38]:38s} {p5:5.2f} {p50:5.2f} {p95:5.2f} {100*(L<25).mean():4.0f}% {C.mean():6.1f} {np.percentile(C,90):5.1f} {a[dark].mean():5.1f} {b[dark].mean():6.1f} {corners/cen:5.2f}")
