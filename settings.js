const metricUnits = ["kgs","mts",];
const imperialUnits = ["lbs","''"];
const conversionArr = [2.2,[3.28084,39]]
const unitSelection = document.getElementById("unitval");
const settingsContainer = document.getElementById("settingscontainer");
const personalInfoContainer = document.getElementById("personalinfo");
const preferenceContainer = document.getElementById("preferences");
const logMeasurementsBtn =  document.getElementById("logmeasurementsbtn");
const measurementsDialog = document.getElementById("addmeasurements");
const doneBtn =  document.getElementById("donebtn");
const importBtn = document.getElementById("importdata");
const exportBtn = document.getElementById("exportdata");
const fullBackupBtn = document.getElementById("fullbackupdata");
const fullRestoreBtn = document.getElementById("fullrestoredata");
const dataManagementBtn = document.getElementById("datamanagementbtn");
const dataManagementDialog = document.getElementById("datamanagementprompt");
const generateExercise = document.getElementById("generateexercise");
const alignExercisesBtn = document.getElementById("alignexercisesbtn");
const redirectHome = document.querySelector("#header > h1");
const savedSettings = {};
// Unguarded before this: if localStorage.savedSettings existed but was
// corrupted (a partial/interrupted write, of exactly the kind everything
// tonight risked), JSON.parse threw here -- at the very TOP of the file,
// before a single listener anywhere below (redirectHome, doneBtn,
// importBtn, everything) ever got attached. That's a plausible explanation
// for "nothing on this page works, not even the logo" as one single root
// cause instead of many unrelated ones. Falls back to {} instead of
// crashing the whole script.
let settingsObject = {};
try { settingsObject = localStorage?.savedSettings ? JSON.parse(localStorage.savedSettings) : {}; }
catch (e) { console.warn("localStorage.savedSettings was corrupted, ignoring it", e); }
let importData = [];
const exportHeaders = ["workoutDate","workoutName","workoutStartTime","workoutEndTime","workoutIntensity","workoutUnit","workoutSystemicFatigue","exercise","setnum","reps","weight","rest","tut","rir"];
const partsName = ['neck', 'chest', 'shoulders', 'arms', 'forearms', 'abdomen', 'thighs', 'calves','glutes'];
const setUnits = ()=>{
    let targetElems = Array.from(settingsContainer.querySelectorAll("p:not([id='ftsymbol'])"));
    let inchesEl = personalInfoContainer.querySelector("#inchesval");
    if(unitSelection.value==="metric"){
        targetElems.forEach(el => {
            el.hidden = false
            el.textContent = el.id === "htunit" ? metricUnits[1] : metricUnits[0] ;  
            inchesEl.hidden = true;
            inchesEl.previousElementSibling.hidden = true;
        })
    }
    else if(unitSelection.value==="imperial"){
        targetElems.forEach(el => {
            el.hidden = false
            el.textContent = el.id === "htunit" ? imperialUnits[1] : imperialUnits[0] ;  
            el.id === "inchesval" ? (el.hidden = false, console.log(el.hidden)) : "" ;
            inchesEl.hidden = false;
            inchesEl.style.margin = "0 2px";
            inchesEl.previousElementSibling.hidden = false
            inchesEl.previousElementSibling.style.marginLeft = "2px";
        })
    }
    else{
        targetElems.forEach(el => {
            el.hidden = true;
            el.textContent = "" ;  
        })
    }
}

const saveSettings = () => {
    let personalDataElms = Array.from(personalInfoContainer.children);
    let preferencesElms = Array.from(preferenceContainer.children)
    try{
    // store personal information
        let heightValue = personalDataElms[5].lastElementChild.children[1].hidden ? personalDataElms[5].lastElementChild.children[0].value + " " + personalDataElms[5].lastElementChild.children[3].textContent : [...personalDataElms[5].lastElementChild.children].map((e,i) => i===0||i===2? e.value : e.textContent).join();
        savedSettings["name"] = personalDataElms[0].lastElementChild.value;
        savedSettings["email"] = personalDataElms[1].lastElementChild.value;
        savedSettings["gender"] = personalDataElms[2].lastElementChild.value;
        savedSettings["age"] = personalDataElms[3].lastElementChild.value;
        savedSettings["weight"] = personalDataElms[4].lastElementChild.children[0].value + " " + personalDataElms[4].lastElementChild.children[1].textContent;
        savedSettings["height"] = heightValue;
        // store pereferences
        savedSettings["unit"] = preferencesElms[0].lastElementChild.value;
        savedSettings["bweight"] = preferencesElms[1].lastElementChild.children[0].value + " " + preferencesElms[1].lastElementChild.children[1].textContent;
        savedSettings["dweight"] = preferencesElms[2].lastElementChild.children[0].value + " " + preferencesElms[2].lastElementChild.children[1].textContent;
        localStorage.savedSettings = JSON.stringify(savedSettings);
    }
    catch(e){
        alert("Please fill out all the fields!: ");
    }
}

