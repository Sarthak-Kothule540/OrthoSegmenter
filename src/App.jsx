// import { useCallback, useRef, useState } from "react";
// import TopBar from "./TopBar.jsx";
// import Viewer from "./Viewer.jsx";
// import VisibilityButtons from "./VisibilityButtons.jsx";

// import { parseStl } from "./stlUtils.js";
// import { makeLatCurves, makeToothLabels, saveLatCurve } from "./latUtils.js";

// // the OrthoSegmenter backend (server/server.js)
// const BACKEND_URL = "http://localhost:5177";
// const NO_JAWS = { upper: null, lower: null };
// const NO_LISTS = { upper: [], lower: [] };
// const ALL_VISIBLE = { upperTeeth: true, upperGum: true, lowerTeeth: true, lowerGum: true };
// // const STEP_NAMES = { lat: "Identify LAT", segment: "Segment" };

// export default function App() {
//   const [upper, setUpper] = useState({ name: "", geo: null });
//   const [lower, setLower] = useState({ name: "", geo: null });
//   const [showUpper, setShowUpper] = useState(true);
//   const [showLower, setShowLower] = useState(true);
//   const [busy, setBusy] = useState(null); // the step that is running ("lat" or "segment"), or null
//   const [shownStep, setShownStep] = useState(null); // whose result is shown: "lat", "segment" or null
//   const [progress, setProgress] = useState(null); // { percent, label } or null
//   const [message, setMessage] = useState("");
//   const [viewRequest, setViewRequest] = useState(null);
//   // const [exeReport, setExeReport] = useState(null); // { step, runs, warnings } of the last step

//   // Identify LAT result: the editable LAT of every tooth
//   const [latCurves, setLatCurves] = useState(NO_LISTS);
//   const latCurvesRef = useRef(latCurves); // the newest curves, also between two screen updates
//   latCurvesRef.current = latCurves;

//   // Segment result: gum and teeth of each jaw, and the tooth numbers
//   const [segParts, setSegParts] = useState(NO_JAWS);
//   const [segVisible, setSegVisible] = useState(ALL_VISIBLE);
//   const [toothLabels, setToothLabels] = useState(NO_LISTS);
//   const [showNumbers, setShowNumbers] = useState(true);

//   const hasLat = latCurves.upper.length + latCurves.lower.length > 0;
//   const hasSegment = !!(segParts.upper || segParts.lower);

//   // ---------------- File: show the scan and send it to the backend ----------------
//   const handleFile = async (type, file) => {
//     const geo = parseStl(await file.arrayBuffer());
//     if (type === "upper") {
//       setUpper({ name: file.name, geo });
//       setShowUpper(true);
//     } else {
//       setLower({ name: file.name, geo });
//       setShowLower(true);
//     }
//     // a new scan: the old LAT and the old separated parts no longer match it
//     setLatCurves(NO_LISTS);
//     latCurvesRef.current = NO_LISTS;
//     setSegParts(NO_JAWS);
//     setToothLabels(NO_LISTS);
//     setSegVisible(ALL_VISIBLE);
//     setShownStep(null);
//     // setExeReport(null);
//     setMessage("");
//     setProgress(null);

//     try {
//       const formData = new FormData();
//       formData.append("file", file);
//       formData.append("type", type);
//       const res = await fetch(`${BACKEND_URL}/api/upload`, { method: "POST", body: formData });
//       const result = await res.json();
//       if (!res.ok) setMessage(result.message);
//     } catch (err) {
//       setMessage("File loaded in viewer, but backend upload failed. Is the OrthoSegmenter server running?");
//     }
//   };

//   // asks the backend for the progress 4 times a second until the job is done.
//   // The exe gives no progress of its own, so the bar climbs 1% at a time by itself
//   // (never past 99) and only reaches 100% when the job is really done.
//   // Every answer also carries the exes that ran and their exit codes (shown at the bottom left).
//   const waitForJob = () =>
//     new Promise((resolve, reject) => {
//       let shown = 0;
//       let target = 0;
//       let label = "Starting...";
//       let stopped = false;
//       let lastStep = Date.now();

