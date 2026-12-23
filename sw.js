"use strict";

/*
 * Service Worker für SalahScreen
 *
 * - Die App-Dateien werden beim Installieren zwischengespeichert und
 *   funktionieren danach auch ohne Internet.
 * - Strategie "stale-while-revalidate": Es wird sofort die gespeicherte
 *   Version gezeigt und im Hintergrund die neueste geholt.
 * - Die Gebetszeiten (andere Domain) bleiben unberührt. Sie speichert
 *   app.js selbst im localStorage.
 *
 * Nach Änderungen an den Dateien die Versionsnummer erhöhen.
 */

const CACHE_NAME = "salahscreen-v14";

const SHELL = [
    "./",
    "index.html",
    "indexweather.html",
    "wetter-widget.html",
    "app.js",
    "style.css",
    "manifest.json",
    "diyanet_stadtliste.json",
    "stadt_koordinaten.json",
    "ezan.mp3",
    "icon-192.png",
    "icon-512.png"
];

self.addEventListener("install", event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => Promise.allSettled(SHELL.map(url => cache.add(url))))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener("activate", event => {
    event.waitUntil(
        caches.keys()
            .then(keys => Promise.all(
                keys
                    .filter(key => key !== CACHE_NAME)
                    .map(key => caches.delete(key))
            ))
            .then(() => self.clients.claim())
    );
});

/* Audio wird in Teilstücken (Range) angefragt: aus dem Cache passend zuschneiden */
async function rangeResponse(cached, rangeHeader) {
    const buffer = await cached.arrayBuffer();
    const size = buffer.byteLength;
    const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);

    let start = 0;
    let end = size - 1;

    if (match) {
        if (match[1]) {
            start = parseInt(match[1], 10);
            if (match[2]) end = parseInt(match[2], 10);
        } else if (match[2]) {
            start = Math.max(0, size - parseInt(match[2], 10));
        }
    }

    end = Math.min(end, size - 1);

    return new Response(buffer.slice(start, end + 1), {
        status: 206,
        statusText: "Partial Content",
        headers: {
            "Content-Type": cached.headers.get("Content-Type") || "audio/mpeg",
            "Content-Range": `bytes ${start}-${end}/${size}`,
            "Content-Length": String(end - start + 1)
        }
    });
}

async function handleRange(request) {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request.url, { ignoreSearch: true });

    if (cached && cached.status === 200) {
        return rangeResponse(cached, request.headers.get("range"));
    }

    return fetch(request);
}

async function staleWhileRevalidate(event) {
    const request = event.request;
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });

    const network = fetch(request)
        .then(response => {
            // nur vollständige Antworten speichern (keine Teilantworten 206)
            if (response && response.status === 200) {
                cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        })
        .catch(() => null);

    if (cached) {
        event.waitUntil(network);
        return cached;
    }

    const response = await network;
    if (response) return response;

    // offline und noch nicht gespeichert: Startseite als Notlösung
    if (request.mode === "navigate") {
        const fallback = await cache.match("index.html");
        if (fallback) return fallback;
    }

    return Response.error();
}

self.addEventListener("fetch", event => {
    const request = event.request;

    if (request.method !== "GET") return;

    const url = new URL(request.url);

    // nur eigene Dateien, fremde Domains (Gebetszeiten-API) nicht anfassen
    if (url.origin !== self.location.origin) return;

    if (request.headers.has("range")) {
        event.respondWith(handleRange(request));
        return;
    }

    event.respondWith(staleWhileRevalidate(event));
});
