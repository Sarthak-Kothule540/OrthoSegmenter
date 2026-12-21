import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Canvas, useThree, useFrame } from "@react-three/fiber";
import { TrackballControls, Html, Line } from "@react-three/drei";

// ---- Colors and camera (same as the Segmentation app) ----
const JAW_COLOR = "#F7E0C5"; // raw scan
const GUM_COLOR = "#D47575"; // gum after Segment
const TEETH_COLOR = "#EEDBD8"; // teeth after Segment
// const LINE_COLOR = "green"; // LAT spline
// const HANDLE_COLOR = "#4a5cff"; // editable LAT points
// every tooth gets its own LAT colour, listed along the arch 18->28 (48->38), so neighbours always differ
const LAT_COLORS = [
  "#00897b", "#e6194b", "#1e50c8", "#f07800", "#8e24aa", "#2e9e3e", "#e91e8c", "#0d1b6e",
  "#8b4513", "#00acc1", "#7b0000", "#b8860b", "#5e35b1", "#6aa000", "#039be5", "#546e7a",
];
function latColor(id, index) {
  const n = parseInt(String(id).match(/\d{2}/)?.[0], 10);
  const quadrant = Math.floor(n / 10);
  const place = n % 10;
  if (place >= 1 && place <= 8) {
    if (quadrant === 1 || quadrant === 4) return LAT_COLORS[8 - place];
    if (quadrant === 2 || quadrant === 3) return LAT_COLORS[7 + place];
  }
  return LAT_COLORS[index % LAT_COLORS.length];
}
const TUBE_RADIUS = 0.08; // thickness of the LAT line (mm)
const HANDLE_RADIUS = 0.3; // size of the editable points (mm)
const SPLINE_SAMPLES = 200; // smoothness of the LAT line
const LABEL_COLOR = "#705bd1"; // line and bubble of the tooth numbers
const LABEL_LIFT_MM = 6; // only one point per tooth in the number file: the bubble sits this far above it
const FRONT_DIRECTION = -1; // -1 = camera on the -Y side
const CAMERA_UP = [0, 0, 1]; // Z is up in the scans
const FIT_MARGIN = 1.1; // smaller = closer
const HANDLE_REACH_MM = 1.5; // a LAT point up to this far behind the scan surface can still be clicked


const noRaycast = () => null; // makes an object "invisible" for mouse picking
const meshRaycast = THREE.Mesh.prototype.raycast; // normal picking

// Gum.stl is gum, every other file (11.stl, 12.stl, ...) is a tooth
const isGum = (fileName) => fileName.toLowerCase().includes("gum");
function blockUnlessHandleNear(e) {
  const handle = e.intersections.find((i) => i.object.userData.latHandle);
  if (handle && handle.distance - e.distance < HANDLE_REACH_MM) return;
  e.stopPropagation();
}

// ---------------- One jaw: the raw scan, or the separated gum and teeth ----------------
// while a LAT point is dragged, the point follows the mouse over this surface
function Jaw({ geo, parts, showTeeth, showGum, dragging, onMoveDrag }) {
  const moveHandler = dragging
    ? (e) => {
        e.stopPropagation();
        onMoveDrag(e.point);
      }
    : undefined;

  // after Segment: gum and every tooth as their own mesh (the exe's smooth boundary between them)
  if (parts && parts.length > 0) {
    return (
      <>
        {parts.map((p) => {
          const gum = isGum(p.name);
          return (
            <mesh key={p.name} geometry={p.geo} visible={gum ? showGum : showTeeth}>
              <meshStandardMaterial
                color={gum ? GUM_COLOR : TEETH_COLOR}
                side={THREE.DoubleSide}
                polygonOffset
                polygonOffsetFactor={8}
                polygonOffsetUnits={8}
              />
            </mesh>
          );
        })}
      </>
    );
  }

  if (!geo) return null;

  // before Segment: the raw scan
  return (
    // <mesh geometry={geo} onPointerDown={(e) => e.stopPropagation()} onPointerMove={moveHandler}>
        <mesh geometry={geo} onPointerDown={(e) => blockUnlessHandleNear(e)} onPointerMove={moveHandler}>
      <meshStandardMaterial
        color={JAW_COLOR}
        side={THREE.DoubleSide}
        polygonOffset
        polygonOffsetFactor={25}
        polygonOffsetUnits={25}
      />
    </mesh>
  );
}

