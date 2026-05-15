#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = { cwd: process.cwd(), dryRun: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--cwd") args.cwd = argv[++i];
    else if (a === "--dry-run") args.dryRun = true;
    else throw new Error(`Unknown argument: ${a}`);
  }
  return args;
}

const args = parseArgs(process.argv);
const root = path.resolve(args.cwd);
const eventDir = path.join(root, "eventSheets");
if (!fs.existsSync(eventDir)) throw new Error(`eventSheets folder not found in ${root}`);

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function writeJson(file, data) {
  if (!args.dryRun) fs.writeFileSync(file, JSON.stringify(data, null, "\t") + "\n");
}
function makeGroup(title, description, children) {
  return {
    eventType: "group",
    disabled: false,
    title,
    description,
    isActiveOnStart: true,
    children
  };
}
function conditionIds(event) {
  return (event.conditions || []).map(c => `${c.objectClass || ""}.${c.id || ""}`.toLowerCase()).join(" ");
}
function actionIds(event) {
  return (event.actions || []).map(a => `${a.objectClass || ""}.${a.id || a.callFunction || ""}`.toLowerCase()).join(" ");
}
function allText(event) {
  return `${conditionIds(event)} ${actionIds(event)} ${JSON.stringify(event).toLowerCase()}`;
}
function titleForEvent(event, file) {
  if (event.eventType === "function-block") return "Functions";
  if (event.eventType === "script") return "Scripts";
  if (event.eventType !== "block") return "Gameplay";
  const t = allText(event);
  const fileLower = file.toLowerCase();

  if (t.includes("browser.log") || t.includes('"log"')) return "Debug";
  if (t.includes("on-start-of-layout") || t.includes("set-source") || t.includes("initial")) return "Setup";
  if (t.includes("on-any-click") || t.includes("on-any-key") || t.includes("on-any-touch-start") || t.includes("controlmethod")) return "Input";
  if (t.includes("video.") || t.includes("has-ended") || t.includes("on-playback-event") || t.includes("incrementscene") || t.includes("go-to-nextprevious-layout")) return "Video And Scene Flow";
  if (t.includes("loader") || t.includes("progress") || fileLower.includes("loader")) return "Progress UI";
  if (t.includes("matching") || t.includes("imagecard") || t.includes("connectorline")) return "Matching Activity";
  if (t.includes("checkpoint") || t.includes("touchdot") || t.includes("trace")) return "Tracing";
  if (t.includes("drag") || t.includes("drop")) return "Drag And Drop";
  if (t.includes("mic") || t.includes("record") || t.includes("speechrecognition")) return "Recording Controls";
  if (t.includes("butterfly")) return "Butterfly Activity";
  if (t.includes("grapes")) return "Grapes Activity";
  if (t.includes("feather")) return "Feather Activity";
  if (t.includes("scene") && t.includes("layer")) return "Scene Layer Routing";
  if (t.includes("star")) return "Stars";
  return "Gameplay";
}
function descriptionForTitle(title) {
  const descriptions = {
    "Setup": "Startup state, initial object preparation, and layout setup.",
    "Input": "Input-mode detection and direct input routing.",
    "Gameplay": "Primary gameplay interactions and progression logic.",
    "Drag And Drop": "Drag/drop handling and related reset behavior.",
    "Matching Activity": "Matching, connector, card, and pair-check behavior.",
    "Tracing": "Checkpoint tracing, touch-dot, and trace phase behavior.",
    "Recording Controls": "Microphone, recording, and playback control behavior.",
    "Butterfly Activity": "Butterfly activity interactions and progression.",
    "Grapes Activity": "Grapes activity interactions and progression.",
    "Feather Activity": "Feather activity interactions and progression.",
    "Video And Scene Flow": "Video playback hooks, narration flow, and scene transitions.",
    "Progress UI": "Loading/progress value and UI updates.",
    "Scene Layer Routing": "Shared scene layer visibility and routing helpers.",
    "Stars": "Shared star awarding and star feedback behavior.",
    "Functions": "Reusable helper function blocks.",
    "Scripts": "Script events used by this sheet.",
    "Debug": "Temporary diagnostics and console logging."
  };
  return descriptions[title] || `${title} events.`;
}
function appendGrouped(groups, title, event) {
  if (!groups.has(title)) groups.set(title, []);
  groups.get(title).push(event);
}
function countStructures(events) {
  let blocks = 0, funcs = 0;
  function walk(e) {
    if (Array.isArray(e)) return e.forEach(walk);
    if (!e || typeof e !== "object") return;
    if (e.eventType === "block") blocks++;
    if (e.eventType === "function-block") funcs++;
    for (const v of Object.values(e)) walk(v);
  }
  walk(events);
  return { blocks, funcs };
}

const changed = [];
for (const name of fs.readdirSync(eventDir).filter(f => f.endsWith(".json") && !f.endsWith(".uistate.json"))) {
  const file = path.join(eventDir, name);
  const data = readJson(file);
  const before = countStructures(data.events || []);
  const prefix = [];
  const groups = new Map();

  for (const event of data.events || []) {
    if (event.eventType === "variable" || event.eventType === "include") {
      prefix.push(event);
    } else if (event.eventType === "group") {
      const title = event.title || "Gameplay";
      if (!event.description) event.description = descriptionForTitle(title);
      appendGrouped(groups, title, event);
    } else {
      appendGrouped(groups, titleForEvent(event, name), event);
    }
  }

  const orderedTitles = [
    "Setup", "Input", "Progress UI", "Scene Layer Routing",
    "Gameplay", "Drag And Drop", "Matching Activity", "Tracing",
    "Recording Controls", "Butterfly Activity", "Grapes Activity", "Feather Activity",
    "Stars", "Video And Scene Flow", "Functions", "Scripts", "Debug"
  ];
  const result = [...prefix];
  const emitted = new Set();
  for (const title of orderedTitles) {
    if (!groups.has(title)) continue;
    const items = groups.get(title);
    emitted.add(title);
    if (items.length === 1 && items[0].eventType === "group") result.push(items[0]);
    else {
      const children = [];
      for (const item of items) {
        if (item.eventType === "group") children.push(...(item.children || []));
        else children.push(item);
      }
      result.push(makeGroup(title, descriptionForTitle(title), children));
    }
  }
  for (const [title, items] of groups.entries()) {
    if (emitted.has(title)) continue;
    const children = [];
    for (const item of items) {
      if (item.eventType === "group") children.push(...(item.children || []));
      else children.push(item);
    }
    result.push(makeGroup(title, descriptionForTitle(title), children));
  }

  const after = countStructures(result);
  if (before.blocks !== after.blocks || before.funcs !== after.funcs) {
    throw new Error(`${name}: event count changed unexpectedly`);
  }
  data.events = result;
  writeJson(file, data);
  changed.push(`${name}: blocks=${after.blocks}, functions=${after.funcs}, groups=${result.filter(e => e.eventType === "group").length}`);
}

console.log(`${args.dryRun ? "Would organize" : "Organized"} ${changed.length} event sheets.`);
console.log(changed.join("\n"));
