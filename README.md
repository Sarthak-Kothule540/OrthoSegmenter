# OrthoSegmenter

A small app with three buttons: **File**, **Identify LAT** and **Segment**.
It works like the Segment part of the Segmentation app: upload the Upper and Lower scans, find the LAT (the line round each tooth where the tooth meets the gum), fix the LAT by hand if needed, then separate the teeth from the gum and show the tooth numbers.

## Files to copy

Copy the whole `OrthoSegmenter` folder to your PC, for example to `D:\OrthoSegmenter`. It holds:

```
OrthoSegmenter\
  package.json
  vite.config.mjs
  index.html
  server\server.js          the backend (port 5177): runs the exes
  server\exeResults.js      reads the exes' JSON files, writes an edited LAT back, explains exit codes
  src\main.jsx
  src\index.css
  src\App.jsx               what each button does
  src\TopBar.jsx            File / Identify LAT / Segment, progress bar, the six views
  src\Viewer.jsx            3D view: scans, LAT lines, gum and teeth, tooth numbers
  src\VisibilityButtons.jsx Upper Jaw / Lower Jaw (and after Segment: teeth, gum, numbers) show-hide buttons
  src\ExeReport.jsx         box at the bottom left: each exe that ran and its exit code
  src\ProgressBar.jsx
  src\viewIcons.jsx         the six view icons
  src\stlUtils.js
  src\latUtils.js           LAT handles, and the points saved after an edit
```

This README is only for you to read. The app does not need it.

## Setup (once)

Open a terminal (Command Prompt or PowerShell) in the folder:

```
cd D:\OrthoSegmenter
npm install
```

## Run it (two terminals)

Terminal 1, the backend:

```
cd D:\OrthoSegmenter
npm run server
```

You should see `OrthoSegmenter backend running on http://localhost:5177  (version 11 Dec b: LAT json per tooth, TeethNumber csv)`.

Terminal 2, the page:

```
cd D:\OrthoSegmenter
npm run dev
```

Open the address it prints (normally http://localhost:5178).

The Segmentation app (5173/5174) and OrthoCleaner (5175/5176) keep their own ports, so all three apps can be open at the same time. Only run one exe step at a time, because all three apps use `D:\Temp\uploads\`.

## How to use it

1. **File**: pick the Upper scan and the Lower scan, then press OK. Both show in the 3D view.
2. **Identify LAT** runs, one after the other:
   - `C:/AutomaticTeethSegmenter/AutomaticTeethSegmenter.exe D:\Temp\uploads\Upper\Upper.stl --jaw upper` (then the same for Lower), the same arguments as before
   - `C:/Release/GeometryKernel.exe IdentifyLAT D:/Temp/uploads/`

   The LAT of every tooth shows as a green line with blue points. Drag a blue point to move the line; it is saved into that tooth's JSON file (e.g. `31.json`), in the same layout and with the same number of points as soon as you let go of the mouse (the first time, the exe's original file is copied into an `Original` folder next to it).
3. **Segment** runs:
   - `C:/Release/GeometryKernel.exe Segment D:/Temp/uploads/` (the progress bar says "Separates Teeth and Gum")
   - `C:/Release/GeometryKernel.exe TeethNumber D:/Temp/uploads/`

   The gum (red) and every tooth show as separate pieces with the exe's smooth boundary between them, with the tooth numbers in purple bubbles. New buttons on the right hide or show the upper/lower teeth, gum and numbers.
4. Clicking a button whose step is already done only shows its result again (for example Identify LAT after Segment shows the LAT lines again). If you move a LAT point, press Segment again to make new teeth from the new LAT. Upload a new scan to start over.

## Exit codes

The box at the bottom left lists every exe the last step ran, with its exit code (green = 0, OK; red = anything else). Move the mouse over a line to see the last lines the exe printed. A crash is explained in words, for example:

`exit code 3221225477 (0xC0000005: the exe crashed (memory access violation))`

The backend terminal prints the same lines. Like the Segmentation app, a step is only stopped if its result files are missing: if an exe gives an error code but its files exist, the result is shown and a yellow note says so.

## Where the files are

| Folder / file | Made by |
|---|---|
| `D:\Temp\uploads\Upper\Upper.stl`, `D:\Temp\uploads\Lower\Lower.stl` | File (the scans you uploaded) |
| `D:\Temp\uploads\Upper\Output\` (and `Lower\Output\`) | AutomaticTeethSegmenter.exe and GeometryKernel.exe |

The app finds the exes' result files by looking at which files each exe created or changed in `D:\Temp\uploads\` (sub-folders too), so the exact file names do not matter:

- Identify LAT: the `.json` files, one per tooth (e.g. `31.json`: a list of `[x, y, z]` points round the tooth, the last point the same as the first)
- Segment: the `.stl` files (Gum.stl and one per tooth, e.g. 11.stl)
- TeethNumber: the `.csv` files, two points per tooth (the tooth number comes from the file name). If some are named `...toothline.csv`, only those are used, as in the Segmentation app

Uploading a new scan removes that jaw's `Output` folder.

All paths and the exe names are at the top of `server\server.js` if you ever need to change them.
