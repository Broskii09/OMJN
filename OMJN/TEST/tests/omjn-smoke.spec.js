const { test, expect, freshBrowserContext } = require("./omjn-browser-fixtures");
const {
  addPerformerFromFirstOpenSlot,
  expectActionButtonsFit,
  expectOpenSlotActionsFit,
  openViewerPage,
  startNextPerformer,
  watchPageErrors,
} = require("./omjn-test-helpers");

// Queue rendering can replace a row between locator resolution and scrolling.
// Re-resolve only on the observed transient detachment; all other errors and
// the existing layout assertions remain failures.
async function scrollStable(locator){
  for(let attempt=0;attempt<3;attempt++){
    try{
      await locator.scrollIntoViewIfNeeded({timeout:2000});
      return;
    }catch(error){
      if(attempt===2 || !/Element is not attached to the DOM/i.test(String(error?.message))) throw error;
    }
  }
}

async function expectNoPageHorizontalOverflow(page){
  const metrics = await page.evaluate(() => ({
    innerWidth: window.innerWidth,
    docScrollWidth: document.documentElement.scrollWidth,
    bodyScrollWidth: document.body.scrollWidth,
  }));
  expect(metrics.docScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
  expect(metrics.bodyScrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

test.describe("OMJN TEST smoke", () => {
  test("operator page loads", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");

    await expect(page.locator("body.operatorPage")).toBeVisible();
    await expect(page.locator("#btnStart")).toBeVisible();
    await expect(page.locator("#queue")).toBeVisible();
    await expect(page.locator(".paperSlotEmpty")).toHaveCount(30);
    await expect(page.locator("#btnAddPaperSlots")).toBeVisible();

    await expectOpenSlotActionsFit(page.locator(".paperSlotEmpty").first());
    await page.setViewportSize({ width: 390, height: 720 });
    await expectOpenSlotActionsFit(page.locator(".paperSlotEmpty").first());
    expect(pageErrors).toEqual([]);
  });

  test("add performer in operator", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");

    const performerRow = await addPerformerFromFirstOpenSlot(
      page,
      "Alex Test",
      "Walkup song\nhttps://open.spotify.com/track/1234567890abcdef"
    );

    await expect(page.locator(".paperSlotEmpty")).toHaveCount(29);
    await expectActionButtonsFit(performerRow);
    await expect(performerRow.locator(".qActionUp")).toHaveCount(1);
    await expect(performerRow.locator(".qActionDown")).toHaveCount(1);
    await expect(performerRow.locator(".qMetaChip")).toContainText(["Notes"]);
    await page.setViewportSize({ width: 390, height: 720 });
    await expectActionButtonsFit(page.locator(".queueItem").filter({ hasText: "Alex Test" }));
    expect(pageErrors).toEqual([]);
  });

  test("queue rows stay readable across requested operator viewports without horizontal overflow", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Viewport Queue Test", "Compact row sanity");

    const viewports = [
      { width: 1920, height: 1080 },
      { width: 1536, height: 322 },
      { width: 1536, height: 500 },
      { width: 1440, height: 600 },
      { width: 1280, height: 720 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 430, height: 844 },
      { width: 390, height: 844 },
    ];

    for(const viewport of viewports){
      await page.setViewportSize(viewport);
      const performerRow = page.locator(".queueItem").filter({ hasText: "Viewport Queue Test" }).first();
      const blankRow = page.locator(".paperSlotEmpty").first();

      await scrollStable(performerRow);
      await expect(performerRow).toBeVisible();
      await scrollStable(blankRow);
      await expect(blankRow).toBeVisible();
      await expectNoPageHorizontalOverflow(page);
      await expectActionButtonsFit(performerRow);
      await expectOpenSlotActionsFit(blankRow);
      await expect(performerRow.locator(".dragHandle")).toBeVisible();
      await expect(blankRow.locator(".dragHandle")).toBeVisible();
      await expect(performerRow.locator(".qMoveColumn")).toBeVisible();
      await expect(blankRow.locator(".qMoveColumn")).toBeVisible();
      await scrollStable(page.locator("#btnStart"));
      await expect(page.locator("#btnStart")).toBeVisible();
    }
    expect(pageErrors).toEqual([]);
  });

  test("operator syncs live performer to viewer", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Live Sync Test");

    const viewer = await openViewerPage(context, pageErrors);

    await expect(viewer.locator("#sNext")).toContainText("Live Sync Test");
    await startNextPerformer(page);

    await expect(viewer.locator("#nowName")).toContainText("Live Sync Test", { timeout: 10000 });
    await expect(viewer.locator("#nowLabel")).toContainText("NOW PERFORMING");
    expect(pageErrors).toEqual([]);
  });

  test("end current performer returns viewer to splash", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "End Splash Test");

    const viewer = await openViewerPage(context, pageErrors);
    await expect(viewer.locator("#sNext")).toContainText("End Splash Test");
    await startNextPerformer(page);

    await expect(viewer.locator("#root")).toHaveClass(/isLive/);
    await expect(viewer.locator("#nowName")).toContainText("End Splash Test", { timeout: 10000 });

    page.once("dialog", dialog => dialog.accept());
    await page.locator("#btnEnd").click();

    await expect(page.locator("#statusBanner")).toContainText("Phase: SPLASH");
    await expect(viewer.locator("#root")).toHaveClass(/isSplash/, { timeout: 10000 });
    await expect(viewer.locator("#splashInfo")).toHaveAttribute("aria-hidden", "false");
    await expect(viewer.locator("#overlay")).toHaveAttribute("aria-hidden", "true");
    expect(pageErrors).toEqual([]);
  });

  test("pause and resume updates operator and viewer", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Pause Resume Test");

    const viewer = await openViewerPage(context, pageErrors);
    await startNextPerformer(page);
    await expect(viewer.locator("#nowName")).toContainText("Pause Resume Test", { timeout: 10000 });

    await expect(page.locator("#btnPauseResume")).toBeEnabled();
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await expect(page.locator("#btnPauseResumeLabel")).toHaveText("Resume");
    await expect(page.locator("#btnPauseResume")).toHaveAttribute("aria-pressed", "true");
    await expect(viewer.locator("#root")).toHaveClass(/isLive/);
    await expect(viewer.locator("#nowName")).toContainText("Pause Resume Test");

    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    await expect(page.locator("#btnPauseResumeLabel")).toHaveText("Pause");
    await expect(page.locator("#btnPauseResume")).toHaveAttribute("aria-pressed", "false");
    await expect(viewer.locator("#root")).toHaveClass(/isLive/);
    await expect(viewer.locator("#nowName")).toContainText("Pause Resume Test");
    expect(pageErrors).toEqual([]);
  });

  test("soundboard page loads", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("soundboard.html");

    await expect(page.locator("body.soundboardPage")).toBeVisible();
    await expect(page.locator("#sbStart")).toBeVisible();
    await expect(page.locator("#sbPads")).toBeAttached();
    expect(pageErrors).toEqual([]);
  });
});

test.describe("OMJN TEST stabilization regressions", () => {
  test("paused show survives Operator and Viewer reload without changing current slot", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Reload Recovery Test");
    const viewer = await openViewerPage(context, pageErrors);
    await startNextPerformer(page);
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    const before = await page.evaluate(() => {
      const state = OMJN.loadState();
      return { id: state.currentSlotId, elapsed: state.timer.elapsedMs, running: state.timer.running };
    });
    expect(before.id).toBeTruthy();
    expect(before.running).toBe(false);
    await page.reload();
    await viewer.reload();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await expect(viewer.locator("#nowName")).toContainText("Reload Recovery Test");
    const after = await page.evaluate(() => {
      const state = OMJN.loadState();
      return { id: state.currentSlotId, elapsed: state.timer.elapsedMs, running: state.timer.running };
    });
    expect(after).toEqual(before);
    expect(pageErrors).toEqual([]);
  });

  test("TEST state publishing preserves production storage and uses scoped sponsor status", async ({ page, context }) => {
    await page.goto("operator.html");
    const sentinel = '{"phase":"SPLASH","marker":"production-sentinel"}';
    await page.evaluate(value => localStorage.setItem("omjn.prod.showState.v1", value), sentinel);
    await addPerformerFromFirstOpenSlot(page, "Isolation Test");
    const viewer = await openViewerPage(context, []);
    await expect.poll(() => viewer.evaluate(() =>
      localStorage.getItem(OMJN.scopedKey("sponsorBug.viewerStatus.v1"))
    )).not.toBeNull();
    const result = await page.evaluate(() => ({
      scope: OMJN.appScope,
      production: localStorage.getItem("omjn.prod.showState.v1"),
      test: JSON.parse(localStorage.getItem("omjn.test.showState.v1")),
      sponsorKey: OMJN.scopedKey("sponsorBug.viewerStatus.v1")
    }));
    expect(result.scope).toBe("test");
    expect(result.production).toBe(sentinel);
    expect(result.test.queue.some(slot => slot.displayName === "Isolation Test")).toBe(true);
    expect(result.sponsorKey).toBe("omjn.test.sponsorBug.viewerStatus.v1");
  });

  test("state and command synchronization fall back to storage when BroadcastChannel is unavailable", async ({ page, context }) => {
    await context.addInitScript(() => {
      Object.defineProperty(window, "BroadcastChannel", { configurable: true, value: undefined });
      delete window.BroadcastChannel;
    });
    await page.goto("operator.html");
    const pageErrors = [];
    watchPageErrors(page, pageErrors);
    const viewer = await openViewerPage(context, pageErrors);
    expect(await page.evaluate(() => "BroadcastChannel" in window)).toBe(false);
    await addPerformerFromFirstOpenSlot(page, "Fallback Sync Test");
    await expect(viewer.locator("#sNext")).toContainText("Fallback Sync Test");
    await startNextPerformer(page);
    await expect(viewer.locator("#nowName")).toContainText("Fallback Sync Test");
    await viewer.evaluate(() => OMJN.sendCommand("OPERATOR_PAUSE"));
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    expect(pageErrors).toEqual([]);
  });
});

test.describe("OMJN Phase 3A state reliability", () => {
  const keys = {
    primary: "omjn.test.showState.v1",
    backup: "omjn.test.showState.lastGood.v1",
    invalid: "omjn.test.showState.invalid.v1",
    history: "omjn.test.operator.history.v1"
  };
  async function persisted(page){
    return page.evaluate(k => Object.fromEntries(Object.entries(k).map(([name,key])=>[name,localStorage.getItem(key)])),keys);
  }
  async function importSnapshot(page, snapshot){
    await page.locator("#importFile").setInputFiles({
      name:"omjn-import.json", mimeType:"application/json",
      buffer:Buffer.from(JSON.stringify(snapshot))
    });
  }

  test("corrupt primary recovers paused show from scoped backup and preserves original bytes",async ({page,context})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Recovery Mirror Test");
    await startNextPerformer(page);
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    const before=await persisted(page);
    expect(before.backup).toBe(before.primary);
    const snapshot=JSON.parse(before.primary);
    const corrupt='{"phase":"PAUSED","queue":';
    await page.evaluate(({key,corrupt})=>{
      localStorage.setItem("omjn.prod.showState.lastGood.v1","production-mirror-sentinel");
      localStorage.setItem(key,corrupt);
    },{key:keys.primary,corrupt});
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Recovered saved backup");
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    const viewer=await openViewerPage(context,[]);
    await expect(viewer.locator("#nowName")).toContainText("Recovery Mirror Test");
    const recovered=await page.evaluate(()=>OMJN.loadState());
    expect(recovered.currentSlotId).toBe(snapshot.currentSlotId);
    expect(recovered.timer.elapsedMs).toBe(snapshot.timer.elapsedMs);
    expect(recovered.timer.running).toBe(false);
    const after=await persisted(page);
    expect(after.invalid).toBe(corrupt);
    expect(await page.evaluate(()=>localStorage.getItem("omjn.prod.showState.lastGood.v1"))).toBe("production-mirror-sentinel");
  });

  test("unrecoverable primary survives automatic boot writes until deliberate validated import",async ({page})=>{
    await page.goto("operator.html");
    // Initial boot need not persist anything. Seed a real saved show first.
    await addPerformerFromFirstOpenSlot(page,"Explicit Recovery Test");
    const saved=await persisted(page);
    expect(saved.primary).not.toBeNull();
    const good=JSON.parse(saved.primary);
    expect(good.queue.some(slot=>slot.displayName==="Explicit Recovery Test")).toBe(true);
    const expectedQueue=await page.evaluate(value=>OMJN.prepareImportedState(value).queue,good);
    const corrupt='{"queue":"broken"}';
    await page.evaluate(({keys,corrupt})=>{
      localStorage.removeItem(keys.backup);
      localStorage.setItem(keys.primary,corrupt);
    },{keys,corrupt});
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Saved state invalid");
    const blocked=await persisted(page);
    expect(blocked.primary).toBe(corrupt);
    expect(blocked.invalid).toBe(corrupt);
    expect(blocked.backup).toBeNull();
    expect(await page.evaluate(()=>OMJN.publish(OMJN.defaultState()))).toBe(false);
    expect((await persisted(page)).primary).toBe(corrupt);
    page.once("dialog",d=>d.accept());
    await importSnapshot(page,good);
    await expect(page.locator("#statusBanner")).toContainText("Invalid saved state replaced");
    const after=await persisted(page);
    expect(JSON.parse(after.primary).queue).toEqual(expectedQueue);
    expect(after.invalid).toBe(corrupt);
    expect(after.backup).toBe(after.primary);
  });

  test("late primary corruption cannot be overwritten by an ordinary save",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Late Corruption Test");
    const before=await persisted(page);
    const corrupt='{"queue":[null]}';
    const result=await page.evaluate(({key,corrupt})=>{
      const candidate=OMJN.loadState();
      localStorage.setItem(key,corrupt);
      candidate.showTitle="Uncommitted";
      return {saved:OMJN.publish(candidate),status:OMJN.getPersistenceStatus()};
    },{key:keys.primary,corrupt});
    expect(result.saved).toBe(false);
    expect(result.status.load).toBe("invalid");
    expect(result.status.save).toBe("failed");
    const after=await persisted(page);
    expect(after.primary).toBe(corrupt);
    expect(after.invalid).toBe(corrupt);
    expect(after.backup).toBe(before.backup);
  });

  test("empty primary is corrupt, not an absent show; mirror can recover it",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Empty Record Recovery");
    const before=await persisted(page);
    await page.evaluate(key=>localStorage.setItem(key,""),keys.primary);
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Recovered saved backup");
    await expect(page.locator(".queueItem").filter({hasText:"Empty Record Recovery"})).toBeVisible();
    expect((await persisted(page)).invalid).toBe("");
    expect((await persisted(page)).backup).toBe(before.backup);
  });

  test("future schema remains intact even when an older usable mirror exists",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Prior Schema Mirror");
    const before=await persisted(page);
    const future=JSON.stringify({...JSON.parse(before.primary),version:999});
    await page.evaluate(({key,future})=>localStorage.setItem(key,future),{key:keys.primary,future});
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Saved state invalid");
    expect(await page.evaluate(()=>OMJN.publish(OMJN.defaultState()))).toBe(false);
    const after=await persisted(page);
    expect(after.primary).toBe(future);
    expect(after.invalid).toBe(future);
    expect(after.backup).toBe(before.backup);
  });

  test("optional mirror failure does not misreport a successful primary save",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Before Mirror Failure");
    const before=await persisted(page);
    await page.evaluate(key=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException("Simulated mirror quota","QuotaExceededError");
        return original.call(this,k,v);
      };
    },keys.backup);
    await addPerformerFromFirstOpenSlot(page,"After Mirror Failure");
    await expect(page.locator("#statusBanner")).toContainText("Recovery backup not updated");
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
    const after=await persisted(page);
    expect(JSON.parse(after.primary).queue.some(s=>s.displayName==="After Mirror Failure")).toBe(true);
    expect(after.backup).toBe(before.backup);
  });

  test("failed initial storage read cannot cause a later default-state overwrite",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Retain After Read Failure");
    const before=await persisted(page);
    await page.addInitScript(key=>{
      const original=Storage.prototype.getItem;
      let failed=false;
      Storage.prototype.getItem=function(k){
        if(k===key&&!failed){
          failed=true;
          throw new DOMException("Simulated initial read failure","SecurityError");
        }
        return original.call(this,k);
      };
    },keys.primary);
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Saved state unavailable");
    expect(await page.evaluate(()=>OMJN.publish(OMJN.defaultState()))).toBe(false);
    expect(await persisted(page)).toEqual(before);
  });

  test("invalid import preserves live state, persisted snapshot and undo history",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Keep Existing Show");
    const before=await persisted(page);
    expect(before.history).not.toBeNull();
    let error="";
    page.once("dialog",async dialog=>{error=dialog.message();await dialog.accept();});
    await importSnapshot(page,{version:1,queue:"not an array"});
    await expect.poll(()=>error).toContain("Import failed:");
    await expect(page.locator(".queueItem").filter({hasText:"Keep Existing Show"})).toBeVisible();
    expect(await persisted(page)).toEqual(before);
    const validation=await page.evaluate(()=>{
      const samples=[
        [],
        {version:999,queue:[]},
        {queue:[{id:"x"},{id:"x"}]},
        {phase:"LIVE",queue:[],currentSlotId:"missing"},
        {queue:[],timer:{elapsedMs:-1}}
      ];
      return samples.map(sample=>{try{OMJN.prepareImportedState(sample);return false;}catch(_){return true;}});
    });
    expect(validation).toEqual([true,true,true,true,true]);
  });

  test("valid export-compatible import writes once and resets history only after saving",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Old Import Name");
    const before=await persisted(page);
    const candidate=JSON.parse(before.primary);
    candidate.queue.find(slot=>slot.displayName==="Old Import Name").displayName="Imported Show Name";
    await page.evaluate(key=>{
      const original=Storage.prototype.setItem;
      window.__omjnPrimaryWrites=0;
      Storage.prototype.setItem=function(k,v){
        if(k===key)window.__omjnPrimaryWrites++;
        return original.call(this,k,v);
      };
    },keys.primary);
    page.once("dialog",d=>d.accept());
    await importSnapshot(page,candidate);
    await expect(page.locator(".queueItem").filter({hasText:"Imported Show Name"})).toBeVisible();
    const after=await persisted(page);
    expect(JSON.parse(after.primary).queue.some(s=>s.displayName==="Imported Show Name")).toBe(true);
    expect(after.backup).toBe(after.primary);
    expect(JSON.parse(after.history)).toEqual({undo:[],redo:[]});
    expect(await page.evaluate(()=>window.__omjnPrimaryWrites)).toBe(1);
    await expect(page.locator("#btnUndo")).toBeDisabled();
  });

  test("failed import persistence retains original state and history and displays save failure",async ({page})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Keep On Save Failure");
    const before=await persisted(page);
    const candidate=JSON.parse(before.primary);
    candidate.queue.find(slot=>slot.displayName==="Keep On Save Failure").displayName="Must Not Replace";
    await page.evaluate(key=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException("Simulated quota error","QuotaExceededError");
        return original.call(this,k,v);
      };
    },keys.primary);
    let error="";
    const onImportDialog=async dialog=>{if(dialog.type()==="alert")error=dialog.message();await dialog.accept();};
    page.on("dialog",onImportDialog);
    await importSnapshot(page,candidate);
    await expect.poll(()=>error).toContain("Existing show retained");
    page.off("dialog",onImportDialog);
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator(".queueItem").filter({hasText:"Keep On Save Failure"})).toBeVisible();
    expect(await persisted(page)).toEqual(before);
    expect(await page.evaluate(()=>OMJN.getPersistenceStatus().save)).toBe("failed");
  });

  test("duplicate command ID arriving through both transports adjusts the live timer once",async ({page,context})=>{
    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page,"Command Replay Test");
    await startNextPerformer(page);
    const viewer=await openViewerPage(context,[]);
    const before=await page.evaluate(()=>OMJN.loadState().timer.baseDurationMs);
    expect(before).toBeGreaterThan(0);
    await viewer.evaluate(()=>{
      const message={type:"CMD",cmd:"OPERATOR_ADD_SECONDS",payload:{deltaSec:30},id:"phase3-dedup-test",at:Date.now()};
      const bc=new BroadcastChannel("omjn_test_channel_v1");
      bc.postMessage(message);
      localStorage.setItem(OMJN.scopedKey("command.v1"),JSON.stringify(message));
      bc.close();
    });
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().timer.baseDurationMs)).toBe(before+30000);
    // A later distinct command must still be delivered, and the duplicate must
    // remain suppressed even when delivered again after this new command.
    await viewer.evaluate(()=>{
      const bc=new BroadcastChannel("omjn_test_channel_v1");
      bc.postMessage({type:"CMD",cmd:"OPERATOR_ADD_SECONDS",payload:{deltaSec:30},id:"phase3-distinct-test",at:Date.now()});
      bc.postMessage({type:"CMD",cmd:"OPERATOR_ADD_SECONDS",payload:{deltaSec:30},id:"phase3-dedup-test",at:Date.now()});
      bc.close();
    });
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().timer.baseDurationMs)).toBe(before+60000);
    await page.waitForTimeout(250);
    expect(await page.evaluate(()=>OMJN.loadState().timer.baseDurationMs)).toBe(before+60000);
  });
});

