const {test,expect}=require("./omjn-browser-fixtures");
const {addPerformerFromFirstOpenSlot,watchPageErrors,openOperatorAdvancedSettings}=require("./omjn-test-helpers");

const transportIds=["btnStart","btnPauseResume","btnEnd","btnUndo","btnRedo","btnMinus30","btnPlus30","btnMinus1","btnPlus1","btnMinus5","btnPlus5","btnResetTime","btnViewerTimerToggle","timerLine"];
async function projection(page){
  return page.evaluate(()=>["showState.v1","operator.history.v1","operator.history.commit.v1","operator.history.unpaired.v1","workspace.layout.v1"].map(key=>localStorage.getItem(OMJN.scopedKey(key))));
}
async function setup(page){
  const errors=[];watchPageErrors(page,errors);
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T18:00:00-05:00");});
  await page.route("https://**/*",route=>route.abort());
  await page.goto("operator.html");
  await expect(page.locator("body")).toHaveAttribute("data-operator-ownership","active");
  await addPerformerFromFirstOpenSlot(page,"A1 workspace performer","Private note retained");
  await expect(page.locator("#queue .qInlineSavedChip")).toHaveCount(0);
  return errors;
}
async function evidence(page,testInfo,name){
  const g=await page.evaluate(ids=>{
    const rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
    const strip=document.querySelector("#operatorTransport");
    return {viewport:{width:innerWidth,height:innerHeight},mode:document.body.dataset.workspaceMode,scroll:document.body.dataset.workspaceScroll,sticky:document.body.dataset.workspaceSticky,theme:document.body.dataset.workspaceTheme,density:document.body.dataset.workspaceDensity,pageWidth:document.documentElement.scrollWidth,transport:rect(strip),queue:rect(document.querySelector("#leftCard")),detail:rect(document.querySelector("#operatorLivePanel")),rows:[...document.querySelectorAll("#queue > .queueItem")].slice(0,3).map(rect),controls:ids.map(id=>({id,count:document.querySelectorAll("#"+id).length,inside:strip.contains(document.getElementById(id)),...rect(document.getElementById(id))}))};
  },transportIds);
  await testInfo.attach(name+"-geometry",{body:JSON.stringify(g,null,2),contentType:"application/json"});
  await testInfo.attach(name+"-viewport",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  expect(g.pageWidth).toBeLessThanOrEqual(g.viewport.width+1);
  for(const c of g.controls){
    expect(c.count,c.id).toBe(1);expect(c.inside,c.id).toBe(true);
    expect(c.width,c.id).toBeGreaterThan(0);expect(c.height,c.id).toBeGreaterThan(0);
    expect(c.left,c.id).toBeGreaterThanOrEqual(g.transport.left-1);
    expect(c.right,c.id).toBeLessThanOrEqual(g.transport.right+1);
    expect(c.bottom,c.id).toBeLessThanOrEqual(g.transport.bottom+1);
  }
  return g;
}
for(const theme of ["dark","light"]){
  test("A1 workspace populated "+theme+" standard, split and shallow geometry",async({page},testInfo)=>{
    const errors=await setup(page);const before=await projection(page);
    if(theme==="light"){
      await openOperatorAdvancedSettings(page);
      await page.locator("#workspaceTheme").selectOption("light");
      await page.locator("#btnCloseSettings").click();
    }
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme",theme);
    for(const size of [{width:1440,height:900},{width:960,height:1080},{width:1536,height:322}]){
      await page.setViewportSize(size);
      await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","split");
      await expect(page.locator("body")).toHaveAttribute("data-workspace-scroll",size.height===322?"document":"panels");
      const g=await evidence(page,testInfo,theme+"-"+size.width+"x"+size.height);
      expect(g.queue.right).toBeLessThan(g.detail.left);
      await page.locator("#queue > .paperSlotEmpty").nth(8).scrollIntoViewIfNeeded();
      await expect(page.locator("#btnStart")).toBeVisible();
      const top=await page.locator("#operatorTransport").boundingBox();
      expect(top.y).toBeGreaterThanOrEqual(-1);expect(top.y+top.height).toBeLessThanOrEqual(size.height+1);
    }
    expect(await projection(page)).toEqual(before);expect(errors).toEqual([]);
  });
}

test("A1 workspace splitter, collapse, density and ownership are presentation only",async({page,context},testInfo)=>{
  const errors=await setup(page);const before=await projection(page);
  const splitter=page.getByRole("separator",{name:"Queue width"});
  await expect(splitter).toBeVisible();
  const initial=Number(await splitter.getAttribute("aria-valuenow"));
  await splitter.focus();await page.keyboard.press("ArrowLeft");
  await expect(splitter).toHaveAttribute("aria-valuenow",String(initial-2));
  await page.keyboard.press("Space");
  const box=await splitter.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+Math.min(50,box.height/2));
  await page.mouse.down();await page.mouse.move(box.x-45,box.y+Math.min(50,box.height/2),{steps:4});await page.mouse.up();
  expect(Number(await splitter.getAttribute("aria-valuenow"))).toBeLessThan(initial-2);
  const row=page.locator("#queue > .queueItem").first();
  await row.locator(".qName").scrollIntoViewIfNeeded();
  const old=await row.boundingBox();await row.locator(".qName").hover();
  const hovered=await row.boundingBox();expect(Math.abs(old.height-hovered.height)).toBeLessThanOrEqual(1);
  await page.locator("#btnWorkspaceCollapse").click();
  await expect(page.locator("#operatorLivePanel")).toBeHidden();await expect(splitter).toBeHidden();
  await expect(page.locator("#btnWorkspaceCollapse")).toHaveAttribute("aria-expanded","false");
  await evidence(page,testInfo,"collapsed");
  await page.locator("#btnWorkspaceCollapse").click();await expect(splitter).toBeVisible();
  await page.locator("#btnSettings").click();
  await page.getByRole("tab",{name:"Workspace"}).click();
  await page.locator("#workspaceDensity").selectOption("spacious");
  await expect(page.locator("body")).toHaveAttribute("data-workspace-density","spacious");
  await page.locator("#btnCloseSettings").click();await evidence(page,testInfo,"spacious");
  const standby=await context.newPage();
  try{await standby.goto("operator.html");await expect(standby.locator("body")).toHaveAttribute("data-operator-ownership","standby");expect(await standby.locator("body > .container").evaluate(el=>el.inert)).toBe(true);await expect(standby.locator("#btnAcquireOperator")).toBeVisible();}finally{await standby.close();}
  expect(await projection(page)).toEqual(before);expect(errors).toEqual([]);
});

