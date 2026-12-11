// =====================================================================
// Reading the result files of GeometryKernel.exe (IdentifyLAT and TeethNumber)
// and writing an edited LAT back into the same file.
//
// We do not know the exact JSON layout yet, so this reader accepts the usual ones:
//   { "11": [[x,y,z], ...], "12": ... }
//   { "teeth": [ { "id": 11, "points": [ {"x":..,"y":..,"z":..}, ... ] }, ... ] }
//   { "Upper": { "Tooth_11": { "LAT": [x,y,z, x,y,z, ...] } } }
//   one file per tooth: 11.json -> [[x,y,z], ...]
// A tooth number (11-18, 21-28, 31-38, 41-48) is taken from a key ("11", "Tooth_11"),
// from a field next to the points (id / tooth / toothId / toothNumber / number / fdi / label / name),
// or from the file name (11.json). Teeth 1x and 2x are upper, 3x and 4x are lower.
// Old-style CSV files (x,y,z per line) are still read too.
// =====================================================================
const fs = require("fs");
const path = require("path");

// keys whose numbers are directions, not points on the model
const SKIP_KEYS = /normal|direction|^dir$|axis|vector|color|colour/i;
const ID_FIELDS = ["id", "tooth", "toothid", "tooth_id", "toothnumber", "tooth_number", "number", "fdi", "label", "name", "toothname"];

// a key or id value: "11", "Tooth_11", "tooth 11", "FDI11", 11  ->  "11"   (anything else -> null)
function toothFrom(value) {
  if (typeof value === "number" && Number.isInteger(value)) value = String(value);
  if (typeof value !== "string") return null;
  const m = value.trim().match(/^(?:tooth|fdi|t)?[\s_\-#:]*([1-4][1-8])$/i);
  return m ? m[1] : null;
}

// a file name: "11.json", "LAT_11.json", "11_lat.json" -> "11" (two digits standing on their own)
function toothFromFileName(file) {
  const m = path.parse(file).name.match(/(?:^|\D)([1-4][1-8])(?:\D|$)/);
  return m ? m[1] : null;
}

const isNum = (v) => typeof v === "number" && Number.isFinite(v);

// one point: [x,y,z] or {x,y,z} (any upper/lower case)  ->  { p: [x,y,z], keys } or null
function readPoint(v) {
  if (Array.isArray(v) && v.length >= 3 && v.length <= 4 && v.slice(0, 3).every(isNum)) {
    return { p: v.slice(0, 3), keys: null };
  }
  if (v && typeof v === "object" && !Array.isArray(v)) {
    const k = {};
    for (const key of Object.keys(v)) {
      const l = key.toLowerCase();
      if ((l === "x" || l === "y" || l === "z") && isNum(v[key])) k[l] = key;
    }
    if (k.x && k.y && k.z) return { p: [v[k.x], v[k.y], v[k.z]], keys: [k.x, k.y, k.z] };
  }
  return null;
}

// a list of points -> { points, format } or null.
// format: "arrays" ([[x,y,z],...]), "objects" ([{x,y,z},...], with keys) or "flat" ([x,y,z,x,y,z,...])
function readPointList(v) {
  if (!Array.isArray(v) || v.length === 0) return null;
  if (v.every(isNum)) {
    if (v.length < 6 || v.length % 3 !== 0) return null;
    const points = [];
    for (let i = 0; i < v.length; i += 3) points.push([v[i], v[i + 1], v[i + 2]]);
    return { points, format: { kind: "flat" } };
  }
  const read = v.map(readPoint);
  if (read.some((r) => !r)) return null;
  if (read[0].keys) return { points: read.map((r) => r.p), format: { kind: "objects", keys: read[0].keys } };
  return { points: read.map((r) => r.p), format: { kind: "arrays", width: v[0].length } };
}

// the tooth number written in a field of this object (id, tooth, toothNumber ...), or null
function idField(obj) {
  for (const key of Object.keys(obj)) {
    if (ID_FIELDS.includes(key.toLowerCase())) {
      const t = toothFrom(obj[key]);
      if (t) return t;
    }
  }
  return null;
}

// walks the whole JSON and returns every point list and every single point it finds,
// each with the tooth it belongs to and its path inside the JSON:
// [{ tooth, path: [...keys], list: {points, format} } or { tooth, path, point: [x,y,z] }]
function findEntries(json, fileTooth) {
  const found = [];
  const walk = (v, p, tooth) => {
    const list = readPointList(v);
    if (list) {
      found.push({ tooth, path: p, list });
      return;
    }
    const pt = readPoint(v);
    if (pt) {
      found.push({ tooth, path: p, point: pt.p });
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((item, i) => walk(item, [...p, i], tooth));
    } else if (v && typeof v === "object") {
      const own = idField(v) || tooth;
      for (const key of Object.keys(v)) {
        if (ID_FIELDS.includes(key.toLowerCase())) continue;
        if (SKIP_KEYS.test(key)) continue; // a direction is not a point
        walk(v[key], [...p, key], toothFrom(key) || own);
      }
    }
  };
  walk(json, [], fileTooth);
  return found;
}

const jawOf = (tooth) => (tooth[0] === "1" || tooth[0] === "2" ? "upper" : "lower");

// CSV lines "x,y,z" -> points
function parseCsvPoints(text) {
  const points = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.trim().split(/[,;\s]+/).filter((t) => t !== "").map(Number);
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) points.push(parts.slice(0, 3));
  }
  return points;
}

