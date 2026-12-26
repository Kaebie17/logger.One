const container = document.getElementById("container");
const scrollArea = document.getElementById("scrollsvg")
const redirectHome = document.querySelector("#header > h1");
// Was a static <script async src="svgcode.js"> in stats.html with this
// file's own "load" listener attached down below -- on a fast (e.g. local
// file://) load, an async script can finish and fire "load" before this
// later-loading script even runs, let alone reaches the addEventListener
// call, so the listener attached to nothing and every chart below it
// silently never rendered. Creating the element here instead and setting
// its src immediately before attaching the listener -- both in the same
// synchronous run, before any yield to the event loop -- makes the race
// impossible; this is the same pattern index.js/pastworkout.js/logworkout.js
// already use for their own svgcode.js loads.
const svgloader = document.createElement("script");
const exercisesPage = document.getElementById("exercisesJS");
// Was document.getElementById("statsJS") -- functions.js now injects this
// script dynamically (see PAGE_SCRIPTS there) with no fixed id.
const statsPage = document.currentScript;
statsPage.before(svgloader);
svgloader.src = "svgcode.js";
let allExercises;

exercisesPage.onload =  allExercises = exerciseDB();

//redirect to home page
redirectHome.addEventListener("click" , home);


function home() {
  document.location = "./index.html";
  redirectHome.removeEventListener("click", home);
}

const pastWorkoutsObject = (window.workoutLogData||[]).sort(([k1],[k2])=> sortByDate(k1,k2));
let d = new DataInterface();
d.new(Object.fromEntries(pastWorkoutsObject));

// Each entry is a SUBSTRING matched against an exercise's stored mover
// names (DataInterface.byTarget: part.includes(target)). Workouts keep the
// mover names their exercise had when they were logged, so these have to
// match both naming schemes: the hyphenated/plural ones from before
// exercisesDB's 10a5d13 revision ("side-delts", "quads", "hams",
// "lower-back") and the SVG data-name ones after it ("sidedelt", "quad",
// "hamstrings", "erectorspinae"). The old list only matched the former, so
// every workout logged since then scored 0 for delts/chest/core/legs. No
// stored mover name contains more than one of these substrings, so nothing
// is counted twice.
const partsObject = {delts: ["delt","rotator","shoulder"],chest:["chest"],neck:["neck"],core:["abs","abdom","oblique","core"],back:["lats","trap","rhomboid","erector","back","teres"],arms:["triceps","biceps","forearm","brachioradialis","grip"], legs:["quad","ham","calves","adductor","thigh","legs"],glutes:["glute","abductor"]}

// Unguarded JSON.parse(localStorage.nameMap) threw "undefined is not valid
// JSON" whenever this page loaded before nameMap had ever been written
// (it's only populated by index.js's recentWorkouts(), and only when
// there's workout data in the last 7 days) -- same missing-data guard as
// pastWorkoutsObject above already uses.
const nameMap = new Map(localStorage?.nameMap ? JSON.parse(localStorage.nameMap) : [])

let partsMap = new Map()//Object.entries(partsObject).map(([part,arr])=> [part,arr.map(e => nameMap.get(e)).reduce((a,b)=>a+b)]) 
// (key,fn,index=0,factor=1,g= ar => ar,r = ((a,b)=>a+b), res = "relative")
const getStat = ({stat,factor=1,r=((a,b) => (a*1||0)+(b*1||0)),e=1,s=0,res=""}) => {
  Object.entries(partsObject).forEach(([part,groups]) => groups.forEach(target => {
      let totalVal = d.getValue(target,stat,r,e,s);
      partsMap.get(part)? partsMap.set(part, partsMap.get(part)+totalVal*factor) : partsMap.set(part,totalVal*factor);
    })
  )
  if (!res){
    let sum = [...partsMap.values()].reduce((a,b)=>a+b)
    return [...partsMap].map(([k,v])=>[k,Math.round((v/sum)*1000)/10])
  }
  else{
    return [...partsMap].map(([k,v])=>[k,Math.round(v)]);
  }
}

// Counts every mover, weighted by position as soreness does (65/25/5/3/2%).
const MOVER_SHARES = [0.65,0.25,0.05,0.03,0.02];
const getWeightedStat = (stat) => {
  partsMap = new Map();
  const res = MOVER_SHARES.map((share,i) => getStat({stat,factor:share,e:i+1,s:i})).pop();
  partsMap = new Map();
  return res;
}

