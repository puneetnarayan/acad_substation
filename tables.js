/* Search, filters, sorting, bulk edit and keyboard movement in the layout tables, and the links from an issue to the field it is about.
   decorateTables() runs after every render; it works on the rows that renderGrid() in grid.js has drawn. */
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
  const r=rowsOf(id)[t.i],e=t.k&&r?.querySelector('[data-k="'+t.k+'"]');(e||r?.querySelector("[data-k]"))?.classList.add("fixme")});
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

/* Find, filters and the bar for the chosen rows. */
const barOf=id=>$(id+"Tools");
const valueAt=(cfg,i,k)=>{const o=cfg.list()[i];return k[0]==="="?cfg.calcs?.[i]?.[+k.slice(1)]??"":k==="floor"?LayoutRules.floorOf(o):o[k]??""};
function clearFilter(id){const b=barOf(id);b.querySelectorAll("[data-f]").forEach(e=>e.type==="checkbox"?e.checked=false:e.value="");TABLES[id].colf={};TABLES[id].hiddenRows=new Set()}
function applyFilter(id){
 const cfg=TABLES[id],b=barOf(id),words=b.querySelector("[data-f=q]").value.toLowerCase().split(/\s+/).filter(Boolean),only=b.querySelector("[data-f=bad]").checked,bad=rowIssues(cfg.kind),cols=Object.entries(cfg.colf);
 // Rows are hidden when the filter changes, not while you type in the table, so a row never disappears during an edit.
 cfg.hiddenRows=new Set(cfg.list().filter((o,i)=>{const text=Object.entries(o).filter(([k])=>k!=="row").map(([,v])=>v).join(" ").toLowerCase();
  return !(words.every(w=>text.includes(w))&&(!only||bad.has(i))&&cols.every(([k,set])=>set.has(String(valueAt(cfg,i,k)))))}));
 cfg.picked=new Set([...cfg.picked].filter(o=>!cfg.hiddenRows.has(o)));cfg.from=cfg.list();
}
function bulkControl(id){
 const cfg=TABLES[id],b=barOf(id),k=b.querySelector("[data-bulk=field]").value,slot=b.querySelector("[data-bulk=slot]"),f=fieldOf(cfg,k);if(!f||slot.dataset.k===k&&k!=="feeds")return;
 slot.innerHTML=fieldHtml(f,f[2]==="select"?f[3]()[0][0]:"","","New value");slot.dataset.k=k;const el=slot.firstElementChild;if(el.tagName==="INPUT")el.placeholder=f[2]==="auto"?"Automatic":"New value";el.addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();applyBulk(id)}});
}
function applyBulk(id){
 const cfg=TABLES[id],b=barOf(id),f=fieldOf(cfg,b.querySelector("[data-bulk=field]").value),el=b.querySelector("[data-bulk=slot]").firstElementChild,items=cfg.list().filter(o=>cfg.picked.has(o));if(!items.length||!el||!f)return;
 const name=f[1],r=coerce(f,el.value);if(!el.checkValidity()||r.skip||r.err){notify(r.err?r.err+".":"Enter a value for "+name+".",true);return}
 const v=r.v,refused=items.map(o=>cfg.na?.(o,f[0])?o.id+" has no bus duct.":setField(cfg,o,f[0],v)).filter(Boolean),n=items.length-refused.length;
 stepNote=ecrName()+": "+name+" "+(v===""?"cleared":"set to "+(el.selectedOptions?.[0]?.textContent||v))+" for "+many(n,cfg.one);persist();if(refused.length)notify(many(refused.length,cfg.one)+" could not be changed. "+refused[0],true);if(n)notify(name+" changed for "+many(n,cfg.one)+". Undo puts it back.",false);
}
function initTables(){
 Object.entries(TABLES).forEach(([id,cfg])=>{
  cfg.picked=new Set();cfg.hiddenRows=new Set();cfg.colf={};const b=gridToolbar(id),box=$(id);box.before(b);let lastPick=-1;
  b.addEventListener("input",e=>{if(e.target.dataset.f){applyFilter(id);decorateTables()}});b.querySelector("[data-bulk=field]").onchange=()=>bulkControl(id);
  b.addEventListener("click",e=>{const w=e.target.dataset.bulk;if(w==="apply")applyBulk(id);if(w==="none"){cfg.picked.clear();decorateTables()}if(w==="show"){clearFilter(id);decorateTables()}});
  let shift=false;box.addEventListener("click",e=>{if(e.target.matches(".rowpick"))shift=e.shiftKey},true);
  box.addEventListener("change",e=>{const c=e.target;if(!c.matches(".rowpick,.pickall"))return;e.stopImmediatePropagation();const set=(o,on)=>on?cfg.picked.add(o):cfg.picked.delete(o);
   if(c.matches(".pickall"))cfg.list().forEach(o=>{if(!cfg.hiddenRows.has(o))set(o,c.checked)});
   else{const rows=[...$(id).querySelectorAll("tbody tr")],at=rows.indexOf(c.closest("tr")),from=shift&&lastPick>=0?lastPick:at;rows.slice(Math.min(at,from),Math.max(at,from)+1).forEach(r=>{if(!r.hidden)set(cfg.list()[r.dataset.at],c.checked)});lastPick=at;shift=false}decorateTables()});
  const sort=e=>{const th=e.target.closest("th[data-col]");if(!th)return;const k=th.dataset.col;if(!e.target.closest(".colbtn")){sortTable(id,k);return}
   const own=k.startsWith(OWN)&&k.slice(OWN.length);columnMenu(th,{dir:cfg.sort?.k===k?cfg.sort.dir:0,sort:d=>sortTable(id,k,d),values:cfg.list().map((o,i)=>String(valueAt(cfg,i,k))),chosen:cfg.colf[k],filter:set=>{set?cfg.colf[k]=set:delete cfg.colf[k];applyFilter(id);decorateTables()},extra:own?[["Rename column",()=>changeColumn(id,own)],["Remove column",()=>changeColumn(id,own,true)]]:[]})};
  box.addEventListener("click",sort);box.addEventListener("keydown",e=>{if(!e.target.matches("th[data-col]"))return;if(["Enter"," "].includes(e.key)){e.preventDefault();sort(e)}if(e.key==="ArrowDown"&&e.altKey){e.preventDefault();e.target.querySelector(".colbtn").click()}});
  bindGrid(id);keepFocus(box);
 });
 bindCombos();
 document.addEventListener("click",e=>{const a=e.target.closest("[data-issue]"),p=e.target.closest("[data-issue-plan]"),u=e.target.closest("[data-unfix]");if(p)showIssueOnPlan(Number(p.dataset.issuePlan));else if(a)openIssue(Number(a.dataset.issue));if(u)forgetIssues([window.currentLayoutIssues[Number(u.dataset.unfix)]])});
}
/* Fields with a list: click the arrow, or press Alt+Down. Other text can still be typed. */
function bindCombos(){
 const open=el=>{const k=el.dataset.k||el.parentNode.dataset.k,id=el.closest(".gridt")?.id||el.closest(".tools")?.id.replace(/Tools$/,"")||"panelTable",opts=fieldOf(TABLES[id],k)[3]().map(String);
  const p=popup(el,(p,close)=>{opts.forEach(t=>{const b=document.createElement("button");b.type="button";b.className="popitem"+(t===el.value?" on":"");b.textContent=t;b.onpointerdown=e=>e.preventDefault();b.onclick=()=>{close();el.focus();el.value=t;el.dispatchEvent(new Event("change",{bubbles:true}))};p.append(b)})},"poplist");
  const items=[...p.children];p.addEventListener("keydown",e=>{const i=items.indexOf(document.activeElement);if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();items[(i+(e.key==="ArrowDown"?1:-1)+items.length)%items.length].focus()}});(items.find(b=>b.classList.contains("on"))||items[0])?.focus()};
 document.addEventListener("mousedown",e=>{const el=e.target;if(!el.matches?.("input.combo")||e.clientX<el.getBoundingClientRect().right-22)return;e.preventDefault();const x=e.clientX,y=e.clientY;if(document.activeElement!==el)document.activeElement?.blur?.();setTimeout(()=>{const now=document.elementFromPoint(x,y);if(now?.matches("input.combo"))open(now)},0)},true);
 document.addEventListener("keydown",e=>{if(e.altKey&&e.key==="ArrowDown"&&e.target.matches?.("input.combo")){e.preventDefault();open(e.target)}});
}
/* Click a heading to sort, again to reverse, and once more for the original order. The order is worked out on the click,
   so a row does not jump away while you edit it. New rows come last. */
