/* The Excel-style tables of the layout pages: columns, rows, quick entry, own columns, copy and paste.
   Every table with fields to edit uses this look (class "gridt" in app.css). To add a table, add an entry to TABLES
   and a <div id="..." class="table-wrap gridt"> in index.html. Search, sorting, filters and issue marks are in tables.js. */
const OWN="x_"; // rows keep the values of the user's own columns under this prefix
const typesOf=(list,k,std)=>()=>[...new Set([...list().map(o=>String(o[k]||"").trim()).filter(Boolean),...std])];
const sidesList=[["South","South"],["North","North"],["East","East"],["West","West"]];
/* A field is [key, heading, type, options, width]. Types: text, number, auto (a number, or blank for automatic),
   select (only the listed values), combo (a list, or your own text). calc columns are [heading, value(row, context)]. */
const TABLES={
 panelTable:{kind:"panel",key:"panels",page:"panels",one:"panel",add:"addPanel",list:()=>state.panels,
  fields:[["id","Panel ID","text",,96],["type","Panel type","combo",typesOf(()=>state.panels,"type",["33 kV Switchboard","6.6 kV Switchboard","PMCC","IMCC","LV VFD","MV VFD","UPS"]),150],["service","Service / description","text",,150],["floor","Floor","select",()=>[[1,"1"],[3,"3"]],52],["fixedRow","Row","auto",,56],["fixedX","Start in row","auto",,76],["order","Order","number",,54],["width","Width","number",,60],["depth","Depth","number",,60],["height","Height","number",,60],["gap","Gap after","number",,60],["front","Front access","number",,64],["rear","Rear access","number",,64],["draw","Draw","select",()=>[["Yes","Yes"],["No","No"]],58]],
  calc:[["Row drawn",(o,c)=>c.at.get(o)?.row],["Starts at",(o,c)=>c.at.has(o)?Math.round(lineupX(c.at.get(o),c.s)):""],["Ends at",(o,c)=>c.at.has(o)?Math.round(lineupX(c.at.get(o),c.s)+c.at.get(o).w):""],["Fed by",(o,c)=>c.feed.filter(f=>f.target?.raw===o).map(f=>f.id).join(", ")]],
  quick:["id","service","type","width","depth","height"],off:o=>o.draw==="No",
  fresh:like=>({row:1,floor:1,type:"Other",service:"",width:800,depth:1200,height:2200,gap:10,front:900,rear:900,draw:"Yes",...like&&{type:like.type,width:like.width,depth:like.depth,height:like.height,gap:like.gap,front:like.front,rear:like.rear},id:nextIdIn(state.panels,like?.id||"PNL-"+String(state.panels.length).padStart(2,"0")),order:Math.max(0,...state.panels.map(q=>+q.order||0))+1}),
  copy:o=>({fixedRow:"",fixedX:"",order:Math.max(0,...state.panels.map(q=>+q.order||0))+1})},
 openingTable:{kind:"opening",key:"openings",page:"openings",one:"opening",add:"addOpening",list:()=>state.openings,
  fields:[["id","Opening ID","text",,100],["type","Type","combo",typesOf(()=>state.openings,"type",["Door","Window","Rolling Shutter"]),130],["wall","Wall","select",()=>sidesList,80],["position","Position from wall start","number",,110],["width","Width","number",,80],["height","Height","number",,80],["operation","Operation","combo",typesOf(()=>state.openings,"operation",["Swing Out","Swing In","Sliding","Fixed"]),120]],
  calc:[["Ends at",o=>(+o.position||0)+(+o.width||0)],["Wall length",(o,c)=>["East","West"].includes(o.wall)?c.s.roomY:c.s.roomX]],quick:["id","type","wall","position","width","height"],
  fresh:()=>({id:nextIdIn(state.openings,"OP-"+String(state.openings.length).padStart(2,"0")),type:"Door",wall:"South",position:1000,width:1000,height:2100,operation:"Swing Out"}),copy:o=>({position:(+o.position||0)+(+o.width||0)+500})},
 transformerTable:{kind:"tx",key:"transformers",page:"transformers",one:"transformer",add:"addTransformer",list:()=>state.transformers||[],
  fields:TX_FIELDS.map(([k,l,t])=>[k,l,["position","ductEnd","ductBend"].includes(k)?"auto":k==="side"||k==="feeds"?"select":k==="rating"?"combo":t,k==="side"?()=>sidesList:k==="feeds"?feedChoices:k==="rating"?typesOf(()=>state.transformers,"rating",["PMCC / PCC transformer","6.6 kV transformer"]):undefined,{id:94,rating:205,side:76,feeds:104,distance:104,ductBottom:116,ductEnd:124,ductBend:104}[k]||84]),
  calc:[["Centre used",(o,c)=>c.tx.has(o)?Math.round(c.tx.get(o).c):""],["Duct run used",(o,c)=>{const f=c.tx.get(o);return !f?.duct?"":f.straight?"Straight":Math.round(f.bend)}],["Wall opening W x H",(o,c)=>{const p=c.tx.get(o)?.opening;return p?p.width+" x "+p.height:""}],["Opening starts at",(o,c)=>{const p=c.tx.get(o)?.opening;return p?Math.round(p.position):""}]],
  na:(o,k)=>!o.feeds&&/^duct/.test(k),quick:["id","rating","side","feeds","cellWidth","cellDepth","cellHeight"],
  fresh:like=>({...LayoutRules.newTransformer(nextTransformerNo(state.transformers)),...like&&{...like,position:"",feeds:"",ductEnd:"",ductBend:"",id:"TR-"+String(nextTransformerNo(state.transformers)).padStart(2,"0")}}),copy:()=>({position:"",ductEnd:"",ductBend:""})},
 busTable:{kind:"bus",key:"buses",page:"busducts",one:"bus duct",add:"addBus",list:()=>state.buses,
  fields:[["id","Bus duct ID","text",,110],["type","Type","combo",typesOf(()=>state.buses,"type",["HT Bus Duct","LV Bus Duct"]),120],["service","Service","text",,150],["x","Centre X","number",,80],["y","Centre Y","number",,80],["width","Opening width","number",,80],["depth","Opening depth","number",,80],["bottom","Bottom elevation","number",,80],["top","Top elevation","number",,80],["connected","Connected panel","combo",()=>state.panels.map(p=>p.id),120]],
  calc:[["Duct height",o=>(+o.top||0)-(+o.bottom||0)],["From west wall",o=>(+o.x||0)-(+o.width||0)/2],["From south wall",o=>(+o.y||0)-(+o.depth||0)/2]],quick:["id","type","service","x","y","width","depth"],
  fresh:()=>({id:nextIdIn(state.buses,"BUS-"+String(state.buses.length).padStart(2,"0")),type:"LV Bus Duct",service:"",x:10000,y:10000,width:1000,depth:800,bottom:2500,top:3500,connected:""}),copy:o=>({x:(+o.x||0)+(+o.width||0)+500})}
};
const isFedPanel=p=>/pmcc|pcc|6\.6\s*kv/i.test(p.type||"")&&!/imcc/i.test(p.type||"");
function feedChoices(){const fed=isFedPanel;return [["","No bus duct"],...state.panels.filter(fed),...state.panels.filter(p=>!fed(p))].map(p=>Array.isArray(p)?p:[p.id,p.id])}
/* Own columns: those listed in the substation, and any that a row brought along from another substation. */
const ownColumns=(key,st=state)=>[...new Set([...(st.columns?.[key]||[]),...(st[key]||[]).flatMap(o=>Object.keys(o).filter(k=>k.startsWith(OWN)).map(k=>k.slice(OWN.length)))])];
const allFields=cfg=>[...cfg.fields,...ownColumns(cfg.key).map(n=>[OWN+n,n,"text",,110])];
const fieldOf=(cfg,k)=>allFields(cfg).find(f=>f[0]===k);
const xlFields=(key,st)=>[...excelFields[key],...ownColumns(key,st).map(n=>[OWN+n,n])];
function nextIdIn(list,id){const m=String(id||"ID-00").match(/^(.*?)(\d*)$/),have=new Set(list.map(o=>String(o.id)));let n=(parseInt(m[2],10)||0)+1;const at=()=>m[1]+(m[2]?"":"-")+String(n).padStart(Math.max(2,m[2].length),"0");while(have.has(at()))n++;return at()}

