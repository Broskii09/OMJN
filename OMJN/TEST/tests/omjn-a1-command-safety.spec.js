const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,startNextPerformer,watchPageErrors,openOperatorAdvancedSettings,addHouseBandMember,addHouseBandSetAfterFirstOpenSlot}=require("./omjn-test-helpers");
async function setup(page){
  const errors=[];watchPageErrors(page,errors);
  await page.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await page.route("https://**/*",route=>route.abort());
  await page.goto("operator.html");
  await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  await addPerformerFromFirstOpenSlot(page,"Guard target");
  await addPerformerFromFirstOpenSlot(page,"Guard next");
  return errors;
}
const raw=page=>page.evaluate(()=>["showState.v1","operator.history.v1","operator.history.commit.v1"].map(k=>localStorage.getItem(OMJN.scopedKey(k))));
const state=page=>page.evaluate(()=>OMJN.loadState());
const send=(page,cmd,payload=null,approval=null)=>page.evaluate(({cmd,payload,approval})=>OMJN.sendCommand(cmd,payload,approval),{cmd,payload,approval});
const approval=r=>({owner:r.owner,challenge:r.challenge});

test("A1-S local early End, reset and explicit Go Live cancel without mutation",async({page})=>{
  const errors=await setup(page);
  const before=await raw(page);
  const target=page.locator("#queue > .queueItem").filter({hasText:"Guard next"});
  page.once("dialog",d=>d.dismiss());
  await target.locator(".qActionGoLive").click();
  expect(await raw(page)).toEqual(before);
  await startNextPerformer(page);
  const live=await raw(page);
  page.once("dialog",d=>d.dismiss());
  await page.locator("#btnResetTime").click();
  expect(await raw(page)).toEqual(live);
  page.once("dialog",d=>d.dismiss());
  await page.locator("#btnEnd").click();
  expect(await raw(page)).toEqual(live);
  page.once("dialog",d=>d.accept());
  await page.locator("#btnEnd").click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: SPLASH");
  expect(errors).toEqual([]);
});
test("A1-S owner challenges remote guarded actions; stale and consumed tokens cannot mutate",async({page,context})=>{
  const errors=await setup(page);const viewer=await context.newPage();
  try{
    await viewer.goto("viewer.html");
    const before=await raw(page);
    // Default optional Start guard remains authoritative at the owner.
    const start=await send(viewer,"OPERATOR_START");
    expect(start.status).toBe("confirmation-required");expect(start.summary).toContain("Guard target");
    expect(await raw(page)).toEqual(before);
    const ok=await send(viewer,"OPERATOR_START",null,approval(start));
    expect(ok.status).toBe("applied");expect(ok.id).not.toBe(start.id);
    expect((await state(page)).phase).toBe("LIVE");
    const live=await raw(page);
    const invalid=await send(viewer,"OPERATOR_START");
    expect(invalid.status).toBe("rejected");expect(await raw(page)).toEqual(live);
    const reset=await send(viewer,"OPERATOR_RESET_TIMER");
    expect(reset.status).toBe("confirmation-required");expect(await raw(page)).toEqual(live);
    const delta=await send(viewer,"OPERATOR_ADD_SECONDS",{deltaSec:30});expect(delta.status).toBe("applied");
    const changed=await raw(page);
    expect((await send(viewer,"OPERATOR_RESET_TIMER",null,approval(reset))).status).toBe("rejected");
    expect(await raw(page)).toEqual(changed);
    const end=await send(viewer,"OPERATOR_END_TO_SPLASH");
    expect(end.status).toBe("confirmation-required");expect(await raw(page)).toEqual(changed);
    expect((await send(viewer,"OPERATOR_END_TO_SPLASH",null,approval(end))).status).toBe("applied");
    const ended=await raw(page);
    expect((await send(viewer,"OPERATOR_END_TO_SPLASH",null,approval(end))).status).toBe("rejected");
    expect(await raw(page)).toEqual(ended);
  }finally{await viewer.close();}
  expect(errors).toEqual([]);
});
test("A1-S remote confirmation expiry and wrong command fail closed",async({page,context})=>{
  const errors=await setup(page);await startNextPerformer(page);
  const viewer=await context.newPage();
  try{
    await viewer.goto("viewer.html");
    const before=await raw(page);
    const reset=await send(viewer,"OPERATOR_RESET_TIMER");
    expect(reset.status).toBe("confirmation-required");
    expect((await send(viewer,"OPERATOR_END_TO_SPLASH",null,approval(reset))).status).toBe("rejected");
    expect(await raw(page)).toEqual(before);
    const end=await send(viewer,"OPERATOR_END_TO_SPLASH");expect(end.status).toBe("confirmation-required");
    // Advance only the receiving window's monotonic clock. Real command
    // transports and canonical bytes are unchanged; no 15-second blind retry.
    await page.evaluate(()=>{const now=performance.now.bind(performance);Object.defineProperty(performance,"now",{configurable:true,value:()=>now()+16000});});
    try{expect((await send(viewer,"OPERATOR_END_TO_SPLASH",null,approval(end))).status).toBe("rejected");}
    finally{await page.evaluate(()=>{delete performance.now;});}
    expect(await raw(page)).toEqual(before);
  }finally{await viewer.close();}
  expect(errors).toEqual([]);
});
test("A1-S Soundboard nonmodal confirmation can cancel while Stop All remains accessible",async({page,context})=>{
  const errors=await setup(page);await startNextPerformer(page);
  const soundboard=await context.newPage();watchPageErrors(soundboard,errors);
  try{
    await soundboard.route("https://**/*",route=>route.abort());await soundboard.goto("soundboard.html");
    if(await soundboard.locator("#sbEnableBtn").isVisible())await soundboard.locator("#sbEnableBtn").click();
    await expect(soundboard.locator("#sbEnable")).toBeHidden();
    const before=await raw(page);
    await soundboard.locator("#sbEnd").click();
    await expect(soundboard.locator("#sbOperatorConfirmation")).toBeVisible();
    await expect(soundboard.locator("#sbOperatorConfirmation")).toContainText("Guard target");
    const stop=soundboard.getByRole("button",{name:"Stop All",exact:true});
    await expect(stop).toBeVisible();await expect(stop).toBeEnabled();
    await stop.click();
    await soundboard.locator("#sbOperatorCancel").click();
    await expect(soundboard.locator("#sbOperatorCommandStatus")).toContainText("canceled");
    expect(await raw(page)).toEqual(before);
    await soundboard.locator("#sbEnd").click();
    await soundboard.locator("#sbOperatorConfirm").click();
    await expect(soundboard.locator("#sbOperatorCommandStatus")).toContainText("Operator command confirmed");
    await expect(page.locator("#statusBanner")).toContainText("Phase: SPLASH");
  }finally{await soundboard.close();}
  expect(errors).toEqual([]);
});
test("A1-S validated JSON import cancellation preserves exact state and history",async({page})=>{
  const errors=await setup(page),before=await raw(page);
  const replacement=await page.evaluate(()=>({...OMJN.defaultState(),showTitle:"Replacement"}));
  let prompt="";
  page.once("dialog",async d=>{prompt=d.message();await d.dismiss();});
  await page.locator("#importFile").setInputFiles({name:"replacement.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(replacement))});
  await expect.poll(()=>prompt).toContain("Replace the current show");
  expect(await raw(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test("A1-S optional Start disabled still enforces mandatory early End and single-use reset",async({page,context})=>{
  const errors=await setup(page);
  // Explicit saved preference through existing UI, not a protocol bypass.
  await openOperatorAdvancedSettings(page);
  await page.locator("#startGuard").uncheck();
  await page.locator("#endGuard").uncheck();
  await page.locator("#btnCloseSettings").click();
  const viewer=await context.newPage();
  try{
    await viewer.goto("viewer.html");
    expect((await send(viewer,"OPERATOR_START")).status).toBe("applied");
    const early=await send(viewer,"OPERATOR_END_TO_SPLASH");
    expect(early.status).toBe("confirmation-required");
    const reset=await send(viewer,"OPERATOR_RESET_TIMER");
    expect(reset.status).toBe("confirmation-required");
    expect((await send(viewer,"OPERATOR_RESET_TIMER",null,approval(reset))).status).toBe("applied");
    const after=await raw(page);
    expect((await send(viewer,"OPERATOR_RESET_TIMER",null,approval(reset))).status).toBe("rejected");
    expect(await raw(page)).toEqual(after);
  }finally{await viewer.close();}
  expect(errors).toEqual([]);
});

test("A0-R02 nested House Band Cancel retains the unsaved outer editor draft",async({page})=>{
  const errors=await setup(page);
  await addHouseBandMember(page,"Nested guitar fixture","guitar");
  const row=await addHouseBandSetAfterFirstOpenSlot(page,"Nested guitar fixture");
  await row.locator(".qActionEdit").click();
  const editor=row.locator("[data-inline-edit-root]");
  await expect(editor).toBeVisible();
  const notes=editor.locator("textarea:visible").first();
  await notes.fill("Outer draft stays private until its own save");
  const before=await raw(page);
  const trigger=editor.locator("[data-hb-set-edit]");
  await trigger.click();
  await expect(page.locator("#hbBuildModal")).toBeVisible();
  await expect(page.locator("#btnHbBuildSave")).toHaveText("Save");
  await expect(page.locator("#btnHbBuildSave")).toBeFocused();
  await page.locator("#btnHbBuildSave").press("Tab");
  await expect(page.locator("#btnHbBuildClose")).toBeFocused();
  await page.locator("#btnHbBuildClose").press("Shift+Tab");
  await expect(page.locator("#btnHbBuildSave")).toBeFocused();
  await page.locator("#btnHbBuildClearAll").click();
  await expect(editor).toBeVisible();
  page.once("dialog",dialog=>dialog.dismiss());
  await page.locator("#btnHbBuildCancel").click();
  await expect(page.locator("#hbBuildModal")).toBeVisible();
  expect(await raw(page)).toEqual(before);
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#btnHbBuildCancel").click();
  await expect(page.locator("#hbBuildModal")).toBeHidden();
  await expect(editor).toBeVisible();
  await expect(notes).toHaveValue("Outer draft stays private until its own save");
  await expect(trigger).toBeFocused();
  expect(await raw(page)).toEqual(before);
  await row.locator(".qActionCancel").click();
  expect(await raw(page)).toEqual(before);
  expect(errors).toEqual([]);
});

test("A1-S Settings crowd preset switch and sponsor enable enforce the on-air guard",async({page})=>{
  const errors=await setup(page);await startNextPerformer(page);
  await page.locator("#btnSettings").click();
  await page.getByRole("tab",{name:"Crowd",exact:true}).click();
  const enabled=page.locator("#setCrowdEnabled"),select=page.locator("#setCrowdPreset");
  const original=await raw(page);
  if(!(await enabled.isChecked())){
    page.once("dialog",d=>d.dismiss());await enabled.click();
    await expect(enabled).not.toBeChecked();expect(await raw(page)).toEqual(original);
    page.once("dialog",d=>d.accept());await enabled.check();
    await expect(enabled).toBeChecked();
  }
  const prior=await select.inputValue();
  // Custom and House Rules have no automatic hide timer; use the other one.
  const next=prior==="custom"?"house_rules":"custom";
  expect(next).not.toBeNull();
  const live=await raw(page);
  page.once("dialog",d=>d.dismiss());await select.selectOption(next);
  await expect(select).toHaveValue(prior);expect(await raw(page)).toEqual(live);
  page.once("dialog",d=>d.accept());await select.selectOption(next);
  await expect.poll(()=>page.evaluate(()=>OMJN.loadState().viewerPrefs.crowdPrompts.activePresetId)).toBe(next);
  await page.locator("#btnCrowdHide").click();
  await expect(enabled).not.toBeChecked();
  await page.getByRole("tab",{name:"Viewer",exact:true}).click();
  const sponsor=page.locator("#setSponsorEnabled");
  if(await sponsor.isChecked())await sponsor.uncheck();
  const beforeSponsor=await raw(page);
  page.once("dialog",d=>d.dismiss());await sponsor.click();
  await expect(sponsor).not.toBeChecked();expect(await raw(page)).toEqual(beforeSponsor);
  page.once("dialog",d=>d.accept());await sponsor.check();
  await expect(sponsor).toBeChecked();
  await page.locator("#btnCloseSettings").click();expect(errors).toEqual([]);
});