function sortTable(id,k,dir){
 const cfg=TABLES[id],was=cfg.sort;dir??=was?.k===k?(was.dir===1?-1:0):1;if(!dir)cfg.sort=null;else{
  const num=v=>v!==""&&Number.isFinite(Number(v));
  const l=cfg.list().map((o,i)=>[o,valueAt(cfg,i,k),i]).sort((a,b)=>(a[1]===""?1:0)-(b[1]===""?1:0)||(num(a[1])&&num(b[1])?a[1]-b[1]:String(a[1]).localeCompare(String(b[1]),undefined,{numeric:true}))*dir||a[2]-b[2]);cfg.sort={k,dir,order:l.map(x=>x[0])}}
 decorateTables();
}
/* The number, ID and type of a panel have the colour of its type, with a line where the type changes. */
function markTypes(){
 const colors=categoryColorMap(readSettings());let last=null;
 $("panelTable").querySelectorAll("tbody tr").forEach(r=>{if(r.hidden)return;const t=PanelColors.typeName(state.panels[r.dataset.at]?.type),c=colors.get(t);r.classList.add("cat");c?r.style.setProperty("--cat",c):r.style.removeProperty("--cat");r.classList.toggle("newtype",last!==null&&t!==last);last=t});
}
// Orange cells: the field that an issue is about, or the ID when it is about the whole row.
function markCells(id,cfg,rows){
 $(id).querySelectorAll("td.check").forEach(c=>{c.classList.remove("check");c.title=""});
 issueLinks.forEach((to,msg)=>to.forEach(t=>{if(t.kind!==cfg.kind||t.i<0)return;const r=rows[t.i],c=(t.k&&r?.querySelector('[data-k="'+t.k+'"]')||r?.querySelector("[data-k]"))?.closest("td");if(c){c.classList.add("check");c.title=(c.title?c.title+"\n":"")+msg}}));
}
function decorateTables(){
 const ctx=gridContext();
 Object.entries(TABLES).forEach(([id,cfg])=>{
  const b=barOf(id);if(!b)return;const list=cfg.list(),rows=rowsOf(id),bad=rowIssues(cfg.kind),box=$(id);if(rows.length!==list.length)return;fillCalc(id,ctx);
  if(cfg.from!==list)applyFilter(id); // another substation, or an undo
  cfg.picked=new Set(list.filter(o=>cfg.picked.has(o)));let shown=0;
  rows.forEach((r,i)=>{
   const o=list[i];let c=r.querySelector(".rowpick");if(!c){c=document.createElement("input");c.type="checkbox";c.className="rowpick";c.setAttribute("aria-label","Choose "+(o.id||cfg.one));r.cells[0].prepend(c)}
   c.checked=cfg.picked.has(o);r.classList.toggle("picked",c.checked);r.hidden=cfg.hiddenRows.has(o);if(!r.hidden)shown++;const m=bad.get(i);r.classList.toggle("has-issue",!!m);r.cells[0].title=m?m.join("\n"):"";
  });
  const body=box.querySelector("tbody"),pos=cfg.sort?new Map(cfg.sort.order.map((o,i)=>[o,i])):null,want=pos?[...rows].sort((a,b)=>(pos.get(list[a.dataset.at])??1e9)-(pos.get(list[b.dataset.at])??1e9)||a.dataset.at-b.dataset.at):rows;if([...body.rows].some((r,i)=>r!==want[i]))body.append(...want);
  box.querySelectorAll("th[data-col]").forEach(h=>{const k=h.dataset.col;h.tabIndex=0;h.title="Click to sort. The arrow opens the filter";h.classList.toggle("filtered",!!cfg.colf[k]);h.setAttribute("aria-sort",cfg.sort?.k===k?cfg.sort.dir>0?"ascending":"descending":"none")});
  if(cfg.kind==="panel")markTypes();markCells(id,cfg,rows);markCurrent(id);
  const th=box.querySelector("tr.heads th");if(!th.querySelector(".pickall")){const c=document.createElement("input");c.type="checkbox";c.className="pickall";c.setAttribute("aria-label","Choose all rows shown");th.prepend(c)}
  const all=th.querySelector(".pickall"),n=cfg.picked.size;all.checked=n>0&&n===shown;all.indeterminate=n>0&&n<shown;
  const only=b.querySelector("[data-f=bad]"),on=only.checked||b.querySelector("[data-f=q]").value||Object.keys(cfg.colf).length;b.querySelector("[data-count]").textContent=shown<list.length?shown+" of "+list.length+" shown":many(list.length,cfg.one);b.querySelector("[data-bulk=show]").hidden=!on;
  const pill=b.querySelector("[data-badpill]");pill.hidden=!bad.size&&!only.checked;pill.querySelector("span").textContent=many(bad.size,"row")+" to check";
  b.querySelector(".bulk").hidden=!n;b.querySelector("[data-bulk=n]").textContent=many(n,"row")+" chosen";
  const field=b.querySelector("[data-bulk=field]"),fs=allFields(cfg).filter(f=>f[0]!=="id"&&f[0]!=="fixedX"),key=fs.map(f=>f[0]).join("|");if(field.dataset.key!==key){const now=field.value||(cfg.kind==="panel"?"width":"");field.dataset.key=key;field.innerHTML=fs.map(f=>'<option value="'+esc(f[0])+'">'+esc(f[1])+'</option>').join("");if(fs.some(f=>f[0]===now))field.value=now}
  if(n)bulkControl(id);
 });
}
/* A change draws the table again. This keeps the place: Tab and Enter move on, and a click lands where it was made. */
function keepFocus(box){
 const all=()=>[...box.querySelectorAll("input,select,button")],go=el=>{if(!el)return;el.focus();if(el.matches("input:not([type=checkbox])"))el.select()};
 box.addEventListener("keydown",e=>{
  const el=e.target;const arrow=["ArrowUp","ArrowDown"].includes(e.key)&&el.tagName==="INPUT";if(!["Tab","Enter"].includes(e.key)&&!arrow||!el.dataset.k||e.key==="Enter"&&el.tagName==="SELECT"||e.altKey||e.ctrlKey||e.metaKey)return;
  const list=all(),at=list.indexOf(el);let n;
  if(e.key==="Tab"){const step=e.shiftKey?-1:1;n=at+step;while(list[n]&&(list[n].closest("tr").hidden||!list[n].dataset.k))n+=step}
  else{const rows=[...box.querySelectorAll("tbody tr")].filter(r=>!r.hidden),r=rows[rows.indexOf(el.closest("tr"))+(e.shiftKey||e.key==="ArrowUp"?-1:1)];n=r?list.indexOf(r.querySelector('[data-k="'+el.dataset.k+'"]')):-1;if(n<0)n=at}
  if(!list[n])return;e.preventDefault();el.blur();go(all()[n]);
 });
 box.addEventListener("mousedown",e=>{
  const el=e.target.closest("input,select,button");if(!el||el===document.activeElement)return;const n=all().indexOf(el);
  setTimeout(()=>{if(!el.isConnected&&el.dataset.k)go(all()[n])},0);
  document.addEventListener("mouseup",u=>{const now=all()[n];if(!el.isConnected&&!el.dataset.k&&now&&document.elementFromPoint(u.clientX,u.clientY)===now)now.click()},{once:true});
 });
}