/* Drawing. A cell with data-k is a field; the attribute with the row number depends on the table. */
const rowAttr=(cfg,i)=>cfg.kind==="tx"?'data-tx="'+i+'"':(cfg.kind==="panel"?"":'data-kind="'+cfg.kind+'" ')+'data-i="'+i+'"';
function fieldHtml([k,label,type,opts],value,at,name){
 const a=(at?at+' data-k="'+esc(k)+'" ':"")+'aria-label="'+esc(name||label)+'"';
 if(type==="select"){const l=opts(),v=k==="floor"?LayoutRules.floorOf({floor:value}):value??"";return '<select '+a+'>'+(l.some(o=>String(o[0])===String(v))?"":'<option value="'+esc(v)+'" selected>'+esc(v)+(k==="feeds"?" (not found)":"")+'</option>')+l.map(o=>'<option value="'+esc(o[0])+'"'+(String(o[0])===String(v)?" selected":"")+'>'+esc(o[1])+'</option>').join("")+'</select>'}
 const num=type==="number"||type==="auto";return '<input '+a+' type="'+(num?"number":"text")+'"'+(num?' step="any"':"")+(type==="auto"?' placeholder="Auto"':"")+(type==="combo"?' class="combo" autocomplete="off"':"")+' value="'+esc(k==="fixedRow"?LayoutRules.fixedRowOf({fixedRow:value})||"":value)+'">';
}
function renderGrid(id){
 const cfg=TABLES[id],own=ownColumns(cfg.key),fields=allFields(cfg),box=$(id),th=(k,label,w,cls)=>'<th data-col="'+esc(k)+'" class="'+cls+'"'+(w?' style="min-width:'+w+'px"':"")+'><div><span>'+esc(label)+'</span><button class="colbtn" type="button" tabindex="-1" aria-label="Sort or filter '+esc(label)+'">▾</button></div></th>';
 box.innerHTML='<table><thead><tr class="groups"><th class="num"></th><th class="g-entry" colspan="'+cfg.fields.length+'"><span>Your entries</span></th>'+(own.length?'<th class="g-own" colspan="'+own.length+'"><span>Your column'+(own.length>1?"s":"")+'</span></th>':"")+'<th class="g-calc" colspan="'+cfg.calc.length+'"><span>Calculated</span></th></tr><tr class="heads"><th class="num" title="Tick all rows shown">#</th>'
  +fields.map(f=>th(f[0],f[1],f[4],f[0].startsWith(OWN)?"h-own":"")).join("")+cfg.calc.map((c,i)=>th("="+i,c[0],0,"h-calc")).join("")+'</tr></thead><tbody>'
  +cfg.list().map((o,i)=>'<tr'+(cfg.off?.(o)?' class="off"':"")+'><td class="num"><span>'+(i+1)+'</span></td>'+fields.map(f=>cfg.na?.(o,f[0])?'<td class="na" title="Not used without a bus duct"></td>':'<td class="'+(f[0].startsWith(OWN)?"own":"entry")+'">'+fieldHtml(f,o[f[0]],rowAttr(cfg,i),f[1]+" of "+(o.id||"row "+(i+1)))+'</td>').join("")+cfg.calc.map(()=>'<td class="calc"></td>').join("")+'</tr>').join("")
  +'</tbody><tfoot><tr><td class="num">+</td><td colspan="'+(fields.length+cfg.calc.length)+'"><input class="lastline" type="text" placeholder="Type here, or paste rows copied from Excel" aria-label="New '+cfg.one+': type an ID, or paste rows copied from Excel"></td></tr></tfoot></table>';
}
/* The grey columns follow the drawing, so they are filled again after every change. */
function fillCalc(id,c){
 const cfg=TABLES[id];cfg.calcs=cfg.list().map(o=>cfg.calc.map(f=>f[1](o,c)??""));
 rowsOf(id).forEach((r,i)=>r.querySelectorAll("td.calc").forEach((td,j)=>{const v=cfg.calcs[i]?.[j]??"";td.textContent=v;td.classList.toggle("r",typeof v==="number")}));
}
function gridContext(){const s=readSettings(),geom=calculatePlacements(s),feed=txFeed(s,geom);return {s,feed,at:new Map(geom.placements.map(p=>[p.raw,p])),tx:new Map(feed.map(f=>[f.raw,f]))}}

