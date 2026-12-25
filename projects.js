/* Projects page: every project with its departments and ECRs. The app has one project open at a time; the others are
   in the database (config.js). A project exists as long as it has an ECR, so a new project starts with one. */
const sameName=(a,b)=>String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();
const otherEcrs=()=>(db.ecrs||[]).filter(e=>!substationData.some(x=>x.id===e.id)); // saved, but not open in the app
const projectTaken=name=>otherEcrs().some(e=>sameName(e.project,name)&&!sameName(name,plantName));
const allDepartments=()=>[...new Map([...(db.departments||[]),...substationData.map(x=>x.department),...(db.ecrs||[]).map(e=>e.department)].filter(Boolean).map(d=>[d.trim().toLowerCase(),d.trim()])).values()].sort((a,b)=>a.localeCompare(b));

/* The settings a new project starts with: the values the app itself starts with, not those of the open project. */
function standardSettings(){
 const s={};Object.keys(readSettings()).forEach(k=>{const e=$(k);if(!e||e.type==="hidden")return;s[k]=e.tagName==="SELECT"?([...e.options].find(o=>o.defaultSelected)||e.options[0])?.value:e.defaultValue});
 ["plantName","projectName","activeSubstation","substationCount"].forEach(k=>delete s[k]);
 return {...s,startX:2000,startY:2000,panelRows:4,cutoutCount:4,cutoutWidth:2000,minRearWall:1000,categoryGap:1000,ahuX:6000,ahuY:4000,ahuClearance:1000,siteX:79000,siteY:29000,cellarLocation:"Below substation",...HEIGHT_DEFAULTS};
}

/* Before another project takes the place of the open one: saves what is not saved. Resolves to null when the user stays,
   else to {clean}: true when everything is in the database, so that nothing is lost. */
async function leaveProject(ok){
 saveCurrentLayout();for(let i=0;dbSaving&&i<150;i++)await new Promise(r=>setTimeout(r,100));
 if(dbReady&&unsavedInDb())await saveToDb(true);if(isSample())return {clean:true};
 const open=substationData.filter((x,i)=>dbStatus(x,i)!=="saved").map(x=>x.name);if(!open.length)return {clean:true};
 return await ask("Not saved in the database: "+open.join(", ")+" of project "+plantName+". If you go on, this work is removed from this browser. To keep a copy, cancel and choose Export, All data.",{ok,danger:true})?{clean:false}:null;
}
/* Puts another project in the app. cables: the cable data by ECR number. Undo does not go back to a project that is saved. */
function swapProject(name,list,at,cables,clean){
 document.querySelectorAll("#toasts .bad").forEach(t=>t.remove()); // about the project that is left
 const old=substationData.map(cableKeyOf);if(stepTimer)recordStep();held.clear();localStorage.removeItem(DB_SAMPLE);
 $("cableSchedulingFrame").contentWindow?.postMessage({type:"PUNEET_CAD_FORGET"},location.origin);if(clean)old.forEach(k=>localStorage.removeItem(k));
 plantName=name;substationData=list;localStorage.setItem("acadSubstationUserDataLoaded","1");
 if(!list[0].layout)list[0].layout={state:blankSubstationState(),settings:{...standardSettings(),...list[0].defaultSettings}};
 list.forEach(x=>{const k=cableKeyOf(x),c=cables.get(x.id);if(c)localStorage.setItem(k,JSON.stringify(c));else localStorage.removeItem(k)});
 $("plantName").value=name;$("substationCount").value=list.length;renderSubstations();$("activeSubstation").value=String(at);loadSubstationLayout(at);renderSubstations();closeMoveCard();openEdit3d();renderSubstationTabs();
 if(clean){clearTimeout(stepTimer);stepTimer=null;steps.length=0;stepAt=-1}else stepNote="Project "+name+" opened";persist();if(clean)recordStep();
}

