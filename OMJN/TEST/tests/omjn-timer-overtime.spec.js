const { test, expect } = require("./omjn-browser-fixtures");
const {
  addPerformerFromFirstOpenSlot,
  endCurrentToSplash,
  openViewerPage,
  seedCurrentTimerState,
  startNextPerformer,
  watchPageErrors,
} = require("./omjn-test-helpers");

test.describe("OMJN TEST timer overtime", () => {
  test.describe.configure({ timeout: 80000 });

  test("timer crossing zero triggers overtime flash, pulse, and repeat cue", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Zero Cross Test");

    const viewer = await openViewerPage(context, pageErrors);
    await startNextPerformer(page);
    await expect(viewer.locator("#nowName")).toContainText("Zero Cross Test", { timeout: 10000 });

    await seedCurrentTimerState(page, {
      baseDurationMs: 1500,
      elapsedMs: 0,
      running: true,
      phase: "LIVE",
      originalScheduledDurationMs: 1500,
    });

    await expect(viewer.locator("#vMainCard")).toHaveClass(/cue-overtime/, { timeout: 6000 });
    await expect.poll(async () => (
      await viewer.locator("#vMainCard").evaluate((node) => node.classList.contains("overtimeFlash"))
    ), { timeout: 6000 }).toBe(true);
    await expect.poll(async () => (
      await viewer.locator("#vMainCard").evaluate((node) => node.classList.contains("overtimeFlash"))
    ), { timeout: 5000 }).toBe(false);
    await expect(viewer.locator("#vMainCard")).toHaveClass(/cue-overtime/);
    await expect.poll(async () => (
      await viewer.locator("#vMainCard").evaluate((node) => node.classList.contains("overtimeFlash"))
    ), { timeout: 33000 }).toBe(true);

    expect(pageErrors).toEqual([]);
  });

  test("adding time while overtime clears warnings, updates ETA, and preserves completed timing detail", async ({ page, context }) => {
    const pageErrors = [];
    watchPageErrors(page, pageErrors);

    await page.goto("operator.html");
    await addPerformerFromFirstOpenSlot(page, "Overtime Recovery");
    await addPerformerFromFirstOpenSlot(page, "ETA Next");

    const viewer = await openViewerPage(context, pageErrors);
    await startNextPerformer(page);
    await expect(viewer.locator("#nowName")).toContainText("Overtime Recovery", { timeout: 10000 });

    await page.locator("#btnPauseResume").click();
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");

    await seedCurrentTimerState(page, {
      baseDurationMs: 5 * 60 * 1000,
      elapsedMs: 7 * 60 * 1000,
      running: false,
      phase: "PAUSED",
      originalScheduledDurationMs: 5 * 60 * 1000,
      transitionBufferSec: 0,
    });

    const queuedRow = page.locator(".queueItem").filter({ hasText: "ETA Next" }).first();
    const beforeEstEnd = (await page.locator("#kpiEstEnd").textContent())?.trim();

    await expect(page.locator("#timerLine")).toContainText("7:00 / 0:00");
    await expect(page.locator("#timerUpModal")).toBeVisible({ timeout: 3000 });
    await expect(queuedRow.locator(".qForecastInline")).not.toContainText("3m current");

    await page.locator("#btnTimerUpPlus5").click();

    await expect(page.locator("#timerLine")).toContainText("7:00 / 3:00");
    await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await expect(page.locator("#timerUpModal")).toBeHidden();
    await expect(page.locator("#kpiOvertimeSummary")).toBeHidden();
    await expect(viewer.locator("#vMainCard")).not.toHaveClass(/cue-overtime/);
    await expect(queuedRow.locator(".qForecastInline")).toContainText("3m current");
    await expect(page.locator(".queueItem").filter({ hasText: "Overtime Recovery" }).first()).toContainText("Plan 5:00 + 5:00 = 10:00");

    const afterEstEnd = (await page.locator("#kpiEstEnd").textContent())?.trim();
    expect(afterEstEnd).not.toBe(beforeEstEnd);

    await endCurrentToSplash(page);

    const completedSummary = page.locator("summary.queueDivider").filter({ hasText: "Completed / No Show" });
    await expect(completedSummary).toBeVisible();
    await completedSummary.click();

    const completedRow = page.locator(".doneQueue .queueItem").filter({ hasText: "Overtime Recovery" });
    await expect(completedRow).toContainText("Planned: 5:00");
    await expect(completedRow).toContainText("Added: +5:00");
    await expect(completedRow).toContainText("Scheduled: 10:00");
    await expect(completedRow).toContainText("Actual: 7:00");
    await expect(completedRow).toContainText("Over/Under: -3:00");

    expect(pageErrors).toEqual([]);
  });
});


