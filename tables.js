/* Search, filters, sorting, bulk edit and keyboard movement in the layout tables, and the links from an issue to the field it is about.
   decorateTables() runs after every render; it works on the rows that index.html and plan-tools.js have drawn. */
const TABLES={
 panelTable:{kind:"panel",page:"panels",one:"panel",list:()=>state.panels},
 openingTable:{kind:"opening",page:"openings",one:"opening",list:()=>state.openings},
 transformerTable:{kind:"tx",page:"transformers",one:"transformer",list:()=>state.transformers||[]},
 busTable:{kind:"bus",page:"busducts",one:"bus duct",list:()=>state.buses}
};
const BLANK_IS_AUTO=["fixedRow","fixedX","position","ductEnd","ductBend"];
const many=(n,one)=>n+" "+one+(n===1?"":"s"),// Rows in the order of the list, also when the table is shown sorted. A table that was just drawn gets its numbers here.
rowsOf=id=>{const r=[...$(id).querySelectorAll("tbody tr")];r.forEach((x,i)=>x.dataset.at??=i);return r.sort((a,b)=>a.dataset.at-b.dataset.at)};
const tableOfKind=kind=>Object.keys(TABLES).find(id=>TABLES[id].kind===kind);

/* Issues. Each message can point to rows or to a setting: {kind,i,k} or {setting}. Filled by updateStats. */
let issueLinks=new Map();
/* Warnings need a check or a decision; everything else is an error in the layout or the data. */
const WARNINGS=/height exceeds|differs from requested default|placeholder sizes|reserved margins|reserved free margin|rear-to-wall|mm required\.$|panel floor selection|requires lineup direction/;
const isWarning=msg=>WARNINGS.test(msg);
/* Issues that the user has opened blink in yellow, on the page and on the plan, until they no longer apply.
   The key leaves out measurements, so an issue that is only partly corrected keeps blinking. */