const whyNot=v=>v.why?'<p class="hint error" role="alert" style="margin:0">'+esc(v.why)+'</p>':"";
const ecrFields=(v,first)=>'<label>'+(first?"First ECR":"ECR name")+'<input name="ecr" type="text" maxlength="60" required value="'+esc(v.ecr)+'"></label><label>Department<input name="department" type="text" maxlength="80" list="departmentList" placeholder="Type or choose, may stay empty" value="'+esc(v.department)+'"></label><label>Building<select name="building">'+["G+1","G+3"].map(b=>'<option'+(b===v.building?" selected":"")+'>'+b+'</option>').join("")+'</select></label><label>Room length X (mm)<input name="roomX" type="number" min="1000" required value="'+esc(v.roomX)+'"></label><label>Room depth Y (mm)<input name="roomY" type="number" min="1000" required value="'+esc(v.roomY)+'"></label>';
const ecrOf=v=>({id:newId(),name:v.ecr.trim(),department:v.department.trim(),roomX:Number(v.roomX),roomY:Number(v.roomY),building:v.building,layout:null});
async function newProject(){
 let v={project:"",ecr:"ECR1",department:"",building:"G+1",roomX:75000,roomY:25000};
 for(;;){
  v=await askForm("New project",whyNot(v)+'<label>Project or plant name<input name="project" type="text" maxlength="80" required value="'+esc(v.project)+'"></label>'+ecrFields(v,true),"Create project");if(!v)return;
  const why=!v.project.trim()?"Enter the project name.":!v.ecr.trim()?"Enter the ECR name.":sameName(v.project,plantName)||projectTaken(v.project)?"There is already a project "+v.project.trim()+". Choose another name, or add the ECR to that project.":"";if(!why)break;v.why=why;
 }
 const go=await leaveProject("Create project");if(!go)return;const x=ecrOf(v),s=standardSettings();
 x.layout={state:blankSubstationState(),settings:{...s,roomX:x.roomX,roomY:x.roomY,siteX:x.roomX+4000,siteY:x.roomY+4000,buildingConfig:x.building,floorLevels:x.building==="G+3"?"G + 3":"G + 1"}};
 swapProject(v.project.trim(),[x],0,new Map(),go.clean);dbNoteNow();queueDb(300);renderDb();notify("Project "+plantName+" created with "+x.name+". Add its panels, or add more ECRs.",false);
}
async function addEcr(projectId){
 if(projectId&&!await openFromDb(projectId))return;if(substationData.length>=50)return notify("Maximum 50 ECRs in a project.",true);
 let n=substationData.length+1;while(ecrTaken("ECR"+n))n++;let v={ecr:"ECR"+n,department:"",building:"G+1",roomX:75000,roomY:25000};
 for(;;){
  v=await askForm("Add an ECR to "+plantName,whyNot(v)+ecrFields(v),"Add ECR");if(!v)return;
  const why=!v.ecr.trim()?"Enter the ECR name.":ecrTaken(v.ecr)?plantName+" already has an ECR named "+v.ecr.trim()+".":"";if(!why)break;v.why=why;
 }
 saveCurrentLayout();const x=ecrOf(v);x.defaultSettings=substationData[0]?.layout?.settings||readSettings();substationData.push(x);
 $("substationCount").value=substationData.length;renderSubstations();$("activeSubstation").value=String(substationData.length-1);saveSubstations();applyActiveSubstation();persist();notify(x.name+" added to "+plantName+". Choose Open panels to enter its panels.",false);
}
const ecrTaken=(name,not)=>substationData.some(x=>x!==not&&sameName(x.name,name))||otherEcrs().some(e=>sameName(e.project,plantName)&&sameName(e.name,name));
function renameEcr(i,v){
 const x=substationData[i];v=v.trim();if(v===x.name)return renderProjects();if(!v||ecrTaken(v,x)){notify(v?plantName+" already has an ECR named "+v+".":"An ECR needs a name.",true);return renderProjects(true)}
 x.name=v;if(i===(Number($("activeSubstation").value)||0))$("projectName").value=v;saveSubstations();renderSubstations();renderSubstationTabs();renderAll();syncCableSchedulingFrame();
}
async function openEcr(id,projectId){
 if(projectId&&!await openFromDb(projectId,id))return;const i=substationData.findIndex(x=>x.id===id);if(i<0)return;switchSubstation(i);showPage("panels");
}
async function addDepartment(){
 const v=await askForm("Add a department",'<label>Department name<input name="name" type="text" maxlength="80" required></label>',"Add department"),name=v?.name.trim();if(!name)return;
 if(allDepartments().some(d=>sameName(d,name)))return notify("There is already a department "+name+".",true);
 try{await dbCall("",{action:"department",name});notify(name+" added. Choose it in the Department column of an ECR.",false)}catch(e){notify("The department was not added: "+e.message,true)}refreshDb();
}
async function removeDepartment(name){
 try{await dbCall("",{action:"removeDepartment",name});notify("Department "+name+" removed.",false)}catch(e){notify("Department "+name+" was not removed: "+e.message,true)}refreshDb();
}

