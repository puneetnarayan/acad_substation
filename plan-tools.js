/* Transformer schedule, plan view helpers and moving panels on the plan. Loaded before the main script of
   index.html and uses its globals (state, substationData, persist, ...) only when called. Dimensions in mm. */
const TX_FIELDS=[["id","Transformer ID","text"],["rating","Type / rating","text"],["side","Side of building","side"],["feeds","Bus duct to panel","feeds"],["position","Centre along wall (blank = automatic)","number"],["distance","Distance from wall","number"],["width","Width along wall","number"],["depth","Depth","number"],["height","Height","number"],["ductWidth","Duct width","number"],["ductHeight","Duct height","number"],["ductBottom","Duct bottom above panel floor","number"]];
const txFeed=(s,geom)=>LayoutRules.feeders(s,geom,state.transformers||[]);
/* Layouts saved before transformers existed get a starting set, marked as placeholders until edited. */
function ensureTransformers(){
 if(Array.isArray(state.transformers))return false;
 state.transformers=PUBLISHED_VIEW?[]:LayoutRules.suggestTransformers(state.panels);state.txPlaceholder=state.transformers.length>0;return true;
}
// After the whole panel list is replaced, placeholder transformers are suggested again for the new panels.
function panelsReplaced(){if(state.txPlaceholder)delete state.transformers}
function renameFeeds(from,to){(state.transformers||[]).forEach(t=>{if(t.feeds===from)t.feeds=to});state.buses.forEach(b=>{if(b.connected===from)b.connected=to})}
function nextTransformerNo(list){return list.reduce((m,t)=>Math.max(m,parseInt(String(t.id||"").replace(/\D/g,""),10)||0),0)+1}
function renderTransformers(){
 const s=readSettings(),feed=txFeed(s,calculatePlacements(s)),fed=p=>/pmcc|pcc|6\.6\s*kv/i.test(p.type||"")&&!/imcc/i.test(p.type||"");
 const opts=v=>{const o=p=>'<option value="'+esc(p.id)+'"'+(p.id===v?" selected":"")+'>'+esc(p.id)+'</option>',a=state.panels.filter(fed),b=state.panels.filter(p=>!fed(p));
  return '<option value="">No bus duct</option>'+(v&&!state.panels.some(p=>p.id===v)?'<option value="'+esc(v)+'" selected>'+esc(v)+' (not found)</option>':"")+(a.length?'<optgroup label="PMCC, PCC and 6.6 kV">'+a.map(o).join("")+'</optgroup>':"")+(b.length?'<optgroup label="Other panels">'+b.map(o).join("")+'</optgroup>':"")};
 const cell=(t,i,[k,l,type])=>{const at='data-tx="'+i+'" data-k="'+k+'" aria-label="'+esc(l+" for "+t.id)+'"';
  return type==="side"?'<select '+at+'>'+["South","North","East","West"].map(v=>'<option'+(t.side===v?" selected":"")+'>'+v+'</option>').join("")+'</select>':type==="feeds"?'<select '+at+'>'+opts(t.feeds)+'</select>':'<input '+at+' type="'+type+'" value="'+esc(t[k])+'"'+(k==="position"&&feed[i]?' placeholder="Auto: '+Math.round(feed[i].c)+'"':"")+'>'};
 const box=$("transformerTable");
 box.innerHTML=state.transformers.length?"<table><thead><tr>"+TX_FIELDS.map(f=>"<th>"+f[1]+(f[2]==="number"?" (mm)":"")+"</th>").join("")+"<th></th></tr></thead><tbody>"+state.transformers.map((t,i)=>"<tr>"+TX_FIELDS.map(f=>"<td>"+cell(t,i,f)+"</td>").join("")+'<td><button class="btn danger" type="button" data-tx-del="'+i+'">Remove</button></td></tr>').join("")+"</tbody></table>":'<p class="hint" style="padding:8px">No transformers in this substation. Add one, or suggest a set from the panel schedule.</p>';
 box.querySelectorAll("[data-tx]").forEach(el=>el.addEventListener("change",()=>{const t=state.transformers[+el.dataset.tx],k=el.dataset.k;t[k]=el.type==="number"&&el.value!==""?Number(el.value):el.value;delete state.txPlaceholder;persist()}));
 box.querySelectorAll("[data-tx-del]").forEach(el=>el.addEventListener("click",()=>{state.transformers.splice(+el.dataset.txDel,1);delete state.txPlaceholder;persist()}));
 $("txPlaceholderNote").hidden=!state.txPlaceholder;
 const ops=feed.filter(f=>f.opening);
 $("ductOpeningTable").innerHTML=ops.length?"<table><thead><tr>"+["Opening","Transformer","Panel","Floor","Wall","Start along wall (mm)","Width (mm)","Height (mm)","Bottom above panel floor (mm)"].map(h=>"<th>"+h+"</th>").join("")+"</tr></thead><tbody>"+ops.map(f=>"<tr>"+[f.opening.id,f.id,f.target.id,f.floor,f.side,Math.round(f.opening.position),f.opening.width,f.opening.height,f.opening.bottom].map(v=>"<td>"+esc(v)+"</td>").join("")+"</tr>").join("")+"</tbody></table>":'<p class="hint" style="padding:8px">No bus duct openings yet. Choose a panel under "Bus duct to panel".</p>';
}
function addTransformer(){state.transformers.push(LayoutRules.newTransformer(nextTransformerNo(state.transformers)));persist()}
function suggestTransformersAgain(){
 const list=LayoutRules.suggestTransformers(state.panels);if(!list.length){alert("No PMCC, PCC or 6.6 kV panels were found in this substation.");return}
 if(state.transformers.length&&!confirm("Replace the "+state.transformers.length+" transformer(s) in this substation with "+list.length+" suggested from the panel schedule?"))return;
 state.transformers=list;state.txPlaceholder=true;persist();
}
/* Input issues for transformers. Ceiling and clash checks are in Layout3D.checkHeights. */
function transformerIssues(s,feed){
 const out=[],apart=Math.max(0,+s.transformerGap||0),seen=new Set(),margin={South:s.freeSouth,North:s.freeNorth,East:s.freeEast,West:s.freeWest},reach={},ext=LayoutRules.extent(s,feed);
 if(state.txPlaceholder)out.push(feed.length+" transformer(s) were added with placeholder sizes. Enter the real quantity and dimensions in the Transformers tab.");
 feed.forEach((f,i)=>{
  if(seen.has(f.id))out.push("Duplicate transformer ID: "+f.id);seen.add(f.id);
  if(!f.w||!f.d||!f.h)out.push(f.id+": transformer dimensions must be positive.");
  if(f.raw.feeds&&!f.target)out.push(f.id+": feeds "+f.raw.feeds+", which is not drawn in this substation.");
  if(f.target&&!f.duct)out.push(f.id+": bus duct width and height must be positive.");
  feed.slice(i+1).forEach(o=>{const dx=Math.max(o.x-f.x-f.pw,f.x-o.x-o.pw),dy=Math.max(o.y-f.y-f.pd,f.y-o.y-o.pd),gap=Math.max(dx,dy);if(gap<apart-1)out.push(f.id+" and "+o.id+(gap<0?" overlap.":": only "+Math.round(gap)+" mm apart; "+apart+" mm required."))});
 });
 [["South","S"],["North","N"],["East","E"],["West","W"]].forEach(([k,e])=>{if(ext[e]>margin[k]+1)out.push("Transformers on the "+k+" side need "+Math.round(ext[e])+" mm outside the wall; the reserved free margin is "+margin[k]+" mm.")});
 return out;
}