/* Values. coerce() turns typed or pasted text into {v} or {err}. loose also accepts the start of a listed value. */
function coerce(f,raw,loose){
 const [k,label,type,opts]=f,t=String(raw??"").trim();
 if(type==="number"||type==="auto"){const n=t.replace(/\s*mm$/i,"").replace(/[\s,]/g,"");if(n==="")return type==="auto"?{v:""}:{skip:true};if(type==="auto"&&/^auto/i.test(n))return {v:""};if(Number(n)<0&&!["x","y","bottom","top"].includes(k))return {err:label+" cannot be negative"};return Number.isFinite(Number(n))?{v:Number(n)}:{err:label+" needs a number, not \""+t+"\""}}
 if(type==="select"||type==="combo"){const l=opts().map(o=>Array.isArray(o)?o:[o,o]),low=t.toLowerCase(),hit=l.find(o=>String(o[0]).toLowerCase()===low||String(o[1]).toLowerCase()===low)||loose&&t&&l.find(o=>String(o[1]).toLowerCase().startsWith(low));
  if(hit)return {v:hit[0]};if(type==="combo")return {v:t};return t===""?{skip:true}:{err:label+" has no choice \""+t+"\""}}
 return {v:t};
}
/* Writes one value. Panels keep their rules for moving. Returns a message when the change is not possible. */
function setField(cfg,o,k,v){
 if(cfg.kind==="panel"&&["fixedRow","floor","order"].includes(k))return movePanelByTable(o,k,k==="fixedRow"?LayoutRules.fixedRowOf({fixedRow:v})||"":v);
 if(cfg.kind==="panel"&&k==="id")renameFeeds(o.id,v);
 o[k]=v;if(cfg.kind==="tx"){if(k==="feeds"||k==="side")o.ductEnd=o.ductBend="";delete state.txPlaceholder}return "";
}
function focusCell(id,i,k){const e=rowsOf(id)[i]?.querySelector('[data-k="'+CSS.escape(k)+'"]');if(!e)return;e.closest("tr").scrollIntoView({block:"nearest"});e.focus();if(e.matches("input"))e.select()}