const labelStatArrVolTotal = getWeightedStat("vol");
const labelStatArrVol = getStat({stat:"vol",factor:0.65});
partsMap = new Map();
const labelStatArrVolSec = getStat({stat:"vol",factor:0.25,e:2,s:1});
partsMap = new Map();
const labelStatArrReps = getWeightedStat("repCount");
const labelStatArrSets = getWeightedStat("setCount");
const labelStatArrLoad = getWeightedStat("load");
// (a,b)=>(a+b)/2 as a .reduce() callback is NOT a mean -- it's a pairwise
// running halving, so later array elements are weighted more than earlier
// ones (e.g. reduce([10,20,30]) gives 22.5, not the true mean of 20). Using
// reduce's own running-index (3rd arg) gives the standard incremental-mean
// formula instead, which is order-independent and correct with no initial
// value needed: newMean = oldMean + (nextValue - oldMean)/(countSoFar).
const trueAverage = (a,b,i)=> (a*1||0) + ((b*1||0)-(a*1||0))/(i+1);
// This chart does NOT go through getStat -- getStat's cross-sub-name
// combining is a SUM (correct for Volume/Reps/Sets/Load, where "total
// across a muscle's sub-names" is genuinely additive), but an RIR average
// needs the OPPOSITE: averaging the sub-names' own averages together, so a
// muscle with three sub-names (delts: side/front/rear) isn't scored 3x
// higher than a muscle with one (neck) purely because of how many sub-name
// tags it happens to have in partsObject. A sub-name with zero matching
// exercises is excluded rather than counted as 0 -- otherwise an untrained
// sub-name would drag the part's average down as if it had been trained
// hard, instead of just not being represented yet. Reads "meanRIR" (each
// exercise's own real average across its own sets, already computed at
// save/import time) rather than "rir", which only ever matched an
// exercise's first set and silently ignored the rest.
const labelStatArr1RM = Object.entries(partsObject).map(([part,groups]) => {
  const subGroupAverages = groups
    .filter(target => d.byTarget(target,2,0).length > 0)
    .map(target => d.getValue(target,"meanRIR",trueAverage,2,0));
  return [part, subGroupAverages.length ? subGroupAverages.reduce(trueAverage) : null];
})
  // Was .filter(([part,avg]) => avg !== null) here -- dropping a whole
  // untrained PART (not just an untrained sub-name, which is still
  // legitimately excluded above) from the array entirely. statsWebGraph
  // (svgcode.js) draws an n-vertex shape where n is literally array.length
  // -- every OTHER chart on this page always hands it all 8 partsObject
  // entries (getStat's own unconditional iteration defaults an untrained
  // part to 0), so they render as a proper octagon; this one could shrink
  // to as few vertices as however many parts happened to have RIR data,
  // rendering as a square/triangle/etc instead. Mapping a null (no data)
  // average to a chart value of 0 instead keeps this chart's shape
  // consistent with every other one -- statsWebGraph's own "not enough
  // data" placeholder already covers the case where EVERY part is 0.
  .map(([part,avg]) => [part, avg === null ? 0 :
    // RIR is a manually-entered, uncapped number, not a fixed 0-10 scale --
    // clamping at 0 keeps an unusually high logged RIR from producing a
    // negative chart value instead of just flooring out at "not intense".
    Math.round(Math.max(0, 10-avg)*10)/10]);
partsMap = new Map();
const labelStatArrIntensity = Object.entries(partsObject).map(([part,groups]) => {let arr = groups.map(target => d.byTarget(target).map(a =>{ return Object.keys(a[1]).map(k => (allExercises[k]["technicality"]*1 + allExercises[k]["fatigue"]*1 + d.get(a[0])["workoutIntensity"]*1)/3)}).flat()) ; let flatArr = arr.flat(); return [part, flatArr.length? (flatArr.reduce(trueAverage)).toFixed(1)*1 : 0]});
partsMap = new Map();

svgloader.addEventListener("load",()=>{
  statsWebGraph(container,labelStatArrVolTotal.sort((a,b) => b[1]-a[1]),"Total Volume Distribution");
  statsWebGraph(container,labelStatArrVol.sort((a,b) => b[1]-a[1]),"Primary Volume Distribution");
  statsWebGraph(container,labelStatArrVolSec.sort((a,b) => b[1]-a[1]),"Secondary Volume Distribution");
  statsWebGraph(container,labelStatArrReps.sort((a,b) => b[1]-a[1]),"Rep Distribution");
  statsWebGraph(container,labelStatArrSets.sort((a,b) => b[1]-a[1]),"Set Distribution");
  statsWebGraph(container,labelStatArrLoad.sort((a,b) => b[1]-a[1]),"Load Distribution");
  statsWebGraph(container,labelStatArr1RM.sort((a,b) => b[1]-a[1]),"Workout Intensity (RIR)","");
  statsWebGraph(container,labelStatArrIntensity.sort((a,b) => b[1]-a[1]),"Intensity (Exercise Choice)","");
  let fields = Array.from(container.children);
  fields.pop();
  console.log(fields)
  addScroll(scrollArea,fields)
})

// Was registering a brand new touchend listener inside every touchstart,
// and never removing any of them -- after N swipes there were N stacked
// touchend listeners, all firing on the next touchend in REGISTRATION
// order (oldest first). stopImmediatePropagation() then stopped every
// listener after the first one in that order from running at all, so
// every swipe past the very first one was actually evaluated against the
// FIRST swipe's stale touchStartX/Y, not the current gesture's -- only
// working when that happened to coincidentally still clear the 150px
// threshold in the right direction. A single pair of listeners sharing
// these two outer variables replaces that: touchstart always just updates
// the latest start point, touchend always reads the current one.
let touchStartX = 0, touchStartY = 0;
container.addEventListener("touchstart",(e)=>{
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
})
container.addEventListener("touchend",(z)=>{
  let touchEndX = z.changedTouches[0].clientX;
  let touchEndY = z.changedTouches[0].clientY;
  let swipeDistanceX = touchEndX-touchStartX;
  let swipeDistanceY = Math.abs(touchEndY-touchStartY);
  let currentTab = [...scrollArea.firstElementChild.children].find(el => el.getAttribute("fill") === "black");
  let contentFieldTab = [...document.querySelectorAll("legend")].find(el => el.textContent === currentTab.id).parentElement;
  let nextTab = currentTab.nextElementSibling;
  let prevTab = currentTab.previousElementSibling;
  if (Math.abs(swipeDistanceX)>150 && swipeDistanceX < 0 && nextTab) {
    currentTab.setAttribute("fill","white");
    nextTab.setAttribute("fill","black");
    contentFieldTab.style.display="none";
    contentFieldTab.nextElementSibling.style.display="block";
  };
  if (Math.abs(swipeDistanceX)>150 && swipeDistanceX > 0 && prevTab) {
    currentTab.setAttribute("fill","white");
    prevTab.setAttribute("fill","black");
    contentFieldTab.style.display="none";
    contentFieldTab.previousElementSibling.style.display="block";
  };
})