/* Plan scale and position. Shared by both plans and the cable exit tool, and makes room for the transformers. */
function planView(s,feed=txFeed(s,calculatePlacements(s))){
 const W=1000,H=650,pad=48,x=LayoutRules.extent(s,feed),tw=Math.max(1,s.roomX)+x.E+x.W,th=Math.max(1,s.roomY)+x.N+x.S;
 const scale=Math.min((W-2*pad)/tw,(H-2*pad)/th),ox=(W-tw*scale)/2+x.W*scale,oy=(H-th*scale)/2+x.N*scale;
 return {s,W,H,scale,ox,oy,rw:s.roomX*scale,rh:s.roomY*scale,ext:x,sx:v=>ox+v*scale,sy:v=>oy+(s.roomY-v)*scale};
}
// Largest text that fits a w × h box (drawing units), turned upright when the box is narrow.
function fitLabel(text,w,h,max=12){
 const per=.6*Math.max(1,String(text).length),flat=Math.min(max,w*.96/per,h*.8),up=Math.min(max,h*.96/per,w*.86);
 return up>flat*1.25?{size:up,turn:true}:{size:flat,turn:false};
}
const svgLabel=(text,x,y,w,h,fill,max)=>{const f=fitLabel(text,w,h,max);return '<text x="'+x+'" y="'+y+'" font-size="'+f.size.toFixed(2)+'" fill="'+fill+'" text-anchor="middle" dominant-baseline="central"'+(f.turn?' transform="rotate(-90 '+x+' '+y+')"':"")+'>'+esc(text)+'</text>'};
function planTransformers(v,feed,floor,bad){
 const {sx,sy,scale,s}=v,z=[];
 feed.filter(f=>floor===1||f.floor===floor).forEach(f=>{
  const red=bad.has(f.id);
  if(f.duct&&f.floor===floor){const o=f.opening,at=f.side==="North"?s.roomY:f.side==="East"?s.roomX:0,box=f.ns?[o.position,at-150,o.width,300]:[at-150,o.position,300,o.width];
   z.push('<g pointer-events="none"><path d="M'+f.duct.outline.map(p=>sx(p[0])+" "+sy(p[1])).join("L")+'Z" fill="#f0b45a" fill-opacity=".5" stroke="'+(red?"#c62828":"#ad6200")+'" stroke-width="1"/><rect data-duct-opening="'+esc(o.id)+'" x="'+sx(box[0])+'" y="'+sy(box[1]+box[3])+'" width="'+box[2]*scale+'" height="'+box[3]*scale+'" fill="#fff" stroke="#c77a23" stroke-width="1.5"/></g>')}
  const on=planSel?.tx===f.index;
  z.push('<g data-tx-plan="'+f.index+'" style="cursor:move"><title>'+esc(f.id+(f.raw.rating?" · "+f.raw.rating:"")+(f.target?" · bus duct to "+f.target.id:" · no bus duct"))+'</title><rect x="'+sx(f.x)+'" y="'+sy(f.y+f.pd)+'" width="'+f.pw*scale+'" height="'+f.pd*scale+'" fill="#dcebe0" stroke="'+(on?"#1d5c9c":red?"#c62828":"#3d5a47")+'" stroke-width="'+(on?3:1.5)+'"/>'+svgLabel(f.id,sx(f.cx),sy(f.cy),f.pw*scale,f.pd*scale,"#22402d",11)+'</g>');
 });
 return z.join("");
}