/* New rows. Panels that are already placed do not shift: a new panel goes where the rules put it if nothing else moves,
   otherwise into free space, next to the panel it is like. */
function insertRows(cfg,rows,likes=[]){
 const list=cfg.list(),put=(r,i)=>list.splice(likes[i]?list.indexOf(likes[i])+1:list.length,0,r);if(cfg.kind==="tx")delete state.txPlaceholder;if(cfg.kind!=="panel"){rows.forEach(put);return ""}
 const s=readSettings(),map=()=>new Map(calculatePlacements(s).placements.map(p=>[p.raw,p])),before=map();
 if(!likes.length||!before.size){rows.forEach(put);const now=map();if(!before.size||[...before].every(([o,p])=>{const q=now.get(o);return q.floor===p.floor&&q.row===p.row&&Math.abs(q.x-p.x)<1})&&rows.every(r=>{const q=now.get(r);return !q||q.x>=0&&q.x+q.w<=s.roomX}))return "";rows.forEach(r=>list.splice(list.indexOf(r),1))}
 const failed=[];rows.forEach((r,i)=>{
  if(r.draw!=="No"&&r.fixedX!==0&&!r.fixedX){const now=map(),same=[...now.values()].filter(p=>p.raw.type===r.type),was=now.get(likes[i])||same[same.length-1],rowsHere=Array.from({length:dropRows(s)},(_,n)=>n+1),floor=likes[i]&&was?was.floor:LayoutRules.floorOf(r),want=LayoutRules.fixedRowOf(r);
   let ok=false;for(const n of want?[want]:was&&was.floor===floor?[was.row,...rowsHere.filter(n=>n!==was.row)]:rowsHere){if(!placeInRow(state.panels,[r],s,{floor,row:n,at:was?lineupX(was,s)+was.w:undefined}).error){ok=true;break}}if(!ok)failed.push(r.id)}
  put(r,i)});
 return failed.length?"There is no free space for "+failed.slice(0,3).join(", ")+(failed.length>3?" and "+(failed.length-3)+" more":"")+". See Issues.":"";
}
const ecrName=()=>substationData[Number($("activeSubstation").value)||0]?.name||"";
function rowsAdded(cfg,rows,why,verb="added"){
 const id=tableOfKind(cfg.kind);stepNote=ecrName()+": "+(rows.length===1?cfg.one+" "+rows[0].id:many(rows.length,cfg.one))+" "+verb;rows.forEach(r=>cfg.hiddenRows.delete(r));persist();
 if(why||rows.length>1)notify((rows.length===1?rows[0].id:many(rows.length,cfg.one))+" "+verb+"."+(why?" "+why:""),!!why);return cfg.list().indexOf(rows[0]);
}
const likeRow=(cfg,type)=>{const l=cfg.list();return cfg.kind==="panel"?type?[...l].reverse().find(o=>o.type===type):null:cfg.kind==="tx"?l[l.length-1]:null};
function addRow(id){const cfg=TABLES[id],r=cfg.fresh(cfg.kind==="tx"?likeRow(cfg):null),i=rowsAdded(cfg,[r],insertRows(cfg,[r]));focusCell(id,i,"id")}
/* One line of text, such as "PMCC-05, Spare section, PMCC, 6000". Returns {row, text} or {err}. */
function readQuick(cfg,text){
 const parts=(cfg.quick.includes("height")||cfg.quick.includes("depth")?text.replace(/(\d)\s*[x×*]\s*(?=\d)/gi,"$1,"):text).split(/[,\t]/).map(t=>t.trim()),fields=cfg.quick.map(k=>fieldOf(cfg,k)),got={};if(parts.length>fields.length)return {err:"Too many values. The order is: "+fields.map(f=>f[1]).join(", ")};
 // The type may also come before the description.
 const at=cfg.quick.indexOf("type"),svc=cfg.quick.indexOf("service"),known=t=>!!t&&fields[at][3]().some(o=>String(Array.isArray(o)?o[0]:o).toLowerCase()===t.toLowerCase());if(cfg.kind==="panel"&&known(parts[svc])&&!known(parts[at]))[parts[svc],parts[at]]=[parts[at]||"",parts[svc]];
 for(let i=0;i<parts.length;i++){if(parts[i]==="")continue;const r=coerce(fields[i],parts[i],true);if(r.err)return r;if(!r.skip)got[fields[i][0]]=r.v}
 if(got.id&&cfg.list().some(o=>o.id===got.id))return {err:got.id+" is already in the list"};
 const row={...cfg.fresh(likeRow(cfg,got.type)),...got};return {row,text:cfg.quick.slice(1).map(k=>row[k]).filter(v=>v!==""&&v!=null).join(" · ")};
}
function quickAdd(id,text){const cfg=TABLES[id],r=readQuick(cfg,text);if(r.err){notify(r.err+".",true);return -1}return rowsAdded(cfg,[r.row],insertRows(cfg,[r.row]))}
/* Rows for the buttons: the ticked ones, or the row with the cursor. */
function rowsInUse(cfg){const l=cfg.list().filter(o=>cfg.picked.has(o));if(l.length)return l;if(cfg.list().includes(cfg.cur))return [cfg.cur];notify("Click a row first, or click the numbers at the left to choose several.",true);return []}
function copyRows(id){
 const cfg=TABLES[id],from=rowsInUse(cfg);if(!from.length)return;const made=[];
 from.forEach(o=>{made.push({...JSON.parse(JSON.stringify(o)),...cfg.copy(o),id:nextIdIn([...cfg.list(),...made],o.id)})});if(cfg.kind==="panel")made.forEach((r,i)=>r.order+=i);
 cfg.picked.clear();const i=rowsAdded(cfg,made,insertRows(cfg,made,from),"added as a copy");focusCell(id,i,"id");
}
async function removeRows(id){
 const cfg=TABLES[id],items=rowsInUse(cfg),n=items.length,it=n===1?"it":"them";if(!n||n>1&&!await ask("Remove "+many(n,cfg.one)+"? Undo brings them back.",{ok:"Remove",danger:true}))return;
 const a=cfg.list(),keep=a.filter(o=>!items.includes(o));a.splice(0,a.length,...keep);cfg.picked.clear();cfg.cur=null;if(cfg.kind==="tx")delete state.txPlaceholder;
 stepNote=ecrName()+": "+(n===1?cfg.one+" "+items[0].id:many(n,cfg.one))+" removed";persist();notify((n===1?items[0].id:many(n,cfg.one))+" removed. Undo brings "+it+" back.",false);
}
async function addSeveral(id){
 const cfg=TABLES[id],now=cfg.list().includes(cfg.cur)?cfg.cur:null,v=await askForm("Add several "+cfg.one+"s",'<label>How many<input name="n" type="number" min="1" max="200" step="1" value="5" required></label><label>Same values as<select name="like"><option value="">A new '+cfg.one+'</option>'+cfg.list().map((o,i)=>'<option value="'+i+'"'+(o===now?" selected":"")+'>'+esc(o.id)+'</option>').join("")+'</select></label><label>First ID<input name="id" type="text" placeholder="Next free ID"></label>',"Add");
 if(!v)return;const n=Math.max(1,Math.min(200,Math.floor(Number(v.n)||1))),like=v.like===""?null:cfg.list()[v.like],made=[];if(v.id.trim()&&cfg.list().some(o=>o.id===v.id.trim())){notify(v.id.trim()+" is already in the list.",true);return}
 let last=like;for(let i=0;i<n;i++){const base=last?{...JSON.parse(JSON.stringify(last)),...cfg.copy(last)}:cfg.fresh(cfg.kind==="tx"?likeRow(cfg):null);made.push({...base,id:i===0&&v.id.trim()||nextIdIn([...cfg.list(),...made],i?made[i-1].id:last?.id||base.id.replace(/\d+$/,m=>String(m-1).padStart(m.length,"0")))});if(cfg.kind==="panel")made[i].order=cfg.copy(made[i]).order+i;if(like&&cfg.kind!=="panel")last=made[i]}
 // A number at the end of the service counts on: Feeder 03 gives Feeder 04.
 const sv=String(like?.service??"").match(/^(.*?)(\d+)$/);if(sv&&!cfg.list().some(o=>o!==like&&o.service===like.service))made.forEach((r,i)=>r.service=sv[1]+String(+sv[2]+i+1).padStart(sv[2].length,"0"));
 cfg.picked.clear();const i=rowsAdded(cfg,made,insertRows(cfg,made,like&&cfg.kind==="panel"?made.map((_,i)=>i?made[i-1]:like):[]));focusCell(id,i,"id");
}
/* Own columns. */
function badColumnName(cfg,name){const low=name.toLowerCase();return !name?"Enter a name.":[...allFields(cfg).map(f=>f[1]),...excelFields[cfg.key].map(f=>f[1]),...Object.values(TX_OLD_NAMES)].some(l=>l.toLowerCase()===low||l.toLowerCase()===low+" (mm)")?"There is already a column "+name+".":""}
async function addColumn(id){
 const cfg=TABLES[id],v=await askForm("Add your own column",'<label>Column name<input name="name" type="text" maxlength="40" required placeholder="Such as Area or Vendor"></label>',"Add");if(!v)return;const name=v.name.trim(),why=badColumnName(cfg,name);if(why){notify(why,true);return}
 (state.columns??={})[cfg.key]=[...ownColumns(cfg.key),name];stepNote=ecrName()+": column "+name+" added";persist();if(cfg.list().length)focusCell(id,0,OWN+name);
}
async function changeColumn(id,name,remove){
 const cfg=TABLES[id];let to=null;if(remove){const n=cfg.list().filter(o=>String(o[OWN+name]??"")!=="").length;if(n&&!await ask("Remove the column "+name+" with "+many(n,"value")+"? Undo brings it back.",{ok:"Remove",danger:true}))return}
 else{const v=await askForm("Rename the column",'<label>Column name<input name="name" type="text" maxlength="40" required value="'+esc(name)+'"></label>',"Rename");if(!v||(to=v.name.trim())===name)return;const why=badColumnName(cfg,to);if(why){notify(why,true);return}}
 (state.columns??={})[cfg.key]=ownColumns(cfg.key).map(n=>n===name?to:n).filter(Boolean);cfg.list().forEach(o=>{if(to&&OWN+name in o)o[OWN+to]=o[OWN+name];delete o[OWN+name]});
 delete cfg.colf[OWN+name];if(cfg.sort?.k===OWN+name)cfg.sort=null;stepNote=ecrName()+": column "+name+(to?" renamed to "+to:" removed");persist();
}
/* Paste from Excel. Cells go in from the chosen cell to the right and down; rows below the end are added.
   On the last line a heading row is recognised, so the columns may be in any order. */
