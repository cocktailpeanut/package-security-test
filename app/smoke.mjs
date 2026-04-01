import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const argv = process.argv.slice(2);
const action = argv[0];
const suite = argv[1];
const DURATION_RE = /^(\d+(?:\.\d+)?)\s*(h|hr|hrs|hour|hours|d|day|days|w|week|weeks)$/i;
const NPM_PROOF_CANDIDATES = [
  "axios",
  "vite",
  "typescript",
  "eslint",
  "react",
  "next",
  "zod",
  "tsx",
  "vitest",
  "prettier",
  "npm-check-updates",
  "playwright",
];
const UV_PROOF_CANDIDATES = [
  "httpx",
  "fastapi",
  "pydantic",
  "uvicorn",
  "ruff",
  "black",
  "rich",
  "typer",
  "starlette",
  "anyio",
  "requests",
  "jinja2",
];

function banner(text) {
  console.log(`\n=== ${text} ===`);
}

function printEnvSummary(mode) {
  banner("Session");
  console.log(`cwd: ${process.cwd()}`);
  console.log(`mode: ${mode || "unspecified"}`);
  for (const key of [
    "PINOKIO_PACKAGE_COOLDOWN",
    "NPM_CONFIG_BEFORE",
    "npm_config_before",
    "UV_EXCLUDE_NEWER",
  ]) {
    console.log(`${key}: ${process.env[key] || "<unset>"}`);
  }
  const pathEntries = (process.env.PATH || "").split(path.delimiter).slice(0, 6);
  console.log("PATH head:");
  for (const entry of pathEntries) {
    console.log(`  - ${entry}`);
  }
}

function locate(command) {
  const locator = process.platform === "win32" ? "where" : "which";
  const result = spawnSync(locator, [command], {
    encoding: "utf8",
    stdio: "pipe",
  });
  const output = `${result.stdout || ""}${result.stderr || ""}`.trim();
  console.log(`\n$ ${locator} ${command}`);
  console.log(output || "<no output>");
  return result.status === 0;
}

function run(command, args, extra = {}) {
  const result = spawnSync(command, args, {
    encoding: "utf8",
    stdio: "pipe",
    ...extra,
  });
  const output = `${result.stdout || ""}${result.stderr || ""}`.trim();
  console.log(`\n$ ${[command].concat(args).join(" ")}`);
  if (output) {
    console.log(output);
  } else {
    console.log("<no output>");
  }
  console.log(`exit: ${result.status ?? 1}`);
  return result.status ?? 1;
}

function rm(target) {
  fs.rmSync(target, { recursive: true, force: true });
}

function parseCutoff(value) {
  if (!value) {
    return null;
  }
  const parsedDate = Date.parse(value);
  if (Number.isFinite(parsedDate)) {
    return new Date(parsedDate);
  }
  const match = DURATION_RE.exec(String(value).trim());
  if (!match) {
    return null;
  }
  const amount = Number(match[1]);
  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }
  const unit = match[2].toLowerCase();
  let multiplier;
  if (unit.startsWith("h")) {
    multiplier = 60 * 60 * 1000;
  } else if (unit.startsWith("d")) {
    multiplier = 24 * 60 * 60 * 1000;
  } else {
    multiplier = 7 * 24 * 60 * 60 * 1000;
  }
  return new Date(Date.now() - Math.round(amount * multiplier));
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": "pinokio-package-cooldown-smoke-test",
      "accept": "application/json",
    },
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

function normalizeVersionEntries(entries) {
  return entries
    .filter((entry) => entry.time instanceof Date && Number.isFinite(entry.time.getTime()))
    .sort((left, right) => right.time.getTime() - left.time.getTime());
}

function isPrerelease(version) {
  return String(version).includes("-");
}

function npmCacheDir() {
  return path.resolve(process.cwd(), ".npm-cache");
}

function uvCacheDir() {
  return path.resolve(process.cwd(), ".uv-cache");
}

function npmEnv() {
  return {
    ...process.env,
    NPM_CONFIG_CACHE: npmCacheDir(),
  };
}

function uvEnv() {
  return {
    ...process.env,
    UV_CACHE_DIR: uvCacheDir(),
  };
}

