const {test,expect}=require("./omjn-browser-fixtures");
const {openOperatorAdvancedSettings,openSoundboardSettings}=require("./omjn-test-helpers");

test.describe("OMJN Phase 4B shared workspace appearance",()=>{
  test("theme is shared across Operator and Soundboard, independent of Viewer and canonical show state, and restored after reload",async({page,context})=>{
    await page.goto("operator.html");
    const soundboard=await context.newPage(),viewer=await context.newPage();
    await soundboard.goto("soundboard.html");await viewer.goto("viewer.html");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    await expect(soundboard.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    await expect(viewer.locator("body")).not.toHaveAttribute("data-workspace-theme",/./);
    const read=()=>page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("showState.v1")));
    const before=await read();
    const viewerColor=await viewer.locator("body").evaluate(el=>getComputedStyle(el).color);
    await openOperatorAdvancedSettings(page);
    await page.locator("#workspaceTheme").selectOption("light");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
    await expect(soundboard.locator("body")).toHaveAttribute("data-workspace-theme","light");
    expect(await viewer.locator("body").evaluate(el=>getComputedStyle(el).color)).toBe(viewerColor);
    expect(await read()).toBe(before);
    await page.locator("#btnCloseSettings").click();
    await page.reload();
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
    await openSoundboardSettings(soundboard);
    await soundboard.locator("#workspaceTheme").selectOption("dark");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    await expect(soundboard.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    await expect(viewer.locator("body")).not.toHaveAttribute("data-workspace-theme",/./);
  });
  test("invalid workspace preference falls back without changing or deleting legacy data",async({page})=>{
    await page.addInitScript(()=>localStorage.setItem("omjn.test.workspace.appearance.v1","{invalid"));
    await page.goto("operator.html");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    expect(await page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("workspace.appearance.v1")))).toBe("{invalid");
    await openOperatorAdvancedSettings(page);
    await expect(page.locator("#workspaceTheme")).toHaveValue("dark");
    await page.locator("#workspaceTheme").selectOption("light");
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem(OMJN.scopedKey("workspace.appearance.v1"))))).toEqual({version:1,theme:"light"});
  });
  test("failed appearance save retains previous rendered and stored setting",async({page})=>{
    await page.goto("operator.html");await openOperatorAdvancedSettings(page);
    await page.evaluate(()=>{const save=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===OMJN.scopedKey("workspace.appearance.v1"))throw new DOMException("QA","QuotaExceededError");return save.call(this,k,v);};});
    await page.locator("#workspaceTheme").selectOption("light");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    await expect(page.locator("#workspaceTheme")).toHaveValue("dark");
    await expect(page.locator("#workspaceThemeStatus")).toContainText("previous setting retained");
    expect(await page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("workspace.appearance.v1")))).toBeNull();
  });
});
