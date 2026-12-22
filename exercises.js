
// Was document.getElementById("exercisesJS") -- functions.js now injects
// this script dynamically (see PAGE_SCRIPTS there) with no fixed id.
const indexScript = document.currentScript;
const script = document.createElement("script");
let exercises;
let exercisesDBpage = script.cloneNode(true);
indexScript.before(exercisesDBpage);
exercisesDBpage.src = "exercisesDB.js";

const switchListsDisp = (num=0) => {
  exerciseList.style.display = num === 0 ? "grid" : "none"
  suggestionsContainer.style.display = num < 2 ? "none" : "block";
  exerciseDetails.style.display = num < 2 ? "none" : "block" ;
  closeDetails.textContent = num === 1 ? "Add" : "Close"
  // Was display:none at num===0 (just browsing the list, nothing selected
  // yet) -- close()'s own fallback branch already does the right thing
  // there (navigates back to index.html), so this was only ever a
  // visibility bug, not a functionality one. Hiding it left the footer
  // with nothing visible in it at all on first load, collapsing to a
  // near-invisible sliver instead of the normal-looking bar every other
  // page always shows. Always "flex" now (not the old "flex"/"block" split
  // either) so it renders as the same chip .footer-row > a styles every
  // other footer link as, in every state, not just num===1.
  closeDetails.style.display = "flex";
  selectionListDisplay.style.display = num===0 ? "none" : num === 1 ? "block" : "none" ;
  saveExercises.style.display = num===0 ? "none" : num === 1 ? "flex" : "none" ;
  if (num < 2) showExerciseVideo("");
}

// A file plays in <video>, a YouTube link in an embed, no link shows a placeholder.
// Always stops whatever was playing first.
function showExerciseVideo(link = ""){
  const video = document.getElementById("media");
  const yt = document.getElementById("mediayoutube");
  const none = document.getElementById("medianone");
  const ytId = link.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)?.[1];
  video.pause();
  video.removeAttribute("src");
  yt.removeAttribute("src");
  if (ytId) yt.src = `https://www.youtube.com/embed/${ytId}?playsinline=1`;
  else if (link) video.src = link;
  video.load();
  video.style.display = link && !ytId ? "" : "none";
  yt.style.display = ytId ? "" : "none";
  none.style.display = link ? "none" : "";
}
// A file that fails to load shows the placeholder instead of dead controls.
document.getElementById("media").addEventListener("error", (e) => {
  if (!e.target.getAttribute("src")) return;
  e.target.style.display = "none";
  document.getElementById("medianone").style.display = "";
});

// Creating custom element to choose workout program while displaying additional details.
   
class CustomOptionElement extends CustomHTMLElement{
    constructor(){
        super();
        this.option.ontouchleave = (event) => optionEvent(event,"touchleave"); 
        this.option.onclick = (event) => optionEvent(event,"click");
        this.slotElem.ontouchleave = (event) => slotEvent(event,"touchleave"); 
        this.slotElem.onclick = (event) => slotEvent(event,"click");
        
        function optionEvent(event,type){
        // Add a property in the exercise DB to count the number of lifetime clicks on each exercise by user to sort bt most frequently done exercises..
        //counter increment logic to be implemented here and sorting to be done in loadOptions function. 
        event.target.classList.toggle("indent");
        event.target.classList.value.includes("indent") ? 
            (!CustomOptionElement.selectedOptionArr.includes(event.target.textContent) ? CustomOptionElement.selectedOptionArr.push(event.target.textContent) : "" ) : 
            CustomOptionElement.selectedOptionArr = CustomOptionElement.selectedOptionArr.filter(el => el !== event.target.textContent);
        event.target.removeEventListener(type, (event,type) => optionEvent(event,type));
        };
        
        function slotEvent(event,type){
        event.stopPropagation();
        let id = event.target.alt || event.target.id ;
        id = id.replaceAll(/[ ]|(?<!\d)-/g,"_").replaceAll(/[^-\w]/g,"").toLowerCase();
        const details = exerciseDB()[id];
        const {name,desc,video,categories,targets,equipment,ratings,tags} = {name: details.name, desc: details.description, video: details.media.videolinks || details.media.imagelinks || "./media/images/default-img.png" , categories:details.categories, targets : details.movers, equipment: details.equipment, ratings : [details.effectiveness, details.technicality, details.fatigue], tags: details.categories};
        switchListsDisp(2);
        closeDetails.textContent = "Close";
        legend.textContent = name;
        showExerciseVideo(details.media.videolinks);
        exerciseDetails.children["description"].textContent = desc;
        exerciseDetails.children["ratings"].children[0].style.background =  linearGradient(ratings[0]);
        exerciseDetails.children["ratings"].children[1].style.background =  linearGradient(ratings[1]);
        exerciseDetails.children["ratings"].children[2].style.background =  linearGradient(ratings[2]);
        exerciseDetails.children["otherinfo"].children[0].children["targets"].textContent = targets;
        exerciseDetails.children["otherinfo"].children[1].children["equipment"].textContent = equipment;
        exerciseDetails.children["tags"].replaceChildren();
        suggestions.firstElementChild.replaceChildren();
        [targets[0],targets[1]].forEach(tag => {
            const _exerciseData = Object.values(exerciseDB());
            const suggestionsArray = [];
            let random = randomBetween(0,3);
            const taggedExercises = filterer(tag,_exerciseData.filter(e => e.name !== event.target.alt && e[["effectiveness","technicalality","fatigue"][random]] >= parseInt(ratings[random]) && e.categories.some(c => tags.includes(c))));
            const span = document.createElement("span"); 
            span.textContent = tag; 
            exerciseDetails.children["tags"].append(span);
            taggedExercises.slice(0,3).forEach(e => suggestionsArray.push(e));
            loadOptions(suggestionsArray,"custom-option-element",suggestions.firstElementChild, {value:"name", id:"name", width: ["","","",["100%","100%","100%","100%"]], src: ["media","imagelinks",0,"https://tse3.mm.bing.net/th?id=OIP.oJRcDq2AAsFYW1ab_OQJwgHaEK&pid=Api&P=0&h=180"], alt: "name"});
        });
        suggestions.firstElementChild.childNodes.forEach(el => {
            el.className = "makegrid" ;
            el.shadowRoot.children[1].onclick = (e) => slotEvent(e,type);
            el.shadowRoot.children[1].className = "gridChild";
        });
        event.target.removeEventListener(type, (event,type) => optionEvent(event,type));      
        };
    }
}

customElements.define("custom-option-element" , CustomOptionElement );
CustomOptionElement.selectedOptionArr = [];


const exerciseList = document.getElementById("exerciselist");
const exerciseDetails = document.getElementById("exercisedetails") ;
const suggestionsContainer = document.getElementById("suggestionscontainer") ;
const suggestions = document.getElementById("suggestions") ;
const closeDetails = document.getElementById("closedetails") ;
const doneSelection = document.getElementById("doneselection") ;
const saveExercises = document.getElementById("saveexercises") ;
const selectionListDisplay = document.getElementById("selectionlistdisplay") ;
const selectExercise = document.getElementById("exercises");
const searchExercise = document.getElementById("searchexercise");
const redirectHome = document.querySelector("#header > h1");
const existingTemplates = sessionStorage?.templates?.length>2 ? JSON.parse(sessionStorage.templates) : (window.templatesData || {});
// Was a blocking alert() here if savedSettings was missing entirely, with
// nothing the user could actually do about it except leave the page --
// ensureWeightSettings() (functions.js), awaited at the top of addData()
// below, replaces this with an inline popup that actually lets them fill
// the missing fields in and continue, instead of just being told to.

// A pre-built section to be attached to each option when hovered/dblclicked 


//redirect to home page
redirectHome.addEventListener("click" , home);

