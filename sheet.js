/* The layout tables as a spreadsheet: move with the arrow keys, select, copy and paste with Excel, fill down, type in the last line
   to add a row, quick entry, and several equal items at once. It works on the rows that index.html and plan-tools.js have drawn, and
   every change follows the same rules as typing in one field. Every new layout table should be listed here and in TABLES (tables.js). */
const SHEETS={
 panelTable:{cols:["id","floor","fixedRow","fixedX","type","service","order","width","depth","height","gap","front","rear","draw"],num:["fixedRow","fixedX","order","width","depth","height","gap","front","rear"],blank:["fixedRow","fixedX","service"],
  make:()=>({id:nextPanelId([...state.panels].pop()?.id),row:1,type:"Other",service:"",order:Math.max(0,...state.panels.map(p=>+p.order||0))+1,width:800,depth:1200,height:2200,gap:10,front:900,rear:900,draw:"Yes"}),
  texts:["id","type","service"],quick:"33KV-10, 33 kV Switchboard, 33 kV feeder 10, 600 x 2000 x 3200",several:["type","service","floor","width","depth","height","gap","front","rear"]},
 transformerTable:{cols:TX_FIELDS.map(f=>f[0]),num:TX_FIELDS.filter(f=>f[2]==="number").map(f=>f[0]),blank:["position","ductEnd","ductBend","feeds","rating"],
  make:()=>LayoutRules.newTransformer(nextTransformerNo(state.transformers)),
  texts:["id","rating"],quick:"TR-10, 2500 kVA, South, PMCC-01, 4000 x 3000 x 3500",several:["rating","side","cellWidth","cellDepth","cellHeight","width","depth","height"]},
 busTable:{cols:["id","type","service","x","y","width","depth","bottom","top","connected"],num:["x","y","width","depth","bottom","top"],blank:["service","connected"],
  make:()=>({id:freeId(state.buses,"BUS-01"),type:"LV Bus Duct",service:"",x:10000,y:10000,width:1000,depth:800,bottom:2500,top:3500,connected:""}),
  texts:["id","type","service"],quick:"BUS-10, LV Bus Duct, Incomer 1, 1000 x 800",several:["type","service","x","y","width","depth","bottom","top"]},
 openingTable:{cols:["id","type","wall","position","width","height","operation"],num:["position","width","height"],blank:["operation"],
  make:()=>({id:freeId(state.openings,"OP-01"),type:"Door",wall:"South",position:1000,width:1000,height:2100,operation:"Swing Out"}),several:["type","wall","position","width","height","operation"]}
};
// The next number after id that the list does not have: P-09 gives P-10.
function freeId(list,id){const m=String(id).match(/^(.*?)(\d*)$/),have=new Set(list.map(o=>String(o.id)));let n=parseInt(m[2],10)||1;const at=()=>m[1]+(m[2]?"":"-")+String(n).padStart(Math.max(2,m[2].length),"0");while(have.has(at()))n++;return at()}
/* The cell in use and the other corner of the selection: {id: table, i: place in the list (-1 is the line for a new row), k: field}. */
let cell=null,corner=null,editing=false,inTable=false,dragging=null,fillTo=null;
const tdOf=c=>{const el=c&&$(c.id).querySelector(c.i<0?'tfoot [data-k="'+c.k+'"]':'tbody tr[data-at="'+c.i+'"] [data-k="'+c.k+'"]');return el?.closest("td")};
const fieldOf=td=>td?.querySelector("[data-k]");
const cellOf=el=>{const td=el?.closest?.("td"),box=td?.closest(".xl"),f=fieldOf(td);if(!box||!f)return null;const r=td.parentNode;return {id:box.id,i:r.closest("tfoot")?-1:Number(r.dataset.at),k:f.dataset.k}};
const linesOf=id=>[...$(id).querySelectorAll("tbody tr:not([hidden]),tfoot tr")],lineAt=(c,rows)=>rows.findIndex(r=>c.i<0?r.closest("tfoot"):Number(r.dataset.at)===c.i);
function area(){
 if(!cell)return null;const rows=linesOf(cell.id),ks=SHEETS[cell.id].cols,a=lineAt(cell,rows);let b=corner?lineAt(corner,rows):a;if(a<0)return null;if(b<0)b=a;const ca=ks.indexOf(cell.k),cb=corner?ks.indexOf(corner.k):ca;
 return {id:cell.id,rows,ks,r:a,c:ca,r1:Math.min(a,b),r2:Math.max(a,b),c1:Math.min(ca,cb),c2:Math.max(ca,cb)};
}
const placeIn=(s,r,c)=>{r=Math.max(0,Math.min(s.rows.length-1,r));c=Math.max(0,Math.min(s.ks.length-1,c));const row=s.rows[r];return {id:s.id,i:row.closest("tfoot")?-1:Number(row.dataset.at),k:s.ks[c]}};
const several=s=>s&&(s.r1!==s.r2||s.c1!==s.c2);

