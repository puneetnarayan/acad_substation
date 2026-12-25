/* The Config page: the colours of every item, and the database (api/db.js, tables in db/schema.sql).
   Items come from PanelColors.ITEMS and the panel categories in use, so new ones are listed without a change here. */

/* ---- Colours ---- */
// Colours belong to the project: a change is made in every ECR.
function changeColors(id,change,note){
 saveSettingMap(id,change);
 substationData.forEach(x=>[x.layout?.settings,x.defaultSettings].forEach(s=>{if(!s)return;const m=PanelColors.parseMap(s[id]);change(m);s[id]=JSON.stringify(m)}));
 stepNote=note;persist();
}
function colorRows(){
 const s=readSettings(),items=PanelColors.itemColors(s.itemColors),own=PanelColors.parseMap(s.itemColors),ownCat=PanelColors.parseMap(s.categoryColors);
 const at=Number($("activeSubstation").value)||0,types=[...state.panels,...substationData.flatMap((x,i)=>i===at?[]:x.layout?.state?.panels||[])].map(p=>p.type),usual=PanelColors.assign(types,{}),now=PanelColors.assign(types,ownCat);
 return [...PanelColors.ITEMS.map(([key,group,name,def,used])=>({map:"itemColors",key,group,name,used,def,color:items[key],own:PanelColors.isHex(own[key]),look:PanelColors.pale})),
  ...[...now].map(([t,c])=>({map:"categoryColors",key:t,group:"Panels",name:t,used:"Plan, 3D, PDF, DXF",def:usual.get(t),color:c,own:PanelColors.isHex(ownCat[t]),look:PanelColors.tint}))];
}
function setColor(r,v){
 v=String(v).trim().toLowerCase();if(/^[0-9a-f]{6}$/.test(v))v="#"+v;if(/^#[0-9a-f]{3}$/.test(v))v="#"+[...v.slice(1)].map(c=>c+c).join("");
 if(!PanelColors.isHex(v)){notify("“"+v+"” is not a colour code. Use six digits, such as #2f6fd0.",true);return renderColors()}
 if(v!==r.color)changeColors(r.map,m=>m[r.key]=v,"Colour of "+r.name+" changed to "+v);
}
function renderColors(){
 const box=$("colorTable");if(!box||box.closest(".hidden"))return;const rows=colorRows(),q=$("colorFind").value.trim().toLowerCase(),show=rows.filter(r=>(r.group+" "+r.name+" "+r.used+" "+r.color).toLowerCase().includes(q)),f=document.activeElement?.dataset?.color!==undefined?[document.activeElement.dataset.color,document.activeElement.type]:null,top=box.scrollTop;
 box.innerHTML='<table><thead><tr class="groups"><th class="g-calc" colspan="4"><span>Items</span></th><th class="g-entry" colspan="2"><span>Your entries</span></th><th class="g-calc" colspan="2"><span>Result</span></th></tr><tr class="heads"><th class="h-calc num">#</th><th class="h-calc">Item</th><th class="h-calc">Group</th><th class="h-calc">Used in</th><th>Colour</th><th>Code</th><th class="h-calc">On the plan</th><th class="h-calc">Usual colour</th></tr></thead><tbody>'
  +show.map((r,i)=>{const k=rows.indexOf(r),n=esc(r.name);return '<tr><td class="num">'+(i+1)+'</td><td class="calc">'+n+'</td><td class="calc">'+r.group+'</td><td class="calc">'+r.used+'</td><td class="entry"><input type="color" data-color="'+k+'" value="'+r.color+'" aria-label="Colour of '+n+'"></td><td class="entry"><input type="text" data-color="'+k+'" value="'+r.color+'" maxlength="7" spellcheck="false" aria-label="Colour code of '+n+'"></td><td class="calc">'+(r.used.includes("Plan")?'<i class="swatch" style="background:'+r.look(r.color)+';border-color:'+r.color+'"></i>':"")+'</td><td class="calc">'+(r.own?'<button class="btn" type="button" data-usual="'+k+'"><i class="swatch" style="background:'+r.def+';border-color:'+r.def+'"></i>Use usual</button>':"In use")+'</td></tr>'}).join("")+'</tbody></table>'+(show.length?"":'<p class="hint" style="padding:8px">No item matches.</p>');
 box.scrollTop=top;box.querySelectorAll("input[data-color]").forEach(e=>e.onchange=()=>setColor(rows[e.dataset.color],e.value));
 box.querySelectorAll("[data-usual]").forEach(b=>b.onclick=()=>{const r=rows[b.dataset.usual];changeColors(r.map,m=>delete m[r.key],"Usual colour of "+r.name+" restored")});
 if(f)box.querySelector('input[data-color="'+f[0]+'"][type='+f[1]+']')?.focus({preventScroll:true});
 $("colorReset").disabled=!rows.some(r=>r.own);
}

/* ---- Database ---- */
const DB_CODE="puneetCadDbCode",DB_SEEN="acadDbSaved"; // the access code is kept for this browser tab only
let db={state:"off"};
const dbSeen=()=>{try{return JSON.parse(localStorage.getItem(DB_SEEN))||{}}catch(e){return {}}},keepSeen=m=>localStorage.setItem(DB_SEEN,JSON.stringify(m));
const textMark=t=>{let a=5381,b=52711;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=Math.imul(a,33)^c;b=Math.imul(b,31)^c}return (a>>>0).toString(36)+(b>>>0).toString(36)};
async function dbCall(q,body){
 let r;try{r=await fetch("/api/db"+q,{method:body?"POST":"GET",headers:{Authorization:"Bearer "+(sessionStorage.getItem(DB_CODE)||""),...(body?{"Content-Type":"application/json"}:{})},body:body&&JSON.stringify(body),cache:"no-store"})}catch(e){throw Object.assign(new Error("The database service did not answer. Check the internet connection."),{kind:"none"})}
 const j=await r.json().catch(()=>null);if(j&&(r.ok||j.conflict))return j;
 throw Object.assign(new Error(j?.error||"The database service is not available at this address."),{kind:r.status===401?"code":r.status===503?"setup":"none",missing:j?.missing||[],reached:j?.reached});
}
/* One ECR as it is stored. Lists of the layout become equipment rows, so new kinds of equipment are stored without a change. */
function ecrForDb(x,i){
 const settings={...(x.layout?.settings||x.defaultSettings||{})};["activeSubstation","substationCount","plantName","projectName"].forEach(k=>delete settings[k]);
 const equipment={},rest={};Object.entries(x.layout?.state||{}).forEach(([k,v])=>{(Array.isArray(v)&&v.every(o=>o&&typeof o==="object"&&!Array.isArray(o))?equipment:rest)[k]=v});
 let c=null;try{c=JSON.parse(localStorage.getItem(cableKeyOf(x)))}catch(e){}const cables=c?.sampleData||{};
 return {id:x.id,project:plantName.trim(),department:(x.department||"").trim(),name:x.name,position:i,building:x.building,room_x:x.roomX,room_y:x.roomY,settings,equipment,cables,more:{state:rest,lists:Object.keys(equipment),hasLayout:!!x.layout,cableTables:Object.keys(cables),cableColumns:c?.ownColumns||{}}};
}
function ecrFromDb(e){
 const m=e.more||{},lists=(names,from)=>Object.fromEntries([...new Set([...(names||[]),...Object.keys(from||{})])].map(k=>[k,from?.[k]||[]]));
 const x={id:e.id,name:e.name,department:e.department||"",building:e.building||"G+1",roomX:e.room_x??"",roomY:e.room_y??"",layout:null},cables=lists(m.cableTables,e.cables);
 if(m.hasLayout)x.layout={state:{...blankSubstationState(),...m.state,...lists(m.lists,e.equipment)},settings:e.settings};else if(Object.keys(e.settings||{}).length)x.defaultSettings=e.settings;
 return {x,cables:Object.keys(cables).length?{version:1,savedAt:new Date().toISOString(),sampleData:cables,ownColumns:m.cableColumns||{}}:null};
}
/* What decides whether an ECR changed: not the order of the fields, empty lists, or what the cable pages write by themselves. */
const plain=v=>Array.isArray(v)?v.filter(r=>!["Number_of_Substations","Puneet_CAD_Layout_Updated_At"].includes(r?.Setting)).map(plain):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().filter(k=>!["Layout_Updated_At","lists","cableTables"].includes(k)&&!(Array.isArray(v[k])&&!v[k].length)).map(k=>[k,plain(v[k])])):v;
const markOf=(x,i)=>textMark(JSON.stringify(plain(ecrForDb(x,i))));
/* saved, changed, or new, as far as this browser knows. */
function dbStatus(x,i){const s=dbSeen()[x.id];return !s?"new":s.mark===markOf(x,i)?"saved":"changed"}
async function refreshDb(){
 if(!sessionStorage.getItem(DB_CODE)&&db.state!=="setup"){try{await dbCall("?what=list")}catch(e){db={state:e.kind==="code"?"off":e.kind,error:e.kind==="code"?"":e.message,missing:e.missing,reached:e.reached}}return renderDb()}
 db={...db,busy:"Reading the database…"};renderDb();
 try{const [use,list]=await Promise.all([dbCall("?what=usage"),dbCall("?what=list")]);db={state:"on",use,...list,at:new Date()}}
 catch(e){db={state:e.kind,error:e.message,missing:e.missing,reached:e.reached};if(e.kind==="code")sessionStorage.removeItem(DB_CODE)}
 renderDb();
}
async function saveToDb(){
 saveCurrentLayout();if(!plantName.trim())return notify("Enter the plant name on Project details first.",true);
 db.busy="Saving…";renderDb();const done=[],kept=[];
 try{
  const list=(await dbCall("?what=list")).ecrs,seen=dbSeen(),same=(a,b)=>String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();
  for(let i=0;i<substationData.length;i++){
   const x=substationData[i];
   // The same ECR: by its number, or by project and name when it came from a file.
   const e=list.find(q=>q.id===x.id)||list.find(q=>same(q.project,plantName)&&same(q.name,x.name)&&!substationData.some(o=>o!==x&&o.id===q.id));
   let known=seen[x.id]?.version??null;if(e&&e.id===x.id&&known===e.version&&seen[x.id].mark===markOf(x,i))continue;
   if(e&&!(e.id===x.id&&known===e.version)){
    db.busy="";if(!await ask(x.name+" was saved in the database on "+dbDate(e.updated_at)+" from another computer or file. Replace it with the one open here?",{ok:"Replace",danger:true})){kept.push(x.name);continue}
    if(e.id!==x.id){moveCableId(x.id,e.id);x.id=e.id}known=e.version;
   }
   const r=await dbCall("",{action:"save",ecr:{...ecrForDb(x,i),version:e?known:null}});
   if(r.conflict){kept.push(x.name);continue}
   seen[x.id]={version:r.version,mark:markOf(x,i)};keepSeen(seen);done.push(x.name);
  }
  saveSubstations();notify((done.length?"Saved to the database: "+done.join(", ")+".":kept.length?"":"Everything is already saved in the database.")+(kept.length?" Left as it was in the database: "+kept.join(", ")+".":""),kept.length>0);
 }catch(e){notify("Not saved to the database: "+e.message,true);if(e.kind==="code")sessionStorage.removeItem(DB_CODE)}
 db.busy="";await refreshDb();
}
async function openFromDb(id,name){
 saveCurrentLayout();const open=substationData.filter((x,i)=>dbStatus(x,i)!=="saved").map(x=>x.name);
 if(!await ask("Open project “"+name+"” from the database? It replaces the substations open in the app."+(open.length?" Not saved in the database: "+open.join(", ")+".":""),{ok:"Open"}))return;
 try{
  const p=await dbCall("?what=project&id="+encodeURIComponent(id));if(!p.ecrs?.length)return notify("This project has no ECRs.",true);
  if(stepTimer)recordStep();const seen=dbSeen(),got=p.ecrs.map(ecrFromDb);
  $("cableSchedulingFrame").contentWindow?.postMessage({type:"PUNEET_CAD_FORGET"},location.origin);
  plantName=p.name;substationData=got.map(g=>g.x);localStorage.setItem("acadSubstationUserDataLoaded","1");
  got.forEach(g=>{const k=cableKeyOf(g.x);if(g.cables)localStorage.setItem(k,JSON.stringify(g.cables));else localStorage.removeItem(k)});
  $("plantName").value=p.name;$("substationCount").value=substationData.length;renderSubstations();$("activeSubstation").value="0";loadSubstationLayout(0);renderSubstations();closeMoveCard();openEdit3d();renderSubstationTabs();stepNote="Project "+p.name+" opened from the database";persist();
  p.ecrs.forEach((e,i)=>seen[e.id]={version:e.version,mark:markOf(substationData[i],i)});keepSeen(seen);notify("Opened project "+p.name+": "+many(substationData.length,"ECR")+".");
 }catch(e){notify("The project could not be opened: "+e.message,true)}
 refreshDb();
}
async function removeFromDb(id,name){
 if(!await ask("Remove "+name+" from the database list? The copy open in the app is not changed.",{ok:"Remove",danger:true}))return;
 try{await dbCall("",{action:"remove",id});const s=dbSeen();delete s[id];keepSeen(s);notify(name+" removed from the database list.",false)}catch(e){notify(name+" was not removed: "+e.message,true)}refreshDb();
}
const dbDate=v=>{const d=new Date(v);return String(d.getDate()).padStart(2,"0")+"-"+d.toLocaleString("en-GB",{month:"short"}).slice(0,3)+"-"+d.getFullYear()+" "+d.toTimeString().slice(0,5)};
const dbSize=b=>b==null?"Not known":b<1e6?Math.round(b/1e3)+" KB":b<1e9?(b/1e6).toFixed(1)+" MB":(b/1e9).toFixed(2)+" GB";
function setDepartment(i,v){const x=substationData[i];v=v.trim();if((x.department||"")===v)return;x.department=v;stepNote=x.name+": department "+(v||"cleared");saveSubstations();renderSubstations();renderDb()}
function renderDb(){
 $("departmentList").innerHTML=[...new Set([...(db.departments||[]),...substationData.map(x=>x.department)].filter(Boolean))].map(d=>'<option value="'+esc(d)+'">').join("");
 const box=$("dbBody");if(!box||box.closest(".hidden"))return;const on=db.state==="on",u=db.use||{};
 $("dbState").className="pill "+(on?"good":"pending");$("dbState").textContent=db.busy||(on?"Connected":db.state==="setup"?"Not set up":"Not connected");$("dbSave").disabled=!on||!!db.busy;$("dbRefresh").disabled=!!db.busy;
 const meter=(label,v,fmt,note="")=>{const share=v?.allowed&&v.used!=null?Math.min(1,v.used/v.allowed):null;return '<div><span>'+label+'</span><strong>'+(v?.used==null?"Not known":fmt(v.used))+'</strong><span>'+(v?.allowed?"of "+fmt(v.allowed)+" allowed, "+(share*100<1&&v.used?"under 1":Math.round(share*100))+"% used":note)+'</span>'+(share===null?"":'<div class="meter" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.round(share*100)+'"><i class="'+(share>.9?"bad":share>.7?"warn":"")+'" style="width:'+Math.max(1,share*100)+'%"></i></div>')+'</div>'};
 const why=u.usageError?"Neon did not give this figure: "+u.usageError:u.noUsageKey?"Add NEON_API_KEY in Vercel to see this":"";
 let h="";
 if(on)h+='<div class="card kpi dbkpi"><div><span>Database</span><strong>'+esc(u.project||u.name)+'</strong><span>'+(u.plan?"Neon "+u.plan+" plan"+(u.region?", "+esc(u.region):""):"Neon Postgres")+'</span></div>'+meter("Storage used",u.storage,b=>dbSize(b/1.073741824))+meter("Network transfer this month",u.transfer,dbSize,why)+meter("Compute this month",u.compute,v=>v.toFixed(1)+" CU-hours",why)+'</div>'
  +(u.period?.to?'<p class="hint">Transfer and compute start again on '+dbDate(u.period.to).split(" ")[0]+'. Neon updates these figures with a delay.</p>':"");
 else h+='<div class="panel"><h2>Connect</h2>'+(db.state==="setup"?'<p>The database service needs these settings in the Vercel project, under Environment Variables:</p><ul>'+db.missing.map(m=>'<li><b>'+esc(m)+'</b>: '+({APP_ACCESS_CODE:"a code you choose, at least 12 characters. Users type it here.",DATABASE_URL:"the connection string of the Neon database."}[m]||"")+'</li>').join("")+'</ul>'+(db.reached===undefined?"":'<p class="hint'+(db.reached?'">The app reaches the Neon database.':' error">The app could not reach the Neon database. Check DATABASE_URL.')+'</p>')+'<p class="hint">Deploy again after adding them, then choose Refresh.</p>'
  :'<form id="dbForm" class="actions"><label for="dbCode">Access code</label><input id="dbCode" type="password" autocomplete="off" required><button class="btn primary">Connect</button></form><p class="hint">Kept until you close this browser tab. The app also works without the database: your data stay in this browser.</p>')+(db.error?'<p class="hint error" role="alert">'+esc(db.error)+'</p>':"")+'</div>';
 const state3={saved:["good","Saved"],changed:["pending","Changed since the last save"],new:["","Not in the database"]},units=x=>Object.values(ecrForDb(x,0).equipment).reduce((n,l)=>n+l.length,0);
 h+='<div class="card flush"><h2>ECRs open in the app</h2><div class="table-wrap gridt"><table><thead><tr class="groups"><th class="g-calc" colspan="3"><span>From the project</span></th><th class="g-entry"><span>Your entries</span></th><th class="g-calc" colspan="3"><span>Calculated</span></th></tr><tr class="heads"><th class="h-calc num">#</th><th class="h-calc">ECR</th><th class="h-calc">Project</th><th>Department</th><th class="h-calc">Building</th><th class="h-calc">Equipment items</th><th class="h-calc">Database</th></tr></thead><tbody>'
  +substationData.map((x,i)=>{const s=state3[dbStatus(x,i)];return '<tr><td class="num">'+(i+1)+'</td><td class="calc">'+esc(x.name)+'</td><td class="calc">'+esc(plantName)+'</td><td class="entry"><input data-dept="'+i+'" list="departmentList" value="'+esc(x.department||"")+'" placeholder="Type or choose" aria-label="Department of '+esc(x.name)+'"></td><td class="calc">'+esc(x.building)+'</td><td class="calc r">'+units(x)+'</td><td class="calc"><span class="pill '+s[0]+'">'+s[1]+'</span></td></tr>'}).join("")+'</tbody></table></div><p class="hint" style="padding:0 13px 10px">The project is the plant name on Project details.</p></div>';
 if(on){
  const groups=new Map();db.ecrs.forEach(e=>{if(!groups.has(e.project_id))groups.set(e.project_id,[]);groups.get(e.project_id).push(e)});
  h+='<div class="card flush"><h2>In the database: '+many(u.counts?.projects??groups.size,"project")+', '+many(db.ecrs.length,"ECR")+'</h2>'+(db.ecrs.length?'<div class="table-wrap gridt"><table><thead><tr class="groups"><th class="g-calc" colspan="4"><span>Saved ECRs</span></th><th class="g-calc" colspan="3"><span>Rows stored</span></th><th class="g-calc" colspan="2"><span>Record</span></th></tr><tr class="heads"><th class="h-calc">Project</th><th class="h-calc">ECR</th><th class="h-calc">Department</th><th class="h-calc">Building</th><th class="h-calc">Panels</th><th class="h-calc">All equipment</th><th class="h-calc">Cable rows</th><th class="h-calc">Last saved</th><th class="h-calc"></th></tr></thead><tbody>'
   +[...groups.values()].flatMap(g=>g.map((e,i)=>'<tr><td class="calc">'+(i?"":'<button class="btn" type="button" data-open="'+e.project_id+'">Open</button> <b>'+esc(e.project)+'</b>')+'</td><td class="calc">'+esc(e.name)+'</td><td class="calc">'+esc(e.department||"")+'</td><td class="calc">'+esc(e.building||"")+'</td><td class="calc r">'+e.panels+'</td><td class="calc r">'+e.equipment+'</td><td class="calc r">'+e.cable_rows+'</td><td class="calc">'+dbDate(e.updated_at)+'</td><td class="calc"><button class="btn danger" type="button" data-drop="'+e.id+'">Remove</button></td></tr>')).join("")+'</tbody></table></div>':'<p class="hint" style="padding:0 13px 10px">Nothing saved yet. Choose Save to database.</p>')+'</div>';
 }
 box.innerHTML=h;
 if($("dbForm"))$("dbForm").onsubmit=e=>{e.preventDefault();sessionStorage.setItem(DB_CODE,$("dbCode").value);refreshDb()};
 $("dbForget").hidden=!sessionStorage.getItem(DB_CODE);
 box.querySelectorAll("[data-dept]").forEach(e=>e.onchange=()=>setDepartment(Number(e.dataset.dept),e.value));
 box.querySelectorAll("[data-open]").forEach(b=>b.onclick=()=>openFromDb(b.dataset.open,db.ecrs.find(e=>e.project_id===b.dataset.open).project));
 box.querySelectorAll("[data-drop]").forEach(b=>b.onclick=()=>removeFromDb(b.dataset.drop,db.ecrs.find(e=>e.id===b.dataset.drop).name));
}
function initConfig(){
 $("colorFind").oninput=renderColors;
 $("colorReset").onclick=async()=>{if(!await ask("Put every item and panel category back to its usual colour?",{ok:"Reset colours"}))return;changeColors("categoryColors",m=>Object.keys(m).forEach(k=>delete m[k]));changeColors("itemColors",m=>Object.keys(m).forEach(k=>delete m[k]),"All colours reset")};
 $("dbSave").onclick=saveToDb;$("dbRefresh").onclick=()=>refreshDb();$("dbForget").onclick=()=>{sessionStorage.removeItem(DB_CODE);db={state:"off"};renderDb()};
 renderDb();
}
