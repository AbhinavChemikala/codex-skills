#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = { cwd: process.cwd(), dryRun: false, scriptSpeed: [] };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--dry-run") args.dryRun = true;
    else if (a === "--cwd") args.cwd = argv[++i];
    else if (a === "--from") args.from = argv[++i];
    else if (a === "--to") args.to = argv[++i];
    else if (a === "--script-speed") args.scriptSpeed.push(argv[++i]);
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.from || !args.to) throw new Error("Required: --from WIDTHxHEIGHT --to WIDTHxHEIGHT");
  return args;
}

function parseSize(s) {
  const m = String(s).match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/i);
  if (!m) throw new Error(`Invalid size: ${s}`);
  return { w: Number(m[1]), h: Number(m[2]) };
}

const args = parseArgs(process.argv);
const from = parseSize(args.from);
const to = parseSize(args.to);
const sx = to.w / from.w;
const sy = to.h / from.h;
const uniform = Math.abs(sx - sy) < 1e-9;
if (!uniform) {
  throw new Error(`Non-proportional resize detected (${sx} x ${sy}). This script is for uniform scale migrations.`);
}
const SCALE = sx;
const root = path.resolve(args.cwd);
const changed = [];

function round(n) {
  if (!Number.isFinite(n)) return n;
  const r = Math.round(n * 1e6) / 1e6;
  return Object.is(r, -0) ? 0 : r;
}
function scaled(n) {
  return round(n * SCALE);
}
function fmtScaled(n) {
  const r = scaled(n);
  if (Number.isInteger(r)) return String(r);
  return String(r).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}
