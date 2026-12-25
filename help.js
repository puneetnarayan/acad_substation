/* In-app help: every feature by category, each with steps and a sample screen from help/<id>.webp.
   When a feature is added or changed, update its entry here, add or change its steps in
   scripts/help-screens.js, and run that script to retake the screens. go: the tab the feature is on. */
const HELP=[
 ["Getting started",[
  {id:"navigate",title:"Find your way around",go:"previewTab",steps:["Use the buttons in the left sidebar, or the tabs above the page, to move between inputs, drawings and help.","The cards at the top show the panel count, lineup length, room size and number of input issues.","Use ☰ to collapse the sidebar and 📌 to pin it."]},
  {id:"edit-save",title:"Edit, save or cancel changes",go:"panels",steps:["Click any field, or press Edit. The yellow bar shows that you are editing.","The drawings update when you leave a field.","Save keeps the changes. Cancel puts back everything as it was when you started."]},
  {id:"ecr-tabs",title:"Switch between substations (ECRs)",go:"previewTab",steps:["Click an ECR tab above the page. Each ECR has its own panels, openings, transformers and settings."]},
  {id:"add-ecr",title:"Add or delete a substation",go:"room",steps:["In Room & layout, use Add substation or Delete active, or change the number of substations.","Set the name and the building configuration (G+1 or G+3)."]},
  {id:"issues",title:"See what needs attention",go:"previewTab",steps:["Click the Input issues card.","The list shows panels that do not fit, clashes, missing data and clearance problems."]},
  {id:"quick-links",title:"Open the Quick Links",go:"panels",steps:["Click Quick Links in the sidebar to show the add, import, export and publish buttons."]},
  {id:"sample",title:"Load the sample or reset",go:"panels",steps:["Load default sample replaces the panels of this ECR with the sample list.","Reset project also clears its openings, bus ducts and transformers. Download your data first."]}]],
 ["Panels",[
  {id:"panel-edit",title:"Add and edit panels",go:"panels",steps:["Open Panel schedule. Each line is one panel.","Change the ID, type, service, size, gap or access. Use Add panel under Quick Links for a new one.","Set Draw to No to leave a panel out of the drawings."]},
  {id:"panel-row",title:"Set the floor, row and order",go:"panels",steps:["Floor puts the panel on Floor 1 or Floor 3.","Leave Row blank for automatic placement, or type a row number to keep the panel there.","Order sets its position within the row."]},
  {id:"tags",title:"Regenerate panel tags",go:"panels",steps:["Under Quick Links, click Regenerate panel tags and confirm.","Every panel gets a new ID from its type, such as PMCC-01. Bus duct connections follow the new IDs."]},
  {id:"categories",title:"Set colours and sizes by category",go:"view3d",steps:["Open 3D view and scroll to Panel categories.","Pick a colour, or type a width, depth or height. It applies to every panel of that category."]},
  {id:"fronts",title:"Choose which way a row faces",go:"view3d",steps:["Open 3D view and scroll to Panel fronts by row.","Choose north or south for each row, so that rows can face each other."]}]],
 ["Room and building",[
  {id:"room",title:"Set the room size, rows and cutouts",go:"room",steps:["Enter the room length and depth, the number of panel rows, and the number and width of the cutouts.","The plan and the 3D view follow at once."]},
  {id:"gaps",title:"Set the spacing rules",go:"room",steps:["Set the start from the end wall, the gap between categories and the gap beside panels longer than 1,900 mm.","A larger Gap after on a panel is kept. A smaller one is raised to the rule."]},
  {id:"building",title:"Set the building, site and support spaces",go:"room",steps:["Choose G+1 or G+3 and the floors used for panels.","Enter the allocated area, free margins, toilets and maintenance office."]},
  {id:"ahu",title:"Reserve the AHU area",go:"room",steps:["Set AHU area required to Yes, then enter its size, corner, level and service clearance.","The area appears on the plan and in 3D."]},
  {id:"openings",title:"Add doors and windows",go:"openings",steps:["Open Doors & windows and click Add opening.","Choose the wall, then enter the position from the wall start, the width and the height."]},
  {id:"rules",title:"Read the design rules in use",go:"rules",steps:["Open Design rules in the sidebar to see every rule the layout applies, with your current values."]}]],
 ["Plan and moving panels",[
  {id:"zoom",title:"Zoom and pan the plan",go:"previewTab",steps:["Use the mouse wheel or the Zoom buttons. Drag an empty part of the plan to pan.","Fit drawing shows the whole plan again."]},
  {id:"drag-panel",title:"Drag a panel to another cutout",go:"previewTab",steps:["Press on a panel and drag it. A green cutout accepts it, and red does not.","Release to place it. Panels only go onto cutouts with enough space."]},
  {id:"move-card",title:"Move a panel to another floor or a new ECR",go:"previewTab",steps:["Click a panel. In the card, choose the substation (or New ECR), floor, cutout and position.","Click Move. Automatic lets the app choose the place again."]},
  {id:"drag-ecr",title:"Drag a panel to another ECR",go:"previewTab",steps:["Drag the panel onto the tab of the other ECR and release.","A transformer that feeds the panel moves with it."]},
  {id:"move-lineup",title:"Move a whole lineup together",go:"previewTab",steps:["Click a panel and tick Move all in this lineup together.","Then drag it, or choose the new place in the card."]},
  {id:"undo",title:"Undo the last move",go:"previewTab",steps:["Click Undo move above the plan. It reverses the last move made on the plan."]},
  {id:"cable-exits",title:"Mark cable exits in the walls",go:"previewTab",steps:["Click Mark Cable Exits, then drag a rectangle across a wall.","An exit is added where the rectangle crosses the wall. Turn marking off to select or delete an exit."]}]],
 ["Transformers and bus ducts",[
  {id:"transformers",title:"Add transformers and set their sizes",go:"transformers",steps:["Open Transformers and click Add transformer, or Suggest from panels.","Set the side of the building, distance, width, depth and height. Leave the centre blank to line it up with its panel."]},
  {id:"drag-transformer",title:"Drag a transformer around the building",go:"previewTab",steps:["On the plan, drag a transformer along a wall or to another side. It must stay outside the building."]},
  {id:"duct-end",title:"Connect a bus duct to another panel",go:"previewTab",steps:["Drag the blue dot at the panel end of the duct to another panel, or along the same one.","A transformer without a duct has a white dot. Drag it to a panel to add the duct."]},
  {id:"duct-quantity",title:"Set the bus ducts for a panel lineup",go:"transformers",steps:["In Transformers, set the number under Bus ducts per panel lineup, or click a panel on the plan and change Bus ducts.","Each transformer has one duct, so a higher number can add transformers. A lower number disconnects them."]},
  {id:"wall-openings",title:"Check the bus duct wall openings",go:"transformers",steps:["Scroll to Bus duct wall openings in Transformers. Sizes and positions are calculated from the ducts.","Change the opening clearance to make all of them larger or smaller."]},
  {id:"other-ducts",title:"Add other HT / LV bus ducts",go:"busducts",steps:["Open HT/LV bus ducts and click Add bus duct.","Enter the centre, size and elevations for ducts that do not come from a transformer."]}]],
 ["3D view",[
  {id:"3d-navigate",title:"Move, zoom and rotate",go:"view3d",steps:["Drag to move, scroll to zoom at the cursor, and right-drag to rotate and tilt.","On touch, use one finger to move and two to zoom and rotate. The buttons at the lower right do the same."]},
  {id:"3d-views",title:"Use the ready-made views",go:"view3d",steps:["Click Overview, Top, Front, Row 1 close-up, Walk the aisle or Cellar."]},
  {id:"3d-show",title:"Show floors or the whole building",go:"view3d",steps:["Choose Floor 1 or Floor 3, or tick Whole building.","Untick walls, cellar, transformers, bus ducts, names or dimensions to hide them."]},
  {id:"3d-edit",title:"Edit a dimension in 3D",go:"view3d",steps:["Zoom in until the panel and gap dimensions appear.","Click a panel or a dimension, type the new value and click Save."]},
  {id:"heights",title:"Set heights and check for clashes",go:"view3d",steps:["Scroll to Building heights and enter the floor, cellar and slab values.","Anything too high or clashing is outlined in red and listed under the heights."]}]],
 ["Drawings and files",[
  {id:"pdf",title:"Export the A3 PDF",go:"previewTab",steps:["Click Export A3 Landscape PDF in Plan preview.","You get a plan and panel schedule for each floor with panels, plus the transformer sheet."]},
  {id:"dxf",title:"Download the DXF for AutoCAD",go:"previewTab",steps:["Under Quick Links, click Download DXF drawing.","Open it in AutoCAD, review it, and save it as DWG."]},
  {id:"lisp",title:"Draw the panels with AutoLISP",go:"panels",steps:["Under Quick Links, download the panels CSV and the AutoLISP generator.","In AutoCAD, load the file with APPLOAD, run ACAD_SUBSTATION and choose the CSV. It draws the room, cutouts and panels."]},
  {id:"excel",title:"Back up or edit all data in Excel",go:"panels",steps:["Click Download all data (Excel) in the sidebar. It holds every ECR.","Edit the workbook and load it with Upload / update template."]},
  {id:"csv",title:"Import or export the panel list (CSV)",go:"panels",steps:["Under Quick Links, use Export panels CSV and Upload panel CSV.","An upload replaces the panels of the active ECR."]},
  {id:"json",title:"Save or load a project file (JSON)",go:"panels",steps:["Under Quick Links, use Export project JSON and Upload project JSON.","The file holds the active ECR with its settings, openings, bus ducts and transformers."]}]],
 ["Sharing and cable scheduling",[
  {id:"plants",title:"Store plants in the cloud",go:"panels",steps:["Under Plant projects, open Cloudflare connection and enter the Worker URL and access token once.","Save Excel data stores the plant. Open loads the plant that you select."]},
  {id:"publish",title:"Publish the layout to GitHub",go:"panels",steps:["Under Quick Links, click Publish latest to GitHub. The first time in a tab, it asks for a GitHub token.","After that, saved changes publish by themselves while the tab is open. Do not publish confidential data to a public repository."]},
  {id:"cable-scheduling",title:"Open cable scheduling",steps:["Click Cable scheduling. It opens in a new tab and uses the active ECR.","Generate cables, check the data and propose tray allocation there."]},
  {id:"cable-excel",title:"Download the cable schedule",go:"previewTab",steps:["Click Download Cable Schedule Excel in Plan preview."]}]]
];
function showHelp(id){
 const item=HELP.flatMap(c=>c[1]).find(q=>q.id===id);if(!item)return;const src="help/"+item.id+".webp";
 document.querySelectorAll("#helpList [data-help]").forEach(b=>b.setAttribute("aria-current",String(b.dataset.help===id)));
 $("helpDetail").innerHTML='<h3>'+esc(item.title)+'</h3><ol>'+item.steps.map(t=>'<li>'+esc(t)+'</li>').join("")+'</ol>'+(item.go?'<button class="btn primary" type="button" id="helpGo">Open this screen</button>':"")+'<a href="'+src+'" target="_blank" rel="noopener" title="Open the sample screen full size"><img src="'+src+'" alt="Sample screen: '+esc(item.title)+'" width="1440" height="1000"></a><p class="hint">Sample data. The orange outline marks where to click or look. Click the screen to see it full size.</p>';
 if(item.go)$("helpGo").onclick=()=>{document.querySelector('.side-btn[data-side-tab="'+item.go+'"]').click();window.scrollTo(0,0)};
}
function renderHelp(){
 $("helpList").innerHTML=HELP.map(([name,items])=>'<h3>'+esc(name)+'</h3>'+items.map(q=>'<button type="button" data-help="'+q.id+'">'+esc(q.title)+'</button>').join("")).join("");
 $("helpList").addEventListener("click",e=>{const b=e.target.closest("[data-help]");if(b){showHelp(b.dataset.help);if(innerWidth<900)$("helpDetail").scrollIntoView()}});
 showHelp(HELP[0][1][0].id);
}
