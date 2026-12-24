"use strict";

/*
 * Sprachen der Oberfläche (für index.html und wetter-widget.html)
 *
 * sprachen/lang.json   Liste aller möglichen Sprachen (Kürzel und Namen)
 * sprachen/<kürzel>.json   je Sprache eine Datei: "englischer Text": "Übersetzung"
 *
 * Neue Sprache: Datei in den Ordner kopieren und in lang.json das // vor ihrer
 * Zeile entfernen. Beim Öffnen der Einstellungen prüft die App, zu welchen
 * Kürzeln aus lang.json es eine Datei gibt. Zeilen mit // werden übersprungen. Der englische Text im Programm ist zugleich der Schlüssel. Fehlt eine
 * Übersetzung, erscheint er auf Englisch.
 */

const LANGUAGE_DIR = "sprachen/";
const LANGUAGE_KEY = "language";                // gewählte Sprache mit allen Texten
const FOUND_LANGUAGES_KEY = "foundLanguages";   // zuletzt gefundene Sprachen
const DEFAULT_LANGUAGE = "tr";
const LANGUAGE_PARALLEL = 6;                    // gleichzeitige Prüfungen

const MONTHS = [
    "January", "February", "March", "April", "May", "June", "July",
    "August", "September", "October", "November", "December"
];

const HIJRI_MONTHS = [
    "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula",
    "Jumada al-Thani", "Rajab", "Shaban", "Ramadan", "Shawwal",
    "Dhu al-Qadah", "Dhu al-Hijjah"
];

const WEEKDAYS = [
    "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"
];

const SHORT_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

let language = readStoredLanguage();
let languageListener = () => {};
let languageRequest = 0;                        // nur die letzte Auswahl gilt

function isTextObject(value) {
    return !!value && typeof value === "object" && !Array.isArray(value);
}

function readStoredLanguage() {
    try {
        const stored = JSON.parse(localStorage.getItem(LANGUAGE_KEY));
        if (stored && stored.code && isTextObject(stored.texts)) return stored;
    } catch { /* noch keine Sprache gespeichert */ }

    return null;
}

/* Text in der gewählten Sprache; {name} wird durch vars.name ersetzt */
function t(text, vars = {}) {
    const translated = language && language.texts[text];
    const result = typeof translated === "string" && translated.trim() ? translated : text;

    return result.replace(/\{(\w+)\}/g, (match, name) => name in vars ? vars[name] : match);
}

/*
 * Feste Texte der Seite übersetzen. Der englische Text steht im HTML:
 * data-t (Inhalt), data-t-label (aria-label und title), data-t-placeholder
 */
function applyTexts(root = document) {
    document.documentElement.lang = language ? language.code : "en";
    document.documentElement.dir = language && language.dir === "rtl" ? "rtl" : "ltr";

    root.querySelectorAll("[data-t]").forEach(element => {
        if (!element.dataset.t) {
            element.dataset.t = element.textContent.trim().replace(/\s+/g, " ");
        }
        element.textContent = t(element.dataset.t);
    });

    root.querySelectorAll("[data-t-label]").forEach(element => {
        const text = t(element.dataset.tLabel);
        element.setAttribute("aria-label", text);
        if (element.tagName === "BUTTON") element.title = text;
    });

    root.querySelectorAll("[data-t-placeholder]").forEach(element => {
        element.placeholder = t(element.dataset.tPlaceholder);
    });
}

function activateLanguage(next) {
    language = next;
    applyTexts();
    languageListener();
}

async function fetchJson(path, prepare = text => text) {
    const response = await fetch(path, { cache: "no-cache" });
    if (!response.ok) throw new Error(path + ": " + response.status);

    const data = JSON.parse(prepare(await response.text()));
    if (!isTextObject(data)) throw new Error(path + ": { ... } erwartet");

    return data;
}

/* JSON kennt keine Kommentare: Zeilen mit // und ein Komma vor } entfernen */
const removeComments = text => text
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/,(\s*\})/g, "$1");

const fetchLanguageList = () => fetchJson(LANGUAGE_DIR + "lang.json", removeComments);

