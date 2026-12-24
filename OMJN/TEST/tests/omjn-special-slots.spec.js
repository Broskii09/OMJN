const { test, expect } = require("./omjn-browser-fixtures");
const {
  addAllStarJamAfterFirstOpenSlot,
  addAllStarJamAtQueueEnd,
  addGraphicAdAfterFirstOpenSlot,
  addHouseBandMember,
  addHouseBandSetAfterFirstOpenSlot,
  addIntermissionAfterFirstOpenSlot,
  addPerformerFromFirstOpenSlot,
  enableSponsorAdSlots,
  endCurrentToSplash,
  openViewerPage,
  seedCurrentTimerState,
  startNextPerformer,
  watchPageErrors,
} = require("./omjn-test-helpers");

test.describe("OMJN TEST special slots", () => {
  test("intermission can be added and started", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const viewer = await openViewerPage(context, pageErrors);

    await addIntermissionAfterFirstOpenSlot(page, "SMOKE BREAK", "SMOKE TEST INTERMISSION");

    await startNextPerformer(page);
    await expect(viewer.locator("#nowLabel")).toHaveText("INTERMISSION", { timeout: 10000 });
    await expect(viewer.locator("#nowName")).toContainText("SMOKE TEST INTERMISSION");
    expect(pageErrors).toEqual([]);
  });

  test("intermission ends cleanly back to splash", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const viewer = await openViewerPage(context, pageErrors);

    await addIntermissionAfterFirstOpenSlot(page, "END BREAK", "ENDING INTERMISSION");
    await startNextPerformer(page);
    await expect(viewer.locator("#nowLabel")).toHaveText("INTERMISSION", { timeout: 10000 });
    await expect(viewer.locator("#nowName")).toContainText("ENDING INTERMISSION");

    await endCurrentToSplash(page);

    await expect(viewer.locator("#root")).toHaveClass(/isSplash/, { timeout: 10000 });
    await expect(viewer.locator("#splashInfo")).toHaveAttribute("aria-hidden", "false");
    await expect(viewer.locator("#overlay")).toHaveAttribute("aria-hidden", "true");
    const completedSummary = page.locator("summary.queueDivider").filter({ hasText: "Completed / No Show / Deleted" });
    await expect(completedSummary).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test("ad slot can be started without breaking operator or viewer state", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await enableSponsorAdSlots(page);
    const viewer = await openViewerPage(context, pageErrors);

    await addGraphicAdAfterFirstOpenSlot(page, "Smoke Graphic Ad");
    await startNextPerformer(page);

    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    await expect(page.locator(".queueItem").filter({ hasText: "Smoke Graphic Ad" })).toBeVisible();
    await expect(viewer.locator("#root")).toHaveClass(/isLive/, { timeout: 10000 });
    await expect(viewer.locator("#root")).toHaveClass(/isAd/);
    await expect(viewer.locator("#adLayer")).toBeVisible();
    await expect(viewer.locator("#adImg")).toHaveAttribute("src", /data:image\/svg\+xml/);
    expect(pageErrors).toEqual([]);
  });

  test("special slots can be moved to a different open slot position", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await enableSponsorAdSlots(page);

    const intermissionRow = await addIntermissionAfterFirstOpenSlot(page, "MOVE BREAK", "MOVE TEST INTERMISSION");
    await intermissionRow.locator(".qActionDown").click();
    await expect(page.locator(".queueItem").filter({ hasText: "MOVE BREAK" })).toContainText("After #2");

    const adRow = await addGraphicAdAfterFirstOpenSlot(page, "Move Graphic Ad");
    await adRow.locator(".qActionDown").click();
    await expect(page.locator(".queueItem").filter({ hasText: "Move Graphic Ad" })).toContainText("After #2");

    await addHouseBandMember(page, "Move Guitarist", "guitar");
    const houseBandRow = await addHouseBandSetAfterFirstOpenSlot(page, "Move Guitarist");
    await houseBandRow.locator(".qActionDown").click();
    await expect(page.locator('.queueItem[data-slot-type="houseband"]').filter({ hasText: "Move Guitarist" })).toContainText("After #2");
    expect(pageErrors).toEqual([]);
  });

  test("special slots can still be drag-dropped within the active queue", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await enableSponsorAdSlots(page);

    const intermissionRow = await addIntermissionAfterFirstOpenSlot(page, "DRAG BREAK", "DRAG TEST INTERMISSION");
    const adRow = await addGraphicAdAfterFirstOpenSlot(page, "Drag Graphic Ad");

    await adRow.locator(".dragHandle").dragTo(intermissionRow);

    const activeRows = page.locator("#queue > .queueItem:not(.paperSlotEmpty)");
    await expect(activeRows.nth(0)).toContainText("Drag Graphic Ad");
    await expect(activeRows.nth(1)).toContainText("DRAG BREAK");
    expect(pageErrors).toEqual([]);
  });

  test("deleting a blank slot keeps a following special in the same visual queue position", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Anchor One");
    const secondPerformer = await addPerformerFromFirstOpenSlot(page, "Anchor Two");

    page.once("dialog", dialog => dialog.accept("3"));
    await secondPerformer.getByRole("button", { name: "Move #" }).click();

    const intermissionRow = await addIntermissionAfterFirstOpenSlot(page, "Anchor Break", "ANCHOR TEST INTERMISSION");
    await expect(intermissionRow).toContainText("After #2");

    let confirmMessage = "";
    page.once("dialog", dialog => {
      confirmMessage = dialog.message();
      dialog.accept();
    });
    await page.locator('.paperSlotEmpty[data-paper-slot="2"] .qActionDeleteBlank').click();

    expect(confirmMessage).toContain("Delete this blank slot?");
    const activeRows = page.locator("#queue > .queueItem");
    await expect(activeRows.nth(0)).toContainText("#1");
    await expect(activeRows.nth(0)).toContainText("Anchor One");
    await expect(activeRows.nth(1)).toContainText("ANCHOR BREAK");
    await expect(activeRows.nth(1)).toContainText("After #1");
    await expect(activeRows.nth(2)).toContainText("#2");
    await expect(activeRows.nth(2)).toContainText("Anchor Two");
    expect(pageErrors).toEqual([]);
  });

  test("edited ad can be sent live from the ad modal", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await enableSponsorAdSlots(page);
    const viewer = await openViewerPage(context, pageErrors);

    const adRow = await addGraphicAdAfterFirstOpenSlot(page, "Queued Edit Ad");
    await adRow.getByRole("button", { name: "Edit" }).click();
    await expect(page.locator("#adModal")).toBeVisible();
    await expect(page.locator("#btnAdLive")).toHaveText("Go Live");

    await page.locator("#adLabel").fill("Edited Live Ad");
    page.once("dialog",d=>d.accept());
    await page.locator("#btnAdLive").click();

    await expect(page.locator("#adModal")).toBeHidden();
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    await expect(page.locator(".queueItem").filter({ hasText: "Edited Live Ad" })).toContainText("LIVE");
    await expect(viewer.locator("#root")).toHaveClass(/isAd/, { timeout: 10000 });
    await expect(viewer.locator("#adLayer")).toBeVisible();
    await expect(viewer.locator("#adImg")).toHaveAttribute("src", /data:image\/svg\+xml/);
    expect(pageErrors).toEqual([]);
  });

  test("all star jam can be added after a blank slot, started, shown as untimed, and ended", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const viewer = await openViewerPage(context, pageErrors);

    const jamRow = await addAllStarJamAfterFirstOpenSlot(page, "Finale Jam", "Singer A, Guitar B");
    await expect(jamRow).toContainText("Untimed");

    await startNextPerformer(page);

    await expect(viewer.locator("#root")).toHaveClass(/isLive/, { timeout: 10000 });
    await expect(viewer.locator("#root")).toHaveClass(/isAllStarJam/);
    await expect(viewer.locator("#nowName")).toHaveText("ALL STAR JAM");
    await expect(viewer.locator("#nowLabel")).toContainText("Finale Jam");
    await expect(viewer.locator("#chipType")).toHaveText("UNTIMED");
    await expect(viewer.locator("#hbInstruments")).toContainText("Singer A");

    await seedCurrentTimerState(page, {
      baseDurationMs: 0,
      elapsedMs: 65000,
      running: false,
      phase: "PAUSED",
      reloadOperator: false,
    });

    await expect(viewer.locator("#timer")).toHaveText("1:05", { timeout: 10000 });
    await expect(viewer.locator("#progress")).toBeHidden();

    await endCurrentToSplash(page);

    await expect(viewer.locator("#root")).toHaveClass(/isSplash/, { timeout: 10000 });
    expect(pageErrors).toEqual([]);
  });

  test("all star jam can be added at the queue end from the last blank slot", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");

    const jamRow = await addAllStarJamAtQueueEnd(page, "Encore Jam");
    await expect(page.locator("#queue > .queueItem").last()).toContainText("All Star Jam");
    await expect(page.locator("#queue > .queueItem").last()).toContainText("Encore Jam");
    expect(pageErrors).toEqual([]);
  });

  test("all star jam keeps the mediaBox visible when link content is present", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const viewer = await openViewerPage(context, pageErrors);

    const jamRow = await addAllStarJamAfterFirstOpenSlot(page, "Media Finale");
    await jamRow.getByRole("button", { name: "Edit" }).click();
    const expander = jamRow.locator(".qExpander");
    await expect(expander).toBeVisible();
    await expander.locator(".field").filter({ hasText: "Donation / Link" }).locator("input").fill("https://example.com/jam");
    await expander.locator(".field").filter({ hasText: "Media Layout" }).locator("select").selectOption("NONE");
    await jamRow.locator(".qDeleteColumn.isEditing .qActionSave").click();

    await startNextPerformer(page);
    await expect(viewer.locator("#root")).toHaveClass(/isAllStarJam/, { timeout: 10000 });
    await expect(viewer.locator("#nowName")).toHaveText("ALL STAR JAM");
    await expect(viewer.locator("#chipType")).toHaveText("UNTIMED");

    await seedCurrentTimerState(page, {
      baseDurationMs: 0,
      elapsedMs: 35000,
      running: false,
      phase: "PAUSED",
      reloadOperator: false,
    });

    await expect(viewer.locator("#timer")).toHaveText("0:35", { timeout: 10000 });
    await expect(viewer.locator("#mediaBox")).toBeVisible();
    await expect(viewer.locator("#mediaImg")).toBeVisible();
    await expect(viewer.locator("#donationCard")).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
  test("insert special before/after toggle clearly marks selected position", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const performerRow = await addPerformerFromFirstOpenSlot(page, "Toggle Target");

    await performerRow.getByRole("button", { name: "Insert Special" }).click();
    const menu = performerRow.locator(".qSpecialMenu");
    await expect(menu).toBeVisible();

    const before = menu.getByRole("button", { name: "Before" });
    const after = menu.getByRole("button", { name: "After" });
    await expect(before).toHaveAttribute("aria-pressed", "false");
    await expect(after).toHaveAttribute("aria-pressed", "false");
    await expect(menu.locator(".qSpecialMenuHint")).toContainText("Choose Before or After");

    await before.click();
    await expect(before).toHaveAttribute("aria-pressed", "true");
    await expect(before).toHaveClass(/isActive/);
    await expect(after).toHaveAttribute("aria-pressed", "false");
    await expect(menu.locator(".qSpecialMenuHint")).toContainText("Insert before this row");

    await after.click();
    await expect(after).toHaveAttribute("aria-pressed", "true");
    await expect(after).toHaveClass(/isActive/);
    await expect(before).toHaveAttribute("aria-pressed", "false");
    await expect(menu.locator(".qSpecialMenuHint")).toContainText("Insert after this row");
    expect(pageErrors).toEqual([]);
  });

});


