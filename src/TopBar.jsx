// import { useRef, useState } from "react";
// import ProgressBar from "./ProgressBar.jsx";
// import { VIEW_ICONS } from "./viewIcons.jsx";

// // first bar: File opens the upload window; Identify LAT and Segment run the exes
// const TABS = ["File", "Identify LAT", "Segment"];
// const TAB_STEP = { "Identify LAT": "lat", Segment: "segment" };
// const VIEWS = ["Front View", "Back View", "Top View", "Bottom View", "Left View", "Right View"];

// const ACTIVE_COLOR = "#4f8cff";
// const VIEW_ACTIVE_COLOR = "#6b6b6b";
// const HOVER_COLOR = "#505050";

// // hover shows a grey box, but never replaces the blue of the active button
// const hoverOn = (e) => {
//   if (e.currentTarget.dataset.active !== "true") e.currentTarget.style.background = HOVER_COLOR;
// };
// const hoverOff = (e) => {
//   e.currentTarget.style.background =
//     e.currentTarget.dataset.active === "true" ? ACTIVE_COLOR : "transparent";
// };

// // hover for the view buttons: grey only when the button has no color of its own
// const toolHoverOn = (e) => {
//   if (e.currentTarget.dataset.bg === "transparent") e.currentTarget.style.background = HOVER_COLOR;
// };
// const toolHoverOff = (e) => {
//   e.currentTarget.style.background = e.currentTarget.dataset.bg;
// };

// export default function TopBar({
//   upperName,
//   lowerName,
//   onUpperSelected,
//   onLowerSelected,
//   onIdentifyLat,
//   onSegment,
//   shownStep, // the step whose result is shown: "lat", "segment" or null
//   busy, // the step that is running now (same names), or null
//   progress,
//   message,
//   onViewChange,
// }) {
//   const [showFileDialog, setShowFileDialog] = useState(false);
//   const [pendingUpper, setPendingUpper] = useState(null); // picked in the window, not loaded yet
//   const [pendingLower, setPendingLower] = useState(null);
//   const [activeView, setActiveView] = useState(null);
//   const upperInputRef = useRef(null);
//   const lowerInputRef = useRef(null);

//   // the picked file is only kept in the window until OK is clicked
//   const handlePick = (e, setPending) => {
//     const file = e.target.files[0];
//     if (file) setPending(file);
//     e.target.value = "";
//   };

//   const openFileDialog = () => {
//     setPendingUpper(null);
//     setPendingLower(null);
//     setShowFileDialog(true);
//   };

//   const cancelFileDialog = () => {
//     setPendingUpper(null);
//     setPendingLower(null);
//     setShowFileDialog(false);
//   };

//   const confirmFileDialog = () => {
//     if (pendingUpper) onUpperSelected(pendingUpper);
//     if (pendingLower) onLowerSelected(pendingLower);
//     setPendingUpper(null);
//     setPendingLower(null);
//     setShowFileDialog(false);
//   };

//   // blue: the File window is open, or the step that runs / whose result is shown
//   const isBlue = (tab) => {
//     if (tab === "File") return showFileDialog;
//     const step = TAB_STEP[tab];
//     return busy ? busy === step : shownStep === step;
//   };

//   return (
//     <div>
//       {/* ---------- First top bar (dark black) ---------- */}
//       <div style={styles.firstBar}>
//         {TABS.map((tab) => {
//           const off = !!busy && busy !== TAB_STEP[tab]; // the other buttons wait while an exe runs
//           return (
//             <button
//               key={tab}
//               disabled={!!busy}
//               onClick={() => {
//                 if (tab === "File") openFileDialog(); // File only opens the upload window
//                 else if (tab === "Identify LAT") onIdentifyLat();
//                 else onSegment();
//               }}
//               style={{
//                 ...styles.tabButton,
//                 background: isBlue(tab) ? ACTIVE_COLOR : "#3a3a3a",
//                 opacity: off ? 0.5 : 1,
//                 cursor: busy ? "default" : "pointer",
//               }}
//             >
//               {tab}
//             </button>
//           );
//         })}

//         {/* normal messages (errors etc.) */}
//         {message && <span style={styles.message} title={message}>{message}</span>}
//       </div>

//       {/* ---------- Second top bar (dark grey): the progress bar ---------- */}
//       <div style={styles.secondBar}>
//         {progress && (
//           <div style={styles.progressWrapper}>
//             <ProgressBar percent={progress.percent} label={progress.label} />
//           </div>
//         )}
//       </div>

