// usage: node src/sandboxes/stinkworld/stills.mjs <outDir> <set:view[:light],...> [f=30] [scale=0.5]   (bundles once)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const [outDir, specs, f = "30", scale = "0.5"] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const browserExecutable = "/opt/pw-browsers/chromium", chromiumOptions = { gl: "swangle" };
const t0 = Date.now();
const serveUrl = await bundle({ entryPoint: path.resolve("src/sandboxes/stinkworld/index.tsx"), publicDir: path.resolve("public") });
console.log("bundle", ((Date.now() - t0) / 1000).toFixed(1) + "s");
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") { const t = l.text; if (!/GPU stall|swiftshader|deprecated|Automatic fallback/i.test(t)) console.log(`[${l.type}]`, t.slice(0, 400)); } };
for (const spec of specs.split(",")) {
  const [set, view, light] = spec.split(":");
  const inputProps = { set, view, f: Number(f), ...(light ? { light } : {}), ...(process.env.STATE ? { state: JSON.parse(process.env.STATE) } : {}) };
  const composition = await selectComposition({ serveUrl, id: "StinkWorld", inputProps, browserExecutable, chromiumOptions });
  const t1 = Date.now();
  await renderStill({ composition, serveUrl, frame: 0, output: `${outDir}/${set}_${view}${light ? "_" + light : ""}.jpg`, imageFormat: "jpeg", jpegQuality: 90, scale: Number(scale), inputProps, browserExecutable, chromiumOptions, timeoutInMilliseconds: 300000, onBrowserLog });
  console.log("still", spec, ((Date.now() - t1) / 1000).toFixed(1) + "s");
}
