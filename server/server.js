// // =====================================================================
// // OrthoSegmenter backend
// //   File          upload the Upper / Lower scans  ->  D:\Temp\uploads\Upper\Upper.stl, D:\Temp\uploads\Lower\Lower.stl
// //   Identify LAT  AutomaticTeethSegmenter.exe (each jaw), then GeometryKernel.exe IdentifyLAT D:/Temp/uploads/
// //   Segment       GeometryKernel.exe Segment D:/Temp/uploads/, then GeometryKernel.exe TeethNumber D:/Temp/uploads/
// // Run it with:  npm run server   (from the OrthoSegmenter folder)
// // =====================================================================
// const express = require("express");
// const cors = require("cors");
// const multer = require("multer");
// const path = require("path");
// const fs = require("fs");
// const { spawn } = require("child_process");
// const { readLatFiles, readNumberFiles, writeLat, describeExitCode } = require("./exeResults");

// const VERSION = "version 11 Dec b: LAT json per tooth, TeethNumber csv";
// const app = express();

// // =====================================================================
// // CONFIG: all paths are here, in one place
// // =====================================================================

// // 5177, so it can run next to the Segmentation app (5174) and OrthoCleaner (5175)
// const PORT = Number(process.env.PORT) || 5177;

// // GeometryKernel.exe: IdentifyLAT, Segment and TeethNumber
// const GEOMETRY_KERNEL_EXE = process.env.GEOMETRY_KERNEL_EXE || "C:/Release/GeometryKernel.exe";

// // teeth segmenter (runs first in Identify LAT, once for each jaw)
// const SEGMENTER_EXE = process.env.SEGMENTER_EXE || "C:/AutomaticTeethSegmenter/AutomaticTeethSegmenter.exe";

// // first argument of GeometryKernel.exe: which job it should do
// const COMMANDS = {
//   lat: "IdentifyLAT",
//   segment: "Segment",
//   numbers: "TeethNumber",
// };

// // working folder of the exes (the uploaded scans are saved here)
// const UPLOAD_DIR = process.env.UPLOAD_DIR || "D:\\Temp\\uploads";

// // second argument of GeometryKernel.exe: the common folder for both jaws
// const EXE_WORK_DIR = process.env.EXE_WORK_DIR || "D:/Temp/uploads/";

// // the jaw folders inside D:\Temp\uploads\ and the scan file names in them
// const JAW_FOLDERS = { upper: "Upper", lower: "Lower" };
// const JAW_FILES = { upper: "Upper.stl", lower: "Lower.stl" };

// // the jaw text after --jaw for AutomaticTeethSegmenter.exe (same as the Segmentation app)
// const SEGMENTER_JAW_ARG = { upper: "upper", lower: "lower" };

// const JAWS = ["upper", "lower"];

// // when an edited LAT is saved, the exe's original file is copied once into this sub-folder
// const BACKUP_DIR_NAME = "Original";

// // =====================================================================

// app.use(cors());
// app.use(express.json({ limit: "20mb" })); // needed to receive the edited LAT curves

// fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// // lets the browser download files from the working folder: /files/Upper/Output/11.stl
// app.use("/files", express.static(UPLOAD_DIR));

// // The paths of one jaw.
// // The jaw folder ENDS WITH A BACKSLASH (D:\Temp\uploads\Upper\),
// // because GeometryKernel.exe adds "Output\" to it without a separator.
// function jawPaths(jaw) {
//   const jawDir = path.join(UPLOAD_DIR, JAW_FOLDERS[jaw]) + path.sep; // D:\Temp\uploads\Upper\
//   return {
//     jawDir,
//     inputFile: path.join(jawDir, JAW_FILES[jaw]), // D:\Temp\uploads\Upper\Upper.stl
//     outputDir: path.join(jawDir, "Output"), // D:\Temp\uploads\Upper\Output
//   };
// }

// // path of a file in the working folder as the browser asks for it: /files/Upper/Output/11.stl
// function fileUrl(full) {
//   return "/files/" + path.relative(UPLOAD_DIR, full).split(path.sep).map(encodeURIComponent).join("/");
// }

// // ---------------- Helpers: what did an exe write? ----------------

// // size and time of every file in a folder and its sub-folders ("Original" backups are skipped)
// function snapshotFiles(dir, result = {}) {
//   if (!fs.existsSync(dir)) return result;
//   for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
//     const full = path.join(dir, entry.name);
//     if (entry.isDirectory()) {
//       if (entry.name !== BACKUP_DIR_NAME) snapshotFiles(full, result);
//     } else {
//       const st = fs.statSync(full);
//       result[full] = `${st.size}-${st.mtimeMs}`;
//     }
//   }
//   return result;
// }

// // the files created or changed since "before", whose names match the pattern
// function changedFiles(dir, before, pattern) {
//   const after = snapshotFiles(dir);
//   return Object.keys(after).filter((f) => pattern.test(path.basename(f)) && before[f] !== after[f]);
// }

// // ---------------- Upload ----------------
// const upload = multer({
//   storage: multer.memoryStorage(),
//   limits: { fileSize: 200 * 1024 * 1024 },
//   fileFilter: (req, file, cb) => {
//     if (path.extname(file.originalname).toLowerCase() !== ".stl") {
//       return cb(new Error("Only .stl files are allowed"));
//     }
//     cb(null, true);
//   },
// });

