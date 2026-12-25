/* Panel placement and DXF drawing, shared by index.html and scripts/generate-layout.mjs so that the
   app and the GitHub build always give the same layout. Loaded as a plain script after
   panel-colors.js; defines globalThis.LayoutRules. All dimensions in mm. */
(function(root){
 const LONG_PANEL=1900,CUT_START=2000;
 const floorOf=p=>Number(p.floor)===3?3:1;
 const fixedRowOf=p=>{const n=Math.floor(Number(p.fixedRow));return n>=1?n:0};
 const fixedXOf=p=>p.fixedX===""||p.fixedX==null||!(Number(p.fixedX)>=0)?null:Number(p.fixedX);
 const rowFront=(s,floor,row)=>{const v=root.PanelColors.parseMap(s.rowFronts)[floor+"-"+row];return v==="+y"||v==="-y"?v:s.front==="+y"?"+y":"-y"};
 const longGap=s=>{const v=Number(s.longPanelGap??1000);return Number.isFinite(v)&&v>=0?v:1000};
 const heightOf=(p,s)=>+p.height||+root.PanelColors.parseMap(s.categoryHeights)[root.PanelColors.typeName(p.type)]||+s.defaultHeight||2200;
 /* panels: {id,type,category,order,width,depth,height,gap,front,rear,floor,fixedRow,draw}. A panel with a fixedRow stays in
    that row; the others fill the rows from row 1, leaving room for the fixed ones. Order decides the position in a row.
    A panel with a fixedX starts at least that far (mm) from the end where the lineup starts. */
 function place(panels,s){
  const count=Math.max(1,Math.min(12,Number(s.panelRows)||4)),cutN=Math.max(0,Number(s.cutoutCount)||0),cutW=Math.max(0,Number(s.cutoutWidth)||0);
  const lane=(s.roomY-CUT_START-cutN*cutW)/count,startX=Math.max(0,Number(s.startX)||0),placements=[];
  const active=panels.filter(p=>String(p.draw??"Yes").toLowerCase()!=="no").sort((a,b)=>(+a.order||0)-(+b.order||0));
  // Positions along one row, in lineup order, starting from the end wall.
  const line=list=>{let cursor=startX,prev=null;return list.map(p=>{
   const cat=String(p.category||p.type||"Other"),w=Math.max(0,+p.width||0);let gap=0,gapMin=0;
   if(prev){const lg=w>LONG_PANEL||prev.w>LONG_PANEL?longGap(s):0;gapMin=cat!==prev.cat?Math.max(1000,+s.categoryGap||1000,lg):lg;
    gap=Math.max(prev.gap,gapMin);} // "Gap after" of the previous panel, unless a rule needs more
   const at=fixedXOf(p),x=at===null?cursor+gap:Math.max(cursor+gap,at);if(prev)gap=x-cursor;
   const o={p,w,x,gap,gapMin,from:prev?prev.id:""};cursor=o.x+w;prev={cat,w,id:p.id,gap:Number.isFinite(+p.gap)?+p.gap:0};return o})};
  const fits=list=>{const l=line(list),e=l[l.length-1];return l.length===1||e.x+e.w<=s.roomX-1000};
  for(const floor of [1,3]){
   const mine=active.filter(p=>floorOf(p)===floor),pos=new Map(mine.map((p,i)=>[p,i])),rows=Array.from({length:count},()=>[]);
   mine.forEach(p=>{const r=fixedRowOf(p);if(r)rows[Math.min(r,count)-1].push(p)});
   let at=0;const join=(r,p)=>[...rows[r],p].sort((a,b)=>pos.get(a)-pos.get(b));
   mine.forEach(p=>{if(fixedRowOf(p))return;while(at<count-1&&!fits(join(at,p)))at++;rows[at]=join(at,p)});
   rows.forEach((list,i)=>line(list).forEach(o=>{
    const p=o.p,r=i+1,d=Math.max(0,+p.depth||0),k=Math.min(i,Math.max(0,cutN-1));
    const y=cutN?CUT_START+k*(lane+cutW)+(cutW-d)/2:CUT_START+i*(lane+cutW)+(lane-d)/2;
    placements.push({id:p.id||"Panel "+(pos.get(p)+1),type:root.PanelColors.typeName(p.type),floor,row:r,x:s.direction==="-x"?s.roomX-o.x-o.w:o.x,y,w:o.w,d,h:heightOf(p,s),frontDir:rowFront(s,floor,r),front:Math.max(0,+p.front||0),rear:Math.max(0,+p.rear||0),raw:p,categoryGap:o.gap,gapFrom:o.from,gapMin:o.gapMin});
   }));
  }
  return {placements,lane,cutN,cutW,rowCount:count,cutouts:Array.from({length:cutN},(_,i)=>CUT_START+i*(lane+cutW))};
 }
 function ahuBox(s){
  if(s.ahuRequired!=="Yes"||!(s.ahuX>0)||!(s.ahuY>0)||!["North-east","North-west","South-east","South-west"].includes(s.ahuLocation))return null;
  const cl=s.ahuClearance||1000;
  return {x:s.ahuLocation.endsWith("west")?cl:s.roomX-s.ahuX-cl,y:s.ahuLocation.startsWith("South")?cl:s.roomY-s.ahuY-cl,w:s.ahuX,d:s.ahuY};
 }
 const num=(v,d=0)=>v===""||v==null||!Number.isFinite(Number(v))?d:Number(v);
 /* Transformers stand outside the building; each may feed one panel through an overhead bus duct.
    list: {id,rating,side,position,distance,width,depth,height,feeds,ductWidth,ductHeight,ductBottom,ductEnd}. position is the centre
    along the wall (from the west or south end); blank lines the transformer up with the panel it feeds, next to its neighbours.
    ductEnd is where the duct meets the panel, from the panel's west edge; blank shares the panel width equally between its ducts.
    Returns plan rectangles, the duct (outline, boxes, drop to the panel) and the wall opening the duct needs. */
 function feeders(s,geom,list){
  const L=s.roomX,W=s.roomY,clear=Math.max(0,num(s.ductOpeningClear,100)),apart=Math.max(0,num(s.transformerGap,2000)),sides={};
  const out=(list||[]).map((t,i)=>{
   const side=["South","North","East","West"].includes(t.side)?t.side:"South",ns=side==="South"||side==="North",len=ns?L:W,w=Math.max(0,num(t.width)),d=Math.max(0,num(t.depth)),off=Math.max(0,num(t.distance));
   const target=t.feeds?geom.placements.find(p=>p.id===t.feeds)||null:null,mid=target?[target.x+target.w/2,target.y+target.d/2]:null,auto=num(t.position,null)===null;
   const want=auto?Math.min(Math.max(mid?mid[ns?0:1]:len/2,w/2),Math.max(w/2,len-w/2)):num(t.position);
   return {raw:t,index:i,id:t.id||"Transformer "+(i+1),side,ns,len,w,d,off,h:Math.max(0,num(t.height)),target,mid,auto,want,floor:target?target.floor:1};
  });
  [...out].sort((a,b)=>a.auto-b.auto||a.want-b.want).forEach(o=>{
   const placed=sides[o.side]||(sides[o.side]=[]);let c=o.want;
   if(o.auto){const h=o.w/2,free=v=>placed.every(q=>v+h+apart<=q.a+.5||v-h-apart>=q.b-.5),all=[o.want,...placed.flatMap(q=>[q.a-apart-h,q.b+apart+h])].filter(free),fit=all.filter(v=>v-h>=-.5&&v+h<=o.len+.5);
    c=(fit.length?fit:all).reduce((a,b)=>Math.abs(b-o.want)<Math.abs(a-o.want)?b:a)}
   o.c=c;placed.push({a:c-o.w/2,b:c+o.w/2});
  });
  const byPanel=new Map();out.filter(o=>o.target).forEach(o=>byPanel.set(o.target,[...(byPanel.get(o.target)||[]),o]));
  byPanel.forEach((list,p)=>{
   const slots=list.map((_,i)=>(i+.5)/list.length*p.w),set=(o,v)=>o.mid[0]=p.x+v,near=v=>slots.reduce((b,q,i)=>Math.abs(q-v)<Math.abs(slots[b]-v)?i:b,0),key=o=>o.ns?o.c:o.side==="West"?-1e9:1e9;
   list.filter(o=>num(o.raw.ductEnd,null)!==null).forEach(o=>{const v=Math.max(0,Math.min(p.w,num(o.raw.ductEnd)));slots.splice(near(v),1);set(o,v)});
   list.filter(o=>num(o.raw.ductEnd,null)===null).sort((a,b)=>key(a)-key(b)).forEach((o,i)=>set(o,slots[i]));
  });
  out.forEach(o=>{
   const {side,ns,c,w,d,off,target,mid,raw:t}=o,near=side==="South"?-off-d/2:side==="North"?W+off+d/2:side==="West"?-off-d/2:L+off+d/2;
   o.x=ns?c-w/2:near-d/2;o.y=ns?near-d/2:c-w/2;o.pw=ns?w:d;o.pd=ns?d:w;o.cx=ns?c:near;o.cy=ns?near:c;
   const dw=num(t.ductWidth),dh=num(t.ductHeight),z0=num(t.ductBottom),r=dw/2;
   if(!target||!(dw>0)||!(dh>0))return;
   const to=mid[ns?1:0],dir=Math.sign(to-near)||1,across=mid[ns?0:1],jog=Math.abs(across-c)>1,j=Math.sign(across-c);
   const box=(a1,a2,b1,b2)=>{const [p,q]=[Math.min(a1,a2),Math.max(a1,a2)],[u,v]=[Math.min(b1,b2),Math.max(b1,b2)];return ns?{x:p,y:u,w:q-p,d:v-u}:{x:u,y:p,w:v-u,d:q-p}}; // a: along the wall, b: away from it
   const xy=(a,b)=>ns?[a,b]:[b,a],end=to+dir*r;
   o.duct={w:dw,h:dh,z0,z1:z0+dh,
    boxes:[box(c-r,c+r,near,end),...(jog?[box(c+j*r,across+j*r,to-r,to+r)]:[])],
    outline:jog?[xy(c-j*r,near),xy(c-j*r,end),xy(across+j*r,end),xy(across+j*r,to-dir*r),xy(c+j*r,to-dir*r),xy(c+j*r,near)]:[xy(c-r,near),xy(c-r,end),xy(c+r,end),xy(c+r,near)],
    drop:{x:mid[0]-r,y:mid[1]-Math.min(r,target.d/2),w:dw,d:Math.min(dw,target.d),z0:target.h,z1:z0}};
   o.opening={id:o.id+"-OP",wall:side,floor:o.floor,position:c-r-clear,width:dw+2*clear,height:dh+2*clear,bottom:z0-clear};
  });
  return out;
 }
 // How far the transformers reach beyond each wall, in mm.
 const extent=(s,feed)=>({S:Math.max(0,...feed.map(f=>-f.y)),N:Math.max(0,...feed.map(f=>f.y+f.pd-s.roomY)),W:Math.max(0,...feed.map(f=>-f.x)),E:Math.max(0,...feed.map(f=>f.x+f.pw-s.roomX))});
 const isFed=t=>/P\s*M?CC\b/i.test(t)&&!/IMCC/i.test(t);
 /* Starting set: one transformer for each PMCC / PCC panel and each 6.6 kV incomer (or the first 6.6 kV panel).
    All sizes are placeholders for the user to replace. */
 function suggestTransformers(panels){
  const on=panels.filter(p=>String(p.draw??"Yes").toLowerCase()!=="no"),lv=on.filter(p=>isFed(String(p.type||""))),mv=on.filter(p=>/6\.6\s*kV/i.test(p.type||"")&&!/coupler|vfd|transformer/i.test(p.type)),inc=mv.filter(p=>/incomer/i.test(p.type));
  return [...lv.map(p=>[p,"PMCC / PCC transformer"]),...(inc.length?inc:mv.slice(0,1)).map(p=>[p,"6.6 kV transformer"])].map(([p,rating],i)=>newTransformer(i+1,p.id,rating));
 }
 const newTransformer=(n,feeds="",rating="Transformer")=>({id:"TR-"+String(n).padStart(2,"0"),rating,side:"South",position:"",distance:3000,width:4000,depth:3000,height:3500,feeds,ductWidth:800,ductHeight:600,ductBottom:3500,ductEnd:""});
 /* Plan DXF (AutoCAD R12 ASCII). Floor 3, when it has panels, is drawn above floor 1 at the Y offset below. */
 function buildDxf(s,geom,{openings=[],buses=[],transformers=[]}={}){
  const feed=feeders(s,geom,transformers),ext=extent(s,feed),ahu=ahuBox(s);
  const PC=root.PanelColors,colors=PC.assign(geom.placements.map(p=>p.type),s.categoryColors),layerCol=PC.layerColors(colors);
  const base={WALL:7,CUTOUT:30,TEXT:7,DIMENSION:7,OPENING:4,BUSDuct:6,AHU:3,TRANSFORMER:5};
  const pair=(c,v)=>c+"\n"+v+"\n";
  const line=(x1,y1,x2,y2,l)=>pair(0,"LINE")+pair(8,l)+pair(10,x1)+pair(20,y1)+pair(30,0)+pair(11,x2)+pair(21,y2)+pair(31,0);
  const rect=(x,y,w,h,l)=>line(x,y,x+w,y,l)+line(x+w,y,x+w,y+h,l)+line(x+w,y+h,x,y+h,l)+line(x,y+h,x,y,l);
  const text=(x,y,h,t,l="TEXT")=>pair(0,"TEXT")+pair(8,l)+pair(10,x)+pair(20,y)+pair(30,0)+pair(40,h)+pair(1,String(t).replace(/[\r\n]/g," "));
  const e=[],multi=geom.placements.some(p=>p.floor===3),name=s.projectName||"SUBSTATION";
  for(const floor of multi?[1,3]:[1]){
   const oy=floor===3?s.roomY+5000+ext.N+ext.S:0;
   e.push(rect(0,oy,s.roomX,s.roomY,"WALL"),text(s.roomX/2,oy+s.roomY+ext.N+600,250,name+" - SUBSTATION PLAN"+(multi?" - FLOOR "+floor:"")));
   geom.cutouts.forEach((c,i)=>e.push(rect(0,oy+c,s.roomX,geom.cutW,"CUTOUT"),text(s.roomX/2,oy+c+geom.cutW/2,180,"CUTOUT "+(i+1)+" - "+geom.cutW+" mm","CUTOUT")));
   geom.placements.filter(p=>p.floor===floor).forEach(p=>{const l=PC.layer(p.type);e.push(rect(p.x,oy+p.y,p.w,p.d,l),text(p.x+p.w/2,oy+p.y+p.d/2,Math.max(80,Math.min(150,p.w/6)),p.id+" R"+p.row,l))});
   if(floor===1){ // these have no floor input
    openings.forEach(o=>{const q=+o.position||0,w=+o.width||0,ns=o.wall==="South"||o.wall==="North",at=o.wall==="North"?s.roomY:o.wall==="East"?s.roomX:0;e.push(ns?rect(q,oy+at-100,w,200,"OPENING"):rect(at-100,oy+q,200,w,"OPENING"),text(ns?q:at+200,oy+(ns?at+200:q),150,o.id||"OPENING","OPENING"))});
    buses.forEach(b=>{const w=+b.width||0,d=+b.depth||0;e.push(rect((+b.x||0)-w/2,oy+(+b.y||0)-d/2,w,d,"BUSDuct"),text((+b.x||0)-w/2,oy+(+b.y||0)+d/2+100,150,b.id||"BUS DUCT","BUSDuct"))});
    if(ahu)e.push(rect(ahu.x,oy+ahu.y,ahu.w,ahu.d,"AHU"),text(ahu.x+300,oy+ahu.y+ahu.d/2,200,"AHU - "+s.ahuLevel,"AHU"));
   }
   feed.filter(f=>floor===1||f.floor===floor).forEach(f=>{
    e.push(rect(f.x,oy+f.y,f.pw,f.pd,"TRANSFORMER"),text(f.x+200,oy+f.y+f.pd/2,250,f.id,"TRANSFORMER"));
    if(!f.duct||f.floor!==floor)return;
    const q=f.duct.outline,o=f.opening,at=f.side==="North"?s.roomY:f.side==="East"?s.roomX:0;
    q.forEach((a,i)=>{const b=q[(i+1)%q.length];e.push(line(a[0],oy+a[1],b[0],oy+b[1],"BUSDuct"))});
    e.push(f.ns?rect(o.position,oy+at-100,o.width,200,"OPENING"):rect(at-100,oy+o.position,200,o.width,"OPENING"),text(f.ns?o.position+o.width+100:at+150,oy+(f.ns?at+150:o.position+o.width+100),120,o.id+" "+o.width+"x"+o.height+" BOTTOM +"+o.bottom,"OPENING"));
   });
  }
  [...colors.keys()].forEach((t,i)=>{const x=s.roomX+ext.E+500,y=s.roomY-i*250,l=PC.layer(t);e.push(line(x,y,x+500,y,l),text(x+600,y,120,t,l))});
  const dy=-ext.S-800,dx=-ext.W-800;
  e.push(line(0,dy,s.roomX,dy,"DIMENSION"),line(dx,0,dx,s.roomY,"DIMENSION"),text(s.roomX/2,dy+100,150,"Room X "+s.roomX+" mm","DIMENSION"),text(dx+100,s.roomY/2,150,"Room Y "+s.roomY+" mm","DIMENSION"));
  const layers=[...Object.entries(base),...layerCol];
  return pair(0,"SECTION")+pair(2,"HEADER")+pair(9,"$ACADVER")+pair(1,"AC1009")+pair(0,"ENDSEC")+pair(0,"SECTION")+pair(2,"TABLES")+pair(0,"TABLE")+pair(2,"LAYER")+pair(70,layers.length)
   +layers.map(([l,c])=>pair(0,"LAYER")+pair(2,l)+pair(70,0)+pair(62,c)+pair(6,"CONTINUOUS")).join("")
   +pair(0,"ENDTAB")+pair(0,"ENDSEC")+pair(0,"SECTION")+pair(2,"ENTITIES")+e.join("")+pair(0,"ENDSEC")+pair(0,"EOF");
 }
 root.LayoutRules={place,buildDxf,floorOf,fixedRowOf,fixedXOf,ahuBox,feeders,extent,suggestTransformers,newTransformer,rowFront,heightOf,longGap,LONG_PANEL};
})(globalThis);
