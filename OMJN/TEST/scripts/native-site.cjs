"use strict";
// Assemble a review-only GitHub project-site preview. No Pages APIs or deployment.
const fs = require("node:fs");
const path = require("node:path");
const {execFileSync} = require("node:child_process");
const {assertDedicatedRepo,runtimePath,checkNames,validateReferences,orderedEntries,digest,verify} = require("./release.cjs");
const git = (repo,...args) => execFileSync("git",["-C",repo,...args],{maxBuffer:64*1024*1024});
const assert = (ok,message) => { if(!ok) throw new Error(message); };
const sha = /^[0-9a-f]{40}$/;
const hash = /^[0-9a-f]{64}$/;
const json = data => Buffer.from(JSON.stringify(data,null,2)+"\n");

// Production stays on its existing approved source and version, not the TEST tree.
// This is an assembly rehearsal, never an approval to publish or promote.
function productionFiles(repo,ref) {
  assertDedicatedRepo(repo);
  assert(sha.test(ref||"") && git(repo,"rev-parse",ref+"^{commit}").toString().trim()===ref,"Exact production baseline SHA required");
  const files = new Map();
  const rows=git(repo,"ls-tree","-rz","--full-tree",ref,"--","OMJN/").toString("utf8").split("\0").filter(Boolean);
  for(const row of rows){
    const tab=row.indexOf("\t");
    const [mode,type,object]=row.slice(0,tab).split(" ");
    const name=row.slice(tab+1).slice("OMJN/".length);
    if(!runtimePath(name) && name!=="site-version.json") continue;
    assert(type==="blob" && /^100(644|755)$/.test(mode),"Non-regular production runtime file: "+name);
    files.set(name,git(repo,"cat-file","blob",object));
  }
  checkNames([...files.keys()]);
  assert(files.has("site-version.json"),"Missing production version marker");
  const marker=JSON.parse(files.get("site-version.json"));
  assert(typeof marker.version==="string" && marker.version && marker.environment==="prod","Invalid production baseline version");
  const runtime=new Map(files);
  runtime.delete("site-version.json");
  validateReferences(runtime);
  return {files,marker};
}
function expectedSite(repo,prodRef,testBundle,testRef,testHash){
  assert(sha.test(testRef||"") && hash.test(testHash||""),"Exact TEST source and manifest digest required");
  const candidate=verify(testBundle);
  assert(candidate.manifest.environment==="test" && candidate.manifest.sourceCommit===testRef && candidate.manifestSha256===testHash,"TEST candidate approval identity mismatch");
  // Verify the candidate belongs to the actual checked-out Git history.
  assert(git(repo,"rev-parse",testRef+"^{commit}").toString().trim()===testRef,"TEST commit absent from dedicated repository");
  const prod=productionFiles(repo,prodRef);
  const files=new Map(prod.files);
  for(const [name,data] of candidate.verifiedFiles) files.set("TEST/"+name,data);
  const entries=orderedEntries(files);
  const report={schema:1,purpose:"review-only-not-approved-for-publishing",production:{sourceCommit:prodRef,version:prod.marker.version,files:prod.files.size},test:{sourceCommit:testRef,version:candidate.manifest.version,manifestSha256:testHash,files:candidate.verifiedFiles.size},siteSha256:digest(json(entries)),files:entries};
  return {files,report};
}
function readFiles(dir,prefix=""){
  assert(fs.lstatSync(dir).isDirectory()&&!fs.lstatSync(dir).isSymbolicLink(),"Expected real site directory");
  const files=new Map();
  for(const item of fs.readdirSync(dir,{withFileTypes:true})){
    const name=prefix+item.name, full=path.join(dir,item.name);
    if(item.isDirectory()){
      const children=readFiles(full,name+"/");
      assert(children.size,"Empty site directory: "+name);
      for(const pair of children) files.set(...pair);
    }else{
      assert(item.isFile()&&!item.isSymbolicLink(),"Non-regular site entry: "+name);
      files.set(name,fs.readFileSync(full));
    }
  }
  return files;
}
function verifySite(repo,prodRef,testBundle,testRef,testHash,out){
  const expected=expectedSite(repo,prodRef,testBundle,testRef,testHash);
  const names=fs.readdirSync(out).sort();
  assert(JSON.stringify(names)===JSON.stringify(["assembly-report.json","site"]),"Unexpected assembly entries");
  const reportFile=path.join(out,"assembly-report.json");
  assert(fs.lstatSync(reportFile).isFile()&&!fs.lstatSync(reportFile).isSymbolicLink(),"Unsafe assembly report");
  assert(fs.readFileSync(reportFile).equals(json(expected.report)),"Assembly report differs from approved inputs");
  const actual=readFiles(path.join(out,"site"));
  assert(JSON.stringify(orderedEntries(actual))===JSON.stringify(expected.report.files),"Assembled site path/byte mismatch");
  return expected.report;
}
function assemble(repo,prodRef,testBundle,testRef,testHash,out){
  const expected=expectedSite(repo,prodRef,testBundle,testRef,testHash);
  const root=fs.realpathSync(git(repo,"rev-parse","--show-toplevel").toString().trim());
  out=path.join(fs.realpathSync(path.dirname(path.resolve(out))),path.basename(out));
  const relative=path.relative(root,out);
  assert(relative.startsWith(".."+path.sep)||path.isAbsolute(relative),"Assembly output must be outside repository");
  assert(!fs.existsSync(out),"Assembly output already exists");
  fs.mkdirSync(out);
  try{
    const site=path.join(out,"site");
    fs.mkdirSync(site);
    for(const [name,data] of expected.files){
      const dest=path.join(site,...name.split("/"));
      fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.writeFileSync(dest,data,{flag:"wx"});
    }
    fs.writeFileSync(path.join(out,"assembly-report.json"),json(expected.report),{flag:"wx"});
    return verifySite(repo,prodRef,testBundle,testRef,testHash,out);
  }catch(error){fs.rmSync(out,{recursive:true,force:true});throw error;}
}
function main(args){
  const [command,repo,prodRef,testBundle,testRef,testHash,out]=args;
  assert(args.length===7 && ["assemble","verify"].includes(command),"Usage: native-site.cjs assemble|verify REPO PROD_SHA TEST_BUNDLE TEST_SHA TEST_MANIFEST_SHA OUTPUT");
  const result=(command==="assemble"?assemble:verifySite)(repo,prodRef,testBundle,testRef,testHash,out);
  console.log(JSON.stringify({purpose:result.purpose,production:result.production,test:result.test,siteSha256:result.siteSha256,fileCount:result.files.length},null,2));
}
module.exports={assemble,verifySite,productionFiles};
if(require.main===module){try{main(process.argv.slice(2));}catch(error){console.error(error.message);process.exitCode=1;}}
