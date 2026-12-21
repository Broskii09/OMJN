const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,startNextPerformer,seedCurrentTimerState,openViewerPage,watchPageErrors}=require("./omjn-test-helpers");

// Provisional waveform-derived target: first 10% of the configured cycle,
// capped by the 84ms rise of the fixed 840ms overtime outline. This is a
// measured CSS-animation phase gate, not a claim of physical display sync.
async function measurePhaseTarget(roles,kind,label,testInfo){
  for(const [,p,selector] of roles)await expect(p.locator(selector)).toHaveAttribute("data-omjn-warning",kind);
  const initiallyVisible=await Promise.all(roles.map(([,p])=>p.evaluate(()=>!document.hidden)));
  const concurrent=initiallyVisible.every(Boolean);
  async function sample([role,p,selector]){
    if(!concurrent){await p.bringToFront();await expect.poll(()=>p.evaluate(()=>!document.hidden)).toBe(true);}
    await expect(p.locator(selector)).toHaveAttribute("data-omjn-warning-renderer","seek");
    return p.locator(selector).evaluate(async(el,role)=>{
      const records=[];let previousFrame=null;
      // Sample three consecutive rendering opportunities after reactivation.
      // Do not poll the error until a favorable sample happens to appear.
      for(let i=0;i<4;i++){
        const frame=await new Promise((resolve,reject)=>{
          let id;const timeout=setTimeout(()=>{cancelAnimationFrame(id);reject(Error("No visible rendering opportunity"));},1500);
          id=requestAnimationFrame(t=>{clearTimeout(timeout);resolve(t);});
        });
        const interval=previousFrame===null?null:frame-previousFrame;previousFrame=frame;
        if(i===0)continue;
        const state=OMJN.loadState(),t=state.timer,before=Date.now();
        const elapsed=(t.elapsedMs||0)+(t.running?Math.max(0,before-t.startedAt):0);
        const remaining=Math.max(0,t.baseDurationMs-elapsed);
        const kind=remaining===0?"overtime":remaining<=(state.viewerPrefs.finalAtSec??30)*1000?"final":remaining<=(state.viewerPrefs.warnAtSec??120)*1000?"warn":"none";
        const period=kind==="overtime"?840:(kind==="final"?(state.settings.viewerCues.finalDurSec||1.4):(state.settings.viewerCues.warnDurSec||3.2))*1000;
        const entry=kind==="overtime"?t.baseDurationMs:Math.max(0,t.baseDurationMs-(kind==="final"?(state.viewerPrefs.finalAtSec??30):(state.viewerPrefs.warnAtSec??120))*1000);
        const expectedPhase=Math.max(0,elapsed-entry)%period;
        const targets=[{name:role,node:el}];
        const timer=el.id==="vMainCard"?el.querySelector(".vTimer"):null;
        if(timer&&timer.getClientRects().length&&getComputedStyle(timer).visibility!=="hidden")targets.push({name:role+"-timer",node:timer});
        const outlines=targets.map(({name,node})=>{
          const style=getComputedStyle(node),animation=node.getAnimations().find(a=>["omjnWorkspaceOutline","omjnOutlinePulse"].includes(a.animationName));
          const progress=animation?.effect?.getComputedTiming()?.progress??null;
          return {name,progress,animation:animation?.animationName??null,currentTime:animation?.currentTime??null,playState:style.animationPlayState,outlineColor:style.outlineColor,outlineWidth:style.outlineWidth};
        });
        records.push({role,before,after:Date.now(),frameIntervalMs:interval,visible:!document.hidden,kind,period,expectedPhase,running:!!t.running,slotId:state.currentSlotId,revision:state.stateRevision,anchor:[t.startedAt,t.elapsedMs,t.baseDurationMs],renderer:el.dataset.omjnWarningRenderer,outlines});
      }
      return records;
    },role);
  }
  let series=[];
  if(concurrent)series=await Promise.all(roles.map(sample));
  else for(const role of roles)series.push(await sample(role));
  const circle=(a,p)=>((a+p/2)%p+p)%p-p/2;
  const rounds=Array.from({length:3},(_,i)=>{
    const rows=series.map(s=>s[i]),period=rows[0].period,common=Math.max(...rows.map(r=>r.before));
    const phases=rows.flatMap(r=>r.outlines.map(a=>({role:a.name,progress:a.progress,playState:a.playState,error:a.progress===null?null:circle(a.progress*period-r.expectedPhase,period),projected:a.progress===null?null:(a.progress*period+(r.running?common-r.before:0))%period})));
    const pairs=[];for(let j=0;j<phases.length;j++)for(let k=j+1;k<phases.length;k++)pairs.push({a:phases[j].role,b:phases[k].role,error:phases[j].projected===null||phases[k].projected===null?null:Math.abs(circle(phases[j].projected-phases[k].projected,period))});
    return {rows,common,spanMs:Math.max(...rows.map(r=>r.after))-Math.min(...rows.map(r=>r.before)),targetMs:Math.min(period*0.10,84),phases,pairs};
  });
  await testInfo.attach(label+"-provisional-bound",{body:JSON.stringify({mode:concurrent?"concurrent-visible":"sequential-foreground-projected",initiallyVisible,rounds},null,2),contentType:"application/json"});
  for(const r of rounds){
    for(const row of r.rows){
      expect(row.visible).toBe(true);expect(row.kind).toBe(kind);expect(row.renderer).toBe("seek");
      expect([row.period,row.running,row.slotId,row.revision,row.anchor]).toEqual([r.rows[0].period,r.rows[0].running,r.rows[0].slotId,r.rows[0].revision,r.rows[0].anchor]);
      expect(row.after-row.before,"measurement uncertainty").toBeLessThanOrEqual(r.targetMs);
    }
    for(const phase of r.phases){
      expect(phase.error,phase.role+" progress").not.toBeNull();expect(phase.playState).toContain("paused");
      expect(Math.abs(phase.error),phase.role+" canonical phase error").toBeLessThanOrEqual(r.targetMs);
    }
    for(const pair of r.pairs){expect(pair.error).not.toBeNull();expect(pair.error,pair.a+" / "+pair.b+" projected phase separation").toBeLessThanOrEqual(r.targetMs);}
  }
}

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
      await measurePhaseTarget(samples,"warn",label,testInfo);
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
      await measurePhaseTarget(roles,kind,label,testInfo);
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


