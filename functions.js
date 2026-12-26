// Surfaces any uncaught JS error or unhandled promise rejection directly
// on screen -- registered as the very first thing this file does, so it
// can catch failures from anywhere, including later in this same file.
// Exists because "a button is visually present but does nothing" is
// indistinguishable, from the outside, between a real thrown exception
// that killed every listener registered after it and a native-browser
// behavior silently intercepting the click (both have been real causes
// tonight) -- this makes that distinction directly visible instead of
// requiring Mac/Web Inspector access to find out. Kept permanently, not
// just for tonight's debugging: surfacing uncaught errors is worth having
// regardless.
function showJsErrorBanner(message){
    const banner = document.createElement("div");
    banner.className = "js-error-banner";
    banner.style.cssText = "position:fixed; top:0; left:0; right:0; z-index:999999; background:#c0392b; color:white; font-family:monospace; font-size:11px; padding:8px 32px 8px 8px; white-space:pre-wrap; word-break:break-word; box-shadow:0 2px 6px rgba(0,0,0,0.4);";
    banner.textContent = message;
    const closeBtn = document.createElement("span");
    closeBtn.textContent = "✕";
    closeBtn.style.cssText = "position:absolute; top:4px; right:8px; cursor:pointer; font-weight:bold;";
    closeBtn.addEventListener("click", () => banner.remove());
    banner.append(closeBtn);
    document.body ? document.body.appendChild(banner) : document.addEventListener("DOMContentLoaded", () => document.body.appendChild(banner));
}
window.addEventListener("error", (e) => {
    showJsErrorBanner(`JS ERROR: ${e.message}\n${(e.filename||"").split("/").pop()}:${e.lineno}:${e.colno}`);
});
window.addEventListener("unhandledrejection", (e) => {
    showJsErrorBanner(`UNHANDLED PROMISE REJECTION: ${e.reason?.stack || e.reason}`);
});


// Best-effort companion to the landscape overlay in styles.css. This can
// actively hold the device in portrait, but only under conditions most
// browsers require (fullscreen, or an installed/standalone PWA) -- it
// silently does nothing outside those, and iOS Safari never implemented
// this API at all in any context. The CSS overlay is what actually
// guarantees portrait-only behavior everywhere; this is purely a bonus
// where the platform allows it.
try { screen.orientation?.lock?.("portrait")?.catch(() => {}) } catch (e) {}

// Every page pins its <body> to height:100dvh so only its own inner
// scroll area moves, never the whole page (see e.g. #indexpage's comment).
// dvh is supposed to already track the real visible height, but has been
// reported unreliable in standalone-PWA mode specifically on some iOS
// versions -- landing short of the true screen height and leaving a bare
// (unpainted) strip below the footer that no page-level fix can close,
// since the deficit is in the height value itself, not in how any element
// divides it up. This computes the real visible height directly from
// window.innerHeight/visualViewport (both report the actual on-screen
// pixels, independent of whatever dvh resolves to) into a CSS custom
// property; every page's height rule falls back to
// `calc(var(--vh, 1vh) * 100)` as a third line after 100vh/100dvh, so a
// browser where dvh already works correctly is unaffected (it's simply
// never reached) and one where it doesn't gets the real value instead.
// visualViewport specifically (over plain innerHeight) is what actually
// updates correctly as iOS shows/hides its own chrome and the on-screen
// keyboard; resize alone can miss those on some versions.

// 1. Keep your custom property setter
function setRealViewportHeight() {
    const h = window.visualViewport?.height || window.innerHeight;
    document.documentElement.style.setProperty("--vh", `${h * 0.01}px`);
}
setRealViewportHeight();
window.addEventListener("resize", setRealViewportHeight);
window.visualViewport?.addEventListener("resize", setRealViewportHeight);
window.addEventListener("orientationchange", setRealViewportHeight);

// 1. Viewport Sizing & Positioning
function updateViewport() {
    const vv = window.visualViewport;
    const style = document.documentElement.style;
    
    if (vv) {
        style.setProperty('--app-height', `${vv.height}px`);
        style.setProperty('--app-top', `${vv.offsetTop}px`);
    } else {
        style.setProperty('--app-height', `${window.innerHeight}px`);
        style.setProperty('--app-top', '0px');
    }
}

if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", updateViewport);
    window.visualViewport.addEventListener("scroll", updateViewport);
}

window.addEventListener("resize", updateViewport);
window.addEventListener("orientationchange", updateViewport);

// Run immediately on load
updateViewport();

// 2. Prevent iOS from panning/scrolling the entire document window when keyboard opens
const lockDocumentScroll = () => {
    if (window.scrollY > 0) {
        window.scrollTo(0, 0);
    }
};

if (window.visualViewport) {
    window.visualViewport.addEventListener("scroll", lockDocumentScroll);
    window.visualViewport.addEventListener("resize", lockDocumentScroll);
}

document.addEventListener("focusin", (e) => {
    if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) {
        setTimeout(() => {
            window.scrollTo(0, 0);
            e.target.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }, 50);
    }
});

window.addEventListener("scroll", lockDocumentScroll);

// Add a simple touch-move blocker that only triggers when the keyboard is open
document.addEventListener("touchmove", (e) => {
    const vv = window.visualViewport;
    const isKeyboardOpen = vv && (window.innerHeight - vv.height > 100);

    if (isKeyboardOpen) {
        // Walk up the DOM to see if the user is touching inside ANY element that is scrollable
        let target = e.target;
        let isScrollable = false;

        while (target && target !== document.body && target !== document.documentElement) {
            const style = window.getComputedStyle(target);
            const overflowY = style.getPropertyValue('overflow-y');
            
            // Check if this element has scroll enabled and actually has content to scroll
            if ((overflowY === 'auto' || overflowY === 'scroll') && target.scrollHeight > target.clientHeight) {
                isScrollable = true;
                break;
            }
            target = target.parentElement;
        }

        // If it's inside a scrollable area, LET THEM SCROLL. 
        // If they are touching static areas or the dead space, block it.
        if (!isScrollable) {
            e.preventDefault();
        }
    }
}, { passive: false });
// The actual mechanism behind the keyboard/footer bug and the debug
// overlay/dialogs rendering off-screen: position:fixed anchors to the
// LAYOUT viewport, which never moves. On iOS, opening the keyboard can
// scroll the VISUAL viewport (what's actually drawn on screen) to bring
// the focused input above the keyboard -- independently of the layout
// viewport, and independently of anything html{position:fixed} controls,
// since that's a DOM-scroll-level fix and this is a compositor-level
// scroll. A fixed element sitting at top:0 relative to the layout
// viewport can end up scrolled entirely off the currently-visible screen.
// The fix is to stop trusting plain position:fixed for anything that must
// stay on screen during keyboard use, and instead track
// visualViewport.offsetTop/offsetLeft directly, repositioning live.
function pinToVisualViewport(el, topOffsetFraction = 0){
    const vv = window.visualViewport;
    if (!vv) return () => {}; // no visualViewport API -- nothing to track, leave plain fixed positioning as the fallback
    const update = () => {
        el.style.position = "fixed";
        el.style.margin = "0";
        el.style.top = `${vv.offsetTop + vv.height * topOffsetFraction}px`;
        // Horizontal centering computed against the element's own rendered
        // width, not left:0/margin:auto -- overriding position/top already
        // means overriding margin (set to 0 above), so auto-centering via
        // margin no longer applies once this runs.
        el.style.left = `${vv.offsetLeft + (vv.width - el.offsetWidth) / 2}px`;
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => { vv.removeEventListener("resize", update); vv.removeEventListener("scroll", update); };
}

// The keyboard-open layout glitch this is meant to fix (footer landing up
// near the header, a gap of bare background below it -- reported across
// exercises.html, settings.html, and template.html's workout-name field)
// is a documented, currently unresolved WebKit bug, not something app-side
// CSS alone can fully prevent: on iOS, opening the on-screen keyboard in
// an INSTALLED/standalone PWA specifically shrinks visualViewport/100dvh,
// but the two can desync from what's actually on screen -- the OS's own
// keyboard-avoidance scroll operates on a compositor-level "visual
// viewport" layer that sits above normal document scroll, which
// html{position:fixed} (styles.css) cannot fully override since that's a
// DOM/CSS-level mechanism, not a compositor one. setRealViewportHeight
// above reads whatever visualViewport.height currently reports -- but in
// standalone mode that value itself can go stale/stuck once the keyboard
// interaction starts, so correct JS logic reading a wrong number still
// produces a wrong layout.
//
// The documented workaround isn't a better read -- it's forcing WebKit to
// actually RE-MEASURE by toggling display on a full-viewport element
// (display:none, force a synchronous reflow, restore), which prompts it
// to recompute visualViewport/dvh correctly again. Run after the keyboard
// closes (blur), not while it's open (focus), since toggling display on
// an ancestor of the focused input would itself steal focus and close the
// keyboard mid-typing -- so this fixes the viewport staying wrong AFTER
// an input is done being edited, not the live-while-typing render (no
// app-side fix for that half currently exists; it's the open, unresolved
// half of this WebKit bug as of iOS 26).
// Every page's actual scroll container differs in structure (varies by
// page -- #exerciselist, #selectionlistdisplay, etc.), with no single
// reliable selector for "the current one" across all of them, and
// guessing wrong would restore scroll position onto the wrong element --
// a worse, more confusing jump than just leaving scroll position alone
// while the reflow runs.
let maxViewportHeight = window.innerHeight;
window.addEventListener("resize", () => { maxViewportHeight = Math.max(maxViewportHeight, window.innerHeight); });
function healViewportAfterKeyboard(){
    if (maxViewportHeight - window.innerHeight <= 4) return; // not actually stuck
    document.body.style.display = "none";
    void document.body.offsetHeight; // synchronous reflow -- forces the re-measure
    document.body.style.display = "";
    setRealViewportHeight();
}
document.addEventListener("focusout", (e) => {
    if (!["INPUT","TEXTAREA","SELECT"].includes(e.target.tagName)) return;
    setTimeout(healViewportAfterKeyboard, 150);
}, true);

// Disables pinch-zoom app-wide. CSS's touch-action:manipulation (styles.css)
// already covers double-tap-zoom and pinch-zoom in every standards-following
// browser, and the viewport meta tag's user-scalable=no covers the rest --
// except iOS Safari, which ignores user-scalable=no (an accessibility
// override since iOS 10) and still fires this non-standard two-finger-pinch
// event independent of touch-action. Left as the one JS-level backstop
// needed; unlike a touchend-timing double-tap guard, this can't misfire on
// legitimate fast repeated taps (e.g. mashing a weight/reps stepper), since
// it only ever fires for an actual multi-touch pinch gesture.
document.addEventListener("gesturestart", (e) => e.preventDefault());

// Shows a small tap-to-refresh banner once a newer service worker has
// finished installing and is sitting idle, waiting for permission to take
// over. Only one instance no matter how many times this fires.
function showUpdateBanner(worker) {
  if (document.getElementById("sw-update-banner")) return;
  const banner = document.createElement("div");
  banner.id = "sw-update-banner";
  banner.textContent = "Update available -- tap to refresh";
  banner.onclick = () => worker.postMessage("SKIP_WAITING");
  document.body.appendChild(banner);
}

// Small on-screen readout of exactly which build is controlling this page
// right now (sw.js's own CACHE_NAME, fetched live via postMessage rather
// than duplicated here, so it can never drift out of sync with the actual
// running worker) -- a direct, visible way to confirm a device is really on
// the latest deploy instead of inferring it from symptoms.
function showVersionTag(version) {
  if (document.getElementById("app-version-tag")) return;
  const tag = document.createElement("span");
  tag.id = "app-version-tag";
  // "logger-one-" dropped -- the header already shows the app's name, this
  // is just the version, like a superscript mark next to the wordmark.
  tag.textContent = version.replace(/^logger-one-/, "");
  tag.style.cssText = 'height:fit-content;padding-top:1vh; font-size:9px; color:rgb(250, 250, 250); pointer-events:none; font-family:monospace;';
  document.body.children['header'].appendChild(tag);
}
function requestVersionTag() {
  if (!navigator.serviceWorker.controller) return;
  const channel = new MessageChannel();
  channel.port1.onmessage = (e) => showVersionTag(e.data);
  navigator.serviceWorker.controller.postMessage("GET_VERSION", [channel.port2]);
}

// Registering the same URL twice is a safe no-op (the browser recognizes an
// already-registered worker and does nothing), so this can run unguarded on
// every page. Deferred to `load` so it doesn't compete with the page's own
// scripts/images for bandwidth on first paint.
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    requestVersionTag();
    navigator.serviceWorker.register("sw.js").then((reg) => {
      // GitHub Pages serves sw.js itself with Cache-Control: max-age=600 --
      // the spec requires browsers to bypass HTTP cache for the update
      // check register() does internally, but that's not reliably honored
      // on every WebKit version, especially in an installed PWA. An
      // explicit update() call is the same spec-mandated bypass, called
      // again here in case register()'s own implicit check was the one
      // that got a stale response.
      reg.update().catch(() => {});
      // A PWA resumed from the background doesn't fire "load" again -- check for a new version then too.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "visible") reg.update().catch(() => {});
      });

      // A newer worker already finished installing before this page even
      // opened (e.g. it updated in a tab that was open in the background).
      if (reg.waiting) showUpdateBanner(reg.waiting);

      // A newer worker starts installing sometime during this page's life.
      reg.addEventListener("updatefound", () => {
        const incoming = reg.installing;
        if (!incoming) return;
        incoming.addEventListener("statechange", () => {
          // "installed" + an existing controller = a real update (the very
          // first install ever also passes through "installed", but there's
          // no controller yet at that point, so it's correctly skipped here).
          if (incoming.state === "installed" && navigator.serviceWorker.controller) {
            showUpdateBanner(incoming);
          }
        });
      });
    }).catch(() => {});

    // Fires once the tapped worker actually takes over. Guarded so a second
    // controllerchange (shouldn't normally happen) can't reload twice.
    let reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (reloaded) return;
      reloaded = true;
      location.reload();
    });
  });
}

