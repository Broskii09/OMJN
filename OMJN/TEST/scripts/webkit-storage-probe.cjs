// Native provider witness, independent of OMJN storage helpers.
// Run in CI before the full persistent WebKit suite.
const {webkit}=require("@playwright/test");
const {persistentContext}=require("../tests/omjn-browser-fixtures");
const http=require("node:http");
const assert=require("node:assert/strict");

async function roundTrip(context){
  const page=await context.newPage();
  await page.goto(origin);
  await page.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open("omjn-native-blob-probe",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("media");
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    try{
      await new Promise((resolve,reject)=>{
        const tx=db.transaction("media","readwrite");
        tx.objectStore("media").put(new Blob([new Uint8Array([0,127,255])],{type:"application/octet-stream"}),"blob");
        tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error||Error("Native write aborted."));
      });
    }finally{db.close();}
  });
  await page.reload();
  const next=await context.newPage();await next.goto(origin);
  const observed=await next.evaluate(async()=>{
    const db=await new Promise((resolve,reject)=>{
      const req=indexedDB.open("omjn-native-blob-probe",1);
      req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
    });
    try{
      const value=await new Promise((resolve,reject)=>{
        const tx=db.transaction("media","readonly"),req=tx.objectStore("media").get("blob");
        tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
      });
      return {blob:value instanceof Blob,type:value?.type,bytes:[...new Uint8Array(await value.arrayBuffer())]};
    }finally{db.close();}
  });
  assert.deepEqual(observed,{blob:true,type:"application/octet-stream",bytes:[0,127,255]});
}
const server=http.createServer((req,res)=>{res.writeHead(200,{"Content-Type":"text/html"});res.end("<!doctype html><title>Native storage probe</title>");});
let origin;
async function main(){
  await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
  origin="http://127.0.0.1:"+server.address().port;
  const browser=await webkit.launch();
  try{
    const ephemeral=await browser.newContext();
    try{await roundTrip(ephemeral);console.log("Ephemeral native Blob round trip: PASS");}
    catch(error){
      if(!/UnknownError: Error preparing Blob\/File data to be stored in object store/.test(String(error)))throw error;
      console.log("Ephemeral native Blob round trip: UNSUPPORTED (native WebKit private-session restriction)");
    }finally{await ephemeral.close();}
  }finally{await browser.close();}
  const persistent=await persistentContext(webkit);
  try{await roundTrip(persistent);console.log("Persistent native Blob round trip, reload and second page: PASS");}
  finally{await persistent.close();}
}
const deadline=setTimeout(()=>{console.error("Native WebKit storage probe timed out");process.exit(1);},120000);
main().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>{clearTimeout(deadline);server.close();});