function readJson(file) {
  const text = fs.readFileSync(file, "utf8").replace(/^﻿/, ""); // a BOM at the start is allowed
  return JSON.parse(text);
}

// ---------------- Identify LAT ----------------
// files: the .json / .csv files the exe wrote. Returns
// { upper: [{ id, points, total, closedRepeat, source }], lower: [...], problems: [...] }
// "source" tells the save route where the curve lives: { file, path, format } (JSON) or { file, csv: true }
function readLatFiles(files) {
  const result = { upper: [], lower: [], problems: [] };
  const seen = new Set();

  const add = (tooth, points, source) => {
    if (!tooth || seen.has(tooth)) return;
    if (points.length < 3) {
      result.problems.push(`LAT of tooth ${tooth} has only ${points.length} points`);
      return;
    }
    seen.add(tooth);
    const first = points[0];
    const last = points[points.length - 1];
    const closedRepeat = points.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1], first[2] - last[2]) < 0.05;
    result[jawOf(tooth)].push({ id: tooth, points, total: points.length, closedRepeat, source });
  };

  for (const file of files) {
    const fileTooth = toothFromFileName(file);
    try {
      if (/\.csv$/i.test(file)) {
        add(fileTooth, parseCsvPoints(fs.readFileSync(file, "utf8")), { file, csv: true });
        continue;
      }
      const entries = findEntries(readJson(file), fileTooth).filter((e) => e.list && e.tooth);
      // one curve per tooth: the longest list of points
      const best = {};
      for (const e of entries) {
        if (!best[e.tooth] || e.list.points.length > best[e.tooth].list.points.length) best[e.tooth] = e;
      }
      for (const tooth of Object.keys(best)) {
        const e = best[tooth];
        add(tooth, e.list.points, { file, path: e.path, format: e.list.format });
      }
      if (Object.keys(best).length === 0) result.problems.push(`${path.basename(file)}: no tooth curves found in it`);
    } catch (err) {
      result.problems.push(`${path.basename(file)}: ${err.message}`);
    }
  }

  for (const jaw of ["upper", "lower"]) result[jaw].sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