function envPythonPath() {
  return path.resolve(
    process.cwd(),
    "env",
    process.platform === "win32" ? path.join("Scripts", "python.exe") : path.join("bin", "python"),
  );
}

function checkNpm(mode) {
  printEnvSummary(mode);
  banner("Resolution");
  const located = [locate("node"), locate("npm"), locate("npx")];
  banner("Versions");
  const statuses = [
    run("node", ["--version"]),
    run("npm", ["--version"]),
  ];
  return located.every(Boolean) && statuses.every((status) => status === 0) ? 0 : 1;
}

function checkUv(mode) {
  printEnvSummary(mode);
  banner("Resolution");
  const located = [locate("python"), locate("uv"), locate("uvx")];
  banner("Versions");
  const statuses = [
    run("python", ["--version"]),
    run("uv", ["--version"]),
  ];
  return located.every(Boolean) && statuses.every((status) => status === 0) ? 0 : 1;
}

function installNpm(spec, mode) {
  printEnvSummary(mode);
  banner("Resolution");
  locate("npm");
  locate("npx");
  banner("Cleanup");
  rm(path.resolve(process.cwd(), "node_modules"));
  rm(path.resolve(process.cwd(), "package-lock.json"));
  rm(npmCacheDir());
  console.log(`Removed ${npmCacheDir()}`);
  banner("Install");
  return run("npm", ["install", "--no-save", spec], { env: npmEnv() });
}

function runNpx(spec, mode, extraArgs) {
  printEnvSummary(mode);
  banner("Resolution");
  locate("npx");
  banner("Cleanup");
  rm(npmCacheDir());
  console.log(`Removed ${npmCacheDir()}`);
  banner("Run");
  return run("npx", ["-y", spec].concat(extraArgs), { env: npmEnv() });
}

function installUv(spec, mode) {
  const pythonPath = envPythonPath();
  printEnvSummary(mode);
  banner("Resolution");
  locate("python");
  locate("uv");
  locate("uvx");
  banner("Cleanup");
  rm(path.resolve(process.cwd(), "env"));
  rm(uvCacheDir());
  console.log(`Removed ${uvCacheDir()}`);
  banner("Install");
  const statuses = [
    run("uv", ["venv", "env"], { env: uvEnv() }),
    run("uv", ["pip", "install", "--python", pythonPath, spec], { env: uvEnv() }),
    run(pythonPath, ["-c", "import idna; print(idna.__version__)"]),
  ];
  return statuses.every((status) => status === 0) ? 0 : 1;
}

function runUvx(spec, mode, extraArgs) {
  printEnvSummary(mode);
  banner("Resolution");
  locate("uvx");
  banner("Cleanup");
  rm(uvCacheDir());
  console.log(`Removed ${uvCacheDir()}`);
  banner("Run");
  return run("uvx", [spec].concat(extraArgs), { env: uvEnv() });
}

async function findNpmFallbackCandidate(cutoff) {
  for (const name of NPM_PROOF_CANDIDATES) {
    const metadata = await fetchJson(`https://registry.npmjs.org/${encodeURIComponent(name)}`);
    const latest = metadata?.["dist-tags"]?.latest;
    const latestTime = latest && metadata?.time ? new Date(metadata.time[latest]) : null;
    if (!latest || !(latestTime instanceof Date) || !Number.isFinite(latestTime.getTime())) {
      continue;
    }
    if (latestTime.getTime() <= cutoff.getTime()) {
      continue;
    }
    const olderVersions = normalizeVersionEntries(
      Object.entries(metadata.time || {})
        .filter(([version]) => metadata.versions && metadata.versions[version])
        .map(([version, value]) => ({
          version,
          time: new Date(value),
        }))
        .filter((entry) => entry.time.getTime() <= cutoff.getTime()),
    );
    const stableOlderVersions = olderVersions.filter((entry) => !isPrerelease(entry.version));
    if (stableOlderVersions.length === 0) {
      continue;
    }
    return {
      name,
      latest: {
        version: latest,
        time: latestTime,
      },
      expectedOlder: stableOlderVersions[0],
      times: metadata.time || {},
    };
  }
  return null;
}