/* Puts the focus on the cell in use. When a waiting change draws the table again, paintSheets does it on the new table. */
function focusCell(){const f=fieldOf(tdOf(cell));if(!f)return;if(document.activeElement!==f)f.focus({preventScroll:true});if(f.matches("input"))f.select();f.scrollIntoView({block:"nearest",inline:"nearest"})}
function goCell(to,extend){
 const old=document.activeElement;corner=extend?corner||cell:null;const from=cell;cell=to;if(extend){[cell,corner]=[from,to];paintSelection();tdOf(corner)?.scrollIntoView({block:"nearest",inline:"nearest"});return}
 const typed=editing;editing=false;if(old?.closest?.(".xl")&&(typed||old!==fieldOf(tdOf(cell))))old.blur();focusCell();paintSelection();
}
function paintSelection(){
 document.querySelectorAll(".xl .insel,.xl .infill").forEach(e=>e.classList.remove("insel","infill"));document.querySelectorAll(".fillh").forEach(e=>e.remove());
 const s=inTable&&area();if(!s)return;
 s.rows.slice(s.r1,s.r2+1).forEach(r=>s.ks.slice(s.c1,s.c2+1).forEach(k=>{if(several(s))r.querySelector('[data-k="'+k+'"]')?.closest("td").classList.add("insel")}));
 if(fillTo!==null)s.rows.slice(s.r2+1,fillTo+1).forEach(r=>s.ks.slice(s.c1,s.c2+1).forEach(k=>r.querySelector('[data-k="'+k+'"]')?.closest("td").classList.add("infill")));
 const end=s.rows[s.r2];if(!end.closest("tfoot")){const h=document.createElement("i");h.className="fillh";h.title="Drag down to repeat the value";end.querySelector('[data-k="'+s.ks[s.c2]+'"]')?.closest("td").append(h)}
}
/* Runs after every render. */
function paintSheets(){
 if(PUBLISHED_VIEW)return;
 const lists={typeList:[...new Set(state.panels.map(p=>p.type))],panelList:state.panels.map(p=>p.id),wallList:["North","South","East","West"]};
 Object.entries(lists).forEach(([id,v])=>{let d=$(id);if(!d){d=document.createElement("datalist");d.id=id;document.body.append(d)}const html=v.filter(Boolean).map(x=>'<option value="'+esc(x)+'">').join("");if(d.innerHTML!==html)d.innerHTML=html});
 const bad=new Map();issueLinks.forEach((to,msg)=>to.forEach(t=>{if(t.i>=0&&t.k){const id=tableOfKind(t.kind),key=id+"|"+t.i+"|"+t.k;bad.set(key,[...(bad.get(key)||[]),msg])}}));
 Object.entries(SHEETS).forEach(([id,cfg])=>{
  const box=$(id),table=box.querySelector("table");box.classList.add("xl");if(!table)return;
  if(!table.tFoot){const f=table.createTFoot(),heads=[...table.tHead.rows[0].cells];f.innerHTML='<tr class="newrow">'+cfg.cols.map((k,i)=>'<td><input type="text" data-k="'+k+'" autocomplete="off" aria-label="New row: '+esc(heads[i].textContent)+'"'+(i?"":' placeholder="Type or paste"')+'></td>').join("")+"<td></td></tr>";
   f.addEventListener("change",e=>{e.stopPropagation();const v=e.target.value.trim(),k=e.target.dataset.k;if(v)writeCells(id,[{i:TABLES[id].list().length,k,v}],true)})}
  const link=(k,list)=>table.querySelectorAll('input[data-k="'+k+'"]').forEach(e=>e.setAttribute("list",list));
  if(id==="panelTable")link("type","typeList");if(id==="busTable")link("connected","panelList");if(id==="openingTable")link("wall","wallList");if(id==="transformerTable")table.tFoot.querySelector("[data-k=feeds]").setAttribute("list","panelList");
  table.querySelectorAll("tbody tr").forEach(r=>cfg.cols.forEach(k=>{const m=bad.get(id+"|"+r.dataset.at+"|"+k),td=r.querySelector('[data-k="'+k+'"]')?.closest("td");td?.classList.toggle("badcell",!!m);if(td&&m)td.title=m.join("\n")}));
 });
 if(inTable&&cell&&!tdOf(cell)?.contains(document.activeElement)&&(document.activeElement===document.body||!document.activeElement)){editing=false;focusCell()}
 paintSelection();
}

