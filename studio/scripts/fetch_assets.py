# Download CC0 assets from Poly Haven (polyhaven.com, CC0) into public/ph/. usage: python fetch_assets.py
import json, os, urllib.request, concurrent.futures as cf
OUT = "public/ph"
MODELS = ["coastal_cliff_01", "coastal_cliff_02", "coast_rocks_01", "coast_rocks_02", "coast_rocks_03", "coast_land_rocks_02",
          "modular_wooden_pier", "wooden_barrels_01", "barrel_03", "wooden_crate_01", "wooden_crate_02", "lifebuoy", "ocean_buoy",
          "wooden_lantern_01", "vintage_oil_lamp", "street_lamp_01", "pine_tree_01", "fir_tree_01", "grass_medium_01",
          "grass_medium_02", "wooden_bucket_01", "wooden_ladder", "painted_wooden_bench", "tree_stump_01", "rock_moss_set_01",
          "dead_tree_trunk", "wooden_stool_01"]
HDRIS = {"kloofendal_48d_partly_cloudy_puresky": "4k", "qwantani_sunrise_puresky": "4k", "qwantani_moonrise_puresky": "4k",
         "kloofendal_overcast_puresky": "4k"}
TEX = ["weathered_planks", "rock_wall_08", "aerial_grass_rock", "castle_brick_02_red", "painted_plaster_wall", "wood_planks_dirt"]
def get(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0: return
    os.makedirs(os.path.dirname(path), exist_ok=True)
    req = urllib.request.Request(url, headers={"User-Agent": "asset-fetch/1.0"})
    with urllib.request.urlopen(req, timeout=120) as r, open(path + ".part", "wb") as f: f.write(r.read())
    os.replace(path + ".part", path)
def api(p):
    return json.load(urllib.request.urlopen(urllib.request.Request("https://api.polyhaven.com/" + p, headers={"User-Agent": "asset-fetch/1.0"}), timeout=60))
jobs = []
for m in MODELS:
    try: g = api(f"files/{m}")["gltf"]["1k"]["gltf"]
    except Exception as e: print("skip model", m, e); continue
    base = f"{OUT}/models/{m}"
    jobs.append((g["url"], f"{base}/{m}.gltf"))
    for rel, v in g["include"].items(): jobs.append((v["url"], f"{base}/{rel}"))
for h, res in HDRIS.items():
    try: jobs.append((api(f"files/{h}")["hdri"][res]["hdr"]["url"], f"{OUT}/hdri/{h}_{res}.hdr"))
    except Exception as e: print("skip hdri", h, e)
for t in TEX:
    try:
        d = api(f"files/{t}")
        for k, key in [("Diffuse", "diff"), ("nor_gl", "nor"), ("arm", "arm")]:
            if k in d: jobs.append((d[k]["1k"]["jpg"]["url"], f"{OUT}/tex/{t}_{key}_1k.jpg"))
    except Exception as e: print("skip tex", t, e)
with cf.ThreadPoolExecutor(8) as ex:
    for fut, j in zip(ex.map(lambda j: (get(*j), j)[1], jobs), jobs): pass
print("files", len(jobs))