/* ---- Moving panels ---- */
let planSel=null,planGroup=false,moveUndo=null,moving=false; // planSel: {id} for a panel, {tx} for a transformer
const mirrored=s=>s.direction==="-x",lineupX=(p,s)=>mirrored(s)?s.roomX-p.x-p.w:p.x;
function otherLayout(i){
 const x=substationData[i],base=x.layout||{state:blankSubstationState(),settings:{...(x.defaultSettings||substationData[0]?.layout?.settings||readSettings()),rowFronts:"{}"}},c=JSON.parse(JSON.stringify(base));
 return {state:c.state,settings:{...HEIGHT_DEFAULTS,...c.settings},view:{...HEIGHT_DEFAULTS,...c.settings,roomX:+x.roomX||75000,roomY:+x.roomY||25000,floorLevels:x.building==="G+3"?"G + 3":"G + 1"}};
}
const dropRows=s=>Math.min(Math.max(1,Math.min(12,Number(s.panelRows)||4)),Math.max(0,Number(s.cutoutCount)||0));
// The panels that move together: one panel, or its unbroken run of the same type in the row.
function moveSet(id){
 const s=readSettings(),all=calculatePlacements(s).placements,p=all.find(q=>q.id===id);if(!p)return [];
 const row=all.filter(q=>q.floor===p.floor&&q.row===p.row).sort((a,b)=>lineupX(a,s)-lineupX(b,s)),i=row.indexOf(p);let a=i,b=i;
 while(row[a-1]?.type===p.type)a--;while(row[b+1]?.type===p.type)b++;
 const run=row.slice(a,b+1);return planGroup?run:Object.assign([p],{run:run.length});
}
/* Puts panels into a row and returns {panels} or {error}. to: {floor,row, at: wanted start in mm | after: panel id, "" = first}.
   All rows on the floor are held first, so that only the moved panels change row. */