test.describe("OMJN Phase 3B first ownership and transaction increment",()=>{
  const primary="omjn.test.showState.v1";
  const history="omjn.test.operator.history.v1";
  async function active(page){
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  }
  async function saved(page){
    return page.evaluate(({primary,history})=>({primary:localStorage.getItem(primary),history:localStorage.getItem(history)}),{primary,history});
  }
  async function failPrimary(page){
    await page.evaluate(key=>{
      window.__omjnOriginalSetItem=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException("Simulated primary failure","QuotaExceededError");
        return window.__omjnOriginalSetItem.call(this,k,v);
      };
    },primary);
  }
  async function restorePrimary(page){
    await page.evaluate(()=>{Storage.prototype.setItem=window.__omjnOriginalSetItem;});
  }

  test("duplicate Operator stays read-only, remote command executes once, explicit takeover retains show",async ({page,context})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Exclusive Operator Test");
    await startNextPerformer(page);
    const before=await page.evaluate(()=>OMJN.loadState().timer.baseDurationMs);
    const other=await context.newPage();
    await other.goto("operator.html");
    await expect(other.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await expect(other.locator("#operatorOwnershipMessage")).toContainText("Read-only");
    expect(await other.locator("body > .container").evaluate(el=>el.inert)).toBe(true);
    expect(await other.evaluate(()=>OMJN.publish(OMJN.defaultState()))).toBe(false);
    await other.locator("#btnAcquireOperator").click();
    await expect(other.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    const viewer=await openViewerPage(context,[]);
    await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    await expect.poll(()=>viewer.evaluate(()=>OMJN.loadState().timer.baseDurationMs)).toBe(before+30000);
    await page.waitForTimeout(350);
    expect(await page.evaluate(()=>OMJN.loadState().timer.baseDurationMs)).toBe(before+30000);
    const current=await page.evaluate(()=>OMJN.loadState().currentSlotId);
    await page.close();
    await other.locator("#btnAcquireOperator").click();
    await active(other);
    expect(await other.locator("body > .container").evaluate(el=>el.inert)).toBe(false);
    const after=await other.evaluate(()=>OMJN.loadState());
    expect(after.currentSlotId).toBe(current);
    expect(after.timer.baseDurationMs).toBe(before+30000);
    await other.locator("#btnPauseResume").click();
    await expect(other.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await expect(viewer.locator("#root")).toHaveClass(/isLive/);
    expect(await viewer.evaluate(()=>OMJN.loadState().phase)).toBe("PAUSED");
  });

  test("bounded explicit native lock handoff never steals control",async({page,context})=>{
    await page.goto("operator.html");await active(page);
    await addPerformerFromFirstOpenSlot(page,"Bounded Handoff");
    const before=await saved(page);
    const standby=await context.newPage();await standby.goto("operator.html");
    await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await standby.locator("#btnAcquireOperator").click();
    await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await active(page);
    expect(await saved(page)).toEqual(before);
    // Deliberate second request remains pending until the native owner
    // closes. No editing is enabled during the bounded retry.
    await standby.locator("#btnAcquireOperator").click();
    await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","pending");
    expect(await standby.locator("body > .container").evaluate(el=>el.inert)).toBe(true);
    await page.close();
    await active(standby);
    expect(await saved(standby)).toEqual(before);
    expect(await standby.locator("body > .container").evaluate(el=>el.inert)).toBe(false);
  });

  test("failed ordinary save retains committed phase and history; retry commits once",async ({page,context})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Transactional Pause Test");
    await startNextPerformer(page);
    const viewer=await openViewerPage(context,[]);
    const before=await saved(page);
    await failPrimary(page);
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    await expect(page.locator("#btnPauseResumeLabel")).toHaveText("Pause");
    expect(await saved(page)).toEqual(before);
    expect(await viewer.evaluate(()=>OMJN.loadState().phase)).toBe("LIVE");
    await restorePrimary(page);
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
    const after=await saved(page);
    expect(JSON.parse(after.primary).phase).toBe("PAUSED");
    expect(JSON.parse(after.history).undo.length).toBe(JSON.parse(before.history).undo.length+1);
  });

  test("undo and redo do not consume history entries when primary save fails",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"History A");
    await addPerformerFromFirstOpenSlot(page,"History B");
    const before=await saved(page);
    await failPrimary(page);
    await page.locator("#btnUndo").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator(".queueItem").filter({hasText:"History B"})).toBeVisible();
    expect(await saved(page)).toEqual(before);
    await restorePrimary(page);
    await page.locator("#btnUndo").click();
    await expect(page.locator(".queueItem").filter({hasText:"History B"})).toHaveCount(0);
    const undone=await saved(page);
    await failPrimary(page);
    await page.locator("#btnRedo").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator(".queueItem").filter({hasText:"History B"})).toHaveCount(0);
    expect(await saved(page)).toEqual(undone);
    await restorePrimary(page);
    await page.locator("#btnRedo").click();
    await expect(page.locator(".queueItem").filter({hasText:"History B"})).toBeVisible();
  });

  test("out-of-band primary change rejects stale Operator transaction without overwriting it",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Conflict Test");
    await startNextPerformer(page);
    const before=await saved(page);
    const external=JSON.stringify({...JSON.parse(before.primary),showTitle:"External saved revision"});
    await page.evaluate(({key,raw})=>localStorage.setItem(key,raw),{key:primary,raw:external});
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Saved show changed outside this Operator");
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    expect(await saved(page)).toEqual({primary:external,history:before.history});
  });

  test("failed sponsor clear retains referenced blob; successful commit performs cleanup",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await page.locator("#btnSettings").click();
    await page.locator('.settingsTabBtn[data-tab="viewer"]').click();
    const png=await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=4; canvas.height=4;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#00c2ff";ctx.fillRect(0,0,4,4);
      return canvas.toDataURL("image/png").split(",")[1];
    });
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"transaction-test.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId)).toBeTruthy();
    const id=await page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId);
    expect(await page.evaluate(async id=>!!(await OMJN.getAsset(id)),id)).toBe(true);
    const before=await saved(page);
    await failPrimary(page);
    await page.locator("#btnClearSponsorUpload").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    expect(await saved(page)).toEqual(before);
    expect(await page.evaluate(async id=>!!(await OMJN.getAsset(id)),id)).toBe(true);
    await restorePrimary(page);
    await page.locator("#btnClearSponsorUpload").click();
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId)).toBeNull();
    await expect.poll(()=>page.evaluate(async id=>!!(await OMJN.getAsset(id)),id)).toBe(false);
  });

  test("unsupported Web Locks fails closed instead of permitting two writers",async ({page})=>{
    await page.addInitScript(()=>Object.defineProperty(navigator,"locks",{configurable:true,value:undefined}));
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","unsupported");
    await expect(page.locator("#operatorOwnershipMessage")).toContainText("does not support secure Operator locking");
    expect(await page.locator("body > .container").evaluate(el=>el.inert)).toBe(true);
    expect(await page.evaluate(()=>OMJN.publish(OMJN.defaultState()))).toBe(false);
    expect((await saved(page)).primary).toBeNull();
  });
});

test.describe("OMJN Phase 3B ownership lifecycle and consistency",()=>{
  const primary="omjn.test.showState.v1";
  const history="omjn.test.operator.history.v1";
  const marker="omjn.test.operator.history.commit.v1";
  const unpaired="omjn.test.operator.history.unpaired.v1";
  async function active(page){
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  }
  async function snapshot(page){
    return page.evaluate(({primary,history,marker})=>({
      primary:localStorage.getItem(primary), history:localStorage.getItem(history), marker:localStorage.getItem(marker)
    }),{primary,history,marker});
  }
  async function loadImport(page, value){
    await page.locator("#importFile").setInputFiles({
      name:"delayed-import.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(value))
    });
  }

  test("simultaneous Operator startup elects one writer; repeated owner reload retains paused show and history",async ({page,context})=>{
    const other=await context.newPage();
    await Promise.all([page.goto("operator.html"),other.goto("operator.html")]);
    await Promise.all([page,other].map(p=>expect(p.locator("body")).toHaveAttribute("data-operator-ownership",/^(active|standby)$/)));
    const states=await Promise.all([page,other].map(p=>p.locator("body").getAttribute("data-operator-ownership")));
    expect(states.slice().sort()).toEqual(["active","standby"]);
    const owner=states[0]==="active"?page:other;
    const standby=owner===page?other:page;
    await addPerformerFromFirstOpenSlot(owner,"Rapid Reload Test");
    await startNextPerformer(owner);
    await owner.locator("#btnPauseResume").click();
    await expect(owner.locator("#statusBanner")).toContainText("Phase: PAUSED");
    const before=await snapshot(owner);
    const paused=JSON.parse(before.primary);
    for(let i=0;i<3;i++){
      await owner.reload();
      await active(owner);
      await expect(owner.locator("#statusBanner")).toContainText("Phase: PAUSED");
      expect(await snapshot(owner)).toEqual(before);
      expect(await owner.evaluate(()=>OMJN.loadState().currentSlotId)).toBe(paused.currentSlotId);
      await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    }
    await owner.close();
    await standby.locator("#btnAcquireOperator").click();
    await active(standby);
    expect(await snapshot(standby)).toEqual(before);
    await expect(standby.locator("#btnUndo")).toBeEnabled();
  });

  test("observer reads cannot rebase active Operator conflict guard",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Observer Conflict Test");
    await startNextPerformer(page);
    const before=await snapshot(page);
    const external=JSON.stringify({...JSON.parse(before.primary),showTitle:"External change read by diagnostics"});
    const read=await page.evaluate(({primary,external})=>{
      localStorage.setItem(primary,external);
      // Even a second freshOwner call cannot rebase the existing session.
      return [OMJN.loadState().showTitle,OMJN.loadState({freshOwner:true}).showTitle];
    },{primary,external});
    expect(read).toEqual(["External change read by diagnostics","External change read by diagnostics"]);
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Saved show changed outside this Operator");
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    expect(await snapshot(page)).toEqual({...before,primary:external});
  });

  test("committed revisions advance across undo redo import and reload without accepting imported revision",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Revision A");
    const first=JSON.parse((await snapshot(page)).primary).stateRevision;
    expect(first).toBeGreaterThan(0);
    await addPerformerFromFirstOpenSlot(page,"Revision B");
    const second=JSON.parse((await snapshot(page)).primary).stateRevision;
    expect(second).toBe(first+1);
    await page.locator("#btnUndo").click();
    expect(JSON.parse((await snapshot(page)).primary).stateRevision).toBe(second+1);
    await page.locator("#btnRedo").click();
    const redo=JSON.parse((await snapshot(page)).primary);
    expect(redo.stateRevision).toBe(second+2);
    page.once("dialog",d=>d.accept());
    await loadImport(page,{...redo,stateRevision:1});
    await expect.poll(async()=>JSON.parse((await snapshot(page)).primary).stateRevision).toBe(second+3);
    await page.reload();
    await active(page);
    expect(await page.evaluate(()=>OMJN.getCommittedRevision())).toBe(second+3);
    await addPerformerFromFirstOpenSlot(page,"Revision C");
    expect(JSON.parse((await snapshot(page)).primary).stateRevision).toBe(second+4);
  });

  test("delayed show import cannot apply after same-tab ownership release and reacquisition",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Keep After Handoff");
    const before=await snapshot(page);
    const candidate={...JSON.parse(before.primary),showTitle:"Stale Import"};
    const originalSession=await page.evaluate(()=>OMJN.getOperatorSession());
    await page.evaluate(()=>{
      const original=File.prototype.text;
      File.prototype.text=function(){
        const file=this;
        return new Promise((resolve,reject)=>{
          window.__finishDelayedImport=()=>original.call(file).then(resolve,reject);
        });
      };
    });
    let message="";
    page.on("dialog",async d=>{message=d.message();await d.accept();});
    await loadImport(page,candidate);
    await expect.poll(()=>page.evaluate(()=>typeof window.__finishDelayedImport)).toBe("function");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await page.locator("#btnAcquireOperator").click();
    await active(page);
    expect(await page.evaluate(()=>OMJN.getOperatorSession())).not.toBe(originalSession);
    await page.evaluate(()=>window.__finishDelayedImport());
    await expect.poll(()=>message).toContain("Operator control changed");
    expect(await snapshot(page)).toEqual(before);
  });

  test("delayed import rejects intervening committed edit in the same owner session",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Original Import Race");
    const candidate={...JSON.parse((await snapshot(page)).primary),showTitle:"Stale Import"};
    await page.evaluate(()=>{
      const original=File.prototype.text;
      File.prototype.text=function(){
        const file=this;
        return new Promise((resolve,reject)=>{
          window.__finishDelayedImport=()=>original.call(file).then(resolve,reject);
        });
      };
    });
    let message="";
    page.on("dialog",async d=>{message=d.message();await d.accept();});
    await loadImport(page,candidate);
    await expect.poll(()=>page.evaluate(()=>typeof window.__finishDelayedImport)).toBe("function");
    await addPerformerFromFirstOpenSlot(page,"Newer Committed Performer");
    const before=await snapshot(page);
    await page.evaluate(()=>window.__finishDelayedImport());
    await expect.poll(()=>message).toContain("Show changed while the operation was pending");
    expect(await snapshot(page)).toEqual(before);
  });

  test("interrupted history marker write warns and never restores mismatched history on reload",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"History Before Failure");
    const before=await snapshot(page);
    expect(before.marker).not.toBeNull();
    await page.evaluate(marker=>{
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===marker)throw new DOMException("Simulated marker write failure","QuotaExceededError");
        return original.call(this,k,v);
      };
    },marker);
    await addPerformerFromFirstOpenSlot(page,"History Commit Survives");
    await expect(page.locator("#statusBanner")).toContainText("Undo history not saved");
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
    const interrupted=await snapshot(page);
    expect(interrupted.marker).toBe(before.marker);
    expect(JSON.parse(interrupted.primary).stateRevision).toBe(JSON.parse(before.primary).stateRevision+1);
    expect(interrupted.history).not.toBe(before.history);
    await page.reload();
    await active(page);
    await expect(page.locator("#statusBanner")).toContainText("Saved undo history does not match this show");
    await expect(page.locator("#btnUndo")).toBeDisabled();
    expect(await snapshot(page)).toEqual(interrupted);
    await addPerformerFromFirstOpenSlot(page,"New Paired History");
    expect(await page.evaluate(key=>localStorage.getItem(key),unpaired)).toBe(interrupted.history);
    const paired=await snapshot(page);
    expect(paired.marker).not.toBe(interrupted.marker);
    await page.reload();
    await active(page);
    await expect(page.locator("#btnUndo")).toBeEnabled();
    await expect(page.locator("#statusBanner")).not.toContainText("Saved undo history does not match");
  });

  async function sponsorImage(page){
    await page.locator("#btnSettings").click();
    await page.locator('.settingsTabBtn[data-tab="viewer"]').click();
    return Buffer.from(await page.evaluate(()=>{
      const canvas=document.createElement("canvas");
      canvas.width=4;canvas.height=4;
      const ctx=canvas.getContext("2d");
      ctx.fillStyle="#00c2ff";ctx.fillRect(0,0,4,4);
      return canvas.toDataURL("image/png").split(",")[1];
    }),"base64");
  }

  test("delayed media compression cannot attach an image after ownership changes",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Keep Media Session");
    const before=await snapshot(page);
    const png=await sponsorImage(page);
    await page.evaluate(()=>{
      const compress=OMJN.compressImageFile;
      OMJN.compressImageFile=async (...args)=>{
        const result=await compress(...args);
        return new Promise(resolve=>{window.__finishMedia=()=>resolve(result);});
      };
    });
    let message="";
    page.on("dialog",async d=>{message=d.message();await d.accept();});
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"stale.png",mimeType:"image/png",buffer:png});
    await expect.poll(()=>page.evaluate(()=>typeof window.__finishMedia)).toBe("function");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await page.locator("#btnAcquireOperator").click();
    await active(page);
    await page.evaluate(()=>window.__finishMedia());
    await expect.poll(()=>message).toContain("Operator control changed");
    expect(await snapshot(page)).toEqual(before);
  });

  test("staged upload whose primary commit fails is cleaned up without replacing prior media",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Staged Blob Rollback");
    const png=await sponsorImage(page);
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"prior.png",mimeType:"image/png",buffer:png});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId)).toBeTruthy();
    const prior=await page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId);
    const before=await snapshot(page);
    await page.evaluate(primary=>{
      const put=OMJN.putAsset;
      OMJN.putAsset=async (...args)=>{
        await put(...args);
        window.__stagedAssetId=args[0];
        return true;
      };
      const original=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===primary)throw new DOMException("Simulated primary write failure","QuotaExceededError");
        return original.call(this,k,v);
      };
    },primary);
    let message="";
    page.on("dialog",async d=>{message=d.message();await d.accept();});
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"new.png",mimeType:"image/png",buffer:png});
    await expect.poll(()=>message).toContain("Sponsor image was not saved");
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    const id=await page.evaluate(()=>window.__stagedAssetId);
    expect(id).toBeTruthy();
    expect(id).not.toBe(prior);
    await expect.poll(()=>page.evaluate(async id=>!!(await OMJN.getAsset(id)),id)).toBe(false);
    expect(await page.evaluate(async id=>!!(await OMJN.getAsset(id)),prior)).toBe(true);
    expect(await snapshot(page)).toEqual(before);
  });

  test("failed inline edit retains draft and does not falsely report successful save",async ({page})=>{
    await page.goto("operator.html");
    await active(page);
    await addPerformerFromFirstOpenSlot(page,"Draft Before Failure");
    const before=await snapshot(page);
    const row=page.locator(".paperSlotEmpty").first();
    await row.getByRole("button",{name:"Add Performer"}).click();
    const edit=page.locator(".queueItem.isEditing").first();
    await edit.locator(".qExpander input[type=text]").first().fill("Retained Unsaved Draft");
    await edit.locator(".qExpander select").first().selectOption("musician");
    await page.evaluate(primary=>{
      window.__originalStorageSet=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===primary)throw new DOMException("Simulated primary write failure","QuotaExceededError");
        return window.__originalStorageSet.call(this,k,v);
      };
    },primary);
    await edit.locator(".qDeleteColumn.isEditing .qActionSave").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(edit.locator(".qExpander input[type=text]").first()).toHaveValue("Retained Unsaved Draft");
    expect(await snapshot(page)).toEqual(before);
    await page.evaluate(()=>{Storage.prototype.setItem=window.__originalStorageSet;});
    await edit.locator(".qDeleteColumn.isEditing .qActionSave").click();
    await expect(page.locator(".queueItem").filter({hasText:"Retained Unsaved Draft"})).toBeVisible();
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
  });
});

