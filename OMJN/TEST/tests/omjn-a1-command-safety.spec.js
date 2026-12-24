const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,startNextPerformer,watchPageErrors,openOperatorAdvancedSettings,addHouseBandMember,addHouseBandSetAfterFirstOpenSlot,addAllStarJamAfterFirstOpenSlot,seedCurrentTimerState}=require("./omjn-test-helpers");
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


test("A1-S active All Star Jam subtitle and canceled history or New Show preserve the draft and exact saved state",async({page})=>{
  const errors=await setup(page);
  const jam=await addAllStarJamAfterFirstOpenSlot(page,"Guard Jam","Original subtitle");
  page.once("dialog",d=>d.accept());
  await jam.locator(".qActionGoLive").click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  await expect.poll(()=>page.evaluate(()=>OMJN.computeCurrent(OMJN.loadState())?.slotTypeId)).toBe("allstarjam");
  await jam.locator(".qActionEdit").click();
  const editor=jam.locator("[data-inline-edit-root]");
  const notes=editor.locator("textarea:visible").first();
  await notes.fill("Revised on-air subtitle");
  const original=await raw(page);
  // Wait for a real subsequent task to catch the legacy deferred outside-save.
  const unchanged=async()=>{
    await page.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
    await expect(editor).toBeVisible();
    await expect(notes).toHaveValue("Revised on-air subtitle");
    expect(await raw(page)).toEqual(original);
  };
  let summary="";
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await jam.locator(".qActionSave").click();
  expect(summary).toContain("on-air item");
  await unchanged();
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await page.locator("#btnUndo").click();
  expect(summary).toContain("Undo changes the active show");
  await unchanged();
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await page.locator("#btnReset").click();
  expect(summary).toContain("Start a new show?");
  await unchanged();
  page.once("dialog",d=>d.accept());
  await jam.locator(".qActionSave").click();
  await expect.poll(()=>page.evaluate(()=>OMJN.computeCurrent(OMJN.loadState())?.notes)).toBe("Revised on-air subtitle");
  await expect(editor).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("A1-S keyboard Start/End, manual arm and timer-up reset/end honor authoritative confirmation",async({page})=>{
  const errors=await setup(page),initial=await raw(page);
  await page.locator("#operatorTransportCurrent").click();
  page.once("dialog",d=>d.dismiss());
  await page.keyboard.press("Space");
  expect(await raw(page)).toEqual(initial);
  page.once("dialog",d=>d.accept());
  await page.keyboard.press("Space");
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  const live=await raw(page);
  page.once("dialog",d=>d.dismiss());await page.keyboard.press("n");
  expect(await raw(page)).toEqual(live);
  // Quick Add is intentionally hidden in the paper queue. Exercise the
  // same native Special menu a host actually uses; never force a hidden click.
  async function openArmIntermission(){
    const blank=page.locator(".paperSlotEmpty").first();
    await blank.getByRole("button",{name:"Insert special after this open slot",exact:true}).click();
    const menu=blank.locator(".qSpecialMenu");
    await expect(menu).toBeVisible();
    const item=menu.getByRole("button",{name:"Intermission",exact:true});
    await expect(item).toBeEnabled();
    await item.click();
    await expect(page.locator("#intermissionModal")).toBeVisible();
    await expect(page.locator("#btnImLive")).toHaveText("Arm Next");
  }
  await openArmIntermission();
  await page.locator("#imName").fill("Guard break");
  let summary="";
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await page.locator("#btnImLive").click();
  expect(summary).toContain("Arm");
  await expect(page.locator("#intermissionModal")).toBeVisible();expect(await raw(page)).toEqual(live);
  page.once("dialog",d=>d.accept());await page.locator("#btnImLive").click();
  await expect(page.locator("#intermissionModal")).toBeHidden();
  expect(await page.evaluate(()=>{const s=OMJN.loadState();return s.queue.find(x=>x.id===s.operatorPrefs.armedNextSlotId)?.displayName;})).toBe("GUARD BREAK");
  const notice=page.locator("#operatorRoutineNotices .routineNotice");
  await expect(notice).toContainText("Armed Intermission");
  // Two deliberate arms produce a bounded nonblocking stack; dismiss only
  // one notice without changing the actual armed item.
  await openArmIntermission();await page.locator("#imName").fill("Guard break two");
  page.once("dialog",async d=>{summary=d.message();await d.accept();});await page.locator("#btnImLive").click();
  expect(summary).toContain('replacing armed "GUARD BREAK"');
  await expect(page.locator("#intermissionModal")).toBeHidden();
  await expect(notice).toHaveCount(2);
  const armed=await raw(page);
  await notice.first().getByRole("button",{name:/Dismiss notice/}).click();
  await expect(notice).toHaveCount(1);expect(await raw(page)).toEqual(armed);
  await seedCurrentTimerState(page,{baseDurationMs:60000,elapsedMs:61000,running:false,phase:"PAUSED"});
  await expect(page.locator("#timerUpModal")).toBeVisible();
  const overtime=await raw(page);
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await page.locator("#btnTimerUpReset").click();
  expect(summary).toContain("Reset the active timer");expect(await raw(page)).toEqual(overtime);
  page.once("dialog",async d=>{summary=d.message();await d.dismiss();});
  await page.locator("#btnTimerUpEnd").click();
  expect(summary).toContain("immediately start armed");expect(summary).toContain("GUARD BREAK TWO");
  await expect(page.locator("#timerUpModal")).toBeVisible();expect(await raw(page)).toEqual(overtime);
  page.once("dialog",d=>d.accept());await page.locator("#btnTimerUpEnd").click();
  await expect.poll(()=>page.evaluate(()=>OMJN.computeCurrent(OMJN.loadState())?.displayName)).toBe("GUARD BREAK TWO");
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  expect(errors).toEqual([]);
});

test("A1-S guarded save failure consumes challenge; legacy and retired-owner commands cannot bypass it",async({page,context})=>{
  const errors=await setup(page);await startNextPerformer(page);
  const viewer=await context.newPage();
  // Single ordered storage channel, so a later terminal response fences the
  // earlier legacy envelope without pretending an old client receives ACKs.
  await viewer.addInitScript(()=>{
    Object.defineProperty(window,"BroadcastChannel",{configurable:true,value:undefined});
    window.addEventListener("storage",event=>{
      if(window.__qaDropChallengeAck&&event.key==="omjn.test.command.ack.v1")event.stopImmediatePropagation();
    });
  });
  try{
    await viewer.route("https://**/*",r=>r.abort());await viewer.goto("viewer.html");
    const initial=await raw(page);
    await viewer.evaluate(()=>{window.__qaDropChallengeAck=true;});
    try{
      expect((await send(viewer,"OPERATOR_RESET_TIMER")).status).toBe("unknown");
      expect(await raw(page)).toEqual(initial);
    }finally{await viewer.evaluate(()=>{window.__qaDropChallengeAck=false;});}
    const reset=await send(viewer,"OPERATOR_RESET_TIMER");expect(reset.status).toBe("confirmation-required");
    await page.evaluate(()=>{
      const original=Storage.prototype.setItem;
      window.__qaRestoreWrite=()=>{Storage.prototype.setItem=original;};
      Storage.prototype.setItem=function(k,v){if(k===OMJN.scopedKey("showState.v1"))throw new DOMException("QA","QuotaExceededError");return original.call(this,k,v);};
    });
    try{
      const failed=await send(viewer,"OPERATOR_RESET_TIMER",null,approval(reset));
      expect(failed.status).toBe("rejected");expect(failed.reason).toBe("state save failed");
      expect(await raw(page)).toEqual(initial);
      await expect(page.locator("#statusBanner")).toContainText("SAVE FAILED");
    }finally{await page.evaluate(()=>window.__qaRestoreWrite());}
    expect((await send(viewer,"OPERATOR_RESET_TIMER",null,approval(reset))).status).toBe("rejected");
    await viewer.evaluate(()=>localStorage.setItem(OMJN.scopedKey("command.v1"),JSON.stringify({type:"CMD",id:"qa-old-client-reset",cmd:"OPERATOR_RESET_TIMER",payload:null,at:Date.now()})));
    expect((await send(viewer,"OPERATOR_RESET_TIMER",{unexpected:true})).status).toBe("rejected");
    expect(await raw(page)).toEqual(initial);
    const old=await send(viewer,"OPERATOR_END_TO_SPLASH");expect(old.status).toBe("confirmation-required");
    await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true})));
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","standby");
    await page.locator("#btnAcquireOperator").click();
    await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
    expect((await send(viewer,"OPERATOR_END_TO_SPLASH",null,approval(old))).status).toBe("rejected");
    expect(await raw(page)).toEqual(initial);
    const fresh=await send(viewer,"OPERATOR_RESET_TIMER");expect(fresh.status).toBe("confirmation-required");
    expect(fresh.owner).not.toBe(old.owner);
    expect((await send(viewer,"OPERATOR_RESET_TIMER",null,approval(fresh))).status).toBe("applied");
    await expect(page.locator("#statusBanner")).not.toContainText("SAVE FAILED");
  }finally{await viewer.close();}
  expect(errors).toEqual([]);
});
