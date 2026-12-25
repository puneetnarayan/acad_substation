;;; Puneet_CAD substation layout generator. Units: millimetres.
;;; Load with APPLOAD, run PUNEET_CAD, then select the panels CSV exported by the app.
;;; Draws the room, cutouts and panels of each floor. Panels go to the X_mm / Y_mm positions
;;; calculated by the app, on one layer per panel type. Floor 3 is drawn above floor 1.
;;; Doors, bus ducts, wall openings, AHU and transformers are in the app's DXF export only.
(defun acs:num (s d) (if (and s (/= s "") (distof s 2)) (distof s 2) d))

;; Split one CSV line. Commas inside quotes are kept; a doubled quote is one quote.
(defun acs:split (s / i n ch cur quoted out)
  (setq i 1 n (strlen s) cur "" quoted nil out nil)
  (while (<= i n)
    (setq ch (substr s i 1))
    (cond
      ((and (= ch "\"") quoted (= (substr s (+ i 1) 1) "\""))
       (setq cur (strcat cur "\"") i (+ i 1)))
      ((= ch "\"") (setq quoted (not quoted)))
      ((and (= ch ",") (not quoted)) (setq out (cons cur out) cur ""))
      ((= ch "\r") nil)
      (t (setq cur (strcat cur ch))))
    (setq i (+ i 1)))
  (reverse (cons cur out)))

;; Value of the named column, or nil.
(defun acs:field (name head row / v)
  (setq v nil)
  (while (and head row)
    (if (= (strcase (car head)) (strcase name)) (setq v (car row) head nil))
    (setq head (cdr head) row (cdr row)))
  v)

;; Layer name without the characters that AutoCAD does not allow.
(defun acs:layer (s / i ch out)
  (setq i 1 out "")
  (while (<= i (strlen s))
    (setq ch (substr s i 1)
          out (strcat out (if (wcmatch ch "[A-Za-z0-9_-]") ch "_"))
          i (+ i 1)))
  (strcat "PANEL_" (strcase out)))

(defun acs:line (x1 y1 x2 y2 lay)
  (entmake (list (cons 0 "LINE") (cons 8 lay) (list 10 x1 y1 0.0) (list 11 x2 y2 0.0))))
(defun acs:rect (x y w h lay)
  (acs:line x y (+ x w) y lay)
  (acs:line (+ x w) y (+ x w) (+ y h) lay)
  (acs:line (+ x w) (+ y h) x (+ y h) lay)
  (acs:line x (+ y h) x y lay))
(defun acs:text (x y h s lay)
  (entmake (list (cons 0 "TEXT") (cons 8 lay) (list 10 x y 0.0) (cons 40 h) (cons 1 s))))

(defun acs:ask (msg def / v)
  (setq v (getreal (strcat "\n" msg " <" (rtos def 2 0) ">: ")))
  (if v v def))

(defun acs:floor (n oy roomX roomY rows cutN cutW / i y lane)
  (acs:rect 0.0 oy roomX roomY "WALL")
  (acs:text 0.0 (+ oy roomY 600.0) 250.0 (strcat "SUBSTATION PLAN - FLOOR " (itoa n)) "TEXT")
  (setq i 0 lane (/ (- roomY 2000.0 (* cutN cutW)) (float rows)))
  (while (< i cutN)
    (setq y (+ oy 2000.0 (* i (+ lane cutW))))
    (acs:rect 0.0 y roomX cutW "CUTOUT")
    (acs:text (- roomX 6000.0) (+ y (/ cutW 2.0)) 180.0 (strcat "CUTOUT " (itoa (+ i 1))) "CUTOUT")
    (setq i (+ i 1))))

(defun c:PUNEET_CAD (/ path fh head line row id typ x y w d flr oy lay
                            roomX roomY rows cutN cutW n1 n3 skipped)
  (setq path (getfiled "Select the panels CSV exported by the app" "" "csv" 0))
  (cond
    ((null path) (princ "\nNo file selected."))
    ((null (setq fh (open path "r"))) (princ "\nCould not open the CSV file."))
    (t
     (setq line (read-line fh) head (if line (acs:split line) nil))
     (if (or (null (acs:field "X_mm" head head)) (null (acs:field "Y_mm" head head)))
       (progn
         (close fh)
         (princ "\nThis CSV has no X_mm and Y_mm columns. Export it again from the current app."))
       (progn
         (setq roomX (acs:ask "Room length X in mm" 75000.0)
               roomY (acs:ask "Room depth Y in mm" 25000.0)
               rows  (fix (acs:ask "Panel rows" 4.0))
               cutN  (fix (acs:ask "Number of cutouts" 4.0))
               cutW  (acs:ask "Cutout width in mm" 2000.0)
               rows  (if (< rows 1) 1 rows)
               n1 0 n3 0 skipped 0)
         (acs:floor 1 0.0 roomX roomY rows cutN cutW)
         (while (setq line (read-line fh))
           (setq row (acs:split line)
                 id  (acs:field "Panel_ID" head row)
                 typ (acs:field "Panel_Type" head row)
                 x   (acs:num (acs:field "X_mm" head row) nil)
                 y   (acs:num (acs:field "Y_mm" head row) nil)
                 w   (acs:num (acs:field "Width_mm" head row) 0.0)
                 d   (acs:num (acs:field "Depth_mm" head row) 0.0)
                 flr (fix (acs:num (acs:field "Floor" head row) 1.0)))
           (cond
             ((and x y (> w 0.0) (> d 0.0))
              (if (and (= flr 3) (= n3 0)) (acs:floor 3 (+ roomY 5000.0) roomX roomY rows cutN cutW))
              (if (= flr 3) (setq n3 (+ n3 1) oy (+ roomY 5000.0)) (setq n1 (+ n1 1) oy 0.0))
              (setq lay (acs:layer (if typ typ "OTHER")))
              (acs:rect x (+ y oy) w d lay)
              (acs:text (+ x 50.0) (+ y oy (/ d 2.0)) (max 80.0 (min 150.0 (/ w 6.0))) id lay))
             ((/= line "") (setq skipped (+ skipped 1)))))
         (close fh)
         (princ (strcat "\nPanels drawn: floor 1: " (itoa n1) ", floor 3: " (itoa n3)
                        ". Not drawn: " (itoa skipped) ". Check the geometry before use."))))))
  (princ))
;; The earlier command name still works.
(defun c:ACAD_SUBSTATION () (c:PUNEET_CAD))
(princ "\nLoaded. Run PUNEET_CAD.")
(princ)