// #selectionlistdisplay is its own overflow-y:scroll container (not the
// page itself, which html{position:fixed} already keeps the browser from
// natively scrolling -- see styles.css). Focusing an input inside it still
// triggers the browser's OWN "scroll this into view" against that nearest
// scrollable ancestor, independent of our own --vh keyboard-aware resize
// (setRealViewportHeight, functions.js). For the first selected exercise's
// rows -- sitting right at the top of an initially near-empty list -- that
// native scroll is a no-op, nothing visibly happens. For the second
// exercise onward, its rows sit further down and actually need scrolling,
// so the native scroll runs for real -- and if it runs before --vh's own
// resize (driven by visualViewport's resize event) has settled for the
// now-keyboard-shrunk viewport, it scrolls against stale dimensions,
// landing the footer up near the header with unpainted space below it
// (reported: exercises.html, second exercise onward). Doing the scroll
// ourselves after two animation frames (long enough for the resize to have
// already fired and laid out) replaces the native one instead of racing it.
selectionListDisplay.addEventListener("focusin", (e) => {
  if (e.target.tagName !== "INPUT" && e.target.tagName !== "SELECT") return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    e.target.scrollIntoView({block: "center", behavior: "instant"});
  }));
});

// const showExerciseList

const close = (event) => {
  if (exerciseList.style.display === "none" && selectionListDisplay.style.display === "none") {switchListsDisp();}
  else if (exerciseList.style.display === "none" && selectionListDisplay.style.display === "block" && new URL(document.location).searchParams.get("new")!=="true") {
    loadOptions(Object.values(exerciseDB()),"custom-option-element",selectExercise,{value: "name", id:"name", src: ["media","imagelinks",0,""], alt: "name"});
    switchListsDisp();
    searchExercise.addEventListener("keyup", handleSearch);
  // logging new past workout from workoutlog page based edit workout flow-control
    if (sessionStorage?.restoreSelection){
      CustomOptionElement.selectedOptionArr = JSON.parse(sessionStorage.restoreSelection);
      const idArray = JSON.parse(sessionStorage.restoreSelection).map(el => nameToId(el));
      idArray.forEach(el => {document.getElementById(el.replaceAll(" ")).shadowRoot.children[el].classList.add("indent");})
    }
  } 
  else if (exerciseList.style.display === "none" && selectionListDisplay.style.display === "block"){
    switchListsDisp();
    // closeDetails.style.display = "none";
    // const url = new URL(document.location)
    // url.searchParams.set("new",true); // THIS IS CREATING PROBLEM AS ITS NOT ALLOWING POPULATING STORED DATA IN SELECTED EXERCISES
    // url.searchParams.delete("temp")
    // url.searchParams.delete("s")
    // url.searchParams.delete("e")
    // // delete CustomOptionElement.selectedOptionArr  ;
    // // closeDetails.removeEventListener(event.type,close);
    // sessionStorage.restoreSelection = JSON.stringify(CustomOptionElement.selectedOptionArr); 
    // // document.location = url;
    // // selectionListDisplay.style.display = "none";   
    // // exerciseList.style.display = "block";
    // document.location = url;
  }
  else {
    document.location = "index.html"; 
    delete CustomOptionElement.selectedOptionArr;
    sessionStorage.clear();
    closeDetails.removeEventListener(event.type,close)
  }    
} 

// The real saved template/workout for the current program, OR -- when it
// hasn't actually been persisted yet (still mid first-time creation, or a
// brand-new ad-hoc past workout) -- the selection this exact page's own
// saveExercisesFunction just wrote to sessionStorage.finalLog before the
// eData round trip. start/end (present only on a logworkout.html-originated
// round trip) aren't real exercise keys, so they're stripped the same way
// logworkout.js itself always strips them before a workout becomes
// template data. Shared by exercisesDBpage.onload (to know what to
// pre-populate the selection list with) and doneSelectionFunction (to know
// which items should auto-open pre-filled instead of blank).
function getEffectiveTemplateData(){
  if (existingTemplates?.[sessionStorage.program]) return existingTemplates[sessionStorage.program];
  if (sessionStorage.finalLog){
    const {start, end, ...rest} = JSON.parse(sessionStorage.finalLog);
    return rest;
  }
  return undefined;
}

const doneSelectionFunction = (event) => {
  const allSelection = CustomOptionElement.selectedOptionArr;
  const prevSelection = sessionStorage?.restoreSelection ? JSON.parse(sessionStorage.restoreSelection) : []; 
  if(allSelection.join("") === prevSelection.join("")) {switchListsDisp(1); return;}
  const newSelection = prevSelection.length ? allSelection.filter(el => !prevSelection.includes(el)) : allSelection;
  const _exerciseData = exerciseDB();
  if (!CustomOptionElement.selectedOptionArr.length) {
    alert("Please select at least one exercise to proceed.")
  }else{
    switchListsDisp(1);
    const exerciseDetails = newSelection.map(e => nameToId(e)).map(k => _exerciseData[k])
    sessionStorage.restoreSelection = JSON.stringify(CustomOptionElement.selectedOptionArr);
    // loadOptions (exerciseDetails, selectionListDisplay);
    const span = document.createElement("span");
    const button = document.createElement("button");
    loadOptions(exerciseDetails,"custom-option-element",selectionListDisplay,{value: "name", id:"name", src: ["media","imagelinks",0,""], alt: "name"});
    const newContainers = [];
    [...selectionListDisplay.children].filter(e => e.nodeName === "CUSTOM-OPTION-ELEMENT").forEach(elm => {
      let container = span.cloneNode("true");
      let delBtn = button.cloneNode("true");
      delBtn.textContent = "Delete"
      delBtn.onclick = removeSelectedExercise;
      let groupBtn = button.cloneNode("true");
      groupBtn.className = "group-btn";
      groupBtn.textContent = "Superset";
      groupBtn.onclick = openGroupDialog;
      container.id = elm.id+"_container";
      elm.before(container);
      container.append(groupBtn);
      container.append(elm);
      container.append(delBtn);
      newContainers.push(container);
      [...elm.shadowRoot.children].forEach(el => {el.id ? el.onclick = "" : el.childElementCount? el.firstElementChild.onclick = "": ""; });
      elm.addEventListener("click", addData) ;
      elm.addEventListener("pointerdown", dragAction) ;
      // event ? doneSelection.removeEventListener(event.type, doneSelectionFunction)  : "" ;  
      if(!window.location.search.includes('new=true')){
        const effectiveTemplateData = getEffectiveTemplateData();
        if(effectiveTemplateData && Object.keys(effectiveTemplateData).includes(elm.id)){elm.addEventListener("click", addData,{once: true}); elm.click(); } ;
      }
    })
    if(!window.location.search.includes('new=true')) applySavedGroups(getEffectiveTemplateData(), newContainers);
    refreshGroups();
  }
}

