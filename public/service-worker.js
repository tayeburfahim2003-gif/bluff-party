// Minimal service worker - required by browsers before they'll offer
// "Add to Home Screen" / install prompts. We're not doing offline caching
// here since this game needs a live server connection anyway.

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Pass everything straight through to the network - no offline caching,
  // since Bluff Party is a real-time game and needs a live connection.
  event.respondWith(fetch(event.request));
});