/* One value as typed or pasted. Returns the value to store, or {error}. */
function readValue(id,o,k,text){
 const cfg=SHEETS[id],t=String(text??"").trim(),name=$(id).querySelector("thead")?.rows[0].cells[cfg.cols.indexOf(k)]?.textContent.toLowerCase()||k;
 if(t==="")return cfg.blank.includes(k)?"":{error:"a value is needed for "+name};
 const pick=(list,what)=>list.find(v=>String(v).toLowerCase()===t.toLowerCase())??{error:'"'+t+'" is not '+what};
 if(cfg.num.includes(k)){const n=Number(t.replace(/,/g,"").replace(/\s*mm$/i,""));if(!Number.isFinite(n))return {error:'"'+t+'" is not a number for '+name};
  if(k==="fixedRow"&&(!Number.isInteger(n)||n<1||n>12))return {error:"Row must be 1 to 12, or blank"};return n<0&&id!=="busTable"?{error:name+" cannot be negative"}:n}
 if(k==="floor")return /^(floor\s*)?[13]$/i.test(t)?Number(t.slice(-1)):{error:"Floor must be 1 or 3"};
 if(k==="draw")return pick(["Yes","No"],"Yes or No");if(k==="side")return pick(["South","North","East","West"],"a side of the building");
 if(k==="feeds")return /^no bus duct$/i.test(t)?"":pick(state.panels.map(p=>p.id),"a panel ID");
 return t;
}
/* Writes many cells as one step. A place past the end of the list adds rows. */
function writeCells(id,edits,typed){
 const cfg=SHEETS[id],kind=TABLES[id].kind,list=TABLES[id].list(),errors=[],moved=[];let n=0,added=0;const fresh=new Set();
 const last=Math.max(-1,...edits.filter(e=>String(e.v).trim()!=="").map(e=>e.i));while(list.length<=last){const o=cfg.make();list.push(o);fresh.add(o);added++}
 edits.forEach(({i,k,v})=>{
  const o=list[i];if(!o||fresh.has(o)&&String(v).trim()==="")return;const x=readValue(id,o,k,v);if(x?.error!==undefined){errors.push((o.id||"Row "+(i+1))+": "+x.error);return}
  const now=k==="floor"?LayoutRules.floorOf(o):o[k]??"";if(String(now)===String(x))return;n++;
  if(kind==="panel"&&["fixedRow","floor","order"].includes(k)&&!fresh.has(o)){moved.push([o,k,x]);return} // after the sizes, because they decide what fits
  if(kind==="panel"&&k==="id"&&!fresh.has(o))renameFeeds(o.id,x);o[k]=x;if(kind==="tx"&&(k==="feeds"||k==="side"))o.ductEnd=o.ductBend="";
 });
 moved.forEach(([o,k,x])=>{const why=movePanelByTable(o,k,x);if(why)errors.push(why)});
 if(added||n){if(kind==="tx")delete state.txPlaceholder;
  if(!typed||edits.length>1)stepNote=(substationData[Number($("activeSubstation").value)||0]?.name||"")+": "+(added?many(added,TABLES[id].one)+" added":many(n,"cell")+" changed in "+TABLES[id].page);persist()}
 else if(typed)renderAll();
 if(errors.length)notify((errors.length>1?errors.length+" cells were not changed. ":"Not changed. ")+errors.slice(0,3).join(". ")+(errors.length>3?" …":"."),true);
 return {added,n};
}