const saveExercisesFunction = (event) => {
  const exercises = exerciseDB();
  const dataNodeObj = selectionListDisplay.querySelectorAll("#selectionlistdisplay > div");
  let dataNodes = dataNodeObj.length;
  let headerNodes = selectionListDisplay.querySelectorAll("#selectionlistdisplay > span").length; 
  const savedworkouts = {};
  let proceed = true; 
  let url;
  if(dataNodes===headerNodes){
    let searchParams = sessionStorage?.searchParams ? JSON.parse(sessionStorage?.searchParams) : "";
    if (searchParams.length > 1){
      url = "logworkout.html";
      savedworkouts["start"] = searchParams[0] ;
      savedworkouts["end"] = searchParams[1] ;
    }
    else {
      url = "template.html";
    }
    dataNodeObj.forEach(dataEl => {
      const value = []
      let decendentObj = decendents(dataEl,1,"button","remove");
      const key = dataEl.id;
      value.push(["targets", exercises[key]["movers"]])
      decendentObj[1].forEach(el => {
        // The last set's rest is disabled -- saved blank so nothing downstream averages it.
        el.name? value.push([el.name, el.disabled && /^rest\d+$/.test(el.name) ? "" : el.value]):"";
        if(el.nodeName==="SPAN") {
          let i = value.findIndex(([k,v])=> k==="wtMultiple") 
          i>=0 ? "" : value.push(["wtMultiple", el.lastElementChild.lastElementChild.textContent]);
        }
        if(el.nodeName==="P") {
          let i = value.findIndex(([k,v])=> k==="repMultiple") 
          i>=0 ? "" : value.push(["repMultiple", el.lastElementChild.textContent]);
        }
      }) 
      // The set-type toggles are <button>s, which decendents() above skips
      // (its "button" exclusion is for the Add Set button) -- read directly.
      dataEl.querySelectorAll(".settype-btn").forEach(btn => value.push([btn.name, SET_TYPES.includes(btn.value) ? btn.value : "normal"]));
      const isIso = exercises[key]?.type === "isometric";
      const statsExport = getStats(value,["setnum","reps","weight","rir","rest","tut"],decendentObj[1],isIso);
      const {totalSets, totalReps, totalWeight, totalVol, avgRIR, avgRest, avgTUT} = statsExport;
      // !Number.isFinite: an empty reps/weight field comes through as NaN, not "error".
      if (!Number.isFinite(totalReps) || !Number.isFinite(totalWeight) || avgRest==="error" ){alert("Incorrect or incomplete data. Please enter correct information to proceed."); proceed=false; return}
      value.push(["setCount", totalSets],["repCount", totalReps],["load", totalWeight], ["vol", totalVol], ["meanRIR", avgRIR], ["meanRest", avgRest], ["MeanTUT", avgTUT] ) ;
      // Superset/circuit membership (openGroupDialog) -- the owner's key.
      const group = document.getElementById(`${key}_container`)?.dataset.group;
      if (group) value.push(["group", group]);
      savedworkouts[key] = value;
    })
    // Was the stale unitUsed const (computed once at script load) -- if
    // settings were only just completed via ensureWeightSettings() this
    // same session, unitUsed still held whatever it evaluated to before
    // that (undefined, if savedSettings didn't exist at all yet). Reading
    // fresh here reflects a mid-session settings completion correctly.
    savedworkouts["unit"] = JSON.parse(localStorage.savedSettings || "{}").unit;
    if (!proceed) return;
    saveExercises.removeEventListener(event.type,saveExercisesFunction);
    sessionStorage.finalLog = JSON.stringify(savedworkouts);
    sessionStorage.restoreSelection = JSON.stringify(CustomOptionElement.selectedOptionArr);
    loc = new URL(url, document.location);
    loc.searchParams.set("eData","true");
    document.location = loc;
  }
  else{
    alert("Incomplete exercise data. Please add atleast one set to each exercise to proceed.");
  }
}

exercisesDBpage.onload = (e,urloption) => {
  let location = urloption||document.location;
  if(JSON.parse(new URL(location).searchParams.get("new"))){
    loadOptions(Object.values(exerciseDB()),"custom-option-element",selectExercise,{value: "name", id:"name", src: ["media","imagelinks",0,""], alt: "name"});
    switchListsDisp();
    searchExercise.addEventListener("keyup", handleSearch);
    sessionStorage.searchParams = JSON.stringify([...new URL(document.location).searchParams.values()]);
  // logging new past workout from workoutlog page based edit workout flow-control
    if (sessionStorage?.restoreSelection){
      CustomOptionElement.selectedOptionArr = JSON.parse(sessionStorage.restoreSelection);
      const idArray = JSON.parse(sessionStorage.restoreSelection).map(el => nameToId(el));
      idArray.forEach(el => {document.getElementById(el.replaceAll(" ")).shadowRoot.children[el].classList.add("indent");})
    }
  }
  // Editing exercise selection of a pre-defined workout template via template page
  else {
    // sessionStorage.program = new URL(document.location).searchParams.get("temp");
    // let selection = sessionStorage?.restoreSelection ? JSON.parse(sessionStorage?.restoreSelection) : "";
    // Falls back to sessionStorage.finalLog (see getEffectiveTemplateData)
    // when the program hasn't actually been saved as a template yet --
    // still mid first-time creation (template.html) or a brand-new ad-hoc
    // past workout (logworkout.html). Without that fallback,
    // Object.keys(undefined) below threw, aborting before
    // doneSelectionFunction() ever ran -- which is what left the selection
    // list empty and the footer stuck on its default Close-only state
    // instead of showing Add/Save with the selection restored.
    let templateData = getEffectiveTemplateData();
    sessionStorage.unit = templateData?.["unit"];
    sessionStorage.unit ? delete templateData["unit"] : ""
    // Was el.capitalizeAllFirst("_") -- reconstructing a "clean" name from
    // the key (underscores to spaces, title-case) instead of reading the
    // real name back from the database. That only worked while every name
    // was itself just underscore-separated words with no other punctuation;
    // now that names can include things like "(Flat)" or "Farmer's", the
    // reconstructed version silently stops matching the actual rendered
    // text (a fresh click on the same exercise produces the real name),
    // so the two can't recognize each other as the same selection.
    CustomOptionElement.selectedOptionArr = Object.keys(templateData).map(k => exerciseDB()[k].name);
    sessionStorage.searchParams = JSON.stringify([...new URL(document.location).searchParams.values()]);
    doneSelectionFunction();
  }
  // closeDetails.addEventListener("touchend",close) // for mobile device
  // Was an unconditional closeDetails.textContent = "Add" here, stomping
  // switchListsDisp's own correct per-state label right after either
  // branch above already set it properly (num=0 -> "Close" for a brand
  // new selection, num=1 -> "Add" once an existing template's exercises
  // are pre-loaded) -- always showing "Add" even on first load, when the
  // button's actual behavior (close()'s fallback branch) is to leave the
  // page, not add anything.
  closeDetails.addEventListener("click",close)
  doneSelection.addEventListener("touchend", doneSelectionFunction) ; 
  doneSelection.addEventListener("click", doneSelectionFunction);
  saveExercises.addEventListener("click",saveExercisesFunction);
  
}


function loadOptions (array,element,parentnode,options) {
  array = array.filter(o => typeof o !== "undefined");
  const fragment = document.createDocumentFragment();
  const newElement = document.createElement(element);
  for (let i=0; i<array.length;i++){
    let clone = newElement.cloneNode(true);
    const entries = Object.entries(options);
    
    entries.forEach(([key,value]) => clone[key] = typeof value === "object" ? 
      nestedObjectArrayVal(array[i][value[0]],value[1],value[2],value[3]) : 
      key === "id" ?
      nameToId(array[i][value]) :
      array[i][value]||value) ;

    fragment.append(clone)
  }
  parentnode.append(fragment)
}

function filterer(string,arr){
  let filteredArr = arr;
  const queryArr = string.match(/\w+/ig);
  for(let queryfragment of queryArr){
    let regex = new RegExp(queryfragment,"i");
    filteredArr = filteredArr.filter(el => { return regex.test(el.name)||regex.test(el.movers[0])||regex.test(el.categories)||regex.test(el.equipment)})    
  }
  return filteredArr;
}

function linearGradient(n){
  let k = parseInt(n);
  let j = parseFloat(n)-parseInt(n);
  let redVarinant = j!==0 ? "rgb(255 0 0 / j)" : "" ; 
  let arr = [];
  for (let i=1; i<=10; i++){
    let val = i > k && j ? redVarinant : i > k ? "transparent" : ["red","transparent"][i%2]   
    arr.push(val);
  }
  return `linear-gradient(70deg, ${arr[0]} 10%, ${arr[1]} 10% 20%, ${arr[2]} 20% 30%, ${arr[3]} 30% 40%, ${arr[4]} 40% 50%, ${arr[5]} 50% 60%, ${arr[6]} 60% 70%, ${arr[7]} 70% 80%, ${arr[8]} 80% 90%, ${arr[9]} 90%)`
}

function randomBetween(s,e){
  return s+Math.floor(Math.random()*(e-s))
}

function home() {
  document.location = "./index.html";
  redirectHome.removeEventListener("click", home);
}

function nestedObjectArrayVal(object,property,index,fallback){
  if (object){ 
    if (Array.isArray(object)) {
      return object[property][index] || fallback;
    }
    else{ 
      let values = Object.values(object)
      for(let i= 0 ; i< values.length ; i++){
        if(object.hasOwnProperty(property) && Array.isArray(values[i])){
          return values[i][index]||fallback;
        }
        else if(object.hasOwnProperty(property)){
          return values[i] || fallback;
        }
        else if(typeof values[i] === "object"){
          return nestedObjectArrayVal(values[i],property,index)
        }
        else {continue;}
      }
    }
  }
  else{
    return fallback
  }
}

