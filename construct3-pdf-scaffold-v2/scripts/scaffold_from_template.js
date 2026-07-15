#!/usr/bin/env node
const fs = require("fs");
const path = require("path");

function parseArgs(argv) {
  const args = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--template") args.template = argv[++i];
    else if (a === "--out") args.out = argv[++i];
    else if (a === "--scene-plan") args.scenePlan = argv[++i];
    else if (a === "--scenes") args.scenes = Number(argv[++i]);
    else if (a === "--project-name") args.projectName = argv[++i];
    else throw new Error(`Unknown argument: ${a}`);
  }
  if (!args.out) throw new Error("Required: --out <folder>");
  if (!args.scenePlan && !args.scenes) throw new Error("Required: --scene-plan <json> or --scenes <count>");
  return args;
}

const args = parseArgs(process.argv);
const bundledTemplateRoot = path.resolve(__dirname, "..", "assets", "letterg-v2-template");
const templateRoot = path.resolve(args.template || bundledTemplateRoot);
const outRoot = path.resolve(args.out);
let sidCounter = Date.now();
function sid() { return sidCounter++; }
function readJson(file) { return JSON.parse(fs.readFileSync(file, "utf8")); }
function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, "\t") + "\n");
}
function clone(v) { return JSON.parse(JSON.stringify(v)); }
const V2_UNIVERSAL_OBJECT_TYPES = new Set([
  "3starProgress", "Array", "Audio", "Browser", "ClickVFX", "Continue", "LocalStorage",
  "Retry", "Touch", "Video", "progress", "starpanel", "starTrail", "star2",
  "starsHolder", "startbg", "startbtn"
]);
const V2_UNIVERSAL_SCRIPT_FILES = new Set(["stars.js"]);
const V2_UNIVERSAL_AUDIO_STEMS = new Set([
  "bright garden music", "starsound", "whoosh 1", "whoosh 2", "snap", "snap place",
  "star", "You got a star!", "You got one more star!",
  "FX01 1", "FX02 1", "FX03 1", "FX04 1"
]);
function cleanName(s) {
  return String(s || "")
    .replace(/[^A-Za-z0-9_]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_") || "Activity";
}
function normalizeSceneLayers(layers, sceneNumber) {
  const normalized = [];
  for (const layerName of layers) {
    const clean = cleanName(layerName);
    if (!normalized.includes(clean)) normalized.push(clean);
  }
  const gameLayer = `S${sceneNumber}_Game`;
  if (!normalized.includes(gameLayer)) normalized.unshift(gameLayer);
  if (sceneNumber === 1 && !normalized.includes("S1_StartUI")) normalized.push("S1_StartUI");
  return normalized;
}
function copyDir(src, dest) {
  if (!fs.existsSync(src)) throw new Error(`Template folder not found: ${src}`);
  if (fs.existsSync(dest)) {
    if (!fs.statSync(dest).isDirectory()) throw new Error(`Output path exists and is not a folder: ${dest}`);
    if (fs.readdirSync(dest).length) throw new Error(`Output folder already exists and is not empty: ${dest}`);
  }
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(entry.name)) continue;
    if (/backup/i.test(entry.name) && entry.name.endsWith(".zip")) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirExisting(s, d);
    else fs.copyFileSync(s, d);
  }
}
function copyDirExisting(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirExisting(s, d);
    else fs.copyFileSync(s, d);
  }
}
function deleteGeneratedScenes(root) {
  for (const dir of ["layouts", "eventSheets"]) {
    const full = path.join(root, dir);
    if (!fs.existsSync(full)) continue;
    for (const f of fs.readdirSync(full)) {
      if (/^(L|ES)_Scene\d+\.json$/.test(f) || /^(L|ES)_Scene\d+\.uistate\.json$/.test(f)) fs.rmSync(path.join(full, f), { force: true });
    }
  }
}
function deleteStaleEditorState(root) {
  for (const file of [
    path.join(root, "objecttypes.uistate.json"),
    path.join(root, "project.uistate.json"),
    path.join(root, "layouts", "MainLayout.uistate.json")
  ]) {
    if (fs.existsSync(file)) fs.rmSync(file, { force: true });
  }
  const layoutUiStateDir = path.join(root, "layouts", "uistate");
  if (fs.existsSync(layoutUiStateDir)) fs.rmSync(layoutUiStateDir, { recursive: true, force: true });
}