const openedIssues=new Map(),issueKey=msg=>msg.replace(/[+-]?\d[\d,.]*(?: x [\d.]+)*(?= mm| more| transformer)/g,"#");
let fixTargets=[];
const fixing=(kind,i)=>fixTargets.some(t=>t.kind===kind&&t.i===i);
function trackIssues(){
 const now=new Map((window.currentLayoutIssues||[]).map(m=>[issueKey(m),m])),done=[];
 openedIssues.forEach((_,k)=>{if(now.has(k))openedIssues.set(k,now.get(k));else{done.push(openedIssues.get(k));openedIssues.delete(k)}});
 fixTargets=[...openedIssues.values()].flatMap(m=>issueLinks.get(m)||[]);if(done.length)notify("Resolved: "+done[0]+(done.length>1?" and "+(done.length-1)+" more":""),false);markIssues();
}
function markIssues(){
 document.querySelectorAll(".fixme:not(svg *)").forEach(e=>e.classList.remove("fixme"));
 fixTargets.forEach(t=>{if(t.setting){const e=$(t.setting);(e?.closest(".field")||e)?.classList.add("fixme");return}
  const id=tableOfKind(t.kind);if(t.i<0){$(id).querySelectorAll("tbody [data-k=width],tbody [data-k=depth],tbody [data-k=height]").forEach(e=>e.classList.add("fixme"));return}
  const r=rowsOf(id)[t.i],e=t.k&&r?.querySelector('[data-k="'+t.k+'"]');(e||r?.cells[0].querySelector("[data-k]"))?.classList.add("fixme")});
 const list=[...openedIssues.values()],bar=$("fixBar");bar.hidden=!list.length;if(list.length)bar.innerHTML='<b>'+(list.length>1?list.length+" issues to correct":"To correct")+'</b><div>'+list.map(m=>'<div>'+esc(m)+' <button class="linkbtn" type="button" data-unfix="'+window.currentLayoutIssues.indexOf(m)+'">Stop blinking</button></div>').join("")+'</div>';
}
function forgetIssues(msgs){(msgs||[...openedIssues.values()]).forEach(m=>openedIssues.delete(issueKey(m)));fixTargets=[...openedIssues.values()].flatMap(m=>issueLinks.get(m)||[]);markIssues();renderPreview()}
function startFixing(msg){openedIssues.set(issueKey(msg),msg);fixTargets=[...openedIssues.values()].flatMap(m=>issueLinks.get(m)||[]);markIssues()}
// A one-line list of issues above a drawing or table; each opens the place to correct it.
function issueStrip(head,list,max){const all=window.currentLayoutIssues;return esc(head)+list.slice(0,max).map(m=>'<button class="linkbtn" type="button" data-issue="'+all.indexOf(m)+'">'+esc(m)+'</button>').join(" · ")+(list.length>max?' · <button class="linkbtn" type="button" data-go="issuesPage">'+(list.length-max)+' more</button>':"")}
function targetsOfIds(ids){
 return ids.map(id=>{if(id==="AHU")return {setting:"ahuHeight"};
  for(const kind of ["panel","tx","bus","opening"]){const i=TABLES[tableOfKind(kind)].list().findIndex(o=>o.id===id);if(i>=0)return {kind,i}}}).filter(Boolean);
}
function rowIssues(kind){const m=new Map();issueLinks.forEach((to,msg)=>to.forEach(t=>{if(t.kind===kind&&t.i>=0)m.set(t.i,[...(m.get(t.i)||[]),msg])}));return m}
function issueAction(msg){
 const to=issueLinks.get(msg)||[],t=to[0];if(!t)return "";if(t.setting)return "Open setting";
 const id=tableOfKind(t.kind),same=to.filter(x=>x.kind===t.kind),item=TABLES[id].list()[t.i];return same.length>1?"Open "+many(same.length,TABLES[id].one):t.i>=0?"Open "+(item?.id||TABLES[id].one):"Open "+TABLES[id].one+"s";
}
function issueRows(list){
 return list.map((m,i)=>{const act=issueAction(m),p=(issueLinks.get(m)||[]).find(t=>t.kind==="panel"||t.kind==="tx"),n=(window.currentLayoutIssues||[]).indexOf(m);
  return '<div class="rowline issue-item'+(act?" can-open":"")+'"'+(act?' data-issue="'+n+'"':"")+'><span class="pill '+(isWarning(m)?"pending":"bad")+'">'+(isWarning(m)?"Warning":"Error")+'</span><div>'+esc(m)+'</div>'+(p&&p.i>=0&&(p.kind==="tx"||state.panels[p.i]?.draw!=="No")?'<button class="btn" type="button" data-issue-plan="'+n+'">Show on plan</button>':"")+(act?'<button class="btn" type="button" data-issue="'+n+'">'+esc(act)+'</button>':"")+'</div>'}).join("");
}
function flash(el){el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");setTimeout(()=>el.classList.remove("flash"),2600)}
function openIssue(n){
 const to=issueLinks.get(window.currentLayoutIssues[n])||[],t=to[0];if(!t)return;startFixing(window.currentLayoutIssues[n]);
 if(t.setting){const el=$(t.setting);showPage(el.closest(".tabpane").id);el.scrollIntoView({block:"center"});return}
 const id=tableOfKind(t.kind),cfg=TABLES[id];showPage(cfg.page);if(t.i<0)return;
 const same=to.filter(x=>x.kind===t.kind);clearFilter(id);cfg.picked=new Set(same.length>1?same.map(x=>cfg.list()[x.i]):[]);decorateTables();
 const r=rowsOf(id)[t.i];if(r){(r.querySelector('[data-k="'+t.k+'"]')||r).scrollIntoView({block:"center",inline:"nearest"});r.querySelector(".rowpick").focus({preventScroll:true})}
}
function showIssueOnPlan(n){
 const t=(issueLinks.get(window.currentLayoutIssues[n])||[]).find(t=>t.kind==="panel"||t.kind==="tx");if(!t)return;startFixing(window.currentLayoutIssues[n]);
 planGroup=false;planSel=t.kind==="tx"?{tx:t.i}:{id:state.panels[t.i].id};previewZoom=1;previewPanX=previewPanY=0;showPage("previewTab");renderPreview();applyPreviewZoom();openMoveCard();
if(t.kind==="panel"&&LayoutRules.floorOf(state.panels[t.i])===3)$("floor3PlanPanel").scrollIntoView();
}

/* Search, filter and bulk edit bar above each table. */
const barOf=id=>$(id+"Tools");
function clearFilter(id){const b=barOf(id);b.querySelectorAll("[data-f]").forEach(e=>e.type==="checkbox"?e.checked=false:e.value="");TABLES[id].hiddenRows=new Set()}
function applyFilter(id){
 const cfg=TABLES[id],b=barOf(id),f=Object.fromEntries([...b.querySelectorAll("[data-f]")].map(e=>[e.dataset.f,e.type==="checkbox"?e.checked:e.value.trim().toLowerCase()])),bad=rowIssues(cfg.kind),words=(f.q||"").split(/\s+/).filter(Boolean);
 // Rows are hidden when the filter changes, not while you type in the table, so a row never disappears during an edit.
 cfg.hiddenRows=new Set(cfg.list().filter((o,i)=>{const text=Object.entries(o).filter(([k])=>k!=="row").map(([,v])=>v).join(" ").toLowerCase();
  return !(words.every(w=>text.includes(w))&&(!f.type||String(PanelColors.typeName(o.type)).toLowerCase()===f.type)&&(!f.floor||String(LayoutRules.floorOf(o))===f.floor)&&(!f.bad||bad.has(i)))}));
 cfg.picked=new Set([...cfg.picked].filter(o=>!cfg.hiddenRows.has(o)));cfg.from=cfg.list();
}
function bulkControl(id){ // the value box is a copy of the field in the table, so it has the same choices and limits
 const cfg=TABLES[id],b=barOf(id),k=b.querySelector("[data-bulk=field]").value,src=$(id).querySelector('tbody [data-k="'+k+'"]'),slot=b.querySelector("[data-bulk=slot]");if(!src||slot.dataset.k===k&&slot.dataset.from===cfg.page)return;
 const el=src.cloneNode(true);["data-i","data-k","data-kind","data-tx","id"].forEach(a=>el.removeAttribute(a));el.classList.remove("flash");if(el.tagName==="INPUT"){el.value="";el.removeAttribute("value");el.placeholder=BLANK_IS_AUTO.includes(k)&&id!=="openingTable"?"Automatic":"New value"}el.setAttribute("aria-label","New value");
 slot.replaceChildren(el);slot.dataset.k=k;slot.dataset.from=cfg.page;el.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();applyBulk(id)}});
}
function applyBulk(id){
 const cfg=TABLES[id],b=barOf(id),k=b.querySelector("[data-bulk=field]").value,el=b.querySelector("[data-bulk=slot]").firstElementChild,items=cfg.list().filter(o=>cfg.picked.has(o)),name=b.querySelector("[data-bulk=field]").selectedOptions[0]?.textContent;
 if(!items.length||!el)return;const num=el.type==="number",auto=BLANK_IS_AUTO.includes(k)&&id!=="openingTable";
 if(num&&(!el.reportValidity()||el.value===""&&!auto)){if(el.value===""&&el.validity.valid)notify("Enter a value for "+name+".",true);return}
 const v=el.value===""?"":num||k==="floor"?Number(el.value):el.value;
 const refused=[];items.forEach(o=>{if(cfg.kind==="panel"&&["fixedRow","floor","order"].includes(k)){const why=movePanelByTable(o,k,k==="fixedRow"?LayoutRules.fixedRowOf({fixedRow:v})||"":v);if(why)refused.push(why);return}
  o[k]=v;if(cfg.kind==="tx"&&(k==="feeds"||k==="side"))o.ductEnd=o.ductBend=""});if(cfg.kind==="tx")delete state.txPlaceholder;
 stepNote=(substationData[Number($("activeSubstation").value)||0]?.name||"")+": "+name+" "+(v===""?"cleared":"set to "+(el.selectedOptions?.[0]?.textContent||v))+" for "+many(items.length-refused.length,cfg.one);persist();if(refused.length)notify(many(refused.length,cfg.one)+" could not move. "+refused[0],true);if(refused.length<items.length)notify(name+" changed for "+many(items.length-refused.length,cfg.one)+". Undo puts it back.",false);
}
async function deleteBulk(id){
 const cfg=TABLES[id],items=cfg.list().filter(o=>cfg.picked.has(o));if(!items.length||!await ask("Delete "+many(items.length,cfg.one)+"? Undo brings "+(items.length===1?"it":"them")+" back.",{ok:"Delete",danger:true}))return;
 const a=cfg.list(),keep=a.filter(o=>!items.includes(o));a.splice(0,a.length,...keep);cfg.picked.clear();if(cfg.kind==="tx")delete state.txPlaceholder;persist();notify(many(items.length,cfg.one)+" deleted. Undo brings "+(items.length===1?"it":"them")+" back.",false);
}
function initTables(){
 Object.entries(TABLES).forEach(([id,cfg])=>{
  cfg.picked=new Set();cfg.hiddenRows=new Set();const b=document.createElement("div"),panel=cfg.kind==="panel";b.id=id+"Tools";b.className="tools";
  b.innerHTML='<input type="search" data-f="q" placeholder="Search" aria-label="Search '+cfg.one+'s">'+(panel?'<select data-f="type" aria-label="Panel type"></select><select data-f="floor" aria-label="Floor"><option value="">All floors</option><option value="1">Floor 1</option><option value="3">Floor 3</option></select>':"")+'<label class="toggle3d"><input type="checkbox" data-f="bad"> With issues</label><span class="hint" data-count role="status"></span><button class="btn" type="button" data-bulk="show">Clear filter</button>'
   +'<div class="bulk" role="group" aria-label="Change the ticked rows"><b data-bulk="n"></b><select data-bulk="field" aria-label="Field to change"></select><span data-bulk="slot"></span><button class="btn primary" type="button" data-bulk="apply">Apply</button><button class="btn danger" type="button" data-bulk="delete">Delete</button></div>';
  const box=$(id),at=box.closest(".card.flush")||box;at.before(b);
  b.addEventListener("input",e=>{if(e.target.dataset.f){applyFilter(id);decorateTables()}});b.querySelector("[data-bulk=field]").onchange=()=>bulkControl(id);
  b.addEventListener("click",e=>{const w=e.target.dataset.bulk;if(w==="apply")applyBulk(id);if(w==="delete")deleteBulk(id);if(w==="show"){clearFilter(id);decorateTables()}});
  box.addEventListener("change",e=>{const c=e.target;if(!c.matches(".rowpick,.pickall"))return;e.stopPropagation();
   if(c.matches(".pickall"))cfg.list().forEach(o=>{if(!cfg.hiddenRows.has(o))c.checked?cfg.picked.add(o):cfg.picked.delete(o)});else{const o=cfg.list()[rowsOf(id).indexOf(c.closest("tr"))];c.checked?cfg.picked.add(o):cfg.picked.delete(o)}decorateTables()});
  const sort=e=>{const th=e.target.closest("thead th");if(!th||e.target.matches(".pickall"))return;const at=[...th.parentNode.cells].indexOf(th),k=$(id).querySelector("tbody tr")?.cells[at]?.querySelector("[data-k]")?.dataset.k;if(k)sortTable(id,k)};
  box.addEventListener("click",sort);box.addEventListener("keydown",e=>{if(e.target.matches("th")&&["Enter"," "].includes(e.key)){e.preventDefault();sort(e)}});
  keepFocus(box);
 });
 document.addEventListener("click",e=>{const a=e.target.closest("[data-issue]"),p=e.target.closest("[data-issue-plan]"),u=e.target.closest("[data-unfix]");if(p)showIssueOnPlan(Number(p.dataset.issuePlan));else if(a)openIssue(Number(a.dataset.issue));if(u)forgetIssues([window.currentLayoutIssues[Number(u.dataset.unfix)]])});
}
/* Click a heading to sort, again to reverse, and once more for the original order. The order is worked out on the click,
   so a row does not jump away while you edit it. New rows come last. */