test.describe("OMJN Phase 3F Viewer media generation fencing",()=>{
  async function setup(page,video64){
    await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    const fixture=await page.evaluate(async video64=>{
      const s=OMJN.defaultState();s.showTitle="Viewer fencing fixture";s.operatorPrefs.enableSponsorAdSlots=true;
      const c=document.createElement("canvas");c.width=4;c.height=4;const x=c.getContext("2d");
      for(const [id,color] of [["qa-first","#ff0000"],["qa-second","#0000ff"]]){
        x.fillStyle=color;x.fillRect(0,0,4,4);await OMJN.putAsset(id,await new Promise(resolve=>c.toBlob(resolve,"image/png")));
      }
      const ad=(id)=>({id,displayName:id,slotTypeId:"ad_graphic",status:"QUEUED",ad:{kind:"graphic",source:"upload",assetId:id}});
      s.queue=[ad("qa-first"),ad("qa-second")];
      if(video64){
        await OMJN.putAsset("qa-clip",new Blob([Uint8Array.from(atob(video64),c=>c.charCodeAt(0))],{type:"video/webm"}));
        s.queue=[{id:"qa-clip",displayName:"Playable clip",slotTypeId:"ad_video",status:"QUEUED",ad:{kind:"video",source:"upload",assetId:"qa-clip",audioOn:false}}];
      }
      return s;
    },video64||null);
    page.once("dialog",d=>d.accept());
    await page.locator("#importFile").setInputFiles({name:"fixture.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(fixture))});
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().showTitle)).toBe(fixture.showTitle);
  }
  test("late uploaded ad lookup cannot overwrite the next advertisement",async({page,context})=>{
    await setup(page);const errors=[];const viewer=await openViewerPage(context,errors);
    await viewer.evaluate(()=>{
      const get=OMJN.getAsset;OMJN.getAsset=async id=>{
        const blob=await get(id);
        if(id==="qa-first")return new Promise(resolve=>{window.__releaseOldAd=()=>resolve(blob);});
        return blob;
      };
    });
    await startNextPerformer(page);await expect.poll(()=>viewer.evaluate(()=>typeof window.__releaseOldAd)).toBe("function");
    await endCurrentToSplash(page);await expect(viewer.locator("#adLayer")).toBeHidden();
    await startNextPerformer(page);
    await expect.poll(()=>viewer.locator("#adImg").evaluate(img=>img.complete&&img.naturalWidth===4)).toBe(true);
    const latest=await viewer.locator("#adImg").getAttribute("src");
    expect(latest).toMatch(/^blob:/);
    await viewer.evaluate(async()=>{window.__releaseOldAd();await new Promise(r=>setTimeout(r,0));});
    expect(await viewer.locator("#adImg").getAttribute("src")).toBe(latest);
    expect(await viewer.locator("#adImg").evaluate(img=>{const c=document.createElement("canvas");c.width=c.height=4;const x=c.getContext("2d");x.drawImage(img,0,0);return [...x.getImageData(0,0,1,1).data];})).toEqual([0,0,255,255]);
    await endCurrentToSplash(page);await expect(viewer.locator("#adLayer")).toBeHidden();expect(errors).toEqual([]);
  });
  test("unrelated canonical revisions do not reload or restart the currently playing video",async({page,context})=>{
    await setup(page,"GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAO3EU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggOh7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAn0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIDU+5lKdpll+cgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QF9eEA4JCwgSC6gSCagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIDU+5lKdpll9nyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAyLjAwMDAwMDAwMAAfQ7Z1QfjngQCjvoEAAIAQAwCdASogACAAAEcIhYWIhYSIAgICdaoD+AP6AghZDL0A/v1u8//jmTcwxP+Obf/xYTwOKMj/8VEAo5WBAGQAsQEAARAQABgAGFgv9AAIcACjlYEAyACxAQABEBAAGAAYWC/0AAhwAKOVgQEsALEBAAEQEAAYABhYL/QACHAAo5WBAZAAsQEAARAQABgAGFgv9AAIcACjlYEB9ACxAQABEBAAGAAYWC/0AAhwAKOVgQJYALEBAAEQEAAYABhYL/QACHAAo5WBArwAsQEAARAQFGAAYWC/0AAhwACjlYEDIACxAQABEBAAGAAYWC/0AAhwAKOVgQOEALEBAAEQEAAYABhYL/QACHAAo5WBA+gAsQEAARAQABgAGFgv9AAIcACjlYEETACxAQABEBAAGAAYWC/0AAhwAKOVgQSwALEBAAEQEAAYABhYL/QACHAAo5WBBRQAsQEAARAQABgAGFgv9AAIcACjlYEFeACxAQABEBAAGAAYWC/0AAhwAKOVgQXcALEBAAEQEAAYABhYL/QACHAAo5WBBkAAsQEAARAQABgAGFgv9AAIcACjlYEGpACxAQABEBAAGAAYWC/0AAhwAKOVgQcIALEBAAEQEBRgAGFgv9AAIcAAo5WBB2wAsQEAARAQABgAGFgv9AAIcAAcU7trkbuPs4EAt4r3gQHxggGj8IED");const errors=[];const viewer=await openViewerPage(context,errors);
    await viewer.evaluate(()=>{
      const get=OMJN.getAsset,play=HTMLMediaElement.prototype.play;
      window.__adReads=0;window.__adPlays=0;
      OMJN.getAsset=async id=>{if(id==="qa-clip")window.__adReads++;return get(id);};
      HTMLMediaElement.prototype.play=function(...args){if(this.id==="adVideo")window.__adPlays++;return play.apply(this,args);};
    });
    await startNextPerformer(page);
    await expect.poll(()=>viewer.locator("#adVideo").evaluate(el=>el.videoWidth)).toBe(32);
    const original=await viewer.locator("#adVideo").getAttribute("src");
    // Canonical publication is the same transport as a normal unrelated edit.
    const rev=await page.evaluate(()=>{const s=OMJN.loadState();s.showTitle="Unrelated revision";if(!OMJN.publish(s))throw Error("publish failed");return s.stateRevision;});
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().revision)).toBe(rev);
    expect(await viewer.locator("#adVideo").getAttribute("src")).toBe(original);
    expect(await viewer.evaluate(()=>[window.__adReads,window.__adPlays])).toEqual([1,1]);
    expect(errors).toEqual([]);
  });
});

