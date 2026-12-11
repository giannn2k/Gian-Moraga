# Merge owned files from sandboxes into main (backs main up first). usage: python scripts/merge.py [cam,world,env,char,post]
import os, shutil, sys, time
OWN = {"cam": ["story.ts"], "world": ["world.ts", "lights.ts", "shade.ts"], "env": ["env.ts", "paint.ts"],
       "char": ["toon.ts", "ada.ts", "cardshade.ts", "actors.ts"], "post": ["ink.ts", "lensblur.ts", "grade.ts", "Lighthouse.tsx"]}
main = "src/videos/lighthouse"
bk = f"backup/lighthouse_{time.strftime('%H%M%S')}"
shutil.copytree(main, bk)
for o in (sys.argv[1].split(",") if len(sys.argv) > 1 else OWN):
    for f in OWN[o]:
        src = f"src/videos/lighthouse_{o}/{f}"
        if os.path.exists(src): shutil.copy2(src, f"{main}/{f}"); print("merged", src)
print("backup:", bk)
