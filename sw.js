"use strict";

/*
 * Service Worker für Varolis PrayTime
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

const CACHE_NAME = "varolis-praytime-v1";

const SHELL = [
    "./",
    "ezansaati.html",
    "app.js",
    "style.css",
    "manifest.json",
    "diyanet_stadtliste.json",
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

async function staleWhileRevalidate(event) {
    const request = event.request;
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request, { ignoreSearch: true });

    const network = fetch(request)
        .then(response => {
            if (response && response.ok) {
                cache.put(request, response.clone());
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
        const fallback = await cache.match("ezansaati.html");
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

    event.respondWith(staleWhileRevalidate(event));
});