const timeOptions = (i,id,name,string,loops,placeholder,step) => {
  let option=`<option>${placeholder}</option>` ;
  loops = step ? loops*step : loops
  let increment = step ? parseFloat((1/step).toFixed(1)) : 1 ;
  for(j=0; j<loops ; j+=increment) {
    let value = (j===0) ? "-" : `${j.toFixed(1)} ${string}` ;
    // Label rounded for display (2.0 -> 2); the stored value keeps its
    // original "2.0Sec"-style format so saved data still matches.
    const label = (j===0) ? "-" : `${fmtNum(j)} ${string}`.trim();
    option += `<option value="${value.replace(" ","")}">${label}</option>`
  }  
  const elem = `<select id="${id}${placeholder}${i}" name="${name}">${option}</select>`;
  return elem;
}

// Rest, specifically -- 1-second steps for the first minute (fine enough
// to tell a true 0-rest drop set, a sub-15s rest-pause, and a real short
// rest apart), then the ORIGINAL 0.5-minute steps unchanged beyond that
// (nobody needs 1-second precision on a 2-minute rest). The "-" and
// "X.XMin" options are IDENTICAL to what timeOptions("Min",60,...,2)
// already produced, so every already-saved rest value still matches an
// option exactly -- no migration pass needed over existing history.
// The placeholder's value is "" (not the text "Rest") so the last set's
// rest -- disabled, since rest is "rest after this set" and nothing comes
// after the last one (refreshRestAvailability) -- saves as empty instead
// of a word, and getStats can leave it out of the average.
const restOptions = (i,parent) => {
  let option = `<option value="">Rest</option><option value="-">-</option>`;
  for (let s=1; s<60; s++) option += `<option value="${s}Sec">${s} Sec</option>`;
  for (let j=0.5; j<120; j+=0.5) option += `<option value="${j.toFixed(1)}Min">${fmtNum(j)} Min</option>`;
  return `<select id="${parent}Rest${i}" name="rest${i}">${option}</select>`;
}

