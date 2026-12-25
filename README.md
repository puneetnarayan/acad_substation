# Puneet_CAD Substation Layout Studio

**Live app:** https://acad-substation.vercel.app  
**Repository:** https://github.com/puneetnarayan/acad_substation

Static HTML/JavaScript engineering layout prototype for a 75,000 × 25,000 mm substation room with four 2,000 mm cutout strips, four panel rows, AHU area reservation, panel/opening/bus-duct inputs, geometry preview and CAD exports.

## Shared drawing integration

- Stable DXF: [generated/substation_layout.dxf](generated/substation_layout.dxf) — opens in AutoCAD; use **Save As → DWG** for a native DWG file.
- Stable JSON hand-off: [generated/substation_layout.json](generated/substation_layout.json) — panel identifiers, row numbers, X/Y coordinates, dimensions, openings, bus ducts and project settings.
- Source input: [input/substation_layout.json](input/substation_layout.json). This contains the illustrative sample until new project data is published.
- Raw DXF URL: https://raw.githubusercontent.com/puneetnarayan/acad_substation/main/generated/substation_layout.dxf
- Raw JSON URL: https://raw.githubusercontent.com/puneetnarayan/acad_substation/main/generated/substation_layout.json

GitHub Actions runs `scripts/generate-layout.mjs` when `input/substation_layout.json` changes and commits the refreshed DXF and JSON artifacts. This also supports replacing the source file directly in GitHub; the workflow then updates the stable drawing paths. The default committed DXF is generated from illustrative sample data.

In the web app, upload a panel CSV or exported project JSON, then use **Publish drawing** in the Export menu. First use requires a GitHub fine-grained token with **Contents: Read and write** permission scoped only to `puneetnarayan/acad_substation`. The static app holds the token in the current browser tab session only; it is never committed to the repository. Once connected in that tab, project edits and new uploads schedule publication automatically. The workflow then rebuilds the stable artifacts.

## In-app drawing preview and PDF
- The app opens on the Plan page so the drawing is immediately visible.
- Use the **+** and **−** buttons, **Fit**, mouse-wheel zoom, and drag-to-pan for inspection.
- **Export A3 PDF** downloads a vector PDF directly; it does not require a print dialog. The page uses A3 landscape dimensions (420 × 297 mm) and includes the room plan, panel labels, dimensions, AHU reservation, openings, bus ducts and a compact panel schedule.
- The preview and PDF use the current layout model and refresh when layout inputs change. The PDF is vector-based (not a screenshot), so its linework stays sharp when magnified. It remains a review output, not a substitute for checking the generated DXF/DWG in AutoCAD.

## Screens and files
- One menu covers the layout and the cable pages: Project, Layout, Drawings, Cables, Checks and Reports. The top bar has the substations, the save status, Undo / Redo, Import, Export, light or dark, and Help.
- `app.css` holds the colours, buttons, tables and messages for both parts. Change a colour there once. `layout.css` is for the layout pages only.
- `shell.js` holds the menu, the page list, the dashboard, the exports list, and undo with the change history. To add a page, add one entry to `MENU`.
- `ui.js` holds light and dark mode and the in-app messages and questions (`notify`, `ask`).
- `grid.js` holds the Excel-style tables: their columns, new rows, paste, own columns and the toolbar. Every table with fields to edit uses this look, also new ones. The cable pages have the same look in `cableTools` of `cable-scheduling.html`, and `cable-cells.js` gives them the Excel keys, selection and fill.
- `tables.js` holds search, filters, bulk edit and keyboard movement in the layout tables, and the links from an issue to its field. A new check calls `say(message, where)` in `updateStats`, so that it gets a link.
- `sheet.js` adds the Excel keys to the tables of `grid.js`: moving with the arrow keys, selecting, copy, cut, clear and fill. It reads the columns from `TABLES` in `grid.js`, so a new layout table is listed only there.
- `cable-scheduling.html` holds the cable pages. The app shows it in a frame and tells it which page to open. Opening it directly leads to the app.
- Undo and the change history cover the layout of all substations, up to 60 steps, until the app is closed or reloaded. They do not cover cable data.

## In-app help
- The **Help** page lists every feature by category. Clicking one shows its steps and a sample screen.
- When a feature is added or changed, update its entry in `help.js` and its steps in `scripts/help-screens.js`, then run `node scripts/help-screens.js` (Playwright with Chromium) to retake the screens in `help/`. Give one or more ids to retake only those. The script stops if an entry has no steps.

