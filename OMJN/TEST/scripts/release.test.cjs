"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { build, verify, promote, verifyHosted, stage, runtimePath, REQUIRED } = require("./release.cjs");
const git = (repo,...args) => execFileSync("git",["-C",repo,...args],{stdio:["ignore","pipe","pipe"]}).toString().trim();
function fixture(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),"omjn-release-"));
  t.after(() => fs.rmSync(temp,{recursive:true,force:true}));
  const repo = path.join(temp,"repo");
  fs.mkdirSync(repo);
  git(repo,"init","-b","main");
  git(repo,"remote","add","origin","https://github.com/Broskii09/OMJN.git");
  git(repo,"config","user.email","fixture@example.invalid");
  git(repo,"config","user.name","Release fixture");
  function put(name,content) {
    const p = path.join(repo,name);
    fs.mkdirSync(path.dirname(p),{recursive:true});
    fs.writeFileSync(p,content);
  }
  for (const name of REQUIRED) {
    const content = name.endsWith(".html") ? '<html><head><link rel="stylesheet" href="./app.css"></head><body><script src="./shared.js"></script></body></html>'
      : name === "ads_manifest.json" ? JSON.stringify({items:[{url:"./assets/sponsor.png"}]}) : "fixture " + name;
    put("OMJN/TEST/"+name,content);
  }
  put("OMJN/TEST/assets/sponsor.png",Buffer.from([1,2,3,4]));
  put("OMJN/TEST/assets/old-image.jpg","legacy configurable image");
  put("OMJN/TEST/assets/archive.zip","excluded");
  put("OMJN/TEST/tests/unit.spec.js","excluded");
  put("OMJN/TEST/package.json","excluded");
  put("OMJN/TEST/site-version.json","stale marker");
  put("OMJN/TEST/PATCH_NOTES.md","excluded");
  put("OMJN/TEST/soundboard_manifest.example.json","excluded");
  put("OMJN/TEST/node_modules/example.js","excluded");
  put("OMJN/operator.js","production sentinel");
  put("OMJN/assets/production-only.png","production asset");
  put("RayLeos/index.html","unrelated sentinel");
  put("OMJN-working/OMJN/operator.js","historical sentinel");
  git(repo,"add",".");
  git(repo,"commit","-m","Fixture");
  const ref = git(repo,"rev-parse","HEAD");
  const bundle = path.join(temp,"test-bundle");
  const result = build(repo,ref,bundle);
  return {temp,repo,ref,bundle,result,put};
}
test("build uses committed bytes, exact allowlist, generated marker and deterministic output",t=>{
  const f=fixture(t);
  f.put("OMJN/TEST/operator.js","uncommitted change");
  const next=build(f.repo,f.ref,path.join(f.temp,"second"));
  assert.equal(next.manifestSha256,f.result.manifestSha256);
  assert.equal(fs.readFileSync(path.join(f.bundle,"operator.js"),"utf8"),"fixture operator.js");
  assert.equal(next.manifest.environment,"test");
  assert.equal(next.manifest.sourceCommit,f.ref);
  assert.ok(next.manifest.version.endsWith("-test"));
  assert.ok(next.manifest.files.some(x=>x.path==="assets/old-image.jpg"));
  for(const file of ["archive.zip","package.json","PATCH_NOTES.md","node_modules","tests","soundboard_manifest.example.json"])
    assert.equal(fs.existsSync(path.join(f.bundle,file)),false);
  assert.equal(fs.existsSync(path.join(f.bundle,"assets/archive.zip")),false);
  assert.throws(()=>build(f.repo,"main",path.join(f.temp,"bad")),/exact/);
  assert.throws(()=>build(f.repo,f.ref,path.join(f.repo,"bad")),/outside repository/);
  assert.throws(()=>build(f.repo,f.ref,f.bundle),/must not exist/);
});
test("allowlist rejects traversal, source tools and executable assets",()=>{
  for(const name of ["../operator.js","assets/../a.png","assets\\a.png","assets/.hidden/a.png","assets/node_modules/a.png","assets/scripts/a.svg","assets/a.js","assets/a.zip","TEST/operator.js","package.json","site-version.json","release-manifest.json"])
    assert.equal(runtimePath(name),false,name);
  for(const name of ["operator.js","assets/logo with spaces.png","sounds/applause.mp3","assets/ads/ads_manifest.json"])
    assert.equal(runtimePath(name),true,name);
});
test("tampered bytes, extra files and version metadata fail verification",t=>{
  const f=fixture(t);
  const file=path.join(f.bundle,"operator.js");
  const original=fs.readFileSync(file);
  fs.writeFileSync(file,"tampered");
  assert.throws(()=>verify(f.bundle),/hash mismatch/);
  fs.writeFileSync(file,original);
  const extra=path.join(f.bundle,"unexpected.zip");
  fs.writeFileSync(extra,"bad");
  assert.throws(()=>verify(f.bundle),/Unexpected release file/);
  fs.unlinkSync(extra);
  fs.writeFileSync(path.join(f.bundle,"site-version.json"),"{}");
  assert.throws(()=>verify(f.bundle),/hash mismatch/);
});
test("promotion requires exact approved TEST digest and commit, keeps runtime bytes identical",t=>{
  const f=fixture(t);
  const out=path.join(f.temp,"production-bundle");
  assert.throws(()=>promote(f.bundle,out,f.ref,"0".repeat(64)),/manifest SHA-256/);
  assert.throws(()=>promote(f.bundle,out,"0".repeat(40),f.result.manifestSha256),/source commit/);
  const prod=promote(f.bundle,out,f.ref,f.result.manifestSha256);
  assert.equal(prod.manifest.environment,"prod");
  assert.equal(prod.manifest.promotedFrom,f.result.manifestSha256);
  assert.equal(prod.manifest.runtimeSha256,f.result.manifest.runtimeSha256);
  assert.notEqual(prod.manifest.version,f.result.manifest.version);
  for (const [name,data] of f.result.runtime) assert.deepEqual(prod.runtime.get(name),data);
  assert.throws(()=>promote(out,path.join(f.temp,"second-prod"),f.ref,prod.manifestSha256),/requires TEST/);
});
test("missing configured local media prevents candidate creation",t=>{
  const f=fixture(t);
  f.put("OMJN/TEST/ads_manifest.json",JSON.stringify({items:[{url:"./assets/missing.png"}]}));
  git(f.repo,"add",".");git(f.repo,"commit","-m","Missing media");
  assert.throws(()=>build(f.repo,git(f.repo,"rev-parse","HEAD"),path.join(f.temp,"bad")),/Missing or unsafe local reference/);
});
test("stage refuses main, wrong environment, stale HEAD and dirty tree; TEST writes only TEST paths",t=>{
  const f=fixture(t);
  const hash=f.result.manifestSha256;
  assert.throws(()=>stage(f.bundle,f.repo,"test",f.ref,f.ref,hash),/dedicated/);
  git(f.repo,"checkout","-b","omjn-release-test-fixture");
  assert.throws(()=>stage(f.bundle,f.repo,"prod",f.ref,f.ref,hash),/environment mismatch/);
  assert.throws(()=>stage(f.bundle,f.repo,"test","0".repeat(40),f.ref,hash),/HEAD mismatch/);
  f.put("RayLeos/index.html","dirty");
  assert.throws(()=>stage(f.bundle,f.repo,"test",f.ref,f.ref,hash),/must be clean/);
  git(f.repo,"restore","RayLeos/index.html");
  const staged=stage(f.bundle,f.repo,"test",f.ref,f.ref,hash);
  assert.ok(staged.staged.length>0);
  assert.ok(staged.staged.every(name=>name.startsWith("OMJN/TEST/")));
  assert.equal(fs.readFileSync(path.join(f.repo,"OMJN/operator.js"),"utf8"),"production sentinel");
  assert.equal(fs.readFileSync(path.join(f.repo,"RayLeos/index.html"),"utf8"),"unrelated sentinel");
  assert.equal(git(f.repo,"rev-parse","HEAD"),f.ref);
  assert.equal(git(f.repo,"rev-parse","main"),f.ref);
});
test("production staging cannot change TEST or unrelated projects; old assets are retained",t=>{
  const f=fixture(t);
  const out=path.join(f.temp,"production-bundle");
  const prod=promote(f.bundle,out,f.ref,f.result.manifestSha256);
  git(f.repo,"checkout","-b","omjn-release-prod-fixture");
  const staged=stage(out,f.repo,"prod",f.ref,f.ref,prod.manifestSha256);
  assert.ok(staged.staged.every(name=>name.startsWith("OMJN/")&&!name.startsWith("OMJN/TEST/")));
  assert.equal(fs.readFileSync(path.join(f.repo,"OMJN/TEST/site-version.json"),"utf8"),"stale marker");
  assert.equal(fs.readFileSync(path.join(f.repo,"OMJN/assets/production-only.png"),"utf8"),"production asset");
  assert.equal(fs.readFileSync(path.join(f.repo,"RayLeos/index.html"),"utf8"),"unrelated sentinel");
  assert.equal(git(f.repo,"rev-parse","HEAD"),f.ref);
});
test("hosted verifier checks every byte, rejects wrong path and detects stale response",async t=>{
  const f=fixture(t);
  const base="https://broskii09.github.io/OMJN/TEST/";
  const fetcher=async url=>{
    const name=decodeURIComponent(url.pathname.slice("/OMJN/TEST/".length));
    return new Response(fs.readFileSync(path.join(f.bundle,name)));
  };
  const result=await verifyHosted(f.bundle,base,f.ref,f.result.manifestSha256,fetcher);
  assert.equal(result.checked,f.result.manifest.files.length+1);
  await assert.rejects(verifyHosted(f.bundle,"https://broskii09.github.io/OMJN/",f.ref,f.result.manifestSha256,fetcher),/base path/);
  await assert.rejects(verifyHosted(f.bundle,base,f.ref,f.result.manifestSha256,async()=>new Response("stale")),/Hosted hash mismatch/);
  await assert.rejects(verifyHosted(f.bundle,base,f.ref,f.result.manifestSha256,async()=>new Response("missing",{status:404})),/Hosted HTTP 404/);
});