/* Copy, paste, clear and fill. */
const shownText=f=>!f?"":f.tagName==="SELECT"?(f.value===""?"":f.selectedOptions[0]?.textContent.replace(/ \(not found\)$/,"")||""):f.value;
const copyArea=s=>s.rows.slice(s.r1,s.r2+1).map(r=>s.ks.slice(s.c1,s.c2+1).map(k=>{const v=shownText(r.querySelector('[data-k="'+k+'"]'));return /[\t\n"]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join("\t")).join("\n");
function readTsv(text){ // tabs and line ends; Excel puts a cell with either of them in quotes
 const t=text.replace(/\r\n?/g,"\n").replace(/\n$/,"");if(!t)return [];const out=[[]];let c="",q=false,start=true;
 for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x==="\n"?" ":x}else if(x==='"'&&start){q=true;start=false}else if(x==="\t"||x==="\n"){out[out.length-1].push(c);c="";start=true;if(x==="\n")out.push([])}else{c+=x;start=false}}
 out[out.length-1].push(c);return out;
}
const idxOf=(row,extra,list)=>row&&!row.closest("tfoot")?Number(row.dataset.at):list.length+extra;
function pasteText(text){
 const s=area(),block=readTsv(text);if(!s||!block.length)return;const list=TABLES[s.id].list(),one=block.length===1&&block[0].length===1,rows=one?s.r2-s.r1+1:block.length,cols=one?s.c2-s.c1+1:Math.max(...block.map(b=>b.length)),foot=s.rows.length-1,edits=[];
 if(rows>2000){notify("Paste at most 2,000 rows at a time.",true);return}
 // A copied heading line is left out.
 const heads=[...$(s.id).querySelectorAll("thead th")].map(h=>h.textContent.trim().toLowerCase());if(!one&&block[0].length>1&&block[0].every((v,j)=>!v.trim()||heads[s.c1+j]===v.trim().toLowerCase()))block.shift();
 (one?Array.from({length:rows},()=>Array(cols).fill(block[0][0])):block).forEach((b,i)=>b.forEach((v,j)=>{const k=s.ks[s.c1+j],r=s.r1+i;if(k)edits.push({i:r<foot?idxOf(s.rows[r]):list.length+(r-foot),k,v})}));
 if(s.c1+cols>s.ks.length)notify("The copied block has more columns than the table to the right of this cell. The rest was left out.",true);
 const start=placeIn(s,s.r1,s.c1),was=list.length;if(start.i<0)start.i=was;const end=edits[edits.length-1];cell=start;corner=several(s)||!one?{id:s.id,i:Math.max(0,end?.i??0),k:end?.k??start.k}:null;
 writeCells(s.id,edits);const len=TABLES[s.id].list().length;if(cell.i>=len)cell.i=-1;if(corner&&corner.i>=len)corner=null;paintSelection();
}
function clearArea(){const s=area();if(!s)return;const list=TABLES[s.id].list(),e=[];s.rows.slice(s.r1,s.r2+1).forEach(r=>{if(!r.closest("tfoot"))s.ks.slice(s.c1,s.c2+1).forEach(k=>{if(shownText(r.querySelector('[data-k="'+k+'"]'))!=="")e.push({i:idxOf(r,0,list),k,v:""})})});if(e.length)writeCells(s.id,e)}
function fillArea(to,count){
 const s=area();if(!s)return;const n=s.r2-s.r1+1,e=[];
 for(let r=s.r2+1;r<=to;r++){const row=s.rows[r];if(!row||row.closest("tfoot"))break;s.ks.slice(s.c1,s.c2+1).forEach(k=>{const v=shownText(s.rows[s.r1+(r-s.r1)%n].querySelector('[data-k="'+k+'"]')),m=count&&n===1&&["id","service"].includes(k)&&v.match(/^(.*?)(\d+)$/);e.push({i:Number(row.dataset.at),k,v:m?m[1]+String(Number(m[2])+r-s.r2).padStart(m[2].length,"0"):v})})}
 const a=placeIn(s,s.r1,s.c1),b=placeIn(s,Math.min(to,s.r1+e.length+n),s.c2);cell=a;if(b.i>=0)corner=b;if(e.length)writeCells(s.id,e);paintSelection();
}

/* Keys. While a value is being typed, only the keys that leave the cell are taken. */
function sheetKey(e){
 const f=e.target;if(!f.dataset?.k||!cell||e.isComposing)return;const s=area();if(!s)return;const mod=e.ctrlKey||e.metaKey,k=e.key,run=fn=>{e.preventDefault();e.stopImmediatePropagation();fn()};
 let open=false;try{open=f.matches("select:open")}catch(x){}if(open)return; // the list of a dropdown has the keys
 const [r,c]=corner&&e.shiftKey?[lineAt(corner,s.rows),s.ks.indexOf(corner.k)]:[s.r,s.c],to=(a,b)=>run(()=>goCell(placeIn(s,a,b),e.shiftKey&&k!=="Enter"&&k!=="Tab"));
 if(k==="Enter"){if(f.tagName==="SELECT"&&!mod)run(()=>{try{f.showPicker()}catch(x){}});else to(s.r+(e.shiftKey?-1:1),s.c);return}
 if(k==="Tab"){const at=s.r*s.ks.length+s.c+(e.shiftKey?-1:1);if(at<0||at>=s.rows.length*s.ks.length)return;
  if(cell.i<0&&f.value.trim()&&!e.shiftKey){run(()=>{const i=TABLES[s.id].list().length;corner=null;cell={id:s.id,i,k:s.ks[Math.min(s.c+1,s.ks.length-1)]};f.blur();focusCell();paintSelection()});return} // on in the row that was just added
  to(Math.floor(at/s.ks.length),at%s.ks.length);return}
 if(k==="Escape"){if(editing&&f.matches("input"))run(()=>{f.value=f.defaultValue;editing=false;f.select()});else if(corner)run(()=>{corner=null;paintSelection()});return}
 if(e.altKey)return;
 if(k==="ArrowUp"||k==="ArrowDown"){const d=k==="ArrowUp"?-1:1;if(editing&&f.getAttribute("list"))return;to(mod?(d<0?0:s.rows.length-1):r+d,c);return}
 if(editing)return;
 if(k==="F2"&&f.matches("input"))run(()=>{editing=true;const v=f.value;f.value="";f.value=v;});
 else if(k==="ArrowLeft"||k==="ArrowRight"){const d=k==="ArrowLeft"?-1:1;to(r,mod?(d<0?0:s.ks.length-1):c+d)}
 else if(k==="Home")to(mod?0:r,0);else if(k==="End")to(mod?s.rows.length-1:r,s.ks.length-1);
 else if(k==="Delete"||k==="Backspace")run(clearArea);
 else if(mod&&k.toLowerCase()==="d")run(()=>{if(s.r2>s.r1){corner={id:s.id,i:placeIn(s,s.r1,0).i,k:s.ks[s.c2]};cell=placeIn(s,s.r1,s.c1);fillArea(s.r2,false)}});
 else if(mod&&k.toLowerCase()==="z")run(()=>$(e.shiftKey?"redo":"undo").click());else if(mod&&k.toLowerCase()==="y")run(()=>$("redo").click());
 else if(mod&&k.toLowerCase()==="a")run(()=>{cell=placeIn(s,0,0);corner=placeIn(s,Math.max(0,s.rows.length-2),s.ks.length-1);focusCell();paintSelection()});
}

/* Quick entry: names in the order of the columns, sizes as width x depth x height. A side, a floor or a panel ID is recognised. */
function readQuick(id,line){
 const cfg=SHEETS[id],kind=TABLES[id].kind,v={},parts=line.split(/[,;\t]/).map(x=>x.trim()).filter(Boolean),left=[...cfg.texts];if(!parts.length)return null;
 for(const p of parts){
  const m=p.match(/^(\d+(?:\.\d+)?)\s*[x×*]\s*(\d+(?:\.\d+)?)(?:\s*[x×*]\s*(\d+(?:\.\d+)?))?(?:\s*mm)?$/i),fl=p.match(/^floor\s*(\d+)$/i),row=p.match(/^row\s*(\d+)$/i);
  if(m){v.width=m[1];v.depth=m[2];if(m[3]){if(kind==="bus")return {error:"A bus duct has only width x depth here."};v.height=m[3]}}
  else if(fl&&kind==="panel")v.floor=fl[1];else if(row&&kind==="panel")v.fixedRow=row[1];
  else if(kind==="tx"&&/^(north|south|east|west)$/i.test(p))v.side=p;
  else if(kind!=="panel"&&v.id!==undefined&&state.panels.some(q=>q.id.toLowerCase()===p.toLowerCase()))v[kind==="tx"?"feeds":"connected"]=state.panels.find(q=>q.id.toLowerCase()===p.toLowerCase()).id;
  else if(left.length)v[left.shift()]=p;else return {error:'Not understood: "'+p+'".'};
 }
 if(!v.id)return {error:"Start with the ID."};if(TABLES[id].list().some(o=>String(o.id).toLowerCase()===v.id.toLowerCase()))return {error:v.id+" is in the list already."};
 for(const k of Object.keys(v)){const x=readValue(id,{},k,v[k]);if(x?.error!==undefined)return {error:x.error+"."}}return {v};
}
const headOf=(id,k)=>[...$(id).querySelectorAll("thead th")][SHEETS[id].cols.indexOf(k)]?.textContent||(TX_FIELDS.find(f=>f[0]===k)||[])[1]||k;
function addRow(id,v){const i=TABLES[id].list().length;corner=null;writeCells(id,Object.entries(v).map(([k,x])=>({i,k,v:x})));return i}
/* Several equal items. The form starts with the values of the row in use, or of the last row. */
function openSeveral(id){
 const cfg=SHEETS[id],list=TABLES[id].list(),like=cell?.id===id&&list[cell.i]||list[list.length-1]||cfg.make(),one=TABLES[id].one,d=document.createElement("dialog"),nextId=freeId(list,like.id||cfg.make().id);
 const val=k=>k==="floor"?LayoutRules.floorOf(like):like[k]??"",ctl=k=>k==="floor"||k==="side"?'<select name="'+k+'">'+(k==="floor"?["1","3"]:["South","North","East","West"]).map(o=>'<option'+(String(val(k))===o?" selected":"")+'>'+o+'</option>').join("")+'</select>':'<input name="'+k+'" value="'+esc(val(k))+'"'+(cfg.num.includes(k)?' inputmode="decimal"':"")+(k==="type"&&id==="panelTable"?' list="typeList"':"")+(k==="wall"?' list="wallList"':"")+'>';
 const step={busTable:["x","Step in X (mm)"],openingTable:["position","Step along the wall (mm)"]}[id];
 d.className="ask several";d.innerHTML='<form method="dialog"><h2>Add several '+one+'s</h2><div class="grid"><div class="field"><label>How many<input name="n" value="3" inputmode="numeric"></label></div><div class="field"><label>First ID<input name="id" value="'+esc(nextId)+'"></label></div>'+(step?'<div class="field"><label>'+step[1]+'<input name="step" value="2000" inputmode="decimal"></label></div>':"")+cfg.several.map(k=>'<div class="field"><label>'+esc(headOf(id,k))+ctl(k)+'</label></div>').join("")+'</div><p class="hint" aria-live="polite"></p><div class="toolbar"><button class="btn" value="no" type="button">Cancel</button><button class="btn primary" value="yes">Add</button></div></form>';
 const f=d.querySelector("form"),say=d.querySelector(".hint"),yes=d.querySelector("[value=yes]");
 const plan=()=>{const n=Number(f.n.value),x={};if(!Number.isInteger(n)||n<1||n>200)return {error:"Enter how many, 1 to 200."};if(!f.id.value.trim())return {error:"Enter the first ID."};
  for(const k of cfg.several){const v=readValue(id,like,k,f[k].value);if(v?.error!==undefined)return {error:v.error};x[k]=v}const by=step?Number(f.step.value):0;if(!Number.isFinite(by))return {error:"Enter the step as a number."};
  const ids=[],have=[...list];let at=f.id.value.trim();for(let i=0;i<n;i++){at=freeId(have,at);ids.push(at);have.push({id:at})}
  // A number at the end of the service counts on: Feeder 03 gives Feeder 04.
  const sv=String(x.service??"").match(/^(.*?)(\d+)$/);return {rows:ids.map((q,i)=>({id:q,...x,...(step?{[step[0]]:x[step[0]]+by*i}:{}),...(sv?{service:sv[1]+String(Number(sv[2])+i).padStart(sv[2].length,"0")}:{})}))}};
 const show=()=>{const p=plan();yes.disabled=!!p.error;say.classList.toggle("error",!!p.error);say.textContent=p.error?p.error+(/\.$/.test(p.error)?"":"."):"Adds "+p.rows.map(r=>r.id).slice(0,4).join(", ")+(p.rows.length>4?" … "+p.rows[p.rows.length-1].id:"")+(p.rows[0].service?". Service: "+p.rows[0].service+(p.rows.length>1&&p.rows[1].service!==p.rows[0].service?" and on":""):"")+"."};
 f.oninput=show;f.onsubmit=e=>{const p=plan();if(p.error){e.preventDefault();return}const from=TABLES[id].list().length;writeCells(id,p.rows.flatMap((r,j)=>Object.entries(r).map(([k,v])=>({i:from+j,k,v}))));inTable=true;cell={id,i:from,k:"id"};corner={id,i:from+p.rows.length-1,k:"id"}};
 d.querySelector("[value=no]").onclick=()=>d.close();d.onclose=()=>{d.remove();if(inTable&&cell){focusCell();paintSelection()}};document.body.append(d);show();d.showModal();f.n.select();
}

function initSheets(){
 if(PUBLISHED_VIEW)return;
 Object.entries(SHEETS).forEach(([id,cfg])=>{
  const box=$(id),bar=barOf(id),add={panelTable:"addPanel",transformerTable:"addTransformer",busTable:"addBus",openingTable:"addOpening"}[id];
  const b=document.createElement("button");b.type="button";b.className="btn";b.id=id+"Several";b.textContent="Add several…";b.onclick=()=>openSeveral(id);$(add).before(b);
  if(cfg.quick){const q=document.createElement("div");q.className="quick";q.innerHTML='<label for="'+id+'Quick">Quick entry</label><input id="'+id+'Quick" type="text" autocomplete="off" placeholder="'+esc(cfg.quick)+'"><span class="hint" aria-live="polite"></span>';bar.after(q);
   const input=q.querySelector("input"),say=q.querySelector(".hint"),show=()=>{const p=readQuick(id,input.value);say.classList.toggle("error",!!p?.error);say.textContent=!p?"":p.error||"Enter adds "+Object.entries(p.v).map(([k,v])=>k==="id"?v:headOf(id,k).toLowerCase()+" "+v).join(", ")+". Other fields get the usual values."};
   input.oninput=show;input.onkeydown=e=>{if(e.key!=="Enter")return;const p=readQuick(id,input.value);if(!p?.v)return;const i=addRow(id,p.v);input.value="";show();notify(p.v.id+" added.",false);tdOf({id,i,k:"id"})?.scrollIntoView({block:"nearest"})}}
  box.addEventListener("keydown",sheetKey,true); // before the older Tab and Enter handling in tables.js
  box.addEventListener("focusin",e=>{const c=cellOf(e.target);inTable=!!c&&!!e.target.dataset.k;if(!inTable){paintSelection();return}const same=cell&&c.id===cell.id&&c.i===cell.i&&c.k===cell.k;if(!same){cell=c;corner=null;editing=false}if(!editing&&e.target.matches("input"))e.target.select();paintSelection()});
  box.addEventListener("input",e=>{if(e.target.dataset.k)editing=true});
  box.addEventListener("dblclick",e=>{if(e.target.matches("input[data-k]"))editing=true});
  box.addEventListener("mousedown",e=>{
   if(e.button)return;if(e.target.closest(".fillh")){e.preventDefault();e.stopImmediatePropagation();dragging="fill";return}
   const c=cellOf(e.target);if(!c||e.target.matches(".rowpick"))return;
   if(e.shiftKey&&cell?.id===id&&inTable){e.preventDefault();e.stopImmediatePropagation();const old=document.activeElement;if(editing)old.blur();corner=c;focusCell();paintSelection();return}
   const again=cell&&c.id===cell.id&&c.i===cell.i&&c.k===cell.k&&inTable;cell=c;corner=null;if(again&&e.target.matches("input"))editing=true;else{editing=false;dragging="cells";
    if(e.target.matches("input")){inTable=true;e.preventDefault();const old=document.activeElement;if(old?.closest?.(".xl"))old.blur();focusCell();paintSelection();e.stopImmediatePropagation()}}
  },true);
 });
 document.addEventListener("mousemove",e=>{
  if(!dragging)return;if(!(e.buttons&1)){endDrag();return}const c=cellOf(document.elementFromPoint(e.clientX,e.clientY)),box=$(cell.id),v=box.getBoundingClientRect();if(e.clientY>v.bottom-46)box.scrollTop+=14;else if(e.clientY<v.top+34)box.scrollTop-=14;if(!c||c.id!==cell.id)return;const s=area();if(!s)return;
  if(dragging==="fill"){const r=lineAt(c,s.rows);fillTo=c.i<0?s.rows.length-2:Math.max(s.r2,r)}else{const far=c.i!==cell.i||c.k!==cell.k;if(!far&&!corner)return;if(c.i<0)return;corner=far?c:null;e.preventDefault()}paintSelection()});
 const endDrag=()=>{const to=fillTo,was=dragging;dragging=null;fillTo=null;if(was==="fill"){const s=area();if(s&&to!==null&&to>s.r2)fillArea(to,true);else paintSelection()}};
 document.addEventListener("mouseup",()=>{if(dragging)endDrag()});
 document.addEventListener("focusin",e=>{if(!e.target.closest(".xl")&&inTable&&!e.target.closest("dialog")){inTable=false;paintSelection()}});
 document.addEventListener("mousedown",e=>{if(!e.target.closest(".xl")&&inTable){inTable=false;paintSelection()}});
 const mine=()=>inTable&&!editing&&cell&&document.activeElement===fieldOf(tdOf(cell));
 document.addEventListener("copy",e=>{if(mine()){e.preventDefault();e.clipboardData.setData("text/plain",copyArea(area()))}});
 document.addEventListener("cut",e=>{if(mine()){e.preventDefault();e.clipboardData.setData("text/plain",copyArea(area()));clearArea()}});
 document.addEventListener("paste",e=>{const f=document.activeElement,t=e.clipboardData.getData("text/plain"),block=/[\t\n]/.test(t.trimEnd())&&inTable&&cell&&f===fieldOf(tdOf(cell)); // copied cells go into cells, also while a value is being typed
  if(!block&&!mine())return;e.preventDefault();if(editing&&f.matches("input"))f.value=f.defaultValue;editing=false;pasteText(t)});
}
