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
    return {viewport:{width:innerWidth,height:innerHeight},mode:document.body.dataset.workspaceMode,scroll:document.body.dataset.workspaceScroll,sticky:document.body.dataset.workspaceSticky,theme:document.body.dataset.workspaceTheme,density:document.body.dataset.workspaceDensity,pageWidth:document.documentElement.scrollWidth,header:rect(document.querySelector("#operatorWorkspaceHeader")),transport:rect(strip),timerCard:rect(strip.querySelector(".timerReadoutBlock")),identity:rect(strip.querySelector(".operatorTransportIdentity")),commands:rect(strip.querySelector(".operatorTransportCommands")),queue:rect(document.querySelector("#leftCard")),detail:rect(document.querySelector("#operatorLivePanel")),rows:[...document.querySelectorAll("#queue > .queueItem")].slice(0,3).map(rect),controls:ids.map(id=>({id,count:document.querySelectorAll("#"+id).length,inside:strip.contains(document.getElementById(id)),...rect(document.getElementById(id))}))};
  },transportIds);
  await testInfo.attach(name+"-geometry",{body:JSON.stringify(g,null,2),contentType:"application/json"});
  await testInfo.attach(name+"-viewport",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  expect(g.pageWidth).toBeLessThanOrEqual(g.viewport.width+1);
  if(g.viewport.width>=1040){
    expect(Math.abs((g.timerCard.left+g.timerCard.right-g.transport.left-g.transport.right)/2),"timer card center").toBeLessThanOrEqual(1);
    expect(g.identity.right).toBeLessThanOrEqual(g.timerCard.left);
    expect(g.commands.left).toBeGreaterThanOrEqual(g.timerCard.right);
  }
  for(const c of g.controls){
    expect(c.count,c.id).toBe(1);expect(c.inside,c.id).toBe(true);
    expect(c.width,c.id).toBeGreaterThan(0);expect(c.height,c.id).toBeGreaterThan(0);
    expect(c.left,c.id).toBeGreaterThanOrEqual(g.transport.left-1);
    expect(c.right,c.id).toBeLessThanOrEqual(g.transport.right+1);
    expect(c.bottom,c.id).toBeLessThanOrEqual(g.transport.bottom+1);
  }
  return g;
}
async function phoneTransportTargets(page,testInfo,name){
  const targets=await page.locator("#operatorTransport").evaluate(el=>Array.from(el.querySelectorAll(".liveActionRow button,.timerControlsRow button")).filter(b=>b.getClientRects().length).map(b=>{const r=b.getBoundingClientRect();return {id:b.id,label:b.textContent.trim(),left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};}));
  await testInfo.attach(name+"-targets",{body:JSON.stringify(targets,null,2),contentType:"application/json"});
  const width=await page.evaluate(()=>innerWidth);
  for(const b of targets){expect(b.width,b.id+" width").toBeGreaterThanOrEqual(44);expect(b.height,b.id+" height").toBeGreaterThanOrEqual(44);expect(b.left,b.id+" left").toBeGreaterThanOrEqual(-1);expect(b.right,b.id+" right").toBeLessThanOrEqual(width+1);}
  for(let i=0;i<targets.length;i++)for(let j=i+1;j<targets.length;j++){
    const a=targets[i],b=targets[j];
    expect(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1,a.id+" overlaps "+b.id).toBe(false);
  }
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
    for(const size of [{width:1440,height:900},{width:1920,height:1080},{width:960,height:1080},{width:1536,height:322}]){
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
  const after=await projection(page);
  expect(after.slice(0,4)).toEqual(before.slice(0,4));
  expect(JSON.parse(after[4]).lastUsed.operator).toMatchObject({density:"spacious",liveControlVisible:true});
  expect(errors).toEqual([]);
});

