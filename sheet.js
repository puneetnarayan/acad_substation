/* Excel keys, selection, copy, clear and fill in the layout tables of grid.js. Every change follows the same rules as typing in one field. */
const SHEET_BLANK=["service","operation","connected","rating","feeds"]; // fields that may be empty, with those that can be automatic and the user's own columns
/* The cell in use and the other corner of the selection: {id: table, o: item, k: field}. */
let cell=null,corner=null,typing=false,inSheet=false,dragging=null,fillTo=null;
const sheetTd=c=>c&&rowsOf(c.id)[TABLES[c.id].list().indexOf(c.o)]?.querySelector('[data-k="'+CSS.escape(c.k)+'"]')?.closest("td");
const inputIn=td=>td?.querySelector("[data-k]"),sameCell=(a,b)=>a&&b&&a.id===b.id&&a.o===b.o&&a.k===b.k;
function cellOf(el){const td=el?.closest?.("td"),f=inputIn(td),box=td?.closest(".gridt"),r=td?.closest("tbody tr");return f&&box&&TABLES[box.id]&&r?{id:box.id,o:TABLES[box.id].list()[r.dataset.at],k:f.dataset.k}:null}
/* The selection as places among the rows shown and the columns that can be typed in. */
function area(){
 if(!cell)return null;const cfg=TABLES[cell.id],list=cfg.list(),rows=[...$(cell.id).querySelectorAll("tbody tr")].filter(r=>!r.hidden),items=rows.map(r=>list[r.dataset.at]),ks=allFields(cfg).map(f=>f[0]),end=corner&&items.includes(corner.o)?corner:cell,r=items.indexOf(cell.o),c=ks.indexOf(cell.k),r9=items.indexOf(end.o),c9=ks.indexOf(end.k);
 return r<0||c<0||c9<0?null:{id:cell.id,cfg,rows,items,ks,r,c,r9,c9,r1:Math.min(r,r9),r2:Math.max(r,r9),c1:Math.min(c,c9),c2:Math.max(c,c9)};
}
const manyCells=s=>s.r1!==s.r2||s.c1!==s.c2,inputAt=(s,r,c)=>s.rows[r]?.querySelector('[data-k="'+CSS.escape(s.ks[c])+'"]');
function paintSheets(){
 // Undo makes new items, so the selection goes on at the same place in the list.
 [cell,corner].forEach(c=>{if(!c)return;const l=TABLES[c.id].list(),i=l.indexOf(c.o);if(i>=0)c.i=i;else if(l[c.i])c.o=l[c.i]});
 if(inSheet&&cell&&!dragging&&(!document.activeElement||document.activeElement===document.body)){const f=inputIn(sheetTd(cell));if(f){typing=false;f.focus({preventScroll:true});if(f.matches("input"))f.select()}}
 document.querySelectorAll(".insel,.infill").forEach(e=>e.classList.remove("insel","infill"));document.querySelectorAll(".fillh").forEach(e=>e.remove());const s=inSheet&&area();if(!s)return;
 const mark=(a,b,cls)=>{for(let r=a;r<=b;r++)for(let c=s.c1;c<=s.c2;c++)inputAt(s,r,c)?.closest("td").classList.add(cls)};
 if(manyCells(s))mark(s.r1,s.r2,"insel");if(fillTo!==null)mark(s.r2+1,fillTo,"infill");
 const td=inputAt(s,s.r2,s.c2)?.closest("td");if(td){const h=document.createElement("i");h.className="fillh";h.title="Drag down to repeat the value";td.append(h)}
}
/* Goes to a cell. Leaving the old one saves it and draws the table again, so the new one is looked up afterwards. */
function goCell(to,keep){
 const old=document.activeElement;cell=to;if(!keep)corner=null;typing=false;inSheet=true;if(old?.closest?.(".gridt")&&old!==inputIn(sheetTd(to)))old.blur();
 inSheet=true;focusCell(to.id,TABLES[to.id].list().indexOf(to.o),to.k);paintSheets();
}
/* Writes many cells as one step. The moves of a panel come last, because its sizes decide what fits. */
function writeCells(id,edits,what="changed"){
 const cfg=TABLES[id],bad=[],late=["fixedRow","floor","order"];let n=0;
 [...edits.filter(e=>!late.includes(e.k)),...edits.filter(e=>late.includes(e.k))].forEach(({o,k,v})=>{
  if(cfg.na?.(o,k))return;const f=fieldOf(cfg,k),t=String(v).trim(),name=(o.id||"A row")+": ";
  if(!t&&!(f[2]==="auto"||k.startsWith(OWN)||SHEET_BLANK.includes(k))){bad.push(name+"a value is needed for "+f[1]);return}
  const r=t?coerce(f,v):{v:""};if(r.err){bad.push(name+r.err);return}const now=k==="floor"?LayoutRules.floorOf(o):o[k]??"";if(String(now)===String(r.v))return;
  const why=setField(cfg,o,k,r.v);if(why)bad.push(why);else n++});
 if(n){stepNote=ecrName()+": "+many(n,"cell")+" "+what;persist()}if(bad.length)notify(many(bad.length,"cell")+" not changed. "+bad.slice(0,3).join(". ")+(bad.length>3?" …":"."),true);
}
const shownText=f=>!f?"":f.tagName==="SELECT"?(f.value===""?"":f.selectedOptions[0]?.textContent||""):f.value;
const copyArea=s=>s.rows.slice(s.r1,s.r2+1).map((_,i)=>s.ks.slice(s.c1,s.c2+1).map((_,j)=>{const v=shownText(inputAt(s,s.r1+i,s.c1+j));return /[\t\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join("\t")).join("\n");
const eachCell=(s,fn)=>{const e=[];for(let r=s.r1;r<=s.r2;r++)for(let c=s.c1;c<=s.c2;c++)if(inputAt(s,r,c))e.push({o:s.items[r],k:s.ks[c],v:fn(r,c)});return e};
const clearArea=()=>{const s=area();if(s)writeCells(s.id,eachCell(s,()=>""),"cleared")};
/* Repeats the selection down to a row. One row with a number at the end of the ID or service counts on. */
function fillArea(to){
 const s=area();if(!s)return;const n=s.r2-s.r1+1,e=[];for(let r=s.r2+1;r<=to;r++)for(let c=s.c1;c<=s.c2;c++){const k=s.ks[c],v=shownText(inputAt(s,s.r1+(r-s.r1)%n,c)),m=n===1&&["id","service"].includes(k)&&v.match(/^(.*?)(\d+)$/);if(inputAt(s,r,c))e.push({o:s.items[r],k,v:m?m[1]+String(+m[2]+r-s.r2).padStart(m[2].length,"0"):v})}
 cell={id:s.id,o:s.items[s.r1],k:s.ks[s.c1]};corner={id:s.id,o:s.items[Math.min(to,s.items.length-1)],k:s.ks[s.c2]};writeCells(s.id,e,"filled");goCell(cell,true);
}
/* Keys. While a value is being typed, only the keys that leave the cell are taken. */
function sheetKey(e){
 const f=e.target;if(!f.dataset?.k||!f.closest("tbody")||e.isComposing||e.altKey)return;const s=area();if(!s)return;let open=false;try{open=f.matches("select:open")}catch(x){}if(open)return;
 const mod=e.ctrlKey||e.metaKey,k=e.key,run=fn=>{e.preventDefault();e.stopImmediatePropagation();fn()},maxR=s.rows.length-1,maxC=s.ks.length-1,extend=e.shiftKey;
 const move=(dr,dc)=>run(()=>{let r=extend?s.r9:s.r,c=extend?s.c9:s.c;do{r+=dr;c+=dc}while(inputAt(s,r,c)===null&&r>=0&&c>=0&&r<=maxR&&c<=maxC&&!extend);if(mod){if(dr)r=dr<0?0:maxR;if(dc)c=dc<0?0:maxC}to(r,c)});
 const to=(r,c)=>{r=Math.max(0,Math.min(maxR,r));c=Math.max(0,Math.min(maxC,c));const q={id:s.id,o:s.items[r],k:s.ks[c]};if(extend){corner=q;paintSheets();sheetTd(q)?.scrollIntoView({block:"nearest",inline:"nearest"})}else if(inputAt(s,r,c))goCell(q)};
 if(k==="Enter"&&f.tagName==="SELECT"&&!mod){run(()=>{try{f.showPicker()}catch(x){}});return}
 if(k==="Escape"){if(typing&&f.matches("input"))run(()=>{f.value=f.defaultValue;typing=false;f.select()});else if(corner)run(()=>{corner=null;paintSheets()});return}
 if(k==="ArrowUp"||k==="ArrowDown"){move(k==="ArrowUp"?-1:1,0);return}if(typing)return;
 if(k==="ArrowLeft"||k==="ArrowRight")move(0,k==="ArrowLeft"?-1:1);
 else if(k==="F2"&&f.matches("input"))run(()=>{typing=true;const v=f.value;f.value="";f.value=v});
 else if(k==="Home")run(()=>to(mod?0:s.r,0));else if(k==="End")run(()=>to(mod?maxR:s.r,maxC));
 else if(k==="Delete"||k==="Backspace")run(clearArea);
 else if(mod&&k.toLowerCase()==="d")run(()=>{if(s.r2>s.r1){const end=s.r2;cell={id:s.id,o:s.items[s.r1],k:s.ks[s.c1]};corner={id:s.id,o:s.items[s.r1],k:s.ks[s.c2]};writeCells(s.id,eachCell(s,(r,c)=>shownText(inputAt(s,s.r1,c))),"filled");corner.o=s.items[end];goCell(cell,true)}});
 else if(mod&&k.toLowerCase()==="a")run(()=>{goCell({id:s.id,o:s.items[0],k:s.ks[0]});corner={id:s.id,o:s.items[maxR],k:s.ks[maxC]};paintSheets()});
 else if(mod&&k.toLowerCase()==="z")run(()=>$(e.shiftKey?"redo":"undo").click());else if(mod&&k.toLowerCase()==="y")run(()=>$("redo").click());
}
function initSheets(){
 if(PUBLISHED_VIEW)return;
 Object.keys(TABLES).forEach(id=>{
  const box=$(id);box.addEventListener("keydown",sheetKey,true);
  box.addEventListener("input",e=>{if(e.target.dataset.k)typing=true});
  box.addEventListener("focusin",e=>{const c=e.target.dataset.k&&cellOf(e.target);inSheet=!!c;if(c){if(!sameCell(c,cell)){cell=c;corner=null}typing=false}paintSheets()});
  box.addEventListener("mousedown",e=>{
   if(e.button)return;if(e.target.matches(".fillh")){e.preventDefault();e.stopImmediatePropagation();dragging="fill";return}
   const c=e.target.closest("tbody")&&!e.target.matches(".rowpick")&&cellOf(e.target);if(!c)return;
   if(e.shiftKey&&inSheet&&cell?.id===id){e.preventDefault();e.stopImmediatePropagation();if(typing)goCell(cell);corner=c;paintSheets();return}
   if(sameCell(c,cell)&&inSheet&&!corner){if(e.target.matches("input"))typing=true;return}
   if(e.target.matches("select")){corner=null;return}
   e.preventDefault();e.stopImmediatePropagation();dragging="cells";goCell(c)},true);
 });
 const stop=()=>{const was=dragging,to=fillTo;dragging=fillTo=null;if(was==="fill"){const s=area();if(s&&to>s.r2)fillArea(to);else paintSheets()}};
 document.addEventListener("mousemove",e=>{
  if(!dragging)return;if(!(e.buttons&1)){stop();return}const box=$(cell.id),v=box.getBoundingClientRect();if(e.clientY>v.bottom-46)box.scrollTop+=14;else if(e.clientY<v.top+60)box.scrollTop-=14;
  const c=cellOf(document.elementFromPoint(e.clientX,e.clientY)),s=area();if(!c||!s||c.id!==cell.id)return;if(dragging==="fill")fillTo=Math.max(s.r2,s.items.indexOf(c.o));else corner=sameCell(c,cell)?null:c;e.preventDefault();paintSheets()});
 document.addEventListener("mouseup",()=>{if(dragging)stop()});
 document.addEventListener("focusin",e=>{if(inSheet&&!e.target.closest(".gridt,.pop")){inSheet=false;paintSheets()}});
 const mine=()=>inSheet&&!typing&&cell&&document.activeElement===inputIn(sheetTd(cell))&&area();
 document.addEventListener("copy",e=>{const s=mine();if(s){e.preventDefault();e.clipboardData.setData("text/plain",copyArea(s))}});
 document.addEventListener("cut",e=>{const s=mine();if(s){e.preventDefault();e.clipboardData.setData("text/plain",copyArea(s));clearArea()}});
 // One value fills the selection. A block starts at its first cell.
 document.addEventListener("paste",e=>{const s=mine();if(!s||!manyCells(s))return;const cells=readCells(e.clipboardData.getData("text"));if(!cells.length)return;e.preventDefault();e.stopImmediatePropagation();
  if(cells.length===1&&cells[0].length===1)writeCells(s.id,eachCell(s,()=>cells[0][0]),"pasted");else pasteRows(s.id,cells,s.cfg.list().indexOf(s.items[s.r1]),s.ks[s.c1])},true);
}