test.describe("A1 E02-04 native emulated touch and Settings",()=>{
  test.use({contextOptions:{hasTouch:true}});
  test("390x844 selection, inline Cancel and all six tabs",async({page},testInfo)=>{
    const errors=await setup(page);const before=await projection(page);
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","stack");
    const row=page.locator("#queue > .queueItem").filter({hasText:"A1 workspace performer"});
    await row.locator(".qName").tap();await expect(row).toHaveClass(/isWorkspaceSelected/);
    await row.getByRole("button",{name:"Edit",exact:true}).tap();
    await expect(row.locator(".qExpander")).toBeVisible();
    await row.locator(".qExpander input[type=text]").first().fill("Discard this draft");
    await row.locator(".qActionCancel").tap();await expect(row.locator(".qExpander")).toHaveCount(0);
    await expect(row).toContainText("A1 workspace performer");expect(await projection(page)).toEqual(before);
    await evidence(page,testInfo,"touch-queue");
    await page.locator("#btnSettings").tap();await expect(page.locator("#btnCloseSettings")).toBeFocused();
    for(const tab of ["Viewer","Timer","Visualizer","Crowd","Advanced","Workspace"]){
      await page.getByRole("tab",{name:tab,exact:true}).tap();
      await expect(page.getByRole("tab",{name:tab,exact:true})).toHaveAttribute("aria-selected","true");
      await expect(page.getByRole("tabpanel",{name:tab,exact:true})).toBeVisible();
      await testInfo.attach("touch-settings-"+tab,{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
    }
    await page.getByRole("tab",{name:"Workspace"}).focus();await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab",{name:"Advanced"})).toBeFocused();
    await page.keyboard.press("Tab");await expect(page.locator("#workspaceTheme")).toBeFocused();
    await page.keyboard.press("Escape");await expect(page.locator("#settingsModal")).toBeHidden();await expect(page.locator("#btnSettings")).toBeFocused();
    expect(await projection(page)).toEqual(before);expect(errors).toEqual([]);
  });
});


// DYN-23 / E03: a deletion notice must remain in the viewport, including
// document-scroll fallback when the complete transport cannot stay sticky.
test("A1 actionable Undo remains reachable in both themes across scroll modes",async({page},testInfo)=>{
  const errors=await setup(page);
  for(const theme of ["dark","light"]){
    if(theme==="light"){
      await page.setViewportSize({width:1440,height:900});
      await openOperatorAdvancedSettings(page);
      await page.locator("#workspaceTheme").selectOption("light");
      await page.locator("#btnCloseSettings").click();
    }
    for(const viewport of [{width:1440,height:900},{width:1536,height:322},{width:390,height:844}]){
      await page.setViewportSize(viewport);
      const blanks=page.locator("#queue > .paperSlotEmpty");
      const count=await blanks.count();
      const target=page.locator('#queue > .paperSlotEmpty[data-paper-slot="10"]');
      await expect(target).toHaveCount(1);
      const before=await page.evaluate(()=>OMJN.loadState().queue.map(x=>x.id));
      page.once("dialog",dialog=>dialog.accept());
      await target.locator(".qActionDeleteBlank").click();
      const notice=page.locator("#queueUndoNotice");
      await expect(notice).toBeInViewport({ratio:0.99});
      await expect(blanks).toHaveCount(count-1);
      const geometry=await notice.evaluate(el=>{
        const rect=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};
        const button=document.getElementById("btnQueueUndoNotice");
        const r=button.getBoundingClientRect();
        return {notice:rect(el),undo:rect(button),strip:rect(document.getElementById("operatorTransport")),sticky:document.body.dataset.workspaceSticky,mode:document.body.dataset.workspaceScroll,viewport:{width:innerWidth,height:innerHeight},ownedRoot:!!el.closest("body > .operatorWorkspace"),hit:button.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))};
      });
      const name=theme+"-undo-"+viewport.width+"x"+viewport.height;
      await testInfo.attach(name+"-geometry",{body:JSON.stringify(geometry,null,2),contentType:"application/json"});
      await testInfo.attach(name+"-viewport",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
      expect(geometry.ownedRoot).toBe(true);
      expect(geometry.hit).toBe(true);
      expect(geometry.notice.top).toBeGreaterThanOrEqual(-1);
      expect(geometry.notice.bottom).toBeLessThanOrEqual(viewport.height+1);
      if(geometry.sticky==="true") expect(geometry.strip.top).toBeGreaterThanOrEqual(geometry.notice.bottom-1);
      await page.locator("#btnQueueUndoNotice").click();
      await expect(notice).toBeHidden();
      await expect(blanks).toHaveCount(count);
      expect(await page.evaluate(()=>OMJN.loadState().queue.map(x=>x.id))).toEqual(before);
    }
  }
  expect(errors).toEqual([]);
});