test.describe("A1 E02-04 native emulated touch and Settings",()=>{
  test.use({contextOptions:{hasTouch:true}});
  for(const theme of ["dark","light"]){
  test("390x844 selection, inline Cancel and all six tabs"+(theme==="light"?" (light)":""),async({page},testInfo)=>{
    const errors=await setup(page);const before=await projection(page);
    if(theme==="light"){
      await openOperatorAdvancedSettings(page);
      await page.locator("#workspaceTheme").selectOption("light");
      await page.locator("#btnCloseSettings").click();
    }
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme",theme);
    await page.setViewportSize({width:390,height:844});
    await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","stack");
    const row=page.locator("#queue > .queueItem").filter({hasText:"A1 workspace performer"});
    await row.locator(".qName").tap();await expect(row).toHaveClass(/isWorkspaceSelected/);
    await row.getByRole("button",{name:"Edit",exact:true}).tap();
    await expect(row.locator(".qExpander")).toBeVisible();
    await row.locator(".qExpander input[type=text]").first().fill("Discard this draft");
    await row.locator(".qActionCancel").tap();await expect(row.locator(".qExpander")).toHaveCount(0);
    await expect(row).toContainText("A1 workspace performer");expect(await projection(page)).toEqual(before);
    await row.locator(".qName").tap();
    await expect(row).toHaveClass(/isWorkspaceSelected/);
    const blankTrigger=page.locator("#queue > .paperSlotEmpty").first().getByRole("button",{name:"Insert special after this open slot"});
    await expect(blankTrigger).toHaveText("Special");
    await blankTrigger.scrollIntoViewIfNeeded();
    const triggerBox=await blankTrigger.boundingBox();
    expect(triggerBox).not.toBeNull();
    expect(triggerBox.width).toBeGreaterThanOrEqual(44);
    await row.locator(".qName").tap();
    const phoneName=theme==="dark"?"touch-queue":"light-touch-queue";
    const phone=await evidence(page,testInfo,phoneName);
    // Compare this exact populated fixture with its prior measured 370–375px
    // transport and 234–271px row; long/mixed rows may expand naturally.
    expect(phone.transport.height,"compact phone transport").toBeLessThan(350);
    expect(phone.rows[0].height,"compact populated row").toBeLessThan(234);
    await phoneTransportTargets(page,testInfo,phoneName);
    await page.locator("#btnSettings").tap();await expect(page.locator("#btnCloseSettings")).toBeFocused();
    for(const tab of ["Viewer","Timer","Visualizer","Crowd","Advanced","Workspace"]){
      await page.getByRole("tab",{name:tab,exact:true}).tap();
      await expect(page.getByRole("tab",{name:tab,exact:true})).toHaveAttribute("aria-selected","true");
      const panel=page.getByRole("tabpanel",{name:tab,exact:true});
      await expect(panel).toBeVisible();
      const geometry=await panel.evaluate(el=>{
        const rect=n=>{const r=n.getBoundingClientRect();return {top:r.top,bottom:r.bottom,left:r.left,right:r.right,width:r.width,height:r.height};};
        const modal=document.querySelector("#settingsModal .modalPanel");
        return {viewport:{width:innerWidth,height:innerHeight},panel:rect(el),modal:rect(modal),scrollWidth:el.scrollWidth,clientWidth:el.clientWidth,close:rect(document.getElementById("btnCloseSettings"))};
      });
      expect(geometry.modal.left).toBeGreaterThanOrEqual(-1);
      expect(geometry.modal.right).toBeLessThanOrEqual(geometry.viewport.width+1);
      expect(geometry.panel.left).toBeGreaterThanOrEqual(-1);
      expect(geometry.panel.right).toBeLessThanOrEqual(geometry.viewport.width+1);
      if(tab==="Timer"||tab==="Advanced")expect(geometry.scrollWidth,tab+" horizontal overflow").toBeLessThanOrEqual(geometry.clientWidth+2);
      const name=(theme==="dark"?"touch-settings-":"light-touch-settings-")+tab;
      await testInfo.attach(name+"-geometry",{body:JSON.stringify(geometry,null,2),contentType:"application/json"});
      await testInfo.attach(name,{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
    }
    await page.getByRole("tab",{name:"Workspace"}).focus();await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("tab",{name:"Advanced"})).toBeFocused();
    await page.keyboard.press("Tab");await expect(page.locator("#workspaceTheme")).toBeFocused();
    await page.keyboard.press("Escape");await expect(page.locator("#settingsModal")).toBeHidden();await expect(page.locator("#btnSettings")).toBeFocused();
    for(const width of [320,430]){
      await page.setViewportSize({width,height:844});
      await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","stack");
      await evidence(page,testInfo,phoneName+"-"+width);
      await phoneTransportTargets(page,testInfo,phoneName+"-"+width);
    }
    expect(await projection(page)).toEqual(before);expect(errors).toEqual([]);
  });
  }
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


// A1-L: prove the native Pause target and both tick-rendered labels
// survive actual UI updates. No DOM click, fake tick or retry.
test("A1 transport control nodes survive native pointer hold across real UI ticks",async({page},testInfo)=>{
  const errors=await setup(page);
  await page.setViewportSize({width:1280,height:720});
  page.once("dialog",dialog=>dialog.accept());
  await page.locator("#btnStart").click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  const before=await page.evaluate(()=>{const s=OMJN.loadState();return {phase:s.phase,revision:s.stateRevision,lineage:s.stateLineage};});
  expect(before.phase).toBe("LIVE");
  const label=page.locator("#btnPauseResumeLabel");
  await label.hover();
  const box=await label.boundingBox();
  expect(box).not.toBeNull();
  const point={x:box.x+box.width/2,y:box.y+box.height/2};
  await page.mouse.move(point.x,point.y);
  const initial=await page.evaluate(point=>{
    const button=document.getElementById("btnPauseResume"),label=document.getElementById("btnPauseResumeLabel"),viewer=document.getElementById("btnViewerTimerToggle");
    const probe={ticks:0,button,label,viewer,labelNode:label.firstChild,viewerNode:viewer.firstChild,events:[]};
    probe.listener=event=>probe.events.push(event.type);
    for(const type of ["pointerdown","pointerup","click"])button.addEventListener(type,probe.listener);
    probe.observer=new MutationObserver(()=>probe.ticks++);
    probe.observer.observe(document.getElementById("timerLine"),{childList:true,characterData:true,subtree:true});
    window.__OMJN_A1_TRANSPORT_PROBE=probe;
    return {hit:button.contains(document.elementFromPoint(point.x,point.y))};
  },point);
  expect(initial.hit).toBe(true);
  await page.mouse.down();
  let stable;
  try{
    await page.evaluate(()=>{window.__OMJN_A1_TRANSPORT_PROBE.ticks=0;});
    await expect.poll(()=>page.evaluate(()=>window.__OMJN_A1_TRANSPORT_PROBE.ticks)).toBeGreaterThanOrEqual(2);
    stable=await page.evaluate(point=>{
      const p=window.__OMJN_A1_TRANSPORT_PROBE;
      return {ticks:p.ticks,labelStable:p.labelNode===p.label.firstChild,viewerStable:p.viewerNode===p.viewer.firstChild,hit:p.button.contains(document.elementFromPoint(point.x,point.y)),connected:p.button.isConnected};
    },point);
  }finally{await page.mouse.up();}
  const events=await page.evaluate(()=>{
    const p=window.__OMJN_A1_TRANSPORT_PROBE;
    p.observer.disconnect();
    for(const type of ["pointerdown","pointerup","click"])p.button.removeEventListener(type,p.listener);
    delete window.__OMJN_A1_TRANSPORT_PROBE;
    return p.events;
  });
  await testInfo.attach("native-transport-tick",{body:JSON.stringify({before,point,stable,events},null,2),contentType:"application/json"});
  expect(stable).toMatchObject({labelStable:true,viewerStable:true,hit:true,connected:true});
  expect(events).toEqual(["pointerdown","pointerup","click"]);
  await expect(page.locator("#statusBanner")).toContainText("Phase: PAUSED");
  const paused=await page.evaluate(()=>{const s=OMJN.loadState();return {phase:s.phase,revision:s.stateRevision,lineage:s.stateLineage};});
  expect(paused).toEqual({phase:"PAUSED",revision:before.revision+1,lineage:before.lineage});
  await page.locator("#btnPauseResume").click();
  await expect(page.locator("#statusBanner")).toContainText("Phase: LIVE");
  expect(await page.evaluate(()=>OMJN.loadState().stateRevision)).toBe(before.revision+2);
  expect(errors).toEqual([]);
});

// Record actual ordinary and blank row dimensions, not the CSS min-height.
// The approved final numeric acceptance remains a separate decision.
test("A1 density controls measure real rows without clipping or hover reflow",async({page},testInfo)=>{
  const errors=await setup(page);
  await addPerformerFromFirstOpenSlot(page,"Density second");
  await addPerformerFromFirstOpenSlot(page,"Density ordinary");
  await expect(page.locator("#queue .qInlineSavedChip")).toHaveCount(0);
  const before=await projection(page);
  const row=page.locator("#queue > .queueItem").filter({hasText:"Density ordinary"});
  const measurements={};
  for(const density of ["compact","normal","spacious"]){
    await page.locator("#btnSettings").click();
    await page.getByRole("tab",{name:"Workspace",exact:true}).click();
    await page.locator("#workspaceDensity").selectOption(density);
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density",density);
    await page.locator("#btnCloseSettings").click();
    await row.locator(".qName").scrollIntoViewIfNeeded();
    await page.mouse.move(0,0);
    const beforeHover=await row.boundingBox();
    // Playwright visibility alone ignores opacity. Inspect the native action
    // group before hover, with no selected row or special menu.
    expect(await row.locator(".qActionGrid").evaluate(el=>({opacity:getComputedStyle(el).opacity,visibility:getComputedStyle(el).visibility}))).toEqual({opacity:"1",visibility:"visible"});
    await expect(row.getByRole("button",{name:"Edit",exact:true})).toBeVisible();
    await expect(row.getByRole("button",{name:"Insert Special",exact:true})).toBeVisible();
    await row.locator(".qName").hover();
    const data=await row.evaluate(el=>{
      const rect=n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const blank=document.querySelector("#queue > .paperSlotEmpty");
      return {row:rect(el),blank:rect(blank),neighbor:rect(el.nextElementSibling),controls:[...el.querySelectorAll(".qActions button,.qDeleteColumn button,.qMoveColumn button")].map(b=>({name:b.textContent,disabled:b.disabled,scrollWidth:b.scrollWidth,clientWidth:b.clientWidth,...rect(b)})),blankSpecial:rect(blank.querySelector(".qBlankSpecialTrigger")),header:rect(document.getElementById("operatorWorkspaceHeader")),transport:rect(document.getElementById("operatorTransport"))};
    });
    measurements[density]=data;
    expect(Math.abs(beforeHover.height-data.row.height)).toBeLessThanOrEqual(1);
    expect(data.row.bottom).toBeLessThanOrEqual(data.neighbor.top+1);
    expect(data.blankSpecial.width).toBeGreaterThanOrEqual(44);
    for(const c of data.controls){
      expect(c.width,c.name).toBeGreaterThan(0);
      expect(c.height,c.name).toBeGreaterThan(0);
      expect(c.left,c.name).toBeGreaterThanOrEqual(data.row.left-1);
      expect(c.right,c.name).toBeLessThanOrEqual(data.row.right+1);
      expect(c.top,c.name).toBeGreaterThanOrEqual(data.row.top-1);
      expect(c.bottom,c.name).toBeLessThanOrEqual(data.row.bottom+1);
      expect(c.scrollWidth,c.name).toBeLessThanOrEqual(c.clientWidth+1);
    }
    await testInfo.attach("density-"+density+"-viewport",{body:await page.screenshot({animations:"disabled"}),contentType:"image/png"});
  }
  await testInfo.attach("actual-density-geometry",{body:JSON.stringify(measurements,null,2),contentType:"application/json"});
  for(const kind of ["row","blank"]){
    expect(measurements.normal[kind].height-measurements.compact[kind].height,kind+" compact-to-normal actual height").toBeGreaterThanOrEqual(4);
    expect(measurements.spacious[kind].height-measurements.normal[kind].height,kind+" normal-to-spacious actual height").toBeGreaterThanOrEqual(4);
  }
  const after=await projection(page);
  expect(after.slice(0,4)).toEqual(before.slice(0,4));
  expect(JSON.parse(after[4]).lastUsed.operator.density).toBe("spacious");
  expect(errors).toEqual([]);
});


async function openWorkspace(page){
  await page.locator("#btnSettings").click();
  await page.getByRole("tab",{name:"Workspace",exact:true}).click();
}
async function savedWorkspace(page){
  return page.evaluate(()=>JSON.parse(localStorage.getItem(OMJN.scopedKey("workspace.layout.v1"))||"null"));
}
test("A1-M saves intended layout and named workspaces without operational writes",async({page,context})=>{
  const errors=await setup(page),before=await projection(page);
  expect(before[4]).toBeNull();
  await page.evaluate(()=>localStorage.setItem("omjn.prod.workspace.layout.v1","production sentinel"));
  await openWorkspace(page);
  await page.locator("#workspaceDensity").selectOption("compact");
  await expect(page.locator("#workspaceLayoutStatus")).toContainText("Workspace saved");
  await page.locator("#workspaceSplit").focus();
  await page.keyboard.press("End");
  await expect.poll(async()=> (await savedWorkspace(page)).lastUsed.operator.queueRatio).toBe(.75);
  await page.locator("#workspacePresetName").fill("Stage layout");
  await page.locator("#btnWorkspaceSavePreset").click();
  await expect.poll(async()=> (await savedWorkspace(page)).named.length).toBe(1);
  const preset=(await savedWorkspace(page)).named[0];
  await page.locator("#workspacePresetName").fill("Stage renamed");
  await page.locator("#btnWorkspaceRenamePreset").click();
  await expect.poll(async()=> (await savedWorkspace(page)).named[0].name).toBe("Stage renamed");
  expect((await savedWorkspace(page)).named[0].id).toBe(preset.id);
  await page.locator("#workspaceDensity").selectOption("spacious");
  await expect.poll(async()=> (await savedWorkspace(page)).lastUsed.operator.density).toBe("spacious");
  await page.locator("#workspaceApplyTheme").uncheck();
  await page.locator("#btnWorkspaceLoadPreset").click();
  await expect.poll(async()=> (await savedWorkspace(page)).lastUsed.operator.density).toBe("compact");
  await expect(page.locator("#workspacePresetThemeStatus")).toContainText("theme unchanged");
  await page.locator("#btnCloseSettings").click();
  const persisted=await savedWorkspace(page);
  await page.setViewportSize({width:390,height:844});
  await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","stack");
  expect(await savedWorkspace(page)).toEqual(persisted);
  await page.reload();
  await expect(page.locator("body")).toHaveAttribute("data-workspace-density","compact");
  await page.setViewportSize({width:1536,height:900});
  await expect(page.locator("body")).toHaveAttribute("data-workspace-mode","split");
  await openWorkspace(page);
  await expect(page.locator("#workspaceSplit")).toHaveValue("75");
  await page.locator("#workspacePreset").selectOption(preset.id);
  page.once("dialog",d=>d.dismiss());
  await page.locator("#btnWorkspaceDeletePreset").click();
  expect((await savedWorkspace(page)).named.length).toBe(1);
  page.once("dialog",d=>d.accept());
  await page.locator("#btnWorkspaceDeletePreset").click();
  await expect.poll(async()=> (await savedWorkspace(page)).named.length).toBe(0);
  await page.locator("#btnCloseSettings").click();
  expect((await projection(page)).slice(0,4)).toEqual(before.slice(0,4));
  expect(await page.evaluate(()=>localStorage.getItem("omjn.prod.workspace.layout.v1"))).toBe("production sentinel");
  expect(errors).toEqual([]);
});
test("A1-M invalid records stay byte-exact until explicit recovery; failed writes retain layout",async({page})=>{
  const errors=await setup(page),before=await projection(page);
  const future='{"version":99,"unknown":"preserve"}';
  await page.evaluate(raw=>localStorage.setItem(OMJN.scopedKey("workspace.layout.v1"),raw),future);
  await page.reload();
  await expect(page.locator("#workspaceLayoutNotice")).toContainText("unsupported");
  expect((await projection(page))[4]).toBe(future);
  await openWorkspace(page);
  await page.locator("#workspaceDensity").selectOption("spacious");
  await expect(page.locator("#workspaceLayoutStatus")).toContainText("not saved");
  expect((await projection(page))[4]).toBe(future);
  page.once("dialog",d=>d.dismiss());await page.locator("#btnWorkspaceLayoutReset").click();
  expect((await projection(page))[4]).toBe(future);
  page.once("dialog",d=>d.accept());await page.locator("#btnWorkspaceLayoutReset").click();
  await expect(page.locator("#workspaceLayoutStatus")).toContainText("layout reset");
  const prior=await savedWorkspace(page);
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){if(k===OMJN.scopedKey("workspace.layout.v1"))throw new DOMException("QA","QuotaExceededError");return set.call(this,k,v);};
  });
  await page.locator("#workspaceDensity").selectOption("compact");
  await expect(page.locator("#workspaceLayoutStatus")).toContainText("not saved");
  await expect(page.locator("#workspaceDensity")).toHaveValue("normal");
  expect(await savedWorkspace(page)).toEqual(prior);
  expect((await projection(page)).slice(0,4)).toEqual(before.slice(0,4));
  expect(errors).toEqual([]);
});
test("A1-M external layout change waits for an open inline draft and never discards it",async({page,context})=>{
  const errors=await setup(page),before=await projection(page);
  const other=await context.newPage();
  try{
    await other.goto("viewer.html");
    const row=page.locator("#queue > .queueItem").filter({hasText:"A1 workspace performer"});
    await row.getByRole("button",{name:"Edit",exact:true}).click();
    await row.locator(".qExpander input[type=text]").first().fill("Keep draft");
    await other.evaluate(()=>localStorage.setItem(OMJN.scopedKey("workspace.layout.v1"),JSON.stringify({version:1,revision:1,lastUsed:{operator:{density:"spacious",queueRatio:.6,liveControlVisible:false}},named:[]})));
    await page.evaluate(()=>window.dispatchEvent(new Event("focus")));
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density","normal");
    await expect(row.locator(".qExpander input[type=text]").first()).toHaveValue("Keep draft");
    await row.locator(".qActionCancel").click();
    await expect(page.locator("body")).toHaveAttribute("data-workspace-density","spacious");
    await expect(page.locator("#operatorLivePanel")).toBeHidden();
    expect((await projection(page)).slice(0,4)).toEqual(before.slice(0,4));
  }finally{await other.close();}
  expect(errors).toEqual([]);
});