// Cycles off -> 1/4 -> 1/2 -> 3/4 -> 1x -> off on each tap, instead of the
// old plain on/off, since many bodyweight-loaded movements (a plank vs a
// pull-up, an incline vs decline push-up) only put a FRACTION of
// bodyweight on the target muscles, not all of it -- the exact fraction
// is a judgment call the user makes live per exercise/variation, not
// something this app tries to guess. e.currentTarget (not e.target) is
// used for the toggle's own identity, since a tap can land on either the
// <p> this listener is attached to or its inner <i>BW</i> text -- state
// needs a stable element to live on regardless of which one was hit.
// Reads savedSettings.weight (real bodyweight), NOT bodywt (settings.html's
// unrelated "Bodyweight factor" multiplier feature).
const bodyweight = (e,refElem,i) => {
  e.stopPropagation();
  const toggleEl = e.currentTarget;
  const bw = parseFloat(JSON.parse(localStorage.savedSettings||"{}").weight?.split(" ")[0]) || 0;
  const state = ((parseInt(toggleEl.dataset.bwState) || 0) + 1) % BW_FRACTIONS.length;
  toggleEl.dataset.bwState = state;
  toggleEl.firstElementChild.textContent = BW_LABELS[state];
  const targetElem = document.querySelector(`div[id="${refElem}"] [name="weight${i}"]`);
  if (state === 0) { targetElem.disabled = false; targetElem.value = ""; }
  else { targetElem.disabled = true; targetElem.value = (bw * BW_FRACTIONS[state]).toFixed(1); }
}
const typeMultiple = (e) => {
  e.stopPropagation();
  let targetEl = e.target.nodeName === "I" ? e.target : e.target.firstElementChild;     
  targetEl.textContent = targetEl.textContent === "1" ? "2" : "1" ;  
}
// Whether an exercise defaults its weight multiplier or its rep
// multiplier to 2 lives on the exercise's OWN database entry now
// (exerciseDB()[refElem].loadMultiplier, "weight"|"reps"|absent) instead
// of two hardcoded Sets of exercise keys maintained separately here --
// that data belongs next to the exercise's other metadata (bodypart,
// categories, movers), not duplicated in UI logic. See exercisesDB.js.
// Only ever runs ONCE, when a set/exercise is first created (addData's
// new-exercise branch, button.onclick's new-set branch) -- never on
// repopulating already-saved data, so it can never clobber a value the
// user already saved, including one they manually flipped via
// typeMultiple. That one-shot timing is also why there's no separate
// "manual lock" needed here the way set-type classification has: nothing
// ever re-runs this after the user's own click, so a manual flip already
// wins by construction.
const autoAssignMultiple = (el1,el2,refElem) => {
  const loadMultiplier = exerciseDB()[refElem]?.loadMultiplier;
  if (loadMultiplier === "weight") el1.textContent = "2";
  else if (loadMultiplier === "reps") el2.textContent = "2";
}
// RIR's replacement for isometric exercises -- keeps name="rir${i}", the
// EXACT same tuple key dynamic RIR uses, so getStats, pastworkout.js, and
// settings.js's CSV export/import all keep working with zero schema
// change; only exercises.js's own volume formula (see getStats below)
// treats this exercise type's rir value differently. Option values (2/4/6)
// map to effort factors 1 / 0.5 / 0.25 in functions.js's
// computeIsometricVolume (ISO_EFFORT_FACTOR).
const effortOptions = (i,parent) => `<select id="${parent}Effort${i}" name="rir${i}"><option>Effort</option><option value="2">Hard</option><option value="4">Moderate</option><option value="6">Easy</option></select>`;
// Isometric branch keeps the EXACT same 8-child order/count as the dynamic
// template (setnum, reps, repX, weight, BW-span, rest, tut, rir/effort,
// remove) -- getStats below finds its equipment-weight carrier by
// searching for an .id rather than a fixed index, but repopulateValues/
// addData's own per-index child access elsewhere still depends on this
// shape staying put. "TUT first" for isometrics is done with CSS
// order:-1 (styles.css, .isometric-row) instead of physically reordering
// the markup.
const content = (i,parent) => {
  const isIso = exerciseDB()[parent]?.type === "isometric";
  return `
  <span id="line${i}"${isIso ? ' class="isometric-row"' : ""}>
    <input type="button" class="setnum-btn" name="setnum${i}" value="${i}" tabindex="-1">
    <input type="number" name="reps${i}" placeholder="${isIso ? "Holds" : "Reps"}" required>
    <p>x<i name="repX${i}">1</i></p>
    <input type="number" name="weight${i}" placeholder="Load" required>
    <span><p><i>BW</i></p><p>x<i name="wtX${i}">1</i></p></span>
    ${restOptions(i,parent)}
    ${timeOptions(i,parent,"tut"+i,"Sec",180,"TUT")}
    ${isIso ? effortOptions(i,parent) : timeOptions(i,parent,"rir"+i,"",11,"RIR")}
    <button type="button" class="settype-btn" name="settype${i}" value="normal" onclick="cycleSetType(event,'${parent}')" title="${SET_TYPE_NAMES.normal}"${isIso ? " disabled" : ""}>${SET_TYPE_LABELS.normal}</button>
    <input type="submit" class="remove" id="${i}" name="${parent}" onclick="removeSet(event,name)" value="X" disabled>
  </span>
  `;
}
// ---- Set types (within one exercise) ----
//
// The toggle before each row's remove button (content() above) cycles
// Normal -> Warmup -> Drop -> Rest-pause and saves as settype{i} -- see
// SET_TYPES in functions.js. Nothing is inferred from rest/RIR values
// any more; the toggle's value is the only source of truth. Row children
// are read by index -- content()'s fixed order: setnum=0, reps=1, repX=2,
// weight=3, BW span=4, rest=5, tut=6, rir=7, settype=8, remove=9.
function getSetLines(exerciseEl){
  return exerciseEl ? [...exerciseEl.children].filter(el => el.id?.startsWith("line")) : [];
}
function getSetType(lineEl){
  const v = lineEl.children[8]?.value;
  return SET_TYPES.includes(v) ? v : "normal";
}
function setSetType(lineEl, type){
  const btn = lineEl.children[8];
  if (!btn) return;
  btn.value = type;
  btn.textContent = SET_TYPE_LABELS[type];
  btn.title = SET_TYPE_NAMES[type];
}
// Full set-type name in a speech bubble above the tapped toggle. Fixed
// position, so it overlays the row without shifting anything.
function showSetTypeBubble(btn, type){
  document.querySelector(".settype-bubble")?.remove();
  const bubble = document.createElement("div");
  bubble.className = "settype-bubble";
  bubble.textContent = SET_TYPE_NAMES[type];
  document.body.append(bubble);
  const r = btn.getBoundingClientRect();
  const half = bubble.offsetWidth / 2;
  bubble.style.left = `${Math.min(window.innerWidth - half - 4, Math.max(half + 4, r.left + r.width / 2))}px`;
  bubble.style.top = `${r.top}px`;
  bubble.addEventListener("animationend", () => bubble.remove());
}
// The exercise's sets div shares its id with the custom-option-element
// sitting above it in the selection list (loadOptions assigns BOTH the
// same nameToId'd key), so a bare getElementById(key) returns the wrong
// one. Scoped to a DIRECT child of #selectionlistdisplay instead -- only
// the sets div qualifies.
function findExerciseEl(key){
  return document.querySelector(`#selectionlistdisplay > #${key}`);
}
// Numbering + validity, recomputed over the whole exercise since any one
// set's type can shift every number after it: a warmup shows "W" and
// doesn't count; a rest-pause shows the number of the set it continues;
// everything else (normal, drop) gets the next number. A drop/rest-pause
// with no working set before it (first set, or only warmups before it --
// e.g. after a removal) has nothing to follow, so it falls back to normal.
function renumberSets(exerciseEl){
  let displayIdx = 0;
  let prevLabel = null;
  getSetLines(exerciseEl).forEach(lineEl => {
    const setnumEl = lineEl.children[0];
    let type = getSetType(lineEl);
    if (isQuickSetType(type) && prevLabel === null){
      type = "normal";
      setSetType(lineEl, type);
    }
    if (type === "warmup") setnumEl.value = "W";
    else if (continuesPreviousSet(type)) setnumEl.value = prevLabel;
    else {
      prevLabel = String(displayIdx++);
      setnumEl.value = prevLabel;
    }
  });
}
// Rest is "rest after this set":
//  - the last set's rest means nothing (the workout or the next exercise
//    follows), so it's disabled (and left out of avgRest);
//  - a set followed by a drop/rest-pause set is done in quick succession,
//    so its rest is limited to under QUICK_REST_MAX_SECONDS (default 0 = "-").
function refreshRestAvailability(exerciseEl){
  const lines = getSetLines(exerciseEl);
  lines.forEach((lineEl, k) => {
    const restSelect = lineEl.children[5];
    if (!restSelect) return;
    const next = lines[k+1];
    if (!next){
      // Disabled but keeps its value (getStats leaves it out), so it's still
      // there if this stops being the last set.
      restSelect.disabled = true;
      [...restSelect.options].forEach(opt => opt.disabled = false);
      return;
    }
    restSelect.disabled = false;
    // A set that just stopped being the last one has a blank rest -- take the
    // nearest real (not quick-limited) rest above it so saving isn't blocked.
    if (!restSelect.value){
      for (let i = k-1; i >= 0; i--){
        const above = lines[i].children[5].value;
        if (above && !isQuickSetType(getSetType(lines[i+1]))){ restSelect.value = above; break; }
      }
    }
    const quick = isQuickSetType(getSetType(next));
    [...restSelect.options].forEach(opt => opt.disabled = quick && !isQuickRest(opt.value));
    if (quick && (!isQuickRest(restSelect.value) || restSelect.value === "")) restSelect.value = "-";
  });
}
// RP and PR sets are taken past failure, and so is the set right before an
// RP: RIR locked to 0 ("-").
function refreshRirLock(exerciseEl){
  const lines = getSetLines(exerciseEl);
  lines.forEach((lineEl, k) => {
    const rirSelect = lineEl.children[7];
    const locked = continuesPreviousSet(getSetType(lineEl)) || (lines[k+1] && getSetType(lines[k+1]) === "restpause");
    // Remember the RIR it had, so unlocking puts it back instead of leaving 0.
    if (locked && !rirSelect.disabled){ rirSelect.dataset.unlockedValue = rirSelect.value; rirSelect.value = "-"; }
    if (!locked && rirSelect.disabled && rirSelect.dataset.unlockedValue !== undefined){ rirSelect.value = rirSelect.dataset.unlockedValue; delete rirSelect.dataset.unlockedValue; }
    rirSelect.disabled = locked;
  });
}
function refreshExercise(exerciseEl){
  renumberSets(exerciseEl);
  refreshRestAvailability(exerciseEl);
  refreshRirLock(exerciseEl);
}
function cycleSetType(event, exerciseKey){
  event.stopPropagation();
  if (exerciseDB()[exerciseKey]?.type === "isometric") return;
  const lineEl = event.currentTarget.parentElement;
  const exerciseEl = lineEl.parentElement;
  const lines = getSetLines(exerciseEl);
  const hasWorkingSetBefore = lines.slice(0, lines.indexOf(lineEl)).some(l => getSetType(l) !== "warmup");
  let next = getSetType(lineEl);
  do {
    next = SET_TYPES[(SET_TYPES.indexOf(next)+1) % SET_TYPES.length];
  } while (isQuickSetType(next) && !hasWorkingSetBefore);
  setSetType(lineEl, next);
  showSetTypeBubble(event.currentTarget, next);
  refreshExercise(exerciseEl);
  // Rest-pause changes the TUT suggestion (every rep counts as grinding).
  lineEl.children[7].dispatchEvent(new Event("change"));
}
// Reads this row's own reps/weight against the just-changed RIR value to
// pre-fill a suggested TUT (functions.js's suggestTUTSeconds) -- skipped
// entirely for isometric exercises (Effort isn't RIR, and TUT there is a
// direct user entry, not something to estimate). Only ever sets an
// initial value into the existing TUT select; freely overridable
// afterward like any other field. applyNow=true only for a BRAND NEW set,
// so restoring saved data never overwrites the TUT the user saved.
const wireTUTSuggestion = (rirSelect, weightInput, repsInput, tutSelect, exerciseKey, i, applyNow=false) => {
  if (exerciseDB()[exerciseKey]?.type === "isometric") return;
  const lineEl = rirSelect.parentElement;
  const recompute = () => {
    const isRestPause = getSetType(lineEl) === "restpause";
    const reps = parseFloat(repsInput.value) || 0;
    const weight = parseFloat(weightInput.value) || 0;
    const rir = rirSelect.value === "-" ? 0 : parseFloat(rirSelect.value);
    if (!reps || isNaN(rir)) return;
    const ref = getReferenceWeight(exerciseKey);
    const seconds = Math.min(179, Math.max(1, suggestTUTSeconds(reps, rir, weight, ref, exerciseKey, isRestPause)));
    tutSelect.value = `${seconds.toFixed(1)}Sec`;
  };
  if (applyNow) recompute();
  repsInput.addEventListener("change", recompute);
  weightInput.addEventListener("change", recompute);
  rirSelect.addEventListener("change", recompute);
};