function isNumericLiteral(s) {
  return typeof s === "string" && /^\s*[+-]?(?:\d+\.?\d*|\.\d+)\s*$/.test(s);
}
function scaleNumericLiteralString(s) {
  if (!isNumericLiteral(s)) return s;
  const prefix = (s.match(/^\s*/) || [""])[0];
  const suffix = (s.match(/\s*$/) || [""])[0];
  return prefix + fmtScaled(Number(s.trim())) + suffix;
}
function scaleAllNumericLiterals(s) {
  if (typeof s !== "string") return s;
  return s.replace(/(?<![A-Za-z_])([+-]?(?:\d+\.\d+|\d+\.?|\.\d+))(?![A-Za-z_])/g, m => fmtScaled(Number(m)));
}
function scaleCoordinateExpression(s) {
  if (typeof s !== "string") return s;
  if (isNumericLiteral(s)) return scaleNumericLiteralString(s);
  const trimmed = s.trim();
  if (/^random\s*\(/i.test(trimmed)) return scaleAllNumericLiterals(s);
  if (/^Layout(?:Width|Height)\s*\/\s*\d+(?:\.\d+)?$/i.test(trimmed)) return s;
  return s.replace(/([+\-]\s*)(\d+\.\d+|\d+\.?|\.\d+)(?![A-Za-z_])/g, (m, op, num) => op + fmtScaled(Number(num)));
}
function scaleLoaderWidthExpression(s) {
  if (typeof s !== "string" || !s.includes("VideoProgress") || !s.includes("lerp")) return scaleCoordinateExpression(s);
  return s.replace(/\b106\b/g, fmtScaled(106)).replace(/\b305\b/g, fmtScaled(305));
}
function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function writeJson(file, data) {
  const txt = JSON.stringify(data, null, "\t") + "\n";
  if (!args.dryRun) fs.writeFileSync(file, txt);
  changed.push(path.relative(root, file));
}
function exists(p) {
  return fs.existsSync(path.join(root, p));
}

function scaleLayoutFile(file) {
  const data = readJson(file);
  if (typeof data.width === "number") data.width = data.width === from.w ? to.w : scaled(data.width);
  if (typeof data.height === "number") data.height = data.height === from.h ? to.h : scaled(data.height);

  const scaleInstance = inst => {
    if (inst.world) {
      for (const k of ["x", "y", "width", "height"]) {
        if (typeof inst.world[k] === "number") inst.world[k] = scaled(inst.world[k]);
      }
    }
    if (inst.properties) {
      for (const k of [
        "size", "left-margin", "right-margin", "top-margin", "bottom-margin",
        "speed", "initial-speed-randomiser", "size-randomiser", "x-randomiser",
        "y-randomiser", "acceleration", "gravity", "grow-rate", "grow-rate-randomiser"
      ]) {
        if (typeof inst.properties[k] === "number") inst.properties[k] = scaled(inst.properties[k]);
      }
    }
    if (inst.behaviors) {
      for (const [behaviorName, behavior] of Object.entries(inst.behaviors)) {
        if (!behavior || !behavior.properties) continue;
        if (/^Sine?/i.test(behaviorName) || /^Sin/i.test(behaviorName)) {
          for (const k of ["magnitude", "magnitude-random"]) {
            if (typeof behavior.properties[k] === "number") behavior.properties[k] = scaled(behavior.properties[k]);
          }
        }
      }
    }
  };

  const visitLayer = layer => {
    for (const inst of layer.instances || []) scaleInstance(inst);
    for (const sub of layer.subLayers || []) visitLayer(sub);
  };
  for (const layer of data.layers || []) visitLayer(layer);
  writeJson(file, data);
}

function scaleEventNode(node) {
  if (Array.isArray(node)) {
    node.forEach(scaleEventNode);
    return;
  }
  if (!node || typeof node !== "object") return;

  const p = node.parameters;
  if (p && typeof p === "object" && !Array.isArray(p)) {
    switch (node.id) {
      case "set-position":
      case "create-object":
      case "pick-overlapping-point":
      case "pick-nearestfurthest":
        if (typeof p.x === "string") p.x = scaleCoordinateExpression(p.x);
        if (typeof p.y === "string") p.y = scaleCoordinateExpression(p.y);
        break;
      case "set-size":
        if (typeof p.width === "string") p.width = scaleCoordinateExpression(p.width);
        if (typeof p.height === "string") p.height = scaleCoordinateExpression(p.height);
        break;
      case "set-width":
        if (typeof p.width === "string") p.width = scaleLoaderWidthExpression(p.width);
        break;
      case "set-height":
        if (typeof p.height === "string") p.height = scaleCoordinateExpression(p.height);
        break;
      case "set-scale":
        if (typeof p.scale === "string") p.scale = scaleAllNumericLiterals(p.scale);
        break;
      case "set-magnitude":
        if (typeof p.magnitude === "string") p.magnitude = scaleAllNumericLiterals(p.magnitude);
        break;
      case "tween-two-properties": {
        const prop = String(p.property || "").toLowerCase();
        if (["position", "size"].includes(prop)) {
          if (typeof p["end-x"] === "string") p["end-x"] = scaleCoordinateExpression(p["end-x"]);
          if (typeof p["end-y"] === "string") p["end-y"] = scaleCoordinateExpression(p["end-y"]);
        } else if (prop === "scale") {
          if (typeof p["end-x"] === "string") p["end-x"] = scaleAllNumericLiterals(p["end-x"]);
          if (typeof p["end-y"] === "string") p["end-y"] = scaleAllNumericLiterals(p["end-y"]);
        }
        break;
      }
      case "tween-one-property": {
        const prop = String(p.property || "").toLowerCase();
        if (["offsetx", "offsety"].includes(prop) && typeof p["end-value"] === "string") {
          p["end-value"] = scaleCoordinateExpression(p["end-value"]);
        }
        break;
      }
      default:
        break;
    }
  }

  for (const value of Object.values(node)) scaleEventNode(value);
}

const projectFile = path.join(root, "project.c3proj");
if (!fs.existsSync(projectFile)) throw new Error(`project.c3proj not found in ${root}`);
const project = readJson(projectFile);
project.viewportWidth = to.w;
project.viewportHeight = to.h;
writeJson(projectFile, project);

if (exists("layouts")) {
  for (const name of fs.readdirSync(path.join(root, "layouts"))) {
    if (name.endsWith(".json") && !name.endsWith(".uistate.json")) scaleLayoutFile(path.join(root, "layouts", name));
  }
}

if (exists("eventSheets")) {
  for (const name of fs.readdirSync(path.join(root, "eventSheets"))) {
    if (name.endsWith(".json") && !name.endsWith(".uistate.json")) {
      const file = path.join(root, "eventSheets", name);
      const data = readJson(file);
      scaleEventNode(data);
      writeJson(file, data);
    }
  }
}

for (const spec of args.scriptSpeed) {
  const [rel, constName] = String(spec).split(":");
  if (!rel || !constName) throw new Error(`Invalid --script-speed spec: ${spec}. Use file.js:CONST_NAME`);
  const file = path.join(root, rel);
  if (!fs.existsSync(file)) continue;
  const re = new RegExp(`(const\\s+${constName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*=\\s*)(\\d+(?:\\.\\d+)?)(\\s*;)`);
  let txt = fs.readFileSync(file, "utf8");
  txt = txt.replace(re, (m, a, n, b) => a + fmtScaled(Number(n)) + b);
  if (!args.dryRun) fs.writeFileSync(file, txt);
  changed.push(path.relative(root, file));
}

console.log(`${args.dryRun ? "Would update" : "Updated"} ${changed.length} files.`);
console.log(changed.join("\n"));