// ---------------- The LAT of one tooth: green closed line with blue points you can drag ----------------
function LatSpline({ jaw, curve, color, dragging, onStartDrag }) {
  const controls = useThree((state) => state.controls);

  // smooth closed spline through the editable points, drawn as a thin tube
  const tubeGeometry = useMemo(() => {
    if (curve.points.length < 3) return null;
    const spline = new THREE.CatmullRomCurve3(curve.points, true, "centripetal");
    return new THREE.TubeGeometry(spline, SPLINE_SAMPLES, TUBE_RADIUS, 6, true);
  }, [curve.points]);

  return (
    <>
      {tubeGeometry && (
        <mesh geometry={tubeGeometry} renderOrder={10} raycast={noRaycast}>
          <meshBasicMaterial color={color} />
        </mesh>
      )}

      {curve.points.map((p, i) => (
        <mesh
          key={i}
          position={p}
          renderOrder={11}
          // while dragging, the points must not block the mouse
          raycast={dragging ? noRaycast : meshRaycast}
             userData={{ latHandle: true }}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (controls) controls.enabled = false; // stop rotating the model
            onStartDrag(jaw, curve.id, i);
          }}
          onPointerOver={() => (document.body.style.cursor = "pointer")}
          onPointerOut={() => (document.body.style.cursor = "default")}
        >
          <sphereGeometry args={[HANDLE_RADIUS, 12, 12]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </>
  );
}

function LatCurves({ jaw, curves, dragging, onStartDrag }) {
  return (
    <>
      {/* {curves.map((c) => (
        <LatSpline key={c.id} jaw={jaw} curve={c} dragging={dragging} onStartDrag={onStartDrag} /> */}
              {curves.map((c, i) => (
        <LatSpline key={c.id} jaw={jaw} curve={c} color={latColor(c.id, i)} dragging={dragging} onStartDrag={onStartDrag} />
      ))}
    </>
  );
}

// ---------------- Tooth number labels: a line from the tooth to a round bubble ----------------
function ToothLabels({ jaw, labels, parts, show }) {
  if (!show || !labels || labels.length === 0) return null;

  return (
    <>
      {labels.map((l) => {
        const part = parts ? parts.find((p) => p.name.replace(/\.stl$/i, "").replace(/\D/g, "") === l.id) : null;
        const center = part && part.geo.boundingBox ? part.geo.boundingBox.getCenter(new THREE.Vector3()) : null;

        let tooth = l.a;
        let bubble = l.b;
        if (!bubble) {
          // only one point: put the bubble a little above it (below it for the lower jaw)
          bubble = l.a.clone().add(new THREE.Vector3(0, 0, jaw === "upper" ? -LABEL_LIFT_MM : LABEL_LIFT_MM));
        } else if (center && l.b.distanceTo(center) < l.a.distanceTo(center)) {
          // the point nearer to the center of the tooth is the tooth end; the other gets the bubble
          tooth = l.b;
          bubble = l.a;
        }

        return (
          <group key={l.id}>
            <Line points={[tooth, bubble]} color={LABEL_COLOR} lineWidth={2} />
            <Html position={bubble} center style={{ pointerEvents: "none" }}>
              <div style={labelStyle}>{l.id}</div>
            </Html>
          </group>
        );
      })}
    </>
  );
}

const labelStyle = {
  width: 34,
  height: 34,
  borderRadius: "50%",
  background: LABEL_COLOR,
  color: "white",
  fontWeight: "bold",
  fontSize: 15,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  userSelect: "none",
};

// stops the model from turning while a point is dragged, and ends the drag when the mouse is released
function DragController({ dragging, onEndDrag }) {
  const controls = useThree((state) => state.controls);

  useEffect(() => {
    if (controls) controls.enabled = !dragging;
    if (!dragging) return;

    const up = () => onEndDrag();
    window.addEventListener("pointerup", up);
    return () => window.removeEventListener("pointerup", up);
  }, [dragging, controls, onEndDrag]);

  return null;
}

// ---------------- Fits the camera to the model (front view) when a scan changes ----------------
function FrontView({ targetRef, fitKey }) {
  const { camera, controls, size } = useThree();

  useEffect(() => {
    const group = targetRef.current;
    if (!group) return;

    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;

    const center = box.getCenter(new THREE.Vector3());
    const boxSize = box.getSize(new THREE.Vector3());

    const fov = (camera.fov * Math.PI) / 180;
    const aspect = size.width / size.height;
    const distForHeight = boxSize.z / 2 / Math.tan(fov / 2);
    const distForWidth = boxSize.x / 2 / (Math.tan(fov / 2) * aspect);
    const distance = Math.max(distForHeight, distForWidth) * FIT_MARGIN + boxSize.y / 2;

    camera.up.set(...CAMERA_UP);
    camera.position.set(center.x, center.y + FRONT_DIRECTION * distance, center.z);
    camera.near = distance / 100;
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
    camera.lookAt(center);

    if (controls) {
      controls.target.copy(center);
      controls.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fitKey, controls]);

  return null;
}

// ---------------- Front / Back / Top / Bottom / Left / Right view buttons ----------------
const VIEW_SETTINGS = {
  "Front View": { dir: [0, -1, 0], up: [0, 0, 1], w: "x", h: "z", d: "y" }, // straight from the front
  "Back View": { dir: [0, 1, -0.12], up: [0, 0, 1], w: "x", h: "z", d: "y", shiftX: 0.05, shiftZ: 0.05 },
  "Top View": { dir: [0, 0, 1], up: [0, 1, 0], w: "x", h: "y", d: "z", shiftY: -0.04 },
  "Bottom View": { dir: [0, 0, -1], up: [0.001, -1, 0], w: "x", h: "y", d: "z", shiftX: 0.1, shiftY: -0.07 },
  "Left View": { dir: [-1, -0.2, -0.001], up: [0, -0.05, 1], w: "y", h: "z", d: "x", shiftZ: -0.05 },
  "Right View": { dir: [1, -0.2, -0.001], up: [0, -0.15, 1], w: "y", h: "z", d: "x" },
};

// the Left and Right buttons use each other's camera
const VIEW_SWAP = {
  "Left View": "Right View",
  "Right View": "Left View",
};

function ViewController({ targetRef, viewRequest }) {
  const { camera, controls, size } = useThree();

  useEffect(() => {
    if (!viewRequest) return;
    const cfg = VIEW_SETTINGS[VIEW_SWAP[viewRequest.name] || viewRequest.name];
    const group = targetRef.current;
    if (!cfg || !group) return;

    const box = new THREE.Box3().setFromObject(group);
    if (box.isEmpty()) return;

    const center = box.getCenter(new THREE.Vector3());
    const s = box.getSize(new THREE.Vector3());

    const fov = (camera.fov * Math.PI) / 180;
    const aspect = size.width / size.height;
    const distForHeight = s[cfg.h] / 2 / Math.tan(fov / 2);
    const distForWidth = s[cfg.w] / 2 / (Math.tan(fov / 2) * aspect);
    const distance = Math.max(distForHeight, distForWidth) * FIT_MARGIN + s[cfg.d] / 2;

    const target = center.clone();
    target.x += s.x * (cfg.shiftX || 0);
    target.y += s.y * (cfg.shiftY || 0);
    target.z += s.z * (cfg.shiftZ || 0);

    camera.up.set(...cfg.up);
    camera.position.set(
      target.x + cfg.dir[0] * distance,
      target.y + cfg.dir[1] * distance,
      target.z + cfg.dir[2] * distance
    );
    camera.near = distance / 100;
    camera.far = distance * 100;
    camera.updateProjectionMatrix();
    camera.lookAt(target);

    if (controls) {
      controls.target.copy(target);
      controls.update();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewRequest]);

  return null;
}

// A light that always shines from the camera towards the model
function Headlight() {
  const { camera, controls } = useThree();
  const light = useRef();

  useFrame(() => {
    if (!light.current) return;
    const up = camera.up.clone().normalize();
    const right = new THREE.Vector3().crossVectors(camera.getWorldDirection(new THREE.Vector3()), up).normalize();
    const dist = controls ? camera.position.distanceTo(controls.target) : 100;

    light.current.position
      .copy(camera.position)
      .addScaledVector(up, dist * 0.5)
      .addScaledVector(right, -dist * 0.3);

    if (controls) light.current.target.position.copy(controls.target);
    light.current.target.updateMatrixWorld();
  });

  return <directionalLight ref={light} intensity={1.3} />;
}

const NO_JAWS = { upper: null, lower: null };
const NO_LISTS = { upper: [], lower: [] };
const ALL_VISIBLE = { upperTeeth: true, upperGum: true, lowerTeeth: true, lowerGum: true };

export default function Viewer({
  upperGeo,
  lowerGeo,
  showUpper,
  showLower,
  viewRequest,
  latCurves = NO_LISTS, // Identify LAT: the editable LAT of every tooth { upper: [...], lower: [...] }
  segParts = NO_JAWS, // Segment: [{ name, geo }, ...] gum and teeth of each jaw
  segVisible = ALL_VISIBLE, // Segment: which teeth / gum are shown
  toothLabels = NO_LISTS, // Segment: tooth numbers of each jaw
  showNumbers = true,
  dragging = false,
  onStartDrag,
  onMoveDrag,
  onEndDrag,
}) {
  const modelRef = useRef();
  const fitKey = [upperGeo?.uuid, lowerGeo?.uuid].join("-");

  return (
    <Canvas camera={{ position: [0, -150, 0], up: CAMERA_UP, fov: 45, near: 0.1, far: 5000 }}>
      <ambientLight intensity={0.5} />
      <Headlight />
      <hemisphereLight args={["#ffeedd", "#888888", 0.2]} />

      {/* the scans (the camera fits to this group) */}
      <group ref={modelRef}>
        <group visible={showUpper}>
          <Jaw
            geo={upperGeo}
            parts={segParts.upper}
            showTeeth={segVisible.upperTeeth}
            showGum={segVisible.upperGum}
            dragging={dragging && showUpper}
            onMoveDrag={onMoveDrag}
          />
          <ToothLabels jaw="upper" labels={toothLabels.upper} parts={segParts.upper} show={showNumbers && showUpper && segVisible.upperTeeth} />
        </group>
        <group visible={showLower}>
          <Jaw
            geo={lowerGeo}
            parts={segParts.lower}
            showTeeth={segVisible.lowerTeeth}
            showGum={segVisible.lowerGum}
            dragging={dragging && showLower}
            onMoveDrag={onMoveDrag}
          />
          <ToothLabels jaw="lower" labels={toothLabels.lower} parts={segParts.lower} show={showNumbers && showLower && segVisible.lowerTeeth} />
        </group>
      </group>

      {/* the LAT lines, hidden together with their jaw (outside the group, so the camera fit ignores them) */}
      <group visible={showUpper}>
        <LatCurves jaw="upper" curves={latCurves.upper} dragging={dragging} onStartDrag={onStartDrag} />
      </group>
      <group visible={showLower}>
        <LatCurves jaw="lower" curves={latCurves.lower} dragging={dragging} onStartDrag={onStartDrag} />
      </group>

      <FrontView targetRef={modelRef} fitKey={fitKey} />
      <ViewController targetRef={modelRef} viewRequest={viewRequest} />
      <DragController dragging={dragging} onEndDrag={onEndDrag} />

      <TrackballControls makeDefault rotateSpeed={6} zoomSpeed={1.5} panSpeed={1.2} staticMoving />
    </Canvas>
  );
}
