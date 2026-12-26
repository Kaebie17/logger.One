// Was document.getElementById("indexJS") -- that only worked while this
// page had a static <script id="indexJS">. functions.js now injects this
// script dynamically (see PAGE_SCRIPTS there) with no fixed id, so this
// needs the standard "whichever script tag is currently running" reference
// instead, which works the same for a dynamically-inserted script.
const indexScript = document.currentScript;
const logWorkout = document.getElementById("logworkout");
const createWorkout = document.getElementById("createworkout");
const svgContainer = document.getElementById("svgcontainer");
const redirectHome = document.querySelector("#header > h1");
const dateElements =  document.querySelectorAll("input[type='date']");
const calendarElem = document.getElementById("calendar");
const loadCalendar = document.getElementById("loadcalendar");
const dayNumContainers = document.querySelectorAll("#schedule > div > #week > span");
const monthlyHighlights = document.getElementById("monthlyhighlights");
const liftHighlights = document.getElementById("lifthighlights");
let dateSorter = Intl.Collator(undefined,{numeric:true}).compare;
let monthlyScroll=0;
let liftsScroll=0;
const dataInterface = new DataInterface();

const date = new Date();
const months = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const dayNames = ["Su","M","Tu","W","Th","F","Sa"];
let nameMap =  new Map();
let script = document.createElement("script");
sessionStorage.clear();
const existingTemplates = window.templatesData || {};
if (Object.keys(existingTemplates).length){
    const templates = Object.entries(existingTemplates);
    for (let [program,templateContent] of templates){
        createTemplateItem(program);
    }
}
const pastWorkoutsObject = (window.workoutLogData||[]).sort(([a],[b]) => sortByDate(a,b));
dataInterface.new(Object.fromEntries(pastWorkoutsObject));
const currentMonthWorkouts = dataInterface.byMonth(date.getMonth()+1);
const pastMonthWorkouts = dataInterface.byMonth(date.getMonth());
const twoMonthsBeforeWorkouts = dataInterface.byMonth(date.getMonth()-1);
let dailyWorkoutLog = new Map(); 
//  debugger
// render svg content to the application 
let svgcode = script.cloneNode(true);
indexScript.before(svgcode);
svgcode.src = "svgcode.js";
svgcode.addEventListener ("load", async () => {
    await muscularManSvg(svgContainer,[-30,-25,200,200]);
    const [frontsvg,backsvg] = [document.getElementById("frontHumanSVG"),document.getElementById("backHumanSVG")];
    // svgContainer.append(frontsvg);
    // svgContainer.append(backsvg);
    [...frontsvg.querySelectorAll("[data-name]")].forEach(el => nameMap.set(el.dataset.name, nameMap.get(el.dataset.name) || 0));
    [...backsvg.querySelectorAll("[data-name]")].forEach(el => nameMap.set(el.dataset.name, nameMap.get(el.dataset.name) || 0));
    let temp = window.workoutLogData||[];
    temp.forEach(([k,v]) => dailyWorkoutLog.set(v.workoutDate + " " + v.workoutStartTime,v));
    temp = "";
    dailyWorkoutLog.size? recentWorkouts(dailyWorkoutLog) : "";
    renderMuscleSorenessMap();
    dayNumContainers.forEach(el => {
        let dimentionRatio = ((window.innerWidth/window.innerHeight)); 
        let h = parseInt(window.getComputedStyle(el).width)-dimentionRatio ;     
        el.style.height =  `${h}px`;  
        let date = new Date();
        date.setDate(date.getDate()-(el.textContent-1)); 
        el.textContent = date.getDate();
        dailyWorkoutLog.keys().some(e => compareDates(parseWorkoutKey(e), date) ? el.classList.add("indent") : "");    
    })
    redZones =  calcRZ();
})

// let exerciseDBPage = script.cloneNode(true);
// indexScript.before(exerciseDBPage);
// exerciseDBPage.src = "exercisesDB.js";
// exerciseDBPage.onload = () => {
    
// }

// set past week dates in the schedule section and height of the date display elements 
const compareDates = (date1, date2) => {
    return date1.getFullYear() === date2.getFullYear() && date1.getDate() === date2.getDate() && date1.getMonth()+1 === date2.getMonth()+1;
}


// create workout button function
logWorkout.addEventListener("click", ()=>document.location = "./logworkout.html" )
createWorkout.addEventListener("click", ()=>document.location = "./template.html" )
loadCalendar.addEventListener( "click", ()=>{createCalendar(date)},{once:true}) ;
monthlyHighlights.firstElementChild.addEventListener("click",enableScroll)
monthlyHighlights.lastElementChild.addEventListener("click",enableScroll)
liftHighlights.firstElementChild.addEventListener("click",enableScroll)
liftHighlights.lastElementChild.addEventListener("click",enableScroll)
monthlyHighlights.firstElementChild.nextElementSibling.lastElementChild.firstElementChild.textContent = currentMonthWorkouts.length;
monthlyHighlights.firstElementChild.nextElementSibling.lastElementChild.lastElementChild.textContent = pastMonthWorkouts.length;
liftHighlights.firstElementChild.nextElementSibling.lastElementChild.firstElementChild.textContent = fmtText(findHighlight(currentMonthWorkouts,"bestlifts")?.[0] || "-");
liftHighlights.firstElementChild.nextElementSibling.lastElementChild.lastElementChild.textContent = fmtText(findHighlight(pastMonthWorkouts,"bestlifts")?.[1] || "-");
function recentWorkouts(object){
    const keys = Array.from(object.keys());
    const dates = keys.filter(key => parseWorkoutKey(key) > new Date(date.getTime() - 7*24*60*60*1000) )
    const recentWorkoutDetails = dates.map(date => object.get(date));
    recentWorkoutDetails.forEach(({workoutExercises,...obj},i) => {
        let dayMultiple = (100-(Math.round((new Date() - parseWorkoutKey(dates[i]))/(24*60*60*1000)))*10)/100;
        const movers = Object.values(workoutExercises).map(arr => arr[0][1]);
        const volumes = Object.values(workoutExercises).map(arr => arr[arr.findIndex(e => e[0] === "vol")][1]).map(e => Math.round(e*dayMultiple));
        const totalVol = Math.round(volumes.reduce((a,b)=> a+b,0));
        movers.forEach(([primary, secondary, tertiary, quaternary, quinary],i) => { 
            if (primary) {primary = primary.replace("-",""); if(primary==="traps"||primary==="rhomboids"){primary="traps/rhomboids"} };
            if (secondary) {secondary = secondary.replace("-",""); if(secondary==="traps"||secondary==="rhomboids"){secondary="traps/rhomboids"} };
            if (tertiary) {tertiary = tertiary.replace("-",""); if(tertiary==="traps"||tertiary==="rhomboids"){tertiary="traps/rhomboids"} };
            if (quaternary) {quaternary = quaternary.replace("-",""); if(quaternary==="traps"||quaternary==="rhomboids"){quaternary="traps/rhomboids"} };
            if (quinary) {quinary = quinary.replace("-",""); if(quinary==="traps"||quinary==="rhomboids"){quinary="traps/rhomboids"} };
            nameMap.has(primary)? nameMap.set(primary,Math.round(nameMap.get(primary)+(0.65*volumes[i]*100)/totalVol)) : "";
            nameMap.has(secondary)? nameMap.set(secondary,Math.round(nameMap.get(secondary)+(0.25*volumes[i]*100)/totalVol)) : "";
            nameMap.has(tertiary)? nameMap.set(tertiary,Math.round(nameMap.get(tertiary)+(0.05*volumes[i]*100)/totalVol)) : "";
            nameMap.has(quaternary)? nameMap.set(quaternary,Math.round(nameMap.get(quaternary)+(0.03*volumes[i]*100)/totalVol)) : "";
            nameMap.has(quinary)? nameMap.set(quinary,Math.round(nameMap.get(quinary)+(0.02*volumes[i]*100)/totalVol)) : "";
        });
    })

    // nameMap itself still feeds calcRZ() (Red Zone Hits, below) and
    // stats.js's muscle-group volume chart (reads localStorage.nameMap) --
    // both a rolling 7-day volume view, unrelated to and unchanged by the
    // persisted/decaying muscleSorenessData the SVG is now colored from
    // (see renderMuscleSorenessMap). Only the coloring this function used
    // to also do here was removed.
    localStorage.nameMap = JSON.stringify([...nameMap]);
}

