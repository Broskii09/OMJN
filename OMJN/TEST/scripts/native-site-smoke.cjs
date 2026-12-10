"use strict";
// Serve the assembled review artifact at its intended project-site URL on loopback.
const fs=require("node:fs");
const path=require("node:path");
const http=require("node:http");
const {chromium}=require("playwright");
const {digest}=require("./release.cjs");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".jpg":"image/jpeg",".jpeg":"image/jpeg",".png":"image/png",".svg":"image/svg+xml",".ico":"image/x-icon",".webp":"image/webp"};
const assert=(ok,message)=>{if(!ok)throw new Error(message);};
async function main(dir){
  const report=JSON.parse(fs.readFileSync(path.join(dir,"assembly-report.json")));
  const root=path.join(dir,"site"), prefix="/OMJN/";
  const files=new Map(report.files.map(item=>[item.path,item]));
  const server=http.createServer((req,res)=>{
    try{
      const pathname=new URL(req.url,"http://127.0.0.1").pathname;
      if(!pathname.startsWith(prefix)){res.writeHead(404).end();return;}
      let name=decodeURIComponent(pathname.slice(prefix.length));
      if(!name||name==="TEST/")name+="index.html";
      if(!files.has(name)){res.writeHead(404).end();return;}
      const bytes=fs.readFileSync(path.join(root,...name.split("/")));
      res.writeHead(200,{"Content-Type":mime[path.extname(name)]||"application/octet-stream","Cache-Control":"no-store"}).end(bytes);
    }catch(error){res.writeHead(500).end();}
  });
  await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
  let browser;
  try{
    const base="http://127.0.0.1:"+server.address().port+prefix;
    for(const [name,item] of files){
      const response=await fetch(new URL(name.split("/").map(encodeURIComponent).join("/"),base),{redirect:"error",signal:AbortSignal.timeout(15000)});
      assert(response.ok,"Preview HTTP error: "+name);
      assert(digest(Buffer.from(await response.arrayBuffer()))===item.sha256,"Preview file hash mismatch: "+name);
    }
    browser=await chromium.launch();
    const context=await browser.newContext({timezoneId:"America/Chicago"});
    await context.route("**/*",route=>new URL(route.request().url()).origin===new URL(base).origin?route.continue():route.abort());
    for(const [folder,env,version] of [["","prod",report.production.version],["TEST/","test",report.test.version]]){
      for(const [file,selector] of [["","a[href='./operator.html']"],["operator.html","#btnStart"],["viewer.html","#root"],["soundboard.html","#sbPads"]]){
        const page=await context.newPage();
        const errors=[];
        page.on("pageerror",e=>errors.push(e.message));
        const response=await page.goto(base+folder+file,{waitUntil:"domcontentloaded"});
        assert(response?.ok(),"Page failed: "+folder+file);
        await page.locator(selector).waitFor({state:"attached",timeout:10000});
        await page.waitForFunction(({env,version})=>typeof OMJN!=="undefined"&&OMJN.appScope===env&&OMJN.getSiteVersion()===version,{env,version},{timeout:10000});
        if(file==="operator.html"){
          const scope=await page.evaluate(()=>OMJN.scopedKey("phase2c.preview"));
          assert(scope==="omjn."+env+".phase2c.preview","Unexpected storage namespace");
          if(env==="prod")await page.evaluate(key=>localStorage.setItem(key,"production-probe"),scope);
          else {
            const result=await page.evaluate(key=>({test:localStorage.getItem(key),prod:localStorage.getItem("omjn.prod.phase2c.preview")}),scope);
            assert(result.test===null&&result.prod==="production-probe","Environment namespace mismatch");
          }
        }
        assert(errors.length===0,folder+file+": "+errors.join("; "));
        await page.close();
      }
    }
    await context.close();
    console.log(JSON.stringify({result:"passed",pages:8,checked:files.size,environmentNamespaces:"verified",externalNetwork:"blocked",siteSha256:report.siteSha256},null,2));
  }finally{
    if(browser)await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}
main(process.argv[2]).catch(error=>{console.error(error);process.exitCode=1;});