test("A1-M separately reported theme failure preserves the successful layout and other scoped preferences",async({page})=>{
  const errors=await setup(page),before=await projection(page);
  const sentinels=await page.evaluate(()=>{
    const values={"sb.ui.v1":'{"compact":true,"stickyControls":false,"repeatClickLayers":true}',"sb.embedWidth.v1":"517"};
    for(const [key,value] of Object.entries(values))localStorage.setItem(OMJN.scopedKey(key),value);
    return values;
  });
  await openOperatorAdvancedSettings(page);
  await page.locator("#workspaceTheme").selectOption("light");
  await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
  await page.getByRole("tab",{name:"Workspace",exact:true}).click();
  await page.locator("#workspaceDensity").selectOption("compact");
  await expect.poll(async()=> (await savedWorkspace(page)).lastUsed.operator.density).toBe("compact");
  await page.locator("#workspacePresetName").fill("Light stage");
  await page.locator("#btnWorkspaceSavePreset").click();
  await expect.poll(async()=> (await savedWorkspace(page)).named[0]?.theme).toBe("light");
  await page.getByRole("tab",{name:"Advanced",exact:true}).click();
  await page.locator("#workspaceTheme").selectOption("dark");
  await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
  const priorTheme=await page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("workspace.appearance.v1")));
  await page.getByRole("tab",{name:"Workspace",exact:true}).click();
  await page.locator("#workspaceDensity").selectOption("spacious");
  await expect.poll(async()=> (await savedWorkspace(page)).lastUsed.operator.density).toBe("spacious");
  await page.locator("#workspaceApplyTheme").check();
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    window.__qaRestoreAppearanceWrite=()=>{Storage.prototype.setItem=set;};
    Storage.prototype.setItem=function(k,v){if(k===OMJN.scopedKey("workspace.appearance.v1"))throw new DOMException("QA","QuotaExceededError");return set.call(this,k,v);};
  });
  try{
    await page.locator("#btnWorkspaceLoadPreset").click();
    await expect(page.locator("#workspacePresetThemeStatus")).toContainText("shared theme not saved");
    expect((await savedWorkspace(page)).lastUsed.operator.density).toBe("compact");
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","dark");
    expect(await page.evaluate(()=>localStorage.getItem(OMJN.scopedKey("workspace.appearance.v1")))).toBe(priorTheme);
  }finally{await page.evaluate(()=>window.__qaRestoreAppearanceWrite());}
  await page.locator("#btnWorkspaceLoadPreset").click();
  await expect(page.locator("#workspacePresetThemeStatus")).toContainText("shared theme saved separately");
  await expect(page.locator("body")).toHaveAttribute("data-workspace-theme","light");
  expect((await projection(page)).slice(0,4)).toEqual(before.slice(0,4));
  expect(await page.evaluate(keys=>Object.fromEntries(keys.map(key=>[key,localStorage.getItem(OMJN.scopedKey(key))])),Object.keys(sentinels))).toEqual(sentinels);
  expect(errors).toEqual([]);
});


