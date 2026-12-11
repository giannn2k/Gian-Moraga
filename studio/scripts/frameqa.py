# Frame-by-frame QA at 30 fps. usage: frameqa.py VIDEO [REF_VIDEO] -> prints per-second table + flags, writes VIDEO.qa.json
# Per frame (at 576x1024): luma p5/p50/p95/std, chroma C* p90 (Lab), Laplacian variance (detail), strong-edge count,
# tiling (strip self-correlation), pops (frame diff spikes), black/white/frozen runs.
import sys, json, subprocess, numpy as np, cv2
W, H = 576, 1024
def frames(path):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H}:flags=area", "-f", "rawvideo", "-pix_fmt", "bgr24", "-"], stdout=subprocess.PIPE)
    while True:
        b = p.stdout.read(W * H * 3)
        if len(b) < W * H * 3: break
        yield np.frombuffer(b, np.uint8).reshape(H, W, 3)
def stats(path, crop_bottom=0.0):
    out, prev = [], None
    for i, fr in enumerate(frames(path)):
        f = fr[: int(H * (1 - crop_bottom))] if crop_bottom else fr
        g = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY).astype(np.float32) / 255
        lab = cv2.cvtColor(f, cv2.COLOR_BGR2LAB).astype(np.float32)
        C = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
        lap = cv2.Laplacian((g * 255).astype(np.uint8), cv2.CV_64F).var()
        edges = int((cv2.Canny((g * 255).astype(np.uint8), 100, 200) > 0).sum())
        s = g[::2, ::2]; hh = s.shape[0]
        tile = max(np.corrcoef(s[:-k].ravel(), s[k:].ravel())[0, 1] for k in (hh // 6, hh // 5, hh // 4, hh // 3)) if s.std() > 0.01 else 0
        d = float(np.abs(g - prev).mean() * 255) if prev is not None else 0.0
        prev = g
        p5, p50, p95 = np.percentile(g, [5, 50, 95])
        out.append(dict(i=i, p5=float(p5), p50=float(p50), p95=float(p95), std=float(g.std()), c90=float(np.percentile(C, 90)), lap=float(lap), edges=edges, tile=float(tile), diff=d))
    return out
def summary(S, fps=30):
    a = lambda k: np.array([s[k] for s in S])
    d = a("diff"); med = np.array([np.median(d[max(0, i - 8):i + 9]) for i in range(len(d))])
    flags = dict(
        tiled=[s["i"] for s in S if s["tile"] > 0.97],
        pops=[i for i in range(1, len(d)) if d[i] > 3 * med[i] + 6 and d[i] > 12],
        black=[s["i"] for s in S if s["p95"] < 0.04], white=[s["i"] for s in S if s["p5"] > 0.92],
        frozen_runs=[], )
    run = 0
    for i in range(1, len(d)):
        run = run + 1 if d[i] < 0.02 else 0
        if run == 45: flags["frozen_runs"].append(i - 44)
    agg = {k: dict(p10=float(np.percentile(a(k), 10)), med=float(np.median(a(k))), p90=float(np.percentile(a(k), 90))) for k in ("p5", "p95", "std", "c90", "lap", "edges")}
    return flags, agg
if __name__ == "__main__":
    v = sys.argv[1]; S = stats(v)
    flags, agg = summary(S)
    res = dict(video=v, frames=len(S), flags=flags, agg=agg)
    if len(sys.argv) > 2:
        R = stats(sys.argv[2], crop_bottom=0.0); _, ragg = summary(R); res["ref"] = ragg
    json.dump(dict(res, per_frame=S), open(v + ".qa.json", "w"))
    print(f"frames {len(S)}  tiled {len(flags['tiled'])} {flags['tiled'][:20]}  pops {flags['pops'][:30]}  black {len(flags['black'])}  white {len(flags['white'])}  frozen {flags['frozen_runs']}")
    print(f"{'metric':8s} {'ours p10/med/p90':>28s} {'ref p10/med/p90':>28s}")
    for k in agg:
        o = agg[k]; r = res.get("ref", {}).get(k)
        print(f"{k:8s} {o['p10']:9.3f}{o['med']:9.3f}{o['p90']:9.3f}   " + (f"{r['p10']:9.3f}{r['med']:9.3f}{r['p90']:9.3f}" if r else ""))
    # per-second luma/chroma/detail table
    print("sec  p95   std   c90   lap")
    for t in range(0, len(S), 30):
        ch = S[t:t + 30]
        print(f"{t//30:3d} {np.mean([s['p95'] for s in ch]):.3f} {np.mean([s['std'] for s in ch]):.3f} {np.mean([s['c90'] for s in ch]):5.1f} {np.mean([s['lap'] for s in ch]):6.0f}")