// Workout keys ("12/8/2026 08:41 PM") in date order. A text sort reads month, then day,
// then year, so "1/3/2027" landed before "9/21/2026". Keys that aren't dates keep text order.
const keyCollator = Intl.Collator(undefined,{numeric:true}).compare;
const keyTimes = new Map();
const keyTime = k => { if (!keyTimes.has(k)) keyTimes.set(k, parseWorkoutKey(k).getTime()); return keyTimes.get(k); };
const sortByDate = (a,b) => (keyTime(a) - keyTime(b)) || keyCollator(a,b);

// A workout's fatigue: the average of its exercises' DB fatigue ratings (0-10). NaN if none are known.
function workoutFatigue(exerciseKeys){
    const db = exerciseDB();
    const ratings = exerciseKeys.map(k => parseFloat(db[k]?.fatigue)).filter(Number.isFinite);
    return ratings.length ? ratings.reduce((a,b)=>a+b,0)/ratings.length : NaN;
}

// Pure weight/volume math, shared by exercises.js's getStats (the full
// exercise editor, DOM-driven) and index.js's template quick-log popup
// (edits weight/reps directly on stored data, no DOM to read from) so both
// compute load/vol identically -- one implementation, not two that could
// drift apart. setWeights/setReps are plain per-set number arrays, already
// index-aligned (setReps[i] is the rep count for the same set setWeights[i]
// is the weight for); repMultiple/weightMultiple/equipmentWt are the same
// three values getStats already reads off the DOM (a unilateral-exercise
// rep/weight multiplier, and the bar/dumbbell's own base weight from
// settings). Matches exercises.js's previous inline formula exactly:
// totalWeight sums the set weights once, then applies weightMultiple and
// adds equipmentWt per set; totalVol applies both multipliers per set
// before summing, adding equipmentWt once per set there too.
function computeWeightVolume(setWeights, setReps, repMultiple, weightMultiple, equipmentWt){
    const totalWeight = setWeights.reduce((a,b) => a+b, 0) * weightMultiple + equipmentWt * setWeights.length;
    const totalVol = setWeights.reduce((sum,w,i) => sum + (w*weightMultiple*setReps[i]*repMultiple + equipmentWt), 0);
    return { totalWeight, totalVol };
}

// Isometric-exercise equivalent of computeWeightVolume above, same
// {totalWeight, totalVol} shape so it drops into the exact same
// load/vol tuple slots every downstream consumer (stats.js's charts,
// index.js's muscle map, the muscle-soreness feature, CSV export) already
// reads -- none of them care which formula produced the number.
//
// A hold has no reps, so it's converted to rep-equivalents: one rep per
// ISO_SECONDS_PER_REP seconds held (about one dynamic rep's time under
// tension), scaled by effort -- Hard 1, Moderate 0.5, Easy 0.25 (stored as
// 2/4/6 in the set's "rir" field, exercises.js's effortOptions; unset
// counts as Easy). reps = holds within the set, TUT = seconds per hold.
const ISO_SECONDS_PER_REP = 3;
const ISO_EFFORT_FACTOR = {2: 1, 4: 0.5, 6: 0.25};
function computeIsometricVolume(setWeights, setReps, setTUTs, setEfforts, repMultiple, weightMultiple, equipmentWt){
    const totalWeight = setWeights.reduce((a,b) => a+b, 0) * weightMultiple + equipmentWt * setWeights.length;
    const totalVol = setWeights.reduce((sum,w,i) => {
        const repEquivalent = (setReps[i]*repMultiple * setTUTs[i]) / ISO_SECONDS_PER_REP * (ISO_EFFORT_FACTOR[setEfforts[i]] ?? ISO_EFFORT_FACTOR[6]);
        return sum + (w*weightMultiple*repEquivalent + equipmentWt);
    }, 0);
    return { totalWeight, totalVol };
}

// Same equipment/settings lookup exercises.js's getStats does (line ~611),
// just against exerciseDB()'s own equipment array instead of a DOM
// element's id, since there's no DOM here to read from.
function getEquipmentWeight(exerciseKey){
    const equipment = exerciseDB()[exerciseKey]?.["equipment"] || [];
    const savedSettingsFallback = '{"bweight":"0 kgs","dweight":"0 kgs"}';
    const settings = JSON.parse(localStorage.savedSettings || savedSettingsFallback);
    if (equipment.includes("barbell")) return parseFloat(settings.bweight?.split(" ")[0]) || 0;
    if (equipment.includes("dumbbell")) return parseFloat(settings.dweight?.split(" ")[0]) || 0;
    return 0;
}

// ---- Set intensity ----
// Each working set scores 0-10: Effort × (0.5 + 0.5 × Load) × 10, where
// Load = set weight ÷ estimated max (capped at 1) and Effort = (10 − RIR) ÷ 10.
// Rest-pause / partial rows join the set before them (one set, RIR 0); warmups are skipped.
// Estimated max = best weight × (1 + (reps + RIR) / 30) from earlier workouts, using each
// set's own reps only (rest-pause reps don't inflate it); with no history, that day's best.
// Blank RIR: Load × 10. No weight history (bodyweight-only): Effort × 10.
// Isometric: holds × seconds ÷ 3 stand in for reps; Hard / Moderate / Easy = RIR 0 / 2 / 4.
const ISO_EFFORT_RIR = {2: 0, 4: 2, 6: 4};
function rirNumber(raw, isometric){
    if (isometric) return ISO_EFFORT_RIR[parseFloat(raw)] ?? NaN;
    if (raw === "-") return 0; // "-" is the stored RIR 0
    const n = parseFloat(raw);
    return Number.isFinite(n) ? n : NaN;
}
function workingSets(tuples, exerciseKey){
    const get = key => tuples.find(([k]) => k === key)?.[1];
    const isometric = exerciseDB()[exerciseKey]?.type === "isometric";
    const wtMultiple = parseFloat(get("wtMultiple")) || 1;
    const equipmentWt = getEquipmentWeight(exerciseKey);
    const sets = [];
    tuples.filter(([k]) => /^setnum\d+$/.test(k)).map(([k]) => Number(k.slice(6))).sort((a,b) => a-b).forEach(i => {
        const type = get(`settype${i}`);
        if (type === "warmup" || String(get(`setnum${i}`)) === "W") return;
        if (continuesPreviousSet(type) && sets.length) { sets[sets.length-1].rir = 0; return; }
        const holdSeconds = isometric ? (parseFloat(get(`tut${i}`)) || 0) / ISO_SECONDS_PER_REP : 1;
        sets.push({
            weight: (parseFloat(get(`weight${i}`)) || 0) * wtMultiple + equipmentWt,
            reps: (parseFloat(get(`reps${i}`)) || 0) * holdSeconds,
            rir: rirNumber(get(`rir${i}`), isometric),
        });
    });
    return sets;
}
const estimatedOneRepMax = s => s.weight * (1 + (s.reps + (Number.isFinite(s.rir) ? s.rir : 0)) / 30);
function setIntensity(s, max){
    const effort = Number.isFinite(s.rir) ? Math.max(0, Math.min(1, (10 - s.rir) / 10)) : NaN;
    if (!(max > 0)) return effort * 10;
    const load = Math.min(1, s.weight / max);
    return Number.isFinite(effort) ? effort * (0.5 + 0.5 * load) * 10 : load * 10;
}
// Per exercise: [time, best estimated max that workout], built once per log.
let maxHistoryCache = {log: null, byExercise: new Map()};
function estimatedMaxBefore(exerciseKey, beforeMs){
    if (maxHistoryCache.log !== window.workoutLogData) maxHistoryCache = {log: window.workoutLogData, byExercise: new Map()};
    if (!maxHistoryCache.byExercise.has(exerciseKey)){
        maxHistoryCache.byExercise.set(exerciseKey, (window.workoutLogData || []).flatMap(([key, entry]) => {
            const tuples = entry.workoutExercises?.[exerciseKey];
            return Array.isArray(tuples) ? [[parseWorkoutKey(key).getTime(), Math.max(0, ...workingSets(tuples, exerciseKey).map(estimatedOneRepMax))]] : [];
        }));
    }
    return Math.max(0, ...maxHistoryCache.byExercise.get(exerciseKey).filter(([t]) => t < beforeMs).map(([, m]) => m));
}
// A workout's intensity (average of its working sets' scores) and hard sets (RIR 0-1).
function workoutIntensityScore(key, entry){
    const t = parseWorkoutKey(key).getTime();
    const scores = [];
    let hardSets = 0;
    Object.entries(entry.workoutExercises || {}).forEach(([exerciseKey, tuples]) => {
        if (!Array.isArray(tuples)) return;
        const sets = workingSets(tuples, exerciseKey);
        const max = estimatedMaxBefore(exerciseKey, t) || Math.max(0, ...sets.map(estimatedOneRepMax));
        sets.forEach(s => {
            const score = setIntensity(s, max);
            if (Number.isFinite(score)) scores.push(score);
            if (s.rir <= 1) hardSets++;
        });
    });
    return {intensity: scores.length ? scores.reduce((a,b) => a+b, 0) / scores.length : NaN, hardSets};
}

// Multi-state bodyweight-toggle fractions (exercises.js's bodyweight()) --
// index 0 is "off" (manual entry), the rest cycle through how much of
// bodyweight a given movement/variation actually loads (a plank loads
// only a fraction of bodyweight, a pull-up loads essentially all of it --
// the exact fraction is a per-movement judgment call the user makes live,
// not something this app tries to guess per exercise).
const BW_FRACTIONS = [0, 0.25, 0.5, 0.75, 1];
const BW_LABELS = ["BW", "BW ¼", "BW ½", "BW ¾", "BW 1×"];

// Heaviest weight ever logged at true failure (RIR "-", this app's stored
// value for RIR 0 -- see timeOptions()'s j===0 special case in
// exercises.js) for one specific exercise, across all of workout history.
// Used as the TUT-suggestion's %1RM stand-in (see the user's own stated
// rule: any RIR-0 set's weight counts as the reference, no Epley-style
// extrapolation). Returns 0 if no such set has ever been logged for this
// exercise -- callers treat that as "no basis for a load-based estimate
// yet," not an error.
// Remembered per exercise until the workout log is replaced (every save
// assigns a new window.workoutLogData), so editing doesn't rescan history.
let referenceWeightCache = {log: null, byExercise: new Map()};
function getReferenceWeight(exerciseKey){
    if (referenceWeightCache.log !== window.workoutLogData) referenceWeightCache = {log: window.workoutLogData, byExercise: new Map()};
    if (referenceWeightCache.byExercise.has(exerciseKey)) return referenceWeightCache.byExercise.get(exerciseKey);
    const max = scanReferenceWeight(exerciseKey);
    referenceWeightCache.byExercise.set(exerciseKey, max);
    return max;
}
function scanReferenceWeight(exerciseKey){
    let max = 0;
    (window.workoutLogData || []).forEach(([, entry]) => {
        const tuples = entry.workoutExercises?.[exerciseKey];
        if (!tuples) return;
        const setIdx = tuples.filter(([k]) => /^setnum\d+$/.test(k)).map(([k]) => k.slice(6)*1);
        setIdx.forEach(i => {
            const rir = tuples.find(([k]) => k === `rir${i}`)?.[1];
            if (rir !== "-") return;
            const w = parseFloat(tuples.find(([k]) => k === `weight${i}`)?.[1]) || 0;
            if (w > max) max = w;
        });
    });
    return max;
}

