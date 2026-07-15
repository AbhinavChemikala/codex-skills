// ============================================
// guideHand.js
// Call from event sheet:
//   MoveGuideHand(runtime, 0, 4)  ← untraced, maxIndex 4
//   MoveGuideHand(runtime, 1, 6)  ← traced, maxIndex 6
//   StopGuideHand(runtime)        ← stop and hide
// ============================================

const HAND_SPEED = 266.666667; // pixels per second

let currentLoopId = 0;

function getHand(runtime) {
    return runtime.objects.HandSprite.getFirstInstance();
}

// ← Finds lowest index matching targetTrace, snaps hand there, returns that index
function snapToFirst(checkpoints, targetTrace, hand) {
    const available = checkpoints
        .filter(cp => cp.instVars.traceCount === targetTrace)
        .sort((a, b) => a.instVars.index - b.instVars.index);

    if (available.length > 0) {
        hand.x = available[0].x;
        hand.y = available[0].y;
        return available[0].instVars.index; // ← return the starting index
    }

    return 0;
}

function StopGuideHand(runtime) {
    currentLoopId++;
    const hand = getHand(runtime);
    hand.isVisible = false;
}

function MoveGuideHand(runtime, targetTrace, maxIndex) {
    currentLoopId++;
    const myLoopId = currentLoopId;

    const hand = getHand(runtime);

    for (const t of hand.behaviors.Tween.allTweens()) {
        t.stop();
    }

    // Snap to first valid checkpoint and get its index
    const initialCheckpoints = [...runtime.objects.Checkpoint.instances()];
    const startIndex = snapToFirst(initialCheckpoints, targetTrace, hand);
    runtime.globalVars.guideCheckpoint = startIndex; // ← start from correct index

    hand.isVisible = true;

    let lastTime = performance.now();

    function tick(now) {
        if (currentLoopId !== myLoopId) return;

        const dt = (now - lastTime) / 1000;
        lastTime = now;

        const checkpoints = [...runtime.objects.Checkpoint.instances()];

        const available = checkpoints.filter(
            cp => cp.instVars.traceCount === targetTrace
        );

        if (available.length === 0) {
            hand.isVisible = false;
            return;
        }

        const target = checkpoints.find(
            cp =>
                cp.instVars.index === runtime.globalVars.guideCheckpoint &&
                cp.instVars.traceCount === targetTrace
        );

        if (target) {
            const dx = target.x - hand.x;
            const dy = target.y - hand.y;
            const dist = Math.sqrt(dx * dx + dy * dy);
            const moveAmount = HAND_SPEED * dt;

            if (dist <= moveAmount) {
                hand.x = target.x;
                hand.y = target.y;
                runtime.globalVars.guideCheckpoint++;

                if (runtime.globalVars.guideCheckpoint > maxIndex) {
                    // Loop reset — snap to first valid again
                    const fresh = [...runtime.objects.Checkpoint.instances()];
                    const loopStart = snapToFirst(fresh, targetTrace, hand);
                    runtime.globalVars.guideCheckpoint = loopStart;
                }
            } else {
                hand.x += (dx / dist) * moveAmount;
                hand.y += (dy / dist) * moveAmount;
            }
        } else {
            runtime.globalVars.guideCheckpoint++;

            if (runtime.globalVars.guideCheckpoint > maxIndex) {
                const fresh = [...runtime.objects.Checkpoint.instances()];
                const loopStart = snapToFirst(fresh, targetTrace, hand);
                runtime.globalVars.guideCheckpoint = loopStart;
            }
        }

        requestAnimationFrame(tick);
    }

    requestAnimationFrame(tick);
}

function DebugSnapHand(runtime, targetTrace) {
    const checkpoints = [...runtime.objects.Checkpoint.instances()];
    
    const available = checkpoints
        .filter(cp => cp.instVars.traceCount === targetTrace)
        .sort((a, b) => a.instVars.index - b.instVars.index);

    console.log("=== DebugSnapHand ===");
    console.log("targetTrace:", targetTrace);
    console.log("Available checkpoints:", available.map(cp => ({
        index: cp.instVars.index,
        traceCount: cp.instVars.traceCount,
        x: cp.x,
        y: cp.y
    })));

    if (available.length > 0) {
        const first = available[0];
        console.log("Snapping to:", { x: first.x, y: first.y, index: first.instVars.index });

        const hand = getHand(runtime);
        hand.x = first.x;
        hand.y = first.y;
        hand.isVisible = true;

        console.log("Hand position after snap:", { x: hand.x, y: hand.y });
    } else {
        console.log("NO CHECKPOINTS FOUND for targetTrace:", targetTrace);
    }
}

globalThis.DebugSnapHand = DebugSnapHand;

globalThis.MoveGuideHand = MoveGuideHand;
globalThis.StopGuideHand = StopGuideHand;