test.describe("OMJN Phase 3B transaction UI closeout",()=>{
  const primary="omjn.test.showState.v1";
  const history="omjn.test.operator.history.v1";
  async function baseline(page){
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await addPerformerFromFirstOpenSlot(page,"UI rollback baseline");
  }
  async function persisted(page){
    return page.evaluate(({primary,history})=>[localStorage.getItem(primary),localStorage.getItem(history)],{primary,history});
  }
  async function fail(page){
    await page.evaluate(key=>{
      window.__uiSetItem=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===key)throw new DOMException("Simulated write failure","QuotaExceededError");
        return window.__uiSetItem.call(this,k,v);
      };
    },primary);
  }
  async function restore(page){
    await page.evaluate(()=>{Storage.prototype.setItem=window.__uiSetItem;});
  }

  test("failed blank-slot deletion preserves row and never offers undo for an uncommitted deletion",async({page})=>{
    await baseline(page);
    const before=await persisted(page);
    const row=page.locator('.paperSlotEmpty[data-paper-slot="3"]');
    await expect(row).toBeVisible();
    const id=await row.getAttribute("data-id");
    expect(id).toBeTruthy();
    const count=await page.locator(".paperSlotEmpty").count();
    await fail(page);
    page.once("dialog",d=>d.accept());
    await row.locator(".qActionDeleteBlank").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(row).toBeVisible();
    await expect(page.locator("#queueUndoNotice")).toBeHidden();
    expect(await persisted(page)).toEqual(before);
    await restore(page);
    page.once("dialog",d=>d.accept());
    await row.locator(".qActionDeleteBlank").click();
    // Subsequent paper numbers compact, so assert the deleted identity.
    await expect.poll(()=>page.evaluate(id=>OMJN.loadState().queue.some(s=>s.id===id),id)).toBe(false);
    await expect(page.locator(".paperSlotEmpty")).toHaveCount(count-1);
    await expect(page.locator("#queueUndoNotice")).toBeVisible();
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
  });

  test("failed House Band addition retains name and tags for retry",async({page})=>{
    await baseline(page);
    await page.locator("#tabBtnHouseBand").click();
    await page.locator("#hbAddName").fill("Retry Band Member");
    await page.locator("#hbAddTags").fill("jazz, harmony");
    const before=await persisted(page);
    await fail(page);
    await page.locator("#btnAddHBQ").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator("#hbAddName")).toHaveValue("Retry Band Member");
    await expect(page.locator("#hbAddTags")).toHaveValue("jazz, harmony");
    expect(await persisted(page)).toEqual(before);
    await restore(page);
    await page.locator("#btnAddHBQ").click();
    await expect(page.locator("#hbAddName")).toHaveValue("");
    await expect(page.locator("#hbAddTags")).toHaveValue("");
    // The roster renders names as input values, not text nodes.
    await expect(page.locator('#hbCat_guitar input[placeholder="Name"]')).toHaveValue("Retry Band Member");
    const roster=await page.evaluate(()=>OMJN.loadState().houseBandQueues.guitar.filter(m=>m.name==="Retry Band Member"));
    expect(roster).toHaveLength(1);
    expect(roster[0].skillTags).toEqual(["jazz","harmony"]);
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
  });

  test("failed crowd-preset save retains dirty draft until successful retry",async({page})=>{
    await baseline(page);
    await page.locator("#btnSettings").click();
    await page.locator('.settingsTabBtn[data-tab="crowd"]').click();
    await page.locator("#btnSettingsOpenCrowdEditor").click();
    await expect(page.locator("#crowdEditorModal")).toBeVisible();
    await page.locator("#crowdTitle").fill("Retry Crowd Draft");
    const before=await persisted(page);
    await fail(page);
    await page.locator("#btnCrowdSave").click();
    await expect(page.locator("#crowdTitle")).toHaveValue("Retry Crowd Draft");
    expect(await persisted(page)).toEqual(before);
    let message="";
    page.once("dialog",async d=>{message=d.message();await d.dismiss();});
    await page.locator("#btnCrowdEditorClose").click();
    expect(message).toContain("Discard unsaved crowd prompt edits?");
    await expect(page.locator("#crowdEditorModal")).toBeVisible();
    await restore(page);
    await page.locator("#btnCrowdSave").click();
    await expect.poll(()=>page.evaluate(()=>{const c=OMJN.loadState().viewerPrefs.crowdPrompts;return c.presets.find(p=>p.id===c.activePresetId)?.title;})).toBe("Retry Crowd Draft");
    await page.locator("#btnCrowdEditorClose").click();
    await expect(page.locator("#crowdEditorModal")).toBeHidden();
  });

  test("failed legacy quick-add retains all form values and successful retry commits once",async({page})=>{
    await baseline(page);
    // The legacy form is deliberately hidden in the current UI. Exercise its
    // retained handler directly without unhiding or changing the production UI.
    const before=await persisted(page);
    await fail(page);
    await page.evaluate(()=>{
      document.getElementById("addName").value="Legacy Retry";
      document.getElementById("addType").value="musician";
      document.getElementById("btnAdd").click();
    });
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    await expect(page.locator("#addName")).toHaveValue("Legacy Retry");
    await expect(page.locator("#addType")).toHaveValue("musician");
    expect(await persisted(page)).toEqual(before);
    await restore(page);
    await page.evaluate(()=>document.getElementById("btnAdd").click());
    await expect(page.locator("#addName")).toHaveValue("");
    expect(await page.evaluate(()=>OMJN.loadState().queue.filter(s=>s.displayName==="Legacy Retry").length)).toBe(1);
  });
});

test.describe("OMJN Phase 3C canonical state synchronization",()=>{
  const primary="omjn.test.showState.v1";
  const backup="omjn.test.showState.lastGood.v1";
  async function owner(page){
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await addPerformerFromFirstOpenSlot(page,"Canonical Sync Performer");
  }
  async function raw(page){return page.evaluate(key=>localStorage.getItem(key),primary);}
  async function hint(page,payload){
    await page.evaluate(payload=>{
      const channel=new BroadcastChannel("omjn_test_channel_v1");
      channel.postMessage({type:"STATE",payload});
      channel.close();
    },payload);
  }
  async function current(page,snapshot){
    await expect.poll(()=>page.evaluate(()=>OMJN.getSyncStatus().revision)).toBe(snapshot.stateRevision);
    await expect.poll(()=>page.evaluate(()=>OMJN.getSyncStatus().lineage)).toBe(snapshot.stateLineage);
  }

  test("dual state notifications render once and stale BroadcastChannel payload cannot rewind Viewer",async({page,context})=>{
    await owner(page);
    const earlier=JSON.parse(await raw(page));
    expect(earlier.stateLineage).toBeTruthy();
    const viewer=await openViewerPage(context,[]);
    await current(viewer,earlier);
    const applied=await viewer.evaluate(()=>OMJN.getSyncStatus().applied);
    await startNextPerformer(page);
    const latest=JSON.parse(await raw(page));
    await current(viewer,latest);
    await expect(viewer.locator("#nowName")).toContainText("Canonical Sync Performer");
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().applied)).toBe(applied+1);
    const duplicateCount=await viewer.evaluate(()=>OMJN.getSyncStatus().duplicates);
    await hint(page,earlier);
    await hint(page,latest);
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().duplicates)).toBeGreaterThan(duplicateCount);
    await expect(viewer.locator("#nowName")).toContainText("Canonical Sync Performer");
    expect(await viewer.evaluate(()=>OMJN.getSyncStatus().applied)).toBe(applied+1);
    await current(viewer,latest);
  });

  test("same-lineage rollback and same-revision conflict are rejected from canonical storage",async({page,context})=>{
    await owner(page);
    const earlier=await raw(page);
    await startNextPerformer(page);
    const latestRaw=await raw(page);
    const latest=JSON.parse(latestRaw);
    const viewer=await openViewerPage(context,[]);
    await current(viewer,latest);
    for(const candidate of [earlier,JSON.stringify({...latest,phase:"SPLASH",currentSlotId:null})]){
      const before=await viewer.evaluate(()=>OMJN.getSyncStatus().conflicts);
      await page.evaluate(({primary,candidate})=>localStorage.setItem(primary,candidate),{primary,candidate});
      await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().conflicts)).toBeGreaterThan(before);
      await current(viewer,latest);
      await expect(viewer.locator("#nowName")).toContainText("Canonical Sync Performer");
    }
    await page.evaluate(({primary,latestRaw})=>localStorage.setItem(primary,latestRaw),{primary,latestRaw});
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().status)).toBe("current");
  });

  test("restored window reconciles missed notifications and retains last valid view when primary is absent or invalid",async({page,context})=>{
    await owner(page);
    const viewer=await context.newPage();
    await viewer.addInitScript(()=>{
      Object.defineProperty(window,"BroadcastChannel",{configurable:true,value:undefined});
      window.addEventListener("storage",e=>e.stopImmediatePropagation());
    });
    await viewer.goto("viewer.html");
    const earlier=JSON.parse(await raw(page));
    await current(viewer,earlier);
    await startNextPerformer(page);
    const latest=JSON.parse(await raw(page));
    await viewer.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
    await current(viewer,latest);
    await expect(viewer.locator("#nowName")).toContainText("Canonical Sync Performer");
    for(const candidate of [null,'{"queue":"invalid"}']){
      await page.evaluate(({primary,candidate})=>candidate===null?localStorage.removeItem(primary):localStorage.setItem(primary,candidate),{primary,candidate});
      await viewer.evaluate(()=>window.dispatchEvent(new Event("focus")));
      await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().status)).toBe(candidate===null?"missing":"unavailable");
      await expect(viewer.locator("#nowName")).toContainText("Canonical Sync Performer");
      await current(viewer,latest);
    }
  });

  test("recovered lower revision begins new lineage and rejects retired lineage replay",async({page,context})=>{
    await owner(page);
    const oldRaw=await raw(page);
    await startNextPerformer(page);
    await page.locator("#btnPauseResume").click();
    // A successful native click is not itself proof of a committed Pause.
    // Establish the intended revision gap before corrupting the fixture;
    // retain the original strict lower-revision and retired-lineage checks.
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    const latestRaw=await raw(page);
    const latest=JSON.parse(latestRaw);
    expect(latest.phase).toBe("PAUSED");
    expect(latest.stateRevision).toBeGreaterThan(JSON.parse(oldRaw).stateRevision+1);
    const viewer=await openViewerPage(context,[]);
    await current(viewer,latest);
    // Rehearse an older mirror and corrupt primary, then reacquire the owner.
    await page.evaluate(({primary,backup,oldRaw})=>{
      localStorage.setItem(backup,oldRaw);
      localStorage.setItem(primary,'{"queue":"broken"}');
    },{primary,backup,oldRaw});
    await page.reload();
    await expect(page.locator("#statusBanner")).toContainText("Recovered saved backup");
    const restored=await page.evaluate(()=>OMJN.publish(OMJN.loadState()));
    expect(restored).toBe(true);
    const recovered=JSON.parse(await raw(page));
    expect(recovered.stateLineage).not.toBe(latest.stateLineage);
    expect(recovered.stateRevision).toBeLessThan(latest.stateRevision);
    await current(viewer,recovered);
    await page.evaluate(({primary,latestRaw})=>localStorage.setItem(primary,latestRaw),{primary,latestRaw});
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().status)).toBe("conflict");
    await current(viewer,recovered);
  });
});