const byDepartment=(a,b)=>!a.department-!b.department||String(a.department||"").localeCompare(b.department||"")||a.at-b.at;
const head=own=>'<thead><tr class="groups"><th class="g-calc"><span></span></th><th class="'+(own?"g-entry":"g-calc")+'" colspan="2"><span>'+(own?"Your entries":"From the project")+'</span></th><th class="g-calc" colspan="4"><span>Calculated</span></th><th class="g-calc" colspan="2"><span>Record</span></th></tr><tr class="heads"><th class="h-calc num">#</th>'+["Department","ECR"].map(t=>'<th'+(own?"":' class="h-calc"')+'>'+t+'</th>').join("")+["Building","Panels","All equipment","Cable rows","Database",""].map(t=>'<th class="h-calc">'+t+'</th>').join("")+'</tr></thead>';
const projectCard=(name,open,rows,buttons,edit=open)=>'<div class="card flush project'+(open?" now":"")+'"><div class="projhead"><h2>'+esc(name)+'</h2>'+(open?'<span class="pill good">Open now</span>':"")+'<span class="hint">'+many(new Set(rows.map(r=>r.department).filter(Boolean)).size,"department")+", "+many(rows.length,"ECR")+", "+many(rows.reduce((n,r)=>n+r.panels,0),"panel")+'</span><div class="sp"></div>'+buttons+'</div><div class="table-wrap gridt"><table>'+head(edit)+'<tbody>'
 +rows.sort(byDepartment).map((r,n)=>'<tr'+(r.active?' class="sel"':"")+'><td class="num">'+(n+1)+'</td>'+r.cells+'<td class="calc">'+esc(r.building||"")+'</td><td class="calc r">'+r.panels+'</td><td class="calc r">'+r.equipment+'</td><td class="calc r">'+r.cable_rows+'</td><td class="calc">'+r.record+'</td><td class="calc">'+r.button+'</td></tr>').join("")+'</tbody></table></div></div>';
const fixed=e=>'<td class="calc">'+esc(e.department||"")+'</td><td class="calc"><b>'+esc(e.name)+'</b></td>';
/* The rows of a project: of the open one (id "") from the app, of another from the database. edit: with fields to type in. */
function projectRows(id,edit=false){
 const stored=db.ecrs||[];
 if(id)return stored.filter(e=>e.project_id===id).map((e,i)=>({...e,at:i,cells:fixed(e),record:'<span class="pill good">Saved</span> <span class="hint">'+dbDate(e.updated_at)+'</span>',button:'<button class="btn" type="button" data-ecr="'+e.id+'" data-from="'+id+'">Open panels</button>'}));
 const active=Number($("activeSubstation").value)||0;
 const own=substationData.map((x,i)=>{
  const b=ecrForDb(x,i),[equipment,cable_rows]=dbRows(b),st=DB_STATES[dbStatus(x,i)],e=stored.find(q=>q.id===x.id);
  return {...x,at:i,active:i===active,department:x.department||"",building:x.building,panels:b.equipment.panels?.length||0,equipment,cable_rows,
   cells:!edit?fixed(x):'<td class="entry"><input data-key="d'+x.id+'" data-pdept="'+i+'" list="departmentList" value="'+esc(x.department||"")+'" placeholder="Type or choose" aria-label="Department of '+esc(x.name)+'"></td><td class="entry"><input data-key="n'+x.id+'" data-pname="'+i+'" maxlength="60" value="'+esc(x.name)+'" aria-label="Name of ECR '+(i+1)+'"></td>',
   record:'<span class="pill '+st[0]+'">'+st[1]+'</span>'+(e?' <span class="hint">'+dbDate(e.updated_at)+'</span>':""),button:'<button class="btn" type="button" data-key="o'+x.id+'" data-ecr="'+x.id+'">Open panels</button>'}});
 // ECRs of this project that another computer added, or that were deleted here only.
 const more=otherEcrs().filter(e=>sameName(e.project,plantName)).map((e,i)=>({...e,at:100+i,cells:fixed(e),record:'<span class="pill pending">Only in the database</span> <span class="hint">'+dbDate(e.updated_at)+'</span>',button:'<button class="btn" type="button" data-ecr="'+e.id+'" data-from="'+e.project_id+'">Open panels</button> <button class="btn danger" type="button" data-gone="'+e.id+'">Remove</button>'}));
 return [...own,...more];
}
const otherProjects=()=>[...new Map(otherEcrs().filter(e=>!sameName(e.project,plantName)).map(e=>[e.project_id,e.project]))].sort((a,b)=>a[1].localeCompare(b[1]));

