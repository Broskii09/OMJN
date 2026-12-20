const { test, expect } = require("./omjn-browser-fixtures");
const { addPerformerFromFirstOpenSlot, watchPageErrors } = require("./omjn-test-helpers");

// A0-R01 / DYN-14: native clicks and real row bounds, not the historical
// helper's DOM-click substitution. Fixture time keeps Last Call out of this
// isolated menu test; its own existing tests and A1-E03 remain mandatory.
async function projection(page){
  return page.evaluate(() => ["showState.v1", "operator.history.v1", "operator.history.commit.v1"].map(key => localStorage.getItem(OMJN.scopedKey(key))));
}

async function menuGeometry(row){
  return row.evaluate(node => {
    const rect = el => {
      if(!el) return null;
      const r = el.getBoundingClientRect();
      return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
    };
    return {
      row:rect(node), menu:rect(node.querySelector(".qSpecialMenu")),
      neighbor:rect(node.nextElementSibling),
      viewport:{width:innerWidth,height:innerHeight},
      position:getComputedStyle(node.querySelector(".qSpecialMenu")).position
    };
  });
}

async function verifyOpenMenu(page, row, name, testInfo){
  const menu = row.locator(".qSpecialMenu");
  await expect(menu).toBeVisible();
  await menu.getByRole("button", {name:"Intermission", exact:true}).scrollIntoViewIfNeeded();
  const geometry = await menuGeometry(row);
  await testInfo.attach(name + "-geometry", {body:JSON.stringify(geometry,null,2),contentType:"application/json"});
  await testInfo.attach(name + "-viewport", {body:await page.screenshot(),contentType:"image/png"});
  expect(geometry.position).toBe("static");
  expect(geometry.menu.left).toBeGreaterThanOrEqual(geometry.row.left - 1);
  expect(geometry.menu.right).toBeLessThanOrEqual(geometry.row.right + 1);
  expect(geometry.menu.bottom).toBeLessThanOrEqual(geometry.row.bottom + 1);
  if(geometry.neighbor) expect(geometry.menu.bottom).toBeLessThanOrEqual(geometry.neighbor.top + 1);
  await menu.getByRole("button", {name:"Intermission", exact:true}).click();
  await expect(page.locator("#intermissionModal")).toBeVisible();
  await expect(menu).toHaveCount(0);
  await page.locator("#btnImCancel").click();
  await expect(page.locator("#intermissionModal")).toBeHidden();
}

for(const viewport of [{width:1440,height:900},{width:1536,height:500},{width:390,height:844}]){
  test(`A1-L special menu stays in its row and cancels natively at ${viewport.width}x${viewport.height}`, async ({page},testInfo) => {
    const errors=[];
    watchPageErrors(page,errors);
    await page.setViewportSize({width:1440,height:900});
    await page.addInitScript(() => {window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
    await page.route("https://**/*",route=>route.abort());
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    await addPerformerFromFirstOpenSlot(page,"A1-L native target");
    const row=page.locator("#queue > .queueItem").filter({hasText:"A1-L native target"});
    await expect(row.locator(".qInlineSavedChip")).toHaveCount(0);
    const original=await projection(page);
    expect(original[0]).not.toBeNull();
    await page.setViewportSize(viewport);
    const trigger=row.getByRole("button",{name:"Insert Special",exact:true});
    await trigger.click();
    const menu=row.locator(".qSpecialMenu");
    await expect(menu.getByRole("button",{name:"Intermission",exact:true})).toBeDisabled();
    // Keep accessible labels exact and unchanged by the selected highlight.
    const before=menu.getByRole("button",{name:"Before",exact:true});
    const after=menu.getByRole("button",{name:"After",exact:true});
    await before.click();
    await expect(before).toHaveAttribute("aria-pressed","true");
    await expect(after).toHaveAttribute("aria-pressed","false");
    await after.click();
    await expect(after).toHaveAttribute("aria-pressed","true");
    await expect(before).toHaveAttribute("aria-pressed","false");
    await verifyOpenMenu(page,row,"active",testInfo);
    await expect(trigger).toHaveAttribute("aria-expanded","false");
    await trigger.click();
    await expect(menu).toBeVisible();
    await trigger.click();
    await expect(menu).toHaveCount(0);
    const blank=page.locator("#queue > .paperSlotEmpty").first();
    const blankTrigger=blank.getByRole("button",{name:"Insert special after this open slot"});
    await blankTrigger.click();
    await verifyOpenMenu(page,blank,"blank",testInfo);
    await expect(blankTrigger).toHaveAttribute("aria-expanded","false");
    await blankTrigger.click();
    await expect(blank.locator(".qSpecialMenu")).toBeVisible();
    await blankTrigger.click();
    await expect(blank.locator(".qSpecialMenu")).toHaveCount(0);
    expect(await projection(page)).toEqual(original);
    expect(errors).toEqual([]);
  });
}

test("A1-L Saved chip expires without replacing a native Insert Special target", async ({page},testInfo) => {
  const errors=[];
  watchPageErrors(page,errors);
  await page.setViewportSize({width:1280,height:720});
  await page.addInitScript(() => {window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await page.route("https://**/*",route=>route.abort());
  await page.goto("operator.html");
  await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  await addPerformerFromFirstOpenSlot(page,"Expiry anchor");
  const row=await addPerformerFromFirstOpenSlot(page,"Expiry target");
  const chip=row.locator(".qInlineSavedChip");
  const trigger=row.getByRole("button",{name:"Insert Special",exact:true});
  const node=await trigger.elementHandle();
  expect(node).not.toBeNull();
  // Real time, real native pointer. The original button must survive the
  // 1400ms feedback expiry rather than being silently replaced by a locator.
  await trigger.hover();
  expect(await chip.count()).toBe(1);
  const before=await projection(page);
  const box=await trigger.boundingBox();
  expect(box).not.toBeNull();
  const point={x:box.x+box.width/2,y:box.y+box.height/2};
  expect(await node.evaluate((el,p)=>el.contains(document.elementFromPoint(p.x,p.y)),point)).toBe(true);
  await page.mouse.down();
  let stable;
  try{
    await expect(chip).toHaveCount(0);
    stable=await node.evaluate((el,p)=>({connected:el.isConnected,hit:el.contains(document.elementFromPoint(p.x,p.y))}),point);
  }finally{
    await page.mouse.up();
  }
  await testInfo.attach("saved-chip-expiry",{body:JSON.stringify({point,stable},null,2),contentType:"application/json"});
  expect(stable).toEqual({connected:true,hit:true});
  await expect(row.locator(".qSpecialMenu")).toBeVisible();
  await expect(trigger).toHaveAttribute("aria-expanded","true");
  await row.locator(".qSpecialMenu").getByRole("button",{name:"Before",exact:true}).click();
  await verifyOpenMenu(page,row,"expiry-native",testInfo);
  expect(await projection(page)).toEqual(before);
  expect(errors).toEqual([]);
});