// Estimates a whole-set TUT (seconds) to pre-fill as a starting suggestion
// -- always freely overridable via the same TUT dropdown afterward, same
// as any other field.
//
// Earlier version multiplied one combined "how hard was this set" factor
// across EVERY rep -- so a longer set to failure (e.g. 13 reps) got just
// as inflated per rep as a short one, producing suggestions like 176s
// that nobody's bar speed stays that slow for. Real sets don't fail that
// way: the bar moves at roughly normal speed for most of the set, then a
// small, fairly fixed number of reps at the very end grind -- failure
// itself arrives abruptly, it doesn't gradually slow the whole set down.
// So grinding time is only ever added to a FIXED small rep count near the
// end (2 reps at true failure, 1 near failure, 0 otherwise), never scaled
// by total reps. The total still grows with rep count -- more reps
// legitimately takes longer -- just not because every rep is treated as
// a grind.
//
// Two effects: a load term (this set's weight relative to the heaviest
// RIR-0 set ever logged for this exercise -- 0 if no reference exists
// yet) nudges every rep's baseline tempo up a little, since heavier
// relative loads genuinely move slower throughout, not just at the end;
// and a grinding term adds extra time to only the last 1-2 reps. Neither
// constant is derived from a citation -- this is a starting heuristic,
// not a validated model. Deliberately not exposed as settings -- the
// override mechanism is just picking a different TUT value directly.
// Base tempo by range of motion, not by muscle group alone -- mover
// muscle SIZE (SMALL_MUSCLES below, already used for soreness decay)
// correctly separates short-ROM isolation moves (lateral raise, calf
// raise) from everything else, but can't tell a machine-constrained
// large-muscle move (lat pulldown) from its full-bodyweight-ROM
// counterpart (pull-up) -- both move "lats". A small, named list of
// genuinely long-ROM movement PATTERNS, matched against the exercise's
// own key, catches those; everything else large defaults to the middle
// tier. Not a validated model -- same caveat as the constants below.
const TUT_TEMPO_SHORT = 2.5, TUT_TEMPO_MEDIUM = 3, TUT_TEMPO_LONG = 4;
const LONG_ROM_PATTERNS = /squat|deadlift|rdl|romanian|pull.?up|chin.?up|lunge|hip_thrust|good_morning|step.?up|pistol|nordic/i;
function baseTempoForExercise(exerciseKey){
    const primaryMover = exerciseDB()[exerciseKey]?.movers?.[0];
    if (SMALL_MUSCLES.has(primaryMover)) return TUT_TEMPO_SHORT;
    if (LONG_ROM_PATTERNS.test(exerciseKey)) return TUT_TEMPO_LONG;
    return TUT_TEMPO_MEDIUM;
}
const TUT_LOADCOEF = 0.3, TUT_GRIND_MULTIPLIER = 3;
// allGrinding -- a rest-pause set (settype "restpause", see SET_TYPES
// below) is a post-failure extension of the SAME effort, not a fresh set,
// so EVERY rep in it counts as grinding, not just the last 1-2.
function suggestTUTSeconds(reps, rir, weight, referenceWeight, exerciseKey, allGrinding=false){
    const pctRef = referenceWeight > 0 ? weight/referenceWeight : 0;
    const baseTempo = baseTempoForExercise(exerciseKey) * (1 + TUT_LOADCOEF*pctRef);
    const grindingReps = allGrinding ? reps : Math.min(reps, rir === 0 ? 2 : (rir === 1 || rir === 2) ? 1 : 0);
    const grindingExtra = grindingReps * baseTempo * (TUT_GRIND_MULTIPLIER - 1);
    return Math.round(reps*baseTempo + grindingExtra);
}
// ---- Set types ----
//
// Stored explicitly per set as ["settype{i}", type], chosen by the editor's
// toggle (exercises.js's cycleSetType) -- never inferred from rest/RIR
// values. Warmup shows "W" and is excluded from every stat; a drop set is
// its own set; a rest-pause set is the SAME set as the one before it
// (shares its number, reps merged in). Both drop and rest-pause follow the
// previous set in quick succession, so that PREVIOUS set's rest (rest is
// always "rest after this set") is limited to under QUICK_REST_MAX_SECONDS.
const SET_TYPES = ["normal", "warmup", "drop", "restpause", "partial"];
const SET_TYPE_LABELS = {normal: "N", warmup: "W", drop: "D", restpause: "RP", partial: "PR"};
const SET_TYPE_NAMES = {normal: "Normal", warmup: "Warmup", drop: "Drop set", restpause: "Rest-pause", partial: "Partial reps"};
const QUICK_REST_MAX_SECONDS = 15;
function isQuickSetType(type){
    return type === "drop" || type === "restpause" || type === "partial";
}
// Same set as the one before (shares its number, reps merged), RIR locked to 0.
function continuesPreviousSet(type){
    return type === "restpause" || type === "partial";
}
// One rest value per set, in minutes, for average rest: rows sharing a set
// number (rest-pause / partial continuations) add their rests together and
// count once. Skipped: warmups, blanks, and the last row's rest (nothing
// follows it).
function restPerSet(tuples){
    const get = (key) => tuples.find(([k]) => k === key)?.[1];
    const idx = tuples.filter(([k]) => /^setnum\d+$/.test(k)).map(([k]) => Number(k.slice(6))).sort((a,b) => a-b);
    const last = idx[idx.length-1];
    const perSet = new Map();
    idx.forEach(i => {
        const label = String(get(`setnum${i}`));
        const raw = String(get(`rest${i}`) ?? "");
        if (i === last || raw === "" || label === "W" || get(`settype${i}`) === "warmup") return;
        const mins = raw === "-" ? 0 : raw.endsWith("Sec") ? parseFloat(raw)/60 : parseFloat(raw);
        if (Number.isFinite(mins)) perSet.set(label, (perSet.get(label) || 0) + mins);
    });
    return [...perSet.values()];
}
// "-" is this app's stored zero rest; "" is the unset placeholder.
function isQuickRest(restValue){
    if (restValue === "-" || restValue === "") return true;
    return /^\d+(\.\d+)?Sec$/.test(restValue) && parseFloat(restValue) < QUICK_REST_MAX_SECONDS;
}

// One-time conversion of an exercise's tuples from the old inferred set
// types to explicit settype{i} entries. Old rule: setnum "W" = warmup;
// own rest "-" = drop set; own rest 1-14s with RIR "-" = rest-pause. The
// old per-set superset{i} pairing fields are dropped here (see
// migrateSetTypesInExercises for how they become exercise groups).
// Returns the same array untouched when it's already been converted.
function migrateExerciseSetTypes(tuples){
    if (!Array.isArray(tuples)) return tuples;
    const hasSuperset = tuples.some(([k]) => /^superset\d+$/.test(k));
    const hasSettype = tuples.some(([k]) => /^settype\d+$/.test(k));
    if (hasSettype && !hasSuperset) return tuples;
    const get = (key) => tuples.find(([k]) => k === key)?.[1];
    const out = [];
    tuples.forEach(entry => {
        if (/^superset\d+$/.test(entry[0])) return;
        out.push(entry);
        const m = entry[0].match(/^rir(\d+)$/);
        if (!m || hasSettype) return;
        const i = m[1];
        const rest = get(`rest${i}`), rir = get(`rir${i}`);
        let type = "normal";
        if (get(`setnum${i}`) === "W") type = "warmup";
        else if (rest === "-") type = "drop";
        else if (/Sec$/.test(rest || "") && parseFloat(rest) > 0 && parseFloat(rest) < 15 && rir === "-") type = "restpause";
        out.push([`settype${i}`, type]);
    });
    return out;
}
// Whole workoutExercises/template object: converts every exercise, and
// turns any old superset{i} pairings ("otherKey:setIndex") into exercise
// groups -- ["group", ownerKey] on every member, owner being whichever
// paired exercise comes first in the workout.
function migrateSetTypesInExercises(exercisesObj){
    if (!exercisesObj || typeof exercisesObj !== "object") return exercisesObj;
    const keys = Object.keys(exercisesObj).filter(k => Array.isArray(exercisesObj[k]));
    const groupOf = {};
    const find = (k) => groupOf[k] && groupOf[k] !== k ? (groupOf[k] = find(groupOf[k])) : k;
    keys.forEach(k => exercisesObj[k].forEach(([key, val]) => {
        if (!/^superset\d+$/.test(key) || !val) return;
        const other = String(val).split(":")[0];
        if (!keys.includes(other)) return;
        const [a, b] = [find(k), find(other)];
        if (a === b) return;
        // Union, keeping whichever comes first in the workout as the root/owner.
        if (keys.indexOf(a) < keys.indexOf(b)) groupOf[b] = a; else groupOf[a] = b;
        groupOf[k] ??= k; groupOf[other] ??= other;
    }));
    const result = {...exercisesObj};
    keys.forEach(k => {
        let tuples = migrateExerciseSetTypes(exercisesObj[k]);
        if (groupOf[k] && !tuples.some(([key]) => key === "group")){
            tuples = tuples.concat([["group", find(k)]]);
        }
        result[k] = tuples;
    });
    return result;
}
function needsSetTypeMigration(exercisesObj){
    return Object.values(exercisesObj || {}).some(t => Array.isArray(t) && t.some(([k]) => /^setnum\d+$/.test(k)) &&
        (!t.some(([k]) => /^settype\d+$/.test(k)) || t.some(([k]) => /^superset\d+$/.test(k))));
}
// Drops EVERY field belonging to a warmup-flagged set (its setnum, reps,
// weight, rest, tut -- not just its rir) before any stat sees it, so it
// contributes to nothing: not totalSets, not totalReps/Vol, not any
// average. Keyed off the set's explicit settype{i} ("warmup"), or its
// displayed setnum "W" (the same thing, as exercises.js's renumberSets
// shows it). Isometric sets are always "normal" -- their toggle is disabled.
function excludeWarmupSets(array){
    const warmupIndices = new Set(
        array.filter(([k,v]) => (/^settype\d+$/.test(k) && v === "warmup") || (/^setnum\d+$/.test(k) && v === "W")).map(([k]) => k.match(/\d+$/)[0])
    );
    if (!warmupIndices.size) return array;
    return array.filter(([k]) => {
        const idx = k.match(/\d+$/)?.[0];
        return idx === undefined || !warmupIndices.has(idx);
    });
}
// A rest-pause set isn't a separate set -- it's the SAME set continued
// after a near-zero pause, so its reps get folded into the set it
// continues, and its own fields are then dropped entirely -- it should
// count toward totalSets once, not twice, and its equipment weight
// (added once per remaining set in computeWeightVolume) shouldn't be
// added again for what's really the same set. Weight is left as the
// target set's own -- a rest-pause continuation uses the same load by
// definition, so its own weight field is informational display only,
// never read into volume.
//
// Grouped by setnum's own DISPLAYED value, not by re-deriving
// restpause/warmup from rest/rir independently -- exercises.js's
// refreshSetDisplay already gives a rest-pause set the EXACT SAME
// setnum value as the real set it continues (that's what makes it read
// as "the same set" on screen), so grouping by that value here can never
// drift out of sync with what was actually shown while logging. Only
// ever groups entries that aren't "W" (a warmup never shares its number
// with anything -- excludeWarmupSets handles it on its own).
function mergeRestPauseSets(array){
    const groups = new Map(); // displayed label -> [idx, idx, ...] sharing it
    array.filter(([k,v]) => /^setnum\d+$/.test(k) && v !== "W").forEach(([k,v]) => {
        const idx = k.match(/\d+$/)[0];
        (groups.get(v) || groups.set(v, []).get(v)).push(idx);
    });
    const merged = array.map(entry => entry.slice());
    const droppedIndices = new Set();
    groups.forEach(indices => {
        if (indices.length <= 1) return;
        const [targetIdx, ...restIdx] = indices.slice().sort((a,b) => a-b);
        const targetRepsEntry = merged.find(([k]) => k === `reps${targetIdx}`);
        restIdx.forEach(idx => {
            const repsEntry = merged.find(([k]) => k === `reps${idx}`);
            if (repsEntry && targetRepsEntry){
                targetRepsEntry[1] = String((parseFloat(targetRepsEntry[1])||0) + (parseFloat(repsEntry[1])||0));
            }
            droppedIndices.add(idx);
        });
    });
    if (!droppedIndices.size) return array;
    return merged.filter(([k]) => {
        const idx = k.match(/\d+$/)?.[0];
        return idx === undefined || !droppedIndices.has(idx);
    });
}

// Converts an exercise's display name to its exerciseDB key -- the same
// transform loadOptions() (exercises.js) already uses for assigning each
// rendered option's id, extracted here so every OTHER place that needs to
// reverse a display name back into a key (exercises.js's selection flow,
// pastworkout.js's calendar lookup) uses the identical, punctuation-safe
// version instead of each rolling its own ".replaceAll(' ','_')" -- that
// naive version breaks on anything beyond spaces (parentheses, apostrophes,
// slashes -- e.g. "Barbell Bench Press (Flat)" or "Farmer's Walk"), which
// silently produces a key that doesn't exist in the database.
function nameToId(name){
    return name.replaceAll(/[ ]|(?<!\d)-/g,"_").replaceAll(/[^-\w]/g,"").toLowerCase();
}
String.prototype.capitalizeAllFirst = function(seperator=" ",joiner=" "){
    try{
        return this.split(seperator).map(word => word.replace(word[0],word[0].toUpperCase())).join(joiner);
    }
    catch(e){
        return this.valueOf();
    }
}

Array.prototype.unique = function(f){
    let storage = {};
    if (!this.length) return [];
    this.forEach((val,i) => {
        if (Array.isArray(val) && typeof (val[1]*1) === "number" ){
            storage[val[0]] = storage?.[val[0]] ? f.call(this,storage[val[0]],val[1]) : val[1];
        }
        else{
            storage[val] = storage?.[val] ? storage[val]+1 : 1; 
        }
    })
    return Object.entries(storage);
}

Array.prototype.crossMult = function(arr){
    let l1 = this.length;
    let l2 = arr.length; 
    if(l1 !== l2){
        l1>l2 ? this.length = l2 : arr.length = l1 ;
    }
    let innerArr = [];
    if (!this.length){return []}
    for (i=0;i<this.length;i++){
        innerArr.push([this[i],arr[i]]);
    }
    return innerArr.map(array => array.reduce((a,b)=>a*b)).reduce((a,b)=>a+b);
}