function loadPlan() {
  if (args.scenePlan) {
    const plan = readJson(path.resolve(args.scenePlan));
    if (!Array.isArray(plan.scenes) || !plan.scenes.length) throw new Error("scene-plan.json must contain a non-empty scenes array");
    return {
      projectName: args.projectName || plan.projectName || "Construct 3 PDF Project",
      scenes: plan.scenes.map((s, i) => ({
        title: s.title || `Scene ${i + 1}`,
        notes: s.notes || "",
        layers: normalizeSceneLayers(Array.isArray(s.layers) && s.layers.length ? s.layers : [`S${i + 1}_Game`], i + 1)
      }))
    };
  }
  return {
    projectName: args.projectName || "Construct 3 PDF Project",
    scenes: Array.from({ length: args.scenes }, (_, i) => ({
      title: `Scene ${i + 1}`,
      notes: "",
      layers: normalizeSceneLayers([`S${i + 1}_Game`], i + 1)
    }))
  };
}

function baseLayer(name) {
  return {
    name,
    overriden: 0,
    subLayers: [],
    instances: [],
    sid: sid(),
    effectTypes: [],
    isInitiallyVisible: false,
    isInitiallyInteractive: true,
    isHTMLElementsLayer: false,
    color: [1, 1, 1, 1],
    backgroundColor: [0.3686274509803922, 0.3686274509803922, 0.3686274509803922, 1],
    isTransparent: true,
    sampling: "auto",
    parallaxX: 1,
    parallaxY: 1,
    scaleRate: 1,
    forceOwnTexture: false,
    renderingMode: "3d",
    drawOrder: "z-order",
    useRenderCells: false,
    blendMode: "normal",
    zElevation: 0,
    global: false
  };
}
function findLayer(layers, name) {
  for (const l of layers || []) {
    if (l.name === name) return l;
    const found = findLayer(l.subLayers || [], name);
    if (found) return found;
  }
  return null;
}
function directInstanceTypes(layer) {
  return (layer.instances || []).map(instance => instance.type || instance.objectType || instance.name || "unknown");
}
function countLayerInstances(layer) {
  let count = (layer.instances || []).length;
  for (const subLayer of layer.subLayers || []) count += countLayerInstances(subLayer);
  return count;
}
function cloneCommonMainLayer(mainLayout, name) {
  const found = findLayer(mainLayout.layers, name);
  const layer = found ? clone(found) : baseLayer(name);
  layer.name = name;
  return layer;
}
function layerFromTemplate(main, name, fallbackName) {
  const found = findLayer(main.layers, name) || findLayer(main.layers, fallbackName);
  const layer = found ? clone(found) : baseLayer(name);
  layer.name = name;
  layer.sid = sid();
  layer.instances = [];
  layer.subLayers = [];
  return layer;
}
function commonSceneLayerFromTemplate(main, name, fallbackName, preserveInstances) {
  if (!preserveInstances) return layerFromTemplate(main, name, fallbackName);
  const found = findLayer(main.layers, name) || findLayer(main.layers, fallbackName);
  const layer = found ? clone(found) : baseLayer(name);
  layer.name = name;
  return layer;
}
function sceneStateVar(n) {
  return n === 1 ? "sceneState" : `scene${n}State`;
}
function variableEvent(name, type = "number", initialValue = "0") {
  return { eventType: "variable", name, type, initialValue, comment: "", isStatic: false, isConstant: false, sid: sid() };
}
function group(title, description, children, disabled = false) {
  return { eventType: "group", disabled, title, description, isActiveOnStart: true, children };
}
function condition(id, objectClass, parameters = {}) {
  return { id, objectClass, sid: sid(), parameters };
}
function action(id, objectClass, parameters = {}) {
  return { id, objectClass, sid: sid(), parameters };
}
function block(conditions, actions, children = []) {
  const b = { eventType: "block", conditions, actions, sid: sid() };
  if (children.length) b.children = children;
  return b;
}
function createScene1StartButtonBlock() {
  const notPlaying = condition("is-playing", "Video");
  notPlaying.isInverted = true;
  const playbackRate = action("set-playback-rate", "Video", { rate: "2" });
  playbackRate.disabled = true;
  return block([
    condition("on-touched-object", "Touch", { object: "startbtn", type: "start" }),
    notPlaying,
    condition("compare-eventvar", "System", { variable: "currentScene", comparison: 0, value: "1" })
  ], [
    action("request-fullscreen", "Browser", { mode: "stretch-letterbox-scale", "navigation-ui": "auto" }),
    action("set-playback-time", "Video", { time: "0" }),
    action("play", "Video"),
    playbackRate,
    action("set-layer-visible", "System", { layer: "\"UI\"", visibility: "visible" }),
    action("set-layer-visible", "System", { layer: "\"S1_StartUI\"", visibility: "invisible" }),
    action("set-layer-interactive", "System", { layer: "\"S1_StartUI\"", interactive: false }),
    action("play", "Audio", {
      "audio-file": { path: "bright garden music" },
      loop: "looping",
      volume: "-10",
      "stereo-pan": "0",
      "tag-optional": "\"\""
    }),
    action("set-animation-frame", "progress", { "frame-number": "currentProgress" })
  ]);
}
function createContinueButtonBlock() {
  const isPlaying = condition("is-playing", "Video");
  isPlaying.isInverted = true;
  const blockObj = block([
    condition("on-touched-object", "Touch", { object: "Continue", type: "start" }),
    isPlaying,
    condition("compare-eventvar", "System", { variable: "currentScene", comparison: 0, value: "1" })
  ], [
    action("request-fullscreen", "Browser", { mode: "stretch-letterbox-scale", "navigation-ui": "auto" }),
    action("set-layer-visible", "System", { layer: "\"S1_StartUI\"", visibility: "invisible" }),
    action("set-layer-interactive", "System", { layer: "\"S1_StartUI\"", interactive: false })
  ]);
  blockObj.children = [
    {
      eventType: "script",
      language: "javascript",
      script: [
        "const savedCheckpoint = localStorage.getItem(\"letterg_checkpoint\");",
        "const sceneNum = savedCheckpoint ? parseInt(savedCheckpoint, 10) : 2;",
        "",
        "const sceneConfig = {",
        "    2: { progress: 2, stars: 1, time: 32.64 },",
        "    3: { progress: 5, stars: 2, time: 70.320 },",
        "    4: { progress: 7, stars: 3, time: 111.200 },",
        "    5: { progress: 8, stars: 3, time: 138.520 },",
        "    6: { progress: 10, stars: 5, time: 178.360 }",
        "};",
        "",
        "const config = sceneConfig[sceneNum] || sceneConfig[2];",
        "",
        "runtime.globalVars.currentScene = sceneNum;",
        "runtime.globalVars.currentProgress = config.progress;",
        "runtime.globalVars.currentStars = config.stars;",
        "runtime.globalVars.ContinueVideoTime = config.time;",
        "",
        "// Set the overall progress visual element animation frame to match progress",
        "const progressInstances = [...runtime.objects.progress.instances()];",
        "progressInstances.forEach(inst => inst.animationFrame = config.progress);",
        "",
        "// Restore star2 instances based on milestone progress",
        "const STAR_MILESTONES = [2, 5, 7, 9, 10];",
        "const STAR_RESTING_SIZE = [190.15838, 190.15838];",
        "const STAR_BOB_SIZE  = [205.15838, 205.15838];",
        "",
        "let latestEarnedMilestone = 0;",
        "for (const m of STAR_MILESTONES) {",
        "    if (m <= config.progress) {",
        "        latestEarnedMilestone = m;",
        "    }",
        "}",
        "",
        "const allStars = runtime.objects.star2.getAllInstances();",
        "for (const s of allStars) {",
        "    const starNum = s.instVars.starNumber;",
        "    if (STAR_MILESTONES.includes(starNum) && starNum <= config.progress) {",
        "        s.opacity = 100;",
        "        s.angle = 0;",
        "        s.setAnimation(\"Finish\");",
        "        s.animationFrame = 39;",
        "        s.stopAnimation();",
        "        s.customTargetSize = STAR_RESTING_SIZE;",
        "        s.width = STAR_RESTING_SIZE[0];",
        "        s.height = STAR_RESTING_SIZE[1];",
        "        ",
        "        // Stop any active tweens",
        "        for (const t of s.behaviors.Tween.allTweens()) {",
        "            t.stop();",
        "        }",
        "        ",
        "        if (starNum === latestEarnedMilestone) {",
        "            s.behaviors.Tween.startTween(\"size\", STAR_BOB_SIZE, 0.75, \"linear\", {",
        "                tags: \"bob\",",
        "                loop: true,",
        "                pingPong: true,",
        "                repeatCount: -1",
        "            });",
        "        }",
        "    } else {",
        "        s.opacity = 0;",
        "        s.width = 0;",
        "        s.height = 0;",
        "        s.angle = 0;",
        "        s.customTargetSize = [0, 0];",
        "    }",
        "}"
      ]
    },
    block([], [
      action("set-layer-visible", "System", { layer: "\"Loader_BG\"", visibility: "visible" }),
      action("set-playback-time", "Video", { time: "ContinueVideoTime" }),
      action("play", "Video")
    ])
  ];
  return blockObj;
}
function createSceneEventSheet(n, title) {
  const stateVar = sceneStateVar(n);
  const gameplayChildren = [];
  if (n === 1) {
    gameplayChildren.push(createScene1StartButtonBlock());
    gameplayChildren.push(createContinueButtonBlock());
  }
  gameplayChildren.push(block([
    condition("compare-eventvar", "System", { variable: stateVar, comparison: 0, value: "2" }),
    condition("trigger-once-while-true", "System")
  ], [
    action("log", "Browser", { type: "log", message: `"Scene ${n} state 2 placeholder"` })
  ]));
  return {
    name: `ES_Scene${n}`,
    events: [
      { eventType: "include", includeSheet: "GlobalSheet" },
      variableEvent(stateVar),
      group("Setup", `Scene ${n} startup state and initial setup. ${title}`, [
        block([condition("on-start-of-layout", "System")], [
          action("set-eventvar-value", "System", { variable: stateVar, value: "0" })
        ])
      ]),
      group("Gameplay", `Scene ${n} activity logic placeholder. Replace this with PDF-specific interaction logic.`, gameplayChildren),
      group("Video And Scene Flow", `Scene ${n} video playback hooks and scene transition placeholders.`, [
        block([condition("on-playback-event", "Video", { event: "can-play-through" })], [
          action("play", "Video"),
          action("set-layer-visible", "System", { layer: "\"UI\"", visibility: "visible" })
        ]),
        block([
          condition("is-playing", "Video"),
          condition("compare-eventvar", "System", { variable: "currentScene", comparison: 0, value: String(n) })
        ], [
          action("log", "Browser", { type: "log", message: `"Scene ${n} video playing"` })
        ]),
        block([
          condition("has-ended", "Video"),
          condition("trigger-once-while-true", "System")
        ], [
          action("log", "Browser", { type: "log", message: `"Scene ${n} video ended"` }),
          action("set-eventvar-value", "System", { variable: stateVar, value: "1" })
        ])
      ], true),
      group("Functions", `Reusable Scene ${n} helper functions.`, [])
    ]
  };
}
function createSceneLayout(n, scene, templateLayout, mainLayout) {
  const preserveCommonInstances = n === 1;
  const frameTemplate = findLayer(templateLayout?.layers || [], "frame");
  const frame = frameTemplate ? commonSceneLayerFromTemplate(templateLayout, "frame", "frame", preserveCommonInstances) : null;
  if (frame && !preserveCommonInstances) {
    frame.global = false;
    frame.isInitiallyVisible = false;
    frame.isInitiallyInteractive = false;
  }
  const video = commonSceneLayerFromTemplate(templateLayout || mainLayout, "Video", "Video", preserveCommonInstances);
  if (!preserveCommonInstances) {
    video.isInitiallyVisible = true;
    video.global = false;
  }
  const sceneLayers = scene.layers.map(layerName => {
    const preserveLayerInstances = n === 1 && layerName === "S1_StartUI";
    const layer = commonSceneLayerFromTemplate(templateLayout || mainLayout, layerName, "S1_Game", preserveLayerInstances);
    layer.name = layerName;
    layer.global = true;
    layer.isInitiallyVisible = layerName === `S${n}_Game`;
    layer.isInitiallyInteractive = true;
    return layer;
  });
  const ui = commonSceneLayerFromTemplate(templateLayout || mainLayout, "UI", "UI", preserveCommonInstances);
  const overlay = commonSceneLayerFromTemplate(templateLayout || mainLayout, "Overlay", "Overlay", preserveCommonInstances);
  if (!preserveCommonInstances) {
    ui.global = false;
    ui.isInitiallyVisible = false;
    overlay.global = false;
    overlay.isInitiallyVisible = false;
    overlay.isInitiallyInteractive = false;
  }
  return {
    name: `L_Scene${n}`,
    layers: [frame, video, ...sceneLayers, ui, overlay].filter(Boolean),
    "scene-graphs-folder-root": { items: [], subfolders: [] },
    sid: sid(),
    "nonworld-instances": [],
    effectTypes: [],
    width: mainLayout.width || 1280,
    height: mainLayout.height || 720,
    unboundedScrolling: false,
    sampling: "auto",
    vpX: 0.5,
    vpY: 0.5,
    projection: "perspective",
    eventSheet: `ES_Scene${n}`
  };
}
function rebuildMainLayout(mainLayout, scenes) {
  const commonStart = [];
  const commonEnd = [];
  commonStart.push(cloneCommonMainLayer(mainLayout, "Video"));
  commonEnd.push(cloneCommonMainLayer(mainLayout, "UI"));
  commonEnd.push(cloneCommonMainLayer(mainLayout, "Overlay"));
  commonEnd.push(cloneCommonMainLayer(mainLayout, "Loader_BG"));

  const sceneParents = scenes.map((scene, index) => {
    const n = index + 1;
    const parent = baseLayer(`Scene${n}`);
    parent.isInitiallyVisible = false;
    parent.isInitiallyInteractive = false;
    parent.subLayers = scene.layers.map(layerName => {
      const layer = baseLayer(layerName);
      layer.isInitiallyVisible = layerName === `S${n}_Game`;
      layer.isInitiallyInteractive = true;
      return layer;
    });
    return parent;
  });
  mainLayout.layers = [...commonStart, ...sceneParents, ...commonEnd];
  mainLayout.width = mainLayout.width || 1280;
  mainLayout.height = mainLayout.height || 720;
  mainLayout.eventSheet = mainLayout.eventSheet || "GlobalSheet";
  return mainLayout;
}
function commonLayerReport(layout, names) {
  return names.map(name => {
    const layer = findLayer(layout.layers, name);
    if (!layer) return `${name}: missing`;
    const types = directInstanceTypes(layer);
    const preview = types.length ? ` (${types.slice(0, 8).join(", ")}${types.length > 8 ? ", ..." : ""})` : "";
    return `${name}: ${countLayerInstances(layer)} instance(s)${preview}`;
  });
}
function rebuildGlobalSheet(globalSheet, sceneCount) {
  const rest = (globalSheet.events || []).filter(e => e.eventType !== "include");
  const includes = [];
  for (let i = 1; i <= sceneCount; i++) includes.push({ eventType: "include", includeSheet: `ES_Scene${i}` });
  includes.push({ eventType: "include", includeSheet: "Loader" });
  function walk(v) {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== "object") return;
    if (v.eventType === "script" && Array.isArray(v.script)) {
      v.script = v.script.map(line => String(line).replace(/const totalScenes = \d+;/, `const totalScenes = ${sceneCount};`));
    }
    for (const x of Object.values(v)) walk(x);
  }
  rest.forEach(walk);
  globalSheet.events = [...includes, ...rest];
  return globalSheet;
}
function pruneProjectLists(project, sceneCount, projectName) {
  if (projectName) project.name = projectName;
  project.layouts = project.layouts || { items: [], subfolders: [] };
  project.eventSheets = project.eventSheets || { items: [], subfolders: [] };
  project.layouts.items = ["MainLayout", ...Array.from({ length: sceneCount }, (_, i) => `L_Scene${i + 1}`)];
  project.eventSheets.items = [...Array.from({ length: sceneCount }, (_, i) => `ES_Scene${i + 1}`), "GlobalSheet", "Loader"];
  project.firstLayout = "MainLayout";
  return project;
}
function jsonFiles(root) {
  if (!fs.existsSync(root)) return [];
  const files = [];
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    const full = path.join(root, entry.name);
    if (entry.isDirectory()) files.push(...jsonFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".json")) files.push(full);
  }
  return files;
}
function collectLayoutObjectTypes(root) {
  const used = new Set();
  const layoutsDir = path.join(root, "layouts");
  for (const file of jsonFiles(layoutsDir)) {
    if (file.endsWith(".uistate.json")) continue;
    const layout = readJson(file);
    function addInstances(instances) {
      for (const instance of instances || []) {
        const type = instance.type || instance.objectType || instance.name;
        if (type) used.add(type);
      }
    }
    function walkLayers(layers) {
      for (const layer of layers || []) {
        addInstances(layer.instances);
        walkLayers(layer.subLayers || []);
      }
    }
    walkLayers(layout.layers);
    addInstances(layout["nonworld-instances"]);
  }
  return used;
}
function collectEventObjectClasses(root) {
  const used = new Set();
  const eventSheetsDir = path.join(root, "eventSheets");
  for (const file of jsonFiles(eventSheetsDir)) {
    if (file.endsWith(".uistate.json")) continue;
    function walk(value) {
      if (Array.isArray(value)) return value.forEach(walk);
      if (!value || typeof value !== "object") return;
      if (typeof value.objectClass === "string" && value.objectClass !== "System") used.add(value.objectClass);
      if (typeof value.object === "string") used.add(value.object);
      if (typeof value["object-to-create"] === "string") used.add(value["object-to-create"]);
      for (const child of Object.values(value)) walk(child);
    }
    walk(readJson(file));
  }
  return used;
}
function collectProjectNames(folder) {
  const names = new Set(folder.items || []);
  for (const subfolder of folder.subfolders || []) {
    for (const name of collectProjectNames(subfolder)) names.add(name);
  }
  return names;
}
function pruneProjectTree(folder, keepNames) {
  return {
    items: (folder.items || []).filter(name => keepNames.has(name)),
    subfolders: (folder.subfolders || [])
      .map(subfolder => {
        const pruned = pruneProjectTree(subfolder, keepNames);
        pruned.name = subfolder.name;
        return pruned;
      })
      .filter(subfolder => (subfolder.items || []).length || (subfolder.subfolders || []).length)
  };
}
function removeEmptyDirs(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) removeEmptyDirs(path.join(dir, entry.name));
  }
  if (!fs.readdirSync(dir).length) fs.rmdirSync(dir);
}
function fileStem(fileName) {
  return path.basename(String(fileName || ""), path.extname(String(fileName || "")));
}
function removeUnlistedFiles(dir, keepNames) {
  let removed = 0;
  if (!fs.existsSync(dir)) return removed;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      removed += removeUnlistedFiles(full, keepNames);
      if (!fs.readdirSync(full).length) fs.rmdirSync(full);
    } else if (!keepNames.has(entry.name)) {
      fs.rmSync(full, { force: true });
      removed++;
    }
  }
  return removed;
}
function projectFileItems(folder) {
  const items = [...(folder.items || [])];
  for (const subfolder of folder.subfolders || []) items.push(...projectFileItems(subfolder));
  return items;
}
function pruneProjectFileTree(folder, keepNames) {
  return {
    items: (folder.items || []).filter(item => keepNames.has(item.name)),
    subfolders: (folder.subfolders || [])
      .map(subfolder => {
        const pruned = pruneProjectFileTree(subfolder, keepNames);
        pruned.name = subfolder.name;
        return pruned;
      })
      .filter(subfolder => (subfolder.items || []).length || (subfolder.subfolders || []).length)
  };
}
function collectReferencedMediaAndScripts(root, project) {
  const refs = {
    sound: new Set(),
    music: new Set(),
    video: new Set(),
    script: new Set()
  };
  const projectSounds = [
    ...projectFileItems(project.rootFileFolders?.sound || { items: [], subfolders: [] }),
    ...projectFileItems(project.rootFileFolders?.music || { items: [], subfolders: [] })
  ];
  const audioStemToName = new Map(projectSounds.map(item => [fileStem(item.name), item.name]));
  const soundStemToName = new Map(projectFileItems(project.rootFileFolders?.sound || { items: [], subfolders: [] }).map(item => [fileStem(item.name), item.name]));
  const musicStemToName = new Map(projectFileItems(project.rootFileFolders?.music || { items: [], subfolders: [] }).map(item => [fileStem(item.name), item.name]));

  function addAudioRef(value) {
    const audioPath = value && typeof value === "object" ? value.path : value;
    if (!audioPath) return;
    const stem = fileStem(audioPath);
    const fileName = audioStemToName.get(stem) || path.basename(String(audioPath));
    const target = projectFileItems(project.rootFileFolders?.music || { items: [], subfolders: [] }).some(item => item.name === fileName) ? refs.music : refs.sound;
    target.add(fileName);
  }
  function addVideoRef(value) {
    if (!value) return;
    refs.video.add(path.basename(String(value)));
  }
  function addScriptRef(value) {
    if (!value) return;
    refs.script.add(path.basename(String(value)));
  }
  function walk(value, key = "") {
    if (Array.isArray(value)) return value.forEach(v => walk(v, key));
    if (!value || typeof value !== "object") return;
    for (const [childKey, childValue] of Object.entries(value)) {
      if (childKey === "audio-file") addAudioRef(childValue);
      else if (["primary-source", "secondary-source"].includes(childKey)) addVideoRef(childValue);
      else if (["script-file", "script-url", "worker-script"].includes(childKey)) addScriptRef(childValue);
      walk(childValue, childKey);
    }
  }
  for (const dir of ["eventSheets", "layouts"]) {
    for (const file of jsonFiles(path.join(root, dir))) {
      if (!file.endsWith(".uistate.json")) walk(readJson(file));
    }
  }
  for (const scriptName of V2_UNIVERSAL_SCRIPT_FILES) refs.script.add(scriptName);
  for (const audioStem of V2_UNIVERSAL_AUDIO_STEMS) {
    if (musicStemToName.has(audioStem)) refs.music.add(musicStemToName.get(audioStem));
    if (soundStemToName.has(audioStem)) refs.sound.add(soundStemToName.get(audioStem));
  }
  const scriptsDir = path.join(root, "scripts");
  const visitedScripts = new Set();
  function addImportedScripts(scriptName) {
    if (visitedScripts.has(scriptName)) return;
    visitedScripts.add(scriptName);
    const scriptPath = path.join(scriptsDir, scriptName);
    if (!fs.existsSync(scriptPath)) return;
    const source = fs.readFileSync(scriptPath, "utf8");
    const importRe = /\bimport\s+(?:[^"']+\s+from\s+)?["']\.\/([^"']+)["']/g;
    let match;
    while ((match = importRe.exec(source))) {
      const imported = path.basename(match[1]);
      refs.script.add(imported);
      addImportedScripts(imported);
    }
  }
  for (const scriptName of [...refs.script]) addImportedScripts(scriptName);
  return refs;
}
function cleanupUnusedProjectFiles(root) {
  const projectPath = path.join(root, "project.c3proj");
  const project = readJson(projectPath);
  project.rootFileFolders = project.rootFileFolders || {};
  for (const key of ["script", "sound", "music", "video"]) {
    project.rootFileFolders[key] = project.rootFileFolders[key] || { items: [], subfolders: [] };
  }
  const refs = collectReferencedMediaAndScripts(root, project);
  const folders = {
    script: "scripts",
    sound: "sounds",
    music: "music",
    video: "videos"
  };
  const report = {};
  for (const [key, folderName] of Object.entries(folders)) {
    const existingCount = projectFileItems(project.rootFileFolders[key]).length;
    project.rootFileFolders[key] = pruneProjectFileTree(project.rootFileFolders[key], refs[key]);
    const kept = projectFileItems(project.rootFileFolders[key]).map(item => item.name);
    const removedFiles = removeUnlistedFiles(path.join(root, folderName), new Set(kept));
    report[key] = {
      kept,
      removedEntries: existingCount - kept.length,
      removedFiles
    };
  }
  writeJson(projectPath, project);
  return report;
}
function cleanupUnusedObjectTypesAndFamilies(root) {
  const projectPath = path.join(root, "project.c3proj");
  const project = readJson(projectPath);
  project.objectTypes = project.objectTypes || { items: [], subfolders: [] };
  project.families = project.families || { items: [], subfolders: [] };

  const objectTypeDir = path.join(root, "objectTypes");
  const familyDir = path.join(root, "families");
  const layoutTypes = collectLayoutObjectTypes(root);
  const eventClasses = collectEventObjectClasses(root);
  const projectObjectTypes = collectProjectNames(project.objectTypes);
  const projectFamilies = collectProjectNames(project.families);
  const keepObjectTypes = new Set([...layoutTypes].filter(name => projectObjectTypes.has(name)));
  const eventOnlyObjectTypes = [];
  const keepFamilies = new Set();

  for (const name of eventClasses) {
    if (projectObjectTypes.has(name)) {
      keepObjectTypes.add(name);
      if (!layoutTypes.has(name)) eventOnlyObjectTypes.push(name);
    }
    if (projectFamilies.has(name)) keepFamilies.add(name);
  }
  for (const name of V2_UNIVERSAL_OBJECT_TYPES) {
    if (projectObjectTypes.has(name)) keepObjectTypes.add(name);
  }

  for (const file of jsonFiles(familyDir)) {
    const family = readJson(file);
    if (keepFamilies.has(family.name)) {
      for (const member of family.members || []) keepObjectTypes.add(member);
    }
  }

  let removedObjectTypes = 0;
  for (const file of jsonFiles(objectTypeDir)) {
    const objectType = readJson(file);
    if (!keepObjectTypes.has(objectType.name)) {
      fs.rmSync(file, { force: true });
      removedObjectTypes++;
    }
  }
  removeEmptyDirs(objectTypeDir);

  let removedFamilies = 0;
  let trimmedFamilies = 0;
  for (const file of jsonFiles(familyDir)) {
    const family = readJson(file);
    family.members = (family.members || []).filter(member => keepObjectTypes.has(member));
    if (!keepFamilies.has(family.name) && !family.members.length) {
      fs.rmSync(file, { force: true });
      removedFamilies++;
      continue;
    }
    if (family.members.length !== (readJson(file).members || []).length) trimmedFamilies++;
    keepFamilies.add(family.name);
    writeJson(file, family);
  }
  removeEmptyDirs(familyDir);

  project.objectTypes = pruneProjectTree(project.objectTypes, keepObjectTypes);
  project.families = pruneProjectTree(project.families, keepFamilies);
  writeJson(projectPath, project);

  return {
    layoutObjectTypes: [...layoutTypes].sort(),
    eventOnlyObjectTypes: [...new Set(eventOnlyObjectTypes)].sort(),
    keptObjectTypeCount: keepObjectTypes.size,
    removedObjectTypes,
    keptFamilyCount: keepFamilies.size,
    removedFamilies,
    trimmedFamilies
  };
}

const plan = loadPlan();
copyDir(templateRoot, outRoot);
deleteGeneratedScenes(outRoot);
deleteStaleEditorState(outRoot);

const mainPath = path.join(outRoot, "layouts", "MainLayout.json");
const globalPath = path.join(outRoot, "eventSheets", "GlobalSheet.json");
const projectPath = path.join(outRoot, "project.c3proj");
const mainLayout = readJson(mainPath);
const firstTemplateLayoutPath = path.join(templateRoot, "layouts", "L_Scene1.json");
const firstTemplateLayout = fs.existsSync(firstTemplateLayoutPath) ? readJson(firstTemplateLayoutPath) : mainLayout;

const rebuiltMainLayout = rebuildMainLayout(mainLayout, plan.scenes);
writeJson(mainPath, rebuiltMainLayout);
writeJson(globalPath, rebuildGlobalSheet(readJson(globalPath), plan.scenes.length));
writeJson(projectPath, pruneProjectLists(readJson(projectPath), plan.scenes.length, plan.projectName));

for (let i = 0; i < plan.scenes.length; i++) {
  const n = i + 1;
  const sceneLayout = createSceneLayout(n, plan.scenes[i], firstTemplateLayout, mainLayout);
  writeJson(path.join(outRoot, "layouts", `L_Scene${n}.json`), sceneLayout);
  writeJson(path.join(outRoot, "eventSheets", `ES_Scene${n}.json`), createSceneEventSheet(n, plan.scenes[i].title));
}

const cleanupReport = cleanupUnusedObjectTypesAndFamilies(outRoot);
const fileCleanupReport = cleanupUnusedProjectFiles(outRoot);
fs.writeFileSync(path.join(outRoot, "scene-plan.generated.json"), JSON.stringify(plan, null, "\t") + "\n");
console.log(`Created Construct 3 scaffold at ${outRoot}`);
console.log(`Scenes: ${plan.scenes.length}`);
for (let i = 0; i < plan.scenes.length; i++) console.log(`${i + 1}. ${plan.scenes[i].title}: ${plan.scenes[i].layers.join(", ")}`);
console.log("Preserved MainLayout common layers:");
for (const line of commonLayerReport(rebuiltMainLayout, ["Video", "UI", "Overlay", "Loader_BG"])) console.log(`- ${line}`);
const generatedFirstScene = readJson(path.join(outRoot, "layouts", "L_Scene1.json"));
console.log("Preserved L_Scene1 common/global layers:");
for (const line of commonLayerReport(generatedFirstScene, ["Video", "UI", "Overlay", "S1_StartUI"])) console.log(`- ${line}`);
console.log("Pruned unused template object types and families:");
console.log(`- Kept ${cleanupReport.keptObjectTypeCount} object type(s); removed ${cleanupReport.removedObjectTypes}.`);
console.log(`- Kept ${cleanupReport.keptFamilyCount} family/families; removed ${cleanupReport.removedFamilies}; trimmed ${cleanupReport.trimmedFamilies}.`);
if (cleanupReport.eventOnlyObjectTypes.length) console.log(`- Preserved event-sheet-only runtime object type(s): ${cleanupReport.eventOnlyObjectTypes.join(", ")}`);
console.log("Pruned unused template project files:");
for (const [kind, report] of Object.entries(fileCleanupReport)) {
  const kept = report.kept.length ? report.kept.join(", ") : "none";
  console.log(`- ${kind}: kept ${report.kept.length} (${kept}); removed ${report.removedEntries} project entr${report.removedEntries === 1 ? "y" : "ies"} and ${report.removedFiles} file(s).`);
}