// Paints the muscle SVG from the shared, persisted, decaying soreness
// store (functions.js: window.muscleSorenessData / decayedTier /
// TIER_COLORS / applyTierColor) instead of the old from-scratch 7-day
// volume recompute -- so this page and profile.js's soreness page always
// agree on a given muscle's color. Called unconditionally (tier 0
// included) so a muscle that's fully decayed since the last visit
// actively restores its native color rather than staying stuck on a
// stale one.
function renderMuscleSorenessMap(){
    const data = window.muscleSorenessData || {};
    const now = Date.now();
    // Matches the old rgbValues call site's own selector (document.querySelectorAll(`svg [data-name='${key}']`))
    // rather than assuming svgContainer is the SVGs' direct container.
    // shapeSorenessTier: the back traps/rhomboids shape reads traps OR
    // rhomboids; the front traps shape reads traps only.
    document.querySelectorAll("svg [data-name]").forEach(el => applyTierColor(el, shapeSorenessTier(el.dataset.name, data, now)));
}

function createTemplateItem(program,cover){
    const templateContainer = document.getElementById("templates").firstElementChild;
    const templateItem = document.createElement("div");
    const coverImg = document.createElement("img");
    const label = document.createElement("h1");
    
    coverImg.src = cover||"./media/images/default-image.png";
    coverImg.className = "default-img";

    label.textContent = program;
    label.className = "template-label"

    templateItem.className = "template-item";
    if (templateContainer.firstElementChild.nodeName === "P") templateContainer.firstElementChild.remove();
    templateItem.id = program + templateContainer.childElementCount;

    templateContainer.append(templateItem);
    templateItem.append(coverImg);
    templateItem.append(label);

    templateItem.addEventListener("click", handleTemplateItemClick)
    attachLongPressDelete(templateItem, program);
}

// Long-press (not a plain tap, which still opens the quick-log popup as
// normal) a template card to delete it. Uses pointer events (not
// touchstart/touchend) to work identically for touch and mouse, matching
// exercises.js's own dragAction. The capture-phase click listener is what
// actually stops a long-press from ALSO firing handleTemplateItemClick's
// normal open behavior once the press is released -- capture always runs
// before the plain (bubble-phase) click listener registered above,
// regardless of which was attached first, so it can veto that listener
// via stopImmediatePropagation before it ever runs.
const LONG_PRESS_MS = 550;
function attachLongPressDelete(templateItem, program){
    let pressTimer = null;
    let longPressTriggered = false;
    const cancelPress = () => { clearTimeout(pressTimer); templateItem.classList.remove("long-press-active"); };
    templateItem.addEventListener("pointerdown", () => {
        longPressTriggered = false;
        templateItem.classList.add("long-press-active");
        pressTimer = setTimeout(async () => {
            longPressTriggered = true;
            templateItem.classList.remove("long-press-active");
            if (confirm(`Delete template "${program}"?`)){
                delete existingTemplates[program];
                await window.LoggerDB.saveTemplates(existingTemplates);
                templateItem.remove();
            }
        }, LONG_PRESS_MS);
    });
    templateItem.addEventListener("pointerup", cancelPress);
    templateItem.addEventListener("pointercancel", cancelPress);
    templateItem.addEventListener("pointerleave", cancelPress);
    templateItem.addEventListener("click", (e) => {
        if (longPressTriggered) { e.stopImmediatePropagation(); e.preventDefault(); }
    }, true);
}

async function handleTemplateItemClick(event){
    let program = event.target.parentElement.lastElementChild.textContent;
    // Only prompts if the template actually needs bweight/dweight (a
    // barbell/dumbbell exercise) and they're not already set -- no reason
    // to interrupt opening a template that's entirely machine/bodyweight
    // work. getEquipmentWeight itself falls back to 0 either way, so this
    // is purely about giving the user a chance to fill in a real number
    // before the popup shows a load calculated against a blank setting.
    const template = existingTemplates[program] || {};
    const usesWeightedEquipment = Object.keys(template).some(key => {
        const equipment = exerciseDB()[key]?.["equipment"] || [];
        return equipment.includes("barbell") || equipment.includes("dumbbell");
    });
    if (usesWeightedEquipment) await ensureWeightSettings();
    // Temporary diagnostic: openQuickLogPopup builds the whole dialog
    // (including document.body.append(dialog)) at the very end of one
    // synchronous function -- if anything inside throws, NOTHING gets
    // appended and it fails completely silently, which matches an
    // installed-PWA-only report of the popup's chrome showing but every
    // page's content being empty on a device with no devtools attached.
    // Surfaces the actual error instead of guessing further.
    try {
        openQuickLogPopup(program);
    } catch (err) {
        alert("Quick-log popup error: " + err.name + ": " + err.message);
    }
}