test.describe("OMJN Phase 3C remote commands and acknowledgments",()=>{
  const commandKey="omjn.test.command.v1";
  const ownerKey="omjn.test.operator.owner.token.v1";
  async function setup(page){
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await addPerformerFromFirstOpenSlot(page,"Command Acknowledgment Test");
    await startNextPerformer(page);
  }
  async function timer(page){return page.evaluate(()=>OMJN.loadState().timer.baseDurationMs);}
  async function withoutBC(page){
    await page.addInitScript(()=>Object.defineProperty(window,"BroadcastChannel",{configurable:true,value:undefined}));
  }

  test("asymmetric BroadcastChannel availability still delivers one command and committed acknowledgment",async({page,context})=>{
    await withoutBC(page);
    await setup(page);
    const viewer=await openViewerPage(context,[]);
    const before=await timer(page);
    const ack=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(ack.status).toBe("applied");
    expect(ack.revision).toBe(await page.evaluate(()=>OMJN.getCommittedRevision()));
    expect(await timer(page)).toBe(before+30000);
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().revision)).toBe(ack.revision);
  });

  test("dual transport sends exactly one delta; repeated ID returns cached result, not another commit",async({page,context})=>{
    await setup(page);
    const viewer=await openViewerPage(context,[]);
    const before=await timer(page);
    const ack=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(ack.status).toBe("applied");
    const envelope=await viewer.evaluate(key=>JSON.parse(localStorage.getItem(key)),commandKey);
    expect(envelope.id).toBe(ack.id);
    await viewer.evaluate(envelope=>{
      const bc=new BroadcastChannel("omjn_test_channel_v1");
      bc.postMessage(envelope);
      bc.close();
    },envelope);
    // A distinct command fences the preceding replay on the same sender channel.
    const next=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(next.status).toBe("applied");
    expect(next.revision).toBe(ack.revision+1);
    expect(await timer(page)).toBe(before+60000);
  });

  test("failed save and inapplicable remote command receive rejection, successful retry is a new command",async({page,context})=>{
    await setup(page);
    const viewer=await openViewerPage(context,[]);
    const before=await timer(page);
    const revision=await page.evaluate(()=>OMJN.getCommittedRevision());
    await page.evaluate(()=>{
      window.__commandSetItem=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===OMJN.scopedKey("showState.v1"))throw new DOMException("Simulated quota error","QuotaExceededError");
        return window.__commandSetItem.call(this,k,v);
      };
    });
    const failed=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(failed.status).toBe("rejected");
    expect(failed.reason).toBe("state save failed");
    expect(failed.revision).toBe(revision);
    expect(await timer(page)).toBe(before);
    await page.evaluate(()=>{Storage.prototype.setItem=window.__commandSetItem;});
    const invalid=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:0}));
    expect(invalid.status).toBe("rejected");
    const retry=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(retry.status).toBe("applied");
    expect(retry.id).not.toBe(failed.id);
    expect(await timer(page)).toBe(before+30000);
  });

  test("previous-owner replay cannot alter new Operator after explicit takeover",async({page,context})=>{
    await setup(page);
    const viewer=await openViewerPage(context,[]);
    const standby=await context.newPage();
    await standby.goto("operator.html");
    await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    const before=await timer(page);
    const ack=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(ack.status).toBe("applied");
    const envelope=await viewer.evaluate(key=>JSON.parse(localStorage.getItem(key)),commandKey);
    await page.close();
    await standby.locator("#btnAcquireOperator").click();
    await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","active");
    expect(await standby.evaluate(key=>localStorage.getItem(key),ownerKey)).not.toBe(envelope.owner);
    await viewer.evaluate(envelope=>{
      const bc=new BroadcastChannel("omjn_test_channel_v1");
      bc.postMessage(envelope);
      bc.close();
    },envelope);
    const next=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(next.status).toBe("applied");
    expect(next.revision).toBe(ack.revision+1);
    expect(await timer(standby)).toBe(before+60000);
  });

  test("lost acknowledgment reports unknown and does not automatically repeat timer delta",async({page,context})=>{
    await setup(page);
    const viewer=await context.newPage();
    await withoutBC(viewer);
    await viewer.addInitScript(()=>{
      window.addEventListener("storage",e=>{
        if(e.key==="omjn.test.command.ack.v1")e.stopImmediatePropagation();
      });
    });
    await viewer.goto("viewer.html");
    const before=await timer(page);
    const result=await viewer.evaluate(()=>OMJN.sendCommand("OPERATOR_ADD_SECONDS",{deltaSec:30}));
    expect(result.status).toBe("unknown");
    expect(result.reason).toBe("acknowledgment timed out");
    expect(await timer(page)).toBe(before+30000);
  });

  test("Soundboard shows confirmed remote command separately from audio status",async({page,context})=>{
    await setup(page);
    const soundboard=await context.newPage();
    await soundboard.route("https://**/*",route=>route.abort());
    await soundboard.goto("soundboard.html");
    // Complete the normal user-gesture audio activation before interacting with remote controls.
    if (await soundboard.locator("#sbEnableBtn").isVisible()) {
      await soundboard.locator("#sbEnableBtn").click();
    }
    await expect(soundboard.locator("#sbEnable")).toBeHidden();
    const before=await timer(page);
    await soundboard.locator("#sbPlus30").click();
    await expect(soundboard.locator("#sbOperatorCommandStatus")).toContainText("Operator command confirmed");
    expect(await timer(page)).toBe(before+30000);
  });
});


test.describe("OMJN Phase 3D history and media retention",()=>{
  const primary="omjn.test.showState.v1";
  const history="omjn.test.operator.history.v1";
  const marker="omjn.test.operator.history.commit.v1";
  async function active(page){ await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active"); }
  async function openSettings(page){
    await page.locator("#btnSettings").click();
    await page.locator('.settingsTabBtn[data-tab="viewer"]').click();
  }
  async function setup(page){
    await page.goto("operator.html"); await active(page); await openSettings(page);
    const png=await page.evaluate(()=>{
      const c=document.createElement("canvas"); c.width=4;c.height=4;
      const ctx=c.getContext("2d");ctx.fillStyle="#00c2ff";ctx.fillRect(0,0,4,4);
      return c.toDataURL("image/png").split(",")[1];
    });
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"history-sponsor.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId)).toBeTruthy();
    const id=await page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId);
    await page.locator("#btnCloseSettings").click();
    await addPerformerFromFirstOpenSlot(page,"Historical Media");
    await openSettings(page);
    await page.evaluate(()=>{
      const remove=OMJN.deleteAsset;
      OMJN.deleteAsset=async (...args)=>{const result=await remove(...args);window.__cleanupResult=result;return result;};
    });
    await page.locator("#btnClearSponsorUpload").click();
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId)).toBeNull();
    await expect.poll(()=>page.evaluate(()=>window.__cleanupResult)).toBe(false);
    await page.locator("#btnCloseSettings").click();
    return id;
  }
  async function snapshot(page){return page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker]);}
  async function sponsor(page){return page.evaluate(()=>OMJN.loadState().viewerPrefs.sponsorBug.uploadAssetId);}
  async function blobExists(page,id){return page.evaluate(async id=>!!(await OMJN.getAsset(id)),id);}
  test("sponsor removal retains a historical blob through undo redo and reload",async({page})=>{
    const id=await setup(page);
    expect(await blobExists(page,id)).toBe(true);
    await page.locator("#btnUndo").click(); await expect.poll(()=>sponsor(page)).toBe(id);
    expect(await blobExists(page,id)).toBe(true);
    await page.locator("#btnRedo").click(); await expect.poll(()=>sponsor(page)).toBeNull();
    await page.reload(); await active(page);
    await page.locator("#btnUndo").click(); await expect.poll(()=>sponsor(page)).toBe(id);
    expect(await blobExists(page,id)).toBe(true);
  });
  test("undo refuses to restore an unavailable historical blob without consuming history",async({page})=>{
    const id=await setup(page);
    // Simulate external loss, not the guarded application cleanup path.
    await page.evaluate(id=>OMJN.deleteAsset(id),id);
    expect(await blobExists(page,id)).toBe(false);
    const before=await snapshot(page);
    await page.locator("#btnUndo").click();
    await expect(page.locator("#statusBanner")).toContainText("Undo/redo media missing");
    expect(await snapshot(page)).toEqual(before);
    await expect(page.locator("#btnUndo")).toBeEnabled();
    await page.evaluate(id=>OMJN.putAsset(id,new Blob(["recovered"],{type:"image/png"})),id);
    await page.locator("#btnUndo").click(); await expect.poll(()=>sponsor(page)).toBe(id);
  });
  test("unreadable recovery storage fails closed for otherwise unreferenced media cleanup",async({page})=>{
    await page.goto("operator.html");await active(page);await openSettings(page);
    const png=await page.evaluate(()=>{const c=document.createElement("canvas");c.width=4;c.height=4;return c.toDataURL("image/png").split(",")[1];});
    await page.locator("#setSponsorUploadFile").setInputFiles({name:"retained.png",mimeType:"image/png",buffer:Buffer.from(png,"base64")});
    await expect.poll(()=>sponsor(page)).toBeTruthy(); const id=await sponsor(page);
    await page.evaluate(()=>{
      const read=Storage.prototype.getItem;
      Storage.prototype.getItem=function(k){if(k==="omjn.test.operator.history.unpaired.v1")throw new Error("Simulated unreadable quarantine");return read.call(this,k);};
      const remove=OMJN.deleteAsset;
      OMJN.deleteAsset=async (...args)=>{const result=await remove(...args);window.__cleanupResult=result;return result;};
    });
    await page.locator("#btnClearSponsorUpload").click();
    await expect.poll(()=>sponsor(page)).toBeNull();
    await expect.poll(()=>page.evaluate(()=>window.__cleanupResult)).toBe(false);
    expect(await blobExists(page,id)).toBe(true);
  });
});


test.describe("OMJN Phase 3D history boundaries and asset diagnostics",()=>{
  const prefix="omjn.test.", primary=prefix+"showState.v1", history=prefix+"operator.history.v1", marker=prefix+"operator.history.commit.v1", quarantine=prefix+"operator.history.unpaired.v1";
  async function active(page){await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");}
  async function snapshot(page){return page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker]);}
  async function slot(page,name){return page.evaluate(name=>OMJN.loadState().queue.find(s=>s.displayName===name)||null,name);}
  async function hasBlob(page,id){return page.evaluate(async id=>!!await OMJN.getAsset(id),id);}
  async function image(page){return Buffer.from(await page.evaluate(()=>{const c=document.createElement("canvas");c.width=4;c.height=4;const x=c.getContext("2d");x.fillStyle="#a0ccff";x.fillRect(0,0,4,4);return c.toDataURL("image/png").split(",")[1];}),"base64");}
  async function withPerformer(page,name){
    await page.goto("operator.html");await active(page);
    const row=await addPerformerFromFirstOpenSlot(page,name);
    await row.locator(".qActionEdit").click();
    await row.locator('input[type="file"][accept="image/*"]').setInputFiles({name:"performer.png",mimeType:"image/png",buffer:await image(page)});
    await expect.poll(async()=> (await slot(page,name))?.media?.imageAssetId).toBeTruthy();
    const id=(await slot(page,name)).media.imageAssetId;
    await expect.poll(()=>hasBlob(page,id)).toBe(true);
    return {row,id};
  }
  async function advanced(page){await page.locator("#btnSettings").click();await page.locator('.settingsTabBtn[data-tab="advanced"]').click();}
  async function importState(page,state){await page.locator("#importFile").setInputFiles({name:"show.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});}
  test("performer image clear preserves blob and restores it through undo and redo",async({page})=>{
    const name="Performer Asset", {row,id}=await withPerformer(page,name);
    await row.getByRole("button",{name:"Clear",exact:true}).click();
    await expect.poll(async()=> (await slot(page,name)).media.imageAssetId).toBeNull();
    await row.locator(".qActionCancel").click();
    expect(await hasBlob(page,id)).toBe(true);
    await page.locator("#btnUndo").click();
    await expect.poll(async()=> (await slot(page,name)).media.imageAssetId).toBe(id);
    expect(await hasBlob(page,id)).toBe(true);
    await page.locator("#btnRedo").click();
    await expect.poll(async()=> (await slot(page,name)).media.imageAssetId).toBeNull();
    expect(await hasBlob(page,id)).toBe(true);
  });
  test("completed performer deletion retains image for undo across owner handoff",async({page,context})=>{
    const name="Completed Media", {row,id}=await withPerformer(page,name);
    await row.locator(".qActionCancel").click();
    await startNextPerformer(page);
    page.once("dialog",d=>d.accept());await page.locator("#btnEnd").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: SPLASH");
    const completed=page.locator("details.doneDetails");
    if(!(await completed.evaluate(el=>el.open))) await completed.locator("summary").click();
    await expect(row.locator(".qActionDelete")).toBeVisible();
    page.once("dialog",d=>d.accept());await row.locator(".qActionDelete").click();
    await expect.poll(()=>slot(page,name)).toBeNull();
    expect(await hasBlob(page,id)).toBe(true);
    const next=await context.newPage();await next.goto("operator.html");
    await expect(next.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await page.close();await next.locator("#btnAcquireOperator").click();await active(next);
    await next.locator("#btnUndo").click();
    await expect.poll(async()=> (await slot(next,name))?.media?.imageAssetId).toBe(id);
    expect(await hasBlob(next,id)).toBe(true);
  });
  test("paired but malformed history is quarantined rather than partially restored",async({page})=>{
    await page.goto("operator.html");await active(page);await addPerformerFromFirstOpenSlot(page,"Keep Corrupt History Show");
    const corrupted=await page.evaluate(({history,marker})=>{
      const raw=JSON.stringify({undo:["{broken json"],redo:[]});
      const old=JSON.parse(localStorage.getItem(marker));let h=2166136261;
      for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);
      localStorage.setItem(history,raw);localStorage.setItem(marker,JSON.stringify({state:old.state,history:raw.length+":"+(h>>>0).toString(16)}));return raw;
    },{history,marker});
    const before=await snapshot(page);
    await page.reload();await active(page);
    await expect(page.locator("#btnUndo")).toBeDisabled();
    await expect(page.locator("#statusBanner")).toContainText("Saved undo history does not match");
    expect(await snapshot(page)).toEqual(before);
    await addPerformerFromFirstOpenSlot(page,"New Valid History");
    expect(await page.evaluate(k=>localStorage.getItem(k),quarantine)).toBe(corrupted);
    await page.locator("#btnUndo").click();
    await expect.poll(()=>slot(page,"New Valid History")).toBeNull();
    expect(await slot(page,"Keep Corrupt History Show")).not.toBeNull();
  });
  test("New Show clears history only after successful save and retains local media",async({page})=>{
    const name="Reset Media", {row,id}=await withPerformer(page,name);
    await row.locator(".qActionCancel").click();const before=await snapshot(page);
    await page.evaluate(key=>{const orig=Storage.prototype.setItem;window.__originalSet=orig;Storage.prototype.setItem=function(k,v){if(k===key)throw new Error("Simulated save failure");return orig.call(this,k,v);};},primary);
    page.once("dialog",d=>d.accept());await page.locator("#btnReset").click();
    await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");expect(await snapshot(page)).toEqual(before);
    await page.evaluate(()=>{Storage.prototype.setItem=window.__originalSet;});
    page.once("dialog",d=>d.accept());await page.locator("#btnReset").click();
    await expect.poll(()=>slot(page,name)).toBeNull();await expect(page.locator("#btnUndo")).toBeDisabled();await expect(page.locator("#btnRedo")).toBeDisabled();
    expect(JSON.parse((await snapshot(page))[1])).toEqual({undo:[],redo:[]});expect(await hasBlob(page,id)).toBe(true);
    await page.reload();await active(page);await expect(page.locator("#btnUndo")).toBeDisabled();
  });
  test("successful JSON import resets history without deleting displaced image blobs",async({page})=>{
    const name="Imported Away", {row,id}=await withPerformer(page,name);
    await row.locator(".qActionCancel").click();
    const fresh=await page.evaluate(()=>OMJN.defaultState());
    page.once("dialog",d=>d.accept());
    await importState(page,fresh);
    await expect.poll(()=>slot(page,name)).toBeNull();await expect(page.locator("#btnUndo")).toBeDisabled();
    expect(JSON.parse((await snapshot(page))[1])).toEqual({undo:[],redo:[]});expect(await hasBlob(page,id)).toBe(true);
  });
  test("read-only inventory distinguishes missing, retained and candidate images without deleting any",async({page})=>{
    const name="Inventory Asset", {row,id}=await withPerformer(page,name);
    await row.getByRole("button",{name:"Clear",exact:true}).click();
    await expect.poll(async()=> (await slot(page,name)).media.imageAssetId).toBeNull();
    await row.locator(".qActionCancel").click();
    await page.evaluate(()=>OMJN.putAsset("qa-orphan",new Blob(["orphan"])));
    const before=await snapshot(page);const keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await advanced(page);await page.locator("#btnScanAssetInventory").click();
    const status=page.locator("#assetInventoryStatus");
    await expect(status).toContainText("Retained by history, recovery or metadata: 1");
    await expect(status).toContainText("Unreferenced candidates: 1");await expect(status).toContainText("qa-orphan");
    expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);expect(await snapshot(page)).toEqual(before);
    await page.evaluate(()=>{const original=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==="omjn.test.operator.history.unpaired.v1")throw new Error("Unreadable recovery");return original.call(this,k);};});
    await page.locator("#btnScanAssetInventory").click();await expect(status).toContainText("unreferenced candidates unknown");
    expect(await hasBlob(page,id)).toBe(true);expect(await hasBlob(page,"qa-orphan")).toBe(true);
  });
  test("history recovery export preserves raw quarantine bytes without altering saved state",async({page})=>{
    await page.goto("operator.html");await active(page);await addPerformerFromFirstOpenSlot(page,"Export Recovery");
    await page.evaluate(k=>localStorage.setItem(k,"malformed recovery bytes"),quarantine);
    const before=await snapshot(page);
    await advanced(page);const pending=page.waitForEvent("download");await page.locator("#btnExportHistoryRecovery").click();
    const download=await pending;expect(download.suggestedFilename()).toBe("omjn-history-recovery.json");
    const stream=await download.createReadStream();const parts=[];for await(const part of stream)parts.push(part);
    const data=JSON.parse(Buffer.concat(parts).toString("utf8"));expect(data.records.quarantine).toBe("malformed recovery bytes");expect(data.scope).toBe("test");
    expect(await snapshot(page)).toEqual(before);
  });
});


