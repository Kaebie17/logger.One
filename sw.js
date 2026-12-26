// sw.js -- offline cache for Logger.One.
//
// This app has no backend: every page is a static file and all real data
// lives in localStorage, not behind any API. So there's no cache-vs-network
// race to manage for dynamic responses -- the whole job here is "make sure
// the app shell (every page, script and stylesheet) is available with the
// network off", plus a light runtime cache for anything not in that list
// (mainly per-exercise images/videos, which aren't precached below since
// they're sparse, mostly-empty data fields rather than fixed app files).
//
// Bump CACHE_NAME whenever any precached file changes. The activate handler
// deletes any cache whose name doesn't match, so this is what actually
// pushes an update out -- browsers only re-check this script's own bytes
// for changes, they don't know when styles.css or exercisesDB.js changed
// unless this version string changes too.
const CACHE_NAME = "logger-one-v6.1";

const PRECACHE_URLS = [
  "index.html", "exercises.html", "exercisedetails.html", "history.html",
  "logworkout.html", "pastworkout.html", "profile.html", "settings.html",
  "stats.html", "template.html", "trends.html",

  "functions.js", "index.js", "exercises.js", "history.js", "logworkout.js",
  "pastworkout.js", "profile.js", "settings.js", "stats.js", "svgcode.js",
  "template.js", "trends.js", "savedworkouts.js", "exercisesDB.js",

  "styles.css", "manifest.json",

  "media/icons/icon180.png", "media/icons/icon192.png",
  "media/icons/icon512.png", "media/icons/icons8-excel-50.png",
  "media/images/default_img.png",

  // Loaded by svgcode.js for the muscle figure on home, soreness and details.
  "media/muscularman/frontsvg.js", "media/muscularman/backsvg.js",
];

// The Anton font: its stylesheet and font files are cached like app files.
const FONT_ORIGINS = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  // NOT calling skipWaiting() here on purpose. A worker that finishes
  // installing while an older one still controls open pages goes into
  // "waiting" rather than taking over immediately -- that's what functions.js
  // watches for to show the "update available" banner. Activating instantly
  // would swap the app out from under a page mid-use with no warning.
  event.waitUntil(precache(CACHE_NAME));
});

// Each file is fetched as "file?v=<tag>" -- an address no browser or CDN
// cache has seen, so it can't hand back last release's copy (cache: "reload"
// alone didn't stop GitHub's CDN serving one for up to 10 min after a push)
// -- and stored under its plain name, which pages request. Everything is
// downloaded before anything is stored, so a failed file changes nothing
// (and fails the install, so a half-updated release never activates).
async function precache(tag){
  const responses = await Promise.all(PRECACHE_URLS.map(async (url) => {
    const response = await fetch(new Request(`${url}?v=${tag}`, { cache: "reload" }));
    if (!response.ok) throw new Error(`precache ${url}: ${response.status}`);
    return response;
  }));
  const cache = await caches.open(CACHE_NAME);
  await Promise.all(responses.map((response, i) => cache.put(PRECACHE_URLS[i], response)));
  return cache;
}

// Settings' "Update App" when already on the latest version: downloads this
// version's files again and drops other cached copies (images, font), which
// are refetched on next use. Replies "done" or "failed".
async function refreshFiles(){
  const cache = await precache(`${CACHE_NAME}-${Date.now()}`);
  const keep = new Set(PRECACHE_URLS.map((url) => new URL(url, self.location).href));
  await Promise.all((await cache.keys()).filter((req) => !keep.has(req.url)).map((req) => cache.delete(req)));
}

// Sent by functions.js when the user taps the update banner -- only then
// does this worker take over and the old cache get cleaned up in activate.
// GET_VERSION lets any page ask which build is actually controlling it right
// now (see the on-screen version tag in functions.js) -- a fast, visible way
// to confirm whether a given device is truly on the latest deploy instead of
// guessing from symptoms.
self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
  if (event.data === "GET_VERSION") event.ports[0]?.postMessage(CACHE_NAME);
  if (event.data === "REFRESH_FILES") {
    event.waitUntil(refreshFiles().then(
      () => event.ports[0]?.postMessage("done"),
      () => event.ports[0]?.postMessage("failed")));
  }
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(
        names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

// CACHE-FIRST for everything this app loads. It used to be network-first for
// pages/scripts/styles, which made every file wait on a round trip to GitHub
// Pages (~0.4 s each, in a chain of 5 on the home page) even when cached.
// Staying current is the version's job instead: each release bumps
// CACHE_NAME, so the browser installs this worker anew, which precaches that
// release's files fresh (above), waits, and shows the update banner; tapping
// it activates it, deletes the old cache, and reloads onto the new files.
// Everything one page runs therefore always comes from a single release.
self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  // Video seeks send Range requests; iOS won't play a full cached 200 back, so let the network handle them.
  if (request.headers.has("range")) return;
  const { origin } = new URL(request.url);
  // Other sites (the AI relay etc.) go straight to the network as normal.
  if (origin !== location.origin && !FONT_ORIGINS.includes(origin)) return;

  event.respondWith((async () => {
    // A page opened with ?query (e.g. exercises.html?new=true) is the same cached page.
    const cached = await caches.match(request, { ignoreSearch: request.mode === "navigate" });
    if (cached) return cached;
    try {
      const response = await fetch(request);
      // Not precached (exercise images, a fresh font file, ...): keep a copy for next time and offline.
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
      }
      return response;
    } catch {
      // Offline and never cached: a page falls back to the home page rather than a browser error.
      if (request.mode === "navigate") return (await caches.match("index.html")) || Response.error();
      return Response.error();
    }
  })());
});
