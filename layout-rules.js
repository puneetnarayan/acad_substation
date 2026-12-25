/* Panel placement and DXF drawing, shared by index.html and scripts/generate-layout.mjs so that the
   app and the GitHub build always give the same layout. Loaded as a plain script after
   panel-colors.js; defines globalThis.LayoutRules. All dimensions in mm. */
(function(root){
 const LONG_PANEL=1900,CUT_START=2000;
 const floorOf=p=>Number(p.floor)===3?3:1;
 const fixedRowOf=p=>{const n=Math.floor(Number(p.fixedRow));return n>=1?n:0};
 const rowFront=(s,floor,row)=>{const v=root.PanelColors.parseMap(s.rowFronts)[floor+"-"+row];return v==="+y"||v==="-y"?v:s.front==="+y"?"+y":"-y"};
 const longGap=s=>{const v=Number(s.longPanelGap??1000);return Number.isFinite(v)&&v>=0?v:1000};
 const heightOf=(p,s)=>+p.height||+root.PanelColors.parseMap(s.categoryHeights)[root.PanelColors.typeName(p.type)]||+s.defaultHeight||2200;
 /* panels: {id,type,category,order,width,depth,height,gap,front,rear,floor,fixedRow,draw}. A panel with a fixedRow stays in
    that row; the others fill the rows from row 1, leaving room for the fixed ones. Order decides the position in a row. */
 function place(panels,s){
  const count=Math.max(1,Math.min(12,Number(s.panelRows)||4)),cutN=Math.max(0,Number(s.cutoutCount)||0),cutW=Math.max(0,Number(s.cutoutWidth)||0);
  const lane=(s.roomY-CUT_START-cutN*cutW)/count,startX=Math.max(0,Number(s.startX)||0),placements=[];
  const active=panels.filter(p=>String(p.draw??"Yes").toLowerCase()!=="no").sort((a,b)=>(+a.order||0)-(+b.order||0));
  // Positions along one row, in lineup order, starting from the end wall.
  const line=list=>{let cursor=startX,prev=null;return list.map(p=>{
   const cat=String(p.category||p.type||"Other"),w=Math.max(0,+p.width||0);let gap=0,gapMin=0;
   if(prev){const lg=w>LONG_PANEL||prev.w>LONG_PANEL?longGap(s):0;gapMin=cat!==prev.cat?Math.max(1000,+s.categoryGap||1000,lg):lg;
    gap=Math.max(prev.gap,gapMin);} // "Gap after" of the previous panel, unless a rule needs more
   const o={p,w,x:cursor+gap,gap,gapMin,from:prev?prev.id:""};cursor=o.x+w;prev={cat,w,id:p.id,gap:Number.isFinite(+p.gap)?+p.gap:0};return o})};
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
 /* Plan DXF (AutoCAD R12 ASCII). Floor 3, when it has panels, is drawn above floor 1 at the Y offset below. */
 function buildDxf(s,geom){
  const PC=root.PanelColors,colors=PC.assign(geom.placements.map(p=>p.type),s.categoryColors),layerCol=PC.layerColors(colors);
  const base={WALL:7,CUTOUT:30,TEXT:7,DIMENSION:7,OPENING:4,BUSDuct:6,AHU:3};
  const pair=(c,v)=>c+"\n"+v+"\n";
  const line=(x1,y1,x2,y2,l)=>pair(0,"LINE")+pair(8,l)+pair(10,x1)+pair(20,y1)+pair(30,0)+pair(11,x2)+pair(21,y2)+pair(31,0);
  const rect=(x,y,w,h,l)=>line(x,y,x+w,y,l)+line(x+w,y,x+w,y+h,l)+line(x+w,y+h,x,y+h,l)+line(x,y+h,x,y,l);
  const text=(x,y,h,t,l="TEXT")=>pair(0,"TEXT")+pair(8,l)+pair(10,x)+pair(20,y)+pair(30,0)+pair(40,h)+pair(1,String(t).replace(/[\r\n]/g," "));
  const e=[],multi=geom.placements.some(p=>p.floor===3),name=s.projectName||"SUBSTATION";
  for(const floor of multi?[1,3]:[1]){
   const oy=floor===3?s.roomY+5000:0;
   e.push(rect(0,oy,s.roomX,s.roomY,"WALL"),text(s.roomX/2,oy+s.roomY+600,250,name+" - SUBSTATION PLAN"+(multi?" - FLOOR "+floor:"")));
   geom.cutouts.forEach((c,i)=>e.push(rect(0,oy+c,s.roomX,geom.cutW,"CUTOUT"),text(s.roomX/2,oy+c+geom.cutW/2,180,"CUTOUT "+(i+1)+" - "+geom.cutW+" mm","CUTOUT")));
   geom.placements.filter(p=>p.floor===floor).forEach(p=>{const l=PC.layer(p.type);e.push(rect(p.x,oy+p.y,p.w,p.d,l),text(p.x+p.w/2,oy+p.y+p.d/2,Math.max(80,Math.min(150,p.w/6)),p.id+" R"+p.row,l))});
  }
  [...colors.keys()].forEach((t,i)=>{const x=s.roomX+500,y=s.roomY-i*250,l=PC.layer(t);e.push(line(x,y,x+500,y,l),text(x+600,y,120,t,l))});
  e.push(line(0,-800,s.roomX,-800,"DIMENSION"),line(-800,0,-800,s.roomY,"DIMENSION"),text(s.roomX/2,-700,150,"Room X "+s.roomX+" mm","DIMENSION"),text(-700,s.roomY/2,150,"Room Y "+s.roomY+" mm","DIMENSION"));
  const layers=[...Object.entries(base),...layerCol];
  return pair(0,"SECTION")+pair(2,"HEADER")+pair(9,"$ACADVER")+pair(1,"AC1009")+pair(0,"ENDSEC")+pair(0,"SECTION")+pair(2,"TABLES")+pair(0,"TABLE")+pair(2,"LAYER")+pair(70,layers.length)
   +layers.map(([l,c])=>pair(0,"LAYER")+pair(2,l)+pair(70,0)+pair(62,c)+pair(6,"CONTINUOUS")).join("")
   +pair(0,"ENDTAB")+pair(0,"ENDSEC")+pair(0,"SECTION")+pair(2,"ENTITIES")+e.join("")+pair(0,"ENDSEC")+pair(0,"EOF");
 }
 root.LayoutRules={place,buildDxf,floorOf,fixedRowOf,rowFront,heightOf,longGap,LONG_PANEL};
})(globalThis);
