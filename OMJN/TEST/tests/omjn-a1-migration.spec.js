const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,startNextPerformer,openOperatorAdvancedSettings,watchPageErrors}=require("./omjn-test-helpers");
const fs=require("node:fs"),fsp=require("node:fs/promises"),os=require("node:os"),path=require("node:path"),http=require("node:http"),crypto=require("node:crypto"),{execFileSync}=require("node:child_process");
const LEGACY="6a6d60830f68df242c5fcadb0acb178aabeb9058",LEGACY_TREE="cd816862710345735e43632a970e577b4fa98cf7";
const currentRoot=path.resolve(__dirname,".."),repoRoot=path.resolve(currentRoot,"../..");
// The ordinary Chromium jobs already fetch full Git history. Extended jobs
// deliberately keep their existing shallow checkout and exercise current
// native persistent restart. No original case is skipped or changed.
const exactRollback=!process.env.OMJN_BROWSER;
test(exactRollback?"A1-M native browser restart and pinned 4B.1 rollback/reupgrade":"A1-M native persistent browser restart preserves preferences and media",async({playwright,browserName},testInfo)=>{
  test.setTimeout(90000); // Four actual browser process launches in the full-history case.
  const errors=[],dir=await fsp.mkdtemp(path.join(os.tmpdir(),"omjn-a1-migration-")),profile=path.join(dir,"profile");
  let root=currentRoot,legacyRoot=null,context=null,page=null;
  const hash=b=>crypto.createHash("sha256").update(b).digest("hex");
  const ext={".js":"text/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".ico":"image/x-icon"};
  const server=http.createServer((req,res)=>{
    try{
      const name=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
      if(!name.startsWith("/TEST/")){res.writeHead(404);res.end();return;}
      const file=path.resolve(root,name.slice(6)||"operator.html");
      if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error("fixture path");
      res.writeHead(200,{"Content-Type":ext[path.extname(file).toLowerCase()]||"application/octet-stream","Cache-Control":"no-store"});res.end(fs.readFileSync(file));
    }catch(_){res.writeHead(404);res.end();}
  });
  const keys=["showState.v1","showState.lastGood.v1","showState.invalid.v1","operator.history.v1","operator.history.commit.v1","operator.history.unpaired.v1","workspace.appearance.v1","sb.ui.v1","sb.embedWidth.v1","sb.embeds.v1","soundboard.masterVol.v1","soundboard.soundVol.v1","soundboard.stopFade.v1","soundboard.hotkeyMode.v1","soundboard.layerPrefs.v1","soundboard.favs.v1","soundboard.recents.v1","soundboard.usage.v1","soundboard.pins.v1","soundboard.freezeHotkeys.v1","soundboard.hotkeysSnapshot.v1","soundboard.fixedSources.v1"];
  const sentinels={"sb.ui.v1":{compact:true,stickyControls:false,repeatClickLayers:true},"sb.embeds.v1":{selectedId:"spotify_openmic",embeds:[]},"soundboard.soundVol.v1":{"qa-clip":31},"soundboard.layerPrefs.v1":{"qa-clip":true},"soundboard.favs.v1":["qa-clip"],"soundboard.recents.v1":["qa-clip"],"soundboard.usage.v1":{"qa-clip":3},"soundboard.pins.v1":{},"soundboard.hotkeysSnapshot.v1":{},"soundboard.fixedSources.v1":{pins:{},snapshot:{}}};
  const snapshot=p=>p.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(OMJN.scopedKey(k))])),keys);
  const layout=p=>p.evaluate(()=>localStorage.getItem(OMJN.scopedKey("workspace.layout.v1")));
  const readMedia=async(p,id)=>hash(Buffer.from(await p.evaluate(async id=>{const blob=await OMJN.getAsset(id);if(!blob)throw Error("Media missing after restart");return Array.from(new Uint8Array(await blob.arrayBuffer()));},id)));
  const close=async()=>{if(context){const closing=context;context=null;page=null;await closing.close();}};
  try{
    if(exactRollback){
      expect(execFileSync("git",["-C",repoRoot,"rev-parse",LEGACY+"^{tree}"],{encoding:"utf8"}).trim()).toBe(LEGACY_TREE);
      const archive=execFileSync("git",["-C",repoRoot,"archive","--format=tar",LEGACY,"OMJN/TEST"],{maxBuffer:64*1024*1024});
      execFileSync("tar",["-xf","-","-C",dir],{input:archive});
      legacyRoot=path.join(dir,"OMJN","TEST");
    }
    await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
    const baseURL="http://127.0.0.1:"+server.address().port+"/TEST/";
    async function open(useLegacy=false){
      root=useLegacy?legacyRoot:currentRoot;
      context=await playwright[browserName].launchPersistentContext(profile,{baseURL,headless:true,timezoneId:"America/Chicago",viewport:{width:1440,height:900}});
      await context.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
      await context.route("https://**/*",r=>r.abort());
      page=context.pages()[0]||await context.newPage();watchPageErrors(page,errors);
      await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
      expect(await page.evaluate(()=>OMJN.appScope)).toBe("test");
      // Check the actual loaded source response, not a simulated old UI.
      const response=await page.request.get(baseURL+"operator.js");
      expect(hash(await response.body())).toBe(hash(fs.readFileSync(path.join(root,"operator.js"))));
      if(useLegacy)await expect(page.locator("#workspaceSplitter")).toHaveCount(0);
    }
    await open(exactRollback);
    const row=await addPerformerFromFirstOpenSlot(page,"Migration media fixture");
    await row.locator(".qActionEdit").click();
    const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=4;c.height=4;const x=c.getContext("2d");x.fillStyle="#127ea0";x.fillRect(0,0,4,4);return c.toDataURL("image/png").split(",")[1];});
    await row.locator("input[type=file][accept='image/*']").setInputFiles({name:"migration.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().queue.find(s=>s.displayName==="Migration media fixture")?.media?.imageAssetId)).toBeTruthy();
    const id=await page.evaluate(()=>OMJN.loadState().queue.find(s=>s.displayName==="Migration media fixture").media.imageAssetId);
    if(await row.locator(".qActionCancel").isVisible())await row.locator(".qActionCancel").click();
    await startNextPerformer(page);
    await page.locator("#btnPauseResume").click();await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await openOperatorAdvancedSettings(page);await page.locator("#workspaceTheme").selectOption("light");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");await page.locator("#btnCloseSettings").click();
    await page.evaluate(values=>{
      for(const [k,v] of Object.entries(values))localStorage.setItem(OMJN.scopedKey(k),JSON.stringify(v));
      for(const [k,v] of Object.entries({"sb.embedWidth.v1":"517","soundboard.masterVol.v1":"43","soundboard.stopFade.v1":"150","soundboard.hotkeyMode.v1":"manual","soundboard.freezeHotkeys.v1":"1"}))localStorage.setItem(OMJN.scopedKey(k),v);
      localStorage.setItem("omjn.prod.workspace.layout.v1","production sentinel");
      localStorage.setItem("omjn.phase4a.prototype.sentinel","prototype sentinel");
    },sentinels);
    const prior=await snapshot(page),mediaHash=await readMedia(page,id);
    expect(await layout(page)).toBeNull();
    await close();await open();
    expect(await snapshot(page)).toEqual(prior);expect(await readMedia(page,id)).toBe(mediaHash);
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density","normal");
    await page.locator("#btnSettings").click();await page.getByRole("tab",{name:"Workspace",exact:true}).click();
    await page.locator("#workspaceDensity").selectOption("compact");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density","compact");
    await page.locator("#workspaceSplit").focus();await page.keyboard.press("End");
    await expect.poll(async()=>JSON.parse(await layout(page)).lastUsed.operator.queueRatio).toBe(.75);
    await page.locator("#workspaceCollapse").check();await expect(page.locator("#operatorLivePanel")).toBeHidden();
    await page.locator("#workspacePresetName").fill("Restart stage");await page.locator("#btnWorkspaceSavePreset").click();
    await expect.poll(async()=>JSON.parse(await layout(page)).named.length).toBe(1);
    const saved=await layout(page),record=JSON.parse(saved);
    expect(record.lastUsed.operator).toEqual({density:"compact",queueRatio:.75,liveControlVisible:false});
    // Duplicate name is rejected, and canceled explicit overwrite does not write.
    await page.locator("#workspacePresetName").fill("Restart stage");await page.locator("#btnWorkspaceSavePreset").click();
    await expect(page.locator("#workspaceLayoutStatus")).toContainText("already exists");
    expect(await layout(page)).toBe(saved);
    await page.locator("#workspacePreset").selectOption(record.named[0].id);
    page.once("dialog",d=>d.dismiss());await page.locator("#btnWorkspaceUpdatePreset").click();expect(await layout(page)).toBe(saved);
    await page.locator("#btnCloseSettings").click();
    expect(await snapshot(page)).toEqual(prior);expect(await readMedia(page,id)).toBe(mediaHash);
    await close();
    if(exactRollback){
      await open(true);expect(await snapshot(page)).toEqual(prior);expect(await layout(page)).toBe(saved);
      expect(await readMedia(page,id)).toBe(mediaHash);await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
      await close();
    }
    await open();
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density","compact");
    await expect(page.locator("#operatorLivePanel")).toBeHidden();
    expect(await layout(page)).toBe(saved);expect(await snapshot(page)).toEqual(prior);expect(await readMedia(page,id)).toBe(mediaHash);
    expect(await page.evaluate(()=>[localStorage.getItem("omjn.prod.workspace.layout.v1"),localStorage.getItem("omjn.phase4a.prototype.sentinel")])).toEqual(["production sentinel","prototype sentinel"]);
    await page.locator("#btnSettings").click();await page.getByRole("tab",{name:"Workspace",exact:true}).click();
    await expect(page.locator("#workspaceSplit")).toHaveValue("75");
    await page.locator("#workspacePreset").selectOption(record.named[0].id);
    await testInfo.attach("native-restart-migration",{body:JSON.stringify({browserName,exactRollback,legacy:exactRollback?LEGACY:null,mediaHash,layoutHash:hash(saved),unchangedKeys:keys.length,namedId:record.named[0].id,operator:record.lastUsed.operator},null,2),contentType:"application/json"});
    expect(errors).toEqual([]);
  }finally{
    await close();
    if(server.listening)await new Promise(resolve=>server.close(resolve));
    await fsp.rm(dir,{recursive:true,force:true,maxRetries:3});
  }
});