class CustomHTMLElement extends HTMLElement {
constructor(){
    super();

    this.attachShadow({mode:"open"});
    this.shadowRoot.append(CustomHTMLElement.template.content.cloneNode(true));

    this.option = this.shadowRoot.querySelector("#content");
    let rightSlot = this.shadowRoot.querySelector("slot[name='right']");
    this.slotElem = document.createElement("img");

    rightSlot.append(this.slotElem);
}
    
attributeChangedCallback(name,oldValue,newValue){
    if (name==="value"){
        this.option.textContent = newValue;
    }
    else if (name==="id"){
        this.option.id = newValue;
        this.slotElem.id = `${newValue}_image`;
    }
    else if (name==="src"){
        this.slotElem.src = newValue;
    }
    else if (name==="alt"){
        this.slotElem.alt = newValue;
    }
    else if (name==="width"){
    newValue = newValue.split(",");
    if (newValue.length === 4 && newValue.every(e=>e!=='')){
        this.option.style.width = newValue[0];
        this.option.style.height = newValue[1];
        this.slotElem.style.width =  newValue[2];
        this.slotElem.style.height = newValue[3] ;
    }
    }
    else if (name==="display"){
    if (newValue === "content"){
        this.slotElem.setAttribute("style", `display: none`);
    }
    else if (newValue === "image"){
        this.option.setAttribute("style", `display: none`);
    }
    }
    else if (name==="color"){
        this.option.style.color = newValue ;
    }
    else if (name==="node"){
        this.option.append(document.createElement(newValue));
    }
    else if (name==="inserthtml"){
        this.option.innerHTML = newValue;
    }
}
get value(){
    return this.getAttribute("value");
}
get id(){
    return this.getAttribute("id");
}
get src(){
    return this.getAttribute("src");
}
get alt(){
    return this.getAttribute("alt");
}
get width(){
    return this.getAttribute("width");
}
get display(){
    return this.getAttribute("display");
}
get color(){
    return this.getAttribute("color");
}
get node(){
    return this.getAttribute("node");
}
get inserthtml(){
return this.getAttribute("inserthtml");
}
set value(text){
    return this.setAttribute("value",text);
}
set id(text){
    return this.setAttribute("id",text);
}
set src(link){
    return this.setAttribute("src",link);
}
set alt(text){
    return this.setAttribute("alt",text);
}
set width(array){
    return this.setAttribute("width",array);
}
set display(string){
    return this.setAttribute("display", string);
}
set color(string){
    return this.setAttribute("color", string);
}
set node(nodename){
    return this.setAttribute("node", nodename);
}
set inserthtml(htmlstring){
return this.setAttribute("inserthtml", htmlstring);
}
}
CustomHTMLElement.observedAttributes = ["value","id","src","alt","width","display","color","center","node","inserthtml"];
CustomHTMLElement.template = document.createElement("template");
CustomHTMLElement.template.innerHTML = `<style>
div{
    width: 85%;
    height: 100%;
    display: flex;
    align-items: center;;
}
img{
    width: 15%;
    height: 95%;
    font-size: 0.5rem;
    grid-area: 1/1/1/1;
}
.indent{
    opacity: 80%;
    background-image: linear-gradient(to bottom right,var(--template-color-mid),white) ;
}
.gridChild{
    grid-area: 1/1/1/1;
    z-index: 1;
}
</style>

<div id="content"></div><slot name="right"></slot>`

class DataInterface extends Object{
    // constructor(){
    //     super()
    //     this.indices = {};
    //     this.i = 0;
    // }
    new(object){
        return Object.assign(this,object);
    }
    size(){
        return [...this].length;
    }
    get(k){
        return this[k];
    }
    at(n,obj){
        obj = obj && typeof obj === "object" && !Array.isArray(obj)? new DataInterface().new(obj) : this;
        let key = obj.toKeys()[n];
        return obj[key];
    }
    valuesAt(n,key){
        return this.at(n)[key];
    }
    toArray(){
        return Object.entries(this).sort(([a],[b]) => sortByDate(a,b));
    }
    toKeys(){
        return Object.keys(this).sort(sortByDate)
    }
    nextKeys(n,obj){
        let innerObject = this.at(n,obj);
        return Object.keys(innerObject);
    }
    workoutData(key){
        let id = this.toKeys().findIndex(k => k===key);
        let res = id<0 ? this.at(key) : this.at(id);
        return res["workoutExercises"];
    }
    range(start,end){
        let s = this.toKeys().findIndex(k => k===start)  ;
        let e = this.toKeys().findIndex(k => k===end) ;
        s = s!==-1 ? s : start;
        e = e!==-1 ? e : end;
        return [...this].slice(s,e+1);
    }
    // monthnum is 1-12; 0 and below wrap into the previous year (0 = last December).
    // Filters by parsed date -- the keys sort as text, so "1/3/2027" lands before "9/21/2026".
    byMonth(monthnum,year = new Date().getFullYear()){
        const first = new Date(year, monthnum-1, 1);
        return [...this].filter(([k]) => {
            const d = parseWorkoutKey(k);
            return d.getMonth() === first.getMonth() && d.getFullYear() === first.getFullYear();
        });
    }
    byExercise(exercise){
        let res = []
        for (let array of this){
            let key = array[0];
            let exerciseObject = array[1]["workoutExercises"];
            let exerciseNames = Object.keys(exerciseObject);
            if (exerciseNames.includes(exercise)){
                res.push([key,exerciseObject])
            }
        }
        return res;
    }
    byTarget(target,...range){
        let res = []
        for (let array of this){
            let key = array[0];
            let exerciseObject = array[1]["workoutExercises"];
            // Same missing-field crash as getValue below -- an exercise
            // with no "targets" tuple made .find(...) return undefined,
            // and [1] on that threw instead of just excluding it (it can't
            // match a target it doesn't have data for).
            let targetExercises = Object.entries(exerciseObject).filter(([k,v])=>v.find(data=> data[0]==="targets")?.[1]?.slice(range[1],range[0])?.some(part => part.includes(target)));
            if (targetExercises.length){
                res.push([key,Object.fromEntries(targetExercises)])
            }
        }
        return res;
    }
    getStat(stat,groupBy=[...this],gn,fn,reducer){
        gn = gn ? gn : arr=>arr.reduce((a,b) => a+b);
        fn = fn ? fn : arr=>arr.map(e => e[1]);
        reducer = reducer ? reducer : arr=>arr.reduce((a,b) => a+b);
        let res = [];
        for (let array of groupBy){
            let statsArray = [];
            let key = array[0];
            let valuesArray = Object.entries(array[1]["workoutExercises"]||array[1]);
            // debugger
            valuesArray.forEach(([k,v])=> {
                let wtMultiple = v.find(sArr => sArr[0].includes("wtMultiple"))?.[1]*1||1;
                let repMultiple = v.find(sArr => sArr[0].includes("repMultiple"))?.[1]*1||1;
                let multiplier = stat === "weight" ?  wtMultiple : stat === "reps"?  repMultiple : 1;
                let values = v.filter(sArr => sArr[0].includes(stat)).map(arr=> arr[1] === "-"|| arr[1] === 0 ? 0 : arr[1]*1 ? arr[1]*multiplier : "").filter(e => typeof e === "number" );
                if (values.length){
                    values = values.length === 1 ? values[0] : gn.call(null,values);  
                    statsArray.push([k,values]);
                }
            });
            // debugger
            res.push([key,statsArray]);
        }
        return res.map(arr => reducer.call(null,fn.call(null,arr[1])));
        //.map(arr => arr[1].length>=1 ? arr[1].map(arr => arr[1]).reduce(reducer) : 0);
    }
    getValue(part,stat,r = (a,b) => (a*1||0)+(b*1||0),...range){
        // .reduce(r) with no initial value and exactly one element returns
        // that element untouched -- r is never called, so it stays whatever
        // raw type .find() returned (a string, from the stored JSON values).
        // Coercing every element to a number up front means callers always
        // get a real number back regardless of how many matches there were,
        // instead of a string that silently turns "+" into concatenation.
        // .find(...)[1] crashed outright whenever an exercise didn't have
        // this stat yet -- "load"/"repCount" in particular are only
        // computed and stored once pastworkout.js's handleEditData has
        // touched that exercise at least once (see its weight/reps
        // branch); a freshly logged, never-edited workout has neither.
        // ?. turns that into undefined instead of throwing, which the
        // v*1||0 step right after already normalizes to 0.
        let res =  this.byTarget(part,range[0],range[1]).map(([k,v])=> Object.entries(v).map(arr => arr[1].find(([p,q])=> p.includes(stat))?.[1])).flat().map(v => v*1||0)
        return res.length? res.reduce(r) : 0;
    }
    *[Symbol.iterator](){
        let keys = this.toKeys();
        let array = this.toArray();
        for (let x=0; x < keys.length; x++ ){
            yield  array[x];
        }
    }
}

// ---- Shared muscle-diagram color ramp ----
//
// Validated ordinal red ramp (dataviz skill: single hue, monotone
// lightness, checked against the app's actual dark background) for the 5
// real fatigue tiers. Tier 0 (no data) is deliberately NOT a color in this
// palette -- "resting" means restoring whatever that specific element's
// own SVG source already authored (grey for an ordinary muscle, white for
// erectorspinae's shape in backsvg.js, etc.), never a hardcoded standin.
// Color coding only ever TEMPORARILY overrides that native appearance;
// the absence of muscle-soreness data (decayedTier returning 0, below)
// restores it. index.js's renderMuscleSorenessMap and profile.js's
// interactive +/- both call this on every element unconditionally (tier 0
// included), so an untouched or fully-decayed muscle actively restores
// its native color rather than just never being written to.
const TIER_COLORS = [
    {stroke: "#f6c2ba", fill: "#f6c2ba"}, // 1
    {stroke: "#e79a8b", fill: "#e79a8b"}, // 2
    {stroke: "#dc7a63", fill: "#dc7a63"}, // 3
    {stroke: "#d1543b", fill: "#d1543b"}, // 4
    {stroke: "#c62a1c", fill: "#c62a1c"}, // 5 -- most fatigued
];
function applyTierColor(el, tier){
    // Captured lazily, the first time this element is ever touched --
    // before anything below has a chance to overwrite it -- so tier 0 has
    // the real original value to restore rather than a guess.
    if (el.dataset.nativeFill === undefined){
        el.dataset.nativeFill = el.getAttribute("fill");
        el.dataset.nativeStroke = el.getAttribute("stroke");
    }
    if (tier <= 0){
        el.setAttribute("fill", el.dataset.nativeFill);
        el.setAttribute("stroke", el.dataset.nativeStroke);
        return;
    }
    const {stroke, fill} = TIER_COLORS[Math.max(0, Math.min(TIER_COLORS.length-1, tier-1))];
    el.setAttribute("stroke", stroke);
    el.setAttribute("fill", fill);
}

// ---- Shared muscle soreness: one persisted tier per muscle ----
//
// Single source of truth for "how sore is this muscle right now", read by
// both index.js's home-page SVG and profile.js's soreness page so they
// always agree. A workout logged today ADDS a volume-based contribution to
// whatever a muscle's current (decayed) tier already is; profile.js's +/-
// adjusts that same stored value directly; the value decays back down on
// its own the longer a muscle goes untouched. See muscleSoreness's DB
// layer below for the {tier, lastUpdated} record shape this operates on.

// Total fade time per tier: tier 1 lasts 24h (large muscles) / 18h (small),
// tier 5 lasts 72h / 48h, evenly spaced in between -- large 24/36/48/60/72,
// small 18/25.5/33/40.5/48. Any muscle not listed is large.
const SORENESS_LARGE_HOURS = 72;
const SORENESS_SMALL_HOURS = 48;
const SORENESS_LARGE_MIN_HOURS = 24;
const SORENESS_SMALL_MIN_HOURS = 18;
const SMALL_MUSCLES = new Set(["abs","oblique","biceps","triceps","forearms","forearmextensors","brachioradialis","calves","neck","frontdelt","sidedelt","reardelt","rotatorcuffs"]);
function sorenessFadeHours(tier, muscle){
    if (tier <= 0) return 0;
    const small = SMALL_MUSCLES.has(muscle);
    const min = small ? SORENESS_SMALL_MIN_HOURS : SORENESS_LARGE_MIN_HOURS;
    const max = small ? SORENESS_SMALL_HOURS : SORENESS_LARGE_HOURS;
    return min + (max - min) * (tier - 1) / (TIER_COLORS.length - 1);
}

// Whole displayed tier since the last workout contribution or manual +/-:
// a tier-N record fades out completely after sorenessFadeHours(N), stepping
// down one level each time its remaining time drops to the next tier's fade
// time (e.g. large tier 3: 12h at 3, 12h at 2, then 24h at 1). Never
// persisted on its own -- purely a read-time view of the stored record;
// only an actual mutation (see applyWorkoutToMuscleSoreness / profile.js's
// adjustMuscleTier) bakes a new value back into storage.
function decayedTier(record, now = Date.now(), muscle){
    if (!record) return 0;
    const tier = Math.max(0, Math.min(TIER_COLORS.length, Math.ceil(record.tier)));
    const remaining = sorenessFadeHours(tier, muscle) - Math.max(0, (now - record.lastUpdated) / 3600000);
    if (remaining <= 0) return 0;
    for (let k = 1; k < tier; k++) if (sorenessFadeHours(k, muscle) >= remaining) return k;
    return tier;
}

// SVG shapes whose data-name covers more than one stored muscle show the
// highest of them. The back view's traps/rhomboids shape covers mid/lower
// traps AND rhomboids, so either kind of work colors it; the front view's
// "traps" shape is upper traps only, so it reads traps alone and rhomboid
// work never colors it.
const SORENESS_SHAPE_SOURCES = {"traps/rhomboids": ["traps", "rhomboids"]};
// Manual +/- on a combined shape adjusts the muscle only that shape shows
// -- the back traps/rhomboids shape adjusts rhomboids, leaving the front
// traps untouched.
const SORENESS_SHAPE_MANUAL_KEY = {"traps/rhomboids": "rhomboids"};
function shapeSorenessTier(dataName, data = window.muscleSorenessData || {}, now = Date.now()){
    const sources = SORENESS_SHAPE_SOURCES[dataName] || [dataName];
    return Math.max(0, ...sources.map(muscle => decayedTier(data[muscle], now, muscle)));
}
function sorenessManualKey(dataName){
    return SORENESS_SHAPE_MANUAL_KEY[dataName] || dataName;
}
// Until v3.2 workouts stored traps (and the old "rhomboids" mover name)
// under the back shape's own "traps/rhomboids" label. That soreness came
// from traps work, so it moves to "traps" -- keeping whichever record
// currently shows higher if both exist. Returns true if anything changed.
function migrateTrapsSorenessKey(data, now = Date.now()){
    const old = data["traps/rhomboids"];
    if (!old) return false;
    if (!data.traps || decayedTier(old, now, "traps") > decayedTier(data.traps, now, "traps")) data.traps = old;
    delete data["traps/rhomboids"];
    return true;
}