// ---- Exercise groups (superset / circuit) ----
//
// Swiping an exercise's header the opposite way to Delete reveals a
// Superset button; it opens a centered dialog with a checkbox per other
// exercise in this workout. The exercise it was opened from is the group's
// owner; every member (owner included) carries data-group=ownerKey on its
// _container span and saves it as ["group", ownerKey]. A member that isn't
// the owner can't open its own group dialog (its swipe is locked) until
// it's unticked. A group containing every exercise in the workout is a
// circuit; anything smaller is a superset.
function getExerciseContainers(){
  return [...selectionListDisplay.querySelectorAll(":scope > span")].filter(c => c.id.endsWith("_container"));
}
function containerKey(container){
  return container.id.replace(/_container$/, "");
}
function isGroupLocked(container){
  return !!container.dataset.group && container.dataset.group !== containerKey(container);
}
const GROUP_COLORS = ["#f2a541", "#4fc3f7", "#ba68c8", "#81c784", "#f06292", "#fff176"];
function refreshGroups(){
  const containers = getExerciseContainers();
  const keys = containers.map(containerKey);
  // Drop memberships whose owner is gone, then owners left with no members.
  containers.forEach(c => { if (c.dataset.group && !keys.includes(c.dataset.group)) delete c.dataset.group; });
  containers.forEach(c => {
    const key = containerKey(c);
    if (c.dataset.group === key && !containers.some(o => o !== c && o.dataset.group === key)) delete c.dataset.group;
  });
  // One color per group, in the order groups appear in the list.
  const owners = [...new Set(containers.map(c => c.dataset.group).filter(Boolean))];
  containers.forEach(c => {
    c.classList.toggle("grouped", !!c.dataset.group);
    if (c.dataset.group) c.style.setProperty("--group-color", GROUP_COLORS[owners.indexOf(c.dataset.group) % GROUP_COLORS.length]);
    else c.style.removeProperty("--group-color");
    const groupBtn = c.querySelector(":scope > .group-btn");
    if (!groupBtn) return;
    const key = containerKey(c);
    const members = containers.filter(o => o.dataset.group === key);
    groupBtn.textContent = members.length && members.length === containers.length ? "Circuit" : "Superset";
  });
}
// Group memberships saved with a template/workout, re-applied to the
// containers just created for them (never to ones already on screen,
// whose grouping the user may have changed this session).
function applySavedGroups(templateData, containers){
  if (!templateData) return;
  containers.forEach(c => {
    const group = templateData[containerKey(c)]?.find?.(([k]) => k === "group")?.[1];
    if (group) c.dataset.group = group;
  });
}
function closeSwipe(container){
  const elm = container.querySelector(":scope > custom-option-element");
  container.querySelectorAll(":scope > button").forEach(b => { b.style.width = "0px"; b.style.fontSize = "0px"; });
  if (elm) elm.style.width = "";
}
function openGroupDialog(event){
  event.stopPropagation();
  const ownerContainer = event.currentTarget.parentElement;
  const ownerKey = containerKey(ownerContainer);
  const others = getExerciseContainers().filter(c => c !== ownerContainer);
  closeSwipe(ownerContainer);
  if (!others.length){
    alert("Add another exercise to this workout to make a superset.");
    return;
  }
  const dialog = document.createElement("dialog");
  dialog.id = "groupprompt";
  const title = document.createElement("p");
  title.textContent = `Superset / circuit with ${exerciseDB()[ownerKey]?.name || ownerKey}`;
  dialog.append(title);
  const checkboxes = others.map(c => {
    const key = containerKey(c);
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.checked = c.dataset.group === ownerKey;
    // Already in (or owning) a different group -- untick it there first.
    box.disabled = !!c.dataset.group && c.dataset.group !== ownerKey;
    label.append(box, document.createTextNode(` ${exerciseDB()[key]?.name || key}${box.disabled ? " (in another group)" : ""}`));
    dialog.append(label);
    return [c, box];
  });
  const actions = document.createElement("div");
  actions.className = "groupprompt-actions";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.textContent = "Save";
  saveBtn.addEventListener("click", () => {
    checkboxes.forEach(([c, box]) => {
      if (box.disabled) return;
      if (box.checked){ c.dataset.group = ownerKey; closeSwipe(c); }
      else if (c.dataset.group === ownerKey) delete c.dataset.group;
    });
    if (checkboxes.some(([c]) => c.dataset.group === ownerKey)) ownerContainer.dataset.group = ownerKey;
    else delete ownerContainer.dataset.group;
    refreshGroups();
    dialog.close();
    dialog.remove();
  });
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.textContent = "Cancel";
  cancelBtn.addEventListener("click", () => { dialog.close(); dialog.remove(); });
  actions.append(saveBtn, cancelBtn);
  dialog.append(actions);
  document.body.append(dialog);
  dialog.showModal();
}
const addData = async (event) => {
  event.stopPropagation();
  await ensureWeightSettings();
  const template = document.createElement("div");
  const button = document.createElement("button");
  template.id = event.target.id.match(/[\d\w]+[a-zA-Z]/g);
  let i = 0;
  template.innerHTML = content(i,template.id);
  template.append(button);
  const keyValPair = getEffectiveTemplateData()?.[template.id] || "";
  if (keyValPair && !window.location.search.includes('new=true')){
    repopulateValues(keyValPair,template,button);
  }
  else{
    button.previousElementSibling.children[2].addEventListener("click",(e)=>typeMultiple(e));
    button.previousElementSibling.children[4].firstElementChild.addEventListener("click",(e)=>bodyweight(e,template.id,i))
    button.previousElementSibling.children[4].lastElementChild.addEventListener("click",(e)=>typeMultiple(e));
    autoAssignMultiple(button.previousElementSibling.children[4].lastElementChild.lastElementChild, button.previousElementSibling.children[2].lastElementChild,template.id);
    wireTUTSuggestion(button.previousElementSibling.children[7], button.previousElementSibling.children[3], button.previousElementSibling.children[1], button.previousElementSibling.children[6], template.id, i, true);
    refreshExercise(template);
  }
  button.onclick = (e)=>{
    const referenceNode = e.target.parentElement ;
    let childNum = referenceNode.childElementCount-1;
    if(Array.from(referenceNode.querySelectorAll(`input[required]`)).some(e => !e.value)){alert("Update sets and weight data to add new column."); return}
    const prevdecendents = decendents(button.previousElementSibling,0,button.previousElementSibling.firstElementChild.name,"remove"); // the last set, before the new one is inserted
    button.insertAdjacentHTML("beforebegin",content(childNum,template.id));
    button.previousElementSibling.children[2].addEventListener("click",(e)=>typeMultiple(e));
    button.previousElementSibling.children[4].firstElementChild.addEventListener("click",(e)=>bodyweight(e,template.id,childNum))
    button.previousElementSibling.children[4].lastElementChild.addEventListener("click",(e)=>typeMultiple(e));
    autoAssignMultiple(button.previousElementSibling.children[4].lastElementChild.lastElementChild, button.previousElementSibling.children[2].lastElementChild,template.id);
    wireTUTSuggestion(button.previousElementSibling.children[7], button.previousElementSibling.children[3], button.previousElementSibling.children[1], button.previousElementSibling.children[6], template.id, childNum, true);
    // button.previousElementSibling.children[4].firstElementChild.addEventListener("click",(e)=>bodyweight(e,template.id,childNum))
    // if (childNum > 1){button.previousElementSibling.lastElementChild.disabled = false}
    const nextdecendents = decendents(referenceNode.querySelector(`#line${(childNum)}`),0,`setnum${(childNum)}`);
    nextdecendents[0].forEach((el,i) => {let pastEl = prevdecendents[0][i]; if (!pastEl){el.disabled=false} else {if (pastEl.disabled){el.disabled=true} ; "value" in pastEl ? el.value = pastEl.value : el.lastElementChild?.textContent?.length === 1 ?  el.lastElementChild.textContent =  pastEl.lastElementChild.textContent : el.lastElementChild?.textContent?.length > 1 ?  el.lastElementChild.lastElementChild.textContent =  pastEl.lastElementChild.lastElementChild.textContent : ""}} );
    // The copy-forward loop above copies the first set's values into the
    // new row position by position -- a new set starts as a normal set,
    // not whatever type the first set happens to be.
    setSetType(referenceNode.querySelector(`#line${childNum}`), "normal");
    refreshExercise(referenceNode);
  };
  button.textContent = "Add Set"
  let container = document.getElementById(`${event.target.id}_container`);
  container.after(template);
  event.target.removeEventListener("click", addData);
  event.target.onclick = () => template.classList.toggle("hide");

}

// Swipe-to-delete reveal width, as a fraction of the row's own width -- 0.2
// matches the effective cap the old clamp-based version settled at.
const SWIPE_REVEAL_FRACTION = 0.2;
// How far into the reveal (as a fraction of SWIPE_REVEAL_FRACTION) a drag
// has to get before release snaps it open instead of back closed.
const SWIPE_SNAP_THRESHOLD = 0.4;
const SWIPE_TRANSITION = "width 0.18s ease-out";

