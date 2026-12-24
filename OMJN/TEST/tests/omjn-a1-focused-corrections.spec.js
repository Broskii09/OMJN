const { test, expect } = require("./omjn-browser-fixtures");
const { addPerformerFromFirstOpenSlot, openOperatorAdvancedSettings, watchPageErrors } = require("./omjn-test-helpers");

// A1-ME02: exercise the actual application with the full release stamp,
// native input, real geometry, and the existing isolated browser fixture.
const version = "13fd1836dc05beaa0f2899d417190c29c47d44b7-ba87240e0377a285-test";
async function setup(page){
  const errors = [];
  watchPageErrors(page, errors);
  await page.addInitScript(() => { window.__OMJN_TEST_LAST_CALL_NOW_MS = Date.parse("2026-04-18T18:00:00-05:00"); });
  await page.route("https://**/*", route => route.abort());
  await page.route("**/site-version.json*", route => route.fulfill({json:{version,environment:"test"}}));
  await page.goto("operator.html");
  await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  return errors;
}
async function projection(page){
  return page.evaluate(() => ["showState.v1","operator.history.v1","operator.history.commit.v1","operator.history.unpaired.v1"].map(key => localStorage.getItem(OMJN.scopedKey(key))));
}
async function attach(testInfo,name,value){
  await testInfo.attach(name,{body:JSON.stringify(value,null,2),contentType:"application/json"});
}
test.describe("A1-ME02-01 mobile release-stamp containment", () => {
  // Firefox does not support mobile viewport emulation; keep touch + narrow
  // layout checks there. Chromium and WebKit use real mobile layout semantics.
  test.use({contextOptions:{hasTouch:true,isMobile:process.env.OMJN_BROWSER!=="firefox"},viewport:{width:390,height:844}});
  test("full build provenance and Settings stay inside 320/390/430 CSS pixels in both themes", async ({page},testInfo) => {
    const errors = await setup(page);
    const badge=page.locator("#operatorVersionBadge");
    await expect(badge).toHaveText("Build "+version);
    await expect(badge).toHaveAttribute("title","Site version "+version);
    await expect(badge).toHaveAttribute("aria-label","Site version "+version);
    const geometry=() => page.evaluate(() => {
      const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const panel=document.querySelector("#settingsModal .modalPanel");
      const modalOpen=!document.querySelector("#settingsModal").hidden;
      return {clientWidth:document.documentElement.clientWidth,innerWidth,scrollWidth:document.documentElement.scrollWidth,badge:rect(document.querySelector("#operatorVersionBadge")),panel:modalOpen?rect(panel):null,close:modalOpen?rect(document.querySelector("#btnCloseSettings")):null};
    });
    const check=(g,width,modal)=>{
      expect(g.clientWidth).toBe(width);
      expect(g.innerWidth).toBe(width);
      expect(g.scrollWidth).toBeLessThanOrEqual(width+1);
      for(const r of (modal?[g.panel,g.close]:[g.badge])){
        expect(r.width).toBeGreaterThan(0);
        expect(r.left).toBeGreaterThanOrEqual(-1);
        expect(r.right).toBeLessThanOrEqual(width+1);
      }
    };
    for(const theme of ["dark","light"]){
      if(theme==="light"){
        await openOperatorAdvancedSettings(page);
        await page.locator("#workspaceTheme").selectOption(theme);
        await page.locator("#btnCloseSettings").click();
      }
      await expect(page.locator("body")).toHaveAttribute("data-workspace-theme",theme);
      for(const width of [320,390,430]){
        await page.setViewportSize({width,height:844});
        await expect.poll(async()=> (await geometry()).innerWidth).toBe(width);
        const closed=await geometry();
        await attach(testInfo,theme+"-"+width+"-closed",closed);
        check(closed,width,false);
        await page.locator("#btnSettings").tap();
        await expect(page.locator("#settingsModal")).toBeVisible();
        await page.getByRole("tab",{name:"Workspace",exact:true}).tap();
        const opened=await geometry();
        await attach(testInfo,theme+"-"+width+"-settings",opened);
        check(opened,width,true);
        await testInfo.attach(theme+"-"+width+"-settings-viewport",{body:await page.screenshot(),contentType:"image/png"});
        await page.locator("#btnCloseSettings").tap();
        await expect(page.locator("#settingsModal")).toBeHidden();
      }
    }
    expect(errors).toEqual([]);
  });
});