// Distributes ONE workout's own volume across each exercise's mover
// muscles (["targets", [primary,secondary,tertiary,quaternary,quinary]])
// at fixed weights 65/25/5/3/2%, as a percentage of that workout's own
// total volume. Same weighting and dehyphenating index.js's recentWorkouts
// uses for its separate 7-day rolling Red-Zone/stats calculation (which,
// unlike this, still merges traps+rhomboids) -- but scoped to exactly one
// workout, with no dependency on any muscle SVG being present in the DOM
// (this runs at workout-save time; logworkout.html has no muscle map at
// all).
function computeWorkoutMuscleVolumePercents(workoutExercises){
    const percents = new Map();
    const addContribution = (muscle, amount) => {
        if (!muscle) return;
        // traps and rhomboids stay separate -- see SORENESS_SHAPE_SOURCES
        // for how the map's shapes read them.
        muscle = muscle.replace("-", "");
        percents.set(muscle, (percents.get(muscle) || 0) + amount);
    };
    const entries = Object.values(workoutExercises);
    const movers = entries.map(arr => arr[0][1]);
    // parseFloat: a vol stored as text ("1500") made this sum join digits
    // ("0" + "1500" + "900"...) into one huge number, so every muscle's
    // share rounded to ~0% and the whole workout landed on tier 1.
    const volumes = entries.map(arr => parseFloat(arr.find(e => e[0] === "vol")?.[1]) || 0);
    const totalVol = volumes.reduce((a, b) => a + b, 0);
    if (!totalVol) return percents;
    movers.forEach(([primary, secondary, tertiary, quaternary, quinary], i) => {
        addContribution(primary,    (0.65 * volumes[i] * 100) / totalVol);
        addContribution(secondary,  (0.25 * volumes[i] * 100) / totalVol);
        addContribution(tertiary,   (0.05 * volumes[i] * 100) / totalVol);
        addContribution(quaternary, (0.03 * volumes[i] * 100) / totalVol);
        addContribution(quinary,    (0.02 * volumes[i] * 100) / totalVol);
    });
    return percents;
}

// A muscle's share of one workout's volume (%) -> that workout's tier for
// it: narrow bands at the bottom, widening toward the top --
// 0-10 / 10-25 / 25-50 / 50-80 / 80-100.
function tierForVol(vol){
    switch(true) {
        case vol>80: return 5;
        case vol>50: return 4;
        case vol>25: return 3;
        case vol>10: return 2;
        case vol>0: return 1;
        default: return 0;
    }
}

// Call once per newly-logged workout, with the workout's own END time
// (epoch ms). For every muscle that actually got real volume, decays its
// current stored tier up to that moment, adds this workout's contribution,
// clamps to the same 0-5 range applyTierColor renders, and stamps
// lastUpdated=endedAt -- so the fade clock runs from when the workout
// actually finished, not from when it happened to be saved. A workout
// that ended longer ago than the longest fade window has nothing left to
// show and is skipped, which is what keeps backfilled history from
// spiking CURRENT soreness (this used to be a calendar "logged today"
// check at each call site instead -- a workout ending at 11pm and saved
// after midnight never counted at all). A muscle with zero contribution is
// left completely untouched -- no decay-then-rewrite -- so incidental
// non-involvement doesn't reset that muscle's own decay clock.
async function applyWorkoutToMuscleSoreness(workoutExercises, endedAt = Date.now()){
    const now = Date.now();
    if (!Number.isFinite(endedAt)) endedAt = now;
    endedAt = Math.min(endedAt, now);
    if (now - endedAt >= SORENESS_LARGE_HOURS * 3600000) return;
    const percents = computeWorkoutMuscleVolumePercents(workoutExercises);
    const data = window.muscleSorenessData || (window.muscleSorenessData = {});
    let changed = false;
    percents.forEach((pct, muscle) => {
        const contribution = tierForVol(pct);
        if (contribution <= 0) return;
        const current = decayedTier(data[muscle], endedAt, muscle);
        // A record already stamped later than this workout (e.g. a newer
        // workout or a manual +/- saved first) keeps its own later stamp.
        const lastUpdated = Math.max(endedAt, data[muscle]?.lastUpdated || 0);
        data[muscle] = { tier: Math.max(0, Math.min(TIER_COLORS.length, current + contribution)), lastUpdated };
        changed = true;
    });
    if (changed) await window.LoggerDB.saveMuscleSoreness(data);
}

// Rebuilds the stored soreness from the workout log (settings.html's
// Recalculate Soreness): replays every workout that ended on or after
// fromMs, oldest first, through the same stacking/decay rules
// applyWorkoutToMuscleSoreness uses at save time -- each stamped at its own
// end time. Starting further back than 72h matters, since workouts stack on
// whatever hasn't faded yet, so a run of sessions can carry a muscle's
// soreness well past one workout's own fade time. The rebuilt result
// replaces the stored soreness entirely, clearing manual +/- adjustments.
// Returns how many workouts were replayed.
async function rebuildMuscleSorenessFromLog(fromMs = -Infinity, now = Date.now()){
    const endOf = (entry) => {
        const start = parseLocaleDateTime(entry.workoutDate, entry.workoutStartTime).getTime();
        let end = parseLocaleDateTime(entry.workoutDate, entry.workoutEndTime).getTime();
        if (!Number.isFinite(end)) end = start;
        if (Number.isFinite(start) && end < start) end += 24 * 3600000; // ended past midnight
        return end;
    };
    const recent = (window.workoutLogData || [])
        .map(([, entry]) => [entry, endOf(entry)])
        .filter(([entry, end]) => entry?.workoutExercises && Number.isFinite(end) && end >= fromMs && end <= now) // future-dated workouts are skipped
        .sort((a, b) => a[1] - b[1]);
    const rebuilt = {};
    recent.forEach(([entry, endedAt]) => {
        computeWorkoutMuscleVolumePercents(entry.workoutExercises).forEach((pct, muscle) => {
            const contribution = tierForVol(pct);
            if (contribution <= 0) return;
            const current = decayedTier(rebuilt[muscle], endedAt, muscle);
            rebuilt[muscle] = { tier: Math.min(TIER_COLORS.length, current + contribution), lastUpdated: endedAt };
        });
    });
    // Replaces the store outright -- manual +/- adjustments are cleared, so
    // the result is purely what the logged workouts give.
    await window.LoggerDB.saveMuscleSoreness(rebuilt);
    return recent.length;
}

// ---- IndexedDB-backed workout log + templates ----
//
// workoutLogObject/templates used to live in localStorage, which caps out
// around 5MB per origin -- a real ceiling for years of logged workouts.
// IndexedDB draws from the browser's much larger general storage quota
// instead. This file owns the DB entirely: every other page-specific
// script (history.js, index.js, logworkout.js, pastworkout.js, settings.js,
// stats.js, template.js, trends.js, exercises.js) reads the loaded data
// from window.workoutLogData/window.templatesData (plain globals, already
// populated by the time those scripts run -- see PAGE_SCRIPTS/initApp
// below) and writes through window.LoggerDB.saveWorkoutLog/saveTemplates,
// never touching indexedDB or localStorage for this data directly.
const DB_NAME = "loggerOneDB";
const DB_VERSION = 3;
let dbInstance = null;
let dbAvailable = true;