test.describe("OMJN Phase 3F clock and timer recovery",()=>{
  test("clock jump warns without publishing; explicit recovery pauses at prior observed elapsed",async({page})=>{
    const {addPerformerFromFirstOpenSlot,startNextPerformer,openOperatorAdvancedSettings}=require("./omjn-test-helpers");
    await page.goto("operator.html");await addPerformerFromFirstOpenSlot(page,"Clock recovery");await startNextPerformer(page);
    await page.waitForTimeout(600);
    const before=await page.evaluate(()=>{const s=OMJN.loadState();return {revision:s.stateRevision,elapsed:OMJN.computeTimer(s).elapsedMs};});
    await page.evaluate(()=>{const original=Date.now.bind(Date);Date.now=()=>original()+60000;OMJN.sampleClock("test-jump");});
    await expect(page.locator("#statusBanner")).toContainText("CLOCK WARNING");
    expect(await page.evaluate(()=>OMJN.loadState().stateRevision)).toBe(before.revision);
    await openOperatorAdvancedSettings(page);await expect(page.locator("#btnClockPauseRecover")).toBeEnabled();
    page.once("dialog",d=>d.accept());await page.locator("#btnClockPauseRecover").click();
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().phase)).toBe("PAUSED");
    const elapsed=await page.evaluate(()=>OMJN.computeTimer(OMJN.loadState()).elapsedMs);
    expect(elapsed).toBeGreaterThanOrEqual(0);expect(elapsed).toBeLessThan(before.elapsed+2000);
    expect(await page.evaluate(()=>OMJN.getClockStatus().issue)).toBeNull();
  });
  test("historical running segment restores paused at capture while same running anchor is preserved",async({page})=>{
    await page.goto("operator.html");
    const result=await page.evaluate(()=>{
      const s=OMJN.defaultState();s.currentSlotId="fixture";s.phase="LIVE";s.timer.running=true;s.timer.startedAt=10000;s.timer.elapsedMs=2000;
      const snap=JSON.parse(OMJN.captureHistorySnapshot(s,13000));
      const same=OMJN.prepareHistoryTimer(JSON.parse(JSON.stringify(snap)),s);
      const other=OMJN.prepareHistoryTimer(snap,OMJN.defaultState());
      return {same:same.timer.running,paused:other.phase,elapsed:other.timer.elapsedMs,captureRemoved:!("historyTimerCapturedAt" in other)};
    });
    expect(result).toEqual({same:true,paused:"PAUSED",elapsed:5000,captureRemoved:true});
  });
});


test.describe("OMJN Phase 3F clock fault boundaries",()=>{
  test("backward wall clock jump clamps elapsed and does not publish; recovery is fenced by timer segment",async({page})=>{
    const {openOperatorAdvancedSettings}=require("./omjn-test-helpers");
    await page.goto("operator.html");await addPerformerFromFirstOpenSlot(page,"Backward clock");await startNextPerformer(page);
    await page.waitForTimeout(600);
    const revision=await page.evaluate(()=>OMJN.loadState().stateRevision);
    const result=await page.evaluate(()=>{
      const real=Date.now.bind(Date);window.__qaRestoreClock=()=>{Date.now=real;};
      Date.now=()=>real()-60000;
      const issue=OMJN.sampleClock("backward injection").issue;
      return {drift:issue?.driftMs,elapsed:OMJN.computeTimer(OMJN.loadState()).elapsedMs};
    });
    expect(result.drift).toBeLessThan(-59000);expect(result.elapsed).toBeGreaterThanOrEqual(0);
    expect(await page.evaluate(()=>OMJN.loadState().stateRevision)).toBe(revision);
    await page.locator("#btnPauseResume").click();await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
    await openOperatorAdvancedSettings(page);await expect(page.locator("#btnClockPauseRecover")).toBeDisabled();
    await page.evaluate(()=>{window.__qaRestoreClock();OMJN.sampleClock("restore clock");});
    expect(await page.evaluate(()=>OMJN.loadState().phase)).toBe("PAUSED");
  });
  test("matching elapsed wall and monotonic gap reconciles without clock warning or state rewrite",async({page})=>{
    await page.goto("operator.html");await addPerformerFromFirstOpenSlot(page,"Gap clock");await startNextPerformer(page);
    const result=await page.evaluate(()=>{
      const wall=Date.now.bind(Date),mono=performance.now.bind(performance),before=OMJN.loadState().stateRevision;
      Date.now=()=>wall()+15000;Object.defineProperty(performance,"now",{configurable:true,value:()=>mono()+15000});
      const status=OMJN.sampleClock("synthetic scheduling gap");
      const after=OMJN.loadState().stateRevision;
      Date.now=wall;delete performance.now;
      OMJN.sampleClock("restore test clocks");OMJN.acknowledgeClockIssue();
      return {status,before,after};
    });
    expect(result.status.issue).toBeNull();expect(result.status.gap.elapsedMs).toBeGreaterThanOrEqual(15000);
    expect(result.after).toBe(result.before);
  });
  test("real undo of completed performer restores earlier running segment paused",async({page})=>{
    await page.goto("operator.html");await addPerformerFromFirstOpenSlot(page,"Historical performer");await startNextPerformer(page);
    await page.waitForTimeout(700);await endCurrentToSplash(page);
    const before=await page.evaluate(()=>OMJN.loadState().stateRevision);
    await page.waitForTimeout(500);
    page.once("dialog",d=>d.accept());
    await page.locator("#btnUndo").click();
    await expect.poll(()=>page.evaluate(()=>OMJN.loadState().phase)).toBe("PAUSED");
    const result=await page.evaluate(()=>{const s=OMJN.loadState();return {rev:s.stateRevision,running:s.timer.running,elapsed:s.timer.elapsedMs,slot:OMJN.computeCurrent(s)?.displayName,marker:"historyTimerCapturedAt" in s};});
    expect(result.rev).toBeGreaterThan(before);expect(result.running).toBe(false);expect(result.elapsed).toBeGreaterThan(0);
    expect(result.elapsed).toBeLessThan(10000);expect(result.slot).toBe("Historical performer");expect(result.marker).toBe(false);
  });
});