function placeInRow(panels,moved,s,to){
 const hold=(list,floor)=>LayoutRules.place(list,s).placements.forEach(p=>{if(p.floor===floor)p.raw.fixedRow=p.row});
 const ids=new Set(moved),rest=panels.filter(p=>!ids.has(p)).sort((a,b)=>(+a.order||0)-(+b.order||0));
 hold(panels,to.floor);[...new Set(moved.filter(p=>panels.includes(p)).map(LayoutRules.floorOf))].forEach(f=>hold(panels,f));
 const target=list=>LayoutRules.place(list,s).placements.filter(p=>p.floor===to.floor&&p.row===to.row).sort((a,b)=>lineupX(a,s)-lineupX(b,s)),row=target(rest);
 const mid=to.at==null?null:to.at+(+moved[0].width||0)/2,k=to.after!==undefined?(to.after===""?0:row.findIndex(p=>p.id===to.after)+1):mid===null?row.length:row.filter(p=>lineupX(p,s)+p.w/2<mid).length;
 moved.forEach(p=>{p.floor=to.floor;p.fixedRow=to.row;p.fixedX=""});
 let i=k<row.length?rest.indexOf(row[k].raw):row.length?rest.indexOf(row[row.length-1].raw)+1:rest.length;
 const out=[...rest.slice(0,i),...moved,...rest.slice(i)];out.forEach((p,n)=>p.order=n+1);
 const over=()=>Math.max(0,...target(out).map(p=>lineupX(p,s)+p.w))-s.roomX,first=()=>lineupX(target(out).find(p=>p.raw===moved[0]),s);
 const packed=first(),short=over();
 if(short>0)return {error:"There is not enough space on cutout "+to.row+": "+Math.ceil(short).toLocaleString("en-US")+" mm more is needed."};
 if(to.at!=null&&to.at>packed+300){moved[0].fixedX=Math.round(to.at/50)*50;const o=over();if(o>0)moved[0].fixedX=Math.max(0,Math.floor((moved[0].fixedX-o)/50)*50);if(moved[0].fixedX<=packed||over()>0)moved[0].fixedX=""}
 return {panels:out};
}
/* to: {ecr: index or "new", floor, row, at, after}. Returns {ok, msg}. */
function movePanels(ids,to){
 if(PUBLISHED_VIEW)return {msg:"The published view cannot be edited."};
 const here=Number($("activeSubstation").value)||0,cross=to.ecr!==here,s=readSettings();
 if(!cross&&to.floor===3&&s.floorLevels==="G + 1")return {msg:"This building is G+1, so it has no Floor 3."};
 saveCurrentLayout();const before=JSON.stringify(substationData),work=JSON.parse(JSON.stringify(state)),moved=ids.map(id=>work.panels.find(p=>p.id===id)).filter(Boolean);
 if(!moved.length)return {msg:"Select a panel first."};
 const names=moved.length>1?moved.length+" panels":moved[0].id;let place="Floor "+to.floor+", cutout "+to.row,extra="";
 if(!cross){
  if(!(to.row>=1&&to.row<=dropRows(s)))return {msg:"Panels can only be placed on a cutout that has a panel row."};
  const r=placeInRow(work.panels,moved,s,to);if(r.error)return {msg:r.error};
  work.panels=r.panels;state=work;
 }else{
  let i=to.ecr,made=false;
  if(i==="new"){
   if(substationData.length>=50)return {msg:"Maximum 50 substations."};
   let n=substationData.length+1;while(substationData.some(x=>x.name==="ECR"+n))n++;
   i=substationData.length;substationData.push({name:"ECR"+n,roomX:s.roomX,roomY:s.roomY,building:to.floor===3?"G+3":"G+1",layout:null,defaultSettings:s});made=true;
  }
  const fail=msg=>{if(made)substationData.pop();return {msg}},x=substationData[i],dst=otherLayout(i),have=new Set(dst.state.panels.map(p=>p.id)),same=moved.filter(p=>have.has(p.id)).map(p=>p.id);
  if(same.length)return fail(x.name+" already has "+same.slice(0,3).join(", ")+(same.length>3?" and "+(same.length-3)+" more":"")+". Rename the panel in one of the two first.");
  if(to.floor===3&&dst.view.floorLevels==="G + 1")return fail(x.name+" is G+1, so it has no Floor 3.");
  if(!(to.row>=1&&to.row<=dropRows(dst.view)))return fail(x.name+" has no panel row on that cutout.");
  // Hold the rows that the panels leave, then place them in the other substation.
  LayoutRules.place(work.panels,s).placements.forEach(p=>{if(moved.some(q=>q.floor===p.floor||LayoutRules.floorOf(q)===p.floor))p.raw.fixedRow=p.row});
  const r=placeInRow(dst.state.panels,moved,dst.view,to);if(r.error)return fail(x.name+": "+r.error);
  work.panels=work.panels.filter(p=>!moved.includes(p));dst.state.panels=r.panels;
  const tx=(work.transformers||[]).filter(t=>t.feeds&&ids.includes(t.feeds));
  if(tx.length){
   const list=dst.state.transformers=dst.state.transformers||[];work.transformers=work.transformers.filter(t=>!tx.includes(t));
   tx.forEach(t=>{if(list.some(q=>q.id===t.id))t.id="TR-"+String(nextTransformerNo(list)).padStart(2,"0");t.position="";list.push(t)});
   if(work.txPlaceholder)dst.state.txPlaceholder=true;extra=" Its transformer"+(tx.length>1?"s":"")+" moved too.";
  }
  if(editSession)finishEdit("Saved.");
  x.layout={state:dst.state,settings:dst.settings};state=work;place=x.name+", "+place;
  if(made){$("substationCount").value=substationData.length;renderSubstations()}
 }
 localStorage.setItem("acadSubstationUserDataLoaded","1");moveUndo={before,here};planSel=cross?null:planSel;
 moving=true;try{persist();renderSubstationTabs()}finally{moving=false}
 return {ok:true,msg:names+" moved to "+place+"."+extra};
}
function undoMove(){
 if(!moveUndo)return;const {before,here}=moveUndo;moveUndo=null;substationData=JSON.parse(before);$("substationCount").value=substationData.length;
 renderSubstations();$("activeSubstation").value=String(here);loadSubstationLayout(here);renderSubstations();renderSubstationTabs();persist();moveMessage("Move undone.");closeMoveCard();
}
function moveMessage(msg,error=false){$("moveStatus").textContent=msg;$("moveStatus").style.color=error?"#a8330f":"";$("moveUndo").hidden=!moveUndo}
function finishMove(r){moveMessage(r.msg,!r.ok);if(!planSel)closeMoveCard();else openMoveCard();return r}
function closeMoveCard(){$("moveCard").hidden=true;if(planSel){planSel=null;renderPreview()}}
function openMoveCard(){
 const card=$("moveCard"),s=readSettings(),here=Number($("activeSubstation").value)||0,geom=calculatePlacements(s);if(!planSel){card.hidden=true;return}
 if(planSel.tx!==undefined){
  const f=txFeed(s,geom)[planSel.tx];if(!f){card.hidden=true;return}
  card.innerHTML='<h3>'+esc(f.id)+'</h3><p class="hint" style="margin:0">'+esc([f.raw.rating,f.side+" side",f.w+" × "+f.d+" × "+f.h+" mm",f.target?"bus duct to "+f.target.id:"no bus duct"].filter(Boolean).join(" · "))+'</p><p class="hint">Drag it along or around the building.</p><div class="toolbar" style="margin:8px 0 0"><button class="btn primary" type="button" data-do="edit">Edit details</button><button class="btn" type="button" data-do="close">Close</button></div>';
  card.hidden=false;card.querySelector("[data-do=edit]").onclick=()=>document.querySelector('.tab[data-tab="transformers"]').click();card.querySelector("[data-do=close]").onclick=closeMoveCard;return;
 }
 const p=geom.placements.find(q=>q.id===planSel.id);if(!p){card.hidden=true;return}
 const set=moveSet(p.id),run=set.run||set.length,ids=set.map(q=>q.id),fixed=LayoutRules.fixedRowOf(p.raw)||LayoutRules.fixedXOf(p.raw)!==null;
 card.innerHTML='<h3>'+esc(planGroup&&run>1?run+" × "+p.type:p.id)+'</h3><p class="hint" style="margin:0">'+esc(p.type)+' · floor '+p.floor+', cutout '+p.row+' · '+p.w+' × '+p.d+' mm</p>'
  +(run>1?'<label class="toggle3d" style="margin-top:6px"><input type="checkbox" name="group"'+(planGroup?" checked":"")+'> Move all '+run+' in this lineup together</label>':"")
  +'<label class="row"><span>Substation</span><select name="ecr">'+substationData.map((x,i)=>'<option value="'+i+'"'+(i===here?" selected":"")+'>'+esc(x.name)+'</option>').join("")+'<option value="new">New ECR</option></select></label><label class="row"><span>Floor</span><select name="floor"></select></label><label class="row"><span>Cutout</span><select name="row"></select></label><label class="row"><span>Position</span><select name="after"></select></label>'
  +'<div class="toolbar" style="margin:8px 0 0"><button class="btn primary" type="submit">Move</button>'+(fixed?'<button class="btn" type="button" data-do="auto" title="Let the app choose the row and position again">Automatic</button>':"")+'<button class="btn" type="button" data-do="close">Close</button></div>';
 card.hidden=false;const e=card.elements;
 const target=()=>e.ecr.value==="new"?{view:{...s,floorLevels:"G + 3"},panels:[]}:Number(e.ecr.value)===here?{view:s,panels:state.panels}:(o=>({view:o.view,panels:o.state.panels}))(otherLayout(Number(e.ecr.value)));
 const rows=()=>{const t=target(),f=Number(e.floor.value),r=Number(e.row.value),list=LayoutRules.place(t.panels,t.view).placements.filter(q=>q.floor===f&&q.row===r&&!(Number(e.ecr.value)===here&&ids.includes(q.id))).sort((a,b)=>lineupX(a,t.view)-lineupX(b,t.view));
  e.after.innerHTML='<option value="|end">End of the lineup</option><option value="|start">Start of the lineup</option>'+list.map(q=>'<option value="'+esc(q.id)+'">After '+esc(q.id)+'</option>').join("")};
 const floors=()=>{const v=target().view,n=dropRows(v),keep=e.row.value||String(p.row);e.floor.innerHTML='<option value="1">Floor 1</option>'+(v.floorLevels==="G + 1"?"":'<option value="3"'+(p.floor===3?" selected":"")+'>Floor 3</option>');e.row.innerHTML=Array.from({length:n},(_,i)=>'<option value="'+(i+1)+'">Cutout '+(i+1)+'</option>').join("");if(Number(keep)<=n)e.row.value=keep;rows()};
 floors();e.ecr.onchange=floors;e.floor.onchange=e.row.onchange=rows;
 if(e.group)e.group.onchange=()=>{planGroup=e.group.checked;renderPreview();openMoveCard()};
 card.querySelector("[data-do=close]").onclick=closeMoveCard;
 const auto=card.querySelector("[data-do=auto]");if(auto)auto.onclick=()=>{saveCurrentLayout();moveUndo={before:JSON.stringify(substationData),here};set.forEach(q=>{q.raw.fixedRow="";q.raw.fixedX=""});moving=true;try{persist()}finally{moving=false}finishMove({ok:true,msg:(ids.length>1?ids.length+" panels":ids[0])+" set to automatic placement."})};
 card.onsubmit=ev=>{ev.preventDefault();const a=e.after.value;finishMove(movePanels(ids,{ecr:e.ecr.value==="new"?"new":Number(e.ecr.value),floor:Number(e.floor.value),row:Number(e.row.value),...(a==="|end"?{}:{after:a==="|start"?"":a})}))};
}
/* Drag and drop. A panel can be dropped on a cutout of either floor plan, or on another ECR's tab. */
function bindMoveTool(){
 const ghost=document.createElement("div"),mark=document.createElementNS("http://www.w3.org/2000/svg","rect");ghost.className="drag-ghost";ghost.hidden=true;document.body.append(ghost);
 mark.setAttribute("pointer-events","none");mark.setAttribute("fill-opacity",".25");mark.setAttribute("stroke-width","2");let d=null;
 const point=(svg,e)=>{const q=svg.createSVGPoint();q.x=e.clientX;q.y=e.clientY;const u=q.matrixTransform(svg.getScreenCTM().inverse()),v=d.v;return {x:(u.x-v.ox)/v.scale,y:v.s.roomY-(u.y-v.oy)/v.scale}};
 const find=e=>{
  const el=document.elementFromPoint(e.clientX,e.clientY),tab=el?.closest("[data-substation]"),svg=el?.closest("#preview,#previewFloor3"),s=d.v.s;
  if(tab&&d.ids)return {tab,ecr:Number(tab.dataset.substation)};if(!svg)return null;
  const q=point(svg,e),floor=svg.id==="preview"?1:3;if(!d.ids)return {svg,...q};
  const i=d.geom.cutouts.findIndex(c=>q.y>=c-500&&q.y<=c+d.geom.cutW+500);if(i<0||q.x<-1000||q.x>s.roomX+1000)return {svg,floor};
  const left=q.x-d.grab,at=mirrored(s)?s.roomX-left-d.w:left;return {svg,floor,cut:i,row:i+1<=dropRows(s)?i+1:0,at:Math.max(0,Math.min(s.roomX-d.w,at))};
 };
 const clear=()=>{mark.remove();document.querySelectorAll(".substation-tab.drop").forEach(t=>t.classList.remove("drop"))};
 const move=e=>{
  if(!d)return;if(!d.on){if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<5)return;d.on=true;ghost.hidden=false;ghost.textContent=d.name;ghost.style.width=d.pw+"px";ghost.style.height=d.ph+"px"}
  ghost.style.transform="translate("+(e.clientX-d.gx)+"px,"+(e.clientY-d.ph/2)+"px)";clear();const t=find(e),v=d.v;let ok=false;
  if(t?.tab){ok=t.ecr!==d.here;if(ok)t.tab.classList.add("drop")}
  else if(t?.cut!==undefined){ok=t.row>0;const c=ok?"#1f8a4c":"#c62828";[["x",v.sx(0)],["y",v.sy(d.geom.cutouts[t.cut]+d.geom.cutW)],["width",v.rw],["height",d.geom.cutW*v.scale],["fill",c],["stroke",c]].forEach(a=>mark.setAttribute(...a));t.svg.append(mark)}
  else if(t&&!d.ids)ok=t.x<0||t.y<0||t.x>v.s.roomX||t.y>v.s.roomY;
  ghost.classList.toggle("no",!ok);
 };
 const stop=()=>{clear();ghost.hidden=true;document.removeEventListener("pointermove",move);document.removeEventListener("pointerup",up);document.removeEventListener("pointercancel",stop);document.removeEventListener("keydown",key);d=null};
 const key=e=>{if(e.key==="Escape"){e.preventDefault();stop()}};
 const up=e=>{
  if(!d)return;const o=d,t=o.on?find(e):null;stop();
  if(!o.on){renderPreview();openMoveCard();return}
  if(o.ids){
   if(t?.tab&&t.ecr!==o.here){const x=otherLayout(t.ecr),p=calculatePlacements(readSettings()).placements.find(q=>q.id===o.ids[0]),n=dropRows(x.view);
    // First cutout with space, starting with the one the panel is on now.
    let r={msg:substationData[t.ecr].name+" has no cutouts with a panel row."};for(const row of [p.row,...Array.from({length:n},(_,i)=>i+1)].filter(k=>k<=n)){r=movePanels(o.ids,{ecr:t.ecr,floor:1,row});if(r.ok||!/not enough space/.test(r.msg))break}finishMove(r)}
   else if(t?.row)finishMove(movePanels(o.ids,{ecr:o.here,floor:t.floor,row:t.row,at:t.at}));
   else finishMove({msg:"Not moved. Panels can only be dropped on a cutout that has a panel row, or on another ECR's tab."});
   renderPreview();return;
  }
  const s=o.v.s,q=t&&t.svg?t:null,beyond=q?[["South",-q.y],["North",q.y-s.roomY],["West",-q.x],["East",q.x-s.roomX]].sort((a,b)=>b[1]-a[1])[0]:null;
  if(!beyond||beyond[1]<=0){finishMove({msg:"Not moved. Transformers must stay outside the building."});renderPreview();return}
  saveCurrentLayout();moveUndo={before:JSON.stringify(substationData),here:o.here};const tx=state.transformers[planSel.tx],ns=beyond[0]==="South"||beyond[0]==="North";
  tx.side=beyond[0];tx.position=Math.round((ns?q.x:q.y)/50)*50;tx.distance=Math.max(0,Math.round((beyond[1]-(+tx.depth||0)/2)/50)*50);
  moving=true;try{persist()}finally{moving=false}finishMove({ok:true,msg:tx.id+" moved to the "+tx.side+" side."});
 };
 ["preview","previewFloor3"].forEach(id=>$(id).addEventListener("pointerdown",e=>{
  if(e.button!==0||wallExitMode||PUBLISHED_VIEW)return;const g=e.target.closest("[data-panel],[data-tx-plan]");if(!g)return;
  e.preventDefault();e.stopImmediatePropagation();
  const s=readSettings(),geom=calculatePlacements(s),v=planView(s,txFeed(s,geom)),svg=$(id),px=svg.getScreenCTM().a;d={x:e.clientX,y:e.clientY,v,geom,here:Number($("activeSubstation").value)||0};
  if(g.dataset.panel!==undefined){
   planSel={id:state.panels[+g.dataset.panel].id};const set=moveSet(planSel.id),left=Math.min(...set.map(p=>p.x)),right=Math.max(...set.map(p=>p.x+p.w)),q=point(svg,e);
   Object.assign(d,{ids:set.map(p=>p.id),name:set.length>1?set.length+" × "+set[0].type:set[0].id,w:right-left,grab:q.x-left,pw:(right-left)*v.scale*px,ph:Math.max(...set.map(p=>p.d))*v.scale*px,gx:(q.x-left)*v.scale*px});
  }else{const f=txFeed(s,geom)[+g.dataset.txPlan];planSel={tx:f.index};Object.assign(d,{name:f.id,pw:f.pw*v.scale*px,ph:f.pd*v.scale*px,gx:f.pw*v.scale*px/2})}
  document.addEventListener("pointermove",move);document.addEventListener("pointerup",up);document.addEventListener("pointercancel",stop);document.addEventListener("keydown",key);
 },true));
 $("moveUndo").addEventListener("click",undoMove);
}
