const cache = "shuttlescope-0.2.1";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) =>
        c.addAll([
          "./",
          "./index.html",
          "./style.css",
          "./engine.js",
          "./app.js",
          "./app.webmanifest",
          "./192.png",
          "./512.png",
        ]),
      ),
  );
self.onfetch = (e) => {
  if (e.request.url.startsWith(self.registration.scope))
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(cache).then((c) => c.match(e.request)),
      ),
    );
};