test("stage blocks an active media manifest outside the approved candidate without writing",t=>{
  const f=fixture(t);
  f.put("OMJN/TEST/soundboard_manifest.json",JSON.stringify({categories:[]}));
  git(f.repo,"add",".");
  git(f.repo,"commit","-m","Destination-specific soundboard manifest");
  git(f.repo,"checkout","-b","omjn-release-test-fixture");
  const target=git(f.repo,"rev-parse","HEAD");
  assert.throws(()=>stage(f.bundle,f.repo,"test",target,f.ref,f.result.manifestSha256),/Unlisted active manifest/);
  assert.equal(git(f.repo,"status","--porcelain"),"");
  assert.equal(fs.readFileSync(path.join(f.repo,"OMJN/TEST/site-version.json"),"utf8"),"stale marker");
});


test("release commands reject former shared repository and mismatched push remotes",t=>{
  const f=fixture(t);
  git(f.repo,"remote","set-url","origin","https://github.com/Broskii09/Broskii09.github.io.git");
  assert.throws(()=>build(f.repo,f.ref,path.join(f.temp,"wrong-repo")),/Dedicated OMJN origin/);
  git(f.repo,"checkout","-b","omjn-release-test-fixture");
  assert.throws(()=>stage(f.bundle,f.repo,"test",f.ref,f.ref,f.result.manifestSha256),/Dedicated OMJN origin/);
  git(f.repo,"remote","set-url","origin","https://github.com/Broskii09/OMJN.git");
  git(f.repo,"remote","set-url","--push","origin","https://github.com/Broskii09/Broskii09.github.io.git");
  assert.throws(()=>stage(f.bundle,f.repo,"test",f.ref,f.ref,f.result.manifestSha256),/Dedicated OMJN origin/);
  assert.equal(git(f.repo,"status","--porcelain"),"");
});