// Exercise the tightest configured waveform bounds and actual reload/focus
// restoration. Clock offsets are deliberate synthetic faults, not OS sleep.
test("A1-V shortest configured cue periods and warning clock recovery",async({page,context},testInfo)=>{
  test.setTimeout(60000);
  const errors=[];watchPageErrors(page,errors);
  await page.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await context.route("https://**/*",r=>r.abort());await page.goto("operator.html");
  await addPerformerFromFirstOpenSlot(page,"Short warning cycle fixture");
  // Authorized synthetic show fixture; keep the phase away from transitions
  // during clock-injection measurements, using existing configurable thresholds.
  await page.evaluate(()=>{const s=OMJN.loadState();s.settings.viewerCues.warnDurSec=.6;s.settings.viewerCues.finalDurSec=.4;s.viewerPrefs.warnAtSec=120;s.viewerPrefs.finalAtSec=90;OMJN.saveState(s);OMJN.publish(s);});
  await page.reload();await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  await startNextPerformer(page);
  await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:70000,running:true,phase:"LIVE"});
  const viewer=await openViewerPage(context,errors),soundboard=await context.newPage();watchPageErrors(soundboard,errors);
  const roles=[["operator",page,"#operatorTransport .timerReadoutBlock"],["viewer",viewer,"#vMainCard"],["soundboard",soundboard,"#sbTimer"]];
  try{
    await soundboard.goto("soundboard.html");if(await soundboard.locator("#sbEnableBtn").isVisible())await soundboard.locator("#sbEnableBtn").click();
    await expect(soundboard.locator("#sbEnable")).toBeHidden();
    expect(await page.evaluate(()=>OMJN.loadState().settings.viewerCues.warnDurSec)).toBe(.6);
    await measurePhaseTarget(roles,"warn","short-warn",testInfo);
    await page.bringToFront();await seedCurrentTimerState(page,{baseDurationMs:180000,elapsedMs:100000,running:true,phase:"LIVE"});
    expect(await page.evaluate(()=>OMJN.loadState().settings.viewerCues.finalDurSec)).toBe(.4);
    await measurePhaseTarget(roles,"final","short-final",testInfo);
    await viewer.reload();await soundboard.bringToFront();
    await measurePhaseTarget(roles,"final","short-final-reload-focus",testInfo);
    const revision=await page.evaluate(()=>OMJN.loadState().stateRevision);
    await Promise.all(roles.map(([,p])=>p.evaluate(()=>{
      const wall=Date.now.bind(Date);
      window.__a1RestoreClocks=()=>{Date.now=wall;delete performance.now;};
      OMJN.sampleClock("before warning fault");Date.now=()=>wall()+6000;OMJN.sampleClock("warning forward clock injection");
    })));
    expect(await page.evaluate(()=>OMJN.getClockStatus().issue?.driftMs)).toBeGreaterThan(2000);
    await measurePhaseTarget(roles,"final","short-final-forward-clock",testInfo);
    await Promise.all(roles.map(([,p])=>p.evaluate(()=>{window.__a1RestoreClocks();delete window.__a1RestoreClocks;OMJN.sampleClock("warning backward clock restoration");})));
    expect(await page.evaluate(()=>OMJN.getClockStatus().issue?.driftMs)).toBeLessThan(-2000);
    await measurePhaseTarget(roles,"final","short-final-backward-clock",testInfo);
    await Promise.all(roles.map(([,p])=>p.evaluate(()=>{
      OMJN.acknowledgeClockIssue();const wall=Date.now.bind(Date),mono=performance.now.bind(performance);
      window.__a1RestoreClocks=()=>{Date.now=wall;delete performance.now;};
      OMJN.sampleClock("before warning gap");Date.now=()=>wall()+6000;Object.defineProperty(performance,"now",{configurable:true,value:()=>mono()+6000});OMJN.sampleClock("synthetic matching warning gap");
    })));
    expect(await page.evaluate(()=>OMJN.getClockStatus().issue)).toBeNull();
    expect(await page.evaluate(()=>OMJN.getClockStatus().gap?.elapsedMs)).toBeGreaterThanOrEqual(5000);
    await measurePhaseTarget(roles,"final","short-final-synthetic-gap",testInfo);
    expect(await page.evaluate(()=>OMJN.loadState().stateRevision)).toBe(revision);
  }finally{
    await Promise.all(roles.map(([,p])=>p.evaluate(()=>{if(window.__a1RestoreClocks){window.__a1RestoreClocks();delete window.__a1RestoreClocks;}}).catch(()=>{})));
    await viewer.close();await soundboard.close();
  }
  expect(errors).toEqual([]);
});
