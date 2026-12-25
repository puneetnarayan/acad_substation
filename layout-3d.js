/* 3D layout view and height/clash checks. All model inputs are in mm, as in the rest of the app.
   Openings and bus ducts have no floor input, so they belong to Floor 1, as in the plan. */
(function(root){
 const fmt=v=>Math.round(Number(v)||0).toLocaleString("en-US"),EPS=0.5;
 const isWindow=o=>/window/i.test(o.type||"");
 function ahuBox(s){
  if(s.ahuRequired!=="Yes"||!(s.ahuX>0)||!(s.ahuY>0)||!["North-east","North-west","South-east","South-west"].includes(s.ahuLocation))return null;
  const cl=s.ahuClearance||1000;
  return {x:s.ahuLocation.endsWith("west")?cl:s.roomX-s.ahuX-cl,y:s.ahuLocation.startsWith("South")?cl:s.roomY-s.ahuY-cl,w:s.ahuX,d:s.ahuY};
 }
 const busBox=b=>({x:(+b.x||0)-(+b.width||0)/2,y:(+b.y||0)-(+b.depth||0)/2,w:+b.width||0,d:+b.depth||0,z0:+b.bottom||0,z1:+b.top||0});
 const over=(a,b)=>a.x<b.x+b.w-EPS&&b.x<a.x+a.w-EPS&&a.y<b.y+b.d-EPS&&b.y<a.y+a.d-EPS;
 const overZ=(a,b)=>a.z0<b.z1-EPS&&b.z0<a.z1-EPS;
 /* model: {s, placements:[{id,type,floor,x,y,w,d,h}], openings, buses}. Returns [{msg, ids}] */
 function checkHeights({s,placements,openings,buses}){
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
  const a=ahuBox(s);
  if(a){
   const cellar=s.ahuLevel==="Ground"||(s.ahuLevel==="Floor 2"&&s.floorLevels!=="G + 1"),limit=cellar?s.cellarClear:/^Floor/.test(s.ahuLevel)?clear:Infinity;
   if(s.ahuHeight>limit)add("AHU: height "+fmt(s.ahuHeight)+" mm does not fit under the "+fmt(limit)+" mm ceiling on "+s.ahuLevel+".","AHU");
   const af={"Floor 1":1,"Floor 3":3}[s.ahuLevel];
   if(af){const q={...a,z0:0,z1:s.ahuHeight};
    placements.forEach(p=>{if(p.floor===af&&over(q,p))add("Clash: AHU area and "+p.id+" overlap on Floor "+af+".","AHU",p.id)});
    if(af===1)boxes.forEach(b=>{if(over(q,b)&&overZ(q,b))add("Clash: AHU and "+b.id+" occupy the same space.","AHU",b.id)})}
  }
  return out;
 }

 const LIB="https://cdn.jsdelivr.net/npm/three@0.147.0/";let libs=null;
 const script=u=>new Promise((ok,no)=>{const e=document.createElement("script");e.src=u;e.onload=ok;e.onerror=()=>{e.remove();no(new Error("Could not load "+u))};document.head.appendChild(e)});
 const loadLibs=()=>libs||=(root.THREE?.OrbitControls?Promise.resolve():script(LIB+"build/three.min.js").then(()=>script(LIB+"examples/js/controls/OrbitControls.js"))).catch(e=>{libs=null;throw e});

 /* box: positioned element for the canvas; info, note: text elements inside it. getModel() returns
    the checkHeights model plus {colors:Map, geom, bad:Set of ids, show:{walls,cellar,bus,labels,all,floor}}.
    show.floor (1 or 3) is the floor drawn at level 0; show.all draws the whole building instead. */
 function create(box,info,note,getModel){
  let sc,cam,ctl,ren,world,pick=[],walls=[],sel=null,raf=0,M=null,dirty=true,busy=false,started=false,T;
  const mat=(c,o=1)=>new T.MeshLambertMaterial({color:c,transparent:o<1,opacity:o,depthWrite:o===1});
  // Plan x,y (origin south-west) and elevation z in metres; three.js has y up and north = -z.
  const cube=(x,y,z,w,d,h,m,par=world)=>{const b=new T.Mesh(new T.BoxGeometry(Math.max(w,.001),Math.max(h,.001),Math.max(d,.001)),m);b.position.set(x+w/2,z+h/2,-(y+d/2));par.add(b);return b};
  const lines=(pts,c,o=1)=>{if(!pts.length)return;const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(pts,3));world.add(new T.LineSegments(g,new T.LineBasicMaterial({color:c,transparent:o<1,opacity:o})))};
  const boxEdges=(x,y,w,d,z0,z1)=>{const X=x+w,a=-y,b=-(y+d);return [x,z1,a,X,z1,a,X,z1,a,X,z1,b,X,z1,b,x,z1,b,x,z1,b,x,z1,a,x,z0,a,x,z1,a,X,z0,a,X,z1,a,x,z0,b,x,z1,b,X,z0,b,X,z1,b]};
  function label(t,x,y,z,bg="#14202b"){
   if(!M.show.labels)return;
   const c=document.createElement("canvas"),k=c.getContext("2d"),f="600 34px 'Segoe UI',Arial,sans-serif";k.font=f;c.width=k.measureText(t).width+28;c.height=52;k.font=f;k.fillStyle=bg;k.fillRect(0,0,c.width,52);k.fillStyle="#fff";k.textBaseline="middle";k.fillText(t,14,28);
   const s=new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(c),depthTest:false,sizeAttenuation:false})),u=.0175;s.scale.set(u*c.width/52,u,1);s.center.set(.5,0);s.position.set(x,z,-y);s.renderOrder=9;s.userData.label=1;world.add(s);
  }
  function build(){
   M=getModel();const {s,placements,openings,buses,colors,geom,bad,show}=M,m=v=>(+v||0)/1000;
   if(world){sc.remove(world);world.traverse(n=>{n.geometry?.dispose();n.material?.map?.dispose();n.material?.dispose()})}
   world=new T.Group();sc.add(world);pick=[];walls=[];sel=null;info.hidden=true;
   const L=m(s.roomX),W=m(s.roomY),H=m(s.roomClear),C=m(s.cellarClear),t=Math.max(.02,m(s.slabThickness)),wt=Math.max(.02,m(s.wallThickness)),cw=m(geom.cutW);
   const base=show.all?1:show.floor,g3=s.floorLevels!=="G + 1",f2=H+t,f3=f2+C+t,rf=g3?f3+H+t:H+t;
   const cuts=geom.cutouts.map(m).filter(y=>y<W&&cw>0);
   M.dim={L,W,H,C,t,cw};
   const slab=(z,mt,open)=>{if(!open)return cube(0,0,z-t,L,W,t,mt);let y=0;cuts.forEach(c=>{if(c>y)cube(0,y,z-t,L,c-y,t,mt);y=Math.max(y,Math.min(W,c+cw))});if(y<W)cube(0,y,z-t,L,W-y,t,mt)};
   const wall=(side,z,h,ops,mt)=>{const g=new T.Group();g.userData.side=side;world.add(g);walls.push(g);const len=side==="N"||side==="S"?L:W;
    const seg=(a,b,z0,z1,mm=mt)=>{if(b-a<.005||z1-z0<.005)return;if(side==="S")cube(a,-wt,z+z0,b-a,wt,z1-z0,mm,g);if(side==="N")cube(a,W,z+z0,b-a,wt,z1-z0,mm,g);if(side==="W")cube(-wt,a,z+z0,wt,b-a,z1-z0,mm,g);if(side==="E")cube(L,a,z+z0,wt,b-a,z1-z0,mm,g)};
    let p=0;ops.map(o=>({a:Math.max(0,m(o.position)),b:Math.min(len,m(o.position)+m(o.width)),z0:Math.min(h,isWindow(o)?m(s.sillHeight):0),h:m(o.height),o})).sort((a,b)=>a.a-b.a).forEach(q=>{const a=Math.max(p,q.a);if(q.b<=a)return;const z1=Math.min(h,q.z0+q.h);seg(p,a,0,h);seg(a,q.b,0,q.z0);seg(a,q.b,z1,h);seg(a,q.b,q.z0,z1,mat(bad.has(q.o.id)?"#d22b1f":isWindow(q.o)?"#8ec5e8":"#8a5a2b",.8));p=q.b});seg(p,len,0,h)};
   const conc=mat("#c9cdd0"),side={S:"South",N:"North",E:"East",W:"West"};
   slab(0,conc,true);
   if(show.cellar){cube(-1,-1,-t-C-.15,L+2,W+2,.15,mat("#9aa1a6"));if(show.walls)for(const k in side)wall(k,-t-C,C,[],mat("#d9d3c7"));label((base===3?"Floor 2":"Ground")+": cable cellar, "+fmt(s.cellarClear)+" mm clear",L/2,-1,-t-C*.55,"#41505c")}
   if(show.walls){const wm=mat("#f3f1ec");for(const k in side)wall(k,0,H,base===1?openings.filter(o=>o.wall===side[k]):[],wm)}
   const edge=[],badEdge=[],door=[],runs=[];
   placements.filter(p=>show.all?p.floor===1||g3:p.floor===base).forEach(p=>{const z0=p.floor===base?0:f3,x=m(p.x),y=m(p.y),w=m(p.w),d=m(p.d),z=m(p.h),b=cube(x+.006,y,z0,w-.012,d,z,mat(colors.get(p.type)||"#8fa3b0"));
    b.userData.text=p.id+" · "+p.type+" · floor "+p.floor+", row "+p.row+" · "+fmt(p.w)+" W × "+fmt(p.d)+" D × "+fmt(p.h)+" H mm · at X "+fmt(p.x)+", Y "+fmt(p.y);pick.push(b);
    (bad.has(p.id)?badEdge:edge).push(...boxEdges(x,y,w,d,z0,z0+z));
    const n=Math.max(1,Math.round(w/.8)),f=p.frontDir==="+y"?-(y+d)-.012:-y+.012;
    for(let i=0;i<n;i++){const l=x+w*i/n+.05,r=x+w*(i+1)/n-.05;[[z0+.1,z0+z*.62],[z0+z*.66,z0+z-.08]].forEach(([u,v])=>door.push(l,u,f,r,u,f,r,u,f,r,v,f,r,v,f,l,v,f,l,v,f,l,u,f))}
    const q=runs[runs.length-1];if(q&&q.t===p.type&&q.r===p.row&&q.f===p.floor){q.x0=Math.min(q.x0,x);q.x1=Math.max(q.x1,x+w);q.z=Math.max(q.z,z0+z);q.n++}else runs.push({t:p.type,r:p.row,f:p.floor,x0:x,x1:x+w,y:y+d/2,z:z0+z,n:1})});
   lines(edge,"#101820",.7);lines(door,"#101820",.35);
   // Raise the label of a short run that follows another short run, so that they do not cover each other.
   let lift=0;runs.forEach((r,i)=>{const q=runs[i-1];lift=q&&q.r===r.r&&q.f===r.f&&Math.abs((r.x0+r.x1)-(q.x0+q.x1))/2<L*.12?lift+1.3:0;label(r.t+(r.n>1?" × "+r.n:""),(r.x0+r.x1)/2,r.y,r.z+.5+lift)});
   if(show.bus&&base===1)buses.forEach(b=>{const q=busBox(b),h=m(q.z1-q.z0);if(h<=0||!q.w||!q.d)return;const c=cube(m(q.x),m(q.y),m(q.z0),m(q.w),m(q.d),h,mat("#5b4632"));c.userData.text=(b.id||"Bus duct")+" · "+(b.type||"")+" · "+fmt(q.w)+" × "+fmt(q.d)+" mm · elevation "+fmt(q.z0)+" to "+fmt(q.z1)+" mm";pick.push(c);if(bad.has(b.id))badEdge.push(...boxEdges(m(q.x),m(q.y),m(q.w),m(q.d),m(q.z0),m(q.z1)));label(b.id||"Bus duct",m(b.x),m(b.y),m(q.z1)+.8,"#5b4632")});
   M.dim.top=show.all?rf:H;
   const ab=ahuBox(s),cellarZ=show.cellar?-t-C:null,ahuZ=(show.all?{"Floor 1":0,"Ground":cellarZ,"Roof":rf,"Floor 2":g3?f2:null,"Floor 3":g3?f3:null}:base===3?{"Floor 3":0,"Floor 2":cellarZ}:{"Floor 1":0,"Ground":cellarZ})[s.ahuLevel];
   if(show.all){const gl=mat("#aeb9c2",.38),lv=g3?[f2,f3,rf]:[rf];
    if(g3){slab(f2,gl,false);slab(f3,gl,true);label("Floor 2: cable cellar, "+fmt(s.cellarClear)+" mm clear",0,0,f2+C/2,"#41505c");label("Floor 3",0,0,f3+H/2,"#41505c")}
    slab(rf,gl,false);label("Roof",0,0,rf+.3,"#41505c");lv.forEach(z=>lines(boxEdges(0,0,L,W,0,z),"#41505c"))}
   if(ab&&ahuZ!=null){const h=m(s.ahuHeight),c=cube(m(ab.x),m(ab.y),ahuZ,m(ab.w),m(ab.d),h,mat("#8f80bd"));c.userData.text="AHU · "+s.ahuLevel+" · "+fmt(ab.w)+" × "+fmt(ab.d)+" × "+fmt(s.ahuHeight)+" H mm";pick.push(c);if(bad.has("AHU"))badEdge.push(...boxEdges(m(ab.x),m(ab.y),m(ab.w),m(ab.d),ahuZ,ahuZ+h));label("AHU",m(ab.x+ab.w/2),m(ab.y+ab.d/2),ahuZ+h+.4,"#5d4f8d")}
   if(badEdge.length){const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(badEdge,3));const l=new T.LineSegments(g,new T.LineBasicMaterial({color:"#e00000",depthTest:false}));l.renderOrder=8;world.add(l)}
   draw();
  }
  const draw=()=>{if(raf||!ren)return;raf=requestAnimationFrame(()=>{raf=0;const w=box.clientWidth,h=box.clientHeight;if(!w||!h||!M)return;
   if(ren.domElement.clientWidth!==w||ren.domElement.clientHeight!==h){ren.setSize(w,h);cam.aspect=w/h;cam.updateProjectionMatrix()}
   const c=cam.position,{L,W}=M.dim;walls.forEach(g=>{const s=g.userData.side;g.visible=!(s==="S"&&c.z>0||s==="N"&&c.z<-W||s==="W"&&c.x<0||s==="E"&&c.x>L)});
   world.children.forEach(o=>{if(o.userData.label)o.material.depthTest=c.y<8});ren.render(sc,cam)})};
  function view(name){
   if(!M||!ren)return;const {L,W,H,C,t,top}=M.dim,low=M.show.cellar?-t-C:0;
   cam.aspect=box.clientWidth/Math.max(1,box.clientHeight);cam.updateProjectionMatrix();
   const row=r=>M.placements.filter(p=>p.row===r&&p.floor===(M.show.all?1:M.show.floor)),r1=row(1),r2=row(2);
   const look=(p,q)=>{cam.position.set(...p);ctl.target.set(...q);ctl.update();draw()};
   if(name==="row1"&&r1.length){const x=Math.min(...r1.map(p=>p.x))/1000,y=Math.min(...r1.map(p=>p.y))/1000;return look([x+2,2.6,9-y],[x+18,1.2,-y-1])}
   if(name==="aisle"&&r1.length){const a=Math.max(...r1.map(p=>p.y+p.d))/1000,b=r2.length?Math.min(...r2.map(p=>p.y))/1000:Math.min(W,a+3.75),y=(a+b)/2;return look([.8,1.7,-y],[Math.min(L,30),1.3,-y])}
   if(name==="cellar"&&M.show.cellar)return look([-6,-t-C*.35,14],[L*.32,-t-C*.35,-W/3]);
   // Fit the whole model from a fixed direction.
   const dir=new T.Vector3(...({top:[0,1,.0001],front:[0,.1,1]}[name]||[-.62,.62,.72])).normalize(),mid=new T.Vector3(L/2,(top+low)/2,-W/2),pts=[];
   for(const x of[-1,L+1])for(const y of[low,top])for(const z of[1,-W-1])pts.push(new T.Vector3(x,y,z));
   let a=2,b=2000;for(let pass=0;pass<3;pass++){a=2;b=2000;for(let i=0;i<30;i++){const d=(a+b)/2;cam.position.copy(mid).addScaledVector(dir,d);cam.lookAt(mid);cam.updateMatrixWorld();const ok=pts.every(p=>{const v=p.clone().applyMatrix4(cam.matrixWorldInverse);if(v.z>-.5)return false;v.applyMatrix4(cam.projectionMatrix);return Math.abs(v.x)<.94&&Math.abs(v.y)<.9});ok?b=d:a=d}
    // Recentre on the projected model, then fit again.
    if(pass<2){const q=pts.map(p=>p.clone().project(cam)),c=k=>(Math.min(...q.map(v=>v[k]))+Math.max(...q.map(v=>v[k])))/2,hh=Math.tan(cam.fov*Math.PI/360)*b,e=cam.matrixWorld.elements;mid.addScaledVector(new T.Vector3(e[0],e[1],e[2]),c("x")*hh*cam.aspect).addScaledVector(new T.Vector3(e[4],e[5],e[6]),c("y")*hh)}}
   ctl.maxDistance=Math.max(250,b*3);look(mid.clone().addScaledVector(dir,b).toArray(),mid.toArray());
  }
  function start(){
   T=root.THREE;ren=new T.WebGLRenderer({antialias:true});ren.setPixelRatio(Math.min(devicePixelRatio,2));box.prepend(ren.domElement);ren.domElement.style.cssText="display:block;touch-action:none";
   sc=new T.Scene();sc.background=new T.Color("#dfe5e9");cam=new T.PerspectiveCamera(38,1,.1,2500);ctl=new T.OrbitControls(cam,ren.domElement);ctl.maxPolarAngle=Math.PI*.62;ctl.minDistance=2;ctl.addEventListener("change",draw);
   sc.add(new T.HemisphereLight(0xffffff,0x9aa4ad,.75));const sun=new T.DirectionalLight(0xffffff,.55);sun.position.set(-30,60,45);sc.add(sun);
   let down;const ray=new T.Raycaster(),el=ren.domElement;el.addEventListener("pointerdown",e=>down=[e.clientX,e.clientY]);
   el.addEventListener("pointerup",e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const b=el.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2),cam);
    const o=ray.intersectObjects(pick)[0]?.object;sel?.material.emissive.set(0);sel=o||null;info.hidden=!o;if(o){o.material.emissive.set("#444444");info.textContent=o.userData.text}draw()});
  }
  async function refresh(){
   dirty=true;if(!box.clientWidth||busy)return; // hidden tab: rebuilt when it is opened
   busy=true;
   try{if(!started){note.hidden=false;note.textContent="Loading the 3D view…"}await loadLibs();if(!ren)start();if(box.clientWidth){dirty=false;build();if(!started){started=true;view("overview")}}note.hidden=true}
   catch(e){console.error(e);note.hidden=false;note.textContent=root.THREE?"This browser could not show the 3D view. "+e.message:"The 3D library could not load. Check the internet connection, then open this tab again."}
   busy=false;
  }
  new ResizeObserver(()=>{if(dirty&&box.clientWidth)refresh();else draw()}).observe(box);
  return {refresh,view};
 }
 root.Layout3D={checkHeights,create};
})(globalThis);