//       const timer = setInterval(() => {
//         if (stopped) return;
//         const now = Date.now();
//         const waitMs = 500 + shown * 40; // slower near the end
//         if (shown < target) {
//           shown++;
//           lastStep = now;
//         } else if (shown < 99 && now - lastStep >= waitMs) {
//           shown++;
//           lastStep = now;
//         } else {
//           return;
//         }
//         setProgress({ percent: shown, label });
//       }, 25);

//       (async () => {
//         while (!stopped) {
//           await new Promise((r) => setTimeout(r, 250));
//           try {
//             const res = await fetch(`${BACKEND_URL}/api/job/status`);
//             const job = await res.json();
//             // setExeReport({ step: STEP_NAMES[step], runs: job.runs || [], warnings: job.warnings || [] });
//             if (job.error) throw new Error(job.error);
//             target = Math.max(target, job.percent || 0);
//             if (job.label) label = job.label;
//             if (job.done) {
//               stopped = true;
//               clearInterval(timer);
//               setProgress({ percent: 100, label });
//               resolve(job);
//               return;
//             }
//           } catch (err) {
//             stopped = true;
//             clearInterval(timer);
//             reject(err);
//             return;
//           }
//         }
//       })();
//     });

//   // runs one step on the backend with the progress bar; returns the finished job, or null
//   const runStep = async (step, url) => {
//     setBusy(step);
//     setMessage("");
//     // setExeReport(null);
//     setProgress({ percent: 0, label: "Starting..." });
//     try {
//       const res = await fetch(`${BACKEND_URL}${url}`, { method: "POST" });
//       const started = await res.json();
//       if (!res.ok) throw new Error(started.message);
//       return await waitForJob();
//     } catch (err) {
//       setProgress(null);
//       setMessage(err.message === "Failed to fetch" ? "No answer from the backend. Is the OrthoSegmenter server running?" : err.message);
//       setBusy(null);
//       return null;
//     }
//   };

//   // after a step: the warnings (exit code not 0 but files found ...) go to the top bar too
//   // const finishStep = (job) => {
//   //   if (job.warnings && job.warnings.length) setMessage(job.warnings.join("  "));
//   //   setTimeout(() => setProgress(null), 2000); // keep the green "completed" bar for 2 seconds
//   // };

//     const finishStep = () => {
//     setTimeout(() => setProgress(null), 2000); // keep the green "completed" bar for 2 seconds
//   };


//   // ---------------- Identify LAT button ----------------
//   const handleIdentifyLat = async () => {
//     if (busy) return;
//     if (hasLat) {
//       // already done: only show its result again (upload a new scan to run it again)
//       setMessage("");
//       setShownStep("lat");
//       return;
//     }
//     if (!upper.geo || !lower.geo) {
//       setProgress(null);
//       setMessage("Please upload both Upper and Lower scan models first");
//       return;
//     }

//     const job = await runStep("lat", "/api/identify-lat");
//     if (!job) return;
//     try {
//       const curves = { upper: makeLatCurves(job.result.lat.upper), lower: makeLatCurves(job.result.lat.lower) };
//       latCurvesRef.current = curves;
//       setLatCurves(curves);
//       setSegParts(NO_JAWS); // back to the raw scans
//       setToothLabels(NO_LISTS);
//       setSegVisible(ALL_VISIBLE);
//       setShownStep("lat");
//       finishStep(job);
//     } catch (err) {
//       setProgress(null);
//       setMessage(err.message);
//     } finally {
//       setBusy(null);
//     }
//   };

//   // ---------------- Segment button (separates teeth and gum, then the tooth numbers) ----------------
//   const loadStlParts = (list, stamp) =>
//     Promise.all(
//       (list || []).map(async (f) => {
//         const res = await fetch(`${BACKEND_URL}${f.url}?t=${stamp}`);
//         if (!res.ok) throw new Error(`${f.name} could not be loaded (status ${res.status})`);
//         return { name: f.name, geo: parseStl(await res.arrayBuffer()) };
//       })
//     );

//   const handleSegment = async () => {
//     if (busy) return;
//     if (hasSegment) {
//       setMessage("");
//       setShownStep("segment");
//       return;
//     }
//     if (!hasLat) {
//       setProgress(null);
//       setMessage("Please run Identify LAT first");
//       return;
//     }

