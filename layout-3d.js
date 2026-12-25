/* 3D layout view and height/clash checks. All model inputs are in mm, as in the rest of the app.
   Openings and bus ducts have no floor input, so they belong to Floor 1, as in the plan. */
(function(root){
 const fmt=v=>Math.round(Number(v)||0).toLocaleString("en-US"),EPS=0.5;
 const isWindow=o=>/window/i.test(o.type||"");
 const ahuBox=s=>LayoutRules.ahuBox(s);
 const busBox=b=>({x:(+b.x||0)-(+b.width||0)/2,y:(+b.y||0)-(+b.depth||0)/2,w:+b.width||0,d:+b.depth||0,z0:+b.bottom||0,z1:+b.top||0});
 const over=(a,b)=>a.x<b.x+b.w-EPS&&b.x<a.x+a.w-EPS&&a.y<b.y+b.d-EPS&&b.y<a.y+a.d-EPS;
 const overZ=(a,b)=>a.z0<b.z1-EPS&&b.z0<a.z1-EPS;
 /* model: {s, placements:[{id,type,floor,x,y,w,d,h}], openings, buses}. Returns [{msg, ids}] */
 function checkHeights({s,placements,openings,buses,feed=[]}){
  const out=[],add=(msg,...ids)=>out.push({msg,ids}),clear=s.roomClear,gap=s.minCeilingGap||0,groups=new Map();
  placements.forEach(p=>{if(p.h+gap<=clear)return;const k=p.type+"|"+p.h;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(p)});
  groups.forEach(g=>{const p=g[0],room=clear-p.h,who=p.type+" ("+(g.length>1?g.length+" panels":p.id)+")";
   add(room<0?who+": height "+fmt(p.h)+" mm does not fit under the "+fmt(clear)+" mm ceiling.":who+": only "+fmt(room)+" mm below the ceiling; "+fmt(gap)+" mm required.",...g.map(q=>q.id))});
  const boxes=buses.map(b=>({id:b.id||"Bus duct",...busBox(b)}));
  boxes.forEach((b,i)=>{
   if(b.z1<=b.z0)return; // already reported as an elevation error
   if(b.z1>clear)add(b.id+": top is "+fmt(b.z1-clear)+" mm above the ceiling.",b.id);
   placements.forEach(p=>{const q={...p,z0:0,z1:p.h};if(p.floor===1&&over(b,q)&&overZ(b,q))add("Clash: "+b.id+" cuts "+fmt(p.h-b.z0)+" mm into "+p.id+" (panel height "+fmt(p.h)+" mm, duct bottom "+fmt(b.z0)+" mm).",b.id,p.id)});
   boxes.slice(i+1).forEach(c=>{if(over(b,c)&&overZ(b,c))add("Clash: "+b.id+" and "+c.id+" occupy the same space.",b.id,c.id)});
  });
  openings.forEach(o=>{const top=(isWindow(o)?s.sillHeight:0)+(+o.height||0);if(top>clear)add((o.id||"Opening")+": top at "+fmt(top)+" mm is above the "+fmt(clear)+" mm ceiling.",o.id)});
  const ducts=feed.filter(f=>f.duct).map(f=>({f,id:f.id,boxes:f.duct.boxes.map(b=>({...b,z0:f.duct.z0,z1:f.duct.z1}))}));
  ducts.forEach(({f,id,boxes:mine},i)=>{
   if(f.duct.z1>clear)add(id+" bus duct: top is "+fmt(f.duct.z1-clear)+" mm above the ceiling.",id);
   if(f.duct.z0<f.target.h)add(id+" bus duct: bottom at "+fmt(f.duct.z0)+" mm is below the top of "+f.target.id+" ("+fmt(f.target.h)+" mm).",id);
   const hit=placements.filter(p=>p!==f.target&&p.floor===f.floor&&mine.some(b=>over(b,p)&&b.z0<p.h-EPS));
   if(hit.length)add("Clash: "+id+" bus duct passes through "+hit[0].id+(hit.length>1?" and "+(hit.length-1)+" more panel(s)":"")+". Raise the duct above "+fmt(Math.max(...hit.map(p=>p.h)))+" mm.",id,...hit.map(p=>p.id));
   if(f.floor===1)boxes.forEach(b=>{if(b.z1>b.z0&&mine.some(q=>over(q,b)&&overZ(q,b)))add("Clash: "+id+" bus duct and "+b.id+" occupy the same space.",id,b.id)});
   ducts.slice(i+1).forEach(o=>{if(o.f.floor===f.floor&&mine.some(q=>o.boxes.some(b=>over(q,b)&&overZ(q,b))))add("Clash: "+id+" and "+o.id+" bus ducts occupy the same space.",id,o.id)});
   const h=f.opening;if(h.position<0||h.position+h.width>f.len)add(id+": bus duct opening does not fit on the "+f.side+" wall.",id);
   if(f.floor===1)openings.forEach(o=>{const z=isWindow(o)?s.sillHeight:0,q=+o.position||0;if(o.wall===f.side&&q<h.position+h.width&&h.position<q+(+o.width||0)&&z<h.bottom+h.height&&h.bottom<z+(+o.height||0))add("Clash: "+id+" bus duct opening overlaps "+o.id+" on the "+f.side+" wall.",id,o.id)});
  });
  const a=ahuBox(s);
  if(a){
   const cellar=s.ahuLevel==="Ground"||(s.ahuLevel==="Floor 2"&&s.floorLevels!=="G + 1"),limit=cellar?s.cellarClear:/^Floor/.test(s.ahuLevel)?clear:Infinity;
   if(s.ahuHeight>limit)add("AHU: height "+fmt(s.ahuHeight)+" mm does not fit under the "+fmt(limit)+" mm ceiling on "+s.ahuLevel+".","AHU");
   const af={"Floor 1":1,"Floor 3":3}[s.ahuLevel];
   if(af){const q={...a,z0:0,z1:s.ahuHeight};
    placements.forEach(p=>{if(p.floor===af&&over(q,p))add("Clash: AHU area and "+p.id+" overlap on Floor "+af+".","AHU",p.id)});
    ducts.forEach(d=>{if(d.f.floor===af&&d.boxes.some(b=>over(q,b)&&overZ(q,b)))add("Clash: AHU and "+d.id+" bus duct occupy the same space.","AHU",d.id)});
    if(af===1)boxes.forEach(b=>{if(over(q,b)&&overZ(q,b))add("Clash: AHU and "+b.id+" occupy the same space.","AHU",b.id)})}
  }
  return out;
 }

 const LIB="https://cdn.jsdelivr.net/npm/three@0.147.0/";let libs=null;
 const script=u=>new Promise((ok,no)=>{const e=document.createElement("script");e.src=u;e.onload=ok;e.onerror=()=>{e.remove();no(new Error("Could not load "+u))};document.head.appendChild(e)});
 const loadLibs=()=>libs||=(root.THREE?.MapControls?Promise.resolve():script(LIB+"build/three.min.js").then(()=>script(LIB+"examples/js/controls/OrbitControls.js"))).catch(e=>{libs=null;throw e});

 /* box: positioned element for the view; note: message element inside it; onEdit(kind,id,field) is called when
    a panel, duct, opening or measurement is clicked. getModel() returns
    the checkHeights model plus {colors:Map, geom, bad:Set of ids, show:{walls,cellar,tx,bus,labels,dims,all,floor}}.
    show.floor (1 or 3) is the floor drawn at level 0; show.all draws the whole building instead. */
 function create(box,note,getModel,onEdit){
  const wrap=document.createElement("div"),tags=document.createElement("div");wrap.className="wrap3d";tags.className="tags3d";wrap.append(tags);box.prepend(wrap);const tip=document.createElement("div");tip.className="tip3d";tip.hidden=true;box.append(tip);
  let K3=PanelColors.itemColors(),items=[],pool=new Map(),selKey="",hover=null,sc,cam,ctl,ren,world,pick=[],sel=null,raf=0,M=null,dirty=true,busy=false,started=false,T;
  const mat=(c,o=1)=>new T.MeshLambertMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o===1});
  // Plan x,y (origin south-west) and elevation z in metres; three.js has y up and north = -z.
  const cube=(x,y,z,w,d,h,m,par=world)=>{const b=new T.Mesh(new T.BoxGeometry(Math.max(w,.001),Math.max(h,.001),Math.max(d,.001)),m);b.position.set(x+w/2,z+h/2,-(y+d/2));par.add(b);return b};
  /* Walls: see-through on every side, with their edges drawn. */
  const wallMat=()=>mat(K3.walls,.15),rimOf=(L,W,z,h)=>lines(boxEdges(0,0,L,W,z,z+h),K3.outline,.7);
  /* Base, plinths and floor slabs: see-through light grey, the same from above and below, so without shading. */
  const clear=(o=.3)=>new T.MeshBasicMaterial({color:K3.base,transparent:true,opacity:o,depthWrite:false});
  const lines=(pts,c,o=1)=>{if(!pts.length)return;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pts,3));world.add(new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:o<1,opacity:o})))};
  const boxEdges=(x,y,w,d,z0,z1)=>{const X=x+w,a=-y,b=-(y+d);return [x,z1,a,X,z1,a,X,z1,a,X,z1,b,X,z1,b,x,z1,b,x,z1,b,x,z1,a,x,z0,a,x,z1,a,X,z0,a,X,z1,a,x,z0,b,x,z1,b,X,z0,b,X,z1,b]};
  function label(t,x,y,z,bg=""){if(M.show.labels)items.push({key:"n"+t+x+y+z,text:t,pos:new T.Vector3(x,z,-y),cls:"name",bg,pri:1})}
  function build(){
   M=getModel();K3=PanelColors.itemColors(M.s.itemColors);sc.background=new T.Color(K3.sky);const {s,placements,openings,buses,feed,colors,geom,bad,show}=M,m=v=>(+v||0)/1000;
   if(world){sc.remove(world);world.traverse(n=>{n.geometry?.dispose();n.material?.map?.dispose();n.material?.dispose()})}
   world=new T.Group();sc.add(world);pick=[];sel=hover=null;items=[];
   const L=m(s.roomX),W=m(s.roomY),H=m(s.roomClear),C=m(s.cellarClear),t=Math.max(.02,m(s.slabThickness)),wt=Math.max(.02,m(s.wallThickness)),cw=m(geom.cutW);
   const base=show.all?1:show.floor,g3=s.floorLevels!=="G + 1",f2=H+t,f3=f2+C+t,rf=g3?f3+H+t:H+t;
   const cuts=geom.cutouts.map(m).filter(y=>y<W&&cw>0);
   const ground=-t-C-(base===3?H+t+C+t:0),shown=show.tx?feed.filter(f=>show.all?g3||f.floor===1:base===1||f.floor===3):[],far=LayoutRules.extent(s,shown);
   M.dim={L,W,H,C,t,cw,low:shown.length?ground:show.cellar?-t-C:0,ext:{N:m(far.N),S:m(far.S),E:m(far.E),W:m(far.W)}};
   const slab=(z,mt,open)=>{if(!open)return cube(0,0,z-t,L,W,t,mt);let y=0;cuts.forEach(c=>{if(c>y)cube(0,y,z-t,L,c-y,t,mt);y=Math.max(y,Math.min(W,c+cw))});if(y<W)cube(0,y,z-t,L,W-y,t,mt);
    // The cutouts: a tinted strip with a frame at the edge of the slab, in the colours of the plan.
    const tint=new T.MeshBasicMaterial({color:PanelColors.mix(K3.cutout,"#ffffff",.35),transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide}),rim=new T.MeshBasicMaterial({color:K3.cutout}),e=.05;
    cuts.forEach((c,i)=>{const d=Math.min(cw,W-c);cube(0,c,z-t/2,L,d,.004,tint);[[0,c,L,e],[0,c+d-e,L,e],[0,c,e,d],[L-e,c,e,d]].forEach(q=>cube(q[0],q[1],z-t,q[2],q[3],t+.01,rim));label("Cutout "+(i+1),.3,c+d/2,z+.1,PanelColors.shade(K3.cutout))})};
   const wall=(side,z,h,ops,mt)=>{const g=new T.Group();world.add(g);const len=side==="N"||side==="S"?L:W;
    const seg=(a,b,z0,z1,mm=mt)=>{if(b-a<.005||z1-z0<.005)return;if(side==="S")cube(a,-wt,z+z0,b-a,wt,z1-z0,mm,g);if(side==="N")cube(a,W,z+z0,b-a,wt,z1-z0,mm,g);if(side==="W")cube(-wt,a,z+z0,wt,b-a,z1-z0,mm,g);if(side==="E")cube(L,a,z+z0,wt,b-a,z1-z0,mm,g)};
    // Split the wall at every opening edge, then fill what is left above, below and between the openings.
    const qs=ops.map(o=>{const z0=Math.max(0,Math.min(h,o.hole?m(o.bottom):isWindow(o)?m(s.sillHeight):0));return {a:Math.max(0,m(o.position)),b:Math.min(len,m(o.position)+m(o.width)),z0,z1:Math.min(h,o.hole?m(o.bottom)+m(o.height):z0+m(o.height)),o}}).filter(q=>q.b>q.a&&q.z1>q.z0);
    const xs=[...new Set([0,len,...qs.flatMap(q=>[q.a,q.b])])].sort((a,b)=>a-b);
    xs.slice(1).forEach((b,i)=>{const a=xs[i];let up=0;qs.filter(q=>q.a<b&&q.b>a).sort((q,r)=>q.z0-r.z0).forEach(q=>{seg(a,b,up,q.z0);up=Math.max(up,q.z1)});seg(a,b,up,h)});
    qs.filter(q=>!q.o.hole).forEach(q=>{const n0=g.children.length;seg(q.a,q.b,q.z0,q.z1,mat(bad.has(q.o.id)?K3.issue:isWindow(q.o)?K3.window:K3.door,.5));g.children.slice(n0).forEach(k=>{k.userData.edit=["opening",q.o.id];pick.push(k)})})};
   const conc=clear(.4),side={S:"South",N:"North",E:"East",W:"West"};
   slab(0,conc,true);
   if(show.cellar){cube(-1,-1,-t-C-.15,L+2,W+2,.15,clear());if(show.walls)for(const k in side)wall(k,-t-C,C,[],wallMat());if(show.walls)rimOf(L,W,-t-C,C);label((base===3?"Floor 2":"Ground")+": cable cellar, "+fmt(s.cellarClear)+" mm clear",L/2,-1,-t-C*.55,K3.outline)}
   const holes=(floor,k)=>feed.filter(f=>f.opening&&f.floor===floor&&f.side===side[k]).map(f=>({...f.opening,hole:true}));
   if(show.walls){const wm=wallMat();rimOf(L,W,0,H);if(show.all&&g3){rimOf(L,W,f3,H);for(const k in side){wall(k,f2,C,[],wm);wall(k,f3,H,holes(3,k),wm)}}for(const k in side)wall(k,0,H,[...(base===1?openings.filter(o=>o.wall===side[k]):[]),...holes(base,k)],wm)}
   const trim=show.cellar?boxEdges(-1,-1,L+2,W+2,-t-C-.15,-t-C):[],edge=[],badEdge=[],door=[],runs=[];
   placements.filter(p=>show.all?p.floor===1||g3:p.floor===base).forEach(p=>{const z0=p.floor===base?0:f3,x=m(p.x),y=m(p.y),w=m(p.w),d=m(p.d),z=m(p.h),b=cube(x+.006,y,z0,w-.012,d,z,mat(colors.get(p.type)||"#8fa3b0"));
    b.userData.edit=["panel",p.id];pick.push(b);
    p.box={x,y,w,d,z0,z1:z0+z,f:p.frontDir==="+y"?y+d:y};
    (bad.has(p.id)?badEdge:edge).push(...boxEdges(x,y,w,d,z0,z0+z));
    const n=Math.max(1,Math.round(w/.8)),f=p.frontDir==="+y"?-(y+d)-.012:-y+.012;
    for(let i=0;i<n;i++){const l=x+w*i/n+.05,r=x+w*(i+1)/n-.05;[[z0+.1,z0+z*.62],[z0+z*.66,z0+z-.08]].forEach(([u,v])=>door.push(l,u,f,r,u,f,r,u,f,r,v,f,r,v,f,l,v,f,l,v,f,l,u,f))}
    const q=runs[runs.length-1];if(q&&q.t===p.type&&q.r===p.row&&q.f===p.floor){q.x0=Math.min(q.x0,x);q.x1=Math.max(q.x1,x+w);q.z=Math.max(q.z,z0+z);q.n++}else runs.push({t:p.type,r:p.row,f:p.floor,x0:x,x1:x+w,y:y+d/2,z:z0+z,n:1})});
   lines(edge,"#101820",.7);lines(door,"#101820",.35);
   // Raise the label of a short run that follows another short run, so that they do not cover each other.
   let lift=0;runs.forEach((r,i)=>{const q=runs[i-1];lift=q&&q.r===r.r&&q.f===r.f&&Math.abs((r.x0+r.x1)-(q.x0+q.x1))/2<L*.12?lift+1.3:0;label(r.t+(r.n>1?" × "+r.n:""),(r.x0+r.x1)/2,r.y,r.z+.5+lift)});
   if(show.bus&&base===1)buses.forEach(b=>{const q=busBox(b),h=m(q.z1-q.z0);if(h<=0||!q.w||!q.d)return;const c=cube(m(q.x),m(q.y),m(q.z0),m(q.w),m(q.d),h,mat(K3.duct));c.userData.edit=["bus",b.id];pick.push(c);if(bad.has(b.id))badEdge.push(...boxEdges(m(q.x),m(q.y),m(q.w),m(q.d),m(q.z0),m(q.z1)));label(b.id||"Bus duct",m(b.x),m(b.y),m(q.z1)+.8,PanelColors.shade(K3.duct))});
   shown.forEach(f=>{const id=["tx",f.id],x=m(f.x),y=m(f.y),w=m(f.pw),d=m(f.pd),h=m(f.h),red=bad.has(f.id);if(!w||!d||!h)return;
    const K=f.cell,kx=m(K.x),ky=m(K.y),kw=m(K.w),kd=m(K.d),kh=m(K.h);cube(Math.min(x,kx)-.1,Math.min(y,ky)-.1,ground-.12,Math.max(w,kw)+.2,Math.max(d,kd)+.2,.12,clear());
    const put=(...a)=>{const c=cube(...a);c.userData.edit=id;pick.push(c);return c};
    put(x,y,ground,w,d,h,mat(K3.transformer));f.box={x,y,w,d,z0:ground,z1:ground+h};
    // The cell: see-through walls, open at the top.
    if(kw&&kd&&kh){const wm=mat(K3.cell,.18),t=.1;[[kx,ky,kw,t],[kx,ky+kd-t,kw,t],[kx,ky,t,kd],[kx+kw-t,ky,t,kd]].forEach(q=>cube(q[0],q[1],ground,q[2],q[3],kh,wm));(red?badEdge:trim).push(...boxEdges(kx,ky,kw,kd,ground,ground+kh));f.cellBox={x:kx,y:ky,w:kw,d:kd,z0:ground,z1:ground+kh}}
    (red?badEdge:trim).push(...boxEdges(x,y,w,d,ground,ground+h));
    label(f.id+(f.raw.rating?" · "+f.raw.rating:""),x+w/2,y+d/2,ground+h+.5,PanelColors.shade(K3.transformer));
    if(!f.duct||!show.all&&f.floor!==base)return;
    const q=f.duct,z=f.floor===base?0:f3,r=m(q.w)/2,cu=mat(K3.txduct),X=m(f.cx),Y=m(f.cy);
    // Riser from the transformer, run at duct level, then drop to the panel.
    if(z+m(q.z0)>ground+h)put(X-r,Y-r,ground+h,2*r,2*r,z+m(q.z0)-ground-h,cu);
    q.boxes.forEach(b=>{const e=[m(b.x),m(b.y),m(b.w),m(b.d)];put(e[0],e[1],z+m(q.z0),e[2],e[3],m(q.h),cu);if(red)badEdge.push(...boxEdges(...e,z+m(q.z0),z+m(q.z1)))});
    if(q.drop.z1>q.drop.z0)put(m(q.drop.x),m(q.drop.y),z+m(q.drop.z0),m(q.drop.w),m(q.drop.d),m(q.drop.z1-q.drop.z0),cu)});
   lines(trim,"#101820",.7);
   M.dim.top=show.all?rf:H;
   const ab=ahuBox(s),cellarZ=show.cellar?-t-C:null,ahuZ=(show.all?{"Floor 1":0,"Ground":cellarZ,"Roof":rf,"Floor 2":g3?f2:null,"Floor 3":g3?f3:null}:base===3?{"Floor 3":0,"Floor 2":cellarZ}:{"Floor 1":0,"Ground":cellarZ})[s.ahuLevel];
   if(show.all){const gl=clear(),lv=g3?[f2,f3,rf]:[rf];
    if(g3){slab(f2,gl,false);slab(f3,gl,true);label("Floor 2: cable cellar, "+fmt(s.cellarClear)+" mm clear",0,0,f2+C/2,K3.outline);label("Floor 3",0,0,f3+H/2,K3.outline)}
    slab(rf,gl,false);label("Roof",0,0,rf+.3,K3.outline);lv.forEach(z=>lines(boxEdges(0,0,L,W,0,z),K3.outline))}
   if(ab&&ahuZ!=null){const h=m(s.ahuHeight),c=cube(m(ab.x),m(ab.y),ahuZ,m(ab.w),m(ab.d),h,mat(K3.ahu));c.userData.edit=["room","room","ahuHeight"];pick.push(c);if(bad.has("AHU"))badEdge.push(...boxEdges(m(ab.x),m(ab.y),m(ab.w),m(ab.d),ahuZ,ahuZ+h));label("AHU",m(ab.x+ab.w/2),m(ab.y+ab.d/2),ahuZ+h+.4,PanelColors.shade(K3.ahu))}
   if(badEdge.length){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(badEdge,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({color:K3.issue,depthTest:false}));l.renderOrder=8;world.add(l)}
   if(show.dims)dimensions(m,base,g3);
   items.sort((a,b)=>a.pri-b.pri);mark();draw();
  }
  // Measurements: each shows only while its edge is a readable size on screen, so detail appears as you zoom in.
  function dimensions(m,base,g3){
   const {s,placements}=M,{L,W,H,C,t}=M.dim,seen=placements.filter(p=>p.box),n=v=>String(Math.round(v)),ln=[];
   const tag=(key,text,x,y,z,a,b,min,edit,pri,o={})=>items.push({key,text,pos:new T.Vector3(x,z,-y),seg:[new T.Vector3(a[0],a[2],-a[1]),new T.Vector3(b[0],b[2],-b[1])],min,edit,pri,cls:"dim",occ:true,...o});
   const rule=(x1,y1,z1,x2,y2,z2)=>{const h=Math.abs(x2-x1)>Math.abs(y2-y1)?[0,.3]:[.3,0];ln.push(x1,z1,-y1,x2,z2,-y2,x1-h[0],z1,-(y1-h[1]),x1+h[0],z1,-(y1+h[1]),x2-h[0],z2,-(y2-h[1]),x2+h[0],z2,-(y2+h[1]))};
   const room=(key,text,x1,y1,x2,y2)=>{rule(x1,y1,0,x2,y2,0);tag(key,text,(x1+x2)/2,(y1+y2)/2,0,[x1,y1,0],[x2,y2,0],60,["room","room",key],0,{occ:false})};
   const ds=-1.8-M.dim.ext.S,dw=-1.8-M.dim.ext.W;room("roomX","Room "+n(s.roomX),0,ds,L,ds);room("roomY","Room "+n(s.roomY),dw,0,dw,W);
   tag("roomClear","Clear height "+n(s.roomClear),0,0,H*.7,[0,0,0],[0,0,H],45,["room","room","roomClear"],1,{occ:false});
   if(M.show.cellar)tag("cellarClear","Cellar "+n(s.cellarClear),0,0,-t-C/2,[0,0,-t-C],[0,0,-t],45,["room","room","cellarClear"],1,{occ:false});
   const groups=[];
   seen.forEach((p,i)=>{const b=p.box,top=b.z1,e=f=>["panel",p.id,f],X=b.x+b.w,mid=b.x+b.w/2,wa=[b.x,b.f,top],wb=[X,b.f,top];
    let q=groups[groups.length-1];if(!q||q.p.type!==p.type||q.p.w!==p.w||q.p.row!==p.row||q.p.floor!==p.floor)groups.push(q={p,n:0,x0:b.x,x1:X});
    q.n++;q.x0=Math.min(q.x0,b.x);q.x1=Math.max(q.x1,X);
    const lead=q.n===1;
    tag("w"+p.id,"W "+n(p.w),mid,b.f,top,wa,wb,52,e("width"),3);
    tag("d"+p.id,"D "+n(p.d),b.x,b.y+b.d/2,top,[b.x,b.y,top],[b.x,b.y+b.d,top],lead?42:80,e("depth"),4);
    tag("h"+p.id,"H "+n(p.h),b.x+Math.min(b.w*.25,.35),b.f,b.z0+(top-b.z0)*.5,[b.x,b.f,b.z0],[b.x,b.f,top],lead?48:110,e("height"),4);
    if(p.gapFrom){const o=seen.find(k=>k.id===p.gapFrom&&k.floor===p.floor&&k.row===p.row);if(o){const l=o.box.x<b.x?o.box:b,r=l===b?o.box:b,x1=l.x+l.w,x2=r.x,z=Math.min(top,o.box.z1),big=x2-x1>=.2;
     if(big)rule(x1,b.f,z,x2,b.f,z);
     tag("g"+p.gapFrom,"Gap "+n(p.categoryGap),(x1+x2)/2,b.f,z-(big?0:.45),big?[x1,b.f,z]:wa,big?[x2,b.f,z]:wb,big?11:120,["panel",p.gapFrom,"gap"],2,{cls:"dim gap"})}}
   });
   groups.forEach(q=>{if(q.n<2)return;const b=q.p.box;tag("r"+q.p.id,q.n+" × W "+n(q.p.w),(q.x0+q.x1)/2,b.f,b.z1,[q.x0,b.f,b.z1],[q.x1,b.f,b.z1],80,["panel",q.p.id,"width","all"],3,{occ:false,unless:[new T.Vector3(b.x,b.z1,-b.f),new T.Vector3(b.x+b.w,b.z1,-b.f),52]})});
   // Clear distances between walls and rows, along the west end.
   const rows=[...new Set(seen.map(p=>p.floor))].flatMap(fl=>{const list=seen.filter(p=>p.floor===fl),z=fl===base?0:H+t+C+t,r=[...new Set(list.map(p=>p.row))].map(k=>{const g=list.filter(p=>p.row===k);return [Math.min(...g.map(p=>p.box.y)),Math.max(...g.map(p=>p.box.y+p.box.d))]}).sort((a,b)=>a[0]-b[0]);let y=0;return [...r,[W,W]].map(([a,b],i)=>{const o=[fl,i,y,a,z,i===0||i===r.length?"Wall to row ":"Aisle "];y=b;return o})});
   rows.forEach(([fl,i,a,b,z,name])=>{if(b-a<.05)return;const x=Math.min(1,L/20);rule(x,a,z,x,b,z);tag("a"+fl+"-"+i,name+n((b-a)*1000),x,(a+b)/2,z,[x,a,z],[x,b,z],34,["room","room","roomY"],2)});
   if(M.show.bus&&(base===1))M.buses.forEach(b=>{const q=busBox(b);if(q.z1<=q.z0)return;const x=m(b.x),y=m(q.y);tag("b"+b.id,"Bottom "+n(q.z0),x,y,m(q.z0),[m(q.x),y,m(q.z0)],[m(q.x+q.w),y,m(q.z0)],45,["bus",b.id,"bottom"],3)});
   if(M.show.tx)M.feed.forEach(f=>{const b=f.box;if(!b)return;const e=k=>["tx",f.id,k],X=b.x+b.w,Y=b.y+b.d,z=b.z1,wx=f.ns;
    tag("tw"+f.id,(wx?"W ":"D ")+n(f.pw),b.x+b.w/2,b.y,z,[b.x,b.y,z],[X,b.y,z],34,e(wx?"width":"depth"),3);
    tag("td"+f.id,(wx?"D ":"W ")+n(f.pd),b.x,b.y+b.d/2,z,[b.x,b.y,z],[b.x,Y,z],34,e(wx?"depth":"width"),4);
    tag("th"+f.id,"H "+n(f.h),b.x,b.y,b.z0+(z-b.z0)/2,[b.x,b.y,b.z0],[b.x,b.y,z],34,e("height"),4);
    const q=f.cellBox;if(q){tag("cw"+f.id,"Cell "+(wx?"W ":"D ")+n(f.cell.w),q.x+q.w/2,q.y,q.z1,[q.x,q.y,q.z1],[q.x+q.w,q.y,q.z1],34,e(wx?"cellWidth":"cellDepth"),4);tag("cd"+f.id,"Cell "+(wx?"D ":"W ")+n(f.cell.d),q.x,q.y+q.d/2,q.z1,[q.x,q.y,q.z1],[q.x,q.y+q.d,q.z1],34,e(wx?"cellDepth":"cellWidth"),4);tag("ch"+f.id,"Cell H "+n(f.ch),q.x,q.y,(q.z0+q.z1)/2,[q.x,q.y,q.z0],[q.x,q.y,q.z1],34,e("cellHeight"),4)}
    if(f.opening&&(f.floor===base||M.show.all)){const o=f.opening,zz=(f.floor===base?0:H+t+C+t)+m(o.bottom),a=m(o.position),c=m(o.position+o.width),at=f.side==="North"?W:f.side==="East"?L:0;
     tag("to"+f.id,"Opening "+n(o.width)+" × "+n(o.height),f.ns?(a+c)/2:at,f.ns?at:(a+c)/2,zz,f.ns?[a,at,zz]:[at,a,zz],f.ns?[c,at,zz]:[at,c,zz],26,e("ductWidth"),2)}});
   lines(ln,K3.measure,.8);
  }
  // Text tags are HTML so that they stay sharp and can be clicked. Higher-priority tags win where they would overlap.
  function placeTags(w,h){
   const used=[],keep=new Set(),v=new T.Vector3(),px=p=>{v.copy(p).project(cam);return v.z>1||v.z<-1?null:[(v.x+1)*w/2,(1-v.y)*h/2]},len=(a,b)=>{const p=px(a),q=px(b);return p&&q?Math.hypot(p[0]-q[0],p[1]-q[1]):0};
   const near=new T.Raycaster(),low=cam.position.y<8,solid=pick.filter(o=>o.parent===world);let n=0;
   for(const it of items){
    if(n>110)break;
    if(it.seg&&len(...it.seg)<it.min||it.unless&&len(it.unless[0],it.unless[1])>=it.unless[2])continue;
    const p=px(it.pos);if(!p||p[0]<4||p[0]>w-4||p[1]<10||p[1]>h-4)continue;
    const tw=(it.tw||=it.text.length*6.7+12)/2,b=[p[0]-tw,p[1]-(it.cls==="name"?22:10),p[0]+tw,p[1]+(it.cls==="name"?0:10)];
    if(used.some(u=>b[0]<u[2]+2&&b[2]>u[0]-2&&b[1]<u[3]+2&&b[3]>u[1]-2))continue;
    if(it.occ||low&&it.cls==="name"){const d=it.pos.clone().sub(cam.position),r=d.length();near.set(cam.position,d.normalize());near.far=r-.12;if(near.intersectObjects(solid,false).length)continue}
    used.push(b);keep.add(it.key);n++;
    let el=pool.get(it.key);if(!el){el=document.createElement(it.edit?"button":"span");if(it.edit)el.type="button";pool.set(it.key,el);tags.append(el)}
    if(el._it!==it){el._it=it;el.className="tag3d "+it.cls;el.textContent=it.text;el.style.background=it.bg||"";if(it.edit)el.title="Click to edit (mm)"}
    el.style.transform="translate("+Math.round(b[0])+"px,"+Math.round(b[1])+"px)";el.style.width=Math.round(tw*2)+"px";
   }
   pool.forEach((el,k)=>{if(!keep.has(k)){el.remove();pool.delete(k)}});
  }
  const mark=()=>pick.forEach(o=>{const on=selKey&&o.userData.edit.slice(0,2).join("|")===selKey;o.material.emissive.set(on?"#4a4a4a":o===hover?"#262626":0)});
  function edit(e){selKey=e?e.slice(0,2).join("|"):"";mark();draw();onEdit(...(e||[]))}
  // The name of the item under the mouse, beside the cursor.
  let point=null;
  function showTip(id,e){
   const [kind,name]=id||[],p=kind==="panel"&&M.placements.find(p=>p.id===name),f=kind==="tx"&&M.feed.find(f=>f.id===name),q=kind==="bus"?M.buses.find(b=>b.id===name):kind==="opening"&&M.openings.find(o=>o.id===name);tip.hidden=!(p||f||q);if(tip.hidden)return;
   const more=p?[p.type,p.raw?.service,fmt(p.w)+" x "+fmt(p.d)+" x "+fmt(p.h)+" mm"]:f?[f.raw.rating||"Transformer",f.target?"Bus duct to "+f.target.id:""]:[q.type,q.service||q.wall&&q.wall+" wall"];
   tip.replaceChildren(...[name||"No ID",...more.filter(Boolean)].map((t,i)=>{const l=document.createElement(i?"span":"b");l.textContent=t;return l}));
   const b=box.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;tip.style.left=(x+16+tip.offsetWidth>b.width?Math.max(4,x-tip.offsetWidth-10):x+16)+"px";tip.style.top=(y+18+tip.offsetHeight>b.height?y-tip.offsetHeight-10:y+18)+"px";
  }
  // Zoom about a screen point, as in online maps: whatever is under the cursor stays under it.
  function zoomAt(f,cx,cy){
   if(!ren)return;const b=wrap.getBoundingClientRect(),r=new T.Raycaster();r.setFromCamera(new T.Vector2(cx==null?0:(cx-b.left)/b.width*2-1,cy==null?0:1-(cy-b.top)/b.height*2),cam);
   const dist=cam.position.distanceTo(ctl.target),hit=r.intersectObjects(pick,false)[0]?.point,g=new T.Vector3(),p=hit||(r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),g)&&g.distanceTo(cam.position)<dist*4?g:r.ray.at(dist,g));
   if(f<1&&cam.position.distanceTo(p)*f<1.2||f>1&&dist*f>ctl.maxDistance)return;
   cam.position.sub(p).multiplyScalar(f).add(p);ctl.target.sub(p).multiplyScalar(f).add(p);
   // Keep a usable pivot when moving in close.
   const d=cam.position.distanceTo(ctl.target);if(d<ctl.minDistance)ctl.target.sub(cam.position).setLength(ctl.minDistance).add(cam.position);
   ctl.update();draw();
  }
  /* The direction of the view. turn: degrees clockwise from looking north; tilt: 90 looks straight down, 0 is level, below 0 looks up. */
  const LOW=90-180*.62,angles=()=>{const q=new T.Spherical().setFromVector3(cam.position.clone().sub(ctl.target));return {turn:((q.theta*180/Math.PI)%360+360)%360,tilt:90-q.phi*180/Math.PI}};
  let glide=0,mode="move",onTurn=null;
  const setMode=()=>{if(!ctl)return;const r=mode==="rotate";ctl.mouseButtons={LEFT:r?T.MOUSE.ROTATE:T.MOUSE.PAN,MIDDLE:T.MOUSE.DOLLY,RIGHT:r?T.MOUSE.PAN:T.MOUSE.ROTATE};ctl.touches={ONE:r?T.TOUCH.ROTATE:T.TOUCH.PAN,TWO:T.TOUCH.DOLLY_ROTATE};wrap.classList.toggle("rotating",r)};
  function aim(turn,tilt){
   if(!ren)return;const r=cam.position.distanceTo(ctl.target),q=new T.Spherical(r,Math.max(.0001,(90-Math.max(LOW,Math.min(90,tilt)))*Math.PI/180),turn*Math.PI/180);cam.position.setFromSpherical(q).add(ctl.target);ctl.update();draw();
  }
  // Turn there in a quarter of a second, the shorter way round.
  function aimTo(turn,tilt){
   if(!ren)return;cancelAnimationFrame(glide);const a=angles(),d=((turn-a.turn)%360+540)%360-180,t0=performance.now();if(matchMedia("(prefers-reduced-motion: reduce)").matches)return aim(turn,tilt);
   const step=t=>{const k=Math.max(0,Math.min(1,(t-t0)/250)),e=k*(2-k);aim(a.turn+d*e,a.tilt+(tilt-a.tilt)*e);if(k<1)glide=requestAnimationFrame(step)};glide=requestAnimationFrame(step);
  }
  const draw=()=>{if(raf||!ren)return;raf=requestAnimationFrame(()=>{raf=0;const w=box.clientWidth,h=box.clientHeight;if(!w||!h||!M)return;
   if(ren.domElement.clientWidth!==w||ren.domElement.clientHeight!==h){ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
   ren.render(sc,cam);placeTags(w,h);onTurn?.(angles())})};
  function view(name){
   cancelAnimationFrame(glide);
   if(!M||!ren)return;const {L,W,H,C,t,top}=M.dim,low=M.dim.low,ext=M.dim.ext;
   cam.aspect=box.clientWidth/Math.max(1,box.clientHeight);cam.updateProjectionMatrix();
   const row=r=>M.placements.filter(p=>p.row===r&&p.floor===(M.show.all?1:M.show.floor)),r1=row(1),r2=row(2);
   const look=(p,q)=>{cam.position.set(...p);ctl.target.set(...q);ctl.update();draw()};
   if(name==="row1"&&r1.length){const x=Math.min(...r1.map(p=>p.x))/1000,y=Math.min(...r1.map(p=>p.y))/1000;return look([x+2,2.6,9-y],[x+18,1.2,-y-1])}
   if(name==="aisle"&&r1.length){const a=Math.max(...r1.map(p=>p.y+p.d))/1000,b=r2.length?Math.min(...r2.map(p=>p.y))/1000:Math.min(W,a+3.75),y=(a+b)/2;return look([.8,1.7,-y],[Math.min(L,30),1.3,-y])}
   if(name==="cellar"&&M.show.cellar)return look([-6,-t-C*.35,14],[L*.32,-t-C*.35,-W/3]);
   // Fit the whole model from a fixed direction.
   const dir=new T.Vector3(...({top:[0,1,.0001],front:[0,.1,1]}[name]||[-.62,.62,.72])).normalize(),mid=new T.Vector3((L+ext.E-ext.W)/2,(top+low)/2,-(W+ext.N-ext.S)/2),pts=[];
   for(const x of[-1-ext.W,L+1+ext.E])for(const y of[low,top])for(const z of[1+ext.S,-W-1-ext.N])pts.push(new T.Vector3(x,y,z));
   let a=2,b=2000;for(let pass=0;pass<3;pass++){a=2;b=2000;for(let i=0;i<30;i++){const d=(a+b)/2;cam.position.copy(mid).addScaledVector(dir,d);cam.lookAt(mid);cam.updateMatrixWorld();const ok=pts.every(p=>{const v=p.clone().applyMatrix4(cam.matrixWorldInverse);if(v.z>-.5)return false;v.applyMatrix4(cam.projectionMatrix);return Math.abs(v.x)<.94&&Math.abs(v.y)<.9});ok?b=d:a=d}
    // Recentre on the projected model, then fit again.
    if(pass<2){const q=pts.map(p=>p.clone().project(cam)),c=k=>(Math.min(...q.map(v=>v[k]))+Math.max(...q.map(v=>v[k])))/2,hh=Math.tan(cam.fov*Math.PI/360)*b,e=cam.matrixWorld.elements;mid.addScaledVector(new T.Vector3(e[0],e[1],e[2]),c("x")*hh*cam.aspect).addScaledVector(new T.Vector3(e[4],e[5],e[6]),c("y")*hh)}}
   ctl.maxDistance=Math.max(250,b*3);look(mid.clone().addScaledVector(dir,b).toArray(),mid.toArray());
  }
  function start(){
   T=root.THREE;ren=new T.WebGLRenderer({antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));wrap.prepend(ren.domElement);ren.domElement.style.cssText="display:block;touch-action:none";
   sc=new T.Scene();cam=new T.PerspectiveCamera(38,1,.1,2500);ctl=new T.MapControls(cam,wrap);wrap.style.touchAction="none";ctl.maxPolarAngle=Math.PI*.62;ctl.minDistance=1.5;ctl.addEventListener("change",draw);setMode();wrap.addEventListener("pointerdown",()=>cancelAnimationFrame(glide));
   sc.add(new T.HemisphereLight(0xffffff,0x9aa4ad,.75));const sun=new T.DirectionalLight(0xffffff,.55);sun.position.set(-30,60,45);sc.add(sun);
   const ray=new T.Raycaster(),at=e=>{const b=wrap.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);return ray.intersectObjects(pick.filter(o=>o.parent.visible),false)[0]?.object};
   let down;wrap.addEventListener("pointerdown",e=>{tip.hidden=true;down=e.button?null:{x:e.clientX,y:e.clientY,tag:e.target.closest(".tag3d")?._it?.edit}});
   wrap.addEventListener("pointerup",e=>{const d=down;down=null;if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return;const b=box.getBoundingClientRect();point=[e.clientX-b.left,e.clientY-b.top];edit(d.tag||at(e)?.userData.edit)});
   tags.addEventListener("click",e=>{const it=e.target.closest(".tag3d")?._it;if(it?.edit&&e.detail===0)edit(it.edit)}); // keyboard
   wrap.addEventListener("pointermove",e=>{if(e.buttons||e.pointerType==="touch")return;const o=e.target.closest(".tag3d")?null:at(e);wrap.style.cursor=o?"pointer":"";if(o!==hover){hover=o;mark();draw()}
    const id=o?.userData.edit||e.target.closest(".tag3d")?._it?.edit;showTip(id,e)});
   wrap.addEventListener("pointerleave",()=>{tip.hidden=true;if(hover){hover=null;mark();draw()}});
   wrap.addEventListener("wheel",e=>{e.preventDefault();e.stopImmediatePropagation();const d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1);zoomAt(Math.exp(Math.max(-240,Math.min(240,d))*.0016),e.clientX,e.clientY)},{capture:true,passive:false});
   wrap.addEventListener("dblclick",e=>zoomAt(.5,e.clientX,e.clientY));
  }
  async function refresh(){
   dirty=true;if(!box.clientWidth||busy)return; // hidden tab: rebuilt when it is opened
   busy=true;
   try{if(!started){note.hidden=false;note.textContent="Loading the 3D view…"}await loadLibs();if(!ren)start();if(box.clientWidth){dirty=false;build();if(!started){started=true;view("overview")}}note.hidden=true}
   catch(e){console.error(e);note.hidden=false;note.textContent=root.THREE?"This browser could not show the 3D view. "+e.message:"The 3D library could not load. Check the internet connection, then open this tab again."}
   busy=false;
  }
  new ResizeObserver(()=>{if(dirty&&box.clientWidth)refresh();else draw()}).observe(box);
  return {refresh,view,zoom:zoomAt,point:()=>point,select:(k,id)=>{selKey=k+"|"+id;mark();draw()},angles:()=>ren?angles():null,aim,aimTo,drag:m=>{mode=m;setMode()},set onTurn(f){onTurn=f},clear:()=>{selKey="";mark();draw()}};
 }
 /* The rotate control. Drag the ring to turn, drag the building to turn and tilt, move the slider to tilt. Shift gives steps of 15 degrees. */
 function turnDial(box,v){
  box.innerHTML='<div class="dialrow"><svg class="dial" viewBox="-62 -62 124 124" role="slider" tabindex="0" aria-label="Rotate the view" aria-valuemin="0" aria-valuemax="359"><title>Drag the ring to turn. Drag the building to turn and tilt. Double-click to face north</title><circle class="ring" r="50"/><g class="rose"></g><path class="here" d="M-4.500 -61.500h9l-4.500 6z"/><circle class="hub" r="37"/><g class="house"></g></svg><label class="tilt" title="Tilt: up looks from above, down looks from the side"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v11M8 10.500l4 4 4-4M4 20h16"/></svg><input type="range" min="-20" max="90" step="1" aria-label="Tilt"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h11M10.500 8l4 4-4 4M20 4v16"/></svg></label></div><output></output>';
  const svg=box.querySelector(".dial"),rose=svg.querySelector(".rose"),house=svg.querySelector(".house"),tilt=box.querySelector("input"),out=box.querySelector("output"),SIDES=[["N",0,180,"north"],["E",90,90,"east"],["S",180,0,"south"],["W",270,270,"west"]];
  rose.innerHTML=Array.from({length:24},(_,i)=>i%6?'<path d="M0 -'+(i%3?47:45)+'V-52" transform="rotate('+i*15+')"/>':"").join("")+SIDES.map(([t,a,to,name])=>'<g class="side'+(t==="N"?" north":"")+'" data-to="'+to+'"><title>See the '+name+' side</title><circle r="8"/><text>'+t+'</text></g>').join("");
  let now={turn:0,tilt:45},press=null;const rad=Math.PI/180,near=a=>((a+180)%360+360)%360-180;
  v.onTurn=a=>{
   now=a;rose.setAttribute("transform","rotate("+a.turn+")");rose.querySelectorAll(".side").forEach((g,i)=>g.setAttribute("transform","rotate("+SIDES[i][1]+") translate(0 -46) rotate("+(-SIDES[i][1]-a.turn)+")"));
   // The small building shows which way the model faces: x east, y north, z up.
   const c=Math.cos(a.turn*rad),s=Math.sin(a.turn*rad),u=Math.sin(a.tilt*rad),k=Math.cos(a.tilt*rad),p=(x,y,z)=>[x*c+y*s,-(z*k+(-x*s+y*c)*u)],X=17,Y=12,Z=9,pt=l=>l.map(q=>p(...q).map(n=>n.toFixed(1)).join()).join(" ");
   const faces=[["top",u,[[-X,-Y,Z],[X,-Y,Z],[X,Y,Z],[-X,Y,Z]]],["base",-u,[[-X,-Y,-Z],[X,-Y,-Z],[X,Y,-Z],[-X,Y,-Z]]],["s",c*k,[[-X,-Y,-Z],[X,-Y,-Z],[X,-Y,Z],[-X,-Y,Z]],[[-4,-Y,-Z],[4,-Y,-Z],[4,-Y,4],[-4,-Y,4]]],["n",-c*k,[[-X,Y,-Z],[X,Y,-Z],[X,Y,Z],[-X,Y,Z]]],["e",s*k,[[X,-Y,-Z],[X,Y,-Z],[X,Y,Z],[X,-Y,Z]]],["w",-s*k,[[-X,-Y,-Z],[-X,Y,-Z],[-X,Y,Z],[-X,-Y,Z]]]];
   house.innerHTML=faces.filter(f=>f[1]>.001).map(f=>'<polygon class="f-'+f[0]+'" points="'+pt(f[2])+'"/>'+(f[3]?'<polygon class="door" points="'+pt(f[3])+'"/>':"")).join("");
   const t=Math.round(a.turn)%360,l=Math.round(a.tilt);if(document.activeElement!==tilt||!press)tilt.value=l;out.textContent="Turn "+t+"° · Tilt "+l+"°";svg.setAttribute("aria-valuenow",t);svg.setAttribute("aria-valuetext","Turn "+t+" degrees, tilt "+l+" degrees");
  };
  const at=e=>{const b=svg.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)*124/b.width,y=(e.clientY-b.top-b.height/2)*124/b.height;return {x,y,r:Math.hypot(x,y),a:Math.atan2(x,-y)/rad}},snap=(n,e)=>e.shiftKey?Math.round(n/15)*15:n;
  svg.addEventListener("pointerdown",e=>{if(e.button||!v.angles())return;const q=at(e);if(q.r>62)return;press={...q,last:q.a,turn:now.turn,tilt:now.tilt,ring:q.r>37,side:e.target.closest(".side"),moved:false,cx:e.clientX,cy:e.clientY};svg.setPointerCapture(e.pointerId);svg.classList.add("on")});
  svg.addEventListener("pointermove",e=>{if(!press)return;if(!press.moved&&Math.hypot(e.clientX-press.cx,e.clientY-press.cy)<3)return;press.moved=true;const q=at(e);
   if(press.ring){press.turn+=near(q.a-press.last);press.last=q.a;v.aim(snap(press.turn,e),now.tilt)}else v.aim(snap(press.turn-(q.x-press.x)*1.500,e),snap(press.tilt+(q.y-press.y)*1.500,e))});
  const end=e=>{const d=press;press=null;svg.classList.remove("on");if(e.type==="pointerup"&&d&&!d.moved&&d.side)v.aimTo(+d.side.dataset.to,now.tilt>75?35:now.tilt)};svg.addEventListener("pointerup",end);svg.addEventListener("pointercancel",end);
  svg.addEventListener("dblclick",e=>{if(!e.target.closest(".side"))v.aimTo(0,now.tilt)});
  svg.addEventListener("keydown",e=>{const n=e.shiftKey?15:5,d={ArrowLeft:[-n,0],ArrowRight:[n,0],ArrowUp:[0,n],ArrowDown:[0,-n]}[e.key];if(e.key==="Home"){e.preventDefault();v.aimTo(0,now.tilt)}else if(d){e.preventDefault();v.aim(now.turn+d[0],now.tilt+d[1])}});
  tilt.addEventListener("input",()=>v.aim(now.turn,+tilt.value));
 }
 root.Layout3D={isWindow,checkHeights,create,turnDial};
})(globalThis);