test.describe("OMJN Phase 3D media reference closeout",()=>{
  const primary="omjn.test.showState.v1",history="omjn.test.operator.history.v1",marker="omjn.test.operator.history.commit.v1";
  test("uploaded graphic and video ads count as active media and missing media",async({page})=>{
    await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    const fixture=await page.evaluate(async()=>{
      const s=OMJN.defaultState();
      s.operatorPrefs.enableSponsorAdSlots=true;
      const ad=(id,kind)=>({id,displayName:id,slotTypeId:kind==="video"?"ad_video":"ad_graphic",status:"QUEUED",ad:{kind,source:"upload",assetId:id}});
      const legacy=ad("qa-video","video");
      delete legacy.ad.source; legacy.ad.sourceMode="UPLOAD";
      s.queue=[ad("qa-graphic","graphic"),legacy];
      await OMJN.putAsset("qa-graphic",new Blob(["fixture"],{type:"image/png"}));
      return s;
    });
    page.once("dialog",d=>d.accept());
    await page.locator("#importFile").setInputFiles({name:"ad-state.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
    await expect.poll(()=>page.evaluate(()=>OMJN.mediaReferences(OMJN.loadState()).map(r=>r.id).sort())).toEqual(["qa-graphic","qa-video"]);
    await page.locator("#btnSettings").click();await page.locator('.settingsTabBtn[data-tab="advanced"]').click();
    await page.locator("#btnScanAssetInventory").click();
    const result=page.locator("#assetInventoryStatus");
    await expect(result).toContainText("Active media references: 2");
    await expect(result).toContainText("Missing active media: 1");
    await expect(result).toContainText("Missing IDs: qa-video");
    await expect(result).toContainText("Unreferenced candidates: 0");
  });
  test("history refuses missing uploaded ad and ignores stale async restore after handoff",async({page})=>{
    await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await addPerformerFromFirstOpenSlot(page,"History anchor");
    await page.evaluate(({primary,history,marker})=>{
      const state=JSON.parse(localStorage.getItem(primary));
      state.queue.push({id:"qa-ad",displayName:"Historical Ad",slotTypeId:"ad_video",status:"QUEUED",ad:{kind:"video",source:"upload",assetId:"qa-video"}});
      const raw=JSON.stringify({undo:[JSON.stringify(state)],redo:[]});
      const old=JSON.parse(localStorage.getItem(marker));let h=2166136261;
      for(let i=0;i<raw.length;i++)h=Math.imul(h^raw.charCodeAt(i),16777619);
      localStorage.setItem(history,raw);localStorage.setItem(marker,JSON.stringify({state:old.state,history:raw.length+":"+(h>>>0).toString(16)}));
    },{primary,history,marker});
    await page.reload();await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    const before=await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker]);
    await page.locator("#btnUndo").click();
    await expect(page.locator("#statusBanner")).toContainText("Undo/redo media missing");
    expect(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker])).toEqual(before);
    await page.evaluate(()=>{const get=OMJN.getAsset;OMJN.getAsset=async id=>id==="qa-video"?new Promise(resolve=>{window.__finishHistory=()=>resolve(new Blob(["video"],{type:"video/mp4"}));}):get(id);});
    await page.locator("#btnUndo").click();await expect.poll(()=>page.evaluate(()=>typeof window.__finishHistory)).toBe("function");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await page.locator("#btnAcquireOperator").click();await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await page.evaluate(()=>window.__finishHistory());
    expect(await page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker])).toEqual(before);
  });
});


test.describe("OMJN Phase 3E portable show archive",()=>{
  const primary="omjn.test.showState.v1",history="omjn.test.operator.history.v1",marker="omjn.test.operator.history.commit.v1";
  async function active(page){await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");}
  async function advanced(page){
    if(!(await page.locator("#settingsModal").isVisible()))await page.locator("#btnSettings").click();
    await page.locator('.settingsTabBtn[data-tab="advanced"]').click();
  }
  async function legacy(page,state){
    page.once("dialog",d=>d.accept());
    await page.locator("#importFile").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(state))});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().showTitle)).toBe(state.showTitle);
  }
  async function createFixture(page,mode="splash"){
    await page.goto("operator.html");await active(page);
    const state=await page.evaluate(async mode=>{
      const s=OMJN.defaultState();s.showTitle="Archive Fixture "+mode;s.operatorPrefs.enableSponsorAdSlots=true;
      const canvas=document.createElement("canvas");canvas.width=4;canvas.height=4;
      const ctx=canvas.getContext("2d");ctx.fillStyle="#ff4800";ctx.fillRect(0,0,4,4);
      const image=await new Promise(resolve=>canvas.toBlob(resolve,"image/png"));
      for(const id of ["qa-performer","qa-sponsor","qa-graphic"])await OMJN.putAsset(id,image);
      await OMJN.putAsset("qa-video",new Blob([new Uint8Array([1,2,3,4,5,6,7,8])],{type:"video/webm"}));
      s.viewerPrefs.sponsorBug.uploadAssetId="qa-sponsor";s.viewerPrefs.sponsorBug.sourceType="upload";s.viewerPrefs.sponsorBug.enabled=true;
      s.queue=[
        {id:"qa-slot",displayName:"Archive Performer",slotTypeId:"musician",status:"QUEUED",media:{imageAssetId:"qa-performer",mediaLayout:"IMAGE_ONLY"}},
        {id:"qa-ad-image",displayName:"Archive Graphic",slotTypeId:"ad_graphic",status:"QUEUED",ad:{kind:"graphic",source:"upload",assetId:"qa-graphic"}},
        {id:"qa-ad-video",displayName:"Archive Video",slotTypeId:"ad_video",status:"QUEUED",ad:{kind:"video",sourceMode:"UPLOAD",assetId:"qa-video"}}
      ];
      if(mode==="live"){s.phase="LIVE";s.currentSlotId="qa-slot";s.timer={running:true,startedAt:Date.now()-5000,pausedAt:null,elapsedMs:1000,baseDurationMs:120000};}
      if(mode==="ad"){s.phase="LIVE";s.currentSlotId="qa-ad-video";s.timer={running:false,startedAt:null,pausedAt:null,elapsedMs:0,baseDurationMs:0};}
      return s;
    },mode);
    await legacy(page,state);return state;
  }
  async function exportFile(page){
    await advanced(page);
    const pending=page.waitForEvent("download");
    await page.locator("#btnExportShowArchive").click();
    const download=await pending;
    expect(download.suggestedFilename()).toMatch(/\.omjnshow$/);
    const stream=await download.createReadStream(),parts=[];for await(const part of stream)parts.push(part);
    await expect(page.locator("#showArchiveStatus")).toContainText("Archive exported");
    return Buffer.concat(parts);
  }
  async function restoreFile(page,bytes,approve=true){
    await advanced(page);
    page.once("dialog",d=>approve?d.accept():d.dismiss());
    await page.locator("#showArchiveFile").setInputFiles({name:"fixture.omjnshow",mimeType:"application/octet-stream",buffer:bytes});
  }
  async function persisted(page){return page.evaluate(keys=>keys.map(k=>localStorage.getItem(k)),[primary,history,marker]);}
  async function media(page){
    return page.evaluate(async()=>{
      const state=OMJN.loadState(),out={};
      for(const ref of OMJN.mediaReferences(state)){
        const blob=await OMJN.getAsset(ref.id);out[ref.kind]={id:ref.id,type:blob?.type||null,bytes:blob?Array.from(new Uint8Array(await blob.arrayBuffer())):null};
      }
      return out;
    });
  }
  test("portable archive restores four media types to a fresh profile and freezes running timer",async({page,browser})=>{
    await createFixture(page,"live");const original=await media(page),archive=await exportFile(page);
    expect(await page.evaluate(()=>OMJN.loadState().timer.running)).toBe(true);
    const fresh=await freshBrowserContext(browser,{timezoneId:"America/Chicago",acceptDownloads:true});
    try{
      const target=await fresh.newPage();await target.goto(new URL("operator.html",page.url()).href);await active(target);
      expect(await target.evaluate(()=>OMJN.listAssetKeys())).toEqual([]);
      await restoreFile(target,archive);
      await expect(target.locator("#showArchiveStatus")).toContainText("Archive restored — 4");
      const restored=await media(target);
      expect(Object.keys(restored).sort()).toEqual(Object.keys(original).sort());
      for(const kind of Object.keys(original)){
        expect(restored[kind].id).not.toBe(original[kind].id);
        expect(restored[kind].type).toBe(original[kind].type);
        expect(restored[kind].bytes).toEqual(original[kind].bytes);
      }
      const result=await target.evaluate(()=>({state:OMJN.loadState(),elapsed:OMJN.computeTimer(OMJN.loadState()).elapsedMs}));
      expect(result.state.phase).toBe("PAUSED");expect(result.state.timer.running).toBe(false);
      expect(result.state.timer.startedAt).toBeNull();expect(result.elapsed).toBeGreaterThanOrEqual(6000);
      expect(result.state.currentSlotId).toBe("qa-slot");
      expect(JSON.parse((await persisted(target))[1])).toEqual({undo:[],redo:[]});
      await target.reload();await active(target);
      expect(await target.evaluate(()=>OMJN.computeTimer(OMJN.loadState()).elapsedMs)).toBe(result.elapsed);
      expect(await media(target)).toEqual(restored);
    }finally{await fresh.close();}
  });
  test("active uploaded advertisement is restored queued and never starts automatically",async({page,browser})=>{
    await createFixture(page,"ad");const bytes=await exportFile(page);
    const fresh=await freshBrowserContext(browser,{timezoneId:"America/Chicago",acceptDownloads:true});
    try{
      const target=await fresh.newPage();await target.goto(new URL("operator.html",page.url()).href);await active(target);
      await restoreFile(target,bytes);await expect(target.locator("#showArchiveStatus")).toContainText("Archive restored — 4");
      const state=await target.evaluate(()=>OMJN.loadState());
      expect(state.phase).toBe("SPLASH");expect(state.currentSlotId).toBeNull();expect(state.timer.running).toBe(false);
      expect(state.queue.find(x=>x.id==="qa-ad-video").status).toBe("QUEUED");
      const restored=await media(target);expect(restored["video-ad"].bytes).toEqual([1,2,3,4,5,6,7,8]);
    }finally{await fresh.close();}
  });
  test("damaged payload and canceled confirmation preserve destination state history and keys",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page);
    const before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    const corrupt=Buffer.from(bytes);corrupt[corrupt.length-1]^=1;
    await page.locator("#showArchiveFile").setInputFiles({name:"corrupt.omjnshow",buffer:corrupt,mimeType:"application/octet-stream"});
    await expect(page.locator("#showArchiveStatus")).toContainText("Asset SHA-256 mismatch");
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
    await restoreFile(page,bytes,false);
    await expect(page.locator("#showArchiveStatus")).toContainText("restoration canceled");
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
  });
  test("archive primary save failure rolls back staged media without replacing existing show",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page);
    const before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.evaluate(key=>{
      const original=Storage.prototype.setItem;window.__archiveOriginalSet=original;
      Storage.prototype.setItem=function(k,v){if(k===key)throw Error("Simulated archive quota failure");return original.call(this,k,v);};
    },primary);
    try{
      await restoreFile(page,bytes);await expect(page.locator("#showArchiveStatus")).toContainText("Show save failed");
      expect(await persisted(page)).toEqual(before);
      await expect.poll(()=>page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
    }finally{await page.evaluate(()=>{Storage.prototype.setItem=window.__archiveOriginalSet;});}
  });
  test("insert-only IndexedDB staging aborts entire batch on collision",async({page})=>{
    await createFixture(page);
    const result=await page.evaluate(async()=>{
      const old=await OMJN.getAsset("qa-video"),keys=await OMJN.listAssetKeys();let failed=false;
      try{
        await OMJN.stageArchiveAssets([{id:"new-asset-qa",blob:new Blob(["new"],{type:"image/png"})},{id:"qa-video",blob:new Blob(["overwrite"],{type:"video/webm"})}],OMJN.getOperatorSession(),OMJN.getCommittedRevision());
      }catch(_){failed=true;}
      const current=await OMJN.getAsset("qa-video");
      return {failed,keys,after:await OMJN.listAssetKeys(),beforeBytes:Array.from(new Uint8Array(await old.arrayBuffer())),afterBytes:Array.from(new Uint8Array(await current.arrayBuffer()))};
    });
    expect(result.failed).toBe(true);expect(result.after).toEqual(result.keys);expect(result.afterBytes).toEqual(result.beforeBytes);
  });
  test("ownership loss after archive staging cannot publish or overwrite original media",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page);
    const before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.evaluate(()=>{
      const original=OMJN.stageArchiveAssets;
      OMJN.stageArchiveAssets=async(...args)=>{await original(...args);window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));};
    });
    await restoreFile(page,bytes);
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await expect(page.locator("#showArchiveStatus")).toContainText("Operator control changed");
    expect(await persisted(page)).toEqual(before);
    const after=await page.evaluate(()=>OMJN.listAssetKeys());
    expect(after).toEqual(expect.arrayContaining(keys));expect(after.length).toBe(keys.length+4);
  });
  test("archive restoration refuses an on-air destination before staging",async({page})=>{
    await createFixture(page,"live");const bytes=await exportFile(page);
    const before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.locator("#showArchiveFile").setInputFiles({name:"fixture.omjnshow",buffer:bytes,mimeType:"application/octet-stream"});
    await expect(page.locator("#showArchiveStatus")).toContainText("End the current performance or ad");
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
  });
  test("successful same-profile replacement remaps IDs and retains prior local assets",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.evaluate(key=>{
      const original=Storage.prototype.setItem;window.__archiveWrites=0;
      Storage.prototype.setItem=function(k,v){if(k===key)window.__archiveWrites++;return original.call(this,k,v);};
    },primary);
    await restoreFile(page,bytes);
    await expect(page.locator("#showArchiveStatus")).toContainText("Archive restored — 4");
    const after=await page.evaluate(()=>OMJN.listAssetKeys());
    expect(after).toEqual(expect.arrayContaining(keys));expect(after.length).toBe(keys.length+4);
    expect(await page.evaluate(()=>window.__archiveWrites)).toBe(1);
    expect(JSON.parse((await persisted(page))[1])).toEqual({undo:[],redo:[]});
  });

  test("archive rejects malformed headers, corrupted manifest and rehashed invalid manifests",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page),before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    const size=bytes.readUInt32BE(8),manifest=JSON.parse(bytes.subarray(44,44+size).toString("utf8")),payload=bytes.subarray(44+size);
    const rewrite=mutate=>{
      const m=JSON.parse(JSON.stringify(manifest));mutate(m);
      const json=Buffer.from(JSON.stringify(m)),head=Buffer.alloc(44);head.write("OMJNA001");head.writeUInt32BE(json.length,8);
      require("node:crypto").createHash("sha256").update(json).digest().copy(head,12);return Buffer.concat([head,json,payload]);
    };
    const badMagic=Buffer.from(bytes);badMagic[0]^=1;
    const badHash=Buffer.from(bytes);badHash[12]^=1;
    const badLen=Buffer.from(bytes);badLen.writeUInt32BE(2*1024*1024+1,8);
    const cases=[
      [badMagic,"Unsupported archive header"],[badHash,"Manifest SHA-256 mismatch"],[badLen,"Invalid manifest length"],
      [rewrite(m=>m.version=999),"Unsupported archive version"],
      [rewrite(m=>m.assets.push({...m.assets[0]})),"Duplicate"],
      [rewrite(m=>m.assets[0].bytes=48*1024*1024+1),"Invalid asset size"],
      [rewrite(m=>m.assets[0].mime="audio/wav"),"Unsupported local media type"],
      [rewrite(m=>m.state.settings=JSON.parse('{"__proto__":{"polluted":true}}')),"Unsafe archive object key"],
      [Buffer.concat([bytes,Buffer.from([0])]),"missing or trailing payloads"],
      [bytes.subarray(0,bytes.length-1),"truncated"]
    ];
    for(const [file,message] of cases){
      await page.locator("#showArchiveFile").setInputFiles({name:"invalid.omjnshow",mimeType:"application/octet-stream",buffer:file});
      await expect(page.locator("#showArchiveStatus")).toContainText(message);
      await expect(page.locator("#btnImportShowArchive")).toBeEnabled();
    }
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
  });
  test("resource boundaries reject oversized files, state, asset counts and JSON depth",async({page})=>{
    await createFixture(page);const before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    const failures=await page.evaluate(async()=>{
      const codec=OMJN.showArchiveCodec,limits=codec.limits,out=[];
      const reject=async fn=>{try{await fn();out.push("unexpected success");}catch(e){out.push(e.message);}};
      const chunk=new Blob([new Uint8Array(1024*1024)]);
      await reject(()=>codec.decode(new Blob(Array(131).fill(chunk))));
      const big=OMJN.defaultState();big.showTitle="x".repeat(limits.state+1);
      await reject(()=>codec.encode(big,()=>{throw Error("Unexpected media read");}));
      const deep=OMJN.defaultState();let node=deep;for(let i=0;i<55;i++){node.extra={};node=node.extra;}
      await reject(()=>codec.encode(deep,()=>{throw Error("Unexpected media read");}));
      const count=OMJN.defaultState();count.queue=Array.from({length:limits.count+1},(_,i)=>({id:"slot"+i,displayName:"Slot "+i,slotTypeId:"musician",status:"QUEUED",media:{imageAssetId:"image"+i}}));
      await reject(()=>codec.encode(count,()=>{throw Error("Unexpected media read");}));
      const one=OMJN.defaultState();one.queue=[{id:"slot",displayName:"Oversize",slotTypeId:"musician",status:"QUEUED",media:{imageAssetId:"image"}}];
      await reject(()=>codec.encode(one,()=>new Blob(Array(49).fill(chunk),{type:"image/png"})));
      return out;
    });
    expect(failures).toEqual([expect.stringContaining("Archive size"),expect.stringContaining("state limit"),expect.stringContaining("complexity limit"),expect.stringContaining("Too many local assets"),expect.stringContaining("media size limit")]);
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
  });
  test("revision change after successful staging preserves newer show and retains uncertain staged keys",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.evaluate(()=>{
      const original=OMJN.stageArchiveAssets;
      OMJN.stageArchiveAssets=async(...args)=>{await original(...args);await new Promise(resolve=>{window.__resumeArchiveStage=resolve;});};
    });
    await restoreFile(page,bytes);
    await expect.poll(()=>page.evaluate(()=>typeof window.__resumeArchiveStage)).toBe("function");
    await page.locator("#btnCloseSettings").click();
    await addPerformerFromFirstOpenSlot(page,"Newer Revision Performer");
    const afterEdit=await persisted(page);
    await page.evaluate(()=>window.__resumeArchiveStage());
    await expect(page.locator("#btnExportShowArchive")).toBeEnabled();
    await advanced(page);
    await expect(page.locator("#showArchiveStatus")).toContainText("Show changed while the operation was pending");
    expect(await persisted(page)).toEqual(afterEdit);
    const after=await page.evaluate(()=>OMJN.listAssetKeys());expect(after).toEqual(expect.arrayContaining(keys));expect(after.length).toBe(keys.length+4);
  });
  test("simulated quota error during second real IndexedDB add aborts whole staged batch",async({page})=>{
    await createFixture(page);const bytes=await exportFile(page),before=await persisted(page),keys=await page.evaluate(()=>OMJN.listAssetKeys());
    await page.evaluate(()=>{
      const original=IDBObjectStore.prototype.add;window.__originalArchiveAdd=original;window.__archiveAdds=0;
      IDBObjectStore.prototype.add=function(value,key){
        if(typeof key==="string"&&key.startsWith("archive_")&&++window.__archiveAdds===2)throw new DOMException("Simulated quota exhaustion","QuotaExceededError");
        return original.call(this,value,key);
      };
    });
    try{
      await restoreFile(page,bytes);await expect(page.locator("#showArchiveStatus")).toContainText("Simulated quota exhaustion");
      expect(await page.evaluate(()=>window.__archiveAdds)).toBe(2);
      expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(keys);
    }finally{await page.evaluate(()=>{IDBObjectStore.prototype.add=window.__originalArchiveAdd;});}
  });
  test("storage capacity diagnostics distinguish scoped payloads from shared origin estimates",async({page})=>{
    await createFixture(page);
    const fixture=await page.evaluate(async()=>{
      // Inject only the capacity API; some native WebKit builds omit it.
      // Real IndexedDB and localStorage remain untouched.
      Object.defineProperty(navigator,"storage",{configurable:true,value:{
        estimate:async()=>({usage:90*1048576,quota:100*1048576}),
        persisted:async()=>false
      }});
      localStorage.setItem("omjn.prod.capacitySentinel","untouched");
      const data=await OMJN.getStorageCapacity();
      return {data,keys:await OMJN.listAssetKeys()};
    });
    const before=await persisted(page);await advanced(page);await page.locator("#btnScanStorageCapacity").click();
    const status=page.locator("#storageCapacityStatus");
    await expect(status).toContainText("90.00 MiB used / 100.00 MiB quota");await expect(status).toContainText("10.00 MiB");
    await expect(status).toContainText("at least 80%");await expect(status).toContainText("Persistent storage: not granted");
    await expect(status).toContainText("OMJN local media: 4 records");expect(fixture.data.media.bytes).toBeGreaterThan(8);
    expect(fixture.data.local.primary).toBe(before[0].length);expect(fixture.data.local.history).toBe(before[1].length);
    expect(await persisted(page)).toEqual(before);expect(await page.evaluate(()=>OMJN.listAssetKeys())).toEqual(fixture.keys);
    expect(await page.evaluate(()=>localStorage.getItem("omjn.prod.capacitySentinel"))).toBe("untouched");
  });
  test("capacity estimate denial is reported as unknown without blocking local diagnostics",async({page})=>{
    await createFixture(page);const before=await persisted(page);
    await page.evaluate(()=>{
      Object.defineProperty(navigator,"storage",{configurable:true,value:{
        estimate:async()=>{throw Error("estimate unavailable");},
        persisted:async()=>{throw Error("permission unavailable");}
      }});
    });
    await advanced(page);await page.locator("#btnScanStorageCapacity").click();
    const status=page.locator("#storageCapacityStatus");
    await expect(status).toContainText("Browser origin estimate unavailable");
    await expect(status).toContainText("Persistent storage: unknown");
    await expect(status).toContainText("OMJN local media: 4 records");
    expect(await persisted(page)).toEqual(before);
    // Also cover browsers where the StorageManager is entirely absent.
    const absent=await page.evaluate(async()=>{
      Object.defineProperty(navigator,"storage",{configurable:true,value:undefined});
      return OMJN.getStorageCapacity();
    });
    expect(absent.origin).toBeNull();expect(absent.persistent).toBeNull();
    expect(absent.media.count).toBe(4);expect(absent.local.primary).toBe(before[0].length);
    expect(await persisted(page)).toEqual(before);
  });
  test("real VP8 video survives fresh-profile archive restore and plays to completion in Viewer",async({page,browser})=>{
    // Keep the ten-second playback deadline. The overall WebKit budget
    // also includes native persistent-profile launch and teardown.
    if(browser.browserType().name()==="webkit")test.setTimeout(60000);
    await createFixture(page);
    // Original synthetic red 32x32 10 fps two-second WebM, encoded with
    // FFmpeg libvpx; small deterministic fixture, no external media/network.
    const video64="GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAO3EU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggOh7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAn0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIDU+5lKdpll+cgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QF9eEA4JCwgSC6gSCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIDU+5lKdpll9nyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAyLjAwMDAwMDAwMAAfQ7Z1QfjngQCjvoEAAIAQAwCdASogACAAAEcIhYWIhYSIAgICdaoD+AP6AghZDL0A/v1u8//jmTcwxP+Obf/xYTwOKMj/8VEAo5WBAGQAsQEAARAQABgAGFgv9AAIcACjlYEAyACxAQABEBAAGAAYWC/0AAhwAKOVgQEsALEBAAEQEAAYABhYL/QACHAAo5WBAZAAsQEAARAQABgAGFgv9AAIcACjlYEB9ACxAQABEBAAGAAYWC/0AAhwAKOVgQJYALEBAAEQEAAYABhYL/QACHAAo5WBArwAsQEAARAQFGAAYWC/0AAhwACjlYEDIACxAQABEBAAGAAYWC/0AAhwAKOVgQOEALEBAAEQEAAYABhYL/QACHAAo5WBA+gAsQEAARAQABgAGFgv9AAIcACjlYEETACxAQABEBAAGAAYWC/0AAhwAKOVgQSwALEBAAEQEAAYABhYL/QACHAAo5WBBRQAsQEAARAQABgAGFgv9AAIcACjlYEFeACxAQABEBAAGAAYWC/0AAhwAKOVgQXcALEBAAEQEAAYABhYL/QACHAAo5WBBkAAsQEAARAQABgAGFgv9AAIcACjlYEGpACxAQABEBAAGAAYWC/0AAhwAKOVgQcIALEBAAEQEBRgAGFgv9AAIcAAo5WBB2wAsQEAARAQABgAGFgv9AAIcAAcU7trkbuPs4EAt4r3gQHxggGj8IED";
    const source=await page.evaluate(async b64=>{
      const bytes=Uint8Array.from(atob(b64),c=>c.charCodeAt(0));await OMJN.putAsset("qa-video",new Blob([bytes],{type:"video/webm"}));
      const s=OMJN.loadState();s.showTitle="Playable Video Archive";s.queue=s.queue.filter(x=>x.id==="qa-ad-video");s.queue[0].ad.audioOn=false;return s;
    },video64);
    await legacy(page,source);const archive=await exportFile(page);
    const fresh=await freshBrowserContext(browser,{timezoneId:"America/Chicago",acceptDownloads:true});
    try{
      const target=await fresh.newPage();await target.goto(new URL("operator.html",page.url()).href);await active(target);
      await restoreFile(target,archive);await expect(target.locator("#showArchiveStatus")).toContainText("Archive restored");
      const actual=await media(target);expect(actual["video-ad"].bytes).toEqual([...Buffer.from(video64,"base64")]);
      const viewer=await fresh.newPage();await viewer.goto(new URL("viewer.html",page.url()).href);
      await viewer.evaluate(()=>{
        const video=document.getElementById("adVideo");window.__played={max:0,ended:false,width:0,error:null};
        video.addEventListener("timeupdate",()=>{window.__played.max=Math.max(window.__played.max,video.currentTime);window.__played.width=Math.max(window.__played.width,video.videoWidth);});
        video.addEventListener("ended",()=>{window.__played.ended=true;});
        video.addEventListener("error",()=>{if(video.getAttribute("src"))window.__played.error=video.error?.message||"decode error";});
      });
      await target.locator("#btnCloseSettings").click();await startNextPerformer(target);
      await expect.poll(()=>viewer.evaluate(()=>window.__played.ended),{timeout:10000}).toBe(true);
      const played=await viewer.evaluate(()=>window.__played);
      expect(played.error).toBeNull();expect(played.width).toBe(32);expect(played.max).toBeGreaterThan(1);
      await expect(target.locator("#statusBanner")).toContainText("Phase: SPLASH");
    }finally{
      // Both failing traces passed the media assertions before hanging
      // on native multi-page context close. Close live documents first.
      try{
        if(browser.browserType().name()==="webkit"){
          for(const p of fresh.pages().slice().reverse())await p.close();
        }
      }finally{await fresh.close();}
    }
  });

  test("archive codec rejects oversized input and unsafe live state before stage",async({page})=>{
    await createFixture(page);
    const result=await page.evaluate(async()=>{
      const codec=OMJN.showArchiveCodec,errors=[];
      try{await codec.decode(new Blob(["not an archive"]));}catch(e){errors.push(e.message);}
      const s=OMJN.loadState();s.phase="LIVE";s.currentSlotId="qa-slot";s.timer.running=true;s.timer.startedAt=Date.now();
      const file=await codec.encode(s,id=>OMJN.getAsset(id));
      const decoded=await codec.decode(file);
      try{OMJN.prepareSafeArchiveRestore(decoded.state);}catch(e){errors.push(e.message);}
      return errors;
    });
    expect(result[0]).toContain("Archive size");expect(result[1]).toContain("unfrozen running timer");
  });
});