function sortTable(id,k){
 const cfg=TABLES[id],was=cfg.sort,dir=was?.k===k?(was.dir===1?-1:0):1;if(!dir)cfg.sort=null;else{
  const value=(o,i)=>k==="fixedRow"&&cfg.kind==="panel"?+o.row||0:k==="floor"?LayoutRules.floorOf(o):o[k]??"",num=v=>v!==""&&Number.isFinite(Number(v));
  const l=cfg.list().map((o,i)=>[o,value(o,i),i]).sort((a,b)=>(a[1]===""?1:0)-(b[1]===""?1:0)||(num(a[1])&&num(b[1])?a[1]-b[1]:String(a[1]).localeCompare(String(b[1]),undefined,{numeric:true}))*dir||a[2]-b[2]);cfg.sort={k,dir,order:l.map(x=>x[0])}}
 decorateTables();
}
function showPanelRow(id){const i=state.panels.findIndex(p=>p.id===id),o=state.panels[i],cfg=TABLES.panelTable;if(!o)return;if(cfg.hiddenRows.delete(o))decorateTables();const r=rowsOf("panelTable")[i];r.scrollIntoView({block:"center",inline:"nearest"});flash(r.cells[0]);r.querySelector("[data-k=id]").focus({preventScroll:true})}
/* Panel rows have the colour of their type, and a line where the type changes. */
function markTypes(){
 const colors=categoryColorMap(readSettings());let last=null;
 $("panelTable").querySelectorAll("tbody tr").forEach(r=>{if(r.hidden)return;const t=PanelColors.typeName(state.panels[r.dataset.at]?.type),c=colors.get(t);r.classList.add("cat");c?r.style.setProperty("--cat",c):r.style.removeProperty("--cat");r.classList.toggle("newtype",last!==null&&t!==last);last=t});
}
function decorateTables(){
 Object.entries(TABLES).forEach(([id,cfg])=>{
  const b=barOf(id);if(!b)return;const list=cfg.list(),rows=rowsOf(id),bad=rowIssues(cfg.kind),type=b.querySelector("[data-f=type]");
  if(type){const now=type.value,types=[...new Set(list.map(p=>PanelColors.typeName(p.type)))],key=types.join("|");if(type.dataset.key!==key){type.dataset.key=key;type.innerHTML='<option value="">All types</option>'+types.map(t=>'<option>'+esc(t)+'</option>').join("");type.value=types.includes(now)?now:""}}
  if(cfg.from!==list)applyFilter(id); // another substation, or an undo
  b.hidden=!list.length;cfg.picked=new Set(list.filter(o=>cfg.picked.has(o)));let shown=0;
  if(rows.length===list.length)rows.forEach((r,i)=>{
   const o=list[i];let c=r.querySelector(".rowpick");if(!c){c=document.createElement("input");c.type="checkbox";c.className="rowpick";c.setAttribute("aria-label","Tick "+(o.id||cfg.one));r.cells[0].classList.add("pick");r.cells[0].prepend(c)}
   c.checked=cfg.picked.has(o);r.hidden=cfg.hiddenRows.has(o);if(!r.hidden)shown++;const m=bad.get(i);r.classList.toggle("has-issue",!!m);r.cells[0].title=m?m.join("\n"):"";
  });
  const body=$(id).querySelector("tbody"),heads=[...$(id).querySelectorAll("thead th")];
  if(body){const pos=cfg.sort?new Map(cfg.sort.order.map((o,i)=>[o,i])):null,want=pos?[...rows].sort((a,b)=>(pos.get(list[a.dataset.at])??1e9)-(pos.get(list[b.dataset.at])??1e9)||a.dataset.at-b.dataset.at):rows;if([...body.rows].some((r,i)=>r!==want[i]))body.append(...want);
   heads.forEach((h,i)=>{const k=rows[0]?.cells[i]?.querySelector("[data-k]")?.dataset.k;if(!k)return;h.tabIndex=0;h.title="Sort by "+h.textContent.toLowerCase();h.setAttribute("aria-sort",cfg.sort?.k===k?cfg.sort.dir>0?"ascending":"descending":"none")})}
  if(cfg.kind==="panel")markTypes();
  const th=$(id).querySelector("thead th");if(th&&!th.querySelector(".pickall")){const c=document.createElement("input");c.type="checkbox";c.className="pickall";c.setAttribute("aria-label","Tick all rows shown");th.prepend(c)}
  const all=th?.querySelector(".pickall"),n=cfg.picked.size;if(all){all.checked=n>0&&n===shown;all.indeterminate=n>0&&n<shown}
  const on=[...b.querySelectorAll("[data-f]")].some(e=>e.type==="checkbox"?e.checked:e.value);b.querySelector("[data-count]").textContent=shown<list.length?shown+" of "+list.length+" shown":many(list.length,cfg.one);b.querySelector("[data-bulk=show]").hidden=!on;
  b.querySelector(".bulk").hidden=!n;b.querySelector("[data-bulk=n]").textContent=n+" ticked";
  const field=b.querySelector("[data-bulk=field]");if(!field.options.length&&rows[0]){field.innerHTML=[...rows[0].cells].map((c,i)=>[c.querySelector("[data-k]")?.dataset.k,heads[i].textContent]).filter(([k])=>k&&k!=="id"&&k!=="fixedX").map(([k,h])=>'<option value="'+k+'">'+esc(h)+'</option>').join("");if(cfg.kind==="panel")field.value="width"}
  if(n){if(field.value==="feeds")b.querySelector("[data-bulk=slot]").dataset.k="";bulkControl(id)}
 });
}
/* A change draws the table again. This keeps the place: Tab and Enter move on, and a click lands where it was made. */
function keepFocus(box){
 const all=()=>[...box.querySelectorAll("input,select,button")],go=el=>{if(!el)return;el.focus();if(el.matches("input:not([type=checkbox])"))el.select()};
 box.addEventListener("keydown",e=>{
  const el=e.target;if(!["Tab","Enter"].includes(e.key)||!el.dataset.k||e.key==="Enter"&&el.tagName==="SELECT"||e.altKey||e.ctrlKey||e.metaKey)return;
  const list=all(),at=list.indexOf(el);let n;
  if(e.key==="Tab"){const step=e.shiftKey?-1:1;n=at+step;while(list[n]&&(list[n].closest("tr").hidden||!list[n].dataset.k))n+=step}
  else{const rows=[...box.querySelectorAll("tbody tr")].filter(r=>!r.hidden),r=rows[rows.indexOf(el.closest("tr"))+(e.shiftKey?-1:1)];n=r?list.indexOf(r.querySelector('[data-k="'+el.dataset.k+'"]')):-1;if(n<0)n=at}
  if(!list[n])return;e.preventDefault();el.blur();go(all()[n]);
 });
 box.addEventListener("mousedown",e=>{
  const el=e.target.closest("input,select,button");if(!el||el===document.activeElement)return;const n=all().indexOf(el);
  setTimeout(()=>{if(!el.isConnected&&el.dataset.k)go(all()[n])},0);
  document.addEventListener("mouseup",u=>{const now=all()[n];if(!el.isConnected&&!el.dataset.k&&now&&document.elementFromPoint(u.clientX,u.clientY)===now)now.click()},{once:true});
 });
}