test("A1-ME02-02 active light transport text is readable over its preserved glow",async({page},testInfo)=>{
  await page.setViewportSize({width:1920,height:1080});
  const errors=await setup(page);
  await addPerformerFromFirstOpenSlot(page,"Contrast performer");
  const before=await projection(page);
  await openOperatorAdvancedSettings(page);
  await page.locator("#workspaceTheme").selectOption("light");
  await page.locator("#btnCloseSettings").click();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
  expect(await projection(page)).toEqual(before);
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#btnStart").click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  const pause=page.locator("#btnPauseResume"),viewer=page.locator("#btnViewerTimerToggle");
  await pause.click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
  await expect(pause).toHaveText("Resume");
  await expect(viewer).toHaveText("Hide Viewer Timer");
  const active=async(button,name)=>{
    await expect(button).toHaveAttribute("aria-pressed","true");
    const colors=await button.evaluate(el=>{
      const style=getComputedStyle(el),text=getComputedStyle(el.querySelector(".pauseResumeText")||el);
      const rgba=color=>color.match(/[\d.]+/g).map(Number);
      const luminance=rgb=>rgb.slice(0,3).map(c=>c/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4).reduce((a,c,i)=>a+c*[.2126,.7152,.0722][i],0);
      const fg=rgba(text.color),bg=rgba(style.backgroundColor),a=luminance(fg),b=luminance(bg);
      return {color:text.color,background:style.backgroundColor,opacity:style.opacity,alpha:bg[3]??1,contrast:(Math.max(a,b)+.05)/(Math.min(a,b)+.05),glow:el.parentElement.classList.contains("isPaused"),backgroundImage:style.backgroundImage};
    });
    await attach(testInfo,name,colors);
    expect(colors.alpha).toBe(1);expect(colors.opacity).toBe("1");
    expect(colors.backgroundImage).toBe("none");
    expect(colors.glow).toBe(true);
    expect(colors.contrast).toBeGreaterThanOrEqual(4.5);
  };
  await page.mouse.move(0,0);
  await active(pause,"resume");await active(viewer,"hide-viewer-timer");
  await pause.hover();await active(pause,"resume-hover");
  await viewer.hover();await active(viewer,"hide-viewer-timer-hover");
  await testInfo.attach("active-light-viewport",{body:await page.screenshot(),contentType:"image/png"});
  await viewer.click();await expect(viewer).toHaveText("Show Viewer Timer");await expect(viewer).toHaveAttribute("aria-pressed","false");
  await viewer.click();await expect(viewer).toHaveText("Hide Viewer Timer");await expect(viewer).toHaveAttribute("aria-pressed","true");
  await pause.click();await expect(pause).toHaveText("Pause");await expect(pause).toHaveAttribute("aria-pressed","false");
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  expect(errors).toEqual([]);
});

test("A1-ME02-04 native Special keyboard navigation retains focus and never invokes Space transport",async({page},testInfo)=>{
  await page.setViewportSize({width:1440,height:900});
  const errors=await setup(page);
  const row=await addPerformerFromFirstOpenSlot(page,"Keyboard target");
  await expect(row.locator(".qInlineSavedChip")).toHaveCount(0);
  const original=await projection(page);
  const dialogs=[];
  page.on("dialog",dialog=>{dialogs.push(dialog.message());return dialog.dismiss();});
  const trigger=row.getByRole("button",{name:"Insert Special",exact:true});
  const menu=row.locator(".qSpecialMenu");
  const before=menu.getByRole("button",{name:"Before",exact:true}),after=menu.getByRole("button",{name:"After",exact:true});
  await trigger.focus();await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();await expect(trigger).toBeFocused();
  await page.keyboard.press("Tab");await expect(before).toBeFocused();
  await page.keyboard.press("Space");await expect(before).toHaveAttribute("aria-pressed","true");await expect(before).toBeFocused();
  await page.keyboard.press("Tab");await expect(after).toBeFocused();
  await page.keyboard.press("Enter");await expect(after).toHaveAttribute("aria-pressed","true");await expect(after).toBeFocused();
  await page.keyboard.press("Tab");await expect(menu.locator(".qSpecialMenuTypeBtn").first()).toBeFocused();
  await page.keyboard.press("Escape");await expect(menu).toHaveCount(0);await expect(trigger).toBeFocused();
  await page.keyboard.press("Space");await expect(menu).toBeVisible();await expect(trigger).toBeFocused();
  await page.keyboard.press("Enter");await expect(menu).toHaveCount(0);await expect(trigger).toBeFocused();
  const blank=page.locator("#queue > .paperSlotEmpty").first();
  const blankTrigger=blank.getByRole("button",{name:"Insert special after this open slot"});
  const blankMenu=blank.locator(".qSpecialMenu");
  await blankTrigger.focus();await page.keyboard.press("Space");
  await expect(blankMenu).toBeVisible();await expect(blankTrigger).toBeFocused();
  await page.keyboard.press("Tab");await expect(blankMenu.locator(".qSpecialMenuTypeBtn").first()).toBeFocused();
  await testInfo.attach("keyboard-menu-focus",{body:await page.screenshot(),contentType:"image/png"});
  await page.keyboard.press("Escape");await expect(blankMenu).toHaveCount(0);await expect(blankTrigger).toBeFocused();
  await page.keyboard.press("Enter");await expect(blankMenu).toBeVisible();await expect(blankTrigger).toBeFocused();
  await page.keyboard.press("Enter");await expect(blankMenu).toHaveCount(0);await expect(blankTrigger).toBeFocused();
  // Confirm native modal hand-off remains intact; Escape belongs to the modal.
  await page.keyboard.press("Enter");
  await blankMenu.getByRole("button",{name:"Intermission",exact:true}).focus();
  await page.keyboard.press("Space");
  await expect(page.locator("#intermissionModal")).toBeVisible();await expect(blankMenu).toHaveCount(0);
  await page.keyboard.press("Escape");await expect(page.locator("#intermissionModal")).toBeHidden();
  expect(dialogs).toEqual([]);
  expect(await projection(page)).toEqual(original);
  await expect(page.locator("#statusBanner")).toContainText("Phase: SPLASH");
  expect(errors).toEqual([]);
});