//     const job = await runStep("segment", "/api/segment");
//     if (!job) return;
//     try {
//       const stamp = Date.now();
//       // gum and teeth of both jaws download at the same time
//       const [u, l] = await Promise.all([loadStlParts(job.result.stl.upper, stamp), loadStlParts(job.result.stl.lower, stamp)]);
//       setSegParts({ upper: u, lower: l });
//       setSegVisible(ALL_VISIBLE); // the four buttons start with everything visible
//       setToothLabels({ upper: makeToothLabels(job.result.numbers.upper), lower: makeToothLabels(job.result.numbers.lower) });
//       setShowNumbers(true);
//       setShownStep("segment");
//       finishStep(job);
//     } catch (err) {
//       setProgress(null);
//       setMessage(err.message);
//     } finally {
//       setBusy(null);
//     }
//   };

//   // ---------------- Editing the LAT: drag a blue point over the scan ----------------
//   const dragRef = useRef(null); // { jaw, id, index, moved }
//   const [dragging, setDragging] = useState(false);

//   const startDrag = (jaw, id, index) => {
//     dragRef.current = { jaw, id, index, moved: false };
//     setDragging(true);
//   };

//   // moves the dragged point to the surface point under the mouse
//   const moveDrag = (point) => {
//     const d = dragRef.current;
//     if (!d) return;
//     const current = latCurvesRef.current;
//     const curve = current[d.jaw].find((c) => c.id === d.id);
//     if (!curve) return;
//     d.moved = true;
//     const points = curve.points.map((p, i) => (i === d.index ? point.clone() : p));
//     latCurvesRef.current = { ...current, [d.jaw]: current[d.jaw].map((c) => (c.id === d.id ? { ...c, points } : c)) };
//     setLatCurves(latCurvesRef.current);
//   };

//   // when the mouse button is released: save the edited LAT into the exe's file
//   const endDrag = useCallback(async () => {
//     const d = dragRef.current;
//     dragRef.current = null;
//     setDragging(false);
//     if (!d || !d.moved) return; // nothing was changed

//     // the old Segment result was made from the old LAT, so Segment must run again
//     setSegParts(NO_JAWS);
//     setToothLabels(NO_LISTS);
//     try {
//       const curve = latCurvesRef.current[d.jaw].find((c) => c.id === d.id);
//       const result = await saveLatCurve(BACKEND_URL, d.jaw, curve);
//       setMessage(result.message);
//       setTimeout(() => setMessage((m) => (m === result.message ? "" : m)), 2000);
//           } catch (err) {
//       const text = `Could not save the LAT: ${err.message}`;
//       setMessage(text);
//       setTimeout(() => setMessage((m) => (m === text ? "" : m)), 2000);
//     }
   
//   }, []);

//   const showSeg = shownStep === "segment";

//   return (
//     <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
//       <TopBar
//         upperName={upper.name}
//         lowerName={lower.name}
//         onUpperSelected={(file) => handleFile("upper", file)}
//         onLowerSelected={(file) => handleFile("lower", file)}
//         onIdentifyLat={handleIdentifyLat}
//         onSegment={handleSegment}
//         shownStep={shownStep}
//         busy={busy}
//         progress={progress}
//         message={message}
//         onViewChange={(name) => setViewRequest({ name, id: Date.now() })}
//       />

//       {/* position: relative lets the buttons float over the 3D area */}
//       <div style={{ flex: 1, position: "relative", minHeight: 0 }}>
//         <Viewer
//           upperGeo={upper.geo}
//           lowerGeo={lower.geo}
//           showUpper={showUpper}
//           showLower={showLower}
//           viewRequest={viewRequest}
//           latCurves={shownStep === "lat" ? latCurves : NO_LISTS}
//           segParts={showSeg ? segParts : NO_JAWS}
//           segVisible={segVisible}
//           toothLabels={showSeg ? toothLabels : NO_LISTS}
//           showNumbers={showNumbers}
//           dragging={dragging}
//           onStartDrag={startDrag}
//           onMoveDrag={moveDrag}
//           onEndDrag={endDrag}
//         />
//         <VisibilityButtons
//           showUpper={showUpper}
//           showLower={showLower}
//           hasUpper={!!upper.geo}
//           hasLower={!!lower.geo}
//           onToggleUpper={() => setShowUpper((v) => !v)}
//           onToggleLower={() => setShowLower((v) => !v)}
//           segmentedUpper={showSeg && !!segParts.upper}
//           segmentedLower={showSeg && !!segParts.lower}
//           segVisible={segVisible}
//           onToggleSeg={(key) => setSegVisible((prev) => ({ ...prev, [key]: !prev[key] }))}
//           hasNumbers={showSeg && toothLabels.upper.length + toothLabels.lower.length > 0}
//           showNumbers={showNumbers}
//           onToggleNumbers={() => setShowNumbers((v) => !v)}
//         />
       
