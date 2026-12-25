import fs from "node:fs";
import path from "node:path";
import "../panel-colors.js";
import "../layout-rules.js";

const root=process.cwd();
const inputPath=path.join(root,"input","substation_layout.json");
const outDxf=path.join(root,"generated","substation_layout.dxf");
const outJson=path.join(root,"generated","substation_layout.json");
const raw=JSON.parse(fs.readFileSync(inputPath,"utf8"));
const s=raw.settings||{};
const cutN=Math.max(0,Number(s.cutoutCount??4)),cutW=Math.max(0,Number(s.cutoutWidth??2000));
const cfg={...s,roomX:Math.max(1000,Number(s.roomX??75000)),roomY:Math.max(1000,Number(s.roomY??25000)),startX:Number(s.startX??2000),panelRows:Number(s.panelRows??4),cutoutCount:cutN,cutoutWidth:cutW};
const {roomX,roomY}=cfg;
if(cutN*cutW+2000>=roomY)throw new Error("Cutout strips plus no-cutout wall-end setback exceed room depth.");
// Same placement and DXF code as the app (layout-rules.js).
const geom=LayoutRules.place((raw.panels||[]).map((p,i)=>({...p,id:p.Panel_ID||p.id||("PNL-"+String(i+1).padStart(2,"0")),type:p.Panel_Type||p.type,order:p.Lineup_Order??p.order,width:p.Width_mm??p.width??800,depth:p.Depth_mm??p.depth??1200,height:p.Height_mm??p.height,gap:p.Gap_After_mm??p.gap??s.defaultGap??0,front:p.Front_Access_mm??p.front,rear:p.Rear_Access_mm??p.rear,floor:p.Floor??p.floor,fixedRow:p.Fixed_Row??p.fixedRow,fixedX:p.Fixed_X??p.fixedX,draw:p.Draw??p.draw})),cfg);
const placements=geom.placements.map(p=>({...p.raw,Panel_ID:p.id,Panel_Type:p.type,Service:p.raw.Service||p.raw.service||"",Width_mm:p.w,Depth_mm:p.d,Height_mm:p.h,Gap_After_mm:Number(p.raw.gap),Draw:"Yes",Floor:p.floor,Row:p.row,Front_Faces:p.frontDir==="+y"?"North":"South",X_mm:p.x,Y_mm:p.y,Category_Gap_mm:p.categoryGap,Out_Of_Bounds:p.x<0||p.y<0||p.x+p.w>roomX||p.y+p.d>roomY,Category:String(p.raw.category||p.type)}));
const dxf=LayoutRules.buildDxf(cfg,geom,{openings:raw.openings||[],buses:raw.busDucts||[],transformers:raw.transformers||[]});
const output={...raw,schema_version:1,source_app:"acad_substation",updated_at:new Date().toISOString(),drawing_path:"generated/substation_layout.dxf",drawing_url:"https://raw.githubusercontent.com/puneetnarayan/acad_substation/main/generated/substation_layout.dxf",panels:placements,busDuctOpenings:LayoutRules.feeders(cfg,geom,raw.transformers||[],raw.busDucts||[]).filter(f=>f.opening).map(f=>f.opening),build:{panel_count:placements.length,cutout_count:cutN,cutout_width_mm:cutW,cutout_total_mm:cutN*cutW,room_x_mm:roomX,room_y_mm:roomY,out_of_bounds_panels:placements.filter(p=>p.Out_Of_Bounds).map(p=>p.Panel_ID)},notes:[...(raw.notes||[]),"Generated automatically by GitHub Actions after each published input update.","Stable DXF/JSON URLs are used by the connected cablescheduling app.","DXF is an exchange drawing; native DWG requires AutoCAD Save As.","Engineering review is required before use."]};
fs.mkdirSync(path.dirname(outDxf),{recursive:true});fs.writeFileSync(outDxf,dxf,"utf8");fs.writeFileSync(outJson,JSON.stringify(output,null,2)+"\n","utf8");
console.log(JSON.stringify({dxf:outDxf,json:outJson,panel_count:placements.length,out_of_bounds:output.build.out_of_bounds_panels.length}));