// YYYY-MM-DD for <input type="date">, matching logworkout.js's own formatDate.
function toIsoDate(d){
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function appendZero2(val){
    return (val*1) < 10 ? "0"+val : ""+val;
}

// mins is minutes-since-midnight (0-1439, wrapped). Matches the exact
// "HH:MM:SS AM/PM" string format workoutStartTime/workoutEndTime are
// stored in everywhere else (see logworkout.js's periodObject).
function formatTime12(mins){
    mins = ((mins % 1440) + 1440) % 1440;
    const h24 = Math.floor(mins/60);
    const m = mins % 60;
    const ampm = h24 < 12 ? "AM" : "PM";
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    return `${appendZero2(h12)}:${appendZero2(m)}:00 ${ampm}`;
}

function getTupleValue(tuples, key){
    return tuples.find(([k]) => k === key)?.[1];
}
function setTupleValue(tuples, key, value){
    const entry = tuples.find(([k]) => k === key);
    if (entry) entry[1] = value;
}
// Set numbers as they actually exist on this exercise (setnum1, setnum2,
// ...), not assumed contiguous from a possibly-stale setCount.
function getSetIndices(tuples){
    return tuples.filter(([k]) => /^setnum\d+$/.test(k)).map(([k]) => k.slice(6)*1).sort((a,b) => a-b);
}

// Removes one set's tuple entries and shifts every LATER set's keys (and
// its own stored setnum value) down by one -- mirrors exactly how
// exercises.js's own removeSet renumbers the full editor, since the rest
// of the app (setCount/repCount, getStats's per-index lookups) assumes
// set numbers stay contiguous, not just however they first got assigned.
const SET_FIELD_RE = /^(setnum|reps|weight|rest|tut|rir|settype)(\d+)$/;
function removeSetFromTuples(tuples, removeIdx){
    for (let idx = tuples.length-1; idx >= 0; idx--){
        const m = tuples[idx][0].match(SET_FIELD_RE);
        if (m && m[2]*1 === removeIdx) tuples.splice(idx, 1);
    }
    tuples.forEach(entry => {
        const m = entry[0].match(SET_FIELD_RE);
        if (!m || m[2]*1 <= removeIdx) return;
        const n = m[2]*1 - 1;
        entry[0] = `${m[1]}${n}`;
        if (m[1] === "setnum") entry[1] = `${n}`;
    });
}

// Refreshes load/vol/setCount/repCount on one exercise's tuples after its
// weight/reps have been edited -- via the shared computeWeightVolume
// (functions.js), the exact same formula exercises.js's editor uses, so
// stats/muscle-map volume stay correct for a quick-logged workout.
function recomputeExerciseTuples(tuples, exerciseKey){
    const setIdx = getSetIndices(tuples);
    const setWeights = setIdx.map(i => parseFloat(getTupleValue(tuples, `weight${i}`)) || 0);
    const setReps = setIdx.map(i => parseFloat(getTupleValue(tuples, `reps${i}`)) || 0);
    const repMultiple = parseFloat(getTupleValue(tuples, "repMultiple")) || 1;
    const weightMultiple = parseFloat(getTupleValue(tuples, "wtMultiple")) || 1;
    const equipmentWt = getEquipmentWeight(exerciseKey);
    let totalWeight, totalVol;
    if (exerciseDB()[exerciseKey]?.type === "isometric"){
        // Effort is stored under the same "rir" tuple key dynamic RIR
        // uses (exercises.js's effortOptions) -- its raw values (2/4/6)
        // are already the volume formula's own divisor, no lookup needed.
        const setTUTs = setIdx.map(i => parseFloat(getTupleValue(tuples, `tut${i}`)) || 0);
        const setEfforts = setIdx.map(i => parseFloat(getTupleValue(tuples, `rir${i}`)) || 0);
        ({totalWeight, totalVol} = computeIsometricVolume(setWeights, setReps, setTUTs, setEfforts, repMultiple, weightMultiple, equipmentWt));
    } else {
        ({totalWeight, totalVol} = computeWeightVolume(setWeights, setReps, repMultiple, weightMultiple, equipmentWt));
    }
    setTupleValue(tuples, "load", totalWeight);
    setTupleValue(tuples, "vol", totalVol);
    setTupleValue(tuples, "setCount", setIdx.length);
    setTupleValue(tuples, "repCount", setReps.reduce((a,b) => a+b, 0) * repMultiple);
}

// Wraps a plain onStep(dir) in escalating step size, for the two steppers
// (Start, Duration) where the default fixed step can mean dozens of taps
// to reach a time hours away. Every 5 consecutive clicks IN THE SAME
// DIRECTION doubles the step (5 -> 10 -> 20 -> 40 -> 60, capped at
// maxStep); clicking the OPPOSITE direction resets back to the base step
// for that new direction, matching a normal stepper's feel rather than
// staying fast once you've overshot.
function makeEscalatingStepper(baseStep, maxStep, applyFn){
    let lastDir = 0, streak = 0;
    return (dir) => {
        streak = (dir === lastDir) ? streak + 1 : 1;
        lastDir = dir;
        const tier = Math.floor((streak-1) / 5);
        const step = Math.min(baseStep * (2 ** tier), maxStep);
        return applyFn(dir * step);
    };
}
// A small "label  −  value  +" row shared by every stepper in the popup.
// onStep(delta) mutates whatever backing value this row represents and
// returns the new display string -- this function only owns the DOM.
function buildStepperRow(label, initialDisplay, onStep){
    const row = document.createElement("div");
    row.className = "quicklog-stepper-row";
    const labelEl = document.createElement("span");
    labelEl.className = "quicklog-stepper-label";
    labelEl.textContent = label;
    const minusBtn = document.createElement("button");
    minusBtn.type = "button";
    minusBtn.className = "quicklog-stepper-btn";
    minusBtn.textContent = "−";
    const valueEl = document.createElement("span");
    valueEl.className = "quicklog-stepper-value";
    valueEl.textContent = initialDisplay;
    const plusBtn = document.createElement("button");
    plusBtn.type = "button";
    plusBtn.className = "quicklog-stepper-btn";
    plusBtn.textContent = "+";
    minusBtn.addEventListener("click", () => { valueEl.textContent = onStep(-1); });
    plusBtn.addEventListener("click", () => { valueEl.textContent = onStep(1); });
    row.append(labelEl, minusBtn, valueEl, plusBtn);
    return row;
}

// The "just tweak a couple of weights and log it" fast path -- for the
// common case where a template's exercises/sets don't need to change at
// all. Full Editor is one tap away for whenever that's not true, and hands
// off everything already set here (start/duration/intensity, and any
// weight/reps already tweaked) instead of discarding it -- see editBtn's
// listener below.
//
// One page per logical step (Start/Duration/Intensity, then one exercise
// per page) instead of a single long scroll -- the program name and the
// escape hatches (Full Editor, close) live in a header that's the same on
// every page, and a prev/dots/next bar at the bottom drives which page is
// showing; the next button becomes "Save" on the last page instead of
// being a separate action outside the page flow.
function openQuickLogPopup(program){
    const template = existingTemplates[program];
    if (!template) return;
    const unit = template.unit === "imperial" ? "imperial" : "metric";
    const weightStep = unit === "imperial" ? 5 : 2.5;
    const exerciseKeys = Object.keys(template).filter(k => k !== "unit" && k !== "start" && k !== "end");
    // Deep clone -- closing must never mutate the real, saved template.
    const workingLog = JSON.parse(JSON.stringify(template));
    const exDB = exerciseDB();

    const dialog = document.createElement("dialog");
    dialog.id = "quicklogprompt";

    // ---- Header: program name, Full Editor, close -- same on every page ----
    const header = document.createElement("div");
    header.className = "quicklog-header";
    const progName = document.createElement("span");
    progName.className = "quicklog-progname";
    progName.textContent = program;
    const editBtn = document.createElement("a");
    editBtn.className = "quicklog-fulleditor";
    editBtn.textContent = "Full Editor";
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "quicklog-close";
    closeBtn.textContent = "×";
    header.append(progName, editBtn, closeBtn);
    dialog.append(header);

    const now = new Date();
    let startMinutes = Math.round((now.getHours()*60 + now.getMinutes())/5)*5;
    let durationMinutes = 45;
    let intensity = 5;
    // Days in the past -- 0 is today. Floored at 0 (no logging into the
    // future); no ceiling, same as backdating on the full page.
    let daysAgo = 0;
    const selectedDate = () => { const d = new Date(); d.setDate(d.getDate() - daysAgo); return d; };
    const formatDaysAgo = (n) => n === 0 ? "Today" : n === 1 ? "Yesterday" : selectedDate().toLocaleDateString();

    // ---- Page 0: Date/Start/Duration/Intensity ----
    const detailsPage = document.createElement("div");
    detailsPage.className = "quicklog-page";
    detailsPage.append(
        // + moves later (toward today), - moves further into the past --
        // opposite of daysAgo's own direction, which counts backward from today.
        buildStepperRow("Date", formatDaysAgo(daysAgo), (delta) => {
            daysAgo = Math.max(0, daysAgo - delta);
            return formatDaysAgo(daysAgo);
        }),
        buildStepperRow("Start", formatTime12(startMinutes), makeEscalatingStepper(5, 60, (actualDelta) => {
            startMinutes = startMinutes + actualDelta;
            return formatTime12(startMinutes);
        })),
        buildStepperRow("Duration", `${durationMinutes} min`, makeEscalatingStepper(5, 60, (actualDelta) => {
            durationMinutes = Math.max(5, durationMinutes + actualDelta);
            return `${durationMinutes} min`;
        })),
        buildStepperRow("Intensity", `${intensity}`, (delta) => {
            intensity = Math.max(0, Math.min(10, intensity + delta));
            return `${intensity}`;
        })
    );

    // ---- One page per exercise ----
    // Forward-declared: buildExercisePage's own remove-button handler
    // needs to swap itself back into `pages` and re-run `showPage`, both
    // of which only exist once the nav section below is built. Safe --
    // the button isn't actually clickable until the whole dialog is
    // shown, long after both are assigned.
    let pages, showPage, currentIndex, dots;

    // Rebuildable per-exercise page, not just built once -- removing a set
    // re-runs this instead of patching the DOM in place, since every
    // remaining set's stepper buttons close over their OWN index (weight3,
    // reps3, ...); patching around a removed set without rebuilding would
    // leave later sets' buttons pointing at stale keys.
    function buildExercisePage(key){
        const tuples = workingLog[key];
        const page = document.createElement("div");
        page.className = "quicklog-page";
        const name = document.createElement("h1");
        name.textContent = exDB[key]?.["name"] || key;
        page.append(name);
        const setIdx = getSetIndices(tuples);
        // A full-page-per-exercise gives each set room for its own two
        // FULL-WIDTH stepper rows (same width as Start/Duration/Intensity
        // on page 0) instead of cramming a Wt stepper and a Reps stepper
        // side by side on one line, which overflowed the dialog's edge.
        setIdx.forEach(i => {
            const setGroup = document.createElement("div");
            setGroup.className = "quicklog-set-group";
            const setLabel = document.createElement("p");
            setLabel.className = "quicklog-set-label";
            setLabel.textContent = `Set ${i}`;
            setGroup.append(setLabel);
            // Adding is a bigger change (new fields, renumbering) -- this is
            // just removing, so a plain cross is enough. Removing the ONLY
            // set no longer just sits there disabled -- that was blocking
            // the one thing someone opening this exercise's page is most
            // likely trying to do: decide they don't want it logged at all.
            // It now removes the whole exercise instead (after confirming),
            // same as if it had never been in the template for this log.
            // Still disabled when it's the only REMAINING exercise, same
            // reasoning exercises.js's own full-editor remove button already
            // uses for sets -- a workout always needs at least one exercise.
            const removeBtn = document.createElement("button");
            removeBtn.type = "button";
            removeBtn.className = "quicklog-set-remove";
            removeBtn.textContent = "×";
            removeBtn.disabled = setIdx.length <= 1 && exerciseKeys.length <= 1;
            removeBtn.addEventListener("click", () => {
                if (setIdx.length <= 1){
                    // exerciseKeys.length is checked fresh here rather than
                    // trusting removeBtn.disabled -- that flag was only
                    // computed once at this page's build time, so it can go
                    // stale if ANOTHER exercise page removed itself since
                    // (leaving this one as the last remaining without this
                    // button ever being told to disable itself).
                    if (exerciseKeys.length <= 1){
                        alert("A workout needs at least one exercise.");
                        return;
                    }
                    const name = exDB[key]?.["name"] || key;
                    if (!confirm(`Remove ${name} from this workout?`)) return;
                    delete workingLog[key];
                    exerciseKeys.splice(exerciseKeys.indexOf(key), 1);
                    const pageIdx = pages.indexOf(page);
                    pages.splice(pageIdx, 1);
                    dots[pageIdx].remove();
                    dots.splice(pageIdx, 1);
                    page.remove();
                    showPage(Math.min(currentIndex, pages.length - 1));
                    return;
                }
                removeSetFromTuples(tuples, i);
                recomputeExerciseTuples(tuples, key);
                const newPage = buildExercisePage(key);
                const idx = pages.indexOf(page);
                pages[idx] = newPage;
                page.replaceWith(newPage);
                showPage(currentIndex);
            });
            setLabel.append(removeBtn);
            setGroup.append(
                buildStepperRow("Weight", `${getTupleValue(tuples, `weight${i}`)}`, (delta) => {
                    const next = Math.max(0, (parseFloat(getTupleValue(tuples, `weight${i}`))||0) + delta*weightStep);
                    setTupleValue(tuples, `weight${i}`, next);
                    return `${next}`;
                }),
                buildStepperRow("Reps", `${getTupleValue(tuples, `reps${i}`)}`, (delta) => {
                    const next = Math.max(0, (parseFloat(getTupleValue(tuples, `reps${i}`))||0) + delta);
                    setTupleValue(tuples, `reps${i}`, next);
                    return `${next}`;
                })
            );
            page.append(setGroup);
        });
        return page;
    }
    const exercisePages = exerciseKeys.map(key => buildExercisePage(key));

    pages = [detailsPage, ...exercisePages];
    const pageViewport = document.createElement("div");
    pageViewport.className = "quicklog-viewport";
    pageViewport.append(...pages);
    dialog.append(pageViewport);

    // ---- Nav: prev, page dots, next/save ----
    const nav = document.createElement("div");
    nav.className = "quicklog-nav";
    const prevBtn = document.createElement("button");
    prevBtn.type = "button";
    prevBtn.className = "quicklog-nav-btn";
    prevBtn.textContent = "‹";
    dots = pages.map(() => {
        const dot = document.createElement("span");
        dot.className = "quicklog-dot";
        return dot;
    });
    const dotsRow = document.createElement("div");
    dotsRow.className = "quicklog-dots";
    dotsRow.append(...dots);
    const nextBtn = document.createElement("button");
    nextBtn.type = "button";
    nextBtn.className = "quicklog-nav-btn";
    nav.append(prevBtn, dotsRow, nextBtn);
    dialog.append(nav);

    currentIndex = 0;
    showPage = function(i){
        currentIndex = i;
        pages.forEach((p, idx) => { p.hidden = idx !== i; });
        dots.forEach((d, idx) => d.classList.toggle("quicklog-dot-active", idx === i));
        prevBtn.disabled = i === 0;
        const isLast = i === pages.length - 1;
        nextBtn.textContent = isLast ? "Save" : "›";
        nextBtn.className = isLast ? "quicklog-nav-btn quicklog-nav-save" : "quicklog-nav-btn";
    }
    showPage(0);
    prevBtn.addEventListener("click", () => { if (currentIndex > 0) showPage(currentIndex - 1); });

    const closeDialog = () => { dialog.close(); dialog.remove(); };
    closeBtn.addEventListener("click", closeDialog);
    // Was closeDialog() + redirect to logworkout.html?temp=<program> --
    // that re-reads the SAVED template fresh and defaults the time to
    // right now, discarding whatever was just set on this popup (start/
    // duration/intensity, and any weight/reps already tweaked here but not
    // yet Saved). Handing off through the exact sessionStorage shape the
    // exercises.html -> logworkout.html?eData round trip already uses
    // instead -- that path already populates the date pickers, clock hands
    // and intensity slider correctly from a passed-in state, rather than
    // resetting them, so this reuses it instead of writing a second one.
    editBtn.addEventListener("click", () => {
        exerciseKeys.forEach(key => recomputeExerciseTuples(workingLog[key], key));
        const startDateObj = selectedDate(); startDateObj.setHours(0,0,0,0); startDateObj.setMinutes(startMinutes);
        const endDateObj = selectedDate(); endDateObj.setHours(0,0,0,0); endDateObj.setMinutes(startMinutes + durationMinutes);
        sessionStorage.program = program;
        sessionStorage.intensity = `${intensity}`;
        sessionStorage.finalLog = JSON.stringify({
            ...workingLog,
            start: `${startDateObj.toLocaleDateString()}, ${formatTime12(startMinutes)}|${toIsoDate(startDateObj)}`,
            end: `${endDateObj.toLocaleDateString()}, ${formatTime12(startMinutes + durationMinutes)}|${toIsoDate(endDateObj)}`,
        });
        closeDialog();
        const loc = new URL("logworkout.html", document.location);
        loc.searchParams.set("eData", "true");
        document.location = loc;
    });
    nextBtn.addEventListener("click", async () => {
        if (currentIndex < pages.length - 1){ showPage(currentIndex + 1); return; }

        exerciseKeys.forEach(key => recomputeExerciseTuples(workingLog[key], key));

        // Weight/reps edits become the new template default for next time.
        existingTemplates[program] = workingLog;
        await window.LoggerDB.saveTemplates(existingTemplates);

        // workoutExercises must hold ONLY per-exercise tuple arrays --
        // workingLog is a clone of the whole template, which also carries
        // "unit" (a plain string, not a tuple array) alongside the real
        // exercise keys. Saving workingLog itself here leaked "unit" into
        // every quick-logged workout's workoutExercises, which then broke
        // settings.js's export (jsonToCSV tries to .filter() that string
        // as if it were a tuple array) for any workout logged this way.
        const workoutExercises = Object.fromEntries(exerciseKeys.map(key => [key, workingLog[key]]));

        // Same shape logworkout.js's saveWorkoutFunction produces --
        // workoutSystemicFatigue is "" regardless of date since this popup
        // has no fatigue slider at all (see updateSystemicFatigueAvailability
        // for why that's only ever rated the day after, same-day or not).
        const workoutDate = selectedDate().toLocaleDateString();
        const workoutStartTime = formatTime12(startMinutes);
        const workoutEndTime = formatTime12(startMinutes + durationMinutes);
        const key = workoutDate + " " + workoutStartTime;
        const entryMap = new Map(window.workoutLogData || []);
        entryMap.set(key, {
            workoutName: program,
            workoutDate,
            workoutStartTime,
            workoutEndTime,
            workoutIntensity: `${intensity}`,
            workoutSystemicFatigue: "",
            workoutExercises,
            workoutUnit: unit,
        });
        await window.LoggerDB.saveWorkoutLog(Array.from(entryMap));
        // Soreness decays from the workout's actual end time; old backdated
        // entries are skipped inside applyWorkoutToMuscleSoreness itself.
        const endedAt = selectedDate();
        endedAt.setHours(0, startMinutes + durationMinutes, 0, 0);
        await applyWorkoutToMuscleSoreness(workoutExercises, endedAt.getTime());

        closeDialog();
        document.location.reload();
    });

    document.body.append(dialog);
    dialog.showModal();
}

function showorhideElem(el,value){
    console.log(el)
    el.style.display = value;
}

function createCalendar(d){
    const _date = new Date(d);
    const label = document.createElement("label");
    label.textContent = months[_date.getMonth()] ;
    calendarElem.firstElementChild.firstElementChild.after(label);
    const calendarBody = document.createElement("div");
    calendarBody.className = "calendar-body"
    const dateBody = document.createElement("span");
    dateBody.className = "date-body"
    const frag = document.createDocumentFragment();
    let len = _date.getMonth()+1 === new Date(new Date(_date).getTime()+(31-new Date(_date).getDate())*24*60*60*1000).getMonth()+1 ? 31 : 30;
    let n = (new Date(`${_date.getMonth()+1}/01/${_date.getFullYear()}`).getDay());
    const workoutDates = monthlyWorkoutDates(); 
    for (i=1;i<=len;i++){
        // debugger
        let clone = dateBody.cloneNode(true);
        n = n > 6 ? 0 : n;
        clone.textContent = `${dayNames[n++]}\n${i}`
        workoutDates.includes(i)? clone.style.backgroundColor = "grey" : "";
        frag.append(clone);
    }
    calendarBody.append(frag);
    calendarElem.firstElementChild.after(calendarBody);
}

function scrollMonth(e){
    const d = new Date(date);
    let monthnum = months.findIndex(m => m===e.target.parentElement.children[1].textContent)+1;
    if(e.target.textContent === "<<"){
        monthnum -= 1;
    }
    else if(e.target.textContent === ">>"){
        monthnum += 1;
    }
    e.target.parentElement.children[1].remove();
    e.target.parentElement.parentElement.lastElementChild.remove();
    createCalendar(`${monthnum}/${d.getDate()}/${d.getFullYear()}`);
}

function monthlyWorkoutDates(){
    let monthnum = months.findIndex(m => m===calendarElem.firstElementChild.children[1].textContent);
    return pastWorkoutsObject.flatMap(([k,{workoutName, ...v}])=> { 
        let d = parseWorkoutKey(k);
        return d.getMonth() === monthnum ? [d.getDate()] : [] ;
    })
}

let monthlyWorkouts = currentMonthWorkouts.length ;
let monthlyWorkoutsPrev = pastMonthWorkouts.length ;
let lowIntensityDays = currentMonthWorkouts.filter(([k,v])=> v["workoutIntensity"]<=5).length|| "-";
let lowIntensityDaysPrev =  pastMonthWorkouts.filter(([k,v])=> v["workoutIntensity"]<=5).length|| "-" ;
let restDays = findHighlight(currentMonthWorkouts,"rest")|| "-";
let restDaysPrev = findHighlight(pastMonthWorkouts,"rest")|| "-";
let deloadDays = findHighlight(currentMonthWorkouts,"deload")|| "-";
let deloadDaysPrev = findHighlight(pastMonthWorkouts,"deload")|| "-";
let rIntenisty = findHighlight("","intensity")?.[0] || "-"  ;
let rIntenistyPrev = findHighlight("","intensity")?.[1] || "-";
let hardSets = findHighlight(currentMonthWorkouts,"hardsets")?.[0] ?? "-";
let hardSetsPrev = findHighlight(pastMonthWorkouts,"hardsets")?.[1] ?? "-";
let rEfficiency = findHighlight("","efficiency")?.[0] || "-";
let rEfficiencyPrev = findHighlight("","efficiency")?.[1] || "-";
let rFatigue = findHighlight("","fatigue")?.[0] || "-";
let rFatiguePrev = findHighlight("","fatigue")?.[1] || "-";
let bestLifts = findHighlight(currentMonthWorkouts,"bestlifts")?.[0] || "-" ;
let bestLiftsPrev =  findHighlight(pastMonthWorkouts,"bestlifts")?.[1] || "-";
let worstLifts =  findHighlight(currentMonthWorkouts,"worstlifts")?.[0] || "-" ;
let worstLiftsPrev =  findHighlight(pastMonthWorkouts,"worstlifts")?.[1] || "-";
let progress =  findHighlight(currentMonthWorkouts,"progress")?.[0] || "-" ;
let progressPrev =  findHighlight(pastMonthWorkouts,"progress")?.[1] || "-";
let regression =  findHighlight(currentMonthWorkouts,"regression")?.[0] || "-" ;
let regressionPrev =  findHighlight(pastMonthWorkouts,"regression")?.[1] || "-";
let PRs =  findHighlight(currentMonthWorkouts,"prs")?.[0] ?? "-" ;
let PRsPrev =  findHighlight(pastMonthWorkouts,"prs")?.[1] ?? "-";
let redZones = "NA";
let redZonesPrev =  localStorage?.rzPrev ?? "NA" ;
let maxThree =  findHighlight(currentMonthWorkouts,"maxthree")?.[0] || "-";
let maxThreePrev =  findHighlight(pastMonthWorkouts,"maxthree")?.[1] || "-";

function enableScroll(e){
    let bool = e.target.parentElement.id.includes("monthly") ? true : false
    let monthlyHighlightArray = [["Monthly Workouts",monthlyWorkouts,monthlyWorkoutsPrev],
        ["Low Intensity Days",lowIntensityDays,lowIntensityDaysPrev],
        ["Rest Days",restDays,restDaysPrev],
        ["Deload Days",deloadDays,deloadDaysPrev],
        ["Relative Intensity",rIntenisty,rIntenistyPrev],
        ["Hard Sets",hardSets,hardSetsPrev],
        ["Relative Efficiency",rEfficiency,rEfficiencyPrev],
        ["Relative Fatigue",rFatigue,rFatiguePrev]
    ];
    let liftHighlightArray = [["Best Lifts",bestLifts,bestLiftsPrev],
        ["Worst Lifts",worstLifts,worstLiftsPrev],
        ["Progressing Lifts",progress,progressPrev],
        ["Regressing Lifts",regression,regressionPrev],
        ["PRs Hit",PRs,PRsPrev],
        ["Red Zone Hits",redZones,redZonesPrev],
        ["Max 3",maxThree,maxThreePrev]
    ]
    let l = bool ? monthlyHighlightArray.length-1 : liftHighlightArray.length-1;
    let i = bool ? monthlyScroll : liftsScroll;
    if(e.target.id.includes("right")) {
        i++ ; 
        i = i > l ? 0 : i ;
        e.target.previousElementSibling.firstElementChild.textContent = bool ? monthlyHighlightArray[i][0] : liftHighlightArray[i][0];
        e.target.previousElementSibling.lastElementChild.firstElementChild.textContent = fmtText(bool ? monthlyHighlightArray[i][1] : liftHighlightArray[i][1]);
        e.target.previousElementSibling.lastElementChild.lastElementChild.textContent = fmtText(bool ? monthlyHighlightArray[i][2] : liftHighlightArray[i][2]);
        if (!bool) e.target.previousElementSibling.lastElementChild.firstElementChild.classList.toggle("stat-number-value", i===4 || i===5);
        bool ? monthlyScroll=i : liftsScroll=i;
    }
    if(e.target.id.includes("left")) {
        i-- ; 
        i = i < 0 ? l : i ;
        e.target.nextElementSibling.firstElementChild.textContent = bool ? monthlyHighlightArray[i][0] : liftHighlightArray[i][0];
        e.target.nextElementSibling.lastElementChild.firstElementChild.textContent = fmtText(bool ? monthlyHighlightArray[i][1] : liftHighlightArray[i][1]);
        e.target.nextElementSibling.lastElementChild.lastElementChild.textContent = fmtText(bool ? monthlyHighlightArray[i][2] : liftHighlightArray[i][2]);
        if (!bool) e.target.nextElementSibling.lastElementChild.firstElementChild.classList.toggle("stat-number-value", i===4 || i===5);
        bool ? monthlyScroll=i : liftsScroll=i;
    }
}

function findHighlight(array,result){
    if (result === "hardsets"){
        // Sets at RIR 0-1 (rest-pause counted once), this month and last.
        const count = ws => ws.length ? ws.reduce((n,[k,v]) => n + workoutIntensityScore(k,v).hardSets, 0) : undefined;
        return [count(currentMonthWorkouts), count(pastMonthWorkouts)];
    }
    if (result === "intensity" || result === "efficiency" || result === "fatigue"){
        // Average workout intensity (set scores, see workoutIntensityScore), volume per
        // minute (efficiency) or average workout fatigue (fatigue) against the month before.
        // undefined when either month has no workouts, so it shows "-".
        const sum = arr => arr.reduce((a,b)=>a+b,0);
        const avg = arr => arr.length ? sum(arr)/arr.length : NaN;
        const vols = ws => dataInterface.getStat("vol",ws,arr=>arr,arr=>arr.map(e=>e[1]),sum);
        const mins = ws => ws.map(([k,v])=> (parseLocaleDateTime(v["workoutDate"],v["workoutEndTime"])-parseLocaleDateTime(v["workoutDate"],v["workoutStartTime"]))/(1000*60));
        const fatigues = ws => ws.map(([k,v]) => workoutFatigue(Object.keys(v["workoutExercises"]||{}))).filter(Number.isFinite);
        const intensities = ws => ws.map(([k,v]) => workoutIntensityScore(k,v).intensity).filter(Number.isFinite);
        const score = ws => result === "intensity" ? avg(intensities(ws)) : result === "efficiency" ? sum(vols(ws))/sum(mins(ws)) : avg(fatigues(ws));
        const ratio = (a,b) => { const r = score(a)/score(b); return a.length && b.length && Number.isFinite(r) ? fmtNum(r) : undefined; };
        return [ratio(currentMonthWorkouts,pastMonthWorkouts), ratio(pastMonthWorkouts,twoMonthsBeforeWorkouts)];
    }
    if(!array.length) return;
    if (result === "rest")
    {
        let n = parseWorkoutKey(array[0]?.[0])?.getMonth() === date.getMonth() ? date.getDate() : new Date(date - date.getDate()*24*60*60*1000).getDate() ;
        let workDates =  array.map(([k,v])=> parseWorkoutKey(k).getDate()).flat()
        let res = new Array(n).fill(0).map((e,i) => i+1);
        res = res.filter(e => !workDates.includes(e));
        return res.length;
    }
    if (result === "deload"){
        let n = parseWorkoutKey(array[0]?.[0])?.getMonth() === date.getMonth() ? date.getDate() : new Date(date - date.getDate()*24*60*60*1000).getDate() ;
        let workDates =  array.map(([k,v])=> parseWorkoutKey(k).getDate()).flat()
        let res = new Array(n).fill(0).map((e,i) => i+1);
        res = res.filter(e => !workDates.includes(e));
        let days = [];
        let temp = {};
        temp.deload = [];
        res.map((e,i,arr) => arr[i] === arr[i+1]-1).forEach((e,i) => { 
            if  (e && !temp[e]) {
                days.push(i);
                temp[e] = 1
            } 
            else if (e && temp[e]) {
                    days.push(i);
                    temp[e] += 1; 
            }
            else if (!e){
                if (temp[true] > 3) {
                    temp.deload.push(days);
                } 
                days=[];
                delete temp[true];
            }
        }) //if (days.length===0){days.push(i)} else if (e===true && days[days.length-1]===i-1){days.push(i)} else days.pop()
        return temp.deload.flat().length > 3 ? temp.deload.flat().length : 0;
    }
    if (result === "prs"){
        // Lifts whose top weight this month beats every earlier month's; a first-ever lift isn't a PR.
        // Calisthenics are left out, as in Max 3.
        const db = exerciseDB();
        const maxes = ws => Object.fromEntries(dataInterface.getStat("weight",ws,arr=>Math.max(...arr),arr=>arr,arr=>arr).flat().unique(Math.max).filter(([k]) => !db[k]?.categories?.includes("calisthenics")));
        const count = month => {
            if (!month.length) return undefined;
            const start = parseWorkoutKey(month[0][0]);
            const monthStart = new Date(start.getFullYear(), start.getMonth(), 1);
            const now = maxes(month), earlier = maxes([...dataInterface].filter(([k]) => parseWorkoutKey(k) < monthStart));
            return Object.keys(now).filter(k => k in earlier && now[k]*1 > earlier[k]*1).length;
        };
        return [count(currentMonthWorkouts), count(pastMonthWorkouts)];
    }
    if (result === "bestlifts"||result === "worstlifts" ){
        let liftLoadPairArrayPrev = dataInterface.getStat("weight",pastMonthWorkouts,arr=>Math.max(...arr),arr=>arr.map(e=>e),arr=>arr).flat().unique((a,b)=> a.toString()+" "+b.toString()).flatMap(arr => {let temp = typeof arr[1] === "string" ? arr[1].split(" ") : arr[1]; return temp.length ? [[arr[0], temp[temp.length-1]*1-temp[0]*1]] : []}) ; 
        let liftLoadPairArrayNow = dataInterface.getStat("weight",currentMonthWorkouts,arr=>Math.max(...arr),arr=>arr.map(e=>e),arr=>arr).flat().unique((a,b)=> a.toString()+" "+b.toString()).flatMap(arr => {let temp = typeof arr[1] === "string" ? arr[1].split(" ") : arr[1]; return temp.length ? [[arr[0], temp[temp.length-1]*1-temp[0]*1]] : []}) ;
        if(result === "bestlifts"){
            let top3Now = liftLoadPairArrayNow.sort((a,b)=> b[1]-a[1]).filter(([,gain])=>gain>0).slice(0,3).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n")|| "Plateau" ;
            let top2Prev = liftLoadPairArrayPrev.sort((a,b)=> b[1]-a[1]).filter(([,gain])=>gain>0).slice(0,2).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n") || "Plateau" ;
            return [top3Now,top2Prev];
        }
        if(result === "worstlifts"){
            let top3Now = liftLoadPairArrayNow.sort((a,b)=> a[1]-b[1]).slice(0,3).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n") ;
            let top2Prev = liftLoadPairArrayPrev.sort((a,b)=> a[1]-b[1]).slice(0,2).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n"); ;
            return [top3Now,top2Prev];
        }
    }
    if (result === "progress" || result === "regression"){
        let liftVolPairArrayPrev = dataInterface.getStat("vol",pastMonthWorkouts,arr=>arr,arr=>arr.map(e=>e),arr=>arr).flat().unique((a,b)=> a.toString()+" "+b.toString()).flatMap(arr => {let temp = typeof arr[1] === "string" ? arr[1].split(" ") : arr[1]; return temp.length ? [[arr[0], temp[temp.length-1]*1-temp[0]*1]] : []}) ; 
        let liftVolPairArrayNow = dataInterface.getStat("vol",currentMonthWorkouts,arr=>arr,arr=>arr.map(e=>e),arr=>arr).flat().unique((a,b)=> a.toString()+" "+b.toString()).flatMap(arr => {let temp = typeof arr[1] === "string" ? arr[1].split(" ") : arr[1]; return temp.length ? [[arr[0], temp[temp.length-1]*1-temp[0]*1]] : []}) ;
        if(result === "progress"){
            let top3Now = liftVolPairArrayNow.sort((a,b)=> b[1]-a[1]).slice(0,3).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n"); ;
            let top2Prev = liftVolPairArrayPrev.sort((a,b)=> b[1]-a[1]).slice(0,2).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n"); ;
            return [top3Now,top2Prev];
        }
        if(result === "regression"){
            let top3Now = liftVolPairArrayNow.sort((a,b)=> a[1]-b[1]).slice(0,3).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n"); ;
            let top2Prev = liftVolPairArrayPrev.sort((a,b)=> a[1]-b[1]).slice(0,2).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n"); ;
            return [top3Now,top2Prev];
        }
    }
    if(result === "maxthree"){
        // Calisthenics are left out: their logged weight is a share of bodyweight, not a load.
        const db = exerciseDB();
        const loaded = ([k]) => !db[k]?.categories?.includes("calisthenics");
        let top3PairArrayNow = dataInterface.getStat("weight",currentMonthWorkouts,arr=>Math.max(...arr),arr=>arr.map(e=>e),arr=>arr).flat().unique(Math.max).filter(loaded).sort((a,b)=> b[1]-a[1])
        let top3PairArrayPrev = dataInterface.getStat("weight",pastMonthWorkouts,arr=>Math.max(...arr),arr=>arr.map(e=>e),arr=>arr).flat().unique(Math.max).filter(loaded).sort((a,b)=> b[1]-a[1]);
        let top3Now = top3PairArrayNow.slice(0,3).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n");
        let top2Prev = top3PairArrayPrev.slice(0,2).map(arr=>arr[0].capitalizeAllFirst("_")).join("\n");
        return [top3Now,top2Prev];
    }
    
}

function calcRZ(){
    // Resets on the first visit of a new month (was only if opened on the 1st) and keeps last month's count.
    const month = `${date.getFullYear()}-${date.getMonth()+1}`;
    if (localStorage.rzMonth && localStorage.rzMonth !== month){
        localStorage.rzPrev = localStorage?.rz ? JSON.parse(localStorage.rz).length : 0;
        localStorage.rz = JSON.stringify([]);
    }
    localStorage.rzMonth = month;
    let rzArray = localStorage?.rz ? JSON.parse(localStorage?.rz) : [] ; 
    let rzObject = Object.fromEntries(rzArray);
    [...nameMap].filter(arr => arr[1] >= 100).forEach(([k,v]) => { 
        if(rzObject?.[k] < v) {
            rzArray = rzArray.map(([p,q])=>[p, p===k ? v : q])
        } 
        if(!rzObject?.[k]){
            rzArray.push([k,v])
        }
    })
    localStorage.rz =  JSON.stringify(rzArray);
    return rzArray.length;
}