function openDB(){
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
            const db = req.result;
            if (!db.objectStoreNames.contains("workouts")) db.createObjectStore("workouts", {keyPath: "key"});
            if (!db.objectStoreNames.contains("templates")) db.createObjectStore("templates", {keyPath: "name"});
            if (!db.objectStoreNames.contains("muscleSoreness")) db.createObjectStore("muscleSoreness", {keyPath: "muscle"});
            // AI-generated exercises (see generateExerciseWithAI) -- exercisesDB.js
            // is a static file a browser page can't rewrite, so these live here
            // instead and get merged into exerciseDB()'s return value at read time.
            if (!db.objectStoreNames.contains("customExercises")) db.createObjectStore("customExercises", {keyPath: "key"});
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function idbGetAll(db, storeName){
    return new Promise((resolve, reject) => {
        const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function idbCount(db, storeName){
    return new Promise((resolve, reject) => {
        const req = db.transaction(storeName, "readonly").objectStore(storeName).count();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

// Replaces the ENTIRE contents of a store, matching this app's existing
// "always rewrite the whole array/object" save pattern (nothing currently
// does a single-record patch) -- one transaction, so a page reload mid-save
// can never observe a half-cleared store.
function idbReplaceAll(db, storeName, records){
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, "readwrite");
        const store = tx.objectStore(storeName);
        store.clear();
        records.forEach(r => store.put(r));
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
}

// Reconstructs the exact [key, value] tuple-array shape every page already
// expects from JSON.parse(localStorage.workoutLogObject).
async function loadWorkoutLog(db){
    const rows = await idbGetAll(db, "workouts");
    // IndexedDB returns keys in text order; every page gets them oldest first.
    return rows.map(({key, ...value}) => [key, value]).sort(([a],[b]) => sortByDate(a,b));
}

// Reconstructs the exact {name: data} shape every page already expects
// from JSON.parse(localStorage.templates).
async function loadTemplates(db){
    const rows = await idbGetAll(db, "templates");
    return Object.fromEntries(rows.map(({name, data}) => [name, data]));
}

// {muscle: {tier, lastUpdated}} -- e.g. {biceps: {tier: 3, lastUpdated: 1234567890}}.
// Absent muscle = tier 0 (resting). lastUpdated (epoch ms, not a
// toLocaleDateString() string -- see checkLastWorkoutSystemicFatigue's
// comment on why locale date strings are unsafe to re-parse) drives
// decayedTier's hour-based decay above.
async function loadMuscleSoreness(db){
    const rows = await idbGetAll(db, "muscleSoreness");
    return Object.fromEntries(rows.map(({muscle, tier, lastUpdated}) => [muscle, {tier, lastUpdated}]));
}

async function saveWorkoutLog(db, arrayOfTuples){
    await idbReplaceAll(db, "workouts", arrayOfTuples.map(([key, value]) => ({key, ...value})));
    window.workoutLogData = arrayOfTuples;
}

async function saveTemplates(db, obj){
    await idbReplaceAll(db, "templates", Object.entries(obj).map(([name, data]) => ({name, data})));
    window.templatesData = obj;
}

async function saveMuscleSoreness(db, obj){
    await idbReplaceAll(db, "muscleSoreness", Object.entries(obj).map(([muscle, {tier, lastUpdated}]) => ({muscle, tier, lastUpdated})));
    window.muscleSorenessData = obj;
}

// {exerciseKey: {name, bodypart, categories, movers, equipment, description,
// type, effectiveness, technicality, fatigue, media}} -- same shape as a
// literal entry in exerciseDB()'s own object, just stored separately.
async function loadCustomExercises(db){
    const rows = await idbGetAll(db, "customExercises");
    return Object.fromEntries(rows.map(({key, ...value}) => [key, value]));
}

async function saveCustomExercises(db, obj){
    await idbReplaceAll(db, "customExercises", Object.entries(obj).map(([key, value]) => ({key, ...value})));
    window.customExercisesData = obj;
}

// One-time move of whatever's already in localStorage into IndexedDB.
// Writes the new copy FIRST and only deletes the old localStorage key once
// that write has actually completed -- an interrupted migration (tab
// closed mid-way, etc.) just retries on the next load instead of losing
// anything, since the old key is still sitting there untouched.
async function migrateFromLocalStorage(db){
    if (await idbCount(db, "workouts") === 0 && localStorage?.workoutLogObject){
        const existing = JSON.parse(localStorage.workoutLogObject);
        if (existing.length) await saveWorkoutLog(db, existing);
        delete localStorage.workoutLogObject;
    }
    if (await idbCount(db, "templates") === 0 && localStorage?.templates){
        const existing = JSON.parse(localStorage.templates);
        if (Object.keys(existing).length) await saveTemplates(db, existing);
        delete localStorage.templates;
    }
}

// One-time field rename on existing workout entries: workoutSoreness (the
// old name) -> workoutSystemicFatigue (what that same whole-workout scale
// is now called). Runs every load but is a no-op once every entry has
// already been migrated, since the old key is deleted as it goes.
async function migrateSorenessField(db, workoutLogData){
    let changed = false;
    const migrated = workoutLogData.map(([key, value]) => {
        if (value.workoutSoreness === undefined || value.workoutSystemicFatigue !== undefined) return [key, value];
        changed = true;
        const {workoutSoreness, ...rest} = value;
        return [key, {...rest, workoutSystemicFatigue: workoutSoreness}];
    });
    if (changed) await saveWorkoutLog(db, migrated);
    return migrated;
}

// One-time conversion to explicit set types (migrateSetTypesInExercises
// above), for saved workouts and templates. A no-op on every load after
// the first, since converted data no longer matches needsSetTypeMigration.
async function migrateSetTypes(db, workoutLogData){
    let changed = false;
    const migrated = workoutLogData.map(([key, value]) => {
        if (!needsSetTypeMigration(value.workoutExercises)) return [key, value];
        changed = true;
        return [key, {...value, workoutExercises: migrateSetTypesInExercises(value.workoutExercises)}];
    });
    if (changed) await saveWorkoutLog(db, migrated);
    return migrated;
}
async function migrateTemplateSetTypes(db, templates){
    let changed = false;
    const migrated = Object.fromEntries(Object.entries(templates).map(([name, data]) => {
        if (!needsSetTypeMigration(data)) return [name, data];
        changed = true;
        return [name, migrateSetTypesInExercises(data)];
    }));
    if (changed) await saveTemplates(db, migrated);
    return migrated;
}

// Normalizes a muscleSoreness record to the current {tier, lastUpdated}
// shape regardless of which OLDER shape it's coming from: a bare number
// (the very first shape, straight from JSON.parse(localStorage.muscleSoreness)
// on the IndexedDB-unavailable fallback path, which never goes through
// loadMuscleSoreness above) or an object missing lastUpdated (the DB-row
// shape before this field existed). True history is unknowable either
// way, so "now" is the only honest backfilled default -- same reasoning
// migrateSorenessField above already uses for its own rename backfill.
function normalizeMuscleSorenessRecord(rec, now = Date.now()){
    if (typeof rec === "number") return {tier: rec, lastUpdated: now};
    if (rec.lastUpdated === undefined) return {tier: rec.tier, lastUpdated: now};
    return rec;
}

// One-time DB-level backfill using the normalizer above.
async function migrateMuscleSorenessTimestamps(db, data){
    let changed = false;
    const now = Date.now();
    const migrated = Object.fromEntries(Object.entries(data).map(([muscle, rec]) => {
        const normalized = normalizeMuscleSorenessRecord(rec, now);
        if (normalized !== rec) changed = true;
        return [muscle, normalized];
    }));
    if (migrateTrapsSorenessKey(migrated, now)) changed = true;
    if (changed) await saveMuscleSoreness(db, migrated);
    return migrated;
}

// Public write API for every other page's script. Falls back to
// localStorage if IndexedDB failed to open for this session (private
// browsing restrictions, browser quirks, etc.) rather than silently
// dropping the write.
window.LoggerDB = {
    saveWorkoutLog: async (arr) => {
        if (dbAvailable && dbInstance){
            try { await saveWorkoutLog(dbInstance, arr); return; }
            catch(e){ console.warn("IndexedDB write failed, falling back to localStorage", e); }
        }
        window.workoutLogData = arr;
        localStorage.workoutLogObject = JSON.stringify(arr);
    },
    saveTemplates: async (obj) => {
        if (dbAvailable && dbInstance){
            try { await saveTemplates(dbInstance, obj); return; }
            catch(e){ console.warn("IndexedDB write failed, falling back to localStorage", e); }
        }
        window.templatesData = obj;
        localStorage.templates = JSON.stringify(obj);
    },
    saveMuscleSoreness: async (obj) => {
        if (dbAvailable && dbInstance){
            try { await saveMuscleSoreness(dbInstance, obj); return; }
            catch(e){ console.warn("IndexedDB write failed, falling back to localStorage", e); }
        }
        window.muscleSorenessData = obj;
        localStorage.muscleSoreness = JSON.stringify(obj);
    },
    saveCustomExercises: async (obj) => {
        if (dbAvailable && dbInstance){
            try { await saveCustomExercises(dbInstance, obj); return; }
            catch(e){ console.warn("IndexedDB write failed, falling back to localStorage", e); }
        }
        window.customExercisesData = obj;
        localStorage.customExercises = JSON.stringify(obj);
    },
};

// Shared here (not settings.js, where it originated) since it only reads
// window.workoutLogData/templatesData/muscleSorenessData/customExercisesData
// -- all populated by initApp() above on EVERY page, not just settings.html
// -- and localStorage.savedSettings directly. No dependency on any
// settings.html-specific DOM element, so it works identically from any
// page's own footer/button. Bundles everything into one downloaded JSON
// file the user fully controls, independent of this device's own
// IndexedDB/localStorage/service-worker cache.
// localStorage keys that hold user data (not derived caches like nameMap/rz,
// which index.js rebuilds on its own). Stored as their raw strings so a
// restore writes back exactly what was there. Head images are data: URLs.
const BACKUP_LOCAL_KEYS = ["measuredValues", "customHeadFront", "customHeadBack", "customHeadFrontPos", "customHeadBackPos"];

async function handleFullBackup(e){
    e?.preventDefault?.();
    // apiKey deliberately left out -- this file gets shared/AirDropped/
    // saved to cloud drives, and a key in it is a key anyone can bill
    // against. Restore keeps whatever key the device already has.
    const {apiKey, ...aiConfig} = JSON.parse(localStorage.aiConfig || "{}");
    const backup = {
        version: 2,
        exportedAt: new Date().toISOString(),
        workoutLogData: window.workoutLogData || [],
        templatesData: window.templatesData || {},
        muscleSorenessData: window.muscleSorenessData || {},
        customExercisesData: window.customExercisesData || {},
        savedSettings: JSON.parse(localStorage.savedSettings || "{}"),
        aiConfig,
        localData: Object.fromEntries(BACKUP_LOCAL_KEYS.filter(k => localStorage[k] !== undefined).map(k => [k, localStorage[k]])),
    };
    const filename = `logger-one-backup-${new Date().toISOString().slice(0,10)}.json`;
    const json = JSON.stringify(backup, null, 2);

    // A plain <a download> click is unreliable specifically in an
    // installed/standalone iOS PWA -- it relies on browser-chrome download
    // handling that a standalone app can lack, so it can silently do
    // nothing. navigator.share() with a real File invokes the native
    // Share Sheet instead (Save to Files, AirDrop, Messages, etc.), which
    // is much better supported there -- tried first, falling back to the
    // download link only if the platform doesn't support sharing files at
    // all (canShare returns false) or the user backs out of the sheet.
    const file = new File([json], filename, { type: "application/json" });
    if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file], title: "Logger.One Backup" }); return; }
        catch (err) { /* user cancelled the share sheet, or it failed -- fall through to the download link below */ }
    }

    const blob = new Blob([json], { type: "application/json;charset=utf-8;" });
    const link = document.createElement("a");
    const url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    link.click();
}

// toLocaleDateString()'s day/month/year ORDER depends on the runtime's
// locale (en-GB/en-IN: DD/MM/YYYY, en-US: MM/DD/YYYY, ...) -- every workout
// Map key and workoutDate/workoutStartTime/workoutEndTime field in this
// app is built with plain toLocaleDateString()/12-hour time strings (see
// logworkout.js's saveWorkoutFunction), and re-parsing one of those with
// plain `new Date(str)` always assumes US month/day order regardless of
// locale: silently wrong wherever day<=12, outright Invalid Date (and
// therefore NaN durations, blank calendars) wherever day>12. This asks the
// locale itself, via the same Intl formatter responsible for the string's
// format, which position is which, instead of assuming -- works for
// already-saved data too since it derives the order live rather than
// storing it, as long as the device's own date-format locale hasn't
// changed since. (trends.js used to keep its own private copy of exactly
// this fix; it now calls this shared one instead.)
const DATE_PART_ORDER = new Intl.DateTimeFormat().formatToParts(new Date(2001,10,22))
    .filter(p => p.type==="day"||p.type==="month"||p.type==="year")
    .map(p => p.type);
function parseLocaleDate(str){
    const nums = String(str).split(/\D+/).filter(n=>n).map(Number);
    const parts = Object.fromEntries(DATE_PART_ORDER.map((type,i) => [type, nums[i]]));
    return new Date(parts.year, parts.month-1, parts.day);
}

// Same idea, but also carries the "H:MM:SS AM/PM" time portion that
// workoutStartTime/workoutEndTime store, for duration math.
function parseLocaleDateTime(dateStr, timeStr){
    const d = parseLocaleDate(dateStr);
    if (isNaN(d)) return d;
    const m = String(timeStr).match(/(\d+):(\d+)(?::(\d+))?\s*([AaPp][Mm])?/);
    if (!m) return d;
    let [, hh, mm, ss, ampm] = m;
    hh = Number(hh); mm = Number(mm); ss = Number(ss||0);
    if (ampm){
        ampm = ampm.toUpperCase();
        if (ampm === "PM" && hh !== 12) hh += 12;
        if (ampm === "AM" && hh === 12) hh = 0;
    }
    d.setHours(hh, mm, ss, 0);
    return d;
}

// Display formatting for every number the app shows: at most 1 decimal
// place, and a whole number shows without one (12.0 -> "12", 12.46 ->
// "12.5"). Display only -- stored values keep their full precision.
// Non-numbers pass through unchanged.
function fmtNum(n){
    if (n === null || n === undefined || typeof n === "boolean") return n;
    if (typeof n === "string" && !/^\s*-?\d*\.?\d+\s*$/.test(n)) return n;
    const x = Number(n);
    if (!Number.isFinite(x)) return n;
    return String(Math.round(x * 10) / 10);
}
// Same rule applied to every decimal number inside a string -- "30.0Sec"
// -> "30Sec", "2.0" -> "2", "1234.5678 kg" -> "1234.6 kg" -- leaving
// whole numbers and other text alone.
function fmtText(s){
    if (typeof s === "number") return fmtNum(s);
    return String(s ?? "").replace(/-?\d+\.\d+/g, m => fmtNum(Number(m)));
}

// A workout Map key is "<localeDate> <H:MM:SS AM/PM>" (see logworkout.js:
// `workoutDate + " " + workoutStartTime`) -- splits at the first space and
// parses both halves with the two helpers above.
function parseWorkoutKey(key){
    key = String(key);
    const spaceIdx = key.indexOf(" ");
    if (spaceIdx === -1) return parseLocaleDate(key);
    return parseLocaleDateTime(key.slice(0, spaceIdx), key.slice(spaceIdx+1));
}

// Systemic fatigue from a workout is only knowable the day after -- rather
// than track every unrated past entry, this only ever looks at the single
// most recently logged workout. If it's still unrated ("" -- see
// logworkout.js's saveWorkoutFunction) and its date is no longer today,
// prompt for it right here on app open. Runs on every page (this file is
// loaded everywhere, same as showUpdateBanner above) since "opening the
// app" doesn't always mean landing on index.html.
function checkLastWorkoutSystemicFatigue(){
    // pastworkout.html has its own "Edit Systemic Fatigue" button
    // (pastworkout.js) for exactly this -- popping this dialog up there too
    // would sit on top of the page and block that button (and everything
    // else on the page) behind a modal the user didn't ask for.
    if (document.body.id === "pastworkout") return;
    const log = window.workoutLogData || [];
    if (!log.length) return;
    const [key, entry] = log.slice().sort((a,b) => parseWorkoutKey(a[0]) - parseWorkoutKey(b[0])).at(-1);
    if (entry.workoutSystemicFatigue !== "" && entry.workoutSystemicFatigue != null) return; // already rated
    // entry.workoutDate was written with plain toLocaleDateString() (see
    // logworkout.js), whose slash order depends on the runtime's locale --
    // re-parsing that string with new Date() always assumes US month/day
    // order regardless of locale, silently landing on the wrong day
    // wherever the locale isn't US. Comparing the two raw
    // toLocaleDateString() strings directly sidesteps that parse entirely.
    const isToday = entry.workoutDate === new Date().toLocaleDateString();
    if (isToday) return; // still today -- not due yet
    showSystemicFatiguePrompt(key, entry, log);
}

function showSystemicFatiguePrompt(key, entry, log){
    if (document.getElementById("systemicfatigueprompt")) return;
    const dialog = document.createElement("dialog");
    dialog.id = "systemicfatigueprompt";
    const label = document.createElement("p");
    label.textContent = `How's your overall fatigue after "${entry.workoutName}" (${entry.workoutDate})?`;
    const input = document.createElement("input");
    input.type = "range";
    input.min = 0; input.max = 10; input.step = 1; input.value = 0;
    input.className = "gradient-range";
    const saveBtn = document.createElement("button");
    saveBtn.textContent = "Save";
    saveBtn.addEventListener("click", async () => {
        entry.workoutSystemicFatigue = input.value;
        const updated = log.map(([k,v]) => k === key ? [k, entry] : [k, v]);
        await window.LoggerDB.saveWorkoutLog(updated);
        dialog.close();
        dialog.remove();
    });
    dialog.append(label, input, saveBtn);
    // Dismissed with back/Esc: remove it so the next check can ask again.
    dialog.addEventListener("close", () => dialog.remove());
    document.body.append(dialog);
    dialog.showModal();
}

// Bodyweight, barbell weight, and dumbbell weight are central to every
// weight calculation (the BW toggle below, getStats's equipment-weight
// lookup, ...) but a user can reach exercises.html without ever having
// set them. NOT settings.html's "Bodyweight factor" (bodywt) -- that's an
// unrelated, pre-existing feature (a 0.1-1 multiplier paired with its own
// live-computed display value). The real raw bodyweight this reads is
// savedSettings.weight, personal info, same "<num> <unit>" format as
// bweight/dweight.
function getMissingWeightFields(){
    const s = JSON.parse(localStorage.savedSettings || "{}");
    const missing = [];
    if (!parseFloat(s.weight?.split(" ")[0])) missing.push("weight");
    if (!parseFloat(s.bweight?.split(" ")[0])) missing.push("bweight");
    if (!parseFloat(s.dweight?.split(" ")[0])) missing.push("dweight");
    return missing;
}

// Same dynamically-created <dialog> pattern as showSystemicFatiguePrompt
// above. Resolves immediately (no dialog shown) if nothing's missing --
// callers can unconditionally `await ensureWeightSettings()` right before
// anything that needs these values. Merges into whatever partial
// savedSettings already exists (spreads it first) rather than clobbering
// name/email/height/etc -- this only ever asks about the three weight
// fields, never the rest of settings.html's own form.
function ensureWeightSettings(){
    const missing = getMissingWeightFields();
    if (!missing.length) return Promise.resolve();
    return new Promise((resolve) => {
        if (document.getElementById("weightsettingsprompt")) { resolve(); return; }
        const existing = JSON.parse(localStorage.savedSettings || "{}");
        const unit = existing.unit === "imperial" ? "imperial" : "metric";
        const unitLabel = unit === "imperial" ? "lbs" : "kgs";
        const dialog = document.createElement("dialog");
        dialog.id = "weightsettingsprompt";
        const label = document.createElement("p");
        label.textContent = "Complete your weight settings to continue";
        dialog.append(label);
        const fields = { weight: "Bodyweight", bweight: "Barbell weight", dweight: "Dumbbell weight" };
        const inputs = {};
        Object.entries(fields).forEach(([key, text]) => {
            if (!missing.includes(key)) return;
            const row = document.createElement("label");
            row.textContent = `${text} (${unitLabel})`;
            const input = document.createElement("input");
            input.type = "number"; input.step = "0.1"; input.min = "0";
            inputs[key] = input;
            row.append(input);
            dialog.append(row);
        });
        const saveBtn = document.createElement("button");
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", () => {
            const merged = { ...existing, unit: existing.unit || "metric" };
            let allFilled = true;
            Object.entries(inputs).forEach(([key, input]) => {
                if (input.value) merged[key] = `${input.value} ${unitLabel}`;
                else allFilled = false;
            });
            if (!allFilled) return; // stay open until every missing field has a value
            localStorage.savedSettings = JSON.stringify(merged);
            dialog.close();
            dialog.remove();
            resolve();
        });
        dialog.append(saveBtn);
        document.body.append(dialog);
        dialog.showModal();
    });
}

