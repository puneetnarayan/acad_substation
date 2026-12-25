/* Retakes the sample screens of the in-app help (help/*.webp) from the running app, one for each entry in help.js.
   Usage, from the repository root:  node scripts/help-screens.js [id ...]
   Needs Playwright with Chromium. The PDF screen also needs pdftoppm. THREE_DIR may name a local copy of the
   three@0.147.0 package when the CDN cannot be reached. */
const {chromium}=require("playwright"),fs=require("fs"),path=require("path"),http=require("http"),os=require("os"),{execFileSync}=require("child_process");
const ROOT=path.join(__dirname,".."),W=1440,H=1000;
const HELP=new Function(fs.readFileSync(path.join(ROOT,"help.js"),"utf8")+";return HELP")(),ids=HELP.flatMap(c=>c[1].map(q=>q.id));
const menu=(name,...marks)=>async t=>{await t.p.click('[data-menu="'+name+'Menu"]');await t.mark(...marks)};
const page=(key,...marks)=>async t=>{await t.tab(key);await t.mark(...marks)};
// A cable page, with sample cable data. View is the tab on that page.
const cable=(key,view,...marks)=>async t=>{await t.tab("issuesPage");await t.p.click('#subTabs [data-view="1"]');const f=t.p.frameLocator("#cableSchedulingFrame");await f.locator("#loadSampleBtn").click();await t.p.locator(".toast").waitFor();await t.p.locator(".toast button").click();if(key!=="issuesPage"){await t.tab(key);if(view)await t.p.click('#subTabs [data-view="'+view+'"]')}await t.p.waitForTimeout(200);await t.mark(...marks)};
// The Database page with sample answers in place of the server.
const database=(...marks)=>async t=>{await t.p.route("**/api/db**",r=>{const day="2026-12-25T09:30:00Z",e=(project,name,department,building,panels,equipment,cable_rows)=>({id:project+name,project_id:project,project,name,department,building,panels,equipment,cable_rows,updated_at:day,version:1});return r.fulfill({json:/usage/.test(r.request().url())?{name:"neondb",project:"puneet-cad",region:"aws-ap-southeast-1",plan:"Free",storage:{used:41e6,allowed:1073741824},transfer:{used:214e6,allowed:5e9},compute:{used:3.8,allowed:100},period:{to:"2027-01-01T00:00:00Z"},counts:{projects:2}}:{departments:["Smelter","Utilities","Water treatment"],ecrs:[e("BHQ","ECR1","Smelter","G+3",118,128,836),e("BHQ","ECR2","Utilities","G+1",42,49,210),e("Plant 2","ECR1","Water treatment","G+1",36,41,164)]}})});await t.p.evaluate(()=>{dbReady=dbSaving=true;setDbNote("Saved in database","good");substationData.forEach((x,i)=>x.department=["Smelter","Utilities"][i]||"");showPage("config",1)});await t.p.locator("[data-open]").first().waitFor();await t.mark(...marks)};
const projects=(...marks)=>async t=>{await database(".dbkpi")(t);await t.p.evaluate(()=>{document.querySelectorAll("[data-mark]").forEach(m=>m.remove());const seen={};substationData.forEach((x,i)=>{x.id="BHQ"+x.name;seen[x.id]={version:1,mark:markOf(x,i)}});keepSeen(seen)});await t.tab("projects");await t.p.waitForTimeout(400);if(marks.length)await t.mark(...marks)};
const SHOTS={
 "config-colours":async t=>{await t.tab("config");await t.p.evaluate(()=>changeColors("itemColors",m=>m.cutout="#0e8f8f","Colour"));await t.mark("#colorTable tr:nth-child(4) [type=color]",".side-btn.active")},
 "config-db":database(".dbkpi"),"db-save":database("#dbSave","[data-open]"),departments:database("[data-dept]"),
 projects:async t=>{await projects()(t);await t.tab("dashboard");await t.p.evaluate(()=>showProject(otherProjects()[0][0]));await t.mark("#projectRow","#projectCard")},"project-ecr":projects("#addDepartment",".project.now [data-add]","[data-pdept]"),
 "new-project":async t=>{await projects()(t);await t.p.click("#newProject");await t.p.evaluate(()=>{const d=document.querySelector("dialog");d.querySelector("[name=project]").value="Plant 3";d.querySelector("[name=department]").value="Utilities"});await t.mark("dialog [name=project]","dialog [value=yes]")},
 navigate:t=>t.mark("#nav","#hamburger"),
 dashboard:page("dashboard","#dashNext",".kpi",".side-btn.active"),
 "dark-mode":async t=>{await t.tab("dashboard");await t.p.click("#theme");await t.mark("#theme")},
 "undo-redo":async t=>{await t.change();await t.mark("#undo","#redo")},
 history:async t=>{await t.change();await t.tab("history");await t.mark("#historyList")},
 project:page("project","#plantName","#drawingName"),
 tablet:async t=>{await t.p.setViewportSize({width:900,height:625});await t.p.click("#hamburger");await t.mark("#hamburger")},
 "edit-save":async t=>{await t.tab("panels");await t.p.click('[data-i="2"][data-k="width"]');await t.mark("#editBar",'[data-i="2"][data-k="width"]')},
 "ecr-tabs":t=>t.mark("#substationTabs"),
 "add-ecr":page("substations","#addSubstation","#deleteSubstation","#substationList .grid"),
 issues:async t=>{await t.p.evaluate(()=>{$("roomClear").value=3000;$("roomClear").dispatchEvent(new Event("change"))});await t.tab("issuesPage");await t.mark("#issuesList",".side-btn.active")},
 "issue-blink":async t=>{await t.p.evaluate(()=>{state.transformers[5].ductBend=3000;delete state.txPlaceholder;persist();openIssue(currentLayoutIssues.findIndex(m=>/runs along/.test(m)))});await t.mark("#fixBar",".fixme")},
 sample:menu("import","#sample","#reset"),
 "panel-edit":async t=>{await t.tab("panels");await t.mark("#panelTable")},
 "table-excel":async t=>{await t.tab("panels");await t.p.click('#panelTable [data-i="2"][data-k="width"]');await t.p.click('#panelTable [data-i="6"][data-k="height"]',{modifiers:["Shift"]});await t.mark(".fillh")},
 "quick-entry":async t=>{await t.tab("panels");await t.p.fill("#panelTableQuick","PMCC-05, Spare section, PMCC");await t.mark("#panelTableTools .quick")},
 "add-several":async t=>{await t.tab("panels");await t.p.click('#panelTable [data-i="81"][data-k=service]');await t.p.click("#panelTableTools [data-act=several]");await t.p.fill("dialog [name=n]","3");await t.mark("dialog.ask")},
 "paste-excel":async t=>{await t.tab("panels");await t.p.evaluate(()=>{const e=document.querySelector("#panelTable .lastline"),d=new DataTransfer();d.setData("text","Panel ID\tPanel type\tService\nPMCC-05\tPMCC\tSpare section\nIMCC-06\tIMCC\tWater treatment\nIMCC-07\tIMCC\tCompressor house");e.focus();e.dispatchEvent(new ClipboardEvent("paste",{clipboardData:d,bubbles:true,cancelable:true}))});await t.p.waitForTimeout(400);await t.mark("#panelTable tfoot tr")},
 "own-columns":async t=>{await t.tab("panels");await t.p.click("#panelTableTools [data-act=column]");await t.p.fill("dialog [name=name]","Area");await t.p.click("dialog [value=yes]");await t.p.waitForTimeout(200);for(const v of ["Boiler","Coal yard","Turbine"]){await t.p.keyboard.type(v);await t.p.keyboard.press("Enter")};await t.mark("#panelTableTools [data-act=column]","#panelTable .g-own")},
 "table-search":async t=>{await t.tab("panels");await t.p.fill("#panelTableTools [data-f=q]","6.6");await t.p.locator("#panelTable th[data-col=type] .colbtn").click();await t.p.locator(".colmenu label",{hasText:"(All)"}).locator("input").uncheck();await t.p.locator(".colmenu label",{hasText:"6.6 kV Incomer"}).locator("input").check();await t.mark("#panelTableTools [data-f=q]",".colmenu")},
 "table-sort":async t=>{await t.tab("panels");const h=t.p.locator("#panelTable th[data-col=width]");await h.click();await h.click();await t.mark("#panelTable th[aria-sort=descending]")},
 "bulk-edit":async t=>{await t.tab("panels");await t.p.fill("#panelTableTools [data-f=q]","pmcc");await t.p.click("#panelTable .pickall");await t.p.selectOption("#panelTableTools [data-bulk=field]","height");await t.p.fill("#panelTableTools [data-bulk=slot] input","2100");await t.mark("#panelTable .heads .num","#panelTableTools .bulk")},
 "table-keys":async t=>{await t.tab("panels");await t.p.click('[data-i="2"][data-k="width"]');await t.p.keyboard.press("Tab");await t.mark('[data-i="2"][data-k="depth"]')},
 "panel-row":async t=>{await t.tab("panels");await t.p.fill('[data-i="1"][data-k="fixedRow"]',"3");await t.mark(...["floor","fixedRow","fixedX","order"].map(k=>'[data-i="1"][data-k="'+k+'"]'))},
 tags:page("panels","#regeneratePanelTags"),
 categories:async t=>{await t.tab("view3d");await t.mark("#categoryTable")},
 fronts:async t=>{await t.tab("view3d");await t.mark("#rowFrontTable")},
 room:async t=>{await t.room();await t.mark("#roomX","#roomY","#panelRows","#cutoutCount","#cutoutWidth")},
 gaps:async t=>{await t.room();await t.mark("#startX","#categoryGap","#longPanelGap","#defaultGap")},
 building:async t=>{await t.room();await t.mark("#floorLevels","#siteX","#siteY","#panelFloor")},
 ahu:async t=>{await t.room();await t.mark("#ahuRequired","#ahuX","#ahuY","#ahuLocation","#ahuLevel","#ahuClearance")},
 openings:async t=>{await t.tab("openings");await t.p.click("#addOpening");await t.mark("#addOpening","#openingTable")},
 rules:async t=>{await t.p.click('.side-btn[data-side-tab="rules"]');await t.mark("#rulesContent")},
 zoom:async t=>{for(let i=0;i<3;i++)await t.p.click("#zoomIn");await t.mark("#zoomIn","#zoomOut","#zoomReset")},
 "drag-panel":async t=>{const q=await t.panel("PMCC-01");await t.drag(await t.at(q.x+1000,q.y),await t.at(42000,q.top))},
 "move-card":async t=>{await t.click("PMCC-02");await t.p.selectOption('#moveCard [name="ecr"]',"new");await t.mark("#moveCard")},
 "drag-ecr":async t=>{const q=await t.panel("PMCC-01"),b=await t.p.locator('[data-substation="1"]').boundingBox();await t.drag(await t.at(q.x+1000,q.y),[b.x+30,b.y+22])},
 "move-lineup":async t=>{await t.click("33KV-05");await t.p.check('#moveCard [name="group"]');await t.mark("#moveCard .toggle3d")},
 undo:async t=>{await t.p.evaluate(()=>finishMove(movePanels(["PMCC-01"],{ecr:0,floor:1,row:4,at:30000})));await t.mark("#moveUndo")},
 "cable-exits":async t=>{await t.p.click("#wallExitMode");await t.p.evaluate(()=>document.querySelector("#wallExitMode").scrollIntoView({block:"end"}));await t.drag(await t.at(30000,-3000),await t.at(45000,4000),true);await t.p.mouse.up();await t.mark("#wallExitMode",'[data-wall-exit]')},
 transformers:async t=>{await t.tab("transformers");await t.mark("#addTransformer","#suggestTransformers","#transformerTable")},
 "drag-transformer":async t=>t.drag(await t.dom('[data-body="3"]'),await t.at(48000,30000)),
 "duct-end":async t=>{const q=await t.panel("PMCC-04");await t.drag(await t.dom('[data-duct="1"]'),await t.at(q.x+1500,q.y))},
 "duct-move":async t=>{const a=await t.p.evaluate(()=>{const f=txFeed(readSettings(),calculatePlacements(readSettings()))[5];return [f.cx-1500,f.bend]});await t.p.mouse.dblclick(...await t.at(...a));await t.p.waitForTimeout(500);await t.drag(await t.at(...a),await t.at(a[0],5800))},
 "panel-ducts":async t=>{await t.stage("overview");await t.p.evaluate(()=>{setPanelDuct(state.panels.find(p=>p.id==="PMCC-01"),"","TR-02");openEdit3d("panel","PMCC-01")});await t.p.waitForTimeout(300);await t.p.locator("#edit3d .ducts").scrollIntoViewIfNeeded();await t.mark("#edit3d .ducts")},
 "duct-quantity":async t=>{await t.tab("transformers");const i=await t.p.locator("#lineupDuctTable tbody tr").evaluateAll(r=>r.findIndex(x=>/^PMCC/.test(x.textContent)));await t.p.fill('[data-lineup="'+i+'"]',"5");await t.p.keyboard.press("Tab");await t.mark("#lineupDuctTable")},
 "wall-openings":async t=>{await t.tab("transformers");await t.mark("#ductOpeningTable")},
 "other-ducts":async t=>{await t.tab("busducts");await t.p.click("#addBus");await t.mark("#addBus","#busTable")},
 "3d-navigate":async t=>{await t.stage();await t.p.click("[data-drag3d=rotate]");await t.mark(".drag3d",".zoom3d")},
 "3d-rotate":async t=>{await t.stage();await t.p.evaluate(()=>view3d.aim(40,45));await t.p.waitForTimeout(400);await t.mark("#turn3d")},
 "3d-views":async t=>{await t.stage("aisle");await t.mark('[data-view3d="overview"]','[data-view3d="aisle"]','[data-view3d="cellar"]')},
 "3d-show":async t=>{await t.p.evaluate(()=>movePanels(["IMCC-01","IMCC-02"],{ecr:0,floor:3,row:2}));await t.stage();await t.p.check("#show3d-all");await t.p.waitForTimeout(900);await t.mark("#show3d-floor","label:has(#show3d-all)")},
 "3d-hover":async t=>{await t.stage("row1");const b=await t.p.locator("#stage3d").boundingBox();for(let y=.35;y<.8;y+=.05)for(let x=.25;x<.7;x+=.06){await t.p.mouse.move(b.x+b.width*x,b.y+b.height*y);if(await t.p.isVisible(".tip3d")&&/mm$/.test(await t.p.locator(".tip3d").textContent())){await t.p.locator(".tip3d").evaluate(e=>e.style.pointerEvents="auto");await t.mark(".tip3d");return}}throw Error("no panel found")},
 "3d-edit":async t=>{await t.stage("row1");await t.p.evaluate(()=>openEdit3d("panel","33KV-03","width"));await t.mark("#edit3d")},
 heights:async t=>{await t.tab("view3d");await t.p.evaluate(()=>{$("roomClear").value=4000;$("roomClear").dispatchEvent(new Event("change"))});await t.mark("#roomClear","#cellarClear","#heightStatus")},
 pdf:async t=>{const [d]=await Promise.all([t.p.waitForEvent("download"),t.p.click("#exportA3Pdf")]),f=path.join(os.tmpdir(),"help-sheet-"+process.pid);await d.saveAs(f+".pdf");execFileSync("pdftoppm",["-r","150","-f","1","-l","1","-singlefile","-png",f+".pdf",f]);
  await t.p.setContent('<body style="margin:0;height:100vh;display:grid;place-items:center;background:#dfe5e9"><img style="width:1390px;box-shadow:0 2px 14px #0005" src="data:image/png;base64,'+fs.readFileSync(f+".png","base64")+'">');fs.unlinkSync(f+".pdf");fs.unlinkSync(f+".png")},
 dxf:menu("export","#exportDxf"),
 lisp:menu("export","#exportCsv","#exportLisp"),
 excel:menu("export","#downloadExcel"),
 csv:menu("export","#exportCsv"),
 json:menu("import","#uploadProjectJson"),
 "exports-page":page("exportsPage","#exportsPage .split"),
 publish:menu("export","#publishGitHub"),
 "cable-equipment":cable("equipment",0,".side-btn.active"),
 "cable-feeders":cable("feeders",0,"#cableSchedulingFrame"),
 "cable-scheduling":cable("cables",0,"#subTabs"),
 "cable-fill":async t=>{await cable("cables",0,"#subTabs")(t);const f=t.p.frameLocator("#cableSchedulingFrame"),c=i=>f.locator('[data-edit-row="'+i+'"][data-edit-field="Route_ID"]');await t.p.evaluate(()=>document.querySelectorAll("[data-mark]").forEach(m=>m.remove()));await c(1).click();await t.p.keyboard.type("R-01");await t.p.keyboard.press("ArrowDown");await t.p.keyboard.press("ArrowUp");await t.p.keyboard.press("Control+c");const h=await f.locator(".fillh").boundingBox(),e=await c(7).boundingBox();await t.p.mouse.move(h.x+3,h.y+3);await t.p.mouse.down();await t.p.mouse.move(e.x+20,e.y+10,{steps:5});await t.p.mouse.up();await t.p.waitForTimeout(200)},
 "cable-bulk":async t=>{await cable("cables",0,"#subTabs")(t);const f=t.p.frameLocator("#cableSchedulingFrame");await t.p.evaluate(()=>document.querySelectorAll("[data-mark]").forEach(m=>m.remove()));await f.locator("#cableSearch").fill("samp-jb-00");await f.locator("thead .pickall").check();await f.locator(".bulk select").selectOption("Route_ID");await f.locator(".bulk input").fill("R-01");await f.locator("#cableTools").evaluate(e=>{e.style.outline="3px solid #e8590c";e.style.outlineOffset="1px"})},
 "cable-routes":cable("routes",0,"#subTabs"),
 "cable-trays":cable("trays",0,"#subTabs"),
 "cable-checks":cable("issuesPage",1,"#subTabs"),
 "cable-excel":menu("export","#downloadCableScheduleExcel")
};
const gap=[...ids.filter(i=>!SHOTS[i]).map(i=>i+" has no steps here"),...Object.keys(SHOTS).filter(i=>!ids.includes(i)).map(i=>i+" is not in help.js")];if(gap.length)throw new Error(gap.join("; "));
const TYPES={".html":"text/html",".css":"text/css",".js":"text/javascript",".json":"application/json"};
const server=http.createServer((q,r)=>{const f=path.join(ROOT,decodeURIComponent(q.url.split("?")[0]));if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);return r.end()}r.writeHead(200,{"Content-Type":TYPES[path.extname(f)]||"application/octet-stream"});fs.createReadStream(f).pipe(r)});
async function shoot(browser,url,id){
 const ctx=await browser.newContext({viewport:{width:W,height:H},deviceScaleFactor:1.5,acceptDownloads:true}),p=await ctx.newPage(),errors=[];p.on("pageerror",e=>errors.push(e.message));p.on("dialog",d=>d.dismiss());
 if(process.env.THREE_DIR)await ctx.route("**/three@0.147.0/**",r=>r.fulfill({path:path.join(process.env.THREE_DIR,r.request().url().split("three@0.147.0/")[1]),contentType:"text/javascript"}));
 await p.goto(url+"index.html");await p.waitForFunction(()=>document.querySelector("#preview [data-panel]"));await p.waitForTimeout(250);
 const t={p,tab:n=>p.click('.side-btn[data-side-tab="'+n+'"]'),
  change:async()=>{for(const id of ["PMCC-01","IMCC-01"]){await p.evaluate(id=>finishMove(movePanels([id],{ecr:0,floor:1,row:4})),id);await p.waitForTimeout(60)}},
  room:()=>t.tab("room"),
  mark:async(...sel)=>{const el=p.locator(sel[0]).first();await el.evaluate(e=>{const b=e.getBoundingClientRect();if(b.top<0||b.bottom>innerHeight)e.scrollIntoView({block:b.height>innerHeight?"start":"center"})});
   const bad=await p.evaluate(sel=>sel.filter(s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length)return true;const b=e.getBoundingClientRect(),m=document.createElement("div");m.style.cssText="position:fixed;z-index:99999;pointer-events:none;border:3px solid #e8590c;border-radius:6px;left:"+Math.max(1,b.left-5)+"px;top:"+Math.max(1,b.top-5)+"px;width:"+(Math.min(innerWidth-2,b.right+5)-Math.max(1,b.left-5)-6)+"px;height:"+(Math.min(innerHeight-2,b.bottom+5)-Math.max(1,b.top-5)-6)+"px";document.body.append(m);m.dataset.mark="1";
     // Covered or scrolled out of view inside its own box counts as not visible.
     const x=Math.max(2,Math.min(innerWidth-2,(b.left+b.right)/2)),y=(Math.max(0,b.top)+Math.min(innerHeight,b.bottom))/2,hit=document.elementFromPoint(x,y);return !hit||!(e.contains(hit)||hit.contains(e)&&b.width>400)}),sel);if(bad.length)throw new Error("not visible: "+bad)},
  panel:id=>p.evaluate(id=>{const g=calculatePlacements(readSettings()),q=g.placements.find(q=>q.id===id);return {x:q.x,y:q.y+q.d/2,top:g.cutouts[g.cutouts.length-1]+g.cutW/2}},id),
  at:(x,y)=>p.evaluate(([x,y])=>{const v=planView(readSettings()),s=$("preview"),q=s.createSVGPoint();q.x=v.sx(x);q.y=v.sy(y);const r=q.matrixTransform(s.getScreenCTM());return [r.x,r.y]},[x,y]),
  dom:s=>p.locator(s).first().evaluate(e=>{const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]}),
  drag:async(a,b,plain)=>{await p.mouse.move(...a);await p.mouse.down();await p.mouse.move((a[0]+b[0])/2,(a[1]+b[1])/2,{steps:4});await p.mouse.move(...b,{steps:4});if(plain)return;
   // The mouse pointer is not part of a screenshot, so draw one where the drag is.
   await p.evaluate(([x,y])=>{const m=document.createElement("div");m.style.cssText="position:fixed;z-index:99999;pointer-events:none;left:"+x+"px;top:"+y+"px";m.innerHTML='<svg width="26" height="32" viewBox="0 0 26 32"><path d="M2 2v23l6-6 4 10 5-2-4-10h9z" fill="#e8590c" stroke="#fff" stroke-width="2"/></svg>';document.body.append(m)},b)},
  click:async id=>{const q=await t.panel(id);const w=await p.evaluate(id=>state.panels.find(q=>q.id===id).width,id);await p.mouse.click(...await t.at(q.x+w*.2,q.y))},
  stage:async view=>{await t.tab("view3d");await p.waitForFunction(()=>document.querySelector("#note3d").hidden,null,{timeout:20000});if(view)await p.click('[data-view3d="'+view+'"]');await p.waitForTimeout(700)}};
 await SHOTS[id](t);await p.waitForTimeout(150);
 // Every screen is saved at the same size, also when a step uses a smaller window.
 const png=await p.screenshot();if(errors.length)throw new Error(errors.join("; "));
 const q=await ctx.newPage(),webp=await q.evaluate(async src=>{const i=new Image();i.src=src;await i.decode();const c=document.createElement("canvas");c.width=2160;c.height=1500;c.getContext("2d").drawImage(i,0,0,2160,1500);return c.toDataURL("image/webp",.72).split(",")[1]},"data:image/png;base64,"+png.toString("base64"));
 fs.writeFileSync(path.join(ROOT,"help",id+".webp"),Buffer.from(webp,"base64"));await ctx.close();
}
(async()=>{
 fs.mkdirSync(path.join(ROOT,"help"),{recursive:true});await new Promise(r=>server.listen(0,"127.0.0.1",r));const url="http://127.0.0.1:"+server.address().port+"/",browser=await chromium.launch({args:["--use-gl=swiftshader","--enable-unsafe-swiftshader"]});
 const queue=process.argv.length>2?process.argv.slice(2):[...ids];let done=0,failed=0;
 await Promise.all([1,2,3].map(async()=>{for(let id;id=queue.shift();)try{await shoot(browser,url,id);done++}catch(e){failed++;console.error("FAIL "+id+": "+e.message.split("\n")[0])}}));
 await browser.close();server.close();console.log(done+" screens written, "+failed+" failed");process.exitCode=failed?1:0;
})();