// One signed offset drives both sides of the header: positive = Delete
// revealed on the right (finger moving left), negative = the Superset
// button revealed on the left (finger moving right). An exercise that's a
// member of another exercise's group can't open its own (isGroupLocked).
const dragAction = (event) => {
  event.preventDefault();
  event.stopPropagation();
  const elm = event.target;
  const delBtn = elm.nextElementSibling;
  const groupBtn = elm.previousElementSibling;
  const parentWidth = elm.parentElement.getBoundingClientRect().width;
  const revealWidth = parentWidth * SWIPE_REVEAL_FRACTION;
  const minOffset = groupBtn && !isGroupLocked(elm.parentElement) ? -revealWidth : 0;
  // Start from wherever the row already is (mid-swipe re-grab, or already
  // open from a previous swipe) rather than assuming closed, so a second
  // swipe on an already-open row doesn't jump.
  let offset = delBtn.getBoundingClientRect().width - (groupBtn?.getBoundingClientRect().width || 0);
  const fullFont = 1.25 * parseFloat(getComputedStyle(document.documentElement).fontSize);
  const buttons = [delBtn, groupBtn].filter(Boolean);
  // No transition while actively dragging -- it fights 1:1 finger tracking.
  // Transition is reserved for the snap-open/snap-closed on release below.
  elm.style.transition = "none";
  buttons.forEach(b => b.style.transition = "none");

  const render = () => {
    const del = Math.max(0, offset), grp = Math.max(0, -offset);
    delBtn.style.width = `${del}px`;
    delBtn.style.fontSize = `${(del / revealWidth) * fullFont}px`;
    if (groupBtn){
      groupBtn.style.width = `${grp}px`;
      groupBtn.style.fontSize = `${(grp / revealWidth) * fullFont * 0.7}px`;
    }
    elm.style.width = `${parentWidth - Math.abs(offset)}px`;
  };

  const onmove = (moveEvent) => {
    offset = Math.max(minOffset, Math.min(revealWidth, offset - moveEvent.movementX));
    render();
  };

  const onEnd = () => {
    elm.removeEventListener("pointermove", onmove);
    elm.removeEventListener("pointerup", onEnd);
    elm.removeEventListener("pointercancel", onEnd);
    const threshold = revealWidth * SWIPE_SNAP_THRESHOLD;
    offset = offset > threshold ? revealWidth : offset < -threshold ? -revealWidth : 0;
    elm.style.transition = SWIPE_TRANSITION;
    buttons.forEach(b => b.style.transition = SWIPE_TRANSITION);
    render();
  };

  elm.addEventListener("pointermove", onmove);
  elm.addEventListener("pointerup", onEnd, {once:true});
  elm.addEventListener("pointercancel", onEnd, {once:true});
}

const removeSet = (event, parent) => {
  const elm = event.target; 
  elm.classList.add("mark"); 
  document.querySelector(`#selectionlistdisplay > #${parent} > #line${elm.id}`).remove();
  remElements = Array.from(document.querySelectorAll(`#selectionlistdisplay > #${parent} > span`)).splice(elm.id);
  console.log(remElements);
  remElements.forEach(el => {
    el.name? el.name = el.name.replace(/\d+$/,el.name.match(/\d+$/g)[0]-1) : "";
    el.id? el.id = el.id.replace(/\d+$/,el.id.match(/\d+$/g)[0]-1) : "";
    Array.from(el.children).forEach (elchild => {
      // setnum's displayed value is no longer a plain decrement -- it's
      // "W", a rest-pause's copied-over number, or a recount that skips
      // both (renumberSets below), so this element's own name/id still
      // get shifted like every other field, but its VALUE is left alone
      // here and overwritten fresh after the loop.
      if (elchild.childElementCount){
        let child = elchild.lastElementChild;
        if (child.localName === "p" || child.localName === "i") {
        let name = child.getAttribute("name");
        if (name) child.setAttribute("name", name.replace(/\d+$/,name.match(/\d+$/g)?.[0]-1)) ;
        else {
          child = elchild.lastElementChild.lastElementChild;
          name = child.getAttribute("name");
          child.setAttribute("name", name.replace(/\d+$/,name.match(/\d+$/g)?.[0]-1)) ;
        }
      }
      }
      elchild.id? elchild.id = elchild.id.replace(/\d+$/,elchild.id.match(/\d+$/g)[0]-1) : "";
      elchild.name? elchild.name = elchild.name.replace(/\d+$/,elchild.name.match(/\d+$/g)?.[0]-1||"") : "";
    })
  })
  // elm (the removed row's own remove button) is detached by now, so its
  // own .parentElement chain is gone -- findExerciseEl looks the exercise
  // div up by key instead, safe here since this selector (unlike a bare
  // getElementById) requires the match to be a direct child of
  // #selectionlistdisplay, which only the exercise's own sets div is.
  refreshExercise(findExerciseEl(parent)); // numbering, and which set is now last (its rest goes disabled)
}

function removeSelectedExercise(event){
  const id = event.target.previousElementSibling.id;
  const container = document.querySelector(`#selectionlistdisplay #${id}_container`) 
  const userInputArea = document.querySelectorAll(`#selectionlistdisplay #${id}`)?.[1];
  container.remove();
  CustomOptionElement.selectedOptionArr = CustomOptionElement.selectedOptionArr.filter(name => nameToId(name) !== id);
  sessionStorage.restoreSelection = JSON.stringify(JSON.parse(sessionStorage.restoreSelection).filter(name => nameToId(name) !== id))
  if(exerciseList.querySelector(`#${id}`)){
    exerciseList.querySelector(`#${id}`).shadowRoot.children[`${id}`].classList.remove("indent");
  }
  userInputArea ? userInputArea.remove() : "";
  refreshGroups(); // removing an owner dissolves its group; a lone owner left behind is cleared
  if (!selectionListDisplay.childElementCount) {
    switchListsDisp()
  };
}

function decendents(element,levels,...excludeList){
  const decendents = {};
  if(element.childElementCount > 0){
    decendents[0] = Array.from(element.children).filter(elem => !excludeList.includes(elem.id) && !excludeList.includes(elem.name) && !excludeList.includes(elem.localName) && !excludeList.some(c => elem.className.split(" ").includes(c)) );
    if (!decendents[0].length){
      decendents[0] = [] ; 
      return decendents;
    }
    for (let i = 1; i <= levels; i++){
      if (decendents[i-1].length > 0){
          decendents[i-1].forEach(child => {
            let children = child.children.length ? Array.from(child.children).filter(elem => !excludeList.includes(elem.id) && !excludeList.includes(elem.name) && !excludeList.includes(elem.localName) && !excludeList.some(c => elem.className.split(" ").includes(c)) ) : [];
            decendents[i] ? decendents[i].push(children) : decendents[i] = children; 
            decendents[i] = decendents[i].flat();
        });
      } else {
        decendents[i] = [];
      };
    }
  }
  return decendents;
}

function calculateField(AoA,filter,mainF,transform){
  const input = AoA.filter(([k,v])=> k.includes(filter));
  return function(op,...args){return mainF.call(this,transform.call(this,input,...args),op)}; 
 }