// app.post("/api/upload", upload.single("file"), (req, res) => {
//   const type = req.body.type; // "upper" or "lower"

//   if (!req.file) return res.status(400).json({ message: "No file received" });
//   if (!JAWS.includes(type)) return res.status(400).json({ message: "Invalid file type" });
//   if (job.running) return res.status(409).json({ message: "Please wait until the running step is finished" });

//   const { jawDir, inputFile, outputDir } = jawPaths(type);
//   fs.mkdirSync(jawDir, { recursive: true });
//   fs.writeFileSync(inputFile, req.file.buffer);

//   // a new scan: the old results no longer match it
//   fs.rmSync(outputDir, { recursive: true, force: true });
//   latSources = {};

//   res.json({ message: `${JAW_FILES[type]} uploaded successfully` });
// });

// // ---------------- Helper: run any exe ----------------
// // Never throws for a bad exit code: it returns { code, codeText, ms, log } so the caller can
// // decide (some exes return an error code even when they did their work).
// // Every run is also added to job.runs, so the page can show each exe and its exit code.
// function runExe(exePath, args, tag) {
//   return new Promise((resolve, reject) => {
//     if (!fs.existsSync(exePath)) {
//       return reject(new Error(`Exe not found: ${exePath}`));
//     }

//     console.log(`[${tag}] RUN:`, exePath, JSON.stringify(args));
//     const started = Date.now();
//     const run = { exe: path.basename(exePath), args, code: null, codeText: "running", ms: 0, tail: "" };
//     job.runs.push(run);

//     const child = spawn(exePath, args, { cwd: path.dirname(exePath) });

//     let log = "";
//     child.stdout.on("data", (d) => {
//       log += d;
//       process.stdout.write(`[${tag}] ${d}`);
//     });
//     child.stderr.on("data", (d) => {
//       log += d;
//       process.stderr.write(`[${tag}] ${d}`);
//     });

//     child.on("error", (err) => {
//       run.codeText = "could not start: " + err.message;
//       reject(new Error(`Could not start ${path.basename(exePath)}: ${err.message}`));
//     });
//     child.on("close", (code, signal) => {
//       run.code = code;
//       run.codeText = describeExitCode(code, signal);
//       run.ms = Date.now() - started;
//       run.tail = log.slice(-600);
//       console.log(`[${tag}] finished in ${(run.ms / 1000).toFixed(1)} s, exit code ${run.codeText}`);
//       resolve({ code, codeText: run.codeText, ms: run.ms, log });
//     });
//   });
// }

// // "GeometryKernel.exe IdentifyLAT stopped with exit code 3221225477 (0xC0000005: ...)"
// function exitMessage(tag, result) {
//   return `${tag} stopped with exit code ${result.codeText}`;
// }

// // ---------------- One step at a time, with progress ----------------
// // the browser reads this status 4 times a second to fill the progress bar
// let job = { running: false, done: false, percent: 0, label: "", error: null, result: null, runs: [], warnings: [] };

// function startJob(res, name, work) {
//   if (job.running) {
//     return res.status(409).json({ message: "Please wait, another step is still running" });
//   }
//   job = { running: true, done: false, percent: 0, label: "Starting...", error: null, result: null, runs: [], warnings: [] };
//   (async () => {
//     try {
//       job.result = await work();
//       job.percent = 100;
//       job.label = `${name} completed`;
//       job.done = true;
//     } catch (err) {
//       console.error(`[${name}] FAILED:`, err.message);
//       job.error = err.message;
//       job.done = true;
//     } finally {
//       job.running = false;
//     }
//   })();
//   res.json({ started: true });
// }

// app.get("/api/job/status", (req, res) => res.json(job));

// function checkUploaded() {
//   for (const jaw of JAWS) {
//     if (!fs.existsSync(jawPaths(jaw).inputFile)) throw new Error(`The ${jaw} scan is not uploaded. Please use File first.`);
//   }
// }

// // ---------------- Identify LAT ----------------
// // remembers where each LAT curve lives, so an edit is written back to the same file and place
// let latSources = {}; // { "upper/11": { file, path, format } }

// async function runIdentifyLat() {
//   checkUploaded();

//   // Step 1: AutomaticTeethSegmenter.exe <scan> --jaw <jaw>, for each jaw
//   for (const [i, jaw] of JAWS.entries()) {
//     const { inputFile, outputDir } = jawPaths(jaw);
//     job.label = `Segmenting ${jaw} jaw...`;
//     job.percent = Math.round((i / 3) * 100);
//     fs.rmSync(outputDir, { recursive: true, force: true });
//     const r = await runExe(SEGMENTER_EXE, [inputFile, "--jaw", SEGMENTER_JAW_ARG[jaw]], `${jaw} segmenter`);
//     if (!fs.existsSync(outputDir)) {
//       throw new Error(`AutomaticTeethSegmenter.exe (${jaw} jaw) made no Output folder. ${exitMessage("It", r)}.`);
//     }
//     if (r.code !== 0) job.warnings.push(`AutomaticTeethSegmenter.exe (${jaw}) ${exitMessage("", r).trim()}, but its Output folder exists, so we went on.`);
//   }

