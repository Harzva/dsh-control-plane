import { execFile } from "node:child_process";
import { mkdir, readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const destination = resolve(process.env.DSH_PACK_DESTINATION ?? join(root, "artifacts"));

await mkdir(destination, { recursive: true });
const result = await execFileAsync("npm", [
  "pack",
  "--json",
  "--ignore-scripts",
  "--pack-destination",
  destination,
], {
  cwd: root,
  env: { ...process.env, npm_config_ignore_scripts: "true" },
  shell: false,
  maxBuffer: 4 * 1024 * 1024,
});

let records;
try {
  records = JSON.parse(result.stdout.trim());
} catch {
  throw new Error("npm pack did not return machine-readable JSON");
}
if (!Array.isArray(records) || records.length !== 1 || typeof records[0]?.filename !== "string") {
  throw new Error("npm pack returned an unexpected result");
}

const expected = `${manifest.name.replace(/^@/, "").replaceAll("/", "-")}-${manifest.version}.tgz`;
if (records[0].filename !== expected) {
  throw new Error(`npm pack filename mismatch: expected ${expected}`);
}
console.log(`packed ${manifest.name}@${manifest.version}: ${records[0].filename}`);