test("native site assembly preserves production bytes and marker separately from TEST, and detects tampering",t=>{
  const {assemble,verifySite}=require("./native-site.cjs");
  const f=fixture(t);
  for(const name of REQUIRED){
    if(name==="operator.js") continue;
    f.put("OMJN/"+name,fs.readFileSync(path.join(f.bundle,name)));
  }
  f.put("OMJN/assets/sponsor.png",Buffer.from([5,6,7,8]));
  const legacy=JSON.stringify({environment:"prod",version:"legacy-production",updatedAt:"2026-04-10T20:07:34-05:00"});
  f.put("OMJN/site-version.json",legacy);
  git(f.repo,"add",".");git(f.repo,"commit","-m","Production baseline fixture");
  const prodRef=git(f.repo,"rev-parse","HEAD");
  const out=path.join(f.temp,"combined");
  const hash=f.result.manifestSha256;
  assert.throws(()=>assemble(f.repo,prodRef,f.bundle,f.ref,"0".repeat(64),out),/approval identity mismatch/);
  assert.throws(()=>assemble(f.repo,prodRef,f.bundle,f.ref,hash,path.join(f.repo,"combined")),/outside repository/);
  const report=assemble(f.repo,prodRef,f.bundle,f.ref,hash,out);
  assert.equal(report.production.sourceCommit,prodRef);
  assert.equal(report.test.sourceCommit,f.ref);
  assert.equal(report.purpose,"review-only-not-approved-for-publishing");
  const site=path.join(out,"site");
  assert.equal(fs.readFileSync(path.join(site,"operator.js"),"utf8"),"production sentinel");
  assert.equal(fs.readFileSync(path.join(site,"site-version.json"),"utf8"),legacy);
  assert.equal(fs.readFileSync(path.join(site,"TEST/operator.js"),"utf8"),"fixture operator.js");
  assert.equal(fs.existsSync(path.join(site,"RayLeos")),false);
  assert.equal(fs.existsSync(path.join(site,"TEST/package.json")),false);
  assert.deepEqual(verifySite(f.repo,prodRef,f.bundle,f.ref,hash,out),report);
  fs.writeFileSync(path.join(site,"TEST/operator.js"),"changed");
  assert.throws(()=>verifySite(f.repo,prodRef,f.bundle,f.ref,hash,out),/path\/byte mismatch/);
});

test("release stamps exact loaded source identity before hashing and preserves it during promotion",t=>{
  const f=fixture(t);
  f.put("OMJN/TEST/shared.js",'const LOADED_RELEASE_SOURCE = "__OMJN_RELEASE_SOURCE__";\n');
  git(f.repo,"add",".");git(f.repo,"commit","-m","Loaded source stamp");
  const ref=git(f.repo,"rev-parse","HEAD"),out=path.join(f.temp,"stamped");
  const built=build(f.repo,ref,out);
  assert.equal(fs.readFileSync(path.join(out,"shared.js"),"utf8"),'const LOADED_RELEASE_SOURCE = "'+ref+'";\n');
  const second=build(f.repo,ref,path.join(f.temp,"stamped-again"));assert.equal(second.manifestSha256,built.manifestSha256);
  const prod=promote(out,path.join(f.temp,"stamped-prod"),ref,built.manifestSha256);assert.deepEqual(prod.runtime.get("shared.js"),built.runtime.get("shared.js"));
});