test.describe("OMJN Phase 3F sponsor rendering generation",()=>{
  test("late sponsor upload cannot replace newer sponsor or reappear after disable",async({page,context})=>{
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await page.evaluate(async()=>{
      const c=document.createElement("canvas");c.width=c.height=4;const x=c.getContext("2d");
      for(const [id,color] of [["qa-sponsor-old","#ff0000"],["qa-sponsor-new","#0000ff"]]){
        x.fillStyle=color;x.fillRect(0,0,4,4);await OMJN.putAsset(id,await new Promise(r=>c.toBlob(r,"image/png")));
      }
    });
    const viewer=await context.newPage();await viewer.goto("viewer.html");
    await viewer.evaluate(()=>{
      const get=OMJN.getAsset;window.__sponsorReleases=[];
      OMJN.getAsset=async id=>{const blob=await get(id);if(id==="qa-sponsor-old")return new Promise(resolve=>window.__sponsorReleases.push(()=>resolve(blob)));return blob;};
    });
    const configure=(id,enabled)=>page.evaluate(({id,enabled})=>{
      const s=OMJN.loadState();Object.assign(s.viewerPrefs.sponsorBug,{enabled,showLiveOnly:false,sourceType:"upload",uploadAssetId:id,url:""});
      if(!OMJN.publish(s))throw Error("publish");
    },{id,enabled});
    await configure("qa-sponsor-old",true);await expect.poll(()=>viewer.evaluate(()=>window.__sponsorReleases.length)).toBe(1);
    await configure("qa-sponsor-new",true);await expect(viewer.locator("#sponsorLayer")).toBeVisible();
    await expect.poll(()=>viewer.locator("#sponsorImg").evaluate(img=>img.naturalWidth)).toBe(4);
    const latest=await viewer.locator("#sponsorImg").getAttribute("src");
    await viewer.evaluate(async()=>{window.__sponsorReleases[0]();await new Promise(r=>setTimeout(r,0));});
    expect(await viewer.locator("#sponsorImg").getAttribute("src")).toBe(latest);
    await configure("qa-sponsor-old",true);await expect.poll(()=>viewer.evaluate(()=>window.__sponsorReleases.length)).toBe(2);
    await configure("qa-sponsor-old",false);await expect(viewer.locator("#sponsorLayer")).toBeHidden();
    await viewer.evaluate(async()=>{window.__sponsorReleases[1]();await new Promise(r=>setTimeout(r,0));});
    await expect(viewer.locator("#sponsorLayer")).toBeHidden();
  });
});