// E03: deliberately exercise the real due reminder and shared refresh
// together with the short-lived deletion Undo, including history scrolling.
test("A1 Last Call and refresh reserve space for native deletion Undo",async({page},testInfo)=>{
  const errors=await setup(page);
  const row=page.locator("#queue > .queueItem").filter({hasText:"A1 workspace performer"});
  const before=await page.evaluate(()=>OMJN.loadState().queue.map(x=>x.id));
  await page.setViewportSize({width:1536,height:322});
  await page.evaluate(()=>{window.__OMJN_TEST_LAST_CALL_NOW_MS=Date.parse("2026-04-18T23:50:00-05:00");});
  const lastCall=page.locator("#lastCallPrompt");
  await expect(lastCall).toBeVisible();
  await page.evaluate(()=>OMJN.promptOpenTabsToRefresh({sourceLabel:"Operator"}));
  const refresh=page.locator("#operatorRefreshDock > .omjnRefreshPrompt");
  await expect(refresh).toBeVisible();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-scroll","document");
  page.once("dialog",dialog=>dialog.accept());
  await row.locator(".qActionDelete").click();
  const notice=page.locator("#queueUndoNotice");
  await expect(notice).toBeVisible();
  const history=page.locator("summary.queueDivider").filter({hasText:"Completed / No Show / Deleted"});
  await history.click();
  await expect(page.locator(".doneQueue .queueItem").filter({hasText:"A1 workspace performer"})).toContainText("DELETED");
  const geometry=await page.evaluate(()=>{
    const rect=el=>{const r=el.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right};};
    const undo=document.getElementById("btnQueueUndoNotice"), r=undo.getBoundingClientRect();
    return {notice:rect(document.getElementById("queueUndoNotice")),lastCall:rect(document.getElementById("lastCallPrompt")),refresh:rect(document.querySelector("#operatorRefreshDock > .omjnRefreshPrompt")),hit:undo.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)),height:innerHeight};
  });
  expect(geometry.hit).toBe(true);
  expect(geometry.notice.top).toBeGreaterThanOrEqual(-1);
  expect(geometry.notice.bottom).toBeLessThanOrEqual(geometry.height+1);
  expect(geometry.refresh.bottom).toBeLessThanOrEqual(geometry.notice.top+1);
  expect(geometry.notice.bottom).toBeLessThanOrEqual(geometry.lastCall.top+1);
  await page.locator("#btnQueueUndoNotice").click();
  await expect(notice).toBeHidden();
  await expect(row).toBeVisible();
  expect(await page.evaluate(()=>OMJN.loadState().queue.map(x=>x.id))).toEqual(before);
  await expect(lastCall).toBeVisible();
  await expect(refresh).toBeVisible();
  await testInfo.attach("coexisting-feedback-geometry",{body:JSON.stringify(geometry,null,2),contentType:"application/json"});
  await page.setViewportSize({width:390,height:844});
  await page.locator("#btnLastCallSnooze").click();
  await expect(lastCall).toBeHidden();
  await refresh.locator('[data-action="dismiss"]').click();
  await expect(refresh).toBeHidden();
  expect(errors).toEqual([]);
});
