# Current Project Conventions

Use these conventions when a user asks to create a Construct 3 project from a PDF using the goat project style.

- Project source folder format, not exported web build.
- Universal files: `project.c3proj`, `layouts/MainLayout.json`, `eventSheets/GlobalSheet.json`, `eventSheets/Loader.json`.
- Scene layout names: `L_Scene1`, `L_Scene2`, ...
- Scene event sheet names: `ES_Scene1`, `ES_Scene2`, ...
- MainLayout scene parent layers: `Scene1`, `Scene2`, ...
- Scene-specific child layers: `S{n}_Game`, plus activity layers like `S{n}_MatchingActivity`, `S{n}_TracingActivity`, `S{n}_Read`.
- Common layers: `Video`, `UI`, `Overlay`, `Loader_BG`.
- MainLayout common layers must be copied as complete layers with their object instances intact. This keeps shared UI such as stars, progress, retry/next controls, loader visuals, overlays, video objects, and paste-ready helpers like arrow prompts exactly where the template project placed them.
- In the current goat project, shared `UI` objects such as `starsHolder`, `progress`, `star2`, and `Retry` live on `layouts/L_Scene1.json`'s global `UI` layer, not on MainLayout's empty `UI` layer. Preserve `L_Scene1` `Video`, `UI`, and `Overlay` with instances intact, and generate later scene common layers empty to match the current convention.
- Scene 1 must include the `S1_StartUI` layer from the goat template and preserve its `startbtn` instance exactly. Generated `Video And Scene Flow` groups should be disabled by default in every scene event sheet.
- Common scene state variable convention:
  - Scene 1: `sceneState`
  - Scene N: `sceneNState`
- Common groups: `Setup`, `Gameplay`, `Video And Scene Flow`, `Functions`.
- Shared GlobalSheet behavior: star awarding, scene layer routing, video routing, restart controls.
- Shared Loader behavior: video-ready gate, loading progress, first scene activation.
