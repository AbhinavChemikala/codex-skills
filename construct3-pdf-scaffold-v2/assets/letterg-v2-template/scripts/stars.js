import "./guideHand.js";

// Progress steps that earn a star (2+3+2+2+1 = 10 total activities)
const STAR_MILESTONES = [2, 5, 7, 9, 10];
const MAX_PROGRESS    = 10;  // add one more frame to your progress bar animation

// Sizes for different aspect ratio animations:
// - "Initial" animation is widescreen 1600x720 (2.22:1 ratio)
// - "Finish" animation is square 500x500 (1:1 ratio)
const STAR_CENTER_SIZE     = [1600, 720];
const STAR_FLIGHT_END_SIZE = [224, 100.8]; // Widescreen ratio for flight scale down
const STAR_RESTING_SIZE    = [190.15838, 190.15838];   // Square ratio for Finish/resting animation
const STAR_BOB_SIZE        = [205.15838, 205.15838];   // Square ratio for bobbing state

// ── HELPERS ───────────────────────────────────────────────────────────────────

const _sleep = ms => new Promise(r => setTimeout(r, ms));

// Force size of a sprite instance over a given duration by running on every animation frame
function _forceSize(star, width, height, duration) {
    const startTime = Date.now();
    return new Promise(resolve => {
        function tick() {
            const elapsed = Date.now() - startTime;
            if (elapsed >= duration || !star.behaviors) {
                // Final enforcement
                if (star.behaviors) {
                    star.width = width;
                    star.height = height;
                }
                resolve();
                return;
            }
            star.width = width;
            star.height = height;
            requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
    });
}

function _getStar(runtime, starNumber) {
    return runtime.objects.star2.getAllInstances()
        .find(s => s.instVars.starNumber === starNumber) ?? null;
}

// ── TICK-BASED SIZE ENFORCEMENT (PREVENTS RESETTING TO 500x500) ─────────────────

let isTickListenerRegistered = false;

function registerTickListener(runtime) {
    if (isTickListenerRegistered) return;
    isTickListenerRegistered = true;

    runtime.addEventListener("tick", () => {
        const allStars = runtime.objects.star2.getAllInstances();
        for (const star of allStars) {
            if (star.customTargetSize && (!star.behaviors.Tween || star.behaviors.Tween.allTweens().length === 0)) {
                star.width = star.customTargetSize[0];
                star.height = star.customTargetSize[1];
            }
        }
    });
}

// Automatically register at Construct startup
if (typeof runOnStartup !== "undefined") {
    runOnStartup(async runtime => {
        registerTickListener(runtime);
    });
}

// ── MAIN ──────────────────────────────────────────────────────────────────────

globalThis.DoStarIncrement = async function(runtime) {
    registerTickListener(runtime);

    const gv = runtime.globalVars;
    if (gv.currentProgress >= MAX_PROGRESS) return;

    gv.currentProgress++;

    if (STAR_MILESTONES.includes(gv.currentProgress)) {
        gv.currentStars++;
        await _earnedStar(runtime, gv.currentProgress);
    } else {
        await _progressOnly(runtime, gv.currentProgress);
    }
};

// ── STAR EARNED: play Initial (center, 1500px) → fly & scale down → play Finish → bob ──────

async function _earnedStar(runtime, starNumber) {
    const star = _getStar(runtime, starNumber);
    if (!star) return;

    const lw = runtime.layout.width;
    const lh = runtime.layout.height;

    // The star is already sitting at its final holder position — save it
    const holderX = star.x;
    const holderY = star.y;

    // Stop any active tweens on this star before starting
    for (const t of star.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Disable tick enforcement during active manual scaling animations
    delete star.customTargetSize;

    // Teleport to screen center, make visible
    star.x       = lw / 2;
    star.y       = lh / 2;
    star.opacity = 100;
    star.angle   = 0;

    // Play "Initial" animation (scales down from very big to normal size inside canvas)
    star.setAnimation("Initial");
    star.animationFrame = 0;
    star.startAnimation("beginning");
    // --> ADD SFX 1 HERE (e.g. Initial Start)
    runtime.callFunction("PlaySound", "FX01 1");

    // Force size to be BIG (1500x1500px) at the center while "Initial" animation plays (1.6s)
    await _forceSize(star, STAR_CENTER_SIZE[0], STAR_CENTER_SIZE[1], 1600);

    // Create starTrail at the start of flight
    const trail = runtime.objects.starTrail.createInstance(star.layer.index, star.x, star.y);
    trail.width = star.width;
    trail.height = star.height;
    trail.opacity = 100;
    trail.setAnimation("Animation 1");
    trail.startAnimation("beginning");

    let isFlying = true;
    function updateTrail() {
        if (!isFlying || !trail.runtime) return;
        trail.x = star.x;
        trail.y = star.y;
        trail.width = star.width;
        trail.height = star.height;
        trail.angle = star.angle;
        requestAnimationFrame(updateTrail);
    }
    requestAnimationFrame(updateTrail);
    runtime.callFunction("PlaySound", "FX04 1");

    // Fly back to holder + scale down to resting size + straighten angle simultaneously
    await Promise.all([
        star.behaviors.Tween.startTween("position", [holderX, holderY], 0.5, "out-cubic"),
        star.behaviors.Tween.startTween("size",     STAR_FLIGHT_END_SIZE,0.5, "out-cubic"),
        star.behaviors.Tween.startTween("angle",    0,                  0.1, "out-cubic"),
    ]);

    await _sleep(500);

    // Destroy trail before starting the finish animation
    isFlying = false;
    trail.destroy();

    // Stop active fly-back/scale tweens
    for (const t of star.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Set position and properties exactly
    star.x      = holderX;
    star.y      = holderY;
    star.angle  = 0;

    // Play "Finish" animation (pulse effect confirmation)
    star.setAnimation("Finish");
    
    // Force size immediately to prevent single-frame flash to 500x500
    star.width  = STAR_RESTING_SIZE[0];
    star.height = STAR_RESTING_SIZE[1];
    star.animationFrame = 0;
    star.startAnimation("beginning");
    runtime.callFunction("PlaySound", "FX04 1");

    // Force size to STAR_RESTING_SIZE while "Finish" animation plays (1.6s total)
    // Part 1: Force size for 800ms (middle of Finish animation)
    await _forceSize(star, STAR_RESTING_SIZE[0], STAR_RESTING_SIZE[1], 800);

    // Update progress bar frame in the middle of Finish animation
    const bar = runtime.objects.progress.getFirstInstance();
    if (bar) bar.animationFrame = runtime.globalVars.currentProgress;

    // Part 2: Force size for remaining 800ms
    await _forceSize(star, STAR_RESTING_SIZE[0], STAR_RESTING_SIZE[1], 800);

    // Final size enforcement after animation stops on its last frame
    star.width  = STAR_RESTING_SIZE[0];
    star.height = STAR_RESTING_SIZE[1];
    star.angle  = 0;

    // Set target size for tick enforcement
    star.customTargetSize = STAR_RESTING_SIZE;

    // Stop bobbing on all previous milestone stars and reset them to original size
    const allStars = runtime.objects.star2.getAllInstances();
    for (const s of allStars) {
        if (s.instVars.starNumber < starNumber && STAR_MILESTONES.includes(s.instVars.starNumber)) {
            // Stop any active tweens
            for (const t of s.behaviors.Tween.allTweens()) {
                t.stop();
            }
            // Enforce correct static target size
            s.customTargetSize = STAR_RESTING_SIZE;
            // Reset to original static size smoothly
            s.behaviors.Tween.startTween("size", STAR_RESTING_SIZE, 0.2, "out-cubic");
            s.angle  = 0;
        }
    }

    // Idle bob loop (bob between the original size and +5px bobbing size)
    star.behaviors.Tween.startTween("size", STAR_BOB_SIZE, 0.75, "linear", {
        tags       : "bob",
        loop       : true,
        pingPong   : true,
        repeatCount: -1,
    });
}

// ── PROGRESS ONLY: play Initial (center, 1500px) → fly & scale down → shrink to 0 ─────────

async function _progressOnly(runtime, starNumber) {
    const star = _getStar(runtime, starNumber);
    if (!star) return;

    const lw = runtime.layout.width;
    const lh = runtime.layout.height;

    // Save holder position
    const holderX = star.x;
    const holderY = star.y;

    // Stop any active tweens on this star before starting
    for (const t of star.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Disable tick enforcement during active manual scaling animations
    delete star.customTargetSize;

    // Teleport to screen center, make visible
    star.x       = lw / 2;
    star.y       = lh / 2;
    star.opacity = 100;
    star.angle   = 0;

    // Play "Initial" animation
    star.setAnimation("Initial");
    star.animationFrame = 0;
    star.startAnimation("beginning");
    runtime.callFunction("PlaySound", "FX01 1");

    // Force size to be BIG (1500x1500px) at center while "Initial" plays (1.6s)
    await _forceSize(star, STAR_CENTER_SIZE[0], STAR_CENTER_SIZE[1], 1600);

    // Create starTrail at the start of flight
    const trail = runtime.objects.starTrail.createInstance(star.layer.index, star.x, star.y);
    trail.width = star.width;
    trail.height = star.height;
    trail.opacity = 100;
    trail.setAnimation("Animation 1");
    trail.startAnimation("beginning");

    let isFlying = true;
    function updateTrail() {
        if (!isFlying || !trail.runtime) return;
        trail.x = star.x;
        trail.y = star.y;
        trail.width = star.width;
        trail.height = star.height;
        trail.angle = star.angle;
        requestAnimationFrame(updateTrail);
    }
    requestAnimationFrame(updateTrail);
    runtime.callFunction("PlaySound", "FX04 1");
    // Fly to position and scale down to resting size
    await Promise.all([
        star.behaviors.Tween.startTween("position", [holderX, holderY], 0.4, "out-cubic"),
        star.behaviors.Tween.startTween("size",     STAR_FLIGHT_END_SIZE,0.4, "out-cubic"),
        star.behaviors.Tween.startTween("angle",    0,                  0.1, "out-cubic"),
    ]);
    await _sleep(400);

    // Destroy trail before starting the shrink-to-zero phase
    isFlying = false;
    trail.destroy();

    // Stop active tweens
    for (const t of star.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Once it reaches the position, immediately shrink the star to 0 using out-cubic easing
    await star.behaviors.Tween.startTween("size", [0, 0], 0.2, "out-cubic");
    await _sleep(200);

    // Stop active tweens
    for (const t of star.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Clean final state: set size, angle, opacity to 0
    star.width   = 0;
    star.height  = 0;
    star.angle   = 0;
    star.opacity = 0;

    // Force 0x0 size statically
    star.customTargetSize = [0, 0];

    // Update progress bar frame AFTER the star animation finishes
    const barInstance = runtime.objects.progress.getFirstInstance();
    if (barInstance) barInstance.animationFrame = runtime.globalVars.currentProgress;
}