/* The row of projects above every page. Pointing at a project shows its data; a click opens it and locks the display
   until the same button, Close or Escape. shown and locked: a project number, "" for the open project, null for none. */
let shown=null,locked=null,hoverTimer=null;
const LOCK='<svg class="i" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3.500 7.500h9V14h-9zM5.500 7.500V5a2.500 2.500 0 0 1 5 0v2.500"/></svg>';
function drawProjectRow(){
 const box=$("projectRow");if(!box||PUBLISHED_VIEW)return;const list=[["",plantName],...otherProjects()].sort((a,b)=>a[1].localeCompare(b[1]));
 if(shown&&!list.some(p=>p[0]===shown))shown=locked=null;
 const h=list.map(([id,name])=>{const n=id?db.ecrs.filter(e=>e.project_id===id).length:substationData.length;return '<button type="button" class="projbtn" data-show="'+id+'" aria-current="'+!id+'" aria-pressed="'+(locked===id)+'">'+LOCK+'<span>'+esc(name)+'</span><small>'+many(n,"ECR")+'</small></button>'}).join("")+'<button type="button" class="projbtn add" data-new title="New project">+ New project</button>';
 if(box.dataset.html!==h){const at=document.activeElement?.dataset?.show,had=box.contains(document.activeElement);box.innerHTML=h;box.dataset.html=h;if(had)box.querySelector('[data-show="'+at+'"]')?.focus()}
 drawProjectCard();
}
function drawProjectCard(){
 let c=$("projectCard");const b=shown===null?null:$("projectRow").querySelector('[data-show="'+shown+'"]');if(!b){c?.remove();return}
 if(!c){c=document.createElement("div");c.id="projectCard";c.setAttribute("role","region");document.body.append(c)}
 const name=shown?otherProjects().find(p=>p[0]===shown)[1]:plantName,on=locked!==null;c.className=on?"locked":"";c.setAttribute("aria-label","Project "+name);
 const h=projectCard(name,!shown,projectRows(shown),on?'<button class="btn" type="button" data-add="'+shown+'">Add ECR</button><button class="btn" type="button" data-close>Close</button>':'<span class="hint">'+(shown?"Click to open this project and lock the display":"Click to lock the display")+'</span>',false);
 if(c.dataset.html!==h){c.innerHTML=h;c.dataset.html=h}
 const a=b.getBoundingClientRect(),row=$("projectRow").getBoundingClientRect();c.style.top=Math.min(a.bottom,row.bottom)+4+"px";c.style.left=Math.max(8,Math.min(a.left,innerWidth-c.offsetWidth-8))+"px";
}
function showProject(id,lock=false){clearTimeout(hoverTimer);shown=id;if(id===null||lock)locked=id;drawProjectRow()}
async function clickProject(id){
 if(locked===id)return showProject(null);showProject(id,true);if(id&&await openFromDb(id))showProject("",true);
}
function initProjectRow(){
 const box=$("projectRow"),later=(id,ms)=>{clearTimeout(hoverTimer);if(locked===null)hoverTimer=setTimeout(()=>{if(locked===null)showProject(id)},ms)};
 box.addEventListener("pointerover",e=>{const b=e.target.closest("[data-show]");if(b&&e.pointerType!=="touch")later(b.dataset.show,shown===null?120:60)});box.addEventListener("pointerleave",()=>later(null,250));
 box.addEventListener("focusin",e=>{if(e.target.matches("[data-show]:focus-visible"))later(e.target.dataset.show,0)});box.addEventListener("focusout",e=>{if(!box.contains(e.relatedTarget)&&!e.relatedTarget?.closest?.("#projectCard"))later(null,250)});
 box.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.new!==undefined){showProject(null);newProject()}else clickProject(b.dataset.show)});
 document.addEventListener("pointerover",e=>{if(e.target.closest?.("#projectCard"))clearTimeout(hoverTimer)});document.addEventListener("pointerout",e=>{if(e.target.closest?.("#projectCard")&&!e.relatedTarget?.closest?.("#projectCard"))later(null,250)});
 document.addEventListener("click",e=>{const b=e.target.closest?.("#projectCard button"),d=b?.dataset;if(!d)return;showProject(null);if(d.ecr)openEcr(d.ecr,d.from);else if(d.add!==undefined)addEcr(d.add);else if(d.gone)removeFromDb(d.gone,db.ecrs.find(q=>q.id===d.gone).name)});
 document.addEventListener("keydown",e=>{if(e.key==="Escape"&&shown!==null&&!document.querySelector("dialog[open]"))showProject(null)});
 window.addEventListener("resize",()=>{if(shown!==null)drawProjectCard()});
}