//   // Step 2: GeometryKernel.exe IdentifyLAT D:/Temp/uploads/  (ONE call for both jaws)
//   job.label = "Identifying LAT for upper and lower jaw...";
//   job.percent = 67;
//   const before = snapshotFiles(UPLOAD_DIR);
//   const r = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.lat, EXE_WORK_DIR], COMMANDS.lat);

//   // the JSON files the exe wrote, anywhere in D:\Temp\uploads\ (one per tooth: 11.json, 12.json ...)
//   const files = changedFiles(UPLOAD_DIR, before, /\.json$/i);
//   console.log("[IdentifyLAT] files written:", files);
//   const lat = readLatFiles(files);
//   lat.problems.forEach((p) => job.warnings.push(p));

//   const missing = JAWS.filter((jaw) => lat[jaw].length === 0);
//   if (missing.length > 0) {
//     const why = r.code !== 0 ? exitMessage("GeometryKernel.exe IdentifyLAT", r) : "GeometryKernel.exe IdentifyLAT finished (exit code 0)";
//     throw new Error(`${why}, but no LAT was found for the ${missing.join(" and ")} jaw. Files written: ${files.map((f) => path.basename(f)).join(", ") || "none"}.`);
//   }
//   if (r.code !== 0) job.warnings.push(`${exitMessage("GeometryKernel.exe IdentifyLAT", r)}, but its LAT files exist, so they are shown.`);

//   latSources = {};
//   const out = {};
//   for (const jaw of JAWS) {
//     out[jaw] = lat[jaw].map((c) => {
//       latSources[`${jaw}/${c.id}`] = c.source;
//       return { id: c.id, points: c.points, total: c.total, closedRepeat: c.closedRepeat, file: path.basename(c.source.file) };
//     });
//     console.log(`[IdentifyLAT] ${jaw}: ${out[jaw].length} teeth (${out[jaw].map((c) => c.id).join(" ")})`);
//   }
//   return { lat: out, files: files.map((f) => path.relative(UPLOAD_DIR, f)) };
// }

// app.post("/api/identify-lat", (req, res) => startJob(res, "Identify LAT", runIdentifyLat));

// // ---------------- Save an edited LAT curve ----------------
// // writes the new points into the exe's own file (the original is kept once in an "Original" sub-folder)
// app.post("/api/save-lat", (req, res) => {
//   const { jaw, id, points } = req.body || {};
//   if (!JAWS.includes(jaw)) return res.status(400).json({ message: "Invalid jaw" });
//   if (!/^[1-4][1-8]$/.test(String(id))) return res.status(400).json({ message: "Invalid tooth number" });
//   if (!Array.isArray(points) || points.length < 3 || !points.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) {
//     return res.status(400).json({ message: "Invalid points" });
//   }
//   if (job.running) return res.status(409).json({ message: "Please wait until the running step is finished" });

//   const source = latSources[`${jaw}/${id}`];
//   if (!source || !fs.existsSync(source.file)) {
//     return res.status(400).json({ message: `The LAT file of tooth ${id} was not found. Please run Identify LAT again.` });
//   }

//   try {
//     const backupDir = path.join(path.dirname(source.file), BACKUP_DIR_NAME);
//     const backup = path.join(backupDir, path.basename(source.file));
//     if (!fs.existsSync(backup)) {
//       fs.mkdirSync(backupDir, { recursive: true });
//       fs.copyFileSync(source.file, backup);
//     }
//     writeLat(source, points);
//     console.log(`[save LAT] tooth ${id} saved into ${source.file}`);
//     res.json({ message: `Saved LAT of tooth ${id}` });
//   } catch (err) {
//     res.status(500).json({ message: err.message });
//   }
// });

// // ---------------- Segment (then TeethNumber) ----------------
// async function runSegment() {
//   checkUploaded();
//   if (Object.keys(latSources).length === 0) throw new Error("Please run Identify LAT first");

//   // Step 1: GeometryKernel.exe Segment D:/Temp/uploads/  (separates teeth and gum)
//   job.label = "Separates Teeth and Gum";
//   job.percent = 0;
//   let before = snapshotFiles(UPLOAD_DIR);
//   const r1 = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.segment, EXE_WORK_DIR], COMMANDS.segment);