//       </div>
//     </div>
//   );
// }







import { useCallback, useRef, useState } from "react";
import TopBar from "./TopBar.jsx";
import Viewer from "./Viewer.jsx";
import VisibilityButtons from "./VisibilityButtons.jsx";
import { parseStl } from "./stlUtils.js";
import { makeLatCurves, makeToothLabels, saveLatCurve } from "./latUtils.js";

// the OrthoSegmenter backend (server/server.js)
const BACKEND_URL = "http://localhost:5177";
const NO_JAWS = { upper: null, lower: null };
const NO_LISTS = { upper: [], lower: [] };
const ALL_VISIBLE = { upperTeeth: true, upperGum: true, lowerTeeth: true, lowerGum: true };

export default function App() {
  const [upper, setUpper] = useState({ name: "", geo: null });
  const [lower, setLower] = useState({ name: "", geo: null });
  const [showUpper, setShowUpper] = useState(true);
  const [showLower, setShowLower] = useState(true);
  const [busy, setBusy] = useState(null); // the step that is running ("clean", "lat" or "segment"), or null
  const [shownStep, setShownStep] = useState(null); // whose result is shown: "clean", "lat", "segment" or null
  const [progress, setProgress] = useState(null); // { percent, label } or null
  const [message, setMessage] = useState("");
  const [viewRequest, setViewRequest] = useState(null);

  // Identify LAT result: the editable LAT of every tooth
  const [latCurves, setLatCurves] = useState(NO_LISTS);
  const latCurvesRef = useRef(latCurves); // the newest curves, also between two screen updates
  latCurvesRef.current = latCurves;

  // Segment result: gum and teeth of each jaw, and the tooth numbers
  const [segParts, setSegParts] = useState(NO_JAWS);
  const [segVisible, setSegVisible] = useState(ALL_VISIBLE);
  const [toothLabels, setToothLabels] = useState(NO_LISTS);
  const [showNumbers, setShowNumbers] = useState(true);
    // the gum and teeth STL files Segment wrote ({ name, url } per jaw), saved by Export
  const [segFiles, setSegFiles] = useState(NO_LISTS);

  // Clean Model result: the cleaned scan of each jaw (shown instead of the upload from then on)
  const [cleaned, setCleaned] = useState(NO_JAWS);
  const hasClean = !!(cleaned.upper && cleaned.lower);

  const hasLat = latCurves.upper.length + latCurves.lower.length > 0;
  const hasSegment = !!(segParts.upper || segParts.lower);

  // ---------------- File: show the scan and send it to the backend ----------------
  const handleFile = async (type, file) => {
    const geo = parseStl(await file.arrayBuffer());
    if (type === "upper") {
      setUpper({ name: file.name, geo });
      setShowUpper(true);
    } else {
      setLower({ name: file.name, geo });
      setShowLower(true);
    }
    // a new scan: the old cleaned scan, LAT and separated parts no longer match it
    setCleaned(NO_JAWS);
    setLatCurves(NO_LISTS);
    latCurvesRef.current = NO_LISTS;
    setSegParts(NO_JAWS);
    setSegFiles(NO_LISTS);
    setToothLabels(NO_LISTS);
    setSegVisible(ALL_VISIBLE);
    setShownStep(null);
    setMessage("");
    setProgress(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type);
      const res = await fetch(`${BACKEND_URL}/api/upload`, { method: "POST", body: formData });
      const result = await res.json();
      if (!res.ok) setMessage(result.message);
    } catch (err) {
      setMessage("File loaded in viewer, but backend upload failed. Is the OrthoSegmenter server running?");
    }
  };

  // asks the backend for the progress 4 times a second until the job is done.
  // The exe gives no progress of its own, so the bar climbs 1% at a time by itself
  // (never past 99) and only reaches 100% when the job is really done.
  const waitForJob = () =>
    new Promise((resolve, reject) => {
      let shown = 0;
      let target = 0;
      let label = "Starting...";
      let stopped = false;
      let lastStep = Date.now();

      const timer = setInterval(() => {
        if (stopped) return;
        const now = Date.now();
        const waitMs = 500 + shown * 40; // slower near the end
        if (shown < target) {
          shown++;
          lastStep = now;
        } else if (shown < 99 && now - lastStep >= waitMs) {
          shown++;
          lastStep = now;
        } else {
          return;
        }
        setProgress({ percent: shown, label });
      }, 25);

      (async () => {
        while (!stopped) {
          await new Promise((r) => setTimeout(r, 250));
          try {
            const res = await fetch(`${BACKEND_URL}/api/job/status`);
            const job = await res.json();
            if (job.error) throw new Error(job.error);
            target = Math.max(target, job.percent || 0);
            if (job.label) label = job.label;
            if (job.done) {
              stopped = true;
              clearInterval(timer);
              setProgress({ percent: 100, label });
              resolve(job);
              return;
            }
          } catch (err) {
            stopped = true;
            clearInterval(timer);
            reject(err);
            return;
          }
        }
      })();
    });

  // runs one step on the backend with the progress bar; returns the finished job, or null
  const runStep = async (step, url) => {
    setBusy(step);
    setMessage("");
    setProgress({ percent: 0, label: "Starting..." });
    try {
      const res = await fetch(`${BACKEND_URL}${url}`, { method: "POST" });
      const started = await res.json();
      if (!res.ok) throw new Error(started.message);
      return await waitForJob();
    } catch (err) {
      setProgress(null);
      setMessage(err.message === "Failed to fetch" ? "No answer from the backend. Is the OrthoSegmenter server running?" : err.message);
      setBusy(null);
      return null;
    }
  };

  // after a step (the exit codes are only printed in the backend terminal)
  const finishStep = () => {
    setTimeout(() => setProgress(null), 2000); // keep the green "completed" bar for 2 seconds
  };

  // ---------------- Clean Model button ----------------
  const loadStl = async (url) => {
    const res = await fetch(`${BACKEND_URL}${url}?t=${Date.now()}`);
    if (!res.ok) throw new Error(`The cleaned scan could not be loaded (status ${res.status})`);
    return parseStl(await res.arrayBuffer());
  };

  const handleCleanModel = async () => {
    if (busy) return;
    if (hasClean) {
      // already done: only show its result again (upload a new scan to run it again)
      setMessage("");
      setShownStep("clean");
      return;
    }
    if (!upper.geo || !lower.geo) {
      setProgress(null);
      setMessage("Please upload both Upper and Lower scan models first");
      return;
    }

    const job = await runStep("clean", "/api/clean-model");
    if (!job) return;
    try {
      // both cleaned scans download at the same time
      const [u, l] = await Promise.all([loadStl(job.result.files.upper), loadStl(job.result.files.lower)]);
      setCleaned({ upper: u, lower: l });
      // the old LAT and separated parts belong to the scan before cleaning
      setLatCurves(NO_LISTS);
      latCurvesRef.current = NO_LISTS;
      setSegParts(NO_JAWS);
      setSegFiles(NO_LISTS);
      setToothLabels(NO_LISTS);
      setSegVisible(ALL_VISIBLE);
      setShownStep("clean");
      finishStep(job);
    } catch (err) {
      setProgress(null);
      setMessage(err.message);
    } finally {
      setBusy(null);
    }
  };

  // ---------------- Identify LAT button ----------------
  const handleIdentifyLat = async () => {
    if (busy) return;
    if (hasLat) {
      // already done: only show its result again (upload a new scan to run it again)
      setMessage("");
      setShownStep("lat");
      return;
    }
    if (!upper.geo || !lower.geo) {
      setProgress(null);
      setMessage("Please upload both Upper and Lower scan models first");
      return;
    }
    if (!hasClean) {
      setProgress(null);
      setMessage("Please run Clean Model first");
      return;
    }

    const job = await runStep("lat", "/api/identify-lat");
    if (!job) return;
    try {
      const curves = { upper: makeLatCurves(job.result.lat.upper), lower: makeLatCurves(job.result.lat.lower) };
      latCurvesRef.current = curves;
      setLatCurves(curves);
      setSegParts(NO_JAWS); // back to the raw scans
      setSegFiles(NO_LISTS);
      setToothLabels(NO_LISTS);
      setSegVisible(ALL_VISIBLE);
      setShownStep("lat");
      finishStep(job);
    } catch (err) {
      setProgress(null);
      setMessage(err.message);
    } finally {
      setBusy(null);
    }
  };

  // ---------------- Segment button (separates teeth and gum, then the tooth numbers) ----------------
  const loadStlParts = (list, stamp) =>
    Promise.all(
      (list || []).map(async (f) => {
        const res = await fetch(`${BACKEND_URL}${f.url}?t=${stamp}`);
        if (!res.ok) throw new Error(`${f.name} could not be loaded (status ${res.status})`);
        return { name: f.name, geo: parseStl(await res.arrayBuffer()) };
      })
    );

  const handleSegment = async () => {
    if (busy) return;
    if (hasSegment) {
      setMessage("");
      setShownStep("segment");
      return;
    }
    if (!hasLat) {
      setProgress(null);
      setMessage("Please run Identify LAT first");
      return;
    }

    const job = await runStep("segment", "/api/segment");
    if (!job) return;
    try {
      const stamp = Date.now();
      // gum and teeth of both jaws download at the same time
      const [u, l] = await Promise.all([loadStlParts(job.result.stl.upper, stamp), loadStlParts(job.result.stl.lower, stamp)]);
      setSegParts({ upper: u, lower: l });
            setSegFiles({ upper: job.result.stl.upper || [], lower: job.result.stl.lower || [] });
      setSegVisible(ALL_VISIBLE); // the four buttons start with everything visible
      setToothLabels({ upper: makeToothLabels(job.result.numbers.upper), lower: makeToothLabels(job.result.numbers.lower) });
      setShowNumbers(true);
      setShownStep("segment");
      finishStep(job);
    } catch (err) {
      setProgress(null);
      setMessage(err.message);
    } finally {
      setBusy(null);
    }
  };

  // ---------------- Editing the LAT: drag a blue point over the scan ----------------
  const dragRef = useRef(null); // { jaw, id, index, moved }
  const [dragging, setDragging] = useState(false);

  const startDrag = (jaw, id, index) => {
    dragRef.current = { jaw, id, index, moved: false };
    setDragging(true);
  };

  // moves the dragged point to the surface point under the mouse
  const moveDrag = (point) => {
    const d = dragRef.current;
    if (!d) return;
    const current = latCurvesRef.current;
    const curve = current[d.jaw].find((c) => c.id === d.id);
    if (!curve) return;
    d.moved = true;
    const points = curve.points.map((p, i) => (i === d.index ? point.clone() : p));
    latCurvesRef.current = { ...current, [d.jaw]: current[d.jaw].map((c) => (c.id === d.id ? { ...c, points } : c)) };
    setLatCurves(latCurvesRef.current);
  };

  // when the mouse button is released: save the edited LAT into the exe's file
  const endDrag = useCallback(async () => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragging(false);
    if (!d || !d.moved) return; // nothing was changed

    // the old Segment result was made from the old LAT, so Segment must run again
    setSegParts(NO_JAWS);
    setSegFiles(NO_LISTS);
    setToothLabels(NO_LISTS);
    try {
      const curve = latCurvesRef.current[d.jaw].find((c) => c.id === d.id);
      const result = await saveLatCurve(BACKEND_URL, d.jaw, curve);
      setMessage(result.message);
      setTimeout(() => setMessage((m) => (m === result.message ? "" : m)), 2000);
    } catch (err) {
      setMessage(`Could not save the LAT: ${err.message}`);
    }
  }, []);

    // ---------------- Export: save the separated teeth and gum of Segment ----------------
  // Chrome / Edge open a "choose folder" window. In the folder you pick, an Upper and a Lower
  // folder are made, each with that jaw's teeth (11.stl, 12.stl ...) and Gum.stl, named as Segment wrote them.
  // Other browsers (no folder window) download the files to Downloads instead (Upper_11.stl ...).
  const EXPORT_FOLDERS = { upper: "Upper", lower: "Lower" };

  const handleExport = async () => {
    if (busy) return;
    setMessage("");
    const jaws = ["upper", "lower"].filter((jaw) => segFiles[jaw].length > 0);
    // if (jaws.length === 0) {
    //   setMessage("No segmented teeth yet. Please run Segment first.");
    //   return;
    // }
        if (jaws.length === 0) {
      const text = "No segmented teeth yet. Please run Segment first.";
      setMessage(text);
      setTimeout(() => setMessage((m) => (m === text ? "" : m)), 2000); // hide after 2 seconds
      return;
    }

    // 1. ask where to save (before downloading, so the window opens at once)
    let folder = null;
    if (window.showDirectoryPicker) {
      try {
        folder = await window.showDirectoryPicker({ id: "orthosegmenter-export", mode: "readwrite" });
      } catch (err) {
        if (err.name === "AbortError") return; // the window was closed: nothing is saved
        setMessage(err.message);
        return;
      }
    }

    try {
      const stamp = Date.now();
      for (const jaw of jaws) {
        const jawFolder = folder ? await folder.getDirectoryHandle(EXPORT_FOLDERS[jaw], { create: true }) : null;
        for (const f of segFiles[jaw]) {
          // 2. get each file from the backend and save it
          const r = await fetch(`${BACKEND_URL}${f.url}?t=${stamp}`);
          if (!r.ok) throw new Error(`${f.name} could not be loaded (status ${r.status})`);
          const blob = await r.blob();

          if (jawFolder) {
            // write into the chosen folder (a file with the same name is replaced)
            const handle = await jawFolder.getFileHandle(f.name, { create: true });
            const writable = await handle.createWritable();
            await writable.write(blob);
            await writable.close();
          } else {
            // no folder window in this browser: normal download
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${EXPORT_FOLDERS[jaw]}_${f.name}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          }
        }
      }
      // no "saved" text in the top bar; only a missing jaw is reported
      const missing = ["upper", "lower"].filter((jaw) => segFiles[jaw].length === 0);
      if (missing.length) setMessage(`No segmented files for the ${missing.join(" ")} jaw.`);
    } catch (err) {
      setMessage(err.message === "Failed to fetch" ? "No answer from the backend. Is the OrthoSegmenter server running?" : err.message);
    }
  };


  const showSeg = shownStep === "segment";

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
      <TopBar
        upperName={upper.name}
        lowerName={lower.name}
        onUpperSelected={(file) => handleFile("upper", file)}
        onLowerSelected={(file) => handleFile("lower", file)}
        onCleanModel={handleCleanModel}
        onIdentifyLat={handleIdentifyLat}
        onSegment={handleSegment}
        onExport={handleExport}
        shownStep={shownStep}
        busy={busy}
        progress={progress}
        message={message}
        onViewChange={(name) => setViewRequest({ name, id: Date.now() })}
      />

      {/* position: relative lets the buttons float over the 3D area */}
      <div style={{ flex: 1, position: "relative", minHeight: 0 }}>
        <Viewer
          // after Clean Model, the cleaned scans are shown (and the LAT is dragged over them)
          upperGeo={cleaned.upper || upper.geo}
          lowerGeo={cleaned.lower || lower.geo}
          showUpper={showUpper}
          showLower={showLower}
          viewRequest={viewRequest}
          latCurves={shownStep === "lat" ? latCurves : NO_LISTS}
          segParts={showSeg ? segParts : NO_JAWS}
          segVisible={segVisible}
          toothLabels={showSeg ? toothLabels : NO_LISTS}
          showNumbers={showNumbers}
          dragging={dragging}
          onStartDrag={startDrag}
          onMoveDrag={moveDrag}
          onEndDrag={endDrag}
        />
        <VisibilityButtons
          showUpper={showUpper}
          showLower={showLower}
          hasUpper={!!upper.geo}
          hasLower={!!lower.geo}
          onToggleUpper={() => setShowUpper((v) => !v)}
          onToggleLower={() => setShowLower((v) => !v)}
          segmentedUpper={showSeg && !!segParts.upper}
          segmentedLower={showSeg && !!segParts.lower}
          segVisible={segVisible}
          onToggleSeg={(key) => setSegVisible((prev) => ({ ...prev, [key]: !prev[key] }))}
          hasNumbers={showSeg && toothLabels.upper.length + toothLabels.lower.length > 0}
          showNumbers={showNumbers}
          onToggleNumbers={() => setShowNumbers((v) => !v)}
        />
      </div>
    </div>
  );
}