function getStats(array,exports,lineElms,isIsometric=false){
  // The last physical set's rest is disabled (nothing comes after
  // it -- see refreshRestAvailability), so it's left out of avgRest.
  // Identified before merging/excluding, which can drop that row.
  const setIndices = array.filter(([k]) => /^setnum\d+$/.test(k)).map(([k]) => Number(k.slice(6)));
  const lastRestKey = setIndices.length ? `rest${Math.max(...setIndices)}` : null;
  // One rest per set: same-numbered rows' rests summed (functions.js restPerSet).
  const restsPerSet = restPerSet(array);
  array = array.filter(([k]) => k !== lastRestKey);
  // Any other blank rest is a set the user hasn't filled in yet -- checked
  // before warmup/rest-pause rows are dropped below, since the rest after
  // those is still real time between sets.
  const restMissing = array.some(([k,v]) => /^rest\d+$/.test(k) && v === "");
  if (!isIsometric){
    array = mergeRestPauseSets(array);
    array = excludeWarmupSets(array);
  }
  let repMultiple = lineElms[2].lastElementChild.textContent;
  let weightMultiple = lineElms[4].lastElementChild.lastElementChild.textContent;
  const savedSettingsFallback = '{"bweight":"0 kgs","dweight":"0 kgs"}';
  // Was lineElms[6].id -- a hardcoded index that happened to land on the
  // TUT select (the only elements carrying a real .id are the rest/tut/
  // rir-or-effort selects, all three of which embed the same parent
  // exercise key in their id regardless of which one this finds first).
  // Searching by "has an id" instead of a fixed position is robust to any
  // future field-order change instead of silently reading the wrong
  // element.
  const idCarrier = lineElms.find(el => el.id)?.id || "";
  let equipmentWt = idCarrier.includes("barbell") ? parseFloat(JSON.parse(localStorage.savedSettings||savedSettingsFallback).bweight.split(" ")[0]) : idCarrier.includes("dumbbell") ? parseFloat(JSON.parse(localStorage.savedSettings||savedSettingsFallback).dweight.split(" ")[0]) : 0 ;
  let allSets = calculateField(array,exports[0],val=>val,arr=>arr.length)();
  // Raw per-set number arrays (not yet summed/multiplied) -- handed to the
  // shared computeWeightVolume (functions.js) so this and index.js's
  // template quick-log popup compute totalWeight/totalVol identically.
  const setWeights = calculateField(array,exports[2],val=>val,getValuesfromInputs)();
  const setReps = calculateField(array,exports[1],val=>val,getValuesfromInputs)();
  let totalWeight, totalVol;
  if (isIsometric){
    // getValuesfromInputs already strips the "Sec" suffix off TUT values
    // and parses the Effort select's plain "2"/"4"/"6" values correctly
    // with no special-casing needed -- same extraction pipeline as
    // weight/reps above, just handed to the isometric formula instead.
    const setTUTs = calculateField(array,exports[5],val=>val,getValuesfromInputs)();
    const setEfforts = calculateField(array,exports[3],val=>val,getValuesfromInputs)();
    ({totalWeight, totalVol} = computeIsometricVolume(setWeights, setReps, setTUTs, setEfforts, repMultiple, weightMultiple, equipmentWt));
  } else {
    ({totalWeight, totalVol} = computeWeightVolume(setWeights, setReps, repMultiple, weightMultiple, equipmentWt));
  }
  return {
    totalSets: allSets,
    totalReps: reducer(setReps)*repMultiple,
    totalWeight,
    totalVol,
    avgRIR: calculateField(array,exports[3],reducer,getValuesfromInputs)("average"),
    avgRest: restMissing ? "error" : restsPerSet.length ? restsPerSet.reduce((a,b)=>a+b, 0)/restsPerSet.length : "-",
    avgTUT: calculateField(array,exports[5],reducer,getValuesfromInputs)("average"),
  };
}

function getValuesfromInputs(arr){
  arr = arr.map(([a,b]) => b==="-" ? [a,"0"] : [a,b])
    // Rest moved to 1-second steps under a minute (restOptions above), but
    // this function is shared with weight/reps/TUT too and has no idea
    // which field it's looking at beyond the key name -- without this, a
    // "47Sec" rest value gets averaged directly against an old "2.0Min"
    // one from the same exercise, blending two different units into a
    // meaningless number. Only rest keys with a "Sec" value get converted
    // back to their minute equivalent; TUT's own "Sec" values (a
    // completely different field that was never in minutes) are untouched.
    .map(([a,b]) => (a.includes("rest") && typeof b === "string" && b.endsWith("Sec")) ? [a, `${(parseFloat(b)/60).toFixed(2)}Min`] : [a,b])
    .flatMap(([a,b]) => {
    b = testRegExp((regx,text) => text.match(regx)[0],/^\d+.?\d+(?=\w)/g,{falseVal:b})(b||0)
    return [parseFloat(b)]
  })
  return arr;
}

function reducer(arr,operation=""){
  // Reachable now that a whole exercise's sets can all be excluded as
  // warmup (excludeWarmupSets above) -- reduce with no seed throws on an
  // empty array otherwise.
  if (!arr.length) return operation === "average" ? "-" : 0;
  if (arr.some(e => !/^\d/.test(e) )) {return "error"};
  if (operation === "average") return arr.reduce((a,b)=>(a+b))/arr.length;
  else return arr.reduce((a,b)=>a+b);
}


function testRegExp(f,input,options = {falseVal: "",flags: ""}){
  let testExp = typeof input === "object" ? input : new RegExp(input,options.flags);
  return  function(testValue){
      return testExp.test(testValue) ?  f.call(this, testExp, testValue) : options.falseVal;
    } 
}

// A saved value a dropdown doesn't list (e.g. "1.8Min" from a detail-page edit)
// gets its own option instead of silently showing blank.
function setFieldValue(el, value){
  if (el.tagName === "SELECT" && value !== "" && ![...el.options].some(o => o.value === value)) el.add(new Option(fmtText(value), value));
  el.value = value;
}
function repopulateValues(arr,elem,refElem){
  let sets = arr.filter(([k,v]) => k.includes("setnum"));
  let repX = arr.find(([k,v]) => k.includes("repMultiple"))?.[1]||1;
  let wtX = arr.find(([k,v]) => k.includes("wtMultiple"))?.[1]||1;
  let children = decendents(elem.querySelector(`#line0`),0,`setnum0`,"remove","span","p")[0];
  refElem.previousElementSibling.children[2].addEventListener("click",(e)=>typeMultiple(e));
  refElem.previousElementSibling.children[4].firstElementChild.addEventListener("click",(e)=>bodyweight(e,elem.id,0))
  refElem.previousElementSibling.children[4].lastElementChild.addEventListener("click",(e)=>typeMultiple(e));
  // autoAssignMultiple(refElem.previousElementSibling.children[4].lastElementChild.lastElementChild, refElem.previousElementSibling.children[2].lastElementChild, elem.id);
  refElem.previousElementSibling.children[2].lastElementChild.textContent = repX;
  refElem.previousElementSibling.children[4].lastElementChild.lastElementChild.textContent = wtX;
  // ?.[1] ?? "" -- a field this saved data doesn't have yet would
  // otherwise throw on find()'s undefined.
  children.forEach(el => setFieldValue(el, String(arr.find(([n,v]) => n===el.name)?.[1] ?? "")));
  wireTUTSuggestion(refElem.previousElementSibling.children[7], refElem.previousElementSibling.children[3], refElem.previousElementSibling.children[1], refElem.previousElementSibling.children[6], elem.id, 0);
  for (let i = 1; i<sets.length; i++){
    refElem.insertAdjacentHTML("beforebegin",content(i,elem.id));
    refElem.previousElementSibling.children[2].addEventListener("click",(e)=>typeMultiple(e));
    refElem.previousElementSibling.children[4].firstElementChild.addEventListener("click",(e)=>bodyweight(e,elem.id,i))
    refElem.previousElementSibling.children[4].lastElementChild.addEventListener("click",(e)=>typeMultiple(e));
    // autoAssignMultiple(refElem.previousElementSibling.children[4].lastElementChild.lastElementChild, refElem.previousElementSibling.children[2].lastElementChild, elem.id);
    refElem.previousElementSibling.children[2].lastElementChild.textContent = repX;
    refElem.previousElementSibling.children[4].lastElementChild.lastElementChild.textContent = wtX;
    let children = decendents(elem.querySelector(`#line${i}`),0,`setnum${i}`,"span","p")[0];
    let remSymbol = children.pop();
    remSymbol.disabled = false;
    children.forEach(el => setFieldValue(el, String(arr.find(([n,v]) => n===el.name)?.[1] ?? "")));
    wireTUTSuggestion(refElem.previousElementSibling.children[7], refElem.previousElementSibling.children[3], refElem.previousElementSibling.children[1], refElem.previousElementSibling.children[6], elem.id, i);
  }
  // The value loop above restores each toggle's saved settype{i}; its
  // visible label is synced here, then numbering/rest availability.
  getSetLines(elem).forEach(lineEl => setSetType(lineEl, getSetType(lineEl)));
  refreshExercise(elem);
}

function handleSearch(e){
  if (!/[\w]/.test(e.key) && !e.value) return;
  if(e.target.value){
    const _exerciseData = Object.values(exerciseDB());
    let filteredData = filterer(e.target.value,_exerciseData)
    selectExercise.replaceChildren();
    loadOptions(filteredData,"custom-option-element",selectExercise,{value: "name", id:"name", src: ["media","imagelinks",0,""], alt: "name"});
  }
}

// return to the logworkout page using history mgmt and params