// Builds dist/index.html, one self-contained page with the whole game inside.
// Usage: npm install, then npm run build. GB can point to another folder that holds node_modules.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const GB = process.env.GB || root;
const esbuild = (await import(join(GB, "node_modules/esbuild/lib/main.js"))).default;
const r = await esbuild.build({
  entryPoints: [join(root, "src/main.js")], bundle: true, format: "iife", minify: true, write: false,
  target: ["es2020"], nodePaths: [join(GB, "node_modules")], legalComments: "eof", logLevel: "warning",
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");
const lic = "<!--\n" + readFileSync(join(root, "vendor/pixelfx/LICENSE"), "utf8").replace(/--/g, "- -") + "\n" + readFileSync(join(root, "vendor/pixelfx/NOTICE.md"), "utf8").replace(/--/g, "- -") + "\n-->";
let html = readFileSync(join(root, "index.template.html"), "utf8");
html = html.replace("<!--LICENSES-->", () => lic).replace("/*GAME*/", () => js);
mkdirSync(join(root, "dist"), { recursive: true });
writeFileSync(join(root, "dist/index.html"), html);
console.log("ok", (html.length / 1024).toFixed(0) + " KB");