// --- AI-generated exercises ----------------------------------------------
// Provider APIs reject browser-JS requests directly (no CORS for arbitrary
// origins) -- this relay (ai-relay/api/relay.js, deployed to Vercel) does
// the fetch server-side instead. Fixed URL, not a config field -- update
// this if the relay is ever redeployed elsewhere.
const AI_RELAY_URL = "https://logger-one-nu.vercel.app/api/relay";

function getMissingAIConfigFields(){
    const c = JSON.parse(localStorage.aiConfig || "{}");
    const missing = [];
    if (!c.label) missing.push("label");
    if (!c.endpoint) missing.push("endpoint");
    if (!c.model) missing.push("model");
    if (!c.apiKey) missing.push("apiKey");
    return missing;
}

// Preset providers for the setup dialog's dropdowns; "Other" on each field
// falls back to typing the value in manually.
const AI_PRESETS = [
    {name: "Claude", endpoint: "https://api.anthropic.com/v1/messages", models: ["claude-sonnet-5", "claude-opus-5", "claude-haiku-4-5-20251001"]},
    {name: "OpenAI", endpoint: "https://api.openai.com/v1/chat/completions", models: ["gpt-4o", "gpt-4o-mini"]},
    {name: "Gemini", endpoint: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", models: ["gemini-2.0-flash", "gemini-1.5-pro"]},
    {name: "Perplexity", endpoint: "https://api.perplexity.ai/chat/completions", models: ["sonar", "sonar-pro"]},
];
const AI_OTHER = "__other__";

// A dropdown of preset values plus "Other", which reveals a text box.
// `.value` is whichever is active, so the save loop can treat it like an input.
function makeAIChoiceField(labelText){
    const row = document.createElement("label");
    row.textContent = labelText;
    const select = document.createElement("select");
    const text = document.createElement("input");
    text.type = "text";
    text.placeholder = "Type it in";
    text.hidden = true;
    row.append(select, text);
    select.addEventListener("change", () => { text.hidden = select.value !== AI_OTHER; });
    return {
        row, select,
        get value(){ return select.value === AI_OTHER ? text.value : select.value; },
        // options: [{value, text}]; selected: value to show, or a custom string -> Other
        setOptions(options, selected){
            select.replaceChildren(...options.map(o => new Option(o.text, o.value)), new Option("Other (type manually)", AI_OTHER));
            if (options.some(o => o.value === selected)) select.value = selected;
            else if (selected){ select.value = AI_OTHER; text.value = selected; }
            else select.value = options[0]?.value ?? AI_OTHER;
            text.hidden = select.value !== AI_OTHER;
        },
    };
}

function ensureAIConfig(){
    const missing = getMissingAIConfigFields();
    if (!missing.length) return Promise.resolve(true);
    return new Promise((resolve) => {
        if (document.getElementById("aiconfigprompt")) { resolve(false); return; }
        const existing = JSON.parse(localStorage.aiConfig || "{}");
        const dialog = document.createElement("dialog");
        dialog.id = "aiconfigprompt";
        const closeBtn = document.createElement("span");
        closeBtn.className = "modal-close";
        closeBtn.textContent = "❌";
        // Resolves false however it's dismissed (button, Escape) so the caller stops instead of hanging.
        let saved = false;
        dialog.addEventListener("close", () => { dialog.remove(); resolve(saved); });
        closeBtn.addEventListener("click", () => dialog.close());
        const label = document.createElement("p");
        label.textContent = "Set up an AI to generate new exercises";
        dialog.append(closeBtn, label);
        const nameField = makeAIChoiceField("AI Name");
        const endpointField = makeAIChoiceField("API Endpoint");
        const modelField = makeAIChoiceField("Model");
        const keyRow = document.createElement("label");
        keyRow.textContent = "API Key";
        const keyInput = document.createElement("input");
        keyInput.type = "password";
        keyInput.value = existing.apiKey || "";
        keyRow.append(keyInput);

        nameField.setOptions(AI_PRESETS.map(p => ({value: p.name, text: p.name})), existing.label);
        endpointField.setOptions(AI_PRESETS.map(p => ({value: p.endpoint, text: `${p.name} (${new URL(p.endpoint).hostname})`})), existing.endpoint);
        const modelsFor = (endpoint) => (AI_PRESETS.find(p => p.endpoint === endpoint)?.models || []).map(m => ({value: m, text: m}));
        modelField.setOptions(modelsFor(endpointField.value), existing.model);
        // Picking a preset provider fills in its name and model list; "Other" leaves both to be typed.
        endpointField.select.addEventListener("change", () => {
            const preset = AI_PRESETS.find(p => p.endpoint === endpointField.select.value);
            if (preset) nameField.setOptions(AI_PRESETS.map(p => ({value: p.name, text: p.name})), preset.name);
            modelField.setOptions(modelsFor(endpointField.select.value), "");
        });
        const inputs = {label: nameField, endpoint: endpointField, model: modelField, apiKey: keyInput};
        dialog.append(nameField.row, endpointField.row, modelField.row, keyRow);
        const saveBtn = document.createElement("button");
        saveBtn.type = "button";
        saveBtn.textContent = "Save";
        saveBtn.addEventListener("click", () => {
            const merged = { ...existing };
            let allFilled = true;
            Object.entries(inputs).forEach(([key, input]) => {
                if (input.value.trim()) merged[key] = input.value.trim();
                else allFilled = false;
            });
            if (!allFilled) return;
            localStorage.aiConfig = JSON.stringify(merged);
            saved = true;
            dialog.close();
        });
        dialog.append(saveBtn);
        document.body.append(dialog);
        dialog.showModal();
        // pinToVisualViewport(dialog, 0.04);
    });
}

// bodypart/categories/movers constrained to values already in exerciseDB()
// -- movers has a hard technical reason (muscle-map SVG matches mover
// names literally against `svg [data-name='<name>']`), bodypart/categories
// follow the same rule by choice, not requirement.
// Spelling variants of the same value ("isometric"/"isometrics",
// "low back"/"lowback", "rear delts"/"rear-delts") collapse to one entry --
// the most-used spelling -- so the AI is offered one choice, not near-duplicates.
const vocabKey = (v) => String(v).toLowerCase().replace(/[\s-]+/g, "").replace(/s$/, "");
function collapseVocab(counts){
    const groups = new Map();
    counts.forEach((n, v) => {
        const k = vocabKey(v);
        if (!groups.has(k) || n > groups.get(k).n) groups.set(k, {value: v, n});
    });
    return groups; // vocabKey -> {value: canonical spelling}
}
function getExistingDBVocab(){
    const db = exerciseDB();
    const bodypartCounts = new Map(), categoryCounts = new Map(), movers = new Set();
    const bump = (m, v) => m.set(v, (m.get(v) || 0) + 1);
    Object.values(db).forEach(e => {
        if (e.bodypart) bump(bodypartCounts, e.bodypart);
        (e.categories||[]).forEach(c => bump(categoryCounts, c));
        (e.movers||[]).forEach(m => movers.add(m));
    });
    const bodypartGroups = collapseVocab(bodypartCounts), categoryGroups = collapseVocab(categoryCounts);
    return {
        bodyparts: [...bodypartGroups.values()].map(g => g.value).sort(),
        categories: [...categoryGroups.values()].map(g => g.value).sort(),
        movers: [...movers].sort(),
        // Maps any accepted spelling to the canonical one (undefined if not in the DB at all)
        canonBodypart: (v) => bodypartGroups.get(vocabKey(v))?.value,
        canonCategory: (v) => categoryGroups.get(vocabKey(v))?.value,
    };
}

// The single definition of what an exercise entry needs -- shared by
// buildExercisePrompt (brand new exercises) and buildAlignmentPrompt
// (refreshing existing ones against this SAME schema), so adding or
// changing a field here automatically keeps both prompts in sync
// instead of needing to be edited in two places. Bump
// EXERCISE_SCHEMA_VERSION alongside any change here.
function buildExerciseSchemaFields(){
    const { bodyparts, categories, movers } = getExistingDBVocab();
    return `{
  "name": string, Title Case display name,
  "bodypart": string -- MUST be exactly one value from this list; pick the closest one, never invent a new value: ${JSON.stringify(bodyparts)},
  "categories": array of 1-3 strings -- MUST be values copied exactly from this list; pick the closest ones, never invent a new value (any value not in this list is discarded): ${JSON.stringify(categories)},
  "movers": array of 1-5 strings ORDERED from primary to least-involved muscle, using ONLY these exact values, nothing else (this drives which muscles actually get colored on the app's muscle-map SVG -- an unrecognized name would silently never show up there): ${JSON.stringify(movers)},
  "equipment": array of lowercase strings, e.g. "barbell", "dumbbells", "bodyweight", "cable machine",
  "description": one or two plain instructional sentences describing the movement, e.g. "Lie flat on a bench while gripping the barbell with hands shoulder-width apart. Lower the barbell under control to the mid-chest, then press it back up until arms are fully extended.",
  "type": one of "bilateral" | "unilateral" | "isometric" -- classify using ONLY the primary and secondary movers (the first two entries in your own "movers" array): if the movement carries them through BOTH a concentric and an eccentric phase each rep (a real up/down or push/pull cycle), it's "bilateral" (both limbs/sides work together) or "unilateral" (one side at a time). If instead it holds those same primary/secondary movers fixed in ONE phase -- usually contracted -- for the whole set, with no phase cycling, it's "isometric", regardless of whether some other part of the body is moving (e.g. walking while holding a static grip/brace is still isometric for the graded muscles),
  "effectiveness": integer 1-10,
  "technicality": integer 1-10,
  "fatigue": integer 1-10,
  "media": {"imagelinks": "", "videolinks": ""},
  "loadMultiplier": OPTIONAL -- omit this field entirely unless one of the two cases below clearly applies, don't include it as null or empty:
    - "weight" if the exercise is held with two SEPARATE same-size implements that move together (e.g. a dumbbell in each hand pressed/rowed/curled at once) -- the weight a user logs is ONE implement's load, not the combined total, so this doubles it,
    - "reps" if it's ONE implement worked as two sequential halves of the same logged set -- explicit single-arm/one-arm work (e.g. a Kroc row, a single-arm press) -- the reps a user logs are for ONE side only, so this doubles them,
    - omit for everything else, including any barbell/machine/cable/bodyweight exercise, or a dumbbell exercise held with BOTH hands on one implement together (e.g. a goblet squat, a dumbbell pullover) -- most exercises fall here,
}`;
}
function buildExercisePrompt(exerciseNames, hint){
    const n = exerciseNames.length;
    return `You are generating ${n} new strength-training exercise ${n===1?"entry":"entries"} for a fitness-tracking app's exercise database, one for each name listed at the bottom, in the same order.

Return ONLY a single valid JSON array of ${n} object${n===1?"":"s"} -- no markdown code fences, no commentary before or after. Each object needs exactly these fields:
${buildExerciseSchemaFields()}

Exercises to generate, in order: ${JSON.stringify(exerciseNames)}
${hint ? `Additional context that applies to all of them: ${hint}` : ""}

Return ONLY the JSON array, nothing else.`;
}
// existingExercises is an array of the exercises' own CURRENT (possibly
// outdated) data -- the AI is asked to correct/complete each one against
// the current schema below, not regenerate from scratch, so whatever's
// already right (name, description, movers, ...) survives untouched and
// only genuinely missing/wrong fields change.
function buildAlignmentPrompt(existingExercises){
    const n = existingExercises.length;
    return `You are updating ${n} existing strength-training exercise ${n===1?"entry":"entries"} in a fitness-tracking app's exercise database to match its CURRENT schema. Each one already has data from an older version of this schema -- keep whatever is already correct as-is, and fill in or correct ONLY what's missing or wrong against the current schema below.

Return ONLY a single valid JSON array of ${n} object${n===1?"":"s"} -- no markdown code fences, no commentary before or after, in the EXACT SAME ORDER as the existing entries listed at the bottom. Each object needs exactly these fields:
${buildExerciseSchemaFields()}

Existing entries to update, in order: ${JSON.stringify(existingExercises)}

Return ONLY the JSON array, nothing else.`;
}

function stripCodeFences(text){
    return text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "").trim();
}

// Branches request/response shape on provider (Anthropic Messages API vs
// the OpenAI-compatible chat-completions shape most others use) -- separate
// concern from the CORS problem the relay above solves.
function buildProviderRequest(config, prompt){
    const isAnthropic = new URL(config.endpoint).hostname === "api.anthropic.com";
    if (isAnthropic){
        return {
            headers: {
                "x-api-key": config.apiKey,
                "anthropic-version": "2023-06-01",
            },
            body: {
                model: config.model,
                max_tokens: 1024,
                messages: [{ role: "user", content: prompt }],
            },
        };
    }
    return {
        headers: { "Authorization": `Bearer ${config.apiKey}` },
        body: {
            model: config.model,
            messages: [{ role: "user", content: prompt }],
            temperature: 0.7,
        },
    };
}

function extractGeneratedText(config, responseData){
    const isAnthropic = new URL(config.endpoint).hostname === "api.anthropic.com";
    if (isAnthropic) return responseData?.content?.[0]?.text;
    return responseData?.choices?.[0]?.message?.content;
}