const retrieveSettings = () => {
    if(!Object.keys(settingsObject).length) return;
    let personalDataElms = Array.from(personalInfoContainer.children);
    let preferencesElms = Array.from(preferenceContainer.children)
    // Any of these fields can be legitimately absent -- ensureWeightSettings()
    // (functions.js, the "complete your weight settings" popup) only ever
    // writes weight/bweight/dweight/unit, never name/email/gender/age/
    // height at all, so a user who's only ever gone through that
    // popup (never the full form here) has a genuinely partial
    // settingsObject. The old code called .split(" ") unconditionally on
    // whichever field came first -- height, for exactly that user -- and
    // crashed there, silently skipping every line after it in this
    // function (bweight/dweight never got populated either, despite
    // existing) and, since retrieveSettings() runs before a single
    // .addEventListener() call below, every listener on the page too.
    if (settingsObject["name"] !== undefined) personalDataElms[0].lastElementChild.value = settingsObject["name"];
    if (settingsObject["email"] !== undefined) personalDataElms[1].lastElementChild.value = settingsObject["email"];
    if (settingsObject["gender"] !== undefined) personalDataElms[2].lastElementChild.value = settingsObject["gender"];
    if (settingsObject["age"] !== undefined) personalDataElms[3].lastElementChild.value = settingsObject["age"];
    if (settingsObject["weight"] !== undefined){
        personalDataElms[4].lastElementChild.children[0].value = settingsObject["weight"].split(" ")[0];
        personalDataElms[4].lastElementChild.children[1].textContent = settingsObject["weight"].split(" ")[1];
    }
    if (settingsObject["height"] !== undefined){
        settingsObject["unit"] === "metric" ? personalDataElms[5].lastElementChild.children[0].value = settingsObject["height"].split(" ")[0] :
            (personalDataElms[5].lastElementChild.children[0].value = settingsObject["height"].split(",")[0], personalDataElms[5].lastElementChild.children[2].value = settingsObject["height"].split(",")[2]);
        personalDataElms[5].lastElementChild.children[3].textContent = settingsObject["unit"] === "metric" ? settingsObject["height"].split(" ")[1] : settingsObject["height"].split(",")[3];
    }
    if (settingsObject["unit"] !== undefined) preferencesElms[0].lastElementChild.value = settingsObject["unit"];
    if (settingsObject["bweight"] !== undefined){
        preferencesElms[1].lastElementChild.children[0].value = settingsObject["bweight"].split(" ")[0];
        preferencesElms[1].lastElementChild.children[1].textContent = settingsObject["bweight"].split(" ")[1];
    }
    if (settingsObject["dweight"] !== undefined){
        preferencesElms[2].lastElementChild.children[0].value = settingsObject["dweight"].split(" ")[0];
        preferencesElms[2].lastElementChild.children[1].textContent = settingsObject["dweight"].split(" ")[1];
    }
    setUnits();
}

const recalibrate = (e) => {
    let unit = e.target.value;
    if(!Object.keys(settingsObject).length) return;
    // Same reasoning as retrieveSettings above -- weight/bweight/dweight/
    // height can each be legitimately absent, so convert whichever ARE
    // present instead of crashing on the first missing one.
    if (unit === "imperial" && settingsObject.unit !== unit){
        settingsObject["unit"] = unit;
        if (settingsObject["weight"] !== undefined) settingsObject["weight"] = (settingsObject["weight"].split(" ")[0]*2.2).toFixed(1) + " " + "lbs";
        if (settingsObject["bweight"] !== undefined) settingsObject["bweight"] = (settingsObject["bweight"].split(" ")[0]*2.2).toFixed(1) + " " + "lbs";
        if (settingsObject["dweight"] !== undefined) settingsObject["dweight"] = (settingsObject["dweight"].split(" ")[0]*2.2).toFixed(1) + " " + "lbs";
        if (settingsObject["height"] !== undefined){
            let ht = settingsObject["height"].split(" ")[0]*3.28084;
            let inches = ht - Math.floor(ht);
            settingsObject["height"] =  Math.floor(ht)+","+"'"+","+(inches*12).toFixed(1)+","+"''";
        }
    }
    else if (unit === "metric" && settingsObject.unit !== unit){
        settingsObject["unit"] = unit;
        if (settingsObject["weight"] !== undefined) settingsObject["weight"] = (settingsObject["weight"].split(" ")[0]/2.2).toFixed(1) + " " + "kgs";
        if (settingsObject["bweight"] !== undefined) settingsObject["bweight"] = (settingsObject["bweight"].split(" ")[0]/2.2).toFixed(1) + " " + "kgs";
        if (settingsObject["dweight"] !== undefined) settingsObject["dweight"] = (settingsObject["dweight"].split(" ")[0]/2.2).toFixed(1) + " " + "kgs";
        if (settingsObject["height"] !== undefined){
            let ht = ((parseFloat(settingsObject["height"].split(",")[0])+parseFloat(settingsObject["height"].split(",")[2]/12))/3.28084).toFixed(2);
            settingsObject["height"] =  ht+' '+"mts";
        }
    }
    else {return}
    localStorage.savedSettings = JSON.stringify(settingsObject);
    retrieveSettings();
}

