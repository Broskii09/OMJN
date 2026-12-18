// Native, isolated persistent WebKit profiles: ephemeral WebKit does not
// support IndexedDB Blob storage (WebKit bug 156347). No storage API shims.
const base=require("@playwright/test");
const fs=require("node:fs/promises"),os=require("node:os"),path=require("node:path");

async function persistentContext(browserType,options={}){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),"omjn-webkit-"));
  let context;
  try{
    context=await browserType.launchPersistentContext(dir,options);
  }catch(error){await fs.rm(dir,{recursive:true,force:true});throw error;}
  const close=context.close.bind(context);
  let closing;
  context.close=()=>closing||(closing=(async()=>{
    try{await close();}finally{await fs.rm(dir,{recursive:true,force:true,maxRetries:3});}
  })());
  return context;
}

async function freshBrowserContext(browser,options){
  const type=browser.browserType();
  return type.name()==="webkit"?persistentContext(type,options):browser.newContext(options);
}

const test=process.env.OMJN_BROWSER==="webkit"?base.test.extend({
  context:async({playwright,baseURL,timezoneId,viewport,acceptDownloads,headless,contextOptions},use,testInfo)=>{
    const context=await persistentContext(playwright.webkit,{...contextOptions,baseURL,timezoneId,viewport,acceptDownloads,headless});
    try{
      await context.tracing.start({screenshots:true,snapshots:true,sources:true});
      await use(context);
    }finally{
      try{
        if(testInfo.status!==testInfo.expectedStatus){
          for(const [i,page] of context.pages().entries()){
            try{await page.screenshot({path:testInfo.outputPath("native-webkit-"+i+".png"),timeout:5000});}catch(_){}
          }
          const tracePath=testInfo.outputPath("native-webkit-trace.zip");
          await context.tracing.stop({path:tracePath});
          await testInfo.attach("native WebKit trace",{path:tracePath,contentType:"application/zip"});
        }else await context.tracing.stop();
      }finally{await context.close();}
    }
  }
}):base.test;

module.exports={test,expect:base.expect,freshBrowserContext,persistentContext};