/* Sprache laden, merken und anzeigen */
async function setLanguage(code) {
    const request = ++languageRequest;
    const [list, texts] = await Promise.all([
        fetchLanguageList(),
        fetchJson(LANGUAGE_DIR + code + ".json")
    ]);

    // inzwischen wurde eine andere Sprache gewählt
    if (request !== languageRequest) return;

    const entry = list[code] || {};
    const next = {
        code,
        name: entry.native || entry.english || code,
        dir: entry.dir === "rtl" ? "rtl" : "ltr",
        texts
    };
    const value = JSON.stringify(next);

    if (value === JSON.stringify(language)) return;

    try {
        localStorage.setItem(LANGUAGE_KEY, value);
    } catch (error) {
        console.warn("Sprache nicht gespeichert:", error);
    }

    activateLanguage(next);
}

/*
 * Beim Start: Die gespeicherte Sprache gilt sofort, auch offline. Im
 * Hintergrund wird ihre Datei neu geladen, falls sich Texte geändert haben.
 */
async function initLanguage(onChange) {
    languageListener = onChange;
    applyTexts();

    // Auswahl in der Gebetszeiten-App gilt sofort auch für die Wetterleiste
    window.addEventListener("storage", event => {
        if (event.key !== LANGUAGE_KEY) return;

        const stored = readStoredLanguage();
        if (!stored) return;

        languageRequest++;
        activateLanguage(stored);
    });

    const loading = setLanguage(language ? language.code : DEFAULT_LANGUAGE)
        .catch(error => console.warn("Sprachdatei nicht geladen:", error));

    if (!language) await loading;
}

function readFoundLanguages() {
    try {
        const found = JSON.parse(localStorage.getItem(FOUND_LANGUAGES_KEY));
        return Array.isArray(found) ? found : [];
    } catch {
        return [];
    }
}

/*
 * Prüft eine Sprachdatei: "ok", "broken" (fehlerhafter Aufbau), "missing" oder
 * "unknown" (Server nicht erreichbar oder überlastet).
 * Entscheidend ist nur der Inhalt. Statusmeldungen und Dateitypen (auch die
 * Kurzabfrage HEAD) behandelt jeder Webserver etwas anders. Der normale Abruf
 * läuft zudem über den Service Worker und findet so auch offline Dateien.
 */
async function checkLanguageFile(code) {
    let text;

    try {
        const response = await fetch(LANGUAGE_DIR + code + ".json", { cache: "no-cache" });

        if (!response.ok) {
            return response.status === 429 || response.status >= 500 ? "unknown" : "missing";
        }

        text = (await response.text()).trim();
    } catch {
        return "unknown";
    }

    // manche Server liefern statt "nicht gefunden" eine HTML-Seite
    if (text.startsWith("<")) return "missing";

    try {
        return isTextObject(JSON.parse(text)) ? "ok" : "broken";
    } catch (error) {
        console.warn("Sprachdatei " + code + ".json fehlerhaft:", error);
        return "broken";
    }
}

/*
 * Ein Webserver verrät nicht, welche Dateien in einem Ordner liegen. Deshalb
 * wird zu jedem Kürzel aus lang.json nachgefragt.
 * Ergebnis: languages = [{ code, native, english, broken }] (broken = Datei
 * fehlerhaft), complete = false, wenn der Server nicht immer geantwortet hat
 */
async function findLanguages() {
    const list = await fetchLanguageList();
    const states = {};

    const check = async (codes, parallel) => {
        const queue = [...codes];

        await Promise.all(Array.from({ length: parallel }, async () => {
            while (queue.length) {
                const code = queue.shift();
                states[code] = await checkLanguageFile(code);
            }
        }));
    };

    const unknown = () => Object.keys(list).filter(code => states[code] === "unknown");

    await check(Object.keys(list), LANGUAGE_PARALLEL);

    // einfache Server vertragen nicht viele Anfragen zugleich: einzeln wiederholen
    if (unknown().length) await check(unknown(), 1);

    // zuletzt gefundene und die gerade benutzte Sprache nicht wegen
    // einer fehlenden Antwort verlieren
    const known = new Set(readFoundLanguages().map(item => item.code));
    const active = language ? language.code : "";

    const languages = Object.keys(list)
        .filter(code =>
            states[code] === "ok" ||
            states[code] === "broken" ||
            (states[code] === "unknown" && known.has(code)) ||
            code === active
        )
        .map(code => ({
            code,
            native: list[code].native || list[code].english || code,
            english: list[code].english || "",
            broken: states[code] === "broken"
        }))
        .sort((a, b) => a.native.localeCompare(b.native));

    try {
        localStorage.setItem(FOUND_LANGUAGES_KEY, JSON.stringify(languages));
    } catch { /* ignorieren */ }

    return { languages, complete: unknown().length === 0 };
}