async function proofNpm(mode) {
  printEnvSummary(mode);
  banner("Resolution");
  locate("npm");
  locate("npx");

  const cutoff = parseCutoff(process.env.NPM_CONFIG_BEFORE || process.env.npm_config_before);
  if (!cutoff) {
    console.log("Unable to parse npm cutoff from environment.");
    return 1;
  }

  banner("Registry");
  console.log(`cutoff: ${cutoff.toISOString()}`);
  const candidate = await findNpmFallbackCandidate(cutoff);
  if (!candidate) {
    console.log("No npm candidate with a too-new latest version was found in the curated list.");
    return 1;
  }
  console.log(`package: ${candidate.name}`);
  console.log(`latest: ${candidate.latest.version} @ ${candidate.latest.time.toISOString()}`);
  console.log(`expected older: ${candidate.expectedOlder.version} @ ${candidate.expectedOlder.time.toISOString()}`);

  banner("Cleanup");
  rm(path.resolve(process.cwd(), "node_modules"));
  rm(path.resolve(process.cwd(), "package-lock.json"));
  rm(npmCacheDir());
  console.log(`Removed ${npmCacheDir()}`);

  banner("Install");
  const installStatus = run("npm", ["install", "--no-save", candidate.name], { env: npmEnv() });
  if (installStatus !== 0) {
    return installStatus;
  }

  const installedPackageJsonPath = path.resolve(process.cwd(), "node_modules", candidate.name, "package.json");
  if (!fs.existsSync(installedPackageJsonPath)) {
    console.log(`Installed package metadata not found at ${installedPackageJsonPath}`);
    return 1;
  }

  const installedPackageJson = JSON.parse(fs.readFileSync(installedPackageJsonPath, "utf8"));
  const installedVersion = installedPackageJson.version;
  const installedTimeRaw = candidate.times[installedVersion];
  const installedTime = installedTimeRaw ? new Date(installedTimeRaw) : null;

  banner("Installed");
  console.log(`installed: ${installedVersion}`);
  console.log(`installed time: ${installedTime ? installedTime.toISOString() : "<unknown>"}`);

  const olderThanLatest = installedVersion !== candidate.latest.version;
  const olderThanCutoff = installedTime instanceof Date && Number.isFinite(installedTime.getTime())
    ? installedTime.getTime() <= cutoff.getTime()
    : false;
  const matchesExpectedOlder = installedVersion === candidate.expectedOlder.version;

  banner("Result");
  console.log(`installed != latest: ${olderThanLatest}`);
  console.log(`installed <= cutoff: ${olderThanCutoff}`);
  console.log(`installed == expected older: ${matchesExpectedOlder}`);

  return olderThanLatest && olderThanCutoff ? 0 : 1;
}

async function findUvFallbackCandidate(cutoff) {
  for (const name of UV_PROOF_CANDIDATES) {
    const metadata = await fetchJson(`https://pypi.org/pypi/${encodeURIComponent(name)}/json`);
    const latestVersion = metadata?.info?.version;
    const latestFiles = latestVersion ? metadata?.releases?.[latestVersion] || [] : [];
    const latestTime = latestFiles.length > 0
      ? new Date(latestFiles[0].upload_time_iso_8601 || latestFiles[0].upload_time)
      : null;
    if (!latestVersion || !(latestTime instanceof Date) || !Number.isFinite(latestTime.getTime())) {
      continue;
    }
    if (latestTime.getTime() <= cutoff.getTime()) {
      continue;
    }
    const olderVersions = normalizeVersionEntries(
      Object.entries(metadata.releases || {})
        .map(([version, files]) => {
          const firstFile = Array.isArray(files) && files.length > 0 ? files[0] : null;
          const uploadValue = firstFile ? (firstFile.upload_time_iso_8601 || firstFile.upload_time) : null;
          return {
            version,
            time: uploadValue ? new Date(uploadValue) : new Date("invalid"),
          };
        })
        .filter((entry) => entry.time.getTime() <= cutoff.getTime()),
    );
    if (olderVersions.length === 0) {
      continue;
    }
    return {
      name,
      latest: {
        version: latestVersion,
        time: latestTime,
      },
      expectedOlder: olderVersions[0],
      releases: metadata.releases || {},
    };
  }
  return null;
}