// ---------------- TeethNumber ----------------
// Returns { upper: [{ id, a: [x,y,z], b: [x,y,z] | null }], lower: [...], problems }
// a = the first point of the tooth, b = the last one (line from the tooth to the number bubble).
function readNumberFiles(files) {
  const result = { upper: [], lower: [], problems: [] };
  const seen = new Set();

  const add = (tooth, pts) => {
    if (!tooth || seen.has(tooth) || pts.length === 0) return;
    seen.add(tooth);
    result[jawOf(tooth)].push({ id: tooth, a: pts[0], b: pts.length > 1 ? pts[pts.length - 1] : null });
  };

  for (const file of files) {
    const fileTooth = toothFromFileName(file);
    try {
      if (/\.csv$/i.test(file)) {
        // old format: two lines x,y,z, or one line with six numbers
        const text = fs.readFileSync(file, "utf8");
        const rows = text.split(/\r?\n/).map((l) => l.trim().split(/[,;\s]+/).filter((t) => t !== "").map(Number)).filter((r) => r.length >= 3 && r.every(Number.isFinite));
        if (rows.length === 1 && rows[0].length >= 6) add(fileTooth, [rows[0].slice(0, 3), rows[0].slice(3, 6)]);
        else add(fileTooth, rows.map((r) => r.slice(0, 3)));
        continue;
      }
      const byTooth = {};
      for (const e of findEntries(readJson(file), fileTooth)) {
        if (!e.tooth) continue;
        (byTooth[e.tooth] = byTooth[e.tooth] || []).push(...(e.list ? e.list.points : [e.point]));
      }
      for (const tooth of Object.keys(byTooth)) add(tooth, byTooth[tooth]);
      if (Object.keys(byTooth).length === 0) result.problems.push(`${path.basename(file)}: no tooth numbers found in it`);
    } catch (err) {
      result.problems.push(`${path.basename(file)}: ${err.message}`);
    }
  }

  for (const jaw of ["upper", "lower"]) result[jaw].sort((a, b) => a.id.localeCompare(b.id));
  return result;
}

// ---------------- Save an edited LAT ----------------
// writes the new points into the same place of the same file, in the same layout
function writeLat(source, points) {
  if (source.csv) {
    fs.writeFileSync(source.file, points.map((p) => p.join(",")).join("\n") + "\n");
    return;
  }
  const json = readJson(source.file);
  let value;
  if (source.format.kind === "flat") value = points.flat();
  else if (source.format.kind === "objects") {
    const [kx, ky, kz] = source.format.keys;
    value = points.map((p) => ({ [kx]: p[0], [ky]: p[1], [kz]: p[2] }));
  } else value = points.map((p) => (source.format.width === 4 ? [p[0], p[1], p[2], 1] : p));

  if (source.path.length === 0) {
    fs.writeFileSync(source.file, JSON.stringify(value, null, 2));
    return;
  }
  let node = json;
  for (const key of source.path.slice(0, -1)) node = node[key];
  node[source.path[source.path.length - 1]] = value;
  fs.writeFileSync(source.file, JSON.stringify(json, null, 2));
}

// ---------------- Exit codes ----------------
// Windows exit codes of a crashed program, in plain words
const CRASH_CODES = {
  0xc0000005: "the exe crashed (memory access violation)",
  0xc0000409: "the exe crashed (stack buffer overrun)",
  0xc00000fd: "the exe crashed (stack overflow)",
  0xc0000374: "the exe crashed (heap corruption)",
  0xc0000135: "a DLL the exe needs was not found",
  0xc0000142: "a DLL the exe needs could not start",
  0xc000001d: "the exe crashed (illegal instruction)",
  0xc0000094: "the exe crashed (division by zero)",
  0xc0000017: "not enough memory",
  0xe06d7363: "the exe stopped with an unhandled C++ error",
};

// 3221225477 -> "3221225477 (0xC0000005: the exe crashed (memory access violation))"
function describeExitCode(code, signal) {
  if (code === null || code === undefined) return signal ? `stopped by ${signal}` : "unknown";
  if (code === 0) return "0 (OK)";
  const u = code < 0 ? code >>> 0 : code; // Windows sometimes gives a negative number for the same code
  const hex = "0x" + u.toString(16).toUpperCase().padStart(8, "0");
  const words = CRASH_CODES[u];
  if (words) return `${u} (${hex}: ${words})`;
  if (u > 0xffff) return `${u} (${hex})`;
  return String(u);
}

module.exports = { readLatFiles, readNumberFiles, writeLat, describeExitCode, toothFrom, findEntries };