//   // the STL files (gum and teeth) it wrote, per jaw; the uploaded scan itself is left out
//   const stl = {};
//   for (const jaw of JAWS) {
//     const { jawDir, inputFile } = jawPaths(jaw);
//     const files = changedFiles(jawDir, before, /\.stl$/i).filter((f) => path.normalize(f) !== path.normalize(inputFile));
//     // the same name written twice (e.g. in two folders): keep the newest
//     const byName = {};
//     for (const f of files) {
//       const key = path.basename(f).toLowerCase();
//       if (!byName[key] || fs.statSync(f).mtimeMs > fs.statSync(byName[key]).mtimeMs) byName[key] = f;
//     }
//     stl[jaw] = Object.values(byName)
//       .sort((a, b) => path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true }))
//       .map((f) => ({ name: path.basename(f), url: fileUrl(f) }));
//     console.log(`[Segment] ${jaw}: ${stl[jaw].map((s) => s.name).join(" ") || "no STL files"}`);
//   }
//   const missing = JAWS.filter((jaw) => stl[jaw].length === 0);
//   if (missing.length > 0) {
//     const why = r1.code !== 0 ? exitMessage("GeometryKernel.exe Segment", r1) : "GeometryKernel.exe Segment finished (exit code 0)";
//     throw new Error(`${why}, but it wrote no STL files for the ${missing.join(" and ")} jaw.`);
//   }
//   if (r1.code !== 0) job.warnings.push(`${exitMessage("GeometryKernel.exe Segment", r1)}, but its STL files exist, so they are shown.`);

//   // Step 2: GeometryKernel.exe TeethNumber D:/Temp/uploads/  (CSV files with the tooth numbers)
//   job.label = "Numbering the teeth...";
//   job.percent = 60;
//   before = snapshotFiles(UPLOAD_DIR);
//   const r2 = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.numbers, EXE_WORK_DIR], COMMANDS.numbers);
//   // the CSV files it wrote (two points per tooth, the same files as in the Segmentation app).
//   // When ...toothline.csv files are among them, only those are used (as the Segmentation app did).
//   let numberFiles = changedFiles(UPLOAD_DIR, before, /\.csv$/i);
//   if (numberFiles.some((f) => /toothline\.csv$/i.test(f))) numberFiles = numberFiles.filter((f) => /toothline\.csv$/i.test(f));
//   console.log("[TeethNumber] files written:", numberFiles);
//   const numbers = readNumberFiles(numberFiles);
//   numbers.problems.forEach((p) => job.warnings.push(p));

//   // the teeth are still shown without numbers if this step fails
//   const count = numbers.upper.length + numbers.lower.length;
//   if (count === 0) {
//     job.warnings.push(
//       r2.code !== 0
//         ? `${exitMessage("GeometryKernel.exe TeethNumber", r2)}. No tooth numbers to show.`
//         : `GeometryKernel.exe TeethNumber finished, but no tooth numbers were found. Files written: ${numberFiles.map((f) => path.basename(f)).join(", ") || "none"}.`
//     );
//   } else if (r2.code !== 0) {
//     job.warnings.push(`${exitMessage("GeometryKernel.exe TeethNumber", r2)}, but its number files exist, so they are shown.`);
//   }

//   return { stl, numbers: { upper: numbers.upper, lower: numbers.lower }, numberFiles: numberFiles.map((f) => path.relative(UPLOAD_DIR, f)) };
// }

// app.post("/api/segment", (req, res) => startJob(res, "Segment", runSegment));

// // ---------------- Errors ----------------
// app.use((err, req, res, next) => {
//   res.status(400).json({ message: err.message });
// });

// app.listen(PORT, () => console.log(`OrthoSegmenter backend running on http://localhost:${PORT}  (${VERSION})`));




// =====================================================================
// OrthoSegmenter backend
//   File          upload the Upper / Lower scans  ->  D:\Temp\uploads\Upper\Upper.stl, D:\Temp\uploads\Lower\Lower.stl
//   Clean Model   GeometryKernel.exe CleanModel D:/Temp/uploads/  (the cleaned scan replaces Upper.stl / Lower.stl)
//   Identify LAT  AutomaticTeethSegmenter.exe (each jaw, on the cleaned scan), then GeometryKernel.exe IdentifyLAT D:/Temp/uploads/
//   Segment       GeometryKernel.exe Segment D:/Temp/uploads/, then GeometryKernel.exe TeethNumber D:/Temp/uploads/
// Run it with:  npm run server   (from the OrthoSegmenter folder)
// =====================================================================
const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { readLatFiles, readNumberFiles, writeLat, describeExitCode } = require("./exeResults");

const VERSION = "version 14 Dec c: Clean Model, then Identify LAT on the cleaned scan";
const app = express();

// =====================================================================
// CONFIG: all paths are here, in one place
// =====================================================================

// 5177, so it can run next to the Segmentation app (5174) and OrthoCleaner (5175)
const PORT = Number(process.env.PORT) || 5177;

// GeometryKernel.exe: IdentifyLAT, Segment and TeethNumber
const GEOMETRY_KERNEL_EXE = process.env.GEOMETRY_KERNEL_EXE || "C:/Release/GeometryKernel.exe";

// teeth segmenter (runs first in Identify LAT, once for each jaw)
const SEGMENTER_EXE = process.env.SEGMENTER_EXE || "C:/AutomaticTeethSegmenter/AutomaticTeethSegmenter.exe";

// first argument of GeometryKernel.exe: which job it should do
const COMMANDS = {
  clean: "CleanModel",
  lat: "IdentifyLAT",
  segment: "Segment",
  numbers: "TeethNumber",
};

// working folder of the exes (the uploaded scans are saved here)
const UPLOAD_DIR = process.env.UPLOAD_DIR || "D:\\Temp\\uploads";

