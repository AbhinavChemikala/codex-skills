# Letter G V2 Construct Project Conventions

Use these conventions when creating a Construct 3 project from a PDF with the updated Letter G V2 base.

## Project Shape

- Project format is Construct 3 source folder, not an exported web build or `.c3p`.
- Viewport is 1280x720.
- First layout is `MainLayout`.
- Universal files are `project.c3proj`, `layouts/MainLayout.json`, `eventSheets/GlobalSheet.json`, and `eventSheets/Loader.json`.
- Scene layouts are `L_Scene1`, `L_Scene2`, ...
- Scene event sheets are `ES_Scene1`, `ES_Scene2`, ...
- MainLayout scene parent layers are `Scene1`, `Scene2`, ...

## Layers

- MainLayout common layers must remain complete: `Video`, `UI`, `Overlay`, `Loader_BG`.
- Scene parent layers contain generated scene-specific child layers such as `S1_Game`, `S2_Game`, `S2_MatchingActivity`, `S3_TracingActivity`, or `S4_Read`.
- `L_Scene1` owns important shared/global instances. Preserve `frame`, `Video`, `UI`, `Overlay`, and `S1_StartUI` from the template with instances intact.
- `S1_StartUI` contains `startbg`, `startbtn`, and `Continue`. Do not reduce it to only `startbtn`.
- Later generated scene layouts may use empty common layers unless the template convention requires preserved instances.

## GlobalSheet And Loader

- `GlobalSheet` includes every `ES_SceneN` and `Loader`.
- Preserve global variables and shared logic, especially `currentStars`, `currentProgress`, `currentScene`, `checkOnPlayed`, `gameOVer`, and `ContinueVideoTime`.
- Preserve developer keyboard shortcuts (keys 1-6) on startup in `GlobalSheet` to jump checkpoints and seek video.
- Preserve the `PlaySound(soundName)` global function in `GlobalSheet` to play sounds dynamically by name.
- Update hardcoded total scene count inside `SetSceneLayersActive` script blocks when scene count changes.
- Preserve star/progress, retry, scene routing, video routing, and continue/resume routing logic.
- Preserve `Loader` exactly unless the user requests loader changes. It owns the video-ready gate, loading progress, first scene activation, and Continue button visibility behavior.

## Star And Progress System

- V2 uses `scripts/stars.js` for progress increments.
- Completion logic should call `DoStarIncrement(runtime)` when adding progress.
- `currentProgress` has 10 activity progress steps. Star milestones are handled in `stars.js`.
- `currentStars` still tracks earned star count but should not be used as the only progress-frame source.
- Preserve `star2`, `starTrail`, `starsHolder`, `progress`, `3starProgress`, `starpanel`, `ClickVFX`, and related images.
- Preserve universal audio/effects used by progress and interactions: `starsound`, `whoosh 1`, `whoosh 2`, `snap`, `snap place`, `star`, `You got a star!`, `You got one more star!`, `FX01 1`, `FX02 1`, `FX03 1`, and `FX04 1`.

## Required Runtime Objects

Keep these object types even when they appear only in shared event logic, runtime scripts, or preserved common layers:

`LocalStorage`, `Array`, `Audio`, `Browser`, `Touch`, `Video`, `Continue`, `ClickVFX`, `Retry`, `startbg`, `startbtn`, `starTrail`, `star2`, `starsHolder`, `progress`, `3starProgress`, `starpanel`.

## Generated Event Sheet Standard

- Include `GlobalSheet`.
- Use `sceneState` in Scene 1 and `sceneNState` in later scenes.
- Create `Setup`, `Gameplay`, `Video And Scene Flow`, and `Functions`.
- Scene 1 start flow should initialize the V2 UI: request fullscreen, reset/play `Video`, show `UI`, hide and disable `S1_StartUI`, play `bright garden music`, and set `progress` animation frame from `currentProgress`. It must also handle Continue button touch inputs to restore checkpoints from `localStorage`.
- Keep placeholder video-flow blocks easy to replace when adding PDF-specific logic later.