test.describe("OMJN Phase 3F sponsor URL and layout continuity",()=>{
  test("layout-only sponsor update preserves decoded image; Crowd Prompt suppression can recover",async({page,context})=>{
    await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await page.evaluate(async()=>{
      const c=document.createElement("canvas");c.width=c.height=4;const x=c.getContext("2d");x.fillStyle="blue";x.fillRect(0,0,4,4);
      await OMJN.putAsset("qa-sponsor-layout",await new Promise(r=>c.toBlob(r,"image/png")));
    });
    const viewer=await context.newPage();await viewer.goto("viewer.html");
    await viewer.evaluate(()=>{const get=OMJN.getAsset;window.__sponsorReads=0;OMJN.getAsset=async id=>{if(id==="qa-sponsor-layout")window.__sponsorReads++;return get(id);};});
    const configure=(action)=>page.evaluate(action=>{
      const s=OMJN.loadState();
      Object.assign(s.viewerPrefs.sponsorBug,{enabled:true,showLiveOnly:false,sourceType:"upload",uploadAssetId:"qa-sponsor-layout",url:""});
      if(action==="layout")s.viewerPrefs.sponsorBug.opacity=0.5;
      if(action==="crowd")s.viewerPrefs.crowdPrompts.enabled=true;
      if(action==="clear")s.viewerPrefs.crowdPrompts.enabled=false;
      if(!OMJN.publish(s))throw Error("publish");
    },action);
    await configure("initial");await expect(viewer.locator("#sponsorLayer")).toBeVisible();
    const src=await viewer.locator("#sponsorImg").getAttribute("src");
    await configure("layout");await expect(viewer.locator("#sponsorBug")).toHaveCSS("opacity","0.5");
    expect(await viewer.locator("#sponsorImg").getAttribute("src")).toBe(src);
    expect(await viewer.evaluate(()=>window.__sponsorReads)).toBe(1);
    await configure("crowd");await expect(viewer.locator("#sponsorLayer")).toBeHidden();
    await configure("clear");await expect(viewer.locator("#sponsorLayer")).toBeVisible();
    expect(await viewer.evaluate(()=>window.__sponsorReads)).toBe(2);
  });
});