test.describe("OMJN Phase 3F offline Soundboard cache",()=>{
  test("verified local audio and catalog survive manifest and audio request failure after reload",async({page})=>{
    const wav=Buffer.alloc(44+3200);
    wav.write("RIFF");wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(8000,24);wav.writeUInt32LE(16000,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(3200,40);
    let disconnected=false,downloads=0;
    await page.route("**/soundboard_manifest.json",r=>disconnected?r.abort():r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"Offline QA",url:"./qa-offline.wav",mimeType:"audio/wav"}]}]}}));
    await page.route("**/qa-offline.wav",r=>{downloads++;return disconnected?r.abort():r.fulfill({contentType:"audio/wav",body:wav});});
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("Offline QA");
    await expect.poll(()=>page.evaluate(async()=>!!localStorage.getItem(OMJN.scopedKey("soundboard.catalog.v1.local")))).toBe(true);
    const {openSoundboardSettings}=require("./omjn-test-helpers");await openSoundboardSettings(page);
    await expect.poll(async()=>{
      await page.locator("#sbCheckOffline").click();await expect(page.locator("#sbCheckOffline")).toBeEnabled();
      return await page.locator("#sbOfflineStatus").textContent();
    }).toContain("Verified playable cache: 1/1");
    const count=downloads;disconnected=true;await page.reload();
    await expect(page.locator("#sbPads")).toContainText("Offline QA");
    await openSoundboardSettings(page);await page.locator("#sbCheckOffline").click();
    await expect(page.locator("#sbOfflineStatus")).toContainText("Verified playable cache: 1/1");
    expect(downloads).toBe(count);
    const persisted=await page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("soundboard.catalog.v1.local")));
    expect(persisted).not.toContain("downloadUrl");expect(persisted).not.toContain("apiKey");
    // Corrupt the payload while retaining its original digest. A readiness
    // scan must reject it without deleting or silently rewriting the record.
    const corrupt=await page.evaluate(async()=>{
      const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("omjn_soundboard",1);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
      return new Promise((resolve,reject)=>{
        const tx=db.transaction("files","readwrite"),store=tx.objectStore("files"),req=store.openCursor();let key=null;
        req.onsuccess=()=>{const c=req.result;if(!c)return;if(String(c.key).startsWith(OMJN.scopedKey("soundboard.audio.v2."))){key=c.key;const old=c.value;c.update({...old,blob:new Blob(["corrupt cached bytes"],{type:"audio/wav"})});}else c.continue();};
        tx.oncomplete=()=>{db.close();resolve(key);};tx.onabort=()=>{db.close();reject(tx.error);};
      });
    });
    expect(corrupt).toBeTruthy();
    await page.locator("#sbCheckOffline").click();await expect(page.locator("#sbOfflineStatus")).toContainText("Invalid/unavailable: 1");
    expect(downloads).toBe(count);
    const retained=await page.evaluate(async key=>{const db=await new Promise(resolve=>{const req=indexedDB.open("omjn_soundboard",1);req.onsuccess=()=>resolve(req.result);});const record=await new Promise(resolve=>{const tx=db.transaction("files","readonly"),req=tx.objectStore("files").get(key);req.onsuccess=()=>resolve(req.result);});db.close();return record?.blob?.text();},corrupt);
    expect(retained).toBe("corrupt cached bytes");
  });
});


