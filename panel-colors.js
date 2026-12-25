/* Single source for the colours of panel categories and of every other item: used by the plan, 3D view, PDF and DXF in the app,
   and by scripts/generate-layout.mjs. Loaded as a plain script; defines globalThis.PanelColors. */
(function(root){
 const KNOWN=[
  // category, colour, DXF layer
  ["33 kV Switchboard","#b0306a","CAT_33KV"],["6.6 kV Switchboard","#2f6fd0","CAT_66KV"],["6.6 kV Incomer","#16b1c9","CAT_66IN"],
  ["6.6 kV Bus Coupler","#d8332a","CAT_66BC"],["PMCC","#7a4fc9","CAT_PMCC"],["LV VFD 3600","#1f9a5f","CAT_LV36"],
  ["MV VFD","#f08a1d","CAT_MV"],["IMCC","#f0a0cc","CAT_IMCC"],["LV VFD 1500","#dccb25","CAT_LV15"]];
 // For categories that are not in the list above, in order of first appearance.
 const EXTRA=["#8c5a2b","#5f7d1f","#8fa3b0","#12427a","#e8a58c","#9bd36a","#5a1f4d","#0f766e","#b9a3e3","#7a2417"];
 /* Every other item that is drawn: key, group, name, colour, where it is used. The Config page lists them all.
    For a new kind of item, add a line here and draw it with itemColors(settings.itemColors).key. */
 const ITEMS=[
  ["walls","Building","Walls","#e9e4d8","3D"],["outline","Building","Room outline and wall edges","#34485c","Plan, 3D, PDF, DXF"],["base","Building","Building base, slabs and plinths","#dfe4e8","3D"],
  ["cutout","Building","Cutouts","#c2701c","Plan, 3D, PDF, DXF"],["door","Building","Doors","#8a5a2b","Plan, 3D, PDF, DXF"],["window","Building","Windows","#4f9fd0","Plan, 3D, PDF"],["exit","Building","Cable exits","#d97706","Plan"],["ahu","Building","AHU","#8f80bd","Plan, 3D, PDF, DXF"],
  ["transformer","Electrical","Transformers","#6f8f7a","Plan, 3D, PDF, DXF"],["cell","Electrical","Transformer cells","#7d9486","Plan, 3D, PDF, DXF"],["txduct","Electrical","Transformer bus ducts","#c98a3a","Plan, 3D, PDF, DXF"],["duct","Electrical","Other bus ducts","#7a4b1e","Plan, 3D, PDF"],["ductOpening","Electrical","Wall openings for bus ducts","#c77a23","Plan, PDF"],
  ["front","Marks","Front edge of panels","#17324d","Plan"],["issue","Marks","Issues and clashes","#d22b1f","Plan, 3D"],["measure","Marks","Measurement lines","#14202b","3D"],["sky","Marks","Background of the 3D view","#dfe5e9","3D"]];
 const norm=t=>String(t||"").toLowerCase().replace(/\s+/g,"");
 const known=t=>KNOWN.find(k=>norm(k[0])===norm(t));
 const isHex=v=>/^#[0-9a-f]{6}$/i.test(String(v||""));
 const typeName=t=>String(t||"").trim()||"Other";
 // Settings are stored as JSON text so that every existing save/load path carries them unchanged.
 function parseMap(v){if(v&&typeof v==="object"&&!Array.isArray(v))return {...v};try{const o=JSON.parse(v||"{}");return o&&typeof o==="object"&&!Array.isArray(o)?o:{}}catch(e){return {}}}
 function hslHex(h,s,l){const a=s*Math.min(l,1-l),f=n=>{const k=(n+h/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,"0")};return "#"+f(0)+f(8)+f(4)}
 /* Returns Map(category -> hex). Automatic colours never repeat one already in use. */
 function assign(types,overrides){
  const own=parseMap(overrides),out=new Map(),names=[...new Set(types.map(typeName))],used=new Set();
  names.forEach(t=>{const c=isHex(own[t])?own[t]:known(t)?.[1];if(c){out.set(t,c.toLowerCase());used.add(c.toLowerCase())}});
  let n=0;names.forEach(t=>{if(out.has(t))return;let c;do{c=EXTRA[n]||hslHex(n*137.5%360,.6,.35+.1*(n%4));n++}while(used.has(c));out.set(t,c);used.add(c)});
  return new Map(names.map(t=>[t,out.get(t)]));
 }
 const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
 const mix=(hex,other,share)=>{const a=rgb(hex),b=rgb(other);return "#"+a.map((v,i)=>Math.round(v*(1-share)+b[i]*share).toString(16).padStart(2,"0")).join("")};
 const tint=hex=>mix(hex,"#ffffff",.55);   // plan/PDF fill: light enough for dark labels
 const shade=hex=>mix(hex,"#000000",.42);  // labels in the colour of an item
 const pale=hex=>mix(hex,"#ffffff",.8);    // plan/PDF fill of items other than panels
 // Returns {key: hex} for every item, with the user's own colours.
 function itemColors(overrides){const own=parseMap(overrides);return Object.fromEntries(ITEMS.map(i=>[i[0],(isHex(own[i[0]])?own[i[0]]:i[3]).toLowerCase()]))}
 const layer=t=>known(t)?.[2]||("CAT_"+(typeName(t).toUpperCase().replace(/[^A-Z0-9]+/g,"_").replace(/^_|_$/g,"")||"OTHER")).slice(0,31);
 /* AutoCAD colour index palette 10-249: 24 hues x 5 brightness levels, full/half saturation. */
 const ACI=[];for(let i=10;i<250;i++){const h=(Math.floor(i/10)-1)*15,v=[255,165,127,76,38][Math.floor(i%10/2)],half=i%2;ACI.push([i,[5,3,1].map(n=>{const k=(n+h/60)%6,c=v*(1-Math.max(0,Math.min(k,4-k,1)));return half?(c+v)/2:c})])}
 const near=(hex,used)=>{const c=rgb(hex);let best=null,bd=Infinity;for(const [i,p] of ACI){if(used?.has(i))continue;const d=p.reduce((s,v,k)=>s+(v-c[k])**2,0);if(d<bd){bd=d;best=i}}return best};
 /* Returns Map(layer -> colour index); picks the nearest index not already taken. */
 function layerColors(colorMap){
  const out=new Map(),used=new Set();
  colorMap.forEach((hex,t)=>{const l=layer(t);if(out.has(l))return;const best=near(hex,used);used.add(best);out.set(l,best)});
  return out;
 }
 root.PanelColors={ITEMS,itemColors,shade,pale,near,assign,parseMap,typeName,rgb,mix,tint,layer,layerColors,isHex};
})(globalThis);