## 3D view, colours and height checks
- The **3D view** page shows the active ECR from the same data as the plan: Floor 1, Floor 3 or the whole building.
- Navigation follows online maps: drag to move, scroll to zoom at the cursor, right-drag or Ctrl + drag to rotate and tilt. On touch, one finger moves and two fingers zoom and rotate.
- Panel, gap, aisle and room dimensions appear as you zoom in. Click a panel or a measurement to edit it. It saves when you leave the field.
- Every field saves when you leave it. Undo and Change history go back. GitHub auto-publishing waits for a 20 second pause in the editing.
- Moving a panel does not shift the others. **Arrange automatically** on the Panels page clears the chosen positions.
- Transformers stand in cells outside the building. A bus duct may cross panels at right angles, and its run along the building stays in an aisle. Double-click a part of a duct on the plan to move it.
- **Gap after** is the gap following that panel. The category and long-panel rules set the minimum.
- **Floor** on the Panels page (1 or 3) decides which floor a panel is on. Each floor is laid out separately, and the plan, 3D, PDF and DXF follow it. Openings and bus ducts have no floor input and belong to Floor 1.
- **Row** on the Panels page is blank for automatic placement. A typed row keeps the panel there, and the automatic panels leave room for it. **Order** decides the position within the row.
- **Transformers** page: quantity, dimensions, side of the building and the panel each bus duct goes to, plus the number of bus ducts for each panel lineup. Each transformer has one bus duct. Wall openings are calculated from the bus ducts and appear in the plan, 3D, PDF and DXF. Layouts without transformers start with one per PMCC / PCC panel and 6.6 kV incomer, using placeholder sizes.
- On the plan, click a panel to move it to another cutout, floor or ECR (including a new one), or drag it. Panels only drop onto cutouts. Drag a transformer to place it around the building, or drag the panel end of its bus duct to another panel.
- The AutoLISP file draws panels at the `X_mm` / `Y_mm` positions in the panels CSV, on both floors. Doors, bus ducts, openings, AHU and transformers are in the DXF only.
- Colours, category heights, building heights and the front direction of each row are set on the 3D view page and saved with the project JSON and Excel template.
- The checks cover panels, bus ducts, openings and AHU against the ceiling, and bus ducts against panels and each other. Panel heights include the base frame and top bus chamber.
- Starting values: cellar 5,000 mm clear (project input). Panel floor 4,500 mm, slab 200 mm, window sill 900 mm and AHU 2,500 mm are assumptions to be confirmed.
- `layout-rules.js` (placement and DXF) and `panel-colors.js` are shared by the app and `scripts/generate-layout.mjs`. `layout-3d.js` holds the 3D view and height checks. The 3D library (three.js) loads from jsDelivr when the page is first opened.

## Master drawing rule
The Puneet_CAD layout is the physical-layout master. Cable route definition and cable scheduling must reference reviewed panel coordinates, room geometry, openings, cut-outs and busducts from this layout. Do not infer routes from sample data or treat the illustrative committed DXF as an approved project drawing. The cable app must keep unresolved geometry/route inputs flagged until they are supplied and reviewed.

## AutoCAD workflow

1. Open `generated/substation_layout.dxf` in AutoCAD 2026.
2. Review the room outline, cutout strips, panel footprints, labels, AHU area, openings, bus duct symbols and dimension guide lines.
3. Verify rows, access and all approved engineering dimensions.
4. Save a native copy as DWG only after review.

## Important limits

The committed DXF is a CAD exchange drawing, not a native DWG. Generated geometry has not been independently opened and checked in AutoCAD 2026. Dimension objects are currently guide lines and labels rather than a complete production dimension-style setup. Electrical, fire, structural, HVAC and statutory compliance require qualified engineering review. Sample dimensions and equipment data are illustrative until replaced by approved inputs.

## Data handling

Without GitHub publication, browser edits remain in browser localStorage. Published project inputs are committed to this repository so the other application can read the shared outputs. Do not publish confidential project data to a public repository.

## Config, colours and database

- **Colours**: every drawn item has one entry in `ITEMS` in `panel-colors.js`. Draw a new kind of item with `PanelColors.itemColors(settings.itemColors).key` and it appears on the Config page by itself. Panel categories are listed as they come into use.
- **Database**: Neon Postgres project `puneet-cad`. Tables are in `db/schema.sql`: `projects`, `departments`, `ecrs`, `equipment` (one row for each panel, transformer, opening, bus duct or cable exit, with the full record in `data`) and `cable_records` (rows of the cable pages). `api/db.js` is the only code that reaches it and runs on Vercel.
- **Projects page** (`projects.js`): lists every project with its departments and ECRs, starts new projects and opens one in place of the other. The app has one project open at a time. The open project is saved first; if that is not possible, the app asks. Undo does not go back to a project that is saved. The row of project buttons above every page shows the data of a project on hover; a click opens it and locks the display.
- **Automatic saving**: changes are saved a few seconds after they are made and read back to confirm. A copy saved by another computer is never replaced without asking. A new computer opens the project saved last.
- **Access**: there is no access code. Everyone who can open the app can read, change and remove the saved projects. `api/db.js` only refuses requests that come from other websites.
- **Settings in Vercel**: `DATABASE_URL`, and for the network transfer and compute figures `NEON_PROJECT_ID` and `NEON_API_KEY` (a project-scoped key).
