const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,startNextPerformer,seedCurrentTimerState,openViewerPage,watchPageErrors}=require("./omjn-test-helpers");

test("A1-T shared phase follows configured durations, canonical timer, pause and late join",async({page,context},testInfo)=>{
  const errors=[];watchPageErrors(page,errors);
  await page.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await page.route("https://**/*",route=>route.abort());
  await page.goto("operator.html");
  await addPerformerFromFirstOpenSlot(page,"Warning phase fixture");
  await startNextPerformer(page);
  await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:125000,running:false,phase:"PAUSED"});
  const values=await page.evaluate(()=>{
    const s=OMJN.loadState(),at=Date.now();
    const warn=OMJN.getWarningPhase(s,at),later=OMJN.getWarningPhase(s,at+100000);
    const varied=structuredClone(s);varied.settings.viewerCues.warnDurSec=2.5;
    const changed=OMJN.getWarningPhase(varied,at);
    varied.timer.elapsedMs=155000;const final=OMJN.getWarningPhase(varied,at);
    varied.timer.elapsedMs=183100;const overtime=OMJN.getWarningPhase(varied,at);
    varied.phase="SPLASH";const splash=OMJN.getWarningPhase(varied,at);
    return {warn,later,changed,final,overtime,splash};
  });
  expect(values.warn.kind).toBe("warn");expect(values.later).toEqual(values.warn);
  expect(values.changed.cycleMs).toBe(2500);expect(values.changed.phaseMs).toBe(0);
  expect(values.final.kind).toBe("final");expect(values.overtime.kind).toBe("overtime");expect(values.splash).toBeNull();
  const viewer=await openViewerPage(context,errors),soundboard=await context.newPage();
  watchPageErrors(soundboard,errors);
  try{
    await soundboard.route("https://**/*",route=>route.abort());await soundboard.goto("soundboard.html");
    if(await soundboard.locator("#sbEnableBtn").isVisible())await soundboard.locator("#sbEnableBtn").click();
    await expect(soundboard.locator("#sbEnable")).toBeHidden();
    const samples=[["operator",page,"#operatorTransport .timerReadoutBlock"],["viewer",viewer,"#vMainCard"],["soundboard",soundboard,"#sbTimer"]];
    async function measure(label,paused=true){
      const records=[];
      for(const [role,p,selector] of samples){
        const node=p.locator(selector);
        await expect(node).toHaveAttribute("data-omjn-warning","warn");
        await p.bringToFront();
        const record=await node.evaluate(el=>{
          const before=Date.now(),state=OMJN.loadState(),logical=OMJN.getWarningPhase(state,before);
          const elapsed=(state.timer.elapsedMs||0)+(state.timer.running?Math.max(0,before-state.timer.startedAt):0);
          const entry=Math.max(0,state.timer.baseDurationMs-(state.viewerPrefs.warnAtSec??120)*1000);
          const expectedCycle=(state.settings.viewerCues.warnDurSec||3.2)*1000;
          const expectedPhase=(Math.max(0,elapsed-entry)%expectedCycle);
          const style=getComputedStyle(el);
          const animation=el.getAnimations().find(a=>["omjnWorkspaceOutline","omjnOutlinePulse"].includes(a.animationName));
          const timing=animation?.effect?.getComputedTiming();
          const actualProgress=timing?.progress??null;
          const error=actualProgress===null?null:Math.abs(actualProgress*expectedCycle-expectedPhase);
          return {before,after:Date.now(),logical,expectedCycle,expectedPhase,phaseErrorMs:error===null?null:Math.min(error,expectedCycle-error),css:{duration:style.animationDuration,delay:style.animationDelay,playState:style.animationPlayState,outlineColor:style.outlineColor,outlineWidth:style.outlineWidth},actualProgress,currentTime:animation?.currentTime??null,animation:animation?.animationName??null,visible:!document.hidden,reducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches};
        });
        records.push({role,...record});
        expect(record.logical.kind).toBe("warn");
        expect(record.logical.phaseMs).toBe(record.expectedPhase);
        expect(record.logical.cycleMs).toBe(record.expectedCycle);
        expect(record.logical.running).toBe(!paused);
        if(paused)expect(record.logical.phaseMs).toBe(values.warn.phaseMs);
        expect(record.css.playState).toContain("paused");
        if(!record.reducedMotion){expect(record.animation).not.toBeNull();expect(record.actualProgress).not.toBeNull();}
      }
      // Retain actual CSS animation progress and sampling uncertainty; do not
      // invent a cross-window visual tolerance before candidate measurements.
      await testInfo.attach(label,{body:JSON.stringify(records,null,2),contentType:"application/json"});
    }
    await measure("paused-warning-phase");
    await viewer.reload();await expect(viewer.locator("#vMainCard")).toHaveAttribute("data-omjn-warning","warn");
    await measure("reloaded-warning-phase");
    await page.bringToFront();
    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
    await measure("running-warning-phase",false);
    await soundboard.emulateMedia({reducedMotion:"reduce"});
    await expect.poll(()=>soundboard.locator("#sbTimer").evaluate(el=>getComputedStyle(el).animationName)).toBe("none");
    await expect(soundboard.locator("#sbTimer")).toHaveAttribute("data-omjn-warning","warn");
  }finally{await viewer.close();await soundboard.close();}
  expect(errors).toEqual([]);
});