// second argument of GeometryKernel.exe: the common folder for both jaws
const EXE_WORK_DIR = process.env.EXE_WORK_DIR || "D:/Temp/uploads/";

// the jaw folders inside D:\Temp\uploads\ and the scan file names in them
const JAW_FOLDERS = { upper: "Upper", lower: "Lower" };
const JAW_FILES = { upper: "Upper.stl", lower: "Lower.stl" };

// the jaw text after --jaw for AutomaticTeethSegmenter.exe (same as the Segmentation app)
const SEGMENTER_JAW_ARG = { upper: "upper", lower: "lower" };

const JAWS = ["upper", "lower"];

// when an edited LAT is saved, the exe's original file is copied once into this sub-folder
const BACKUP_DIR_NAME = "Original";

// =====================================================================

app.use(cors());
app.use(express.json({ limit: "20mb" })); // needed to receive the edited LAT curves

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// lets the browser download files from the working folder: /files/Upper/Output/11.stl
app.use("/files", express.static(UPLOAD_DIR));

// The paths of one jaw.
// The jaw folder ENDS WITH A BACKSLASH (D:\Temp\uploads\Upper\),
// because GeometryKernel.exe adds "Output\" to it without a separator.
function jawPaths(jaw) {
  const jawDir = path.join(UPLOAD_DIR, JAW_FOLDERS[jaw]) + path.sep; // D:\Temp\uploads\Upper\
  const name = path.parse(JAW_FILES[jaw]).name; // Upper
  return {
    jawDir,
    inputFile: path.join(jawDir, JAW_FILES[jaw]), // D:\Temp\uploads\Upper\Upper.stl
    outputDir: path.join(jawDir, "Output"), // D:\Temp\uploads\Upper\Output
    originalFile: path.join(jawDir, `${name}_original.stl`), // the uploaded scan, kept once Upper.stl is the cleaned one
    cleanName: `${name}_clean.stl`, // Upper_clean.stl, written by CleanModel (in Output)
    cleanCopy: path.join(jawDir, `${name}_clean.stl`), // our copy of it in the jaw folder (Output is emptied by the segmenter)
  };
}

// path of a file in the working folder as the browser asks for it: /files/Upper/Output/11.stl
function fileUrl(full) {
  return "/files/" + path.relative(UPLOAD_DIR, full).split(path.sep).map(encodeURIComponent).join("/");
}

// ---------------- Helpers: what did an exe write? ----------------

// size and time of every file in a folder and its sub-folders ("Original" backups are skipped)
function snapshotFiles(dir, result = {}) {
  if (!fs.existsSync(dir)) return result;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== BACKUP_DIR_NAME) snapshotFiles(full, result);
    } else {
      const st = fs.statSync(full);
      result[full] = `${st.size}-${st.mtimeMs}`;
    }
  }
  return result;
}

// the files created or changed since "before", whose names match the pattern
function changedFiles(dir, before, pattern) {
  const after = snapshotFiles(dir);
  return Object.keys(after).filter((f) => pattern.test(path.basename(f)) && before[f] !== after[f]);
}

// ---------------- Upload ----------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (path.extname(file.originalname).toLowerCase() !== ".stl") {
      return cb(new Error("Only .stl files are allowed"));
    }
    cb(null, true);
  },
});

app.post("/api/upload", upload.single("file"), (req, res) => {
  const type = req.body.type; // "upper" or "lower"

  if (!req.file) return res.status(400).json({ message: "No file received" });
  if (!JAWS.includes(type)) return res.status(400).json({ message: "Invalid file type" });
  if (job.running) return res.status(409).json({ message: "Please wait until the running step is finished" });

  const { jawDir, inputFile, outputDir } = jawPaths(type);
  fs.mkdirSync(jawDir, { recursive: true });
  fs.writeFileSync(inputFile, req.file.buffer);

  // a new scan: the old results no longer match it
  fs.rmSync(outputDir, { recursive: true, force: true });
  const { originalFile, cleanCopy } = jawPaths(type);
  fs.rmSync(originalFile, { force: true });
  fs.rmSync(cleanCopy, { force: true });
  latSources = {};

  res.json({ message: `${JAW_FILES[type]} uploaded successfully` });
});

// ---------------- Helper: run any exe ----------------
// Never throws for a bad exit code: it returns { code, codeText, ms, log } so the caller can
// decide (some exes return an error code even when they did their work).
// Every run is also added to job.runs, so the page can show each exe and its exit code.
function runExe(exePath, args, tag) {
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(exePath)) {
      return reject(new Error(`Exe not found: ${exePath}`));
    }

    console.log(`[${tag}] RUN:`, exePath, JSON.stringify(args));
    const started = Date.now();
    const run = { exe: path.basename(exePath), args, code: null, codeText: "running", ms: 0, tail: "" };
    job.runs.push(run);

    const child = spawn(exePath, args, { cwd: path.dirname(exePath) });

    let log = "";
    child.stdout.on("data", (d) => {
      log += d;
      process.stdout.write(`[${tag}] ${d}`);
    });
    child.stderr.on("data", (d) => {
      log += d;
      process.stderr.write(`[${tag}] ${d}`);
    });

    child.on("error", (err) => {
      run.codeText = "could not start: " + err.message;
      reject(new Error(`Could not start ${path.basename(exePath)}: ${err.message}`));
    });
    child.on("close", (code, signal) => {
      run.code = code;
      run.codeText = describeExitCode(code, signal);
      run.ms = Date.now() - started;
      run.tail = log.slice(-600);
      console.log(`[${tag}] finished in ${(run.ms / 1000).toFixed(1)} s, exit code ${run.codeText}`);
      resolve({ code, codeText: run.codeText, ms: run.ms, log });
    });
  });
}