const readFile = (file) => { 
    let fileReader = new FileReader();
    fileReader.onload = async ()=>{
        const decoder = new TextDecoder()
        const contents = new Int8Array(fileReader.result);
        // jsonToCSV's own output uses \r\n, but a hardcoded split on exactly
        // that sequence silently produced zero rows (not an error -- just
        // nothing imported) for any file using plain \n line endings, which
        // is exactly what a CSV edited/saved outside Windows, or normalized
        // by git, ends up with. Splitting on either handles both.
        const result = decoder.decode(contents).split(/\r\n|\n/).filter(f => f).map(e => e.replaceAll(/[\"]/g,"").split(","))
        // Every other workout key/workoutDate is toLocaleDateString() output,
        // and parseLocaleDate reads them back in THIS device's day/month
        // order. The CSV's own dates were stored verbatim, so a month/day
        // file imported on a day/month device sorted and displayed as the
        // wrong dates (6/15/2026 -> "month 15" -> March 2027). Converted to
        // the device's format here instead, so imported keys look exactly
        // like logged ones.
        const csvDateOrder = detectCsvDateOrder(result.slice(1).map(r => r[0]));
        result.slice(1).forEach(r => r[0] = csvDateToLocale(r[0], csvDateOrder));
        const keys = result.map(ar => ar[0]+ " " +ar[2]).flatMap((el,i,arr) => i===0? [] : arr[i-1]!==arr[i] ? arr[i] : []);
        // key is "date time meridiem" (e.g. "8/24/2026 06:00:00 AM") -- the
        // time itself already contains a space before AM/PM, so splitting on
        // every space and destructuring the first two tokens was silently
        // dropping the meridiem from tm. That made f.includes(tm) never match
        // any row (the row's own time field always includes AM/PM), so every
        // import silently produced zero rows. Splitting on just the first
        // space keeps "06:00:00 AM" whole.
        // Exact date/start-time column match -- f.includes(dt) on the whole
        // row also matched "11/6/2026" rows when looking for "1/6/2026".
        const keyValPair = keys.map(key => {let sp = key.indexOf(" "); let dt = key.slice(0,sp); let tm = key.slice(sp+1); return [key,result.filter(f => f[0]===dt&&f[2]===tm)]});
        const exercises = keys.map(key => {let sp = key.indexOf(" "); let dt = key.slice(0,sp); let tm = key.slice(sp+1); let res = []; result.filter(f => f[0]===dt&&f[2]===tm).map(e => res.includes(e[7])?"":res.push(e[7])); return res})
        const exerciseDBLocal = exerciseDB();
        const targets = exercises.map(aoa => {let res = {}; aoa.forEach(exer => res[exer] = exerciseDBLocal[exer]["movers"]); return res});
        const exerciseDetails = keyValPair.map(([k,v],i) => {
            let obj={}; 
            v.forEach((arr) =>{
                let j = arr[8];
                let namedValArr = arr.slice(8).map((e,n)=> [result[0].slice(8)[n]+j,e]);
                if(exercises[i].includes(arr[7]) && !obj?.[arr[7]]){obj[arr[7]] = [["targets",targets[i][arr[7]]]].concat(namedValArr)} else {obj[arr[7]] = [...obj[arr[7]],...namedValArr]}}); return obj}) 
        const commonHeaders = result[0].slice(0,7);
        importData = exerciseDetails;
        run()
        let workoutLog = keyValPair.map(([k,v],i) =>  [k,{[commonHeaders[1]]: v[0][1],[commonHeaders[0]]: v[0][0],[commonHeaders[2]]: v[0][2],[commonHeaders[3]]: v[0][3],[commonHeaders[4]]: v[0][4],[commonHeaders[5]]: v[0][5],[commonHeaders[6]]: v[0][6],"workoutExercises": importData[i]}]);
        // Unset on a first-ever import (no workout has been logged or
        // imported before) -- matches the "[]" fallback logworkout.js
        // already uses in workoutObject() for the same situation.
        let existingWorkoutLog = window.workoutLogData||[];
        let existingEntryKeys = existingWorkoutLog.map(arr=>arr[0]);
        let newEntries = workoutLog.filter(([k,v]) => !existingEntryKeys.includes(k))
        workoutLog = existingWorkoutLog.concat(newEntries).sort(([k1,v1],[k2,v2])=>parseWorkoutKey(k1)-parseWorkoutKey(k2));
        await window.LoggerDB.saveWorkoutLog(workoutLog);
    } 
    fileReader.readAsArrayBuffer(file[0]); 
}

// Day/month order of a CSV's date column, from the file itself: any first
// number above 12 means day-first, any second number above 12 means
// month-first. A file where every date is ambiguous (all days <= 12) falls
// back to the device's own order -- same assumption parseLocaleDate makes.
function detectCsvDateOrder(dateStrs){
    for (const str of dateStrs){
        const [a, b] = String(str).split(/\D+/).filter(n => n).map(Number);
        if (a > 12) return ["day","month","year"];
        if (b > 12) return ["month","day","year"];
    }
    return DATE_PART_ORDER;
}
function csvDateToLocale(str, order){
    const nums = String(str).split(/\D+/).filter(n => n).map(Number);
    const parts = Object.fromEntries(order.map((type,i) => [type, nums[i]]));
    const d = new Date(parts.year, parts.month-1, parts.day);
    return isNaN(d) ? str : d.toLocaleDateString();
}

const handleImport = (e) => {
    e.preventDefault();
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".csv"
    file.click();
    file.addEventListener("change", ()=>{readFile(file.files);} ) ;   
}

const handleExport = (e) => {
    e.preventDefault();
    let csvDataStream = jsonToCSV();
    var blob = new Blob([csvDataStream], { type: 'text/csv;charset=utf-8;'});
    let link = document.createElement("a");
    let url = URL.createObjectURL(blob);
    link.setAttribute("href", url);
    link.setAttribute('download', "export.csv");
    link.click();
}

// handleFullBackup now lives in functions.js (shared with index.html's
// footer link, since it has no dependency on any settings.html-specific
// DOM element) -- this page just wires its own button to that same
// function, same as before.

// Fully REPLACES current data with whatever's in the chosen backup file --
// confirmed explicitly before anything is written, since this is
// destructive to whatever's currently stored (unlike the workout-only CSV
// import below, which merges/appends new rows instead of replacing).
const handleFullRestore = (e) => {
    e.preventDefault();
    const file = document.createElement("input");
    file.type = "file";
    file.accept = ".json";
    file.click();
    file.addEventListener("change", async () => {
        if (!file.files[0]) return;
        let backup;
        try { backup = JSON.parse(await file.files[0].text()); }
        catch (err) { alert("That file isn't valid JSON -- nothing was restored."); return; }
        if (!confirm("This replaces ALL current app data (workouts, templates, soreness, custom exercises, settings, measurements, profile images) with what's in this backup file. This cannot be undone. Continue?")) return;
        if (backup.workoutLogData) await window.LoggerDB.saveWorkoutLog(backup.workoutLogData);
        if (backup.templatesData) await window.LoggerDB.saveTemplates(backup.templatesData);
        if (backup.muscleSorenessData) await window.LoggerDB.saveMuscleSoreness(backup.muscleSorenessData);
        if (backup.customExercisesData) await window.LoggerDB.saveCustomExercises(backup.customExercisesData);
        if (backup.savedSettings) localStorage.savedSettings = JSON.stringify(backup.savedSettings);
        // Version 2+ only -- a version 1 file never had these, so it leaves
        // the device's current measurements/images/AI config untouched
        // rather than wiping them.
        if (backup.localData){
            // Full replace: a key absent from the backup (e.g. no back head
            // image at backup time) is removed, not left over from before.
            BACKUP_LOCAL_KEYS.forEach(k => {
                if (backup.localData[k] !== undefined) localStorage[k] = backup.localData[k];
                else delete localStorage[k];
            });
        }
        if (backup.aiConfig){
            // The backup never carries an apiKey (see handleFullBackup) --
            // keep this device's own key, if it has one.
            const {apiKey} = JSON.parse(localStorage.aiConfig || "{}");
            localStorage.aiConfig = JSON.stringify(apiKey ? {...backup.aiConfig, apiKey} : backup.aiConfig);
        }
        alert("Restore complete. Reloading...");
        location.reload();
    });
}

const openMeasurementsDialog = (e) => {
    e.preventDefault();
    measurementsDialog.show();
    if (measurementsDialog.childElementCount > 1) {
        let values = JSON.parse(localStorage.measuredValues||"{}")
        return
    };
    let tableRows = "";
    for (let i=0; i<partsName.length; i++){
        let htmlFrag = `<tr><td>${partsName[i]}</td><td><input id=${partsName[i]} type=number></td><td><select id = ${partsName[i]}unit ><option value="in">inc</option><option value="cms">cms</option></select></td></tr>`
        tableRows += htmlFrag;
    }
    measurementsDialog.firstElementChild.firstElementChild.insertAdjacentHTML("beforeend",tableRows);
    const savebtn = document.createElement("button");
    const closebtn = document.createElement("button");
    const frag = document.createElement("span");
    savebtn.textContent = "Save";
    closebtn.textContent = "Close";
    savebtn.addEventListener("click", recordMeasurements);
    closebtn.addEventListener("click", closeDialog);
    frag.append(savebtn,closebtn);
    measurementsDialog.append(frag);
}

// Import/Export/Backup/Restore used to sit inline on the main page --
// consolidated into this one popup instead, reached through a single
// "Reset & Backup" trigger. pinToVisualViewport (functions.js) since this
// dialog contains no inputs of its own, but keeping it consistent with
// every other dialog added tonight costs nothing and protects against the
// same keyboard/viewport bug if it's ever reached right after a field was
// being edited elsewhere.
function openDataManagementDialog(e){
  e.preventDefault();
  dataManagementDialog.showModal();
//   pinToVisualViewport(dataManagementDialog, 0.04);
}
dataManagementDialog.querySelector(".modal-close").addEventListener("click", () => dataManagementDialog.close());

// Recalculate Soreness: rebuilds the stored muscle soreness by replaying
// logged workouts from the chosen start (functions.js's
// rebuildMuscleSorenessFromLog). The range options stay hidden until tapped.
const recalcSection = document.getElementById("recalcsoreness");
const recalcRange = document.getElementById("recalcrange");
const recalcFrom = document.getElementById("recalcfrom");
document.getElementById("recalcsorenessbtn").addEventListener("click", () => { recalcSection.hidden = !recalcSection.hidden; });
recalcRange.addEventListener("change", () => { recalcFrom.hidden = recalcRange.value !== "custom"; });
document.getElementById("recalcrun").addEventListener("click", async () => {
  const now = Date.now();
  let fromMs = -Infinity;
  if (recalcRange.value === "month") fromMs = now - 30 * 24 * 3600000;
  if (recalcRange.value === "custom"){
    if (!recalcFrom.value){ alert("Pick a start date first."); return; }
    const [y, m, d] = recalcFrom.value.split("-").map(Number);
    fromMs = new Date(y, m - 1, d).getTime(); // local midnight, not UTC
  }
  const replayed = await rebuildMuscleSorenessFromLog(fromMs, now);
  alert(replayed ? `Soreness recalculated from ${replayed} workout${replayed === 1 ? "" : "s"}.` : "No workouts in that range -- nothing to recalculate.");
});

// Update App: installs a newer version right away if there is one, otherwise
// re-downloads this version's files (sw.js's REFRESH_FILES), then reloads.
// Workout data lives in IndexedDB/localStorage, which this never touches.
const updateAppBtn = document.getElementById("updateappbtn");
updateAppBtn.addEventListener("click", async () => {
  const reg = await navigator.serviceWorker?.getRegistration();
  if (!reg || !navigator.serviceWorker.controller){ location.reload(); return; }
  updateAppBtn.disabled = true;
  updateAppBtn.textContent = "Updating…";
  const fail = () => {
    alert("Couldn't update -- check your connection and try again.");
    updateAppBtn.disabled = false;
    updateAppBtn.textContent = "Update App";
  };
  try { await reg.update(); } catch { return fail(); }
  const incoming = reg.waiting || reg.installing;
  if (incoming){
    // A newer version: once installed, take over (functions.js reloads on controllerchange).
    const takeOver = () => incoming.postMessage("SKIP_WAITING");
    if (incoming.state === "installed") return takeOver();
    incoming.addEventListener("statechange", () => {
      if (incoming.state === "installed") takeOver();
      if (incoming.state === "redundant") fail();
    });
    return;
  }
  const channel = new MessageChannel();
  channel.port1.onmessage = (e) => e.data === "done" ? location.reload() : fail();
  navigator.serviceWorker.controller.postMessage("REFRESH_FILES", [channel.port2]);
});

// --- AI-generated exercises ------------------------------------------
// ensureAIConfig/generateExercisesWithAI (functions.js) do the actual
// config-collection and network call; this just drives the two-step UI
// (names+hint -> preview list) and merges whichever results the user
// checks once they hit Save, never before. One call generates every name
// typed in at once, one per line, instead of one API call per exercise.
async function handleGenerateExercise(){
  if (!(await ensureAIConfig())) return;
  showGenerateExerciseDialog();
}

// Shows/hides #alignexercisesbtn based on whether any custom exercise is
// stamped with an older schema version than current (or never stamped at
// all -- generated before this versioning existed). Called once at load
// and again after every alignment attempt, so the button disappears the
// moment everything's actually caught up instead of needing a page reload.
function updateAlignButtonVisibility(){
  alignExercisesBtn.hidden = getStaleCustomExercises().length === 0;
}
updateAlignButtonVisibility();

// One AI call for the WHOLE stale batch, not one per exercise or one per
// field -- the button itself only shows up when there's something to do,
// so clicking it always means "there's at least one". Never silently
// swallows a partial failure: the count of what actually got aligned vs
// what's still stale is always reported, with each remaining exercise's
// own reason, so the user knows it'll need either a retry or manual
// attention rather than assuming a single "done" meant everything worked.
async function handleAlignExercises(){
  const staleCount = getStaleCustomExercises().length;
  if (!staleCount) return; // button's visibility already guards this; defensive only
  if (!confirm(`Align ${staleCount} custom exercise${staleCount===1?"":"s"} with the latest exercise schema? This uses one AI request.`)) return;
  if (!(await ensureAIConfig())) return;
  alignExercisesBtn.disabled = true;
  const originalLabel = alignExercisesBtn.textContent;
  alignExercisesBtn.textContent = "Aligning...";
  try {
    const { aligned, remaining, failures } = await alignCustomExercisesWithAI();
    let message = `${aligned} of ${aligned + remaining} aligned.`;
    if (remaining) message += `\n\n${remaining} still need attention:\n${failures.join("\n")}`;
    alert(message);
  } catch (e) {
    alert(`Alignment failed: ${e.message}`);
  }
  alignExercisesBtn.disabled = false;
  alignExercisesBtn.textContent = originalLabel;
  updateAlignButtonVisibility();
}

function showGenerateExerciseDialog(){
  if (document.getElementById("generateexerciseprompt")) return;
  const dialog = document.createElement("dialog");
  dialog.id = "generateexerciseprompt";
  const closeBtn = document.createElement("span");
  closeBtn.className = "modal-close";
  closeBtn.textContent = "❌";
  const title = document.createElement("p");
  title.textContent = "Generate new exercises";

  const nameLabel = document.createElement("label");
  nameLabel.textContent = "Exercise names (one per line or comma separated)";
  const nameInput = document.createElement("textarea");
  nameInput.rows = 4;
  nameInput.placeholder = "Cable Y-Raise\nReverse Nordic Curl\nLandmine Meadows Row";
  nameLabel.append(nameInput);

  const hintLabel = document.createElement("label");
  hintLabel.textContent = "Hint (optional, applies to all of them)";
  const hintInput = document.createElement("input");
  hintInput.type = "text";
  hintInput.placeholder = "e.g. shoulder isolation, cable machine";
  hintLabel.append(hintInput);

  const statusEl = document.createElement("p");
  statusEl.className = "ai-status";
  const generateBtn = document.createElement("button");
  generateBtn.type = "button";
  generateBtn.textContent = "Generate";

  dialog.append(closeBtn, title, nameLabel, hintLabel, statusEl, generateBtn);

  closeBtn.addEventListener("click", () => { dialog.close(); dialog.remove(); });
  generateBtn.addEventListener("click", async () => {
    const names = nameInput.value.split(/[\n,]/).map(n => n.trim()).filter(Boolean);
    if (!names.length) { statusEl.textContent = "Enter at least one exercise name first."; return; }
    generateBtn.disabled = true;
    statusEl.textContent = names.length > 1 ? `Generating ${names.length} exercises...` : "Generating...";
    try {
      const { results, failures } = await generateExercisesWithAI(names, hintInput.value.trim());
      dialog.close();
      dialog.remove();
      showExercisePreviewDialog(results, failures);
    } catch (e) {
      statusEl.textContent = e.message;
      generateBtn.disabled = false;
    }
  });

  document.body.append(dialog);
  dialog.showModal();
//   pinToVisualViewport(dialog, 0.04);
}

// `results` is an array of {key, exercise} -- always plural, even for a
// single generated exercise, so there's one preview/save path regardless
// of how many were requested. Each gets its own checkbox (checked by
// default) so a batch with one bad entry doesn't force discarding the rest.
function showExercisePreviewDialog(results, failures = []){
  const dialog = document.createElement("dialog");
  dialog.id = "exercisepreviewprompt";
  const closeBtn = document.createElement("span");
  closeBtn.className = "modal-close";
  closeBtn.textContent = "❌";
  const title = document.createElement("p");
  title.textContent = results.length > 1 ? `${results.length} exercises generated` : results[0].exercise.name;

  const failNote = document.createElement("p");
  failNote.className = "ai-preview-failures";
  failNote.textContent = failures.join("\n");
  failNote.hidden = !failures.length;

  const list = document.createElement("div");
  list.className = "ai-preview-list";
  const checkboxes = results.map(({ key, exercise }) => {
    const card = document.createElement("div");
    card.className = "ai-preview-card";
    const header = document.createElement("label");
    header.className = "ai-preview-card-header";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = true;
    const name = document.createElement("b");
    name.textContent = exercise.name;
    header.append(checkbox, name);
    const details = document.createElement("div");
    details.className = "ai-preview-details";
    [
      ["Bodypart", exercise.bodypart],
      ["Movers", exercise.movers.join(", ")],
      ["Type", exercise.type],
      ["Equipment", exercise.equipment.join(", ")],
      ["Description", exercise.description],
    ].forEach(([label, val]) => {
      const row = document.createElement("p");
      row.innerHTML = `<b>${label}:</b> ${val}`;
      details.append(row);
    });
    card.append(header, details);
    list.append(card);
    checkbox.addEventListener("change", () => { card.classList.toggle("ai-preview-card-off", !checkbox.checked); updateSave(); });
    return { key, exercise, checkbox };
  });

  const btnRow = document.createElement("div");
  btnRow.className = "ai-preview-buttons";
  const discardBtn = document.createElement("button");
  discardBtn.type = "button";
  discardBtn.textContent = "Discard";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  // Shows how many will be saved and is disabled at zero, so Save can never silently save nothing.
  function updateSave(){
    const n = checkboxes.filter(c => c.checkbox.checked).length;
    saveBtn.textContent = `Save (${n})`;
    saveBtn.disabled = n === 0;
  }
  updateSave();
  btnRow.append(discardBtn, saveBtn);

  dialog.append(closeBtn, title, failNote, list, btnRow);

  const cleanup = () => { dialog.close(); dialog.remove(); };
  closeBtn.addEventListener("click", cleanup);
  discardBtn.addEventListener("click", cleanup);
  saveBtn.addEventListener("click", async () => {
    const selected = checkboxes.filter(c => c.checkbox.checked);
    if (!selected.length) { cleanup(); return; }
    const merged = { ...(window.customExercisesData||{}) };
    selected.forEach(({ key, exercise }) => { merged[key] = exercise; });
    await window.LoggerDB.saveCustomExercises(merged);
    cleanup();
    const names = selected.map(s => `"${s.exercise.name}"`).join(", ");
    alert(`${names} added -- find ${selected.length > 1 ? "them" : "it"} next time you add exercises to a workout.`);
  });

  document.body.append(dialog);
  dialog.showModal();
//   pinToVisualViewport(dialog, 0.04);
}

setUnits();
retrieveSettings()

//redirect to home page
redirectHome.addEventListener("click" , home);

unitSelection.addEventListener("change",recalibrate);
doneBtn.addEventListener("click",saveSettings);
importBtn.addEventListener("click",handleImport)
exportBtn.addEventListener("click",handleExport)
fullBackupBtn.addEventListener("click", handleFullBackup)
fullRestoreBtn.addEventListener("click", handleFullRestore)
logMeasurementsBtn.addEventListener("click", openMeasurementsDialog)
dataManagementBtn.addEventListener("click", openDataManagementDialog)
generateExercise.addEventListener("click", handleGenerateExercise)
alignExercisesBtn.addEventListener("click", handleAlignExercises)

function home() {
  document.location = "./index.html";
  redirectHome.removeEventListener("click", home);
}

function run(){
    importData.forEach((dataEl,i) => {
    let values = Object.values(dataEl);
    values.forEach((value,j) => {
        const statsExport = getStats(value,["setnum","reps","weight","rir","rest","tut"]);
        const {totalSets, totalReps, totalWeight, totalVol, avgRIR, avgRest, avgTUT} = statsExport;
        if (totalReps==="error" || totalWeight==="error" || avgRest==="error" ){alert("Incorrect or incomplete data. Please enter correct information to proceed."); proceed=false; return}
        value.push(["setCount", totalSets],["repCount", totalReps],["load", totalWeight], ["vol", totalVol], ["meanRIR", avgRIR], ["meanRest", avgRest], ["MeanTUT", avgTUT] ) ;
        // importData[i][Object.keys(dataEl)[j]] = values.flat();
    })
    })
    return importData;
}  

function calculateField(AoA,filter,mainF,transform){
  const input = AoA.filter(([k,v])=> k.includes(filter));
  return function(op,...args){return mainF.call(this,transform.call(this,input,...args),op)}; 
 }

function getStats(array,exports){
    return {
      totalSets: calculateField(array,exports[0],val=>val,arr=>arr.length)(),
      totalReps: calculateField(array,exports[1],reducer,getValuesfromInputs)(),
      totalWeight: calculateField(array,exports[2],reducer,getValuesfromInputs)(),
      totalVol: calculateField([],"",getVolume, () => (arr) => arr.reduce(([k1,v1],[k2,v2])=>["",v1+v2])[1])(array.filter(([k,v])=> k.includes(exports[2])))(array.filter(([k,v])=> k.includes(exports[1]))),
      avgRIR: calculateField(array,exports[3],reducer,getValuesfromInputs)("average"),
      avgRest: calculateField(array,exports[4],reducer,getValuesfromInputs)("average"),
      avgTUT: calculateField(array,exports[5],reducer,getValuesfromInputs)("average"),
    };
}

function getValuesfromInputs(arr){
  arr = arr.map(([a,b]) => b==="-" ? [a,"0"] : [a,b]).flatMap(([a,b]) => {
    b = testRegExp((regx,text) => text.match(regx)[0],/^\d+.?\d+(?=\w)/g,{falseVal:b})(b||0) 
    return [parseFloat(b)]
  })
  return arr;
}

function reducer(arr,operation=""){
  if (arr.some(e => !/^\d/.test(e) )) {return "error"};
  if (operation === "average") return arr.reduce((a,b)=>(a+b))/arr.length;
  else return arr.reduce((a,b)=>a+b);
}

function getVolume(f,outerarr){
    return function(innerarr){
        let args = [];
        for (let i=0; i<outerarr.length;i++){
            args.push(["v", outerarr[i][1]*innerarr[i][1]]);
        }
        return f.call(this,args);
    }
}

function testRegExp(f,input,options = {falseVal: "",flags: ""}){
    let testExp = typeof input === "object" ? input : new RegExp(input,options.flags);
    return  function(testValue){
        return testExp.test(testValue) ?  f.call(this, testExp, testValue) : options.falseVal;
    } 
}

function jsonToCSV(){
    let exerCon = {};
    let fileCon = {};
    let res = [];
    (window.workoutLogData||[]).forEach(([k,{workoutExercises,...o}]) => {
        let outemp = [];
        Object.entries(workoutExercises).forEach(([n,arr])=> {
        let temp = [];
        let fArr = arr.filter(([q,r]) => exportHeaders.slice(8).includes(q.slice(0,-1)));
        let ln = fArr.length;
        let i = 0 ;
        while(ln>0){
            let tArr = [n];
            exportHeaders.slice(8).forEach((e,j) => tArr.push(fArr[j][1]))
            ln-=6;
            temp.push(tArr)
        }
        outemp.push(temp)
        }) 
        exerCon[k] = outemp;
    });
    // The semicolon above is load-bearing: without it, ASI doesn't split
    // this from the next statement (which also starts with "(") -- JS
    // instead parses them as one chained call, (thing).forEach(...)(more
    // stuff).forEach(...), silently trying to invoke the first forEach's
    // return value (undefined) as a function. That's what was actually
    // throwing "...forEach(...) is not a function" on every export.
    (window.workoutLogData||[]).forEach(([k,o])=> {
        let temp=[]; 
        Object.entries(o).forEach(([a,b])=> {
            let i = exportHeaders.findIndex(e => e.includes(a));
            temp[i] = b;
        }); 
        fileCon[k] = temp
    })

    Object.entries(fileCon).forEach(([k,v])=> Object.entries(exerCon).forEach(([q,aoa])=> {
        if (k===q) {
            aoa.forEach(ar => ar.forEach(a => res.push([...v,...a])))
        }
    })
    )
    res.unshift(exportHeaders)
    return res.map(ar => ar.join(",")).join("\r\n");
}

// Alter item (targets in this case)

function alterSavedParam(param,savedName){
    (window.workoutLogData||[]).map(([k,{workoutExercises,...o}]) => {
        workoutExercises = Object.fromEntries(Object.entries(workoutExercises).map(([n,arr])=> [n,arr.map(([q,r]) => {
            if (q.includes(savedName)){
             return [q, exerciseDB()[n][param]]
            } else return [q,r]
        })]))
    return [k,{workoutExercises,...o}]
    })
}

function recordMeasurements(){
    let inputs = measurementsDialog.querySelectorAll("#measurementstable input");
    let units = measurementsDialog.querySelectorAll("#measurementstable select");
    let today = new Date().toLocaleDateString();
    let measuredValues = {}
    measuredValues[today] = {};
    for (let i=0; i<inputs.length; i++){
        measuredValues[today][inputs[i].id] = inputs[i].value + " " + units[i].value; 
    }
    localStorage.measuredValues = JSON.stringify(measuredValues);
}

function closeDialog(){
    measurementsDialog.close();
}