//       {/* ---------- Third bar (the six views) ---------- */}
//       <div style={styles.thirdBar}>
//         {VIEWS.map((v) => {
//           const bg = activeView === v ? VIEW_ACTIVE_COLOR : "transparent";
//           return (
//             <button
//               key={v}
//               data-bg={bg}
//               style={{ ...styles.viewButton, background: bg, color: "#ffffff" }}
//               onClick={() => {
//                 setActiveView(v);
//                 onViewChange && onViewChange(v);
//               }}
//               onMouseEnter={toolHoverOn}
//               onMouseLeave={toolHoverOff}
//             >
//               {VIEW_ICONS[v]}
//               <span style={styles.viewLabel}>{v}</span>
//             </button>
//           );
//         })}
//       </div>

//       {/* ---------- Upload window (opened by the File button) ---------- */}
//       {showFileDialog && (
//         <div style={styles.overlay} onClick={cancelFileDialog}>
//           <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
//             <div style={styles.dialogTitle}>Upload Scan Files</div>

//             <div style={styles.row}>
//               <button
//                 data-active={!!(pendingUpper || upperName)}
//                 style={{
//                   ...styles.browseButton,
//                   background: pendingUpper || upperName ? ACTIVE_COLOR : "transparent",
//                 }}
//                 onClick={() => upperInputRef.current.click()}
//                 onMouseEnter={hoverOn}
//                 onMouseLeave={hoverOff}
//               >
//                 Browse
//               </button>
//               <span style={styles.label}>
//                 Upload Upper Scan <span style={styles.required}>*</span>
//               </span>
//               <span style={styles.fileName}>{pendingUpper ? pendingUpper.name : upperName}</span>
//               <input
//                 type="file"
//                 accept=".stl"
//                 ref={upperInputRef}
//                 onChange={(e) => handlePick(e, setPendingUpper)}
//                 style={{ display: "none" }}
//               />
//             </div>

//             <div style={styles.row}>
//               <button
//                 data-active={!!(pendingLower || lowerName)}
//                 style={{
//                   ...styles.browseButton,
//                   background: pendingLower || lowerName ? ACTIVE_COLOR : "transparent",
//                 }}
//                 onClick={() => lowerInputRef.current.click()}
//                 onMouseEnter={hoverOn}
//                 onMouseLeave={hoverOff}
//               >
//                 Browse
//               </button>
//               <span style={styles.label}>
//                 Upload Lower Scan <span style={styles.required}>*</span>
//               </span>
//               <span style={styles.fileName}>{pendingLower ? pendingLower.name : lowerName}</span>
//               <input
//                 type="file"
//                 accept=".stl"
//                 ref={lowerInputRef}
//                 onChange={(e) => handlePick(e, setPendingLower)}
//                 style={{ display: "none" }}
//               />
//             </div>

//             <div style={styles.dialogButtons}>
//               <button style={styles.okButton} onClick={confirmFileDialog}>
//                 OK
//               </button>
//               <button style={styles.cancelButton} onClick={cancelFileDialog}>
//                 Cancel
//               </button>
//             </div>
//           </div>
//         </div>
//       )}
//     </div>
//   );
// }