// "GeometryKernel.exe IdentifyLAT stopped with exit code 3221225477 (0xC0000005: ...)"
function exitMessage(tag, result) {
  return `${tag} stopped with exit code ${result.codeText}`;
}

// ---------------- One step at a time, with progress ----------------
// the browser reads this status 4 times a second to fill the progress bar
let job = { running: false, done: false, percent: 0, label: "", error: null, result: null, runs: [], warnings: [] };

function startJob(res, name, work) {
  if (job.running) {
    return res.status(409).json({ message: "Please wait, another step is still running" });
  }
  job = { running: true, done: false, percent: 0, label: "Starting...", error: null, result: null, runs: [], warnings: [] };
  (async () => {
    try {
      job.result = await work();
      job.percent = 100;
      job.label = `${name} completed`;
      job.done = true;
    } catch (err) {
      console.error(`[${name}] FAILED:`, err.message);
      job.error = err.message;
      job.done = true;
    } finally {
      job.running = false;
    }
  })();
  res.json({ started: true });
}

app.get("/api/job/status", (req, res) => res.json(job));

function checkUploaded() {
  for (const jaw of JAWS) {
    if (!fs.existsSync(jawPaths(jaw).inputFile)) throw new Error(`The ${jaw} scan is not uploaded. Please use File first.`);
  }
}

// ---------------- Clean Model ----------------
// a file in a folder, whatever the upper/lower case of its name
function findFile(dir, fileName) {
  if (!fs.existsSync(dir)) return null;
  const hit = fs.readdirSync(dir).find((f) => f.toLowerCase() === fileName.toLowerCase());
  return hit ? path.join(dir, hit) : null;
}

// GeometryKernel.exe CleanModel D:/Temp/uploads/  (ONE call for both jaws, the same as the Segmentation app)
async function runCleanModel() {
  checkUploaded();

  const before = {};
  for (const jaw of JAWS) {
    const { jawDir, inputFile, originalFile, outputDir, cleanName, cleanCopy } = jawPaths(jaw);
    // always clean the scan as it was uploaded (Upper_original.stl keeps it once Upper.stl is the cleaned one)
    if (fs.existsSync(originalFile)) fs.copyFileSync(originalFile, inputFile);
    else fs.copyFileSync(inputFile, originalFile);
    // old results no longer match
    fs.rmSync(outputDir, { recursive: true, force: true });
    fs.rmSync(cleanCopy, { force: true });
    const old = findFile(jawDir, cleanName);
    if (old) fs.rmSync(old, { force: true });
    fs.mkdirSync(outputDir, { recursive: true }); // the exe writes into Output
    before[jaw] = snapshotFiles(jawDir);
  }
  latSources = {};

  job.label = "Cleaning upper and lower jaw...";
  const r = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.clean, EXE_WORK_DIR], COMMANDS.clean);

  const files = {};
  for (const jaw of JAWS) {
    const { jawDir, inputFile, outputDir, cleanName, cleanCopy } = jawPaths(jaw);
    // Upper_clean.stl in Output (or in the jaw folder); else the newest new STL in Output
    let found = findFile(outputDir, cleanName) || findFile(jawDir, cleanName);
    if (!found) {
      const fresh = changedFiles(outputDir, before[jaw], /\.stl$/i);
      fresh.sort((a, b) => fs.statSync(b).mtimeMs - fs.statSync(a).mtimeMs);
      found = fresh[0] || null;
    }
    if (!found || fs.statSync(found).size === 0) {
      const why = r.code !== 0 ? exitMessage("GeometryKernel.exe CleanModel", r) : "GeometryKernel.exe CleanModel finished (exit code 0)";
      throw new Error(`${why}, but it made no cleaned scan for the ${jaw} jaw.`);
    }
    console.log(`[CleanModel] ${jaw}: cleaned scan is ${found}`);

    // keep a copy next to the scan (the segmenter empties Output), and from now on the exes
    // work on the cleaned scan: it replaces Upper.stl / Lower.stl (the upload stays as Upper_original.stl)
    if (path.normalize(found) !== path.normalize(cleanCopy)) fs.copyFileSync(found, cleanCopy);
    fs.copyFileSync(cleanCopy, inputFile);
    files[jaw] = fileUrl(cleanCopy);
  }
  if (r.code !== 0) console.warn(`[CleanModel] ${exitMessage("GeometryKernel.exe CleanModel", r)}, but the cleaned scans exist, so it is accepted.`);
  return { files };
}

app.post("/api/clean-model", (req, res) => startJob(res, "Clean Model", runCleanModel));

// ---------------- Identify LAT ----------------
// remembers where each LAT curve lives, so an edit is written back to the same file and place
let latSources = {}; // { "upper/11": { file, path, format } }

