"use strict";
// OMJN scoped release tooling. No network writes, git commits, pushes or Pages deploys.
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { execFileSync } = require("node:child_process");

const REQUIRED = ["index.html","operator.html","viewer.html","soundboard.html","app.css","shared.js","operator.js","viewer.js","soundboard.js","favicon.ico","favicon.png","ads_manifest.json"];
const OPTIONAL = ["soundboard_manifest.json","ads_manifest.example.json"];
const META = ["site-version.json","release-manifest.json"];
const digest = data => crypto.createHash("sha256").update(data).digest("hex");
const json = obj => Buffer.from(JSON.stringify(obj, null, 2) + "\n");
const shaPattern = /^[0-9a-f]{40}$/;
const hashPattern = /^[0-9a-f]{64}$/;
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const git = (repo, ...args) => execFileSync("git", ["-C", repo, ...args], { maxBuffer: 64 * 1024 * 1024 });
const scope = env => { assert(env === "test" || env === "prod", "Invalid environment"); return env === "test" ? "OMJN/TEST" : "OMJN"; };
// A local release command must not target the former shared Pages repository.
const REPO_URLS = new Set([
  "https://github.com/Broskii09/OMJN.git", "https://github.com/Broskii09/OMJN",
  "git@github.com:Broskii09/OMJN.git", "ssh://git@github.com/Broskii09/OMJN.git"
]);
function assertDedicatedRepo(repo) {
  for (const args of [["remote","get-url","--all","origin"],["remote","get-url","--push","--all","origin"]]) {
    let urls;
    try { urls = git(repo,...args).toString().trim().split(/\r?\n/); }
    catch { throw new Error("Dedicated OMJN origin required"); }
    assert(urls.length === 1 && REPO_URLS.has(urls[0]), "Dedicated OMJN origin required (fetch and push)");
  }
}
function safeName(name) {
  return typeof name === "string" && !name.includes("\\") && !/[\u0000-\u001f\u007f]/.test(name)
    && name.split("/").every(p => p && p !== "." && p !== ".." && !p.startsWith(".") && !/[:*?"<>|]/.test(p));
}
function runtimePath(name) {
  if (!safeName(name)) return false;
  if (REQUIRED.includes(name) || OPTIONAL.includes(name)) return true;
  if (!/^(assets|sounds)\//.test(name)) return false;
  if (name.split("/").some(p => /^(node_modules|tests?|scripts?|playwright-report|test-results|backups?|archives?)$/i.test(p))) return false;
  return /\.(png|jpe?g|gif|webp|svg|ico|avif|mp3|wav|ogg|m4a|aac|flac|mp4|webm|woff2?|ttf|otf)$/i.test(name)
    || /^assets\/ads\/ads_manifest(?:\.example)?\.json$/.test(name);
}
function allowed(name) { return runtimePath(name) || META.includes(name); }
function checkNames(names) {
  const seen = new Set();
  for (const name of names) {
    assert(allowed(name), "Unexpected release path: " + name);
    const key = name.toLowerCase();
    assert(!seen.has(key), "Duplicate/case-colliding release path: " + name);
    seen.add(key);
  }
  for (const name of REQUIRED) assert(names.includes(name), "Missing required runtime file: " + name);
}
function orderedEntries(files) {
  return [...files].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)
    .map(([name, data]) => ({ path: name, bytes: data.length, sha256: digest(data) }));
}
function validateReferences(files) {
  // Only literal local page references and configured manifest URLs; preserve optional user media.
  const localRef = (owner, value) => {
    if (typeof value !== "string" || !value || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(value)) return;
    const clean = decodeURIComponent(value.split(/[?#]/)[0]);
    const dest = path.posix.normalize(path.posix.join(path.posix.dirname(owner), clean));
    assert(safeName(dest) && files.has(dest), "Missing or unsafe local reference: " + owner + " -> " + value);
  };
  for (const [name, data] of files) {
    if (/\.html$/.test(name)) {
      const html = data.toString("utf8").split("<body")[0];
      for (const m of html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) localRef(name, m[1]);
      // Runtime scripts are at the end of body; also check literal script src anywhere.
      for (const m of data.toString("utf8").matchAll(/<script\b[^>]*?\bsrc\s*=\s*["']([^"']+)["']/gi)) localRef(name, m[1]);
    }
    if (/(^|\/)ads_manifest\.json$/.test(name)) {
      const manifest = JSON.parse(data);
      assert(Array.isArray(manifest.items), "Invalid ad manifest: " + name);
      for (const item of manifest.items) localRef(name, item.url);
    }
    if (name === "soundboard_manifest.json") {
      const manifest = JSON.parse(data);
      assert(Array.isArray(manifest.categories), "Invalid soundboard manifest");
      for (const category of manifest.categories) {
        assert(Array.isArray(category.sounds), "Invalid soundboard category");
        for (const sound of category.sounds) localRef(name, sound.url);
      }
    }
  }
}
function createBundle(files, source, env, out) {
  scope(env);
  assert(shaPattern.test(source.commit) && Number.isFinite(Date.parse(source.updatedAt)), "Invalid source provenance");
  checkNames([...files.keys()]);
  assert([...files.keys()].every(runtimePath), "Runtime input contains metadata");
  validateReferences(files);
  const fingerprint = digest(json(orderedEntries(files)));
  const version = source.commit + "-" + fingerprint.slice(0,16) + "-" + env;
  const payload = new Map(files);
  payload.set("site-version.json", json({ version, updatedAt: source.updatedAt, environment: env }));
  const manifest = { schema: 1, environment: env, sourceCommit: source.commit, updatedAt: source.updatedAt,
    version, runtimeSha256: fingerprint, files: orderedEntries(payload) };
  if (source.promotedFrom) manifest.promotedFrom = source.promotedFrom;
  payload.set("release-manifest.json", json(manifest));
  const output = path.resolve(out);
  assert(!fs.existsSync(output), "Output must not exist: " + output);
  fs.mkdirSync(output, { recursive: false });
  try {
    for (const [name, data] of payload) {
      const dest = path.join(output, ...name.split("/"));
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, data, { flag: "wx" });
    }
    return verify(output);
  } catch (error) { fs.rmSync(output, { recursive: true, force: true }); throw error; }
}
function build(repo, ref, out) {
  repo = fs.realpathSync(repo);
  assertDedicatedRepo(repo);
  assert(shaPattern.test(ref), "Build requires an exact 40-character commit SHA");
  const actual = git(repo, "rev-parse", ref + "^{commit}").toString().trim();
  assert(actual === ref, "Source commit mismatch");
  const resolvedOut = path.join(fs.realpathSync(path.dirname(path.resolve(out))), path.basename(out));
  const root = fs.realpathSync(git(repo, "rev-parse", "--show-toplevel").toString().trim());
  const relative = path.relative(root, resolvedOut);
  assert(relative.startsWith(".." + path.sep) || path.isAbsolute(relative), "Build output must be outside repository");
  const prefix = scope("test") + "/";
  const tree = git(repo, "ls-tree", "-rz", "--full-tree", ref, "--", prefix).toString("utf8").split("\0").filter(Boolean);
  const files = new Map();
  for (const row of tree) {
    const tab = row.indexOf("\t");
    const [mode, type, object] = row.slice(0, tab).split(" ");
    const full = row.slice(tab + 1);
    assert(full.startsWith(prefix), "Unexpected source tree path");
    const name = full.slice(prefix.length);
    if (!runtimePath(name)) continue;
    assert(type === "blob" && /^100(644|755)$/.test(mode), "Non-regular runtime file: " + name);
    files.set(name, git(repo, "cat-file", "blob", object));
  }
  // Stamp source identity before runtime hashing (no self-hash cycle).
  const marker='const LOADED_RELEASE_SOURCE = "__OMJN_RELEASE_SOURCE__";';
  const shared=files.get("shared.js").toString("utf8");
  if(shared.includes(marker)){
    assert(shared.split(marker).length===2,"Duplicate loaded source marker");
    files.set("shared.js",Buffer.from(shared.replace(marker,'const LOADED_RELEASE_SOURCE = "'+ref+'";')));
  }
  const updatedAt = git(repo, "show", "-s", "--format=%cI", ref).toString().trim();
  return createBundle(files, { commit: ref, updatedAt }, "test", resolvedOut);
}
function readTree(dir, prefix = "") {
  const result = new Map();
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const name = prefix + entry.name;
    const full = path.join(dir, entry.name);
    assert(!entry.isSymbolicLink(), "Symlink in release: " + name);
    if (entry.isDirectory()) {
      assert(/^(assets|sounds)(\/|$)/.test(name) && safeName(name), "Unexpected release directory: " + name);
      const children = readTree(full, name + "/");
      assert(children.size > 0, "Empty release directory: " + name);
      for (const pair of children) result.set(...pair);
    } else {
      assert(entry.isFile() && allowed(name), "Unexpected release file: " + name);
      result.set(name, fs.readFileSync(full));
    }
  }
  return result;
}
function verify(dir) {
  assert(fs.lstatSync(dir).isDirectory() && !fs.lstatSync(dir).isSymbolicLink(), "Bundle must be a real directory");
  const payload = readTree(dir);
  checkNames([...payload.keys()]);
  assert(META.every(name => payload.has(name)), "Missing release metadata");
  const manifestBytes = payload.get("release-manifest.json");
  const manifest = JSON.parse(manifestBytes);
  scope(manifest.environment);
  assert(manifest.schema === 1 && shaPattern.test(manifest.sourceCommit) && Number.isFinite(Date.parse(manifest.updatedAt)), "Invalid manifest");
  if (manifest.environment === "prod") assert(hashPattern.test(manifest.promotedFrom || ""), "Production requires TEST provenance");
  else assert(!manifest.promotedFrom, "TEST bundle cannot be promoted metadata");
  const verifiedFiles = new Map(payload);
  payload.delete("release-manifest.json");
  assert(JSON.stringify(manifest.files) === JSON.stringify(orderedEntries(payload)), "Manifest file set/hash mismatch");
  const versionBytes = payload.get("site-version.json");
  payload.delete("site-version.json");
  validateReferences(payload);
  const stamp=/const LOADED_RELEASE_SOURCE = "([^"]+)";/.exec(payload.get("shared.js").toString("utf8"));
  if(stamp)assert(stamp[1]===manifest.sourceCommit,"Loaded source stamp mismatch");
  const fingerprint = digest(json(orderedEntries(payload)));
  assert(manifest.runtimeSha256 === fingerprint, "Runtime fingerprint mismatch");
  assert(manifest.version === manifest.sourceCommit + "-" + fingerprint.slice(0,16) + "-" + manifest.environment, "Version identity mismatch");
  assert(versionBytes.equals(json({ version: manifest.version, updatedAt: manifest.updatedAt, environment: manifest.environment })), "Version marker mismatch");
  return { manifest, manifestSha256: digest(manifestBytes), runtime: payload, verifiedFiles };
}
function approve(verified, source, hash) {
  assert(shaPattern.test(source || "") && verified.manifest.sourceCommit === source, "Approved source commit mismatch");
  assert(hashPattern.test(hash || "") && verified.manifestSha256 === hash, "Approved manifest SHA-256 mismatch");
}
function promote(bundle, out, source, hash) {
  const verified = verify(bundle);
  approve(verified, source, hash);
  assert(verified.manifest.environment === "test", "Promotion requires TEST artifact");
  return createBundle(verified.runtime, { commit: source, updatedAt: verified.manifest.updatedAt, promotedFrom: hash }, "prod", out);
}
async function verifyHosted(bundle, base, source, hash, fetcher = fetch) {
  const verified = verify(bundle);
  approve(verified, source, hash);
  const url = new URL(base);
  const expectedPath = "/" + scope(verified.manifest.environment) + "/";
  assert(url.pathname === expectedPath && !url.search && !url.hash && !url.username && !url.password, "Hosted base path/environment mismatch");
  assert(url.protocol === "https:" && url.hostname === "broskii09.github.io" && !url.port
    || url.protocol === "http:" && url.hostname === "127.0.0.1", "Unexpected verification origin");
  const entries = [...verified.manifest.files, { path: "release-manifest.json", sha256: verified.manifestSha256 }];
  for (const entry of entries) {
    const target = new URL(entry.path.split("/").map(encodeURIComponent).join("/"), url);
    target.searchParams.set("omjn-release", verified.manifest.version);
    const response = await fetcher(target, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) });
    assert(response.ok, "Hosted HTTP " + response.status + ": " + entry.path);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert(digest(bytes) === entry.sha256, "Hosted hash mismatch: " + entry.path);
  }
  return { version: verified.manifest.version, checked: entries.length, base: url.href };
}
function stage(bundle, repo, env, expectedHead, source, hash) {
  const verified = verify(bundle);
  approve(verified, source, hash);
  assert(verified.manifest.environment === env, "Bundle environment mismatch");
  const root = fs.realpathSync(git(repo, "rev-parse", "--show-toplevel").toString().trim());
  assertDedicatedRepo(root);
  const branch = git(root, "branch", "--show-current").toString().trim();
  assert(branch.startsWith("omjn-release-" + env + "-"), "Use a dedicated omjn-release-" + env + "-* branch");
  assert(shaPattern.test(expectedHead || "") && git(root, "rev-parse", "HEAD").toString().trim() === expectedHead, "Target HEAD mismatch");
  assert(!git(root, "status", "--porcelain", "--untracked-files=all").toString().trim(), "Target working tree/index must be clean");
  const targets = [...verified.verifiedFiles].map(([name, data]) => ({ name: scope(env) + "/" + name, data }));
  const prefix = scope(env) + "/";
  // An older active manifest outside the candidate can alter playback despite
  // every candidate byte matching. Block instead of silently deleting it.
  for (const name of ["soundboard_manifest.json","ads_manifest.example.json","assets/ads/ads_manifest.json","assets/ads/ads_manifest.example.json"]) {
    if (verified.verifiedFiles.has(name)) continue;
    const existing = path.join(root, ...prefix.split("/").filter(Boolean), ...name.split("/"));
    try {
      fs.lstatSync(existing);
      throw new Error("Unlisted active manifest in target; review before staging: " + name);
    } catch (error) { if (error.code !== "ENOENT" && error.code !== "ENOTDIR") throw error; }
  }
  for (const { name } of targets) {
    assert(name.startsWith(prefix) && !(env === "prod" && name.startsWith("OMJN/TEST/")), "Out-of-scope release path");
    let current = root;
    const parts = name.split("/");
    for (const [index, part] of parts.entries()) {
      current = path.join(current, part);
      if (!fs.existsSync(current)) {
        // lstat also detects dangling symlinks.
        try { fs.lstatSync(current); throw new Error("Unsafe target: " + current); }
        catch (error) { if (error.code !== "ENOENT") throw error; }
        continue;
      }
      const info = fs.lstatSync(current);
      assert(!info.isSymbolicLink() && (index === parts.length - 1 ? info.isFile() && info.nlink === 1 : info.isDirectory()), "Unsafe target: " + current);
    }
  }
  // Write exact allowlisted files only; never delete existing assets or documentation.
  // A failed copy leaves a review-branch working tree for manual inspection, never pushes.
  for (const { name, data } of targets) {
    const dest = path.join(root, ...name.split("/"));
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  git(root, "add", "--", ...targets.map(x => x.name));
  const changed = git(root, "diff", "--cached", "--name-only", "-z").toString().split("\0").filter(Boolean);
  const allowedTargets = new Set(targets.map(x => x.name));
  assert(changed.every(name => allowedTargets.has(name)), "Unexpected staged path; stop and inspect index");
  for (const { name, data } of targets) assert(git(root, "show", ":" + name).equals(data), "Staged bytes differ: " + name);
  return { branch, staged: changed, version: verified.manifest.version };
}
function summarize(result) {
  if (!result.manifest) return result;
  const { manifest, manifestSha256 } = result;
  return { environment: manifest.environment, version: manifest.version, sourceCommit: manifest.sourceCommit,
    fileCount: manifest.files.length + 1, runtimeSha256: manifest.runtimeSha256, manifestSha256 };
}
async function main(args) {
  const command = args.shift();
  const opts = {};
  while (args.length) {
    const key = args.shift(), value = args.shift();
    assert(/^--[a-z-]+$/.test(key) && value && !Object.hasOwn(opts, key), "Invalid CLI options");
    opts[key] = value;
  }
  const expected = {
    build: ["--repo","--ref","--out"], verify: ["--bundle"], promote: ["--bundle","--out","--approve-source","--approve-manifest"],
    hosted: ["--bundle","--base","--approve-source","--approve-manifest"],
    stage: ["--bundle","--repo","--environment","--expected-head","--approve-source","--approve-manifest"]
  }[command];
  assert(expected && Object.keys(opts).length === expected.length && expected.every(k => Object.hasOwn(opts,k)), "Invalid command or missing/unknown arguments");
  const source = opts["--approve-source"], hash = opts["--approve-manifest"];
  let result;
  if (command === "build") result = build(opts["--repo"],opts["--ref"],opts["--out"]);
  if (command === "verify") result = verify(opts["--bundle"]);
  if (command === "promote") result = promote(opts["--bundle"],opts["--out"],source,hash);
  if (command === "hosted") result = await verifyHosted(opts["--bundle"],opts["--base"],source,hash);
  if (command === "stage") result = stage(opts["--bundle"],opts["--repo"],opts["--environment"],opts["--expected-head"],source,hash);
  process.stdout.write(JSON.stringify(summarize(result),null,2) + "\n");
}
module.exports = { build, verify, promote, verifyHosted, stage, runtimePath, digest, REQUIRED, assertDedicatedRepo, checkNames, validateReferences, orderedEntries };
if (require.main === module) main(process.argv.slice(2)).catch(error => { console.error(error.message); process.exitCode = 1; });
