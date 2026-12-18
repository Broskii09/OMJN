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
  context:async({playwright,baseURL,timezoneId,viewport,acceptDownloads,headless,contextOptions},use)=>{
    const context=await persistentContext(playwright.webkit,{...contextOptions,baseURL,timezoneId,viewport,acceptDownloads,headless});
    // The Playwright Test runner owns tracing and failure screenshots via
    // playwright.config.js. Do not start or stop a second trace here:
    // runner teardown collects its own trace chunks when the context closes.
    try{await use(context);}
    finally{await context.close();}
  }
}):base.test;

module.exports={test,expect:base.expect,freshBrowserContext,persistentContext};