// Distinct from the retained warn/reload samples. Actual rendering of final,
// overtime and recovery in all roles, with independent phase calculations.
test("A1-T final and overtime outlines follow canonical phase and clear on time recovery",async({page,context},testInfo)=>{
  // New multi-window fixture traverses four timer states and actual reloads;
  // retain the default timeouts of all previously certified tests.
  test.setTimeout(60000);
  const errors=[];watchPageErrors(page,errors);
  await page.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await context.route("https://**/*",r=>r.abort());
  await page.goto("operator.html");await addPerformerFromFirstOpenSlot(page,"Final phase fixture");
  await startNextPerformer(page);
  await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:155000,running:false,phase:"PAUSED"});
  const viewer=await openViewerPage(context,errors),soundboard=await context.newPage();
  watchPageErrors(soundboard,errors);
  try{
    await soundboard.goto("soundboard.html");
    if(await soundboard.locator("#sbEnableBtn").isVisible())await soundboard.locator("#sbEnableBtn").click();
    await expect(soundboard.locator("#sbEnable")).toBeHidden();
    const roles=[["operator",page,"#operatorTransport .timerReadoutBlock"],["viewer",viewer,"#vMainCard"],["soundboard",soundboard,"#sbTimer"]];
    async function capture(kind,running,label){
      const rows=[];
      for(const [role,p,selector] of roles){
        await p.bringToFront();
        const node=p.locator(selector);
        await expect(node).toHaveAttribute("data-omjn-warning",kind);
        const row=await node.evaluate((el,kind)=>{
          const at=Date.now(),s=OMJN.loadState(),t=s.timer;
          const elapsed=(t.elapsedMs||0)+(t.running?Math.max(0,at-t.startedAt):0);
          const entry=kind==="final"?Math.max(0,t.baseDurationMs-(s.viewerPrefs.finalAtSec??30)*1000):t.baseDurationMs;
          const period=kind==="final"?(s.settings.viewerCues.finalDurSec||1.4)*1000:840;
          const expected=(Math.max(0,elapsed-entry)%period);
          const logical=OMJN.getWarningPhase(s,at),css=getComputedStyle(el);
          const animation=el.getAnimations().find(a=>["omjnWorkspaceOutline","omjnOutlinePulse"].includes(a.animationName));
          const progress=animation?.effect?.getComputedTiming()?.progress??null;
          const diff=progress===null?null:Math.abs(progress*period-expected);
          return {at,after:Date.now(),logical,period,expected,progress,error:diff===null?null:Math.min(diff,period-diff),animation:animation?.animationName??null,
            playState:css.animationPlayState,background:css.backgroundColor,outlineColor:css.outlineColor,visibility:document.visibilityState,reducedMotion:matchMedia("(prefers-reduced-motion:reduce)").matches};
        },kind);
        expect(row.logical.kind).toBe(kind);expect(row.logical.running).toBe(running);
        expect(row.logical.phaseMs).toBe(row.expected);expect(row.logical.cycleMs).toBe(row.period);
        if(!row.reducedMotion){expect(row.animation).not.toBeNull();expect(row.progress).not.toBeNull();expect(row.playState).toContain("paused");}
        rows.push({role,...row});
      }
      await testInfo.attach(label,{body:JSON.stringify(rows,null,2),contentType:"application/json"});
    }
    await capture("final",false,"paused-final-phase");
    await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:155000,running:true,phase:"LIVE"});
    await capture("final",true,"running-final-phase");
    await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:183100,running:true,phase:"LIVE"});
    await capture("overtime",true,"running-overtime-phase");
    // Reload the actual Viewer while another window is foregrounded; record
    // real visibility rather than claiming an OS sleep event in headless CI.
    await viewer.reload();await soundboard.bringToFront();
    await capture("overtime",true,"overtime-viewer-reload");
    await page.bringToFront();await expect(page.locator("#timerUpModal")).toBeVisible();
    await page.locator("#btnTimerUpPlus5").click();
    for(const [,p,selector] of roles)await expect(p.locator(selector)).not.toHaveAttribute("data-omjn-warning",/warn|final|overtime/);
    await expect(viewer.locator("#vMainCard")).not.toHaveClass(/cue-overtime/);
  }finally{await viewer.close();await soundboard.close();}
  expect(errors).toEqual([]);
});
