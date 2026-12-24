const { test, expect } = require("./omjn-browser-fixtures");
const {
  openOperatorAdvancedSettings,
  openSoundboardSettings,
  openViewerPage,
  watchPageErrors,
} = require("./omjn-test-helpers");

test.describe("OMJN TEST refresh prompt", () => {
  test("force check and reset dismissal reliably surface the refresh prompt", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    let version = "2026-04-21T22:18:21-05:00";
    await page.route("**/site-version.json*", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          version,
          updatedAt: version,
          environment: "test",
        }),
      });
    });

    await page.goto("operator.html");
    await expect.poll(async () => page.evaluate(() => OMJN.getSiteUpdateStatus().currentVersion)).not.toBe("");

    await page.evaluate((dismissVersion) => {
      localStorage.setItem(OMJN.scopedKey("siteUpdate.dismissedVersion"), dismissVersion);
    }, "2026-04-29T21:45:00-05:00");

    version = "2026-04-29T21:45:00-05:00";

    await openOperatorAdvancedSettings(page);
    await expect(page.locator("#btnSiteUpdateCheckNow")).toBeVisible();
    await page.locator("#btnSiteUpdateCheckNow").click();

    await expect.poll(async () => page.evaluate(() => OMJN.getSiteUpdateStatus().latestVersion)).toBe(version);
    await expect(page.locator(".omjnRefreshPrompt")).toBeHidden();
    await expect(page.locator("#siteUpdateStatus")).toContainText("Dismissed:");

    await page.locator("#btnSiteUpdateResetDismissal").click();

    await expect(page.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();
    await expect(page.locator(".omjnRefreshPrompt")).toContainText("Refresh available");
    await expect(page.locator("#siteUpdateStatus")).toContainText("Update ready:");
    expect(pageErrors).toEqual([]);
  });

  test("operator can prompt open OMJN TEST tabs to refresh and soundboard exposes controls", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    const viewer = await openViewerPage(context, pageErrors);
    const soundboard = await context.newPage();
    watchPageErrors(soundboard, pageErrors);
    await soundboard.goto("soundboard.html");

    await openOperatorAdvancedSettings(page);
    await openSoundboardSettings(soundboard);
    await expect(soundboard.locator("#sbSiteUpdateCheckNow")).toBeVisible();
    await expect(soundboard.locator("#sbSiteUpdateResetDismissal")).toBeVisible();
    await expect(soundboard.locator("#sbSiteUpdatePromptTabs")).toBeVisible();

    await page.locator("#btnSiteUpdatePromptTabs").click();

    await expect(page.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();
    await expect(viewer.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();
    await expect(soundboard.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();
    await expect(viewer.locator(".omjnRefreshPrompt")).toContainText("Refresh suggested");
    await expect(soundboard.locator(".omjnRefreshPrompt")).toContainText("Operator");
    expect(pageErrors).toEqual([]);
  });

  test("refresh prompt stacks cleanly with the operator last-call prompt", async ({ page }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await openOperatorAdvancedSettings(page);

    await page.locator("#btnLastCallShowNow").click();
    await expect(page.locator("#lastCallPrompt.isVisible")).toBeVisible();

    await page.locator("#btnSiteUpdatePromptTabs").click();
    await expect(page.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();

    const layout = await page.evaluate(() => {
      const refresh = document.querySelector(".omjnRefreshPrompt.isVisible");
      const lastCall = document.querySelector("#lastCallPrompt.isVisible");
      if(!refresh || !lastCall) return null;
      const refreshRect = refresh.getBoundingClientRect();
      const lastCallRect = lastCall.getBoundingClientRect();
      return {
        refreshTop: refreshRect.top,
        refreshBottom: refreshRect.bottom,
        lastCallTop: lastCallRect.top,
        lastCallBottom: lastCallRect.bottom,
      };
    });

    expect(layout).not.toBeNull();
    expect(layout.refreshBottom).toBeLessThanOrEqual(layout.lastCallTop);
    expect(pageErrors).toEqual([]);
  });
});

test.describe("OMJN Phase 3F window diagnostics and safe refresh",()=>{
  test("fresh Viewer identities report rendered revision and disappear on close",async({page,context})=>{
    await page.goto("operator.html");const a=await context.newPage(),b=await context.newPage();
    await a.goto("viewer.html");await b.goto("viewer.html");
    const list=()=>page.evaluate(()=>OMJN.getTabDiagnostics().tabs.filter(t=>t.role==="viewer"));
    await expect.poll(async()=>(await list()).length).toBe(2);
    const initial=await list();expect(new Set(initial.map(t=>t.id)).size).toBe(2);
    const revision=await page.evaluate(()=>{const s=OMJN.loadState();s.showTitle="Diagnostics revision";if(!OMJN.publish(s))throw Error("publish");return s.stateRevision;});
    await expect.poll(async()=>(await list()).map(t=>t.detail?.renderedRevision)).toEqual([revision,revision]);
    await a.close();await expect.poll(async()=>(await list()).length,{timeout:12000}).toBe(1);
    await openOperatorAdvancedSettings(page);await expect(page.locator("#windowDiagnosticsStatus")).toContainText("Viewer windows reporting: 1");
    await b.close();
  });
  test("stamped loaded source detects first-fetch server mismatch and mixed Viewer source",async({page,context})=>{
    const old="a".repeat(40),latest="b".repeat(40);
    await context.route("**/shared.js",async route=>{
      const response=await route.fetch(),body=await response.text();
      const id=route.request().frame().url().includes("viewer.html")?latest:old;
      await route.fulfill({response,body:body.replace("__OMJN_RELEASE_SOURCE__",id)});
    });
    await context.route("**/site-version.json*",r=>r.fulfill({json:{version:latest+"-"+"c".repeat(16)+"-test",environment:"test"}}));
    await page.goto("operator.html");await expect.poll(()=>page.evaluate(()=>OMJN.getSiteUpdateStatus().loadedSourceMismatch)).toBe(true);
    await expect(page.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();
    const viewer=await context.newPage();await viewer.goto("viewer.html");
    await expect.poll(()=>page.evaluate(()=>OMJN.getTabDiagnostics().tabs.filter(x=>x.role==="viewer").map(x=>x.versionState))).toEqual(["different"]);
    await openOperatorAdvancedSettings(page);await expect(page.locator("#windowDiagnosticsStatus")).toContainText("mixed loaded sources");
  });
  test("refresh is deferred while on air and becomes available only after return to Splash",async({page,context})=>{
    const {addPerformerFromFirstOpenSlot,startNextPerformer,endCurrentToSplash}=require("./omjn-test-helpers");
    await page.goto("operator.html");const viewer=await context.newPage();await viewer.goto("viewer.html");
    await addPerformerFromFirstOpenSlot(page,"Refresh guard performer");await startNextPerformer(page);
    await page.evaluate(()=>OMJN.promptOpenTabsToRefresh({sourceLabel:"Operator"}));
    const button=viewer.locator('.omjnRefreshPrompt [data-action="refresh"]');
    await expect(viewer.locator(".omjnRefreshPrompt.isVisible")).toBeVisible();await expect(button).toBeDisabled();
    await expect(viewer.locator(".omjnRefreshPrompt")).toContainText("off air");
    const prior=await viewer.evaluate(()=>OMJN.getTabDiagnostics().tabs.find(t=>t.role==="viewer").id);
    await button.evaluate(el=>el.dispatchEvent(new MouseEvent("click",{bubbles:true})));
    expect(await viewer.evaluate(()=>OMJN.getTabDiagnostics().tabs.find(t=>t.role==="viewer").id)).toBe(prior);
    await endCurrentToSplash(page);await expect(button).toBeEnabled();
    await expect.poll(()=>viewer.evaluate(()=>OMJN.getRefreshSafety().safe)).toBe(true);
    expect(await viewer.evaluate(()=>OMJN.getTabDiagnostics().tabs.find(t=>t.role==="viewer").id)).toBe(prior);
  });
});


test("window focus reconciles a missed canonical revision and refreshes diagnostics",async({page,context})=>{
  await page.goto("operator.html");
  await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  const viewer=await context.newPage();
  await viewer.goto("viewer.html");
  const oldRevision=await viewer.evaluate(()=>{
    // Model a suspended document's canonical read, regardless of which
    // notification or incidental focus event arrives during the suspension.
    const key=OMJN.scopedKey("showState.v1"),get=Storage.prototype.getItem;
    const held=get.call(localStorage,key);
    Storage.prototype.getItem=function(k){return this===localStorage&&k===key?held:get.call(this,k);};
    window.__resumeCanonical=()=>{Storage.prototype.getItem=get;};
    return OMJN.getSyncStatus().revision;
  });
  const revision=await page.evaluate(()=>{const s=OMJN.loadState();s.showTitle="Resume reconciliation";if(!OMJN.publish(s))throw Error("publish");return s.stateRevision;});
  expect(revision).toBeGreaterThan(oldRevision);
  expect(await viewer.evaluate(()=>OMJN.getSyncStatus().revision)).toBe(oldRevision);
  await viewer.evaluate(()=>{window.__resumeCanonical();window.dispatchEvent(new Event("focus"));});
  await expect.poll(()=>viewer.evaluate(()=>OMJN.getSyncStatus().revision)).toBe(revision);
  await expect.poll(()=>page.evaluate(()=>OMJN.getTabDiagnostics().tabs.find(t=>t.role==="viewer")?.detail?.renderedRevision)).toBe(revision);
});