test("repeated Viewer sponsor transitions release object URLs",async({page,context})=>{
  test.setTimeout(120000);
  await page.goto("operator.html");await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  await page.evaluate(async()=>{
    const c=document.createElement("canvas");c.width=c.height=4;const x=c.getContext("2d");x.fillStyle="blue";x.fillRect(0,0,4,4);
    await OMJN.putAsset("qa-soak-image",await new Promise(r=>c.toBlob(r,"image/png")));
  });
  const viewer=await context.newPage();
  await viewer.addInitScript(()=>{
    const create=URL.createObjectURL.bind(URL),revoke=URL.revokeObjectURL.bind(URL);
    window.__urlProbe={created:0,revoked:0,live:new Set()};
    URL.createObjectURL=blob=>{const url=create(blob);window.__urlProbe.created++;window.__urlProbe.live.add(url);return url;};
    URL.revokeObjectURL=url=>{if(window.__urlProbe.live.delete(url))window.__urlProbe.revoked++;return revoke(url);};
  });
  await viewer.goto("viewer.html");
  const cycles=Number(process.env.OMJN_VIEWER_SOAK_CYCLES||24);
  test.setTimeout(Math.max(120000,cycles*4000));
  for(let i=0;i<cycles;i++){
    await page.evaluate(i=>{
      const s=OMJN.loadState();
      Object.assign(s.viewerPrefs.sponsorBug,{enabled:true,showLiveOnly:false,sourceType:"upload",uploadAssetId:"qa-soak-image",url:"",opacity:i%2?0.5:1});
      if(!OMJN.publish(s))throw Error("publish");
    },i);
    await expect(viewer.locator("#sponsorLayer")).toBeVisible();
    await page.evaluate(()=>{
      const s=OMJN.loadState();s.viewerPrefs.sponsorBug.enabled=false;
      if(!OMJN.publish(s))throw Error("publish");
    });
    await expect(viewer.locator("#sponsorLayer")).toBeHidden();
    await expect.poll(()=>viewer.evaluate(()=>window.__urlProbe.live.size)).toBe(0);
  }
  const probe=await viewer.evaluate(()=>({created:window.__urlProbe.created,revoked:window.__urlProbe.revoked,live:window.__urlProbe.live.size}));
  expect(probe.created).toBe(cycles);expect(probe.revoked).toBe(cycles);expect(probe.live).toBe(0);
});
