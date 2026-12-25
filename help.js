/* In-app help: every feature by category, each with steps and a sample screen from help/<id>.webp.
   When a feature is added or changed, update its entry here, add or change its steps in
   scripts/help-screens.js, and run that script to retake the screens. go: the page the feature is on, and /1 for its second tab. */
const HELP=[
 ["Getting started",[
  {id:"navigate",title:"Find your way around",go:"previewTab",steps:["Use the menu on the left. It is grouped into Project, Layout, Drawings, Cables, Checks and Reports.","Pages with more than one view have tabs at the top.","The button beside the name shows or hides the menu names. The app remembers your choice."]},
  {id:"dashboard",title:"See the project at a glance",go:"dashboard",steps:["Open Dashboard. It shows the panel count, longest lineup, room size, open issues and panels by category.","Click the issue count for the full list."]},
  {id:"dark-mode",title:"Switch between light and dark",go:"dashboard",steps:["Click the moon button in the top bar. The app remembers your choice.","Drawings stay on a white sheet in both."]},
  {id:"tablet",title:"Work on a tablet",go:"previewTab",steps:["On a narrow screen the menu shows icons only. Tap the button at the top left to see the names.","On the plan, use two fingers to zoom and move. Drag a panel, transformer or bus duct end with one finger."]},
  {id:"edit-save",title:"Edit, save or cancel changes",go:"panels",steps:["Click any field, or press Edit in the top bar.","The drawings update when you leave a field.","Save keeps the changes. Cancel puts back everything as it was when you started."]},
  {id:"undo-redo",title:"Undo and redo",go:"history",steps:["Use the two arrows in the top bar, or Ctrl+Z and Ctrl+Y.","They cover every change to the layout in all substations, up to 60 steps. Cable data are not included.","The steps last until you close or reload the app."]},
  {id:"history",title:"Go back to an earlier point",go:"history",steps:["Open Change history. Each line says what changed and when.","Click Go to this to return to that point."]},
  {id:"ecr-tabs",title:"Switch between substations (ECRs)",go:"previewTab",steps:["Click an ECR in the top bar. Each ECR has its own panels, openings, transformers, settings and cable data."]},
  {id:"add-ecr",title:"Add or delete a substation",go:"substations",steps:["Open Substations. Use Add substation or Delete this substation, or change the number.","Set the name, room size and building configuration (G+1 or G+3)."]},
  {id:"issues",title:"See what needs attention",go:"issuesPage",steps:["Open Issues. The number in the menu is the count for this ECR.","The list shows panels that do not fit, clashes, missing data and clearance problems.","Click Open beside an issue to go to the field to change. If it is about several panels, they are ticked, so you can change them together.","Show on plan selects the panel or transformer in the drawing."]},
  {id:"project",title:"Name the project",go:"project",steps:["Open Project details and enter the plant name and drawing title. They appear on the drawings."]},
  {id:"sample",title:"Load the sample or reset",go:"previewTab",steps:["Open Import in the top bar. Load sample panels replaces the panels of this ECR with the sample list.","Reset this substation also clears its openings, bus ducts and transformers. Undo brings them back."]}]],
 ["Panels",[
  {id:"panel-edit",title:"Add and edit panels",go:"panels",steps:["Open Panels. Each line is one panel.","Change the ID, type, service, size, gap or access. Click Add panel for a new one.","Set Draw to No to leave a panel out of the drawings."]},
  {id:"table-search",title:"Search and filter panels",go:"panels",steps:["Type in Search. Several words narrow the list further.","Choose a type or floor, or tick With issues to see only the panels that need attention. Those rows have a coloured edge.","Clear filter shows every panel again. The other tables also have Search and With issues."]},
  {id:"bulk-edit",title:"Change many panels at once",go:"panels",steps:["Tick the panels. The box in the heading ticks every row shown, so search or filter first.","Choose the field, enter the new value and click Apply. Delete removes the ticked panels.","Undo in the top bar puts them back. Doors and windows, transformers and bus ducts work the same way."]},
  {id:"table-keys",title:"Move through a table with the keyboard",go:"panels",steps:["Tab goes to the next field and Enter goes to the field below. Hold Shift to go back.","The change is kept when you leave the field."]},
  {id:"panel-row",title:"Set the floor, row and order",go:"panels",steps:["Floor puts the panel on Floor 1 or Floor 3.","Leave Row blank for automatic placement, or type a row number to keep the panel there.","Order sets its position within the row."]},
  {id:"tags",title:"Regenerate panel tags",go:"panels",steps:["On the Panels page, click Regenerate tags and confirm.","Every panel gets a new ID from its type, such as PMCC-01. Bus duct connections follow the new IDs."]},
  {id:"categories",title:"Set colours and sizes by category",go:"view3d",steps:["Open 3D view and scroll to Panel categories.","Pick a colour, or type a width, depth or height. It applies to every panel of that category."]},
  {id:"fronts",title:"Choose which way a row faces",go:"view3d",steps:["Open 3D view and scroll to Panel fronts by row.","Choose north or south for each row, so that rows can face each other."]}]],
 ["Room and building",[
  {id:"room",title:"Set the room size, rows and cutouts",go:"room",steps:["Enter the room length and depth, the number of panel rows, and the number and width of the cutouts.","The plan and the 3D view follow at once."]},
  {id:"gaps",title:"Set the spacing rules",go:"room",steps:["Set the start from the end wall, the gap between categories and the gap beside panels longer than 1,900 mm.","A larger Gap after on a panel is kept. A smaller one is raised to the rule."]},
  {id:"building",title:"Set the building, site and support spaces",go:"room",steps:["Choose G+1 or G+3 and the floors used for panels.","Enter the allocated area, free margins, toilets and maintenance office."]},
  {id:"ahu",title:"Reserve the AHU area",go:"room",steps:["Set AHU area required to Yes, then enter its size, corner, level and service clearance.","The area appears on the plan and in 3D."]},
  {id:"openings",title:"Add doors and windows",go:"openings",steps:["Open Doors & windows and click Add opening.","Choose the wall, then enter the position from the wall start, the width and the height."]},
  {id:"rules",title:"Read the design rules in use",go:"rules",steps:["Open Design rules in the menu to see every rule the layout applies, with your current values."]}]],
 ["Plan and moving panels",[
  {id:"zoom",title:"Zoom and pan the plan",go:"previewTab",steps:["Use the mouse wheel or the + and − buttons. Drag an empty part of the plan to pan.","Fit shows the whole plan again."]},
  {id:"drag-panel",title:"Drag a panel to another cutout",go:"previewTab",steps:["Press on a panel and drag it. A green cutout accepts it, and red does not.","Release to place it. Panels only go onto cutouts with enough space."]},
  {id:"move-card",title:"Move a panel to another floor or a new ECR",go:"previewTab",steps:["Click a panel. In the card, choose the substation (or New ECR), floor, cutout and position.","Click Move. Automatic lets the app choose the place again."]},
  {id:"drag-ecr",title:"Drag a panel to another ECR",go:"previewTab",steps:["Drag the panel onto the other ECR in the top bar and release.","A transformer that feeds the panel moves with it."]},
  {id:"move-lineup",title:"Move a whole lineup together",go:"previewTab",steps:["Click a panel and tick Move all in this lineup together.","Then drag it, or choose the new place in the card."]},
  {id:"undo",title:"Undo the last move",go:"previewTab",steps:["Click Undo move above the plan. It reverses the last move made on the plan."]},
  {id:"cable-exits",title:"Mark cable exits in the walls",go:"previewTab",steps:["Click Mark cable exits, then drag a rectangle across a wall.","An exit is added where the rectangle crosses the wall. Click Stop marking exits to select or delete an exit."]}]],
 ["Transformers and bus ducts",[
  {id:"transformers",title:"Add transformers and set their sizes",go:"transformers",steps:["Open Transformers and click Add transformer, or Suggest from panels.","Set the side of the building, distance, width, depth and height. Leave the centre blank to line it up with its panel."]},
  {id:"drag-transformer",title:"Drag a transformer around the building",go:"previewTab",steps:["On the plan, drag a transformer along a wall or to another side. It must stay outside the building."]},
  {id:"duct-end",title:"Connect a bus duct to another panel",go:"previewTab",steps:["Drag the blue dot at the panel end of the duct to another panel, or along the same one.","A transformer without a duct has a white dot. Drag it to a panel to add the duct."]},
  {id:"duct-quantity",title:"Set the bus ducts for a panel lineup",go:"transformers",steps:["In Transformers, set the number under Bus ducts per panel lineup, or click a panel on the plan and change Bus ducts.","Each transformer has one duct, so a higher number can add transformers. A lower number disconnects them."]},
  {id:"wall-openings",title:"Check the bus duct wall openings",go:"transformers",steps:["Scroll to Bus duct wall openings in Transformers. Sizes and positions are calculated from the ducts.","Change the opening clearance to make all of them larger or smaller."]},
  {id:"other-ducts",title:"Add other HT / LV bus ducts",go:"busducts",steps:["Open Bus ducts and click Add bus duct.","Enter the centre, size and elevations for ducts that do not come from a transformer."]}]],
 ["3D view",[
  {id:"3d-navigate",title:"Move, zoom and rotate",go:"view3d",steps:["Drag to move, scroll to zoom at the cursor, and right-drag to rotate and tilt.","On touch, use one finger to move and two to zoom and rotate. The buttons at the lower right do the same."]},
  {id:"3d-views",title:"Use the ready-made views",go:"view3d",steps:["Click Overview, Top, Front, Row 1 close-up, Walk the aisle or Cellar."]},
  {id:"3d-show",title:"Show floors or the whole building",go:"view3d",steps:["Choose Floor 1 or Floor 3, or tick Whole building.","Untick walls, cellar, transformers, bus ducts, names or dimensions to hide them."]},
  {id:"3d-edit",title:"Edit a dimension in 3D",go:"view3d",steps:["Zoom in until the panel and gap dimensions appear.","Click a panel or a dimension, type the new value and click Save."]},
  {id:"heights",title:"Set heights and check for clashes",go:"view3d",steps:["Scroll to Building heights and enter the floor, cellar and slab values.","Anything too high or clashing is outlined in red and listed under the heights."]}]],
 ["Drawings and files",[
  {id:"pdf",title:"Export the A3 PDF",go:"previewTab",steps:["Click Export A3 PDF on the Plan page, or Export in the top bar.","You get a plan and panel schedule for each floor with panels, plus the transformer sheet."]},
  {id:"dxf",title:"Download the DXF for AutoCAD",go:"exportsPage",steps:["Open Export in the top bar and click AutoCAD drawing.","Open it in AutoCAD, review it, and save it as DWG."]},
  {id:"lisp",title:"Draw the panels with AutoLISP",go:"exportsPage",steps:["From Export, download the panel list (CSV) and the AutoLISP generator.","In AutoCAD, load the file with APPLOAD, run PUNEET_CAD and choose the CSV. It draws the room, cutouts and panels."]},
  {id:"excel",title:"Back up or edit all data in Excel",go:"exportsPage",steps:["Click All data under Export. The workbook holds every ECR.","Edit the workbook and load it with Excel workbook under Import."]},
  {id:"csv",title:"Import or export the panel list (CSV)",go:"exportsPage",steps:["Use Panel list under Export and under Import.","An import replaces the panels of the active ECR."]},
  {id:"json",title:"Save or load a project file (JSON)",go:"exportsPage",steps:["Use Project file under Export and under Import.","The file holds the active ECR with its settings, openings, bus ducts and transformers."]},
  {id:"exports-page",title:"See every export in one place",go:"exportsPage",steps:["Open Exports. It lists each file, what it holds and a Download button."]}]],
 ["Cables",[
  {id:"cable-equipment",title:"Review equipment and registers",go:"equipment",steps:["Open Equipment. The panels of this ECR are listed for you, and other equipment comes from a workbook.","Click a cell to edit it. Missing values are highlighted.","The other tabs hold equipment rows, the electrical configuration and drawing references."]},
  {id:"cable-feeders",title:"Generate draft cables",go:"feeders",steps:["Import a workbook with the feeder or instrument register.","On the Feeders page, click Generate draft cables or Generate instrument cables, then review every row."]},
  {id:"cable-scheduling",title:"Edit the cable schedule",go:"cables",steps:["Open Cable schedule and click a cell to edit it.","The Cable specifications tab holds the sizes, diameters and weights that the tray checks use."]},
  {id:"cable-bulk",title:"Search and change many cable rows",go:"cables",steps:["On any cable page, type in Search, or tick With missing values.","Tick the rows, choose the field, enter the value and click Apply, or click Delete.","Undo bulk change puts back the last one, until you edit a cell or make another bulk change. Panels that come from the layout cannot be ticked. Change them on the Panels page."]},
  {id:"cable-routes",title:"Define routes",go:"routes",steps:["Open Routes for the routes, and Route segments for the trays each route uses."]},
  {id:"cable-trays",title:"Set up trays and propose allocation",go:"trays",steps:["Open Trays. There is one row for each cutout of the layout. Enter the width, type and tier.","On Tray allocation, click Propose trays. Cables that already have a tray keep it."]},
  {id:"cable-checks",title:"Check the cable data",go:"issuesPage/1",steps:["Open Issues and the Cables tab.","Each check shows Pass, Warning, Fail or Not evaluated, with the finding. Download the report as CSV.","Click the button beside a check to open the page to correct. For missing values, only the rows that need them are shown.","Load sample data fills the cable pages with illustrative records."]},
  {id:"cable-excel",title:"Import or export the cable workbook",go:"cables",steps:["Use Download Excel and Import Excel on any cable page.","Cable workbook under Export gives the same file."]}]],
 ["Sharing",[
  {id:"plants",title:"Store plants in the cloud",go:"project",steps:["On Project details, open Cloudflare connection and enter the Worker URL and access token once.","Save Excel data stores the plant. Open loads the plant that you select."]},
  {id:"publish",title:"Publish the layout to GitHub",go:"exportsPage",steps:["Click Publish drawing under Export. The first time in a tab, it asks for a GitHub token.","After that, saved changes publish by themselves while the tab is open. Do not publish confidential data to a public repository."]}]]
];
function showHelp(id){
 const item=HELP.flatMap(c=>c[1]).find(q=>q.id===id);if(!item)return;const src="help/"+item.id+".webp";
 document.querySelectorAll("#helpList [data-help]").forEach(b=>b.setAttribute("aria-current",String(b.dataset.help===id)));
 $("helpDetail").innerHTML='<h3>'+esc(item.title)+'</h3><ol>'+item.steps.map(t=>'<li>'+esc(t)+'</li>').join("")+'</ol>'+(item.go?'<button class="btn primary" type="button" id="helpGo">Open this screen</button>':"")+'<a href="'+src+'" target="_blank" rel="noopener" title="Open the sample screen full size"><img src="'+src+'" alt="Sample screen: '+esc(item.title)+'" width="1440" height="1000"></a><p class="hint">Sample data. The orange outline marks where to click or look. Click the screen to see it full size.</p>';
 if(item.go)$("helpGo").onclick=()=>showPage(item.go);
}
function renderHelp(){
 $("helpList").innerHTML=HELP.map(([name,items])=>'<h3>'+esc(name)+'</h3>'+items.map(q=>'<button type="button" data-help="'+q.id+'">'+esc(q.title)+'</button>').join("")).join("");
 $("helpList").addEventListener("click",e=>{const b=e.target.closest("[data-help]");if(b){showHelp(b.dataset.help);if(innerWidth<900)$("helpDetail").scrollIntoView()}});
 showHelp(HELP[0][1][0].id);
}
