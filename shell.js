/* Menu, top bar, dashboard, issues, exports list and undo of the layout app. initShell() runs at the end of index.html.
   Every page is one entry here: [key, label, icon, views]. A view is a pane of index.html, or a page of
   cable-scheduling.html shown in the frame. A page with several views gets tabs. */
const ICONS={projects:"M2 4h5l1.500 1.500H14v3.500H2zM2 9v4h12V9M5 11h6",dashboard:"M2 2h5v6H2zM9 2h5v3.500H9zM9 7.500h5V14H9zM2 10h5v4H2z",project:"M2 4.500h4l1.500 1.500H14v7H2zM2 4.500V3h4",substations:"M2 14V6l6-4 6 4v8M6 14v-4h4v4",panels:"M2 2.500h3.500v11H2zM6.300 2.500h3.500v11H6.300zM10.500 2.500H14v11h-3.500zM3.800 5v.1M8 5v.1M12.200 5v.1",room:"M2 2h12v12H2zM2 9h5M10 9h4M7 14v-2",openings:"M4 14V2h8v12M2 14h12M9.500 8v.500",transformers:"M4.500 5.500a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0M4.500 10.500a3.500 3.500 0 1 0 7 0a3.500 3.500 0 1 0-7 0",busducts:"M2 5h9v9M2 8h6v6M2 5v3M8 14h3",plan:"M2 3h12v10H2zM4.500 6h7M4.500 10h4",view3d:"m8 1.500 6 3.200v6.600l-6 3.200-6-3.200V4.700zM2 4.700l6 3.300 6-3.300M8 8v6.500",equipment:"M2 3h12v4H2zM2 9h12v4H2zM4.500 5v.1M4.500 11v.1",feeders:"M3 2v12M3 5h6v3M3 11h8M9 8h4M11 9.500v3",cables:"M2 4h12M2 8h12M2 12h12M5.500 2.500v11",routes:"M3 13V8h10V3M1.800 13h2.400M11.500 4.500 13 3l1.500 1.500",trays:"M2 5v6h12V5M5 11V8.500M8 11V8.500M11 11V8.500",issues:"M8 2 1.800 13.500h12.400zM8 6.500v3M8 11.500v.1",rules:"M3 2h10v12H3zM5.500 5.500h5M5.500 8h5M5.500 10.500h3",exports:"M4 1.500h5.500L13 5v9.500H4zM9.500 1.500V5H13M6.500 12V9.500M8.500 12V7.500M10.500 12v-1.500",config:"M2 4h7M12 4h2M2 8h2M7 8h7M2 12h6M11 12h3M10.500 2.500v3M5.500 6.500v3M9.500 10.500v3",history:"M8 8V4.500M8 8l2.500 1.500M2.500 8a5.500 5.500 0 1 0 1.700-4L2.500 5.500M2.500 2.500v3h3"};
const icon=k=>'<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="'+ICONS[k]+'"/></svg>';
const cable=(label,page)=>({label,page,pane:"cableScheduling"}),own=(pane,label)=>({label,pane});
const MENU=[
 ["Project",[["projects","Projects","projects",[own("projects")]],["dashboard","Dashboard","dashboard",[own("dashboard")]],["project","Project details","project",[own("project","Project"),cable("Cable project settings","Project Setup")]],["substations","Substations","substations",[own("substations")]]]],
 ["Layout",[["panels","Panels","panels",[own("panels")]],["room","Room & building","room",[own("room")]],["openings","Doors & windows","openings",[own("openings")]],["transformers","Transformers","transformers",[own("transformers")]],["busducts","Bus ducts","busducts",[own("busducts")]]]],
 ["Drawings",[["previewTab","Plan","plan",[own("previewTab")]],["view3d","3D view","view3d",[own("view3d")]]]],
 ["Cables",[["equipment","Equipment","equipment",[cable("Equipment","Equipment Master"),cable("Equipment rows","Equipment Rows"),cable("Electrical configuration","Electrical Configuration"),cable("Drawing references","Drawing & Layout Inputs")]],["feeders","Feeders","feeders",[cable("Feeders","Feeder & Cable Generation")]],["cables","Cable schedule","cables",[cable("Cable schedule","Cable Schedule"),cable("Cable specifications","Cable Specifications")]],["routes","Routes","routes",[cable("Routes","Route Definition"),cable("Route segments","Route Segments")]],["trays","Trays","trays",[cable("Trays","Cable Tray Master"),cable("Tray allocation","Tray Allocation"),cable("Cross sections","Tray Cross Sections")]]]],
 ["Checks",[["issuesPage","Issues","issues",[own("issuesPage","Layout"),cable("Cables","Dashboard")]],["rules","Design rules","rules",[own("rules","Layout"),cable("Cables","Engineering Rules")]]]],
 ["Reports",[["exportsPage","Exports","exports",[own("exportsPage")]],["history","Change history","history",[own("history")]]]],
 ["Settings",[["config","Config","config",[own("configColours","Colours"),own("configDb","Database")]]]]
];
const PAGE_VIEWS={instructions:[own("instructions")],...Object.fromEntries(MENU.flatMap(g=>g[1].map(p=>[p[0],p[3]])))};
let currentPage="previewTab",currentView=0;
function showPage(key,view=0){
 if(key.includes("/"))[key,view]=key.split("/");view=Number(view)||0;
 const views=PAGE_VIEWS[key];if(!views)return showPage("dashboard");const v=views[view]||views[0];currentPage=key;currentView=views.indexOf(v);
 document.querySelectorAll(".side-btn").forEach(b=>{const on=b.dataset.sideTab===key;b.classList.toggle("active",on);on?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current")});
 document.querySelectorAll(".tabpane").forEach(p=>p.classList.toggle("hidden",p.id!==v.pane));
 $("subTabs").hidden=views.length<2;$("subTabs").innerHTML=views.length<2?"":views.map((x,i)=>'<button type="button" data-view="'+i+'" aria-current="'+(x===v)+'">'+esc(x.label)+'</button>').join("");
 $("cableScheduling").classList.toggle("tabbed",views.length>1);
 if(v.page){syncCableSchedulingFrame();sendCablePage()}
 if(key==="rules")renderRules();if(key==="previewTab"){renderPreview()}if(key==="view3d")view3d.refresh();if(v.pane==="configColours")renderColors();if(v.pane==="projects"){renderProjects();if(!db.busy)refreshDb()}if(v.pane==="configDb"){renderDb();if(!db.busy)refreshDb()}
 document.querySelector("main").scrollTop=0;const hash="#"+key+(currentView?"/"+currentView:"");if(location.hash!==hash)history.pushState(null,"",hash);
}
function sendCablePage(){const v=PAGE_VIEWS[currentPage][currentView];if(v.page)$("cableSchedulingFrame").contentWindow?.postMessage({type:"PUNEET_CAD_PAGE",page:v.page},location.origin)}
function pageFromHash(){const [k,v]=location.hash.slice(1).split("/");return PAGE_VIEWS[k]?[k,v]:null}

/* Undo and redo. Each step is a copy of all substations, described by comparing it with the one before. */
const smallScreen=matchMedia("(max-width:900px)"),closeSmallMenu=()=>{document.body.classList.remove("menuopen")};
const steps=[];let stepAt=-1,stepTimer=null,stepSilent=false,stepNote="";const MAX_STEPS=60;
const settingLabel=k=>({categoryColors:"category colour",itemColors:"item colour",categoryHeights:"category height",rowFronts:"row front",projectName:"name",buildingConfig:"building configuration"})[k]||document.getElementById(k)?.closest(".field")?.querySelector("label")?.textContent.replace(/ \(mm\)$/,"")||k;
function describeStep(a,b){
 if(a.plantName!==b.plantName)return "Plant name: "+b.plantName;const d=b.data.length-a.data.length;
 if(d>0)return b.data[b.data.length-1].name+" added";if(d<0){const names=b.data.map(x=>x.name);return (a.data.find(x=>!names.includes(x.name))||a.data[a.data.length-1]).name+" deleted"}
 const out=[];
 b.data.forEach((y,i)=>{const x=a.data[i],bits=[];if(JSON.stringify(x)===JSON.stringify(y))return;if(x.name!==y.name)bits.push("name changed from "+x.name);if((x.department||"")!==(y.department||""))bits.push("department "+(y.department||"cleared"));if(y.layout){
   const xl=x.layout||{state:{},settings:y.layout.settings};
   [["panels","panel"],["openings","door or window"],["transformers","transformer"],["buses","bus duct"],["wallExits","cable exit"]].forEach(([k,one])=>{
    const p=xl.state[k]||[],q=y.layout.state[k]||[];if(JSON.stringify(p)===JSON.stringify(q))return;
    if(p.length!==q.length){const more=q.length>p.length,l=more?q:p,ids=new Set((more?p:q).map(o=>o.id)),n=l.filter(o=>!ids.has(o.id));bits.push((n.length===1?one+" "+n[0].id:Math.abs(q.length-p.length)+" × "+one)+(more?" added":" removed"));return}
    const ch=q.map((o,j)=>[p[j],o,[...new Set([...Object.keys(o),...Object.keys(p[j])])].filter(f=>f!=="row"&&String(o[f]??"")!==String(p[j][f]??""))]).filter(c=>c[2].length);
    if(ch.length===1){const [o,n,f]=ch[0];bits.push(n.id+" "+f.slice(0,2).map(v=>({fixedRow:"row",fixedX:"position",gap:"gap after",feeds:"bus duct",ductEnd:"duct end",ductBend:"duct run"})[v]||v.replace(/^x_/,"")).join(", ")+(f.length===1&&String(o[f[0]]??"")!==""&&String(n[f[0]]??"")!==""?" "+o[f[0]]+" to "+n[f[0]]:" changed"))}
    else if(ch.length)bits.push(ch.length+" × "+one+" changed");
   });
   const s=xl.settings,t=y.layout.settings,skip=["activeSubstation","substationCount","plantName","projectName","cutoutTotal","widthOutsideCutouts","buildingConfig"];
   const keys=Object.keys(t).filter(k=>!skip.includes(k)&&String(s[k]??"")!==String(t[k]??""));
   if(keys.length===1&&!/^\{/.test(t[keys[0]]))bits.push(settingLabel(keys[0])+" "+s[keys[0]]+" to "+t[keys[0]]);else if(keys.length)bits.push(keys.slice(0,3).map(settingLabel).join(", ")+(keys.length>3?" and "+(keys.length-3)+" more settings":"")+" changed");
  }
  if(bits.length)out.push(y.name+": "+bits.join("; "));
 });
 return out.join(". ");
}
function recordStep(){
 clearTimeout(stepTimer);stepTimer=null;const text=JSON.stringify({plantName,data:substationData}),now=steps[stepAt],quiet=stepSilent,note=stepNote;stepSilent=false;stepNote="";if(now?.text===text)return;
 const at=Number($("activeSubstation").value)||0;if(!now||quiet){steps[Math.max(0,stepAt)]={...(now||{label:"Opened",time:new Date()}),text,at};stepAt=Math.max(0,stepAt);showSteps();return}
 const label=note||describeStep(JSON.parse(now.text),JSON.parse(text));if(!label){now.text=text;return}
 // Typing in a name saves at every key: keep one step for it.
 const typing=/name changed|Plant name/,merge=stepAt>0&&typing.test(label)&&typing.test(now.label)&&Date.now()-now.time<3000;
 steps.length=stepAt+1;if(merge)steps.pop();steps.push({text,at,time:new Date(),label});if(steps.length>MAX_STEPS)steps.shift();stepAt=steps.length-1;showSteps();
}
function goToStep(i){
 if(stepTimer)recordStep();if(i<0||i>=steps.length||i===stepAt)return;const show=i<stepAt?steps[i+1].at:steps[i].at,{plantName:name,data}=JSON.parse(steps[i].text);
 const said=i<stepAt?"Undone: "+steps[i+1].label:"Redone: "+steps[i].label;stepAt=i;
 substationData=data;plantName=name;$("plantName").value=name;$("substationCount").value=data.length;renderSubstations();$("activeSubstation").value=String(Math.min(show,data.length-1));
 loadSubstationLayout(Number($("activeSubstation").value));renderSubstations();closeMoveCard();openEdit3d();moveUndo=null;renderSubstationTabs();stepSilent=true;persist();clearTimeout(stepTimer);stepSilent=true;recordStep();showSteps();notify(said,false);
}
function showSteps(){
 $("undo").disabled=stepAt<1;$("redo").disabled=stepAt>=steps.length-1;["undo","redo"].forEach(k=>document.querySelectorAll("[data-press="+k+"]").forEach(b=>b.disabled=$(k).disabled));$("undo").title=stepAt<1?"Nothing to undo":"Undo: "+steps[stepAt].label;$("redo").title=$("redo").disabled?"Nothing to redo":"Redo: "+steps[stepAt+1].label;
 $("historyList").innerHTML=steps.map((s,i)=>'<div class="rowline'+(i===stepAt?" now":"")+'"><time>'+s.time.toLocaleTimeString()+'</time><div'+(i>stepAt?' class="hint" style="margin:0"':"")+'>'+esc(s.label)+(i===stepAt?' <span class="pill good">Current</span>':"")+'</div>'+(i===stepAt?"":'<button class="btn" type="button" data-step="'+i+'">Go to this</button>')+'</div>').reverse().join("");
}

/* What to do next, worked out from the project. */
function renderNextSteps(errors,warnings){
 const s=readSettings(),fed=(state.transformers||[]).filter(t=>t.feeds).length,open=[],done=[];
 const step=(ok,text,go,label)=>(ok?done:open).push([ok,text,go,label]);
 step(state.panels.length>0,state.panels.length?many(state.panels.length,"panel")+" entered":"Add the panels, or import a list","panels","Open Panels");
 step(!state.txPlaceholder&&(state.transformers||[]).length>0,state.txPlaceholder?"Replace the placeholder transformer and cell sizes with your data":(state.transformers||[]).length?many(state.transformers.length,"transformer")+" entered, "+fed+" with a bus duct":"Add the transformers","transformers","Open Transformers");
 step(!errors,errors?"Correct "+many(errors,"error"):"No errors in the layout","issuesPage","Open Issues");
 step(!warnings,warnings?"Check "+many(warnings,"warning"):"No warnings to check","issuesPage","Open Issues");
 if(!open.length)open.push([false,"Export the drawing and have the clearances checked by an engineer","exportsPage","Open Exports"]);
 $("dashNext").innerHTML=[...open,...done].map(([ok,t,go,label])=>'<div class="rowline"><span class="pill '+(ok?"good":"pending")+'">'+(ok?"Done":"To do")+'</span><div>'+esc(t)+'</div>'+(ok?"":'<button class="btn" type="button" data-go="'+go+'">'+label+'</button>')+'</div>').join("");
}
function renderOverview(){
 const issues=window.currentLayoutIssues||[],list=issues.length?issueRows(issues):'<div class="rowline"><div>No input issues found. Check the engineering clearances before issuing the drawing.</div></div>';
 const errors=issues.filter(m=>!isWarning(m)).length,warnings=issues.length-errors;$("issuesCount").textContent=issues.length?many(errors,"error")+", "+many(warnings,"warning")+". Click an issue to go to the place where it is corrected.":"";
 $("issuesList").innerHTML=list;renderNextSteps(errors,warnings);$("dashIssues").innerHTML=issues.slice(0,8).length<issues.length?issueRows(issues.slice(0,8))+'<div class="rowline"><button class="btn" type="button" data-go="issuesPage">Show all '+issues.length+' issues</button></div>':list;
 const n=document.querySelector('.side-btn[data-side-tab="issuesPage"] .n');n.textContent=issues.length;n.hidden=!issues.length;
 const count=new Map(),colors=categoryColorMap(readSettings());state.panels.forEach(p=>{const t=PanelColors.typeName(p.type);count.set(t,(count.get(t)||0)+1)});
 $("dashCategories").innerHTML=count.size?'<table><tbody>'+[...count].map(([t,c])=>'<tr><td><span class="sw" style="background:'+colors.get(t)+'"></span>'+esc(t)+'</td><td class="r">'+c+'</td></tr>').join("")+'</tbody></table>':'<div class="rowline"><div>No panels yet. Add them on the Panels page, or import a file.</div></div>';
 $("projLabel").textContent=$("projLabel").title=plantName;
}
// Names for screen readers: a table field is called by its column and row.
function labelFields(){
 document.querySelectorAll(".field").forEach(f=>{const l=f.querySelector("label"),e=f.querySelector("input,select");if(l&&e?.id&&!l.htmlFor)l.htmlFor=e.id});
}
function initShell(){
 initTables();initSheets();initConfig();
 $("nav").innerHTML=MENU.map(([name,items])=>'<h2>'+name+'</h2>'+items.map(([k,label,ic])=>'<button type="button" class="side-btn" data-side-tab="'+k+'" title="'+esc(label)+'">'+icon(ic)+'<span class="side-label">'+esc(label)+'</span>'+(k==="issuesPage"?'<span class="n" hidden></span>':"")+'</button>').join("")).join("");
 $("nav").addEventListener("click",e=>{const b=e.target.closest("[data-side-tab]");if(b){closeSmallMenu();showPage(b.dataset.sideTab)}});document.addEventListener("pointerdown",e=>{if(!e.target.closest("#sidebar"))closeSmallMenu()});$("help").onclick=()=>showPage("instructions");
 $("subTabs").addEventListener("click",e=>{const b=e.target.closest("[data-view]");if(b)showPage(currentPage,Number(b.dataset.view))});
 let narrow=false;try{narrow=localStorage.getItem("puneetCadMenu")==="narrow"}catch(e){}document.body.classList.toggle("narrow",narrow);$("hamburger").onclick=()=>{if(smallScreen.matches){$("hamburger").setAttribute("aria-expanded",String(document.body.classList.toggle("menuopen")));return}const n=document.body.classList.toggle("narrow");$("hamburger").setAttribute("aria-expanded",String(!n));try{localStorage.setItem("puneetCadMenu",n?"narrow":"wide")}catch(e){}view3d.refresh()};
 $("theme").onclick=toggleTheme;
 const closeMenus=()=>document.querySelectorAll(".menu>div").forEach(d=>{d.hidden=true;d.previousElementSibling.setAttribute("aria-expanded","false")});
 document.addEventListener("click",e=>{const m=e.target.closest("[data-menu]"),was=m&&!$(m.dataset.menu).hidden;closeMenus();if(m&&!was){$(m.dataset.menu).hidden=false;m.setAttribute("aria-expanded","true")}
  const go=e.target.closest("[data-go]"),as=e.target.closest("[data-press]"),st=e.target.closest("[data-step]");if(go)showPage(go.dataset.go);if(as)$(as.dataset.press).click();if(st)goToStep(Number(st.dataset.step))});
 document.addEventListener("keydown",e=>{
  if(e.key==="Escape"){closeMenus();closeSmallMenu()}if(!(e.ctrlKey||e.metaKey)||e.altKey||e.target.closest?.("input:not([type=checkbox]):not([type=color]),textarea,[contenteditable=true]"))return;
  const k=e.key.toLowerCase();if(k==="z"||k==="y"){e.preventDefault();goToStep(stepAt+(k==="y"||e.shiftKey?1:-1))}});
 $("undo").onclick=()=>goToStep(stepAt-1);$("redo").onclick=()=>goToStep(stepAt+1);
 window.addEventListener("popstate",()=>{const p=pageFromHash();if(p)showPage(...p)});
 // The steps and the overview follow every change, wherever it is made.
 const save=saveSubstations,stats=updateStats,sw=switchSubstation;
 saveSubstations=()=>{save();showSaved();queueDb();if(!PUBLISHED_VIEW&&steps.length&&!stepTimer)stepTimer=setTimeout(recordStep,0)};
 switchSubstation=i=>{if(stepTimer)recordStep();openedIssues.clear();fixTargets=[];sw(i);stepSilent=true;recordStep()};
 updateStats=(...a)=>{stats(...a);labelFields();decorateTables();paintSheets();trackIssues();renderOverview();renderColors();renderDb()};
}
function startShell(){
 window.addEventListener("message",e=>{if(e.origin!==location.origin||e.data?.type!=="PUNEET_CAD_OPEN")return;for(const k in PAGE_VIEWS){const i=PAGE_VIEWS[k].findIndex(v=>v.page===e.data.page);if(i>=0)return showPage(k,i)}});
 if(PUBLISHED_VIEW)document.body.classList.add("embed");else{const f=$("cableSchedulingFrame");f.addEventListener("load",sendCablePage);f.src="cable-scheduling.html"}
 if(!PUBLISHED_VIEW){saveCurrentLayout();recordStep()}showPage(...(pageFromHash()||["previewTab"]))}
