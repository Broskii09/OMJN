"use strict";
// Exercise the packaged TEST candidate at the actual hosted base path, without publishing.
const fs=require("node:fs");
const path=require("node:path");
const http=require("node:http");
const {chromium}=require("playwright");
const {verify,verifyHosted}=require("./release.cjs");
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".png":"image/png",".jpg":"image/jpeg",".jpeg":"image/jpeg",".svg":"image/svg+xml",".ico":"image/x-icon",".webp":"image/webp"};
async function main(bundle){
  const verified=verify(bundle);
  if(verified.manifest.environment!=="test") throw new Error("Packaged smoke requires TEST");
  const prefix="/OMJN/TEST/";
  const allowed=new Set([...verified.manifest.files.map(f=>f.path),"release-manifest.json"]);
  const server=http.createServer((req,res)=>{
    try{
      const pathname=new URL(req.url,"http://127.0.0.1").pathname;
      if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
      const name=decodeURIComponent(pathname.slice(prefix.length))||"index.html";
      if(!allowed.has(name)){res.writeHead(404).end();return;}
      const bytes=fs.readFileSync(path.join(bundle,...name.split("/")));
      res.writeHead(200,{"Content-Type":types[path.extname(name)]||"application/octet-stream","Cache-Control":"no-store"}).end(bytes);
    }catch(error){res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  let browser;
  try{
    const base="http://127.0.0.1:"+server.address().port+prefix;
    const report=await verifyHosted(bundle,base,verified.manifest.sourceCommit,verified.manifestSha256);
    browser=await chromium.launch();
    const context=await browser.newContext({timezoneId:"America/Chicago"});
    // Network-independent package check: third-party providers are tested separately.
    await context.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    for(const [file,selector] of [["","a[href='./operator.html']"],["operator.html","#btnStart"],["viewer.html","#root"],["soundboard.html","#sbPads"]]){
      const page=await context.newPage();
      const errors=[];
      page.on("pageerror",e=>errors.push(e.message));
      const response=await page.goto(base+file,{waitUntil:"domcontentloaded"});
      if(!response?.ok()) throw new Error("Page failed: "+file);
      await page.locator(selector).waitFor({state:"attached",timeout:10000});
      await page.waitForFunction(version=>typeof OMJN!=="undefined"&&OMJN.appScope==="test"&&OMJN.getSiteVersion()===version,verified.manifest.version,{timeout:10000});
      if(errors.length) throw new Error(file+": "+errors.join("; "));
      await page.close();
    }
    await context.close();
    console.log(JSON.stringify({...report,pages:4,externalNetwork:"blocked",result:"passed"},null,2));
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});