async function runIdentifyLat() {
  checkUploaded();
  for (const jaw of JAWS) {
    if (!fs.existsSync(jawPaths(jaw).cleanCopy)) throw new Error("Please run Clean Model first");
  }

  // Step 1: AutomaticTeethSegmenter.exe <scan> --jaw <jaw>, for each jaw.
  // <scan> is Upper.stl / Lower.stl, which Clean Model replaced with the cleaned scan
  for (const [i, jaw] of JAWS.entries()) {
    const { inputFile, outputDir, cleanCopy } = jawPaths(jaw);
    fs.copyFileSync(cleanCopy, inputFile); // the segmenter's input is the cleaned scan
    //  if (fs.existsSync(cleanCopy)) fs.copyFileSync(cleanCopy, inputFile); // cleaned scan if Clean Model ran, else the upload
    job.label = `Segmenting ${jaw} jaw...`;
    job.percent = Math.round((i / 3) * 100);
    fs.rmSync(outputDir, { recursive: true, force: true });
    const r = await runExe(SEGMENTER_EXE, [inputFile, "--jaw", SEGMENTER_JAW_ARG[jaw]], `${jaw} segmenter`);
    if (!fs.existsSync(outputDir)) {
      throw new Error(`AutomaticTeethSegmenter.exe (${jaw} jaw) made no Output folder. ${exitMessage("It", r)}.`);
    }
    if (r.code !== 0) job.warnings.push(`AutomaticTeethSegmenter.exe (${jaw}) ${exitMessage("", r).trim()}, but its Output folder exists, so we went on.`);
  }

  // Step 2: GeometryKernel.exe IdentifyLAT D:/Temp/uploads/  (ONE call for both jaws)
  job.label = "Identifying LAT for upper and lower jaw...";
  job.percent = 67;
  const before = snapshotFiles(UPLOAD_DIR);
  const r = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.lat, EXE_WORK_DIR], COMMANDS.lat);

  // the JSON files the exe wrote, anywhere in D:\Temp\uploads\ (one per tooth: 11.json, 12.json ...)
  const files = changedFiles(UPLOAD_DIR, before, /\.json$/i);
  console.log("[IdentifyLAT] files written:", files);
  const lat = readLatFiles(files);
  lat.problems.forEach((p) => job.warnings.push(p));

  const missing = JAWS.filter((jaw) => lat[jaw].length === 0);
  if (missing.length > 0) {
    const why = r.code !== 0 ? exitMessage("GeometryKernel.exe IdentifyLAT", r) : "GeometryKernel.exe IdentifyLAT finished (exit code 0)";
    throw new Error(`${why}, but no LAT was found for the ${missing.join(" and ")} jaw. Files written: ${files.map((f) => path.basename(f)).join(", ") || "none"}.`);
  }
  if (r.code !== 0) job.warnings.push(`${exitMessage("GeometryKernel.exe IdentifyLAT", r)}, but its LAT files exist, so they are shown.`);

  latSources = {};
  const out = {};
  for (const jaw of JAWS) {
    out[jaw] = lat[jaw].map((c) => {
      latSources[`${jaw}/${c.id}`] = c.source;
      return { id: c.id, points: c.points, total: c.total, closedRepeat: c.closedRepeat, file: path.basename(c.source.file) };
    });
    console.log(`[IdentifyLAT] ${jaw}: ${out[jaw].length} teeth (${out[jaw].map((c) => c.id).join(" ")})`);
  }
  return { lat: out, files: files.map((f) => path.relative(UPLOAD_DIR, f)) };
}

app.post("/api/identify-lat", (req, res) => startJob(res, "Identify LAT", runIdentifyLat));