// Real mixed-population fixture: existing native add routes, both themes,
// no application test hooks or forced clicks. Keep content-driven expansion.
test("A1-V mixed show responsive geometry in both themes",async({page},testInfo)=>{
  test.setTimeout(90000);
  const {addIntermissionAfterFirstOpenSlot,addHouseBandMember,addHouseBandSetAfterFirstOpenSlot,addGraphicAdAfterFirstOpenSlot,addAllStarJamAfterFirstOpenSlot,enableSponsorAdSlots}=require("./omjn-test-helpers");
  const errors=await setup(page);
  await addPerformerFromFirstOpenSlot(page,"A longer performer name with stage notes","Acoustic guitar and vocal microphone");
  await enableSponsorAdSlots(page);
  await addHouseBandMember(page,"Mixed stage guitarist","guitar");
  await addHouseBandSetAfterFirstOpenSlot(page,"Mixed stage guitarist");
  await addIntermissionAfterFirstOpenSlot(page,"Stage change intermission","Thank you to our audience and bartenders");
  await addGraphicAdAfterFirstOpenSlot(page,"Mixed sponsor graphic");
  await addAllStarJamAfterFirstOpenSlot(page,"Mixed All Star finale","Untimed group performance");
  const before=await projection(page);
  for(const theme of ["dark","light"]){
    await page.setViewportSize({width:1440,height:900});
    await openOperatorAdvancedSettings(page);await page.locator("#workspaceTheme").selectOption(theme);await page.locator("#btnCloseSettings").click();
    await expect(page.locator("body")).toHaveAttribute("data-workspace-theme",theme);
    for(const size of [{width:1440,height:900},{width:960,height:1080},{width:1536,height:322},{width:390,height:844}]){
      await page.setViewportSize(size);
      await expect(page.locator("body")).toHaveAttribute("data-workspace-mode",size.width===390?"stack":"split");
      const name="mixed-"+theme+"-"+size.width+"x"+size.height;
      await evidence(page,testInfo,name);
      const rows=await page.locator("#queue > .queueItem:not(.paperSlotEmpty)").evaluateAll(nodes=>nodes.map(el=>{
        const r=el.getBoundingClientRect();
        const controls=Array.from(el.querySelectorAll("button")).filter(b=>b.getClientRects().length).map(b=>{const q=b.getBoundingClientRect();return {label:b.getAttribute("aria-label")||b.title||b.textContent.trim(),left:q.left,right:q.right,top:q.top,bottom:q.bottom,width:q.width,height:q.height};});
        return {type:el.dataset.slotType,text:el.querySelector(".qName")?.textContent,rect:{left:r.left,right:r.right,top:r.top,bottom:r.bottom,height:r.height,width:r.width},controls};
      }));
      await testInfo.attach(name+"-rows",{body:JSON.stringify(rows,null,2),contentType:"application/json"});
      expect(rows.length).toBeGreaterThanOrEqual(6);
      expect(rows.map(r=>r.type)).toEqual(expect.arrayContaining(["houseband","intermission","allstarjam"]));
      expect(rows.some(r=>r.type?.startsWith("ad_"))).toBe(true);
      for(const row of rows)for(const b of row.controls){
        expect(b.left,b.label).toBeGreaterThanOrEqual(row.rect.left-1);expect(b.right,b.label).toBeLessThanOrEqual(row.rect.right+1);
        expect(b.top,b.label).toBeGreaterThanOrEqual(row.rect.top-1);expect(b.bottom,b.label).toBeLessThanOrEqual(row.rect.bottom+1);
      }
    }
  }
  expect(await projection(page)).toEqual(before);expect(errors).toEqual([]);
});
