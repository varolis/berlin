"use strict";

/*
 * Service Worker für SalahScreen
 *
 * - Die App-Dateien werden beim Installieren zwischengespeichert und
 *   funktionieren danach auch ohne Internet.
 * - HTML-Seiten kommen zuerst aus dem Netz. Nur ohne (oder bei sehr
 *   langsamem) Internet wird die gespeicherte Version gezeigt.
 * - CSS und JavaScript tragen eine Versionsnummer in der Adresse (?v=15).
 *   Eine neue Seite lädt dadurch nie das alte CSS oder JavaScript.
 * - Übrige Dateien: sofort aus dem Speicher, im Hintergrund erneuern.
 * - Die Gebetszeiten (andere Domain) bleiben unberührt. Die App speichert
 *   sie selbst im localStorage.
 *
 * Nach Änderungen an den Dateien die Versionsnummer an DREI Stellen erhöhen:
 * hier VERSION und in index.html beide ?v=...
 */

const VERSION = "15";
const CACHE_NAME = "salahscreen-v" + VERSION;
const PAGE_TIMEOUT = 5000;      // ms, danach gespeicherte Seite zeigen

/* Ohne diese Dateien läuft die App nicht. Fehlt eine davon (z. B. weil der
   Upload noch nicht fertig ist), bleibt die bisherige Version aktiv. */
const CORE = [
    "./",
    "index.html",
    "indexweather.html",
    "wetter-widget.html",
    "salahscreen.js?v=" + VERSION,
    "salahscreen.css?v=" + VERSION,
    "diyanet_stadtliste.json"
];

const OPTIONAL = [
    "manifest.json",
    "stadt_koordinaten.json",
    "ezan.mp3",
    "icon-192.png",
    "icon-512.png"
];

/* am Zwischenspeicher des Browsers vorbei laden */
const fresh = url => new Request(url, { cache: "reload" });

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);

        await cache.addAll(CORE.map(fresh));
        await Promise.allSettled(OPTIONAL.map(url => cache.add(fresh(url))));
        await self.skipWaiting();
    })());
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

/* HTML-Seiten: zuerst aus dem Netz, sonst aus dem Speicher */
async function pageFirstFromNetwork(event) {
    const request = event.request;
    const cache = await caches.open(CACHE_NAME);

    const network = fetch(request, { cache: "no-cache" })
        .then(response => {
            if (response.status === 200) {
                cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        });

    event.waitUntil(network.catch(() => {}));

    const cached = await cache.match(request, { ignoreSearch: true });

    try {
        if (!cached) return await network;

        const timeout = new Promise(resolve => setTimeout(resolve, PAGE_TIMEOUT));
        const response = await Promise.race([network, timeout]);

        return response && response.status < 500 ? response : cached;
    } catch {
        // offline: gespeicherte Seite, sonst die Startseite
        return cached || await cache.match("index.html") || Response.error();
    }
}

async function staleWhileRevalidate(event) {
    const request = event.request;
    const cache = await caches.open(CACHE_NAME);

    // mit Versionsnummer vergleichen: ?v=15 und ?v=16 sind verschiedene Dateien
    const cached = await cache.match(request);

    const network = fetch(request)
        .then(response => {
            // nur vollständige Antworten speichern (keine Teilantworten 206)
            if (response.status === 200) {
                cache.put(request, response.clone()).catch(() => {});
            }
            return response;
        })
        .catch(() => null);

    if (cached) {
        event.waitUntil(network);
        return cached;
    }

    return await network || Response.error();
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

    if (request.mode === "navigate") {
        event.respondWith(pageFirstFromNetwork(event));
        return;
    }

    event.respondWith(staleWhileRevalidate(event));
});