test.describe("OMJN Phase 3F audio cache faults and endurance",()=>{
  function tone(amplitude=12000,n=2400){
    const rate=8000,wav=Buffer.alloc(44+n*2);
    wav.write("RIFF");wav.writeUInt32LE(wav.length-8,4);wav.write("WAVEfmt ",8);wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22);wav.writeUInt32LE(rate,24);wav.writeUInt32LE(rate*2,28);wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write("data",36);wav.writeUInt32LE(n*2,40);
    for(let i=0;i<n;i++)wav.writeInt16LE(Math.round(amplitude*Math.sin(i*2*Math.PI*440/rate)),44+i*2);
    return wav;
  }
  async function watchAudio(page){
    await page.addInitScript(()=>{
      const proto=AudioBufferSourceNode.prototype,start=proto.start,disconnect=AudioNode.prototype.disconnect;
      window.__audioProbe={starts:0,ends:0,disconnects:0,peaks:[]};
      proto.start=function(...args){
        const result=start.apply(this,args);
        if(this.buffer){
          const data=this.buffer.getChannelData(0);let peak=0;for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));
          window.__audioProbe.starts++;window.__audioProbe.peaks.push(peak);
          this.addEventListener("ended",()=>window.__audioProbe.ends++,{once:true});
        }
        return result;
      };
      AudioNode.prototype.disconnect=function(...args){const result=disconnect.apply(this,args);if(this instanceof AudioBufferSourceNode)window.__audioProbe.disconnects++;return result;};
    });
  }
  async function isolateLocalAudioMusicProviders(context){
    const placeholder="<!doctype html><title>QA external music placeholder</title>";
    for(const pattern of ["https://embed.music.apple.com/**","https://open.spotify.com/**"]){
      await context.route(pattern,r=>r.fulfill({status:200,contentType:"text/html",body:placeholder}));
    }
  }
  // Failure evidence only: do not substitute audio, synthesize activation or retry.
  async function watchAudioActivation(page){
    await page.addInitScript(()=>{
      const events=[];
      window.__omjnQaActivationEvents=events;
      function record(kind,context,extra={}){
        try{
          events.push({kind,ms:Math.round(performance.now()),visibility:document.visibilityState,
            focused:document.hasFocus(),active:navigator.userActivation?.isActive??null,
            hasBeenActive:navigator.userActivation?.hasBeenActive??null,
            state:context?.state??null,currentTime:context?.currentTime??null,...extra});
          if(events.length>64)events.shift();
        }catch(_){}
      }
      document.addEventListener("click",event=>{
        if(event.target instanceof Element && event.target.closest("#sbEnableBtn")){
          record("enable-click",null,{trusted:event.isTrusted});
        }
      },true);
      const proto=(window.AudioContext||window.webkitAudioContext)?.prototype;
      const descriptor=proto&&Object.getOwnPropertyDescriptor(proto,"resume");
      if(typeof descriptor?.value!=="function"){record("resume-probe-unavailable");return;}
      const nativeResume=descriptor.value,observed=new WeakSet();
      try{
        Object.defineProperty(proto,"resume",{...descriptor,value:function(...args){
          const context=this;
          try{
            if(!observed.has(context)){
              observed.add(context);
              context.addEventListener("statechange",()=>record("statechange",context));
            }
          }catch(_){}
          record("resume-call",context);
          let result;
          try{result=Reflect.apply(nativeResume,context,args);}
          catch(error){record("resume-throw",context,{errorName:error?.name});throw error;}
          // Observe settlement; preserve the exact original native promise.
          try{result.then(()=>record("resume-resolved",context),
            error=>record("resume-rejected",context,{errorName:error?.name}));}catch(_){}
          return result;
        }});
        record("resume-probe-installed");
      }catch(_){record("resume-probe-unavailable");}
    });
  }
  async function settingsWithActivationEvidence(page,testInfo){
    let passed=false;
    try{await settings(page);passed=true;}
    finally{
      try{
        const evidence=await page.evaluate(()=>{
          const overlay=document.getElementById("sbEnable");
          return {events:window.__omjnQaActivationEvents||[],
            overlayAriaHidden:overlay?.getAttribute("aria-hidden")??null,
            overlayDisplay:overlay?getComputedStyle(overlay).display:null};
        });
        const body=JSON.stringify({settingsOpened:passed,...evidence},null,2);
        await testInfo.attach("qa-audio-activation",{body,contentType:"application/json"});
        if(!passed)console.log("QA audio activation evidence: "+body);
      }catch(_){/* Diagnostics must never replace the original test result. */}
    }
  }
  async function settings(page){await require("./omjn-test-helpers").openSoundboardSettings(page);}
  async function check(page,expected){
    await expect.poll(async()=>{await page.locator("#sbCheckOffline").click();await expect(page.locator("#sbCheckOffline")).toBeEnabled();return page.locator("#sbOfflineStatus").textContent();}).toContain(expected);
  }
  async function play(page,n){
    const pad=page.locator(".sbPad").filter({hasText:"QA tone"}).first();
    await pad.click();
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.ends)).toBe(n);
    await expect(pad).toHaveAttribute("aria-pressed","false");
  }
  async function inventory(page,expected){
    await page.locator("#sbCacheInventory").click();await expect(page.locator("#sbCacheInventory")).toBeEnabled();
    await expect(page.locator("#sbCacheInventoryStatus")).toContainText(expected);
  }
  test("verified cached audio actually plays offline; revision changes, failed replacement and quota retain earlier bytes",async({page})=>{
    test.setTimeout(90000);
    await watchAudio(page);
    let version="v1",mode="ok",requests=0;
    await page.route("**/soundboard_manifest.json",r=>mode==="offline"?r.abort():r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-tone.wav",mimeType:"audio/wav",modifiedTime:version}]}]}}));
    await page.route("**/qa-tone.wav",r=>{requests++;return mode==="offline"||mode==="fail"?r.abort():r.fulfill({contentType:"audio/wav",body:tone(version==="v1"?12000:3000)});});
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settings(page);await check(page,"Verified playable cache: 1/1");
    await inventory(page,"Scoped records: 1");
    const count=requests;mode="offline";await page.reload();
    await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settings(page);await page.locator("#sbSettingsClose").click();
    await play(page,1);
    expect(requests).toBe(count);
    const peak=await page.evaluate(()=>window.__audioProbe.peaks[0]);expect(peak).toBeGreaterThan(0.2);

    // Same positional ID and URL, new revision; network failure must not
    // play the old buffer or remove its persistent record.
    version="v2";mode="fail";await page.reload();await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settings(page);await check(page,"Verified playable cache: 0/1");await inventory(page,"Retained noncurrent keys: 1");
    await page.locator("#sbSettingsClose").click();
    await page.locator(".sbPad").filter({hasText:"QA tone"}).first().click();
    await expect(page.locator("#sbStatus")).toContainText("Could not play");
    expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(0);

    // Inject a quota exception on the actual persistent put. Valid
    // downloaded audio is still usable in memory, not reported on disk.
    mode="ok";
    await page.evaluate(()=>{
      const original=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(record,...rest){
        if(String(record?.id||"").startsWith(OMJN.scopedKey("soundboard.audio.v2.")))throw new DOMException("Injected audio quota failure","QuotaExceededError");
        return original.call(this,record,...rest);
      };
      window.__restorePut=()=>{IDBObjectStore.prototype.put=original;};
    });
    await play(page,1);expect(await page.evaluate(()=>window.__audioProbe.peaks[0])).toBeLessThan(0.15);
    await settings(page);await check(page,"Verified playable cache: 0/1");await inventory(page,"Cache write failures this session: 1 (QuotaExceededError)");
    await expect(page.locator("#sbCacheInventoryStatus")).toContainText("Scoped records: 1");
    await page.evaluate(()=>window.__restorePut());
    await page.reload();await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settings(page);await check(page,"Verified playable cache: 1/1");await inventory(page,"Scoped records: 2");
    await expect(page.locator("#sbCacheInventoryStatus")).toContainText("Retained noncurrent keys: 1");
  });
  test("same-tab Drive refresh invalidates a decoded buffer when file revision changes",async({page})=>{
    await watchAudio(page);
    let version="v1",requests=0;
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({json:{files:[{id:"qa-drive-tone",name:"QA tone.wav",mimeType:"audio/wav",modifiedTime:version}]}}));
    await page.route("https://www.googleapis.com/drive/v3/files/qa-drive-tone?*",r=>{requests++;return r.fulfill({contentType:"audio/wav",body:tone(version==="v1"?12000:3000)});});
    await page.goto("soundboard.html");await settings(page);
    await page.locator("#sbApiKey").fill("qa-test-key");
    await page.locator("#sbFolder").fill("qa-test-folder");
    await page.locator("#sbRefresh").click();await expect(page.locator("#sbPads")).toContainText("QA tone");
    await check(page,"Verified playable cache: 1/1");
    await page.locator("#sbSettingsClose").click();await play(page,1);
    const count=requests;
    version="v2";await settings(page);await page.locator("#sbRefresh").click();
    await expect.poll(()=>requests).toBeGreaterThan(count);
    await check(page,"Verified playable cache: 1/1");await inventory(page,"Scoped records: 2");
    await page.locator("#sbSettingsClose").click();await play(page,2);
    const peaks=await page.evaluate(()=>window.__audioProbe.peaks);
    expect(peaks[0]).toBeGreaterThan(0.2);expect(peaks[1]).toBeLessThan(0.15);
  });
  test("Stop All cancels pending audio even when a shared preload completes later",async({page})=>{
    await watchAudio(page);
    let release,requests=0;
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-tone.wav",mimeType:"audio/wav",modifiedTime:"pending-v1"}]}]}}));
    await page.route("**/qa-tone.wav",async r=>{requests++;await gate;await r.fulfill({contentType:"audio/wav",body:tone()});});
    try{
      await page.goto("soundboard.html");
      await expect(page.locator("#sbPads")).toContainText("QA tone");
      await expect.poll(()=>requests).toBe(1);
      await settings(page);await page.locator("#sbSettingsClose").click();
      await page.locator(".sbPad").filter({hasText:"QA tone"}).first().click();
      await page.locator("#sbStopAll").click();
      await page.locator("#sbStopAll").click();
      release();
      await settings(page);await check(page,"Verified playable cache: 1/1");await inventory(page,"Active audio nodes: 0");
      expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(0);
      await page.locator("#sbSettingsClose").click();
      await play(page,1);
      expect(requests).toBe(1);
    }finally{release();}
  });
  test("Stop All aborts a play-only download and the next explicit play starts normally",async({page})=>{
    await watchAudio(page);
    await page.addInitScript(()=>{
      const original=window.fetch;
      window.__qaPlayAborts=0;
      window.fetch=function(input,init){
        if(String(input).includes("/qa-play-only?")&&init?.signal) {
          init.signal.addEventListener("abort",()=>window.__qaPlayAborts++,{once:true});
        }
        return original.call(this,input,init);
      };
    });
    let requests=0,release;
    const gate=new Promise(resolve=>{release=resolve;});
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({json:{files:[{id:"qa-play-only",name:"QA tone.wav",mimeType:"audio/wav",modifiedTime:"v1"}]}}));
    await page.route("https://www.googleapis.com/drive/v3/files/qa-play-only?*",async r=>{
      if(++requests===1){await gate;try{await r.fulfill({contentType:"audio/wav",body:tone()});}catch(_){}}
      else await r.fulfill({contentType:"audio/wav",body:tone()});
    });
    try{
      await page.goto("soundboard.html");await settings(page);
      await page.locator("#sbPreload").uncheck();
      await page.locator("#sbApiKey").fill("qa-test-key");await page.locator("#sbFolder").fill("qa-test-folder");
      await page.locator("#sbRefresh").click();await expect(page.locator("#sbPads")).toContainText("QA tone");
      await page.locator("#sbSettingsClose").click();
      const pad=page.locator(".sbPad").filter({hasText:"QA tone"}).first();
      await pad.click();await expect.poll(()=>requests).toBe(1);
      await page.locator("#sbStopAll").click();
      await expect.poll(()=>page.evaluate(()=>window.__qaPlayAborts)).toBe(1);
      await expect(pad).toHaveAttribute("aria-pressed","false");
      expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(0);
      release();
      await play(page,1);
      expect(requests).toBe(2);
      expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(1);
      await settings(page);await inventory(page,"Active audio nodes: 0");
    }finally{release();}
  });
  test("Drive pagination deduplicates IDs and retains the previous complete catalog on a repeated token",async({page})=>{
    const calls=[];
    let bad=false;
    const file=(id,name)=>({id,name,mimeType:"audio/wav",modifiedTime:"v1"});
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>{
      const url=new URL(r.request().url()),token=url.searchParams.get("pageToken");
      calls.push(token);
      if(!token)return r.fulfill({json:{files:[file("qa-a","Alpha.wav")],nextPageToken:"page-2"}});
      return r.fulfill({json:{files:[file("qa-a","Alpha.wav"),file("qa-b","Beta.wav")],...(bad?{nextPageToken:"page-2"}:{})}});
    });
    await page.goto("soundboard.html");await settings(page);
    await page.locator("#sbPreload").uncheck();
    await page.locator("#sbApiKey").fill("qa-test-key");await page.locator("#sbFolder").fill("qa-test-folder");
    await page.locator("#sbRefresh").click();
    await expect(page.locator("#sbStatus")).toContainText("Loaded 2 sound(s)");
    await expect(page.locator(".sbPad")).toHaveCount(2);
    expect(calls.slice(-2)).toEqual([null,"page-2"]);
    bad=true;await page.locator("#sbRefresh").click();
    await expect(page.locator("#sbStatus")).toContainText("retained current catalog");
    await expect(page.locator(".sbPad")).toHaveCount(2);
  });
  test("large Drive catalog mounts bounded pages and searches all sounds with cross-page keyboard selection",async({page})=>{
    const files=Array.from({length:451},(_,i)=>({id:"qa-page-"+i,name:"QA Pad "+String(i).padStart(3,"0")+".wav",mimeType:"audio/wav",modifiedTime:"v1"}));
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({json:{files}}));
    await page.goto("soundboard.html");await settings(page);
    await page.locator("#sbPreload").uncheck();
    await page.locator("#sbApiKey").fill("qa-test-key");await page.locator("#sbFolder").fill("qa-test-folder");
    await page.locator("#sbRefresh").click();
    await expect(page.locator("#sbStatus")).toContainText("Loaded 451 sound(s)");
    await page.locator("#sbSettingsClose").click();
    await expect(page.locator(".sbPad")).toHaveCount(200);
    await expect(page.locator("#sbPadPageLabel")).toHaveText("Showing 1–200 of 451");
    await page.locator("#sbPadPageNext").click();
    await expect(page.locator("#sbPadPageLabel")).toHaveText("Showing 201–400 of 451");
    await expect(page.locator(".sbPad")).toHaveCount(200);
    await page.locator("#sbPadPageNext").click();
    await expect(page.locator(".sbPad")).toHaveCount(51);
    await expect(page.locator("#sbPadPageNext")).toBeDisabled();
    await page.locator("#sbPadPagePrev").click();
    await expect(page.locator(".sbPad")).toHaveCount(200);
    const search=page.locator("#sbSearch");
    await search.fill("QA Pad");
    await expect(page.locator("#sbPadPageLabel")).toHaveText("Showing 1–200 of 451");
    await page.locator("#sbPadPageNext").click();
    await expect(page.locator(".sbPadWrap.selected .sbPad")).toContainText("QA Pad 200");
    await search.focus();await search.press("ArrowUp");
    await expect(page.locator(".sbPadWrap.selected .sbPad")).toContainText("QA Pad 199");
    await search.press("ArrowDown");
    await expect(page.locator(".sbPadWrap.selected .sbPad")).toContainText("QA Pad 200");
    await search.fill("QA Pad 450");
    // Preserve existing fuzzy-match semantics: exact match must rank first,
    // but other partial matches may still be present.
    await expect(page.locator(".sbPad").first()).toContainText("QA Pad 450");
    expect(await page.locator(".sbPad").count()).toBeLessThanOrEqual(200);
  });
  test("legacy Drive audio remains unverified and is replaced only by a successful download",async({page})=>{
    await watchAudio(page);
    let offline=true,requests=0;
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({json:{files:[{id:"qa-legacy",name:"QA tone.wav",mimeType:"audio/wav",modifiedTime:"v1"}]}}));
    await page.route("https://www.googleapis.com/drive/v3/files/qa-legacy?*",r=>{requests++;return offline?r.abort():r.fulfill({contentType:"audio/wav",body:tone(3000)});});
    await page.goto("soundboard.html");await settings(page);
    await page.locator("#sbPreload").uncheck();
    await page.locator("#sbApiKey").fill("qa-test-key");await page.locator("#sbFolder").fill("qa-test-folder");
    await page.locator("#sbRefresh").click();await expect(page.locator("#sbPads")).toContainText("QA tone");
    await page.evaluate(async bytes=>{
      const db=await new Promise((resolve,reject)=>{const req=indexedDB.open("omjn_soundboard",1);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains("files"))req.result.createObjectStore("files",{keyPath:"id"});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);});
      await new Promise((resolve,reject)=>{const tx=db.transaction("files","readwrite");tx.objectStore("files").put({id:"qa-legacy",modifiedTime:"v1",blob:new Blob([new Uint8Array(bytes)],{type:"audio/wav"})});tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);});db.close();
    },Array.from(tone()));
    await page.locator("#sbSettingsClose").click();await play(page,1);
    await expect(page.locator("#sbStatus")).toContainText("Legacy unverified audio fallback");
    await settings(page);await check(page,"Verified playable cache: 0/1");await inventory(page,"Scoped records: 0");
    offline=false;await page.locator("#sbSettingsClose").click();await play(page,2);
    expect(requests).toBe(2);
    const peaks=await page.evaluate(()=>window.__audioProbe.peaks);
    expect(peaks[0]).toBeGreaterThan(0.2);expect(peaks[1]).toBeLessThan(0.15);
    await settings(page);await check(page,"Verified playable cache: 1/1");await inventory(page,"Scoped records: 1");
  });
  test("intentional layering has a bounded active-source count and Stop All releases every node",async({page,context},testInfo)=>{
    await isolateLocalAudioMusicProviders(context);
    await watchAudioActivation(page);
    await watchAudio(page);
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-long.wav",mimeType:"audio/wav",modifiedTime:"layer-limit-v1"}]}]}}));
    await page.route("**/qa-long.wav",r=>r.fulfill({contentType:"audio/wav",body:tone(200,80000)}));
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settingsWithActivationEvidence(page,testInfo);await check(page,"Verified playable cache: 1/1");
    await page.locator("#sbStopFade").selectOption("0");await page.locator("#sbSettingsClose").click();
    await page.locator("#sbRepeatClickLayerToggle").check();
    const pad=page.locator(".sbPad").filter({hasText:"QA tone"}).first();
    await pad.click();
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.starts)).toBe(1);
    await pad.evaluate(el=>{for(let i=0;i<32;i++)el.click();});
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.starts)).toBe(32);
    await expect(page.locator("#sbStatus")).toContainText("Active audio resource limit reached");
    await page.locator("#sbStopAll").click();
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.ends)).toBe(32);
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.disconnects)).toBe(32);
    await settingsWithActivationEvidence(page,testInfo);await inventory(page,"Active audio nodes: 0");
  });
  test("A1-M workspace preset and theme changes never restart or stop active local audio",async({page,context},testInfo)=>{
    test.setTimeout(60000); // new two-window native audio/appearance fixture only
    await isolateLocalAudioMusicProviders(context);await watchAudioActivation(page);await watchAudio(page);
    const operator=await context.newPage();
    try{
      await operator.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
      await operator.route("https://**/*",r=>r.abort());await operator.goto("operator.html");
      await expect(operator.locator("body")).toHaveAttribute("data-operator-ownership","active");
      await addPerformerFromFirstOpenSlot(operator,"Workspace audio fixture");
      const prior=await operator.evaluate(()=>["showState.v1","showState.lastGood.v1","operator.history.v1","operator.history.commit.v1"].map(k=>localStorage.getItem(OMJN.scopedKey(k))));
      await operator.locator("#btnSettings").click();await operator.getByRole("tab",{name:"Workspace",exact:true}).click();
      await operator.locator("#workspacePresetName").fill("Audio-safe workspace");await operator.locator("#btnWorkspaceSavePreset").click();
      await expect(operator.locator("#workspaceLayoutStatus")).toContainText("Named workspace saved");
      await operator.locator("#btnCloseSettings").click();
      await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-workspace-long.wav",mimeType:"audio/wav",modifiedTime:"workspace-v1"}]}]}}));
      await page.route("**/qa-workspace-long.wav",r=>r.fulfill({contentType:"audio/wav",body:tone(200,240000)}));
      await page.goto("soundboard.html");await page.bringToFront();
      await expect(page.locator("#sbPads")).toContainText("QA tone");
      await settingsWithActivationEvidence(page,testInfo);await check(page,"Verified playable cache: 1/1");await page.locator("#sbSettingsClose").click();
      await page.locator(".sbPad").filter({hasText:"QA tone"}).first().click();
      await expect.poll(()=>page.evaluate(()=>window.__audioProbe.starts)).toBe(1);
      await operator.bringToFront();await operator.locator("#btnSettings").click();
      await operator.getByRole("tab",{name:"Workspace",exact:true}).click();
      await operator.locator("#workspaceDensity").selectOption("compact");
      await expect(operator.locator("body")).toHaveAttribute("data-workspace-density","compact");
      await operator.locator("#btnWorkspaceLoadPreset").click();
      await expect(operator.locator("#workspacePresetThemeStatus")).toContainText("shared theme saved separately");
      await operator.getByRole("tab",{name:"Advanced",exact:true}).click();await operator.locator("#workspaceTheme").selectOption("light");
      await operator.locator("#btnCloseSettings").click();
      await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
      expect(await page.evaluate(()=>({starts:window.__audioProbe.starts,ends:window.__audioProbe.ends}))).toEqual({starts:1,ends:0});
      expect(await operator.evaluate(()=>["showState.v1","showState.lastGood.v1","operator.history.v1","operator.history.commit.v1"].map(k=>localStorage.getItem(OMJN.scopedKey(k))))).toEqual(prior);
      await page.bringToFront();await page.locator("#sbStopAll").click();
      await expect.poll(()=>page.evaluate(()=>window.__audioProbe.ends)).toBe(1);
      await expect.poll(()=>page.evaluate(()=>window.__audioProbe.disconnects)).toBe(1);
      expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(1);
    }finally{await operator.close();}
  });
  test("repeated real Web Audio playback releases source nodes and retains one decoded cache entry",async({page},testInfo)=>{
    test.setTimeout(120000);
    await isolateLocalAudioMusicProviders(page.context());
    await watchAudioActivation(page);
    await watchAudio(page);
    let downloads=0;
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-tone.wav",mimeType:"audio/wav",modifiedTime:"soak-v1"}]}]}}));
    await page.route("**/qa-tone.wav",r=>{downloads++;return r.fulfill({contentType:"audio/wav",body:tone()});});
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settingsWithActivationEvidence(page,testInfo);await check(page,"Verified playable cache: 1/1");await page.locator("#sbSettingsClose").click();
    const initial=downloads;
    const cycles=Number(process.env.OMJN_AUDIO_SOAK_CYCLES||24);
    test.setTimeout(Math.max(120000,cycles*2500));
    for(let i=1;i<=cycles;i++)await play(page,i);
    const probe=await page.evaluate(()=>window.__audioProbe);
    expect(probe.starts).toBe(cycles);expect(probe.ends).toBe(cycles);expect(probe.disconnects).toBe(cycles);
    expect(downloads).toBe(initial);
    await settings(page);await inventory(page,"Decoded cache: 1 buffers");await expect(page.locator("#sbCacheInventoryStatus")).toContainText("Active audio nodes: 0");
  });
  test("manual default, explicit learning, frozen and missing pins never fall through; preferences survive catalog changes",async({page})=>{
    let files=[{id:"qa-a",name:"Alpha.wav",mimeType:"audio/wav",modifiedTime:"v1"},{id:"qa-b",name:"Beta.wav",mimeType:"audio/wav",modifiedTime:"v1"}];
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({json:{files}}));
    await page.goto("soundboard.html");await settings(page);
    await page.locator("#sbPreload").uncheck();await page.locator("#sbApiKey").fill("qa-test-key");await page.locator("#sbFolder").fill("qa-test-folder");
    await page.locator("#sbRefresh").click();await expect(page.locator("#sbStatus")).toContainText("Loaded 2 sound(s)");
    await expect(page.locator("#sbLearnedHotkeys")).not.toBeChecked();
    await page.locator("#sbSettingsClose").click();await expect(page.locator(".sbHotkey")).toHaveCount(0);
    const alpha=page.locator('.sbPadWrap').filter({has:page.locator('.sbPad[data-sound-id="qa-a"]')});
    const beta=page.locator('.sbPadWrap').filter({has:page.locator('.sbPad[data-sound-id="qa-b"]')});
    await alpha.locator(".sbPinSelect").selectOption("1");await expect(alpha.locator(".sbHotkey")).toHaveText("1");
    await beta.locator(".sbPinSelect").selectOption("1");await expect(beta.locator(".sbPinSelect")).toHaveValue("");
    await alpha.locator(".sbFavMini").click();
    await settings(page);await page.locator("#sbLearnedHotkeys").check();await page.locator("#sbFreezeHotkeys").check();
    await page.locator("#sbSettingsClose").click();await expect(beta.locator(".sbHotkey")).toHaveText("2");
    files=[{id:"qa-c",name:"Charlie.wav",mimeType:"audio/wav",modifiedTime:"v1"}];
    await settings(page);await page.locator("#sbRefresh").click();await expect(page.locator("#sbStatus")).toContainText("Loaded 1 sound(s)");
    await expect(page.locator("#sbHotkeyStatus")).toContainText("Reserved unavailable keys:");
    await expect(page.locator("#sbReleaseMissingPins")).toBeEnabled();
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    const prefs=await page.evaluate(()=>["soundboard.pins.v1","soundboard.hotkeysSnapshot.v1","soundboard.favs.v1"].map(k=>JSON.parse(localStorage.getItem(OMJN.scopedKey(k)))));
    expect(prefs[0]["1"]).toBe("qa-a");expect(prefs[1]["2"]).toBe("qa-b");expect(prefs[2]).toContain("qa-a");
    files=[{id:"qa-a",name:"Alpha.wav",mimeType:"audio/wav",modifiedTime:"v2"},{id:"qa-b",name:"Beta.wav",mimeType:"audio/wav",modifiedTime:"v2"}];
    await page.locator("#sbRefresh").click();await expect(page.locator("#sbStatus")).toContainText("Loaded 2 sound(s)");
    await expect(alpha.locator(".sbHotkey")).toHaveText("1");await expect(beta.locator(".sbHotkey")).toHaveText("2");
  });
  test("cached and partial catalogs preserve absent favorites, recents and frozen snapshots",async({page})=>{
    await page.addInitScript(()=>{
      const put=(k,v)=>localStorage.setItem("omjn.test."+k,JSON.stringify(v));
      put("soundboard.favs.v1",["qa-missing"]);put("soundboard.recents.v1",["qa-missing"]);
      put("soundboard.pins.v1",{"1":"qa-missing"});put("soundboard.hotkeysSnapshot.v1",{"2":"qa-frozen"});
      localStorage.setItem("omjn.test.soundboard.freezeHotkeys.v1","1");
      put("soundboard.driveCfg.v1",{apiKey:"qa-test-key",folder:"qa-test-folder",preload:false});
      put("soundboard.catalog.v1.drive:qa-test-folder",{version:1,source:"drive:qa-test-folder",categories:[{id:"general",label:"General",sounds:[{id:"qa-cached",name:"Cached.wav",sourceKey:"drive:qa-cached",modifiedTime:"v1"}]}]});
    });
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"Local",sounds:[{name:"Local",url:"./local.wav"}]}]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>r.fulfill({status:403,body:"denied"}));
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("Cached");
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    await settings(page);await expect(page.locator("#sbHotkeyStatus")).toContainText("Reserved unavailable keys:");
    const prefs=await page.evaluate(()=>["soundboard.favs.v1","soundboard.recents.v1","soundboard.hotkeysSnapshot.v1"].map(k=>JSON.parse(localStorage.getItem(OMJN.scopedKey(k)))));
    expect(prefs).toEqual([["qa-missing"],["qa-missing"],{"2":"qa-frozen"}]);
  });
  test("per-pad stop cancels pending play without destroying shared preload and next deliberate play works",async({page})=>{
    await watchAudio(page);let release,requests=0;const gate=new Promise(resolve=>{release=resolve;});
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-pad-pending.wav",modifiedTime:"v1"}]}]}}));
    await page.route("**/qa-pad-pending.wav",async r=>{requests++;await gate;await r.fulfill({contentType:"audio/wav",body:tone()});});
    try{
      await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("QA tone");await expect.poll(()=>requests).toBe(1);
      await settings(page);await page.locator("#sbSettingsClose").click();
      const wrap=page.locator(".sbPadWrap").filter({hasText:"QA tone"});
      await wrap.locator(".sbPad").click();await wrap.getByRole("button",{name:"Stop",exact:true}).click();
      release();await settings(page);await check(page,"Verified playable cache: 1/1");await inventory(page,"Canceled requests: 1");
      expect(await page.evaluate(()=>window.__audioProbe.starts)).toBe(0);
      await page.locator("#sbSettingsClose").click();await play(page,1);expect(requests).toBe(1);
    }finally{release();}
  });
  test("visible Stop All bypasses individual fade and preserves explicit external uncertainty",async({page})=>{
    await watchAudio(page);
    await page.addInitScript(()=>{
      const original=AudioBufferSourceNode.prototype.stop;
      window.__qaStops=[];
      AudioBufferSourceNode.prototype.stop=function(when){if(this.buffer)window.__qaStops.push(when);return original.call(this,when);};
    });
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"QA",sounds:[{name:"QA tone",url:"./qa-stop.wav",modifiedTime:"v1"}]}]}}));
    await page.route("**/qa-stop.wav",r=>r.fulfill({contentType:"audio/wav",body:tone(300,80000)}));
    await page.route("https://embed.music.apple.com/**",r=>r.fulfill({body:"QA embedded player"}));
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("QA tone");
    await settings(page);await check(page,"Verified playable cache: 1/1");
    await page.locator("#sbStopFade").selectOption("1000");await page.locator("#sbSettingsClose").click();
    await page.locator(".sbPad").filter({hasText:"QA tone"}).click();
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.starts)).toBe(1);
    await page.locator("#sbStopAll").click();
    await expect.poll(()=>page.evaluate(()=>window.__qaStops.at(-1))).toBe(0);
    await expect.poll(()=>page.evaluate(()=>window.__audioProbe.ends)).toBe(1);
    await expect(page.locator("#sbExternalStopStatus")).toContainText("unconfirmed");
    await settings(page);await inventory(page,"Active audio nodes: 0");await expect(page.locator("#sbExternalStopStatus")).not.toHaveAttribute("hidden","");
  });
  test("same-folder credential change fences stale refresh and retains existing cache preferences",async({page})=>{
    let release,oldRequests=0;const gate=new Promise(resolve=>{release=resolve;});
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",async r=>{
      const key=new URL(r.request().url()).searchParams.get("key");
      if(key==="qa-old-key"){oldRequests++;await gate;try{await r.fulfill({json:{files:[{id:"qa-old",name:"Old.wav",mimeType:"audio/wav",modifiedTime:"v1"}]}});}catch(_){}}
      else await r.fulfill({json:{files:[{id:"qa-new",name:"New.wav",mimeType:"audio/wav",modifiedTime:"v1"}]}});
    });
    try{
      await page.goto("soundboard.html");await settings(page);await page.locator("#sbPreload").uncheck();
      await page.locator("#sbApiKey").fill("qa-old-key");await page.locator("#sbFolder").fill("qa-test-folder");
      await page.locator("#sbRefresh").click();await expect.poll(()=>oldRequests).toBe(1);
      await page.locator("#sbApiKey").fill("qa-new-key");await page.locator("#sbRefresh").click();
      await expect(page.locator("#sbPads")).toContainText("New");release();
      await inventory(page,"Superseded Drive refreshes: 1");
      await expect(page.locator("#sbPads")).not.toContainText("Old");
      const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(OMJN.scopedKey("soundboard.catalog.v1.drive:qa-test-folder"))));
      expect(saved.categories[0].sounds[0].id).toBe("qa-new");expect(JSON.stringify(saved)).not.toContain("qa-old-key");
    }finally{release();}
  });

  test("local positional bindings remain reserved after reordering and legacy ambiguity survives reload",async({page,context},testInfo)=>{
    await isolateLocalAudioMusicProviders(context);
    await watchAudioActivation(page);
    let reversed=false;
    await page.addInitScript(()=>{
      const p="omjn.test.soundboard.";
      if(localStorage.getItem(p+"pins.v1")===null){
        localStorage.setItem(p+"pins.v1",JSON.stringify({"1":"local_0_0"}));
        localStorage.setItem(p+"hotkeyMode.v1","manual");
        localStorage.setItem(p+"driveCfg.v1",JSON.stringify({preload:false}));
      }
    });
    const alpha={name:"Alpha",url:"./qa-alpha.wav"},beta={name:"Beta",url:"./qa-beta.wav"};
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[{label:"Local",sounds:reversed?[beta,alpha]:[alpha,beta]}]}}));
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("Alpha");
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    await page.reload();await expect(page.locator("#sbPads")).toContainText("Alpha");
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    await settingsWithActivationEvidence(page,testInfo);await expect(page.locator("#sbHotkeyStatus")).toContainText("Reserved unavailable keys: 1");
    await page.locator("#sbSettingsClose").click();
    const a=page.locator(".sbPadWrap").filter({hasText:"Alpha"});
    await a.locator(".sbPinSelect").selectOption("1");
    await expect(a.locator(".sbHotkey")).toHaveText("1");
    reversed=true;await page.reload();await expect(page.locator("#sbPads")).toContainText("Beta");
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    await settingsWithActivationEvidence(page,testInfo);await expect(page.locator("#sbHotkeyStatus")).toContainText("Reserved unavailable keys: 1");
    const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem(OMJN.scopedKey("soundboard.pins.v1"))));
    expect(saved["1"]).toBe("local_0_0");
  });
  test("incomplete Drive subfolder listing does not rewrite frozen assignment snapshot or absent preferences",async({page})=>{
    await page.addInitScript(()=>{
      const p="omjn.test.soundboard.";
      localStorage.setItem(p+"hotkeysSnapshot.v1",JSON.stringify({"2":"qa-frozen"}));
      localStorage.setItem(p+"freezeHotkeys.v1","1");
      localStorage.setItem(p+"favs.v1",JSON.stringify(["qa-frozen"]));
      localStorage.setItem(p+"driveCfg.v1",JSON.stringify({apiKey:"qa-test-key",folder:"qa-test-folder",preload:false}));
    });
    await page.route("**/soundboard_manifest.json",r=>r.fulfill({json:{categories:[]}}));
    await page.route("https://www.googleapis.com/drive/v3/files?*",r=>{
      const query=new URL(r.request().url()).searchParams.get("q");
      return query.includes("'qa-subfolder'")?r.fulfill({status:403,body:"denied"}):r.fulfill({json:{files:[{id:"qa-subfolder",name:"Denied folder",mimeType:"application/vnd.google-apps.folder"},{id:"qa-other",name:"Other.wav",mimeType:"audio/wav",modifiedTime:"v1"}]}});
    });
    await page.goto("soundboard.html");await expect(page.locator("#sbPads")).toContainText("Other");
    await expect(page.locator(".sbHotkey")).toHaveCount(0);
    // Startup catalog status is transient; enabling audio legitimately replaces it.
    await expect(page.locator("#sbStatus")).toContainText("Partial Drive listing");
    await settings(page);
    await check(page,"Catalog: partial Drive");
    await expect(page.locator("#sbHotkeyStatus")).toContainText("Reserved unavailable keys: 2");
    const saved=await page.evaluate(()=>["hotkeysSnapshot.v1","favs.v1","catalog.v1.drive:qa-test-folder"].map(k=>localStorage.getItem(OMJN.scopedKey("soundboard."+k))));
    expect(JSON.parse(saved[0])).toEqual({"2":"qa-frozen"});expect(JSON.parse(saved[1])).toEqual(["qa-frozen"]);expect(saved[2]).toBeNull();
  });

});