// const styles = {
//   firstBar: {
//     height: 44,
//     background: "#0b0b0b",
//     display: "flex",
//     alignItems: "center",
//     padding: "0 12px",
//     gap: 16,
//   },
//   tabButton: {
//     padding: "8px 18px",
//     color: "white",
//     border: "none",
//     borderRadius: 4,
//     cursor: "pointer",
//     fontSize: 15,
//   },
//   message: {
//     marginLeft: 20,
//     color: "#ffffff",
//     fontSize: 14,
//     flex: 1,
//     minWidth: 0,
//     lineHeight: "18px",
//     maxHeight: 38, // two lines; the whole text shows when the mouse is over it
//     overflow: "hidden",
//   },
//   secondBar: {
//     position: "relative", // needed to center the progress bar inside this bar
//     height: 44,
//     background: "#3b3b3b",
//     padding: "0 16px",
//     display: "flex",
//     flexDirection: "column",
//     justifyContent: "center",
//     gap: 8,
//     boxSizing: "border-box",
//   },
//   progressWrapper: {
//     position: "absolute",
//     top: 0,
//     left: 0,
//     right: 0,
//     bottom: 0,
//     display: "flex",
//     alignItems: "center",
//     justifyContent: "center",
//     pointerEvents: "none", // clicks go through to the buttons below
//   },
//   row: {
//     display: "flex",
//     alignItems: "center",
//     gap: 14,
//   },
//   browseButton: {
//     padding: "6px 16px",
//     background: "transparent",
//     color: "white",
//     border: "none",
//     borderRadius: 4,
//     cursor: "pointer",
//     fontSize: 14,
//   },
//   label: {
//     color: "#e0e0e0",
//     fontSize: 14,
//     minWidth: 150,
//   },
//   required: {
//     color: "#ff4d4d",
//     fontWeight: "bold",
//   },
//   fileName: {
//     color: "#ffffff",
//     fontSize: 14,
//     fontWeight: "bold",
//   },
//   toolRow: {
//     display: "flex",
//     alignItems: "center",
//     gap: 1,
//   },
//   offsetBox: {
//     height: 24,
//     alignSelf: "flex-end", // sits at the bottom of the bar, level with the button names
//     margin: "0 8px 4px 2px",
//     padding: "0 4px",
//     background: "#3a3a3a",
//     color: "white",
//     border: "1px solid #666",
//     borderRadius: 6,
//     fontSize: 14,
//     cursor: "pointer",
//   },
//   toolButton: {
//     height: 58, // must be lower than the height of secondBar
//     minWidth: 64,
//     padding: "2px 10px",
//     background: "transparent",
//     color: "white",
//     border: "none",
//     borderRadius: 8,
//     cursor: "pointer",
//     fontSize: 14,
//     display: "flex",
//     flexDirection: "column", // icon above the name
//     alignItems: "center",
//     justifyContent: "center",
//     gap: 2,
//   },
//   toolLabel: {
//     fontSize: 13,
//   },
//   thirdBar: {
//     minHeight: 56,
//     background: "#0b0b0b",
//     display: "flex",
//     alignItems: "center",
//     justifyContent: "center",
//     padding: "6px 16px",
//     gap: 6,
//     boxSizing: "border-box",
//   },
//   viewButton: {
//     display: "flex",
//     flexDirection: "column",
//     alignItems: "center",
//     gap: 4,
//     padding: "3px 8px",
//     border: "none",
//     borderRadius: 6,
//     cursor: "pointer",
//     minWidth: 60,
//   },
//   viewLabel: {
//     fontSize: 12,
//   },

//   // ----- upload window -----
//   overlay: {
//     position: "fixed",
//     top: 0,
//     left: 0,
//     right: 0,
//     bottom: 0,
//     background: "rgba(0, 0, 0, 0.5)",
//     display: "flex",
//     alignItems: "center",
//     justifyContent: "center",
//     zIndex: 1000,
//   },
//   dialog: {
//     background: "#3b3b3b",
//     padding: "20px 28px",
//     borderRadius: 8,
//     display: "flex",
//     flexDirection: "column",
//     gap: 16,
//     minWidth: 300,
//   },
//   dialogTitle: {
//     color: "white",
//     fontSize: 16,
//     fontWeight: "bold",
//   },
//   dialogButtons: {
//     display: "flex",
//     justifyContent: "flex-end",
//     gap: 10,
//     marginRight: 40, // moves OK and Cancel a little to the left (bigger number = further left)
//   },
//   cancelButton: {
//     padding: "6px 18px",
//     background: "#5a5a5a",
//     color: "white",
//     border: "none",
//     borderRadius: 4,
//     cursor: "pointer",
//     fontSize: 14,
//   },
//   okButton: {
//     padding: "6px 24px",
//     background: ACTIVE_COLOR,
//     color: "white",
//     border: "none",
//     borderRadius: 4,
//     cursor: "pointer",
//     fontSize: 14,
//   },
// };






import { useRef, useState } from "react";
import ProgressBar from "./ProgressBar.jsx";
import { VIEW_ICONS } from "./viewIcons.jsx";

// first bar: File opens the upload window; Clean Model, Identify LAT and Segment run the exes
const TABS = ["File", "Clean Model", "Identify LAT", "Segment", "Export"];
const TAB_STEP = { "Clean Model": "clean", "Identify LAT": "lat", Segment: "segment" };
const VIEWS = ["Front View", "Back View", "Top View", "Bottom View", "Left View", "Right View"];

const ACTIVE_COLOR = "#4f8cff";
const VIEW_ACTIVE_COLOR = "#6b6b6b";
const HOVER_COLOR = "#505050";

// hover shows a grey box, but never replaces the blue of the active button
const hoverOn = (e) => {
  if (e.currentTarget.dataset.active !== "true") e.currentTarget.style.background = HOVER_COLOR;
};
const hoverOff = (e) => {
  e.currentTarget.style.background =
    e.currentTarget.dataset.active === "true" ? ACTIVE_COLOR : "transparent";
};

// hover for the view buttons: grey only when the button has no color of its own
const toolHoverOn = (e) => {
  if (e.currentTarget.dataset.bg === "transparent") e.currentTarget.style.background = HOVER_COLOR;
};
const toolHoverOff = (e) => {
  e.currentTarget.style.background = e.currentTarget.dataset.bg;
};

