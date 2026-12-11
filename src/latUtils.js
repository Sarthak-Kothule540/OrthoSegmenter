import * as THREE from "three";

// maximum number of editable points (handles) for each tooth curve (same as the Segmentation app)
export const MAX_HANDLES = 15;

// two points closer than this (mm) count as "the same point"
const SAME_POINT = 0.05;

// picks at most maxHandles points, evenly spread by DISTANCE along the curve
export function makeControlPoints(points, maxHandles = MAX_HANDLES) {
  let pts = points;

  // if the last point repeats the first one, drop it (the curve is closed anyway)
  if (pts.length > 3 && pts[0].distanceTo(pts[pts.length - 1]) < SAME_POINT) {
    pts = pts.slice(0, -1);
  }

  if (pts.length <= maxHandles) return pts.map((p) => p.clone());

  // distance along the curve at every point
  const cum = [0];
  for (let i = 1; i < pts.length; i++) {
    cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  }
  // total length, including the closing segment back to the first point
  const total = cum[cum.length - 1] + pts[pts.length - 1].distanceTo(pts[0]);

  const result = [];
  let j = 0;
  for (let k = 0; k < maxHandles; k++) {
    const target = (total * k) / maxHandles;
    while (j < pts.length - 1 && cum[j + 1] <= target) j++;
    result.push(pts[j].clone());
  }
  return result;
}

// the LAT from the backend ({ id, points: [[x,y,z]...], total, closedRepeat })
// -> the curve the viewer shows: { id, points (editable Vector3), total, closedRepeat }
export function makeLatCurves(list) {
  return (list || []).map((c) => ({
    id: c.id,
    total: c.total,
    closedRepeat: c.closedRepeat,
    points: makeControlPoints(c.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]))),
  }));
}

// edited control points -> the points written back to the exe's file:
// the same number of points as the exe wrote, evenly spaced along the smooth closed curve
export function curveToPoints(curve) {
  const spline = new THREE.CatmullRomCurve3(curve.points, true, "centripetal");
  const count = curve.closedRepeat ? curve.total - 1 : curve.total; // without the repeated last point
  const pts = spline.getSpacedPoints(Math.max(count, 3)).slice(0, -1); // getSpacedPoints repeats the first point at the end
  if (curve.closedRepeat) pts.push(pts[0].clone()); // the exe's file repeated the first point at the end: keep that
  const r = (v) => Math.round(v * 1e6) / 1e6;
  return pts.map((p) => [r(p.x), r(p.y), r(p.z)]);
}

// sends one edited curve to the backend, which writes it into the exe's own file
export async function saveLatCurve(backendUrl, jaw, curve) {
  const res = await fetch(`${backendUrl}/api/save-lat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jaw, id: curve.id, points: curveToPoints(curve) }),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.message);
  return result;
}

// tooth numbers from the backend ({ id, a: [x,y,z], b: [x,y,z] or null }) -> { id, a: Vector3, b: Vector3 | null }
export function makeToothLabels(list) {
  return (list || []).map((l) => ({
    id: l.id,
    a: new THREE.Vector3(...l.a),
    b: l.b ? new THREE.Vector3(...l.b) : null,
  }));
}
