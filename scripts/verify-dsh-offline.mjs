import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, resolve } from "node:path";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;

function parseArgs(argv) {
  const options = { profile: "web" };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--dsh") options.dsh = argv[++index];
    else if (argument === "--tarball") options.tarball = argv[++index];
    else if (argument === "--profile") options.profile = argv[++index];
    else throw new TypeError(`unknown option: ${argument}`);
  }
  return options;
}

function requireAbsolute(value, name) {
  if (typeof value !== "string" || !isAbsolute(value)) throw new TypeError(`${name} must be an absolute local path`);
  return resolve(value);
}

function run(executable, args, env, cwd = root) {
  return new Promise((resolvePromise, reject) => {
    const child = execFile(executable, args, {
      cwd,
      env,
      shell: false,
      maxBuffer: MAX_OUTPUT_BYTES,
    }, (error, stdout, stderr) => {
      if (error) {
        resolvePromise({ code: error.code ?? 1, stdout: String(stdout), stderr: String(stderr) });
        return;
      }
      resolvePromise({ code: 0, stdout: String(stdout), stderr: String(stderr) });
    });
    child.once("error", reject);
  });
}

const options = parseArgs(process.argv.slice(2));
const executable = requireAbsolute(options.dsh ?? process.env.DSH_BIN, "--dsh");
const profile = options.profile;
if (!/^[A-Za-z][A-Za-z0-9._-]{0,119}$/.test(profile)) throw new TypeError("--profile must be a bounded DSH profile identifier");

const projectManifest = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
const tarball = requireAbsolute(
  options.tarball ?? process.env.DSH_TARBALL ?? join(root, "artifacts", `${projectManifest.name}-${projectManifest.version}.tgz`),
  "--tarball",
);
const isolatedHome = await mkdtemp(join(tmpdir(), "dsh-control-plane-offline-"));
const env = { ...process.env, DSH_HOME: isolatedHome };

try {
  const install = await run(executable, ["plugin", "--profile", profile, "add", tarball, "--offline"], env);
  if (install.code !== 0) throw new Error("isolated DSH plugin installation failed in offline mode");

  const profileDir = join(isolatedHome, "profiles", profile);
  const profileManifest = JSON.parse(await readFile(join(profileDir, "package.json"), "utf8"));
  assertProfileManifest(profileManifest, projectManifest.name);

  const smokeScript = join(root, "scripts", "smoke-dsh-profile.mjs");
  const smoke = await run(process.execPath, [smokeScript, "--dsh", executable, "--home", isolatedHome, "--profile", profile], env);
  if (smoke.code !== 0) throw new Error("isolated DSH profile smoke failed after offline installation");
  console.log(`offline DSH Profile verified: ${profile}; local tarball installed; loader present`);
} finally {
  await rm(isolatedHome, { recursive: true, force: true });
}

function assertProfileManifest(profileManifest, packageName) {
  const dependencies = profileManifest?.dependencies ?? {};
  const bundles = profileManifest?.dsh?.profile?.bundles ?? [];
  if (dependencies[packageName] === undefined) throw new Error("isolated Profile dependency does not name the candidate package");
  if (!bundles.includes(packageName)) throw new Error("isolated Profile bundle list does not include the candidate package");
}