// Bump this whenever the schema below (REQUIRED_EXERCISE_KEYS, or any
// field's own criteria -- loadMultiplier's rules, say) changes. Every
// newly AI-generated exercise gets stamped with whatever version was
// current when it was made (see generateExercisesWithAI); the alignment
// sweep in settings.js (getStaleCustomExercises) flags anything stamped
// with an older version -- or never stamped at all, i.e. generated
// before this versioning existed -- as needing a refresh against the
// CURRENT schema. This is what makes "add Exercise via AI" and "Align
// custom exercises" both stay correct automatically the next time a
// field gets added here, instead of needing their own hardcoded list of
// what changed.
const EXERCISE_SCHEMA_VERSION = 2; // 1 = original fields; 2 = added loadMultiplier
const REQUIRED_EXERCISE_KEYS = ["name","bodypart","categories","movers","equipment","description","type","effectiveness","technicality","fatigue"];
// Validates/normalizes ONE exercise object against the DB's own live
// vocabulary -- shared by generateExercisesWithAI (brand new exercises)
// and alignCustomExercisesWithAI (refreshing existing ones), so both
// apply the exact same rules. Mutates exercise in place (canonicalized
// bodypart/categories, a default media object, loadMultiplier dropped if
// it's not a recognized value) and returns {ok:true} or {ok:false,reason}.
function validateGeneratedExercise(exercise, validMovers, canonBodypart, canonCategory){
    const missingKeys = REQUIRED_EXERCISE_KEYS.filter(k => exercise?.[k] === undefined);
    if (missingKeys.length) return { ok: false, reason: `missing ${missingKeys.join(", ")}` };
    const bodypart = canonBodypart(exercise.bodypart);
    if (!bodypart) return { ok: false, reason: `bodypart "${exercise.bodypart}" isn't in the DB` };
    exercise.bodypart = bodypart;
    // Keep the categories that exist (in their canonical spelling), drop invented ones;
    // only skip the exercise if none of them are in the DB.
    const categories = [...new Set((Array.isArray(exercise.categories) ? exercise.categories : []).map(canonCategory).filter(Boolean))];
    if (!categories.length) return { ok: false, reason: `none of its categories ${JSON.stringify(exercise.categories)} are in the DB` };
    exercise.categories = categories;
    if (!Array.isArray(exercise.movers) || !exercise.movers.length || exercise.movers.some(m => !validMovers.includes(m))){
        return { ok: false, reason: `invalid muscles ${JSON.stringify(exercise.movers)}` };
    }
    if (!["bilateral","unilateral","isometric"].includes(exercise.type)) return { ok: false, reason: `invalid type "${exercise.type}"` };
    if (!exercise.media) exercise.media = { imagelinks: "", videolinks: "" };
    // Optional and not in REQUIRED_EXERCISE_KEYS -- most exercises
    // correctly have no loadMultiplier at all. A hallucinated value
    // (anything other than "weight"/"reps") is just dropped, not treated
    // as a reason to reject the whole exercise, same leniency categories
    // already gets above.
    if (exercise.loadMultiplier !== "weight" && exercise.loadMultiplier !== "reps") delete exercise.loadMultiplier;
    return { ok: true };
}
// Calls the configured AI (through the relay) once for every name in
// exerciseNames, validates each result against the DB's own live
// vocabulary, and returns {key, exercise} pairs -- never writes anything
// itself. A bad/invalid response is rejected as a whole, not partially saved.
async function generateExercisesWithAI(exerciseNames, hint){
    const config = JSON.parse(localStorage.aiConfig || "{}");
    if (getMissingAIConfigFields().length) throw new Error("AI isn't configured yet.");

    const prompt = buildExercisePrompt(exerciseNames, hint);
    const { headers, body } = buildProviderRequest(config, prompt);

    let relayResponse;
    try {
        relayResponse = await fetch(AI_RELAY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: config.endpoint, headers, body }),
        });
    } catch (e) {
        throw new Error(`Couldn't reach the relay at ${AI_RELAY_URL} -- check that it's still deployed.`);
    }

    const responseData = await relayResponse.json().catch(() => null);
    if (!relayResponse.ok){
        const detail = responseData?.error || responseData?.detail || relayResponse.statusText;
        throw new Error(`${config.label} request failed: ${detail}`);
    }

    const text = extractGeneratedText(config, responseData);
    if (!text) throw new Error(`${config.label} returned no usable response.`);

    let exercises;
    try { exercises = JSON.parse(stripCodeFences(text)); }
    catch (e) { throw new Error(`${config.label}'s response wasn't valid JSON: ${text.slice(0, 200)}`); }

    if (!Array.isArray(exercises)) throw new Error(`${config.label} didn't return a JSON array: ${text.slice(0, 200)}`);
    if (exercises.length !== exerciseNames.length){
        throw new Error(`Asked for ${exerciseNames.length} exercises, got ${exercises.length} back.`);
    }

    const { movers: validMovers, canonBodypart, canonCategory } = getExistingDBVocab();

    // One bad entry is skipped (and reported), not allowed to throw away the
    // rest of an already-paid-for batch.
    const results = [], failures = [];
    exercises.forEach((exercise, i) => {
        const label = exerciseNames[i] || `#${i+1}`;
        const result = validateGeneratedExercise(exercise, validMovers, canonBodypart, canonCategory);
        if (!result.ok) return failures.push(`"${label}" skipped: ${result.reason}`);
        exercise._schemaVersion = EXERCISE_SCHEMA_VERSION;
        results.push({ key: nameToId(exercise.name), exercise });
    });
    if (!results.length) throw new Error(failures.join("\n"));
    return { results, failures };
}
// Any custom exercise with no _schemaVersion at all (generated before
// this versioning existed) or an older one than current needs a refresh
// -- returns [key, exercise] pairs, same shape Object.entries gives.
function getStaleCustomExercises(){
    const custom = window.customExercisesData || {};
    return Object.entries(custom).filter(([, ex]) => (ex._schemaVersion||0) < EXERCISE_SCHEMA_VERSION);
}
// Sends every stale custom exercise's EXISTING data back to the AI in
// ONE call, asking it to fill in/correct only what the current schema
// needs -- not regenerate from scratch -- then validates/merges the
// results the same way a brand new generation would. Never silently
// drops a failure: a per-exercise reason is always reported, and
// anything that didn't come back validly stays stale (so it shows up
// again next sweep) rather than being marked done. Throws only for
// request-level failures (no AI configured, relay unreachable, bad
// JSON); individual exercise failures are returned, not thrown.
async function alignCustomExercisesWithAI(){
    const config = JSON.parse(localStorage.aiConfig || "{}");
    if (getMissingAIConfigFields().length) throw new Error("AI isn't configured yet.");

    const stale = getStaleCustomExercises();
    if (!stale.length) return { aligned: 0, remaining: 0, failures: [] };

    const prompt = buildAlignmentPrompt(stale.map(([,ex]) => ex));
    const { headers, body } = buildProviderRequest(config, prompt);

    let relayResponse;
    try {
        relayResponse = await fetch(AI_RELAY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ endpoint: config.endpoint, headers, body }),
        });
    } catch (e) {
        throw new Error(`Couldn't reach the relay at ${AI_RELAY_URL} -- check that it's still deployed.`);
    }

    const responseData = await relayResponse.json().catch(() => null);
    if (!relayResponse.ok){
        const detail = responseData?.error || responseData?.detail || relayResponse.statusText;
        throw new Error(`${config.label} request failed: ${detail}`);
    }

    const text = extractGeneratedText(config, responseData);
    if (!text) throw new Error(`${config.label} returned no usable response.`);

    let updated;
    try { updated = JSON.parse(stripCodeFences(text)); }
    catch (e) { throw new Error(`${config.label}'s response wasn't valid JSON: ${text.slice(0, 200)}`); }
    if (!Array.isArray(updated)) throw new Error(`${config.label} didn't return a JSON array: ${text.slice(0, 200)}`);
    if (updated.length !== stale.length){
        throw new Error(`Expected ${stale.length} updated exercises back, got ${updated.length}.`);
    }

    const { movers: validMovers, canonBodypart, canonCategory } = getExistingDBVocab();
    const merged = { ...(window.customExercisesData||{}) };
    const failures = [];
    let aligned = 0;
    updated.forEach((exercise, idx) => {
        const [origKey, origExercise] = stale[idx];
        const label = origExercise.name || origKey;
        const result = validateGeneratedExercise(exercise, validMovers, canonBodypart, canonCategory);
        if (!result.ok){ failures.push(`"${label}" not aligned: ${result.reason}`); return; }
        exercise._schemaVersion = EXERCISE_SCHEMA_VERSION;
        merged[origKey] = exercise; // the key itself never changes, only what's stored under it
        aligned++;
    });
    await window.LoggerDB.saveCustomExercises(merged);
    window.customExercisesData = merged;
    return { aligned, remaining: stale.length - aligned, failures };
}

// Maps each page's own <body id> (already used throughout for CSS scoping)
// to the script it should run -- but only once the workout/template data
// it depends on has actually loaded. Pages not listed here (exercisedetails.html,
// which has no body id or scripts at all) never read this data, so their
// own script tag stays static in the HTML, untouched by any of this.
const PAGE_SCRIPTS = {
    historypage: "history.js",
    indexpage: "index.js",
    createworkoutpage: "logworkout.js",
    pastworkout: "pastworkout.js",
    settingspage: "settings.js",
    statspage: "stats.js",
    createtemplatepage: "template.js",
    trendspage: "trends.js",
    createexercisespage: "exercises.js",
    profilepage: "profile.js",
};

async function initApp(){
    // Asks the browser to exempt this app's storage (IndexedDB: workouts,
    // templates, soreness, custom exercises; localStorage: settings, images)
    // from automatic eviction under storage pressure. Fire-and-forget --
    // browsers that don't support it, or decline, just keep the default.
    navigator.storage?.persist?.().catch(() => {});
    try {
        dbInstance = await openDB();
        await migrateFromLocalStorage(dbInstance);
        window.workoutLogData = await migrateSetTypes(dbInstance, await migrateSorenessField(dbInstance, await loadWorkoutLog(dbInstance)));
        window.templatesData = await migrateTemplateSetTypes(dbInstance, await loadTemplates(dbInstance));
        window.muscleSorenessData = await migrateMuscleSorenessTimestamps(dbInstance, await loadMuscleSoreness(dbInstance));
        window.customExercisesData = await loadCustomExercises(dbInstance);
    } catch(e){
        // IndexedDB unavailable this session (private browsing, storage
        // disabled, etc.) -- fall back to reading localStorage directly so
        // the app still works, just without the larger storage ceiling.
        console.warn("IndexedDB unavailable, using localStorage for this session", e);
        dbAvailable = false;
        // Set-type conversion applied in memory only on this path (no DB to
        // persist it to) -- same reasoning as the soreness normalization below.
        window.workoutLogData = (localStorage?.workoutLogObject ? JSON.parse(localStorage.workoutLogObject) : [])
            .map(([key, value]) => [key, needsSetTypeMigration(value.workoutExercises) ? {...value, workoutExercises: migrateSetTypesInExercises(value.workoutExercises)} : value])
            .sort(([a],[b]) => sortByDate(a,b));
        window.templatesData = Object.fromEntries(Object.entries(localStorage?.templates ? JSON.parse(localStorage.templates) : {})
            .map(([name, data]) => [name, needsSetTypeMigration(data) ? migrateSetTypesInExercises(data) : data]));
        // This path bypasses loadMuscleSoreness/migrateMuscleSorenessTimestamps
        // entirely (no DB to read from), so old-shape records need the same
        // normalization applied here directly instead.
        const rawSoreness = localStorage?.muscleSoreness ? JSON.parse(localStorage.muscleSoreness) : {};
        window.muscleSorenessData = Object.fromEntries(Object.entries(rawSoreness).map(([muscle, rec]) => [muscle, normalizeMuscleSorenessRecord(rec)]));
        migrateTrapsSorenessKey(window.muscleSorenessData);
        window.customExercisesData = localStorage?.customExercises ? JSON.parse(localStorage.customExercises) : {};
    }
    checkLastWorkoutSystemicFatigue();
    const file = PAGE_SCRIPTS[document.body.id];
    if (file){
        const script = document.createElement("script");
        script.src = file;
        document.body.append(script);
    }
}
initApp();

// A PWA brought back from the background, or a page restored by back/forward,
// doesn't reload -- so check again then, on a fresh read of the log.
async function recheckSystemicFatigue(){
    if (dbAvailable && dbInstance) window.workoutLogData = await loadWorkoutLog(dbInstance);
    checkLastWorkoutSystemicFatigue();
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") recheckSystemicFatigue(); });
window.addEventListener("pageshow", (e) => { if (e.persisted) recheckSystemicFatigue(); });

// Modals (<dialog>) while the on-screen keyboard is open: keeps every open
// dialog inside the visible area above the keyboard. Purely additive -- it
// only toggles a class on <html> and a data attribute on open dialogs; the
// matching rules at the end of styles.css apply only under that class, so
// nothing about how any dialog is created or looks with the keyboard closed
// changes. Uses the same keyboard-open test as the touchmove guard above.
(function(){
    const root = document.documentElement;
    const update = () => {
        const vv = window.visualViewport;
        const keyboardOpen = !!vv && (window.innerHeight - vv.height > 100);
        root.classList.toggle("keyboard-open", keyboardOpen);
        document.querySelectorAll("dialog[open]").forEach(d => {
            d.removeAttribute("data-kb-scroll");
            if (keyboardOpen && d.scrollHeight > d.clientHeight) d.setAttribute("data-kb-scroll", "");
        });
    };
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    // A dialog opened while the keyboard is already up
    new MutationObserver(update).observe(document.documentElement, {subtree: true, attributes: true, attributeFilter: ["open"]});
    update();
})();