function pasteRows(id,cells,at,k){
 const cfg=TABLES[id],fields=allFields(cfg),plain=l=>String(l).toLowerCase().replace(/\s*\(mm\)$/,"").trim(),order=rowsOf(id).filter(r=>!r.hidden).sort((a,b)=>a.sectionRowIndex-b.sectionRowIndex).map(r=>cfg.list()[r.dataset.at]);
 let cols=fields.slice(k?fields.findIndex(f=>f[0]===k):0);const heads=cells[0],named=heads.map(h=>fields.find(f=>plain(f[1])===plain(h))||excelFields[cfg.key].filter(f=>plain(f[1])===plain(h)).map(f=>fieldOf(cfg,f[0]))[0]||fields.find(f=>plain(f[0])===plain(h)||plain(f[1]).split(/\s*\/\s*/).includes(plain(h))));let lost=[];
 if(!k&&named.filter(Boolean).length>=Math.min(2,cells[0].length)){cols=named;cells=cells.slice(1);lost=heads.filter((h,j)=>!named[j]&&plain(h)&&plain(h)!=="#"&&!cfg.calc?.some(c=>plain(c[1])===plain(h))&&cells.some(l=>String(l[j]??"").trim()))}
 if(k&&cells.length>1&&cells[0].length>1&&cells[0].every((h,j)=>cols[j]&&plain(cols[j][1])===plain(h)))cells=cells.slice(1); // a copied heading line
 const start=k?order.indexOf(cfg.list()[at]):order.length,made=[],bad=[];let done=0;
 cells.forEach((line,i)=>{
  const o=order[start+i],vals=[];line.forEach((t,j)=>{const f=cols[j];if(!f){return}const r=coerce(f,t);if(r.err)bad.push(r.err);else if(!r.skip)vals.push([f[0],r.v])});
  if(o){vals.forEach(([key,v])=>{if(cfg.na?.(o,key))return;const why=setField(cfg,o,key,v);if(why)bad.push(why);else done++});return}
  if(!vals.some(v=>v[1]!==""))return;const got=Object.fromEntries(vals),taken=got.id&&[...cfg.list(),...made].some(q=>q.id===got.id);if(taken)bad.push(got.id+" is already in the list, so the row was not added");else{const r={...cfg.fresh(likeRow(cfg,got.type)),...got};if(!got.id)r.id=nextIdIn([...cfg.list(),...made],made.length?made[made.length-1].id:r.id.replace(/\d+$/,m=>String(m-1).padStart(m.length,"0")));if(cfg.kind==="panel"&&got.order===undefined)r.order+=made.length;made.push(r)}});
 if(!done&&!made.length){notify("Nothing was pasted. "+(bad[0]||"No values were found")+".",true);return}
 const why=made.length?insertRows(cfg,made):"";stepNote=ecrName()+": "+[done?many(done,"cell"):"",made.length?many(made.length,cfg.one):""].filter(Boolean).join(" and ")+" pasted";made.forEach(r=>cfg.hiddenRows.delete(r));persist();
 notify([done?many(done,"cell")+" pasted":"",made.length?many(made.length,cfg.one)+" added":""].filter(Boolean).join(", ")+"."+(why?" "+why:"")+(bad.length?" "+many(bad.length,"value")+" not used: "+bad[0]+".":"")+(lost.length?" No column here is called "+lost.join(", ")+", so it was not pasted.":""),!!(why||bad.length||lost.length));if(k)focusCell(id,at,k);
}
/* Toolbar above a table and everything that happens inside it. */
function gridToolbar(id){
 const cfg=TABLES[id],b=document.createElement("div");b.id=id+"Tools";b.className="tools gridtools";
 b.innerHTML='<div class="gridbar"><button class="btn add" type="button" id="'+cfg.add+'">+ Row</button><button class="btn add" type="button" data-act="several">+ Several…</button><button class="btn add" type="button" data-act="column">+ Column…</button><button class="btn act" type="button" data-act="copy" title="Add a copy of the chosen rows">Copy row</button><button class="btn act" type="button" data-act="remove">Remove</button><button class="btn act" type="button" data-press="undo">↶ Undo</button><button class="btn act" type="button" data-press="redo">↷ Redo</button><span class="sp"></span><span class="hint" data-count role="status"></span><button class="btn" type="button" data-bulk="show">Clear filter</button><label class="checkpill" data-badpill><input type="checkbox" data-f="bad"><span></span></label><input type="search" data-f="q" placeholder="Find" aria-label="Find '+cfg.one+'s"><button class="btn act" type="button" data-press="downloadExcel" title="Download all data of the project as a workbook">Download Excel</button></div>'
  +'<div class="bulk" role="group" aria-label="Change the chosen rows"><b data-bulk="n"></b><span>Set</span><select data-bulk="field" aria-label="Field to change"></select><span>to</span><span data-bulk="slot"></span><button class="btn primary" type="button" data-bulk="apply">Apply</button><button class="btn" type="button" data-bulk="none">Clear choice</button></div>'
  +'<div class="quick"><label for="'+id+'Quick">Quick entry</label><input id="'+id+'Quick" type="text" autocomplete="off" placeholder="'+esc(cfg.quick.map(k=>fieldOf(cfg,k)[1]).join(", "))+'"><span class="hint" role="status"></span></div>';
 const q=b.querySelector(".quick input"),hint=b.querySelector(".quick .hint"),show=()=>{const t=q.value.trim(),r=t?readQuick(cfg,t):null;hint.textContent=!r?"Separate the values with commas":r.err?r.err:"Enter adds: "+r.row.id+" · "+r.text;hint.classList.toggle("error",!!r?.err)};
 q.addEventListener("input",show);q.addEventListener("keydown",e=>{if(e.key!=="Enter"||!q.value.trim())return;e.preventDefault();const i=quickAdd(id,q.value);if(i<0)return;q.value="";show();rowsOf(id)[i].scrollIntoView({block:"nearest"});flash(rowsOf(id)[i].cells[0])});show();
 b.querySelector("#"+cfg.add).onclick=()=>addRow(id);b.addEventListener("click",e=>({several:addSeveral,column:addColumn,copy:copyRows,remove:removeRows})[e.target.dataset.act]?.(id));
 return b;
}
function bindGrid(id){
 const cfg=TABLES[id],box=$(id),item=el=>{const r=el.closest("tbody tr");return r?cfg.list()[r.dataset.at]:null};
 box.addEventListener("focusin",e=>{const o=item(e.target);if(o&&e.target.dataset.k){cfg.cur=o;markCurrent(id)}});
 box.addEventListener("change",e=>{
  const el=e.target,k=el.dataset.k,o=item(el);if(!k||!o)return;const f=fieldOf(cfg,k),r=coerce(f,el.value),had=document.activeElement===el,i=cfg.list().indexOf(o);
  const why=r.err||setField(cfg,o,k,r.skip?0:f[2]==="text"?el.value:r.v);persist();if(why)notify(why,true);if(had)focusCell(id,i,k)});
 box.addEventListener("paste",e=>{
  const el=e.target,text=e.clipboardData?.getData("text")||"",last=el.matches(".lastline");if(!last&&!el.dataset.k)return;const cells=readCells(text);if(!cells.length||cells.length===1&&cells[0].length===1&&(last||!/[\r\n]$/.test(text)))return;
  e.preventDefault();pasteRows(id,cells,last?0:cfg.list().indexOf(item(el)),last?"":el.dataset.k)});
 box.addEventListener("keydown",e=>{const el=e.target;if(!el.matches(".lastline")||!["Enter","Tab"].includes(e.key)||e.shiftKey||!el.value.trim())return;e.preventDefault();e.stopImmediatePropagation();const i=quickAdd(id,el.value);if(i>=0)focusCell(id,i,cfg.fields[1][0])},true);
}
function markCurrent(id){const cfg=TABLES[id];rowsOf(id).forEach((r,i)=>r.classList.toggle("cur",cfg.list()[i]===cfg.cur))}
