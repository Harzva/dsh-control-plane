import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));

function normalizeBundledModulePaths(text) {
  return text.replaceAll(/node_modules\/\.pnpm\/[^/]+\/node_modules\//gu, "node_modules/");
}

const core = await build({
  entryPoints: [join(root, "src/bridge/index.mjs")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  write: false,
  sourcemap: false,
  legalComments: "none",
});
await mkdir(join(root, "lib"), { recursive: true });
await writeFile(join(root, "lib/bridge.js"), `${core.outputFiles[0].text.trimEnd()}\n`, "utf8");
console.log("built lib/bridge.js");

const scenarios = await build({
  entryPoints: [join(root, "src/scenarios/index.mjs")],
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  write: false,
  sourcemap: false,
  legalComments: "none",
});
await writeFile(join(root, "lib/scenarios.js"), `${scenarios.outputFiles[0].text.trimEnd()}\n`, "utf8");
console.log("built lib/scenarios.js");

const bundles = [
  {
    id: "dsh-control-plane",
    source: "packages/bundle/src/client.cjs",
    output: "lib/client.js",
    external: ["react"],
  },
];

for (const bundle of bundles) {
  const result = await build({
    entryPoints: [join(root, bundle.source)],
    bundle: true,
    platform: "browser",
    format: "cjs",
    target: "es2022",
    external: bundle.external,
    write: false,
    sourcemap: false,
    legalComments: "none",
  });
  const body = normalizeBundledModulePaths(result.outputFiles[0].text);
  const output = [
    "window.__ModuleLoader__.load({",
    `  id: ${JSON.stringify(bundle.id)},`,
    "  factory: (require) => {",
    "    var module = { exports: {} };",
    "    var exports = module.exports;",
    body.split("\n").map((line) => {
      const clean = line.replace(/[ \t]+$/u, "");
      return clean.length === 0 ? "" : `    ${clean}`;
    }).join("\n"),
    "    return module.exports;",
    "  },",
    "});",
    "",
  ].join("\n");
  const outputPath = join(root, bundle.output);
  await mkdir(dirname(outputPath), { recursive: true });
  await writeFile(outputPath, output, "utf8");
  console.log(`built ${bundle.output}`);
}