export default function TopBar({
  upperName,
  lowerName,
  onUpperSelected,
  onLowerSelected,
  onCleanModel,
  onIdentifyLat,
  onSegment,
  onExport,
  shownStep, // the step whose result is shown: "clean", "lat", "segment" or null
  busy, // the step that is running now (same names), or null
  progress,
  message,
  onViewChange,
}) {
  const [showFileDialog, setShowFileDialog] = useState(false);
  const [pendingUpper, setPendingUpper] = useState(null); // picked in the window, not loaded yet
  const [pendingLower, setPendingLower] = useState(null);
  const [activeView, setActiveView] = useState(null);
  const upperInputRef = useRef(null);
  const lowerInputRef = useRef(null);

  // the picked file is only kept in the window until OK is clicked
  const handlePick = (e, setPending) => {
    const file = e.target.files[0];
    if (file) setPending(file);
    e.target.value = "";
  };

  const openFileDialog = () => {
    setPendingUpper(null);
    setPendingLower(null);
    setShowFileDialog(true);
  };

  const cancelFileDialog = () => {
    setPendingUpper(null);
    setPendingLower(null);
    setShowFileDialog(false);
  };

  const confirmFileDialog = () => {
    if (pendingUpper) onUpperSelected(pendingUpper);
    if (pendingLower) onLowerSelected(pendingLower);
    setPendingUpper(null);
    setPendingLower(null);
    setShowFileDialog(false);
  };

  // blue: the File window is open, or the step that runs / whose result is shown
  const isBlue = (tab) => {
    if (tab === "File") return showFileDialog;
    const step = TAB_STEP[tab];
    return busy ? busy === step : shownStep === step;
  };

  return (
    <div>
      {/* ---------- First top bar (dark black) ---------- */}
      <div style={styles.firstBar}>
        {TABS.map((tab) => {
          const off = !!busy && busy !== TAB_STEP[tab]; // the other buttons wait while an exe runs
          return (
            <button
              key={tab}
              disabled={!!busy}
              onClick={() => {
                if (tab === "File") openFileDialog(); // File only opens the upload window
                else if (tab === "Clean Model") onCleanModel();
                else if (tab === "Identify LAT") onIdentifyLat();
                // else onSegment();
                else if (tab === "Segment") onSegment();
                else onExport(); // Export: choose a folder, the teeth and gum are saved there
              }}
              style={{
                ...styles.tabButton,
                background: isBlue(tab) ? ACTIVE_COLOR : "#3a3a3a",
                opacity: off ? 0.5 : 1,
                cursor: busy ? "default" : "pointer",
              }}
            >
              {tab}
            </button>
          );
        })}

        {/* normal messages (errors etc.) */}
        {message && <span style={styles.message} title={message}>{message}</span>}
      </div>

      {/* ---------- Second top bar (dark grey): the progress bar ---------- */}
      <div style={styles.secondBar}>
        {progress && (
          <div style={styles.progressWrapper}>
            <ProgressBar percent={progress.percent} label={progress.label} />
          </div>
        )}
      </div>

      {/* ---------- Third bar (the six views) ---------- */}
      <div style={styles.thirdBar}>
        {VIEWS.map((v) => {
          const bg = activeView === v ? VIEW_ACTIVE_COLOR : "transparent";
          return (
            <button
              key={v}
              data-bg={bg}
              style={{ ...styles.viewButton, background: bg, color: "#ffffff" }}
              onClick={() => {
                setActiveView(v);
                onViewChange && onViewChange(v);
              }}
              onMouseEnter={toolHoverOn}
              onMouseLeave={toolHoverOff}
            >
              {VIEW_ICONS[v]}
              <span style={styles.viewLabel}>{v}</span>
            </button>
          );
        })}
      </div>

      {/* ---------- Upload window (opened by the File button) ---------- */}
      {showFileDialog && (
        <div style={styles.overlay} onClick={cancelFileDialog}>
          <div style={styles.dialog} onClick={(e) => e.stopPropagation()}>
            <div style={styles.dialogTitle}>Upload Scan Files</div>

            <div style={styles.row}>
              <button
                data-active={!!(pendingUpper || upperName)}
                style={{
                  ...styles.browseButton,
                  background: pendingUpper || upperName ? ACTIVE_COLOR : "transparent",
                }}
                onClick={() => upperInputRef.current.click()}
                onMouseEnter={hoverOn}
                onMouseLeave={hoverOff}
              >
                Browse
              </button>
              <span style={styles.label}>
                Upload Upper Scan <span style={styles.required}>*</span>
              </span>
              <span style={styles.fileName}>{pendingUpper ? pendingUpper.name : upperName}</span>
              <input
                type="file"
                accept=".stl"
                ref={upperInputRef}
                onChange={(e) => handlePick(e, setPendingUpper)}
                style={{ display: "none" }}
              />
            </div>

            <div style={styles.row}>
              <button
                data-active={!!(pendingLower || lowerName)}
                style={{
                  ...styles.browseButton,
                  background: pendingLower || lowerName ? ACTIVE_COLOR : "transparent",
                }}
                onClick={() => lowerInputRef.current.click()}
                onMouseEnter={hoverOn}
                onMouseLeave={hoverOff}
              >
                Browse
              </button>
              <span style={styles.label}>
                Upload Lower Scan <span style={styles.required}>*</span>
              </span>
              <span style={styles.fileName}>{pendingLower ? pendingLower.name : lowerName}</span>
              <input
                type="file"
                accept=".stl"
                ref={lowerInputRef}
                onChange={(e) => handlePick(e, setPendingLower)}
                style={{ display: "none" }}
              />
            </div>

            <div style={styles.dialogButtons}>
              <button style={styles.okButton} onClick={confirmFileDialog}>
                OK
              </button>
              <button style={styles.cancelButton} onClick={cancelFileDialog}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  firstBar: {
    height: 44,
    background: "#0b0b0b",
    display: "flex",
    alignItems: "center",
    padding: "0 12px",
    gap: 16,
  },
  tabButton: {
    padding: "8px 18px",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 15,
  },
  message: {
    marginLeft: 20,
    color: "#ffffff",
    fontSize: 14,
    flex: 1,
    minWidth: 0,
    lineHeight: "18px",
    maxHeight: 38, // two lines; the whole text shows when the mouse is over it
    overflow: "hidden",
  },
  secondBar: {
    position: "relative", // needed to center the progress bar inside this bar
    height: 44,
    background: "#3b3b3b",
    padding: "0 16px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 8,
    boxSizing: "border-box",
  },
  progressWrapper: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    pointerEvents: "none", // clicks go through to the buttons below
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: 14,
  },
  browseButton: {
    padding: "6px 16px",
    background: "transparent",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 14,
  },
  label: {
    color: "#e0e0e0",
    fontSize: 14,
    minWidth: 150,
  },
  required: {
    color: "#ff4d4d",
    fontWeight: "bold",
  },
  fileName: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "bold",
  },
  toolRow: {
    display: "flex",
    alignItems: "center",
    gap: 1,
  },
  offsetBox: {
    height: 24,
    alignSelf: "flex-end", // sits at the bottom of the bar, level with the button names
    margin: "0 8px 4px 2px",
    padding: "0 4px",
    background: "#3a3a3a",
    color: "white",
    border: "1px solid #666",
    borderRadius: 6,
    fontSize: 14,
    cursor: "pointer",
  },
  toolButton: {
    height: 58, // must be lower than the height of secondBar
    minWidth: 64,
    padding: "2px 10px",
    background: "transparent",
    color: "white",
    border: "none",
    borderRadius: 8,
    cursor: "pointer",
    fontSize: 14,
    display: "flex",
    flexDirection: "column", // icon above the name
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  toolLabel: {
    fontSize: 13,
  },
  thirdBar: {
    minHeight: 56,
    background: "#0b0b0b",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "6px 16px",
    gap: 6,
    boxSizing: "border-box",
  },
  viewButton: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 4,
    padding: "3px 8px",
    border: "none",
    borderRadius: 6,
    cursor: "pointer",
    minWidth: 60,
  },
  viewLabel: {
    fontSize: 12,
  },

  // ----- upload window -----
  overlay: {
    position: "fixed",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    background: "rgba(0, 0, 0, 0.5)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1000,
  },
  dialog: {
    background: "#3b3b3b",
    padding: "20px 28px",
    borderRadius: 8,
    display: "flex",
    flexDirection: "column",
    gap: 16,
    minWidth: 300,
  },
  dialogTitle: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
  },
  dialogButtons: {
    display: "flex",
    justifyContent: "flex-end",
    gap: 10,
    marginRight: 40, // moves OK and Cancel a little to the left (bigger number = further left)
  },
  cancelButton: {
    padding: "6px 18px",
    background: "#5a5a5a",
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 14,
  },
  okButton: {
    padding: "6px 24px",
    background: ACTIVE_COLOR,
    color: "white",
    border: "none",
    borderRadius: 4,
    cursor: "pointer",
    fontSize: 14,
  },
};
