// usage: node src/sandboxes/molworld/stills.mjs <outDir> <shot,shot,...> [frame=30] [scale=0.5]   (bundles once, many shots)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
const [outDir, shots, frame = "30", scale = "0.5"] = process.argv.slice(2);
const browserExecutable = "/opt/pw-browsers/chromium", chromiumOptions = { gl: "swangle" };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/sandboxes/molworld/index.tsx"), publicDir: path.resolve("public") });
console.log("bundle", ((Date.now() - t0) / 1000).toFixed(1) + "s");
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") { const t = l.text; if (!/GPU stall|swiftshader|deprecated/i.test(t)) console.log(`[${l.type}]`, t.slice(0, 400)); } };
for (const shot of shots.split(",")) {
  const inputProps = { shot, stats: !!process.env.STATS };
  const composition = await selectComposition({ serveUrl, id: "MolWorld", inputProps, browserExecutable, chromiumOptions });
  const t1 = Date.now();
  await renderStill({ composition, serveUrl, frame: Number(frame), output: `${outDir}/${shot}.jpg`, imageFormat: "jpeg", jpegQuality: 90, scale: Number(scale), inputProps, browserExecutable, chromiumOptions, timeoutInMilliseconds: 240000, onBrowserLog });
  console.log("still", shot, ((Date.now() - t1) / 1000).toFixed(1) + "s");
}