async function proofUv(mode) {
  const pythonPath = envPythonPath();
  printEnvSummary(mode);
  banner("Resolution");
  locate("python");
  locate("uv");
  locate("uvx");

  const cutoff = parseCutoff(process.env.UV_EXCLUDE_NEWER);
  if (!cutoff) {
    console.log("Unable to parse uv cutoff from environment.");
    return 1;
  }

  banner("Registry");
  console.log(`cutoff: ${cutoff.toISOString()}`);
  const candidate = await findUvFallbackCandidate(cutoff);
  if (!candidate) {
    console.log("No PyPI candidate with a too-new latest version was found in the curated list.");
    return 1;
  }
  console.log(`package: ${candidate.name}`);
  console.log(`latest: ${candidate.latest.version} @ ${candidate.latest.time.toISOString()}`);
  console.log(`expected older: ${candidate.expectedOlder.version} @ ${candidate.expectedOlder.time.toISOString()}`);

  banner("Cleanup");
  rm(path.resolve(process.cwd(), "env"));
  rm(uvCacheDir());
  console.log(`Removed ${uvCacheDir()}`);

  banner("Install");
  const statuses = [
    run("uv", ["venv", "env"], { env: uvEnv() }),
    run("uv", ["pip", "install", "--python", pythonPath, candidate.name], { env: uvEnv() }),
  ];
  if (statuses.some((status) => status !== 0)) {
    return 1;
  }

  const versionResult = spawnSync(pythonPath, ["-c", `import importlib.metadata as m; print(m.version("${candidate.name}"))`], {
    encoding: "utf8",
    stdio: "pipe",
  });
  const versionOutput = `${versionResult.stdout || ""}${versionResult.stderr || ""}`.trim();
  console.log(`\n$ ${pythonPath} -c importlib.metadata`);
  console.log(versionOutput || "<no output>");
  console.log(`exit: ${versionResult.status ?? 1}`);
  if ((versionResult.status ?? 1) !== 0) {
    return versionResult.status ?? 1;
  }

  const installedVersion = versionOutput;
  const installedFiles = candidate.releases[installedVersion] || [];
  const installedTimeRaw = installedFiles.length > 0
    ? (installedFiles[0].upload_time_iso_8601 || installedFiles[0].upload_time)
    : null;
  const installedTime = installedTimeRaw ? new Date(installedTimeRaw) : null;

  banner("Installed");
  console.log(`installed: ${installedVersion}`);
  console.log(`installed time: ${installedTime ? installedTime.toISOString() : "<unknown>"}`);

  const olderThanLatest = installedVersion !== candidate.latest.version;
  const olderThanCutoff = installedTime instanceof Date && Number.isFinite(installedTime.getTime())
    ? installedTime.getTime() <= cutoff.getTime()
    : false;
  const matchesExpectedOlder = installedVersion === candidate.expectedOlder.version;

  banner("Result");
  console.log(`installed != latest: ${olderThanLatest}`);
  console.log(`installed <= cutoff: ${olderThanCutoff}`);
  console.log(`installed == expected older: ${matchesExpectedOlder}`);

  return olderThanLatest && olderThanCutoff ? 0 : 1;
}

async function main() {
  if (action === "check" && suite === "npm") {
    return checkNpm(argv[2]);
  }
  if (action === "check" && suite === "uv") {
    return checkUv(argv[2]);
  }
  if (action === "install" && suite === "npm") {
    return installNpm(argv[2], argv[3]);
  }
  if (action === "install" && suite === "uv") {
    return installUv(argv[2], argv[3]);
  }
  if (action === "run" && suite === "npx") {
    return runNpx(argv[2], argv[3], argv.slice(4));
  }
  if (action === "run" && suite === "uvx") {
    return runUvx(argv[2], argv[3], argv.slice(4));
  }
  if (action === "proof" && suite === "npm") {
    return proofNpm(argv[2]);
  }
  if (action === "proof" && suite === "uv") {
    return proofUv(argv[2]);
  }
  console.error("Unsupported invocation:", argv.join(" "));
  return 1;
}

process.exit(await main());
