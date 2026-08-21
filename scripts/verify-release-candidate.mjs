import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const execFileAsync = promisify(execFile);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const manifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const lockfile = JSON.parse(await readFile(join(root, "package-lock.json"), "utf8"));
const pnpmLockfile = await readFile(join(root, "pnpm-lock.yaml"), "utf8");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

assert(manifest.private !== true, "public package must not be private");
assert(manifest.packageManager === "pnpm@11.19.0", "packageManager must pin the DSH release package manager");
assert(/^[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z.-]+)?$/.test(manifest.version), "package version must be semver");
assert(manifest.license === "MIT", "package license must be MIT");
assert(manifest.repository?.url === "https://github.com/Harzva/dsh-control-plane.git", "repository URL is not the public repo");
assert(manifest.dsh?.bundle?.patch === "./cordis.patch.yml", "dsh.bundle.patch must point to cordis.patch.yml");
assert(manifest.dsh?.client?.platform === "web", "dsh.client.platform must be web");
assert(manifest.exports?.["./client"] === "./lib/client.js", "./client export is missing");
assert(manifest.files?.includes("cordis.patch.yml"), "cordis.patch.yml is not included in files");
assert(manifest.files?.includes("LICENSE"), "LICENSE is not included in files");
assert(manifest.files?.includes("README.md"), "README.md is not included in files");
assert(lockfile.lockfileVersion === 3, "package-lock.json must use lockfile version 3");
assert(lockfile.name === manifest.name && lockfile.version === manifest.version, "lockfile root metadata differs from package manifest");
assert(lockfile.packages?.[""].version === manifest.version, "lockfile package root differs from package manifest");
assert(/^lockfileVersion:\s*['"]?9\.0['"]?/mu.test(pnpmLockfile), "pnpm lockfile must use lockfile version 9");
assert(/^importers:\s*$/mu.test(pnpmLockfile) && /^\s{2}\.\s*:/mu.test(pnpmLockfile), "pnpm lockfile must contain the root importer");

const tarball = resolve(process.argv[2] ?? join(root, "artifacts", `${manifest.name}-${manifest.version}.tgz`));
const listing = await execFileAsync("tar", ["-tzf", tarball], {
  cwd: root,
  shell: false,
  maxBuffer: 4 * 1024 * 1024,
});
const entries = listing.stdout.trim().split("\n").filter(Boolean);
const forbidden = /(?:^|\/)(?:\.env(?:\.|$)|agentworkos\.local(?:\.|$)|\.reviews(?:\/|$)|\.git(?:\/|$)|node_modules(?:\/|$)|tests(?:\/|$)|scripts(?:\/|$)|examples(?:\/|$)|docs(?:\/|$)|src(?:\/|$))/u;
assert(entries.length > 0, "release tarball is empty");
assert(entries.every((entry) => entry.startsWith("package/") && !entry.includes("..")), "tarball contains an unsafe path");
assert(!entries.some((entry) => forbidden.test(entry)), "release tarball contains a private or development-only path");

const expectedEntries = [
  "package/package.json",
  "package/cordis.patch.yml",
  "package/lib/bridge.js",
  "package/lib/client.js",
  "package/lib/index.js",
  "package/lib/scenarios.js",
  "package/lib/typert.host.js",
  "package/packages/host/lib/index.js",
  "package/packages/host/lib/typert.host.js",
  "package/README.md",
  "package/LICENSE",
];
for (const entry of expectedEntries) assert(entries.includes(entry), `tarball is missing ${entry}`);

const packedManifest = JSON.parse((await execFileAsync("tar", ["-xOf", tarball, "package/package.json"], {
  cwd: root,
  shell: false,
  maxBuffer: 1024 * 1024,
})).stdout);
assert(packedManifest.name === manifest.name && packedManifest.version === manifest.version, "packed manifest differs from source manifest");
assert(!entries.some((entry) => entry.endsWith("package-lock.json") || entry.endsWith("pnpm-lock.yaml")), "dependency lockfile must not ship inside the plugin tarball");

console.log(`release candidate verified: ${manifest.name}@${manifest.version}; ${entries.length} tarball entries; lockfile and public manifest aligned`);