// ---------------- Save an edited LAT curve ----------------
// writes the new points into the exe's own file (the original is kept once in an "Original" sub-folder)
app.post("/api/save-lat", (req, res) => {
  const { jaw, id, points } = req.body || {};
  if (!JAWS.includes(jaw)) return res.status(400).json({ message: "Invalid jaw" });
  if (!/^[1-4][1-8]$/.test(String(id))) return res.status(400).json({ message: "Invalid tooth number" });
  if (!Array.isArray(points) || points.length < 3 || !points.every((p) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite))) {
    return res.status(400).json({ message: "Invalid points" });
  }
  if (job.running) return res.status(409).json({ message: "Please wait until the running step is finished" });

  const source = latSources[`${jaw}/${id}`];
  if (!source || !fs.existsSync(source.file)) {
    return res.status(400).json({ message: `The LAT file of tooth ${id} was not found. Please run Identify LAT again.` });
  }

  try {
    const backupDir = path.join(path.dirname(source.file), BACKUP_DIR_NAME);
    const backup = path.join(backupDir, path.basename(source.file));
    if (!fs.existsSync(backup)) {
      fs.mkdirSync(backupDir, { recursive: true });
      fs.copyFileSync(source.file, backup);
    }
    writeLat(source, points);
    console.log(`[save LAT] tooth ${id} saved into ${source.file}`);
    res.json({ message: `Saved LAT of tooth ${id}` });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// ---------------- Segment (then TeethNumber) ----------------
async function runSegment() {
  checkUploaded();
  if (Object.keys(latSources).length === 0) throw new Error("Please run Identify LAT first");

  // Step 1: GeometryKernel.exe Segment D:/Temp/uploads/  (separates teeth and gum)
  job.label = "Separates Teeth and Gum";
  job.percent = 0;
  let before = snapshotFiles(UPLOAD_DIR);
  const r1 = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.segment, EXE_WORK_DIR], COMMANDS.segment);

  // the STL files (gum and teeth) it wrote, per jaw; the uploaded scan itself is left out
  const stl = {};
  for (const jaw of JAWS) {
    const { jawDir, inputFile } = jawPaths(jaw);
    // const files = changedFiles(jawDir, before, /\.stl$/i).filter((f) => path.normalize(f) !== path.normalize(inputFile));
    const files = changedFiles(jawDir, before, /\.stl$/i)
  .filter((f) => path.normalize(f) !== path.normalize(inputFile))
  .filter((f) => !/^gum_(left|right)\.stl$/i.test(path.basename(f))); // only Gum.stl is the gum
    // the same name written twice (e.g. in two folders): keep the newest
    const byName = {};
    for (const f of files) {
      const key = path.basename(f).toLowerCase();
      if (!byName[key] || fs.statSync(f).mtimeMs > fs.statSync(byName[key]).mtimeMs) byName[key] = f;
    }
    stl[jaw] = Object.values(byName)
      .sort((a, b) => path.basename(a).localeCompare(path.basename(b), undefined, { numeric: true }))
      .map((f) => ({ name: path.basename(f), url: fileUrl(f) }));
    console.log(`[Segment] ${jaw}: ${stl[jaw].map((s) => s.name).join(" ") || "no STL files"}`);
  }
  const missing = JAWS.filter((jaw) => stl[jaw].length === 0);
  if (missing.length > 0) {
    const why = r1.code !== 0 ? exitMessage("GeometryKernel.exe Segment", r1) : "GeometryKernel.exe Segment finished (exit code 0)";
    throw new Error(`${why}, but it wrote no STL files for the ${missing.join(" and ")} jaw.`);
  }
  if (r1.code !== 0) job.warnings.push(`${exitMessage("GeometryKernel.exe Segment", r1)}, but its STL files exist, so they are shown.`);

  // Step 2: GeometryKernel.exe TeethNumber D:/Temp/uploads/  (CSV files with the tooth numbers)
  job.label = "Numbering the teeth...";
  job.percent = 60;
  before = snapshotFiles(UPLOAD_DIR);
  const r2 = await runExe(GEOMETRY_KERNEL_EXE, [COMMANDS.numbers, EXE_WORK_DIR], COMMANDS.numbers);
  // the CSV files it wrote (two points per tooth, the same files as in the Segmentation app).
  // When ...toothline.csv files are among them, only those are used (as the Segmentation app did).
  let numberFiles = changedFiles(UPLOAD_DIR, before, /\.csv$/i);
  if (numberFiles.some((f) => /toothline\.csv$/i.test(f))) numberFiles = numberFiles.filter((f) => /toothline\.csv$/i.test(f));
  console.log("[TeethNumber] files written:", numberFiles);
  const numbers = readNumberFiles(numberFiles);
  numbers.problems.forEach((p) => job.warnings.push(p));

  // the teeth are still shown without numbers if this step fails
  const count = numbers.upper.length + numbers.lower.length;
  if (count === 0) {
    job.warnings.push(
      r2.code !== 0
        ? `${exitMessage("GeometryKernel.exe TeethNumber", r2)}. No tooth numbers to show.`
        : `GeometryKernel.exe TeethNumber finished, but no tooth numbers were found. Files written: ${numberFiles.map((f) => path.basename(f)).join(", ") || "none"}.`
    );
  } else if (r2.code !== 0) {
    job.warnings.push(`${exitMessage("GeometryKernel.exe TeethNumber", r2)}, but its number files exist, so they are shown.`);
  }

  return { stl, numbers: { upper: numbers.upper, lower: numbers.lower }, numberFiles: numberFiles.map((f) => path.relative(UPLOAD_DIR, f)) };
}

app.post("/api/segment", (req, res) => startJob(res, "Segment", runSegment));

// ---------------- Errors ----------------
app.use((err, req, res, next) => {
  res.status(400).json({ message: err.message });
});

app.listen(PORT, () => console.log(`OrthoSegmenter backend running on http://localhost:${PORT}  (${VERSION})`));

//handleIdentifyLat
// 
    // if (!hasClean) {
    //   setProgress(null);
    //   setMessage("Please run Clean Model first");
    //   return;
    // }



//runIdentifyLat  delete this
// //  for (const jaw of JAWS) {
//     if (!fs.existsSync(jawPaths(jaw).cleanCopy)) throw new Error("Please run Clean Model first");
//   }

//    fs.copyFileSync(cleanCopy, inputFile); // the segmenter's input is the cleaned scan


//    if (fs.existsSync(cleanCopy)) fs.copyFileSync(cleanCopy, inputFile); // cleaned scan if Clean Model ran, else the upload