/* Drawn after the current event, so that Tab still reaches the next field. A field being typed in is left alone. */
let projectsTimer=null;
function renderProjects(force=false){clearTimeout(projectsTimer);projectsTimer=setTimeout(()=>{drawProjectRow();drawProjects(force)},0)}
function drawProjects(force){
 const box=$("projectsBody");if(!box||box.closest(".hidden"))return;const at=box.contains(document.activeElement)?document.activeElement:null;
 if(!force&&at?.matches("input")&&at.value!==at.defaultValue)return;const back=at?.dataset.key;
 const on=db.state==="on",others=otherProjects();
 $("departmentList").innerHTML=allDepartments().map(d=>'<option value="'+esc(d)+'">').join("");
 $("projectsNote").textContent=on?many(others.length+1,"project")+", "+many(allDepartments().length,"department"):db.busy?"Reading the other projects…":"Only the open project is shown. The database is not connected";$("addDepartment").disabled=!on;
 let h=projectCard(plantName,true,projectRows("",true),'<button class="btn" type="button" data-go="project">Rename</button><button class="btn primary" type="button" data-add="">Add ECR</button>');
 h+=others.map(([id,name])=>projectCard(name,false,projectRows(id),'<button class="btn" type="button" data-add="'+id+'">Add ECR</button>')).join("");
 const use=[...substationData.map(x=>[x.department,plantName]),...otherEcrs().map(e=>[e.department,e.project])],deps=allDepartments();
 if(deps.length)h+='<div class="card flush project"><div class="projhead"><h2>Departments</h2></div><div class="table-wrap gridt"><table><thead><tr class="heads"><th class="h-calc num">#</th><th class="h-calc">Department</th><th class="h-calc">ECRs</th><th class="h-calc">Projects</th><th class="h-calc"></th></tr></thead><tbody>'
  +deps.map((d,i)=>{const u=use.filter(q=>sameName(q[0],d));return '<tr><td class="num">'+(i+1)+'</td><td class="calc"><b>'+esc(d)+'</b></td><td class="calc r">'+u.length+'</td><td class="calc">'+esc([...new Set(u.map(q=>q[1]))].join(", "))+'</td><td class="calc">'+(u.length||!on?"":'<button class="btn danger" type="button" data-nodept="'+esc(d)+'">Remove</button>')+'</td></tr>'}).join("")+'</tbody></table></div></div>';
 box.innerHTML=h;if(back){const f=box.querySelector('[data-key="'+back+'"]');f?.focus();if(f?.matches("input"))f.select()}
}
function initProjects(){
 initProjectRow();
 const box=$("projectsBody");$("newProject").onclick=newProject;$("addDepartment").onclick=addDepartment;
 box.addEventListener("change",e=>{const d=e.target.dataset;if(d.pdept!==undefined)setDepartment(Number(d.pdept),e.target.value);if(d.pname!==undefined)renameEcr(Number(d.pname),e.target.value);renderProjects(true)});
 box.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target.matches("input"))e.target.blur()});
 box.addEventListener("click",e=>{const d=e.target.closest("button")?.dataset;if(!d)return;
  if(d.ecr)openEcr(d.ecr,d.from);else if(d.add!==undefined)addEcr(d.add);else if(d.nodept)removeDepartment(d.nodept);else if(d.gone)removeFromDb(d.gone,db.ecrs.find(q=>q.id===d.gone).name)});
}
