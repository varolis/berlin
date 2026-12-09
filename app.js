"use strict";

/* ------------------------------------------------------------------ */
/* Konfiguration                                                       */
/* ------------------------------------------------------------------ */

const PRAYER_NAMES = [
    { key: "Imsak", name: "İmsak" },
    { key: "Gunes", name: "Güneş" },
    { key: "Ogle", name: "Öğle" },
    { key: "Ikindi", name: "İkindi" },
    { key: "Aksam", name: "Akşam" },
    { key: "Yatsi", name: "Yatsı" }
];

const API_BASE = "https://ezanvakti.emushaf.net/vakitler/";
const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;      // Cache gilt 24 Stunden
const REFRESH_CHECK_INTERVAL = 6 * 60 * 60 * 1000; // alle 6 Std. prüfen
const ALERT_DURATION = 60 * 1000;               // Alarm 60 Sekunden sichtbar
const ALERT_WINDOW = 60 * 1000;                 // Toleranz für den Alarm

/* ------------------------------------------------------------------ */
/* Zustand                                                             */
/* ------------------------------------------------------------------ */

let cityList = [];
let prayerData = [];
let todayData = null;
let tomorrowData = null;
let alertTimeout = null;

/* ------------------------------------------------------------------ */
/* DOM-Elemente (einmal holen)                                         */
/* ------------------------------------------------------------------ */

const $ = id => document.getElementById(id);

const cityNameElement = $("cityName");
const clockElement = $("clock");
const gregorianDateElement = $("gregorianDate");
const hijriDateElement = $("hijriDate");
const prayerTimesElement = $("prayerTimes");
const nextPrayerNameElement = $("nextPrayerName");
const countdownElement = $("countdown");
const statusElement = $("statusMessage");
const modalElement = $("settingsModal");
const searchElement = $("citySearch");
const resultsElement = $("searchResults");
const alertElement = $("prayerAlert");
const alertNameElement = $("alertPrayerName");
const alertTimeElement = $("alertPrayerTime");

/* ------------------------------------------------------------------ */
/* Hilfsfunktionen                                                     */
/* ------------------------------------------------------------------ */

function pad(value) {
    return String(value).padStart(2, "0");
}

function formatDate(date) {
    return pad(date.getDate()) + "." + pad(date.getMonth() + 1) + "." + date.getFullYear();
}

function getTodayString() {
    return formatDate(new Date());
}

function getTomorrowString() {
    const date = new Date();
    date.setDate(date.getDate() + 1);
    return formatDate(date);
}

function prayerDate(timeString, offsetDays = 0) {
    const [h, m] = timeString.split(":").map(Number);
    const now = new Date();

    return new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + offsetDays,
        h,
        m,
        0,
        0
    );
}

/* Vergleichsform für die Suche: groß, ohne Akzente, İ/ı → I */
function fold(text) {
    return String(text)
        .toLocaleUpperCase("tr-TR")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

function showStatus(message) {
    statusElement.textContent = message;
    statusElement.classList.remove("hidden");
}

function hideStatus() {
    statusElement.classList.add("hidden");
}

/* ------------------------------------------------------------------ */
/* Speicher                                                            */
/* ------------------------------------------------------------------ */

function getStoredCityId() {
    try {
        return localStorage.getItem("selectedCityId");
    } catch {
        return null;
    }
}

function saveCityId(cityId) {
    try {
        localStorage.setItem("selectedCityId", String(cityId));
    } catch (error) {
        console.warn("Stadt konnte nicht gespeichert werden:", error);
    }
}

function clearCityId() {
    try {
        localStorage.removeItem("selectedCityId");
    } catch { /* ignorieren */ }
}

function getLastTriggered() {
    try {
        return sessionStorage.getItem("lastTriggeredPrayer") || "";
    } catch {
        return "";
    }
}

function setLastTriggered(id) {
    try {
        sessionStorage.setItem("lastTriggeredPrayer", id);
    } catch { /* ignorieren */ }
}

function readCache(cityId) {
    try {
        const raw = localStorage.getItem("prayer_" + cityId);
        if (!raw) return null;

        const parsed = JSON.parse(raw);

        // altes Format: nur das Array ohne Zeitstempel → gilt als abgelaufen
        if (Array.isArray(parsed)) {
            return { savedAt: 0, data: parsed };
        }

        if (parsed && Array.isArray(parsed.data)) {
            return parsed;
        }
    } catch (error) {
        console.warn("Cache unlesbar:", error);
    }

    return null;
}

function writeCache(cityId, data) {
    try {
        localStorage.setItem(
            "prayer_" + cityId,
            JSON.stringify({ savedAt: Date.now(), data })
        );
    } catch (error) {
        console.warn("Cache konnte nicht geschrieben werden:", error);
    }
}

/* ------------------------------------------------------------------ */
/* Daten laden                                                         */
/* ------------------------------------------------------------------ */

async function loadCities() {
    const response = await fetch("diyanet_stadtliste.json");

    if (!response.ok) {
        throw new Error("Stadtliste konnte nicht geladen werden: " + response.status);
    }

    cityList = await response.json();

    // Suchtext einmal vorberechnen
    cityList.forEach(city => {
        city._search = fold(city.city);
    });
}

function findCity(cityId) {
    return cityList.find(city => String(city.id) === String(cityId));
}

async function fetchPrayerData(cityId) {
    const response = await fetch(API_BASE + cityId);

    if (!response.ok) {
        throw new Error("API-Fehler: " + response.status);
    }

    const data = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
        throw new Error("API lieferte keine Gebetszeiten");
    }

    return data;
}

/*
 * Lädt die Gebetszeiten. Der Cache wird nur genutzt, wenn er jünger
 * als 24 Stunden ist UND einen Eintrag für heute enthält. Schlägt der
 * Abruf fehl, wird ein vorhandener (auch alter) Cache als Notlösung benutzt.
 */
async function loadPrayerData(cityId) {
    const cached = readCache(cityId);

    const isFresh = cached && (Date.now() - cached.savedAt) < CACHE_MAX_AGE;
    const hasToday = cached && cached.data.some(
        item => item.MiladiTarihKisa === getTodayString()
    );

    if (isFresh && hasToday) {
        prayerData = cached.data;
        return;
    }

    try {
        prayerData = await fetchPrayerData(cityId);
        writeCache(cityId, prayerData);
    } catch (error) {
        if (cached && hasToday) {
            console.warn("Abruf fehlgeschlagen, nutze Cache:", error);
            prayerData = cached.data;
            return;
        }

        throw error;
    }
}

function findDays() {
    const today = getTodayString();
    const tomorrow = getTomorrowString();

    todayData = prayerData.find(item => item.MiladiTarihKisa === today) || null;
    tomorrowData = prayerData.find(item => item.MiladiTarihKisa === tomorrow) || null;
}

/* ------------------------------------------------------------------ */
/* Anzeige                                                             */
/* ------------------------------------------------------------------ */

function renderPrayerCards() {
    prayerTimesElement.replaceChildren();

    if (!todayData) return;

    PRAYER_NAMES.forEach(prayer => {
        const card = document.createElement("div");
        card.className = "prayerCard";
        card.dataset.key = prayer.key;

        const name = document.createElement("div");
        name.className = "prayerName";
        name.textContent = prayer.name;

        const time = document.createElement("div");
        time.className = "prayerTime";
        time.textContent = todayData[prayer.key];

        card.append(name, time);
        prayerTimesElement.appendChild(card);
    });
}

function updateDates() {
    gregorianDateElement.textContent = todayData ? todayData.MiladiTarihUzun : "--";
    hijriDateElement.textContent = todayData ? todayData.HicriTarihUzun : "--";
}

function resetCountdown() {
    nextPrayerNameElement.textContent = "-";
    countdownElement.textContent = "00:00:00";
}

function updateClock() {
    clockElement.textContent = new Date().toLocaleTimeString("de-DE");
    setTimeout(updateClock, 1000);
}

function showPrayerAlert(prayerName, prayerTime) {
    alertNameElement.textContent = prayerName;
    alertTimeElement.textContent = prayerTime;

    alertElement.classList.remove("hidden");

    clearTimeout(alertTimeout);
    alertTimeout = setTimeout(hidePrayerAlert, ALERT_DURATION);
}

function hidePrayerAlert() {
    clearTimeout(alertTimeout);
    alertElement.classList.add("hidden");
}

function updateNextPrayer() {
    if (!todayData) {
        resetCountdown();
        return;
    }

    const now = new Date();

    const prayers = PRAYER_NAMES.map(prayer => ({
        key: prayer.key,
        name: prayer.name,
        time: todayData[prayer.key],
        date: prayerDate(todayData[prayer.key])
    }));

    /* Alarm: auslösen, sobald die Zeit erreicht ist (mit Toleranz) */
    const todayString = getTodayString();

    prayers.forEach(prayer => {
        const elapsed = now - prayer.date;
        const triggerId = todayString + "_" + prayer.key;

        if (
            elapsed >= 0 &&
            elapsed < ALERT_WINDOW &&
            getLastTriggered() !== triggerId
        ) {
            setLastTriggered(triggerId);
            showPrayerAlert(prayer.name, prayer.time);
        }
    });

    /* Nächstes Gebet; nach Yatsı → İmsak von morgen */
    let next = prayers.find(prayer => prayer.date > now);

    if (!next) {
        const imsakTomorrow = tomorrowData
            ? prayerDate(tomorrowData.Imsak, 1)
            : prayerDate(todayData.Imsak, 1);

        next = {
            key: prayers[0].key,
            name: prayers[0].name,
            date: imsakTomorrow
        };
    }

    const diff = Math.max(0, next.date - now);

    const hours = pad(Math.floor(diff / 3600000));
    const minutes = pad(Math.floor((diff % 3600000) / 60000));
    const seconds = pad(Math.floor((diff % 60000) / 1000));

    nextPrayerNameElement.textContent = next.name;
    countdownElement.textContent = `${hours}:${minutes}:${seconds}`;

    /* Aktive Kachel: letztes bereits eingetretenes Gebet.
       Vor İmsak läuft noch Yatsı vom Vortag. */
    let activeIndex = -1;

    prayers.forEach((prayer, index) => {
        if (prayer.date <= now) activeIndex = index;
    });

    if (activeIndex < 0) activeIndex = prayers.length - 1;

    prayerTimesElement.querySelectorAll(".prayerCard").forEach((card, index) => {
        card.classList.toggle("active", index === activeIndex);
    });
}

function refreshDay() {
    findDays();
    renderPrayerCards();
    updateDates();
    updateNextPrayer();

    if (!todayData && prayerData.length > 0) {
        showStatus("Für heute liegen keine Gebetszeiten vor.");
    }
}

/* ------------------------------------------------------------------ */
/* Stadtauswahl                                                        */
/* ------------------------------------------------------------------ */

function openModal() {
    modalElement.classList.remove("hidden");
    searchElement.focus();
}

function closeModal() {
    modalElement.classList.add("hidden");
}

function renderSearchResults(text) {
    resultsElement.replaceChildren();

    if (text.trim().length < 2) return;

    const query = fold(text.trim());

    const matches = cityList
        .filter(city => city._search.includes(query))
        .slice(0, 50);

    if (matches.length === 0) {
        const empty = document.createElement("div");
        empty.className = "noResults";
        empty.textContent = "Keine Treffer";
        resultsElement.appendChild(empty);
        return;
    }

    matches.forEach(city => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "cityItem";
        item.textContent = city.city + " / " + city.state + " / " + city.country;

        item.addEventListener("click", async () => {
            saveCityId(city.id);
            closeModal();
            searchElement.value = "";
            resultsElement.replaceChildren();
            await initializeApp();
        });

        resultsElement.appendChild(item);
    });
}

function setupSearch() {
    searchElement.addEventListener("input", event => {
        renderSearchResults(event.target.value);
    });
}

function setupModal() {
    $("settingsButton").addEventListener("click", openModal);

    const closeButton = $("closeModal");
    if (closeButton) {
        closeButton.addEventListener("click", closeModal);
    }

    // Klick auf den dunklen Hintergrund schließt das Fenster
    modalElement.addEventListener("click", event => {
        if (event.target === modalElement) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    // Alarm per Klick schließen
    alertElement.addEventListener("click", hidePrayerAlert);
}

/* ------------------------------------------------------------------ */
/* Ablauf                                                              */
/* ------------------------------------------------------------------ */

async function initializeApp() {
    const cityId = getStoredCityId();

    // alte Anzeige leeren
    prayerData = [];
    todayData = null;
    tomorrowData = null;
    renderPrayerCards();
    updateDates();
    resetCountdown();

    if (!cityId) {
        cityNameElement.textContent = "Keine Stadt gewählt";
        showStatus("Bitte wähle eine Stadt aus.");
        openModal();
        return;
    }

    const city = findCity(cityId);

    if (!city) {
        // gespeicherte Stadt existiert nicht mehr in der Liste
        clearCityId();
        cityNameElement.textContent = "Keine Stadt gewählt";
        showStatus("Die gespeicherte Stadt wurde nicht gefunden. Bitte neu auswählen.");
        openModal();
        return;
    }

    cityNameElement.textContent = city.city + " / " + city.country;
    showStatus("Gebetszeiten werden geladen …");

    try {
        await loadPrayerData(cityId);
    } catch (error) {
        console.error(error);
        showStatus("Gebetszeiten konnten nicht geladen werden. Bitte Internetverbindung prüfen.");
        return;
    }

    hideStatus();
    refreshDay();
}

function startPrayerTimer() {
    updateNextPrayer();
    setInterval(updateNextPrayer, 1000);
}

async function reloadCurrentCity() {
    const cityId = getStoredCityId();

    if (!cityId || !findCity(cityId)) return;

    try {
        await loadPrayerData(cityId);
        hideStatus();
    } catch (error) {
        console.error("Aktualisierung fehlgeschlagen:", error);
    }

    refreshDay();
}

function scheduleDateChange() {
    const now = new Date();

    const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        1
    );

    setTimeout(async () => {
        await reloadCurrentCity();
        scheduleDateChange();
    }, nextMidnight - now);
}

/* Prüft regelmäßig, ob der Cache veraltet ist (Laden erfolgt nur dann) */
function scheduleBackgroundRefresh() {
    setInterval(reloadCurrentCity, REFRESH_CHECK_INTERVAL);
}

/* Bildschirm wach halten (nur über https oder localhost verfügbar) */
let wakeLock = null;

async function requestWakeLock() {
    if (!("wakeLock" in navigator) || wakeLock) return;

    try {
        wakeLock = await navigator.wakeLock.request("screen");
        wakeLock.addEventListener("release", () => {
            wakeLock = null;
        });
    } catch (error) {
        console.warn("Bildschirm-Sperre nicht möglich:", error);
    }
}

/* Smartphone: beim Zurückkehren in die App sofort aktualisieren */
function setupVisibility() {
    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible") return;

        requestWakeLock();
        updateNextPrayer();
        reloadCurrentCity();
    });

    // manche Browser erlauben die Sperre erst nach einer Berührung
    document.addEventListener("pointerdown", requestWakeLock);
}

async function main() {
    setupSearch();
    setupModal();
    setupVisibility();
    updateClock();
    requestWakeLock();

    try {
        await loadCities();
    } catch (error) {
        console.error(error);
        showStatus(
            "Stadtliste konnte nicht geladen werden. " +
            "Bei lokaler Nutzung die Seite über einen Webserver öffnen."
        );
        return;
    }

    await initializeApp();

    startPrayerTimer();
    scheduleDateChange();
    scheduleBackgroundRefresh();
}

/* PWA: Service Worker für den Offline-Betrieb (nur über https oder localhost) */
function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("sw.js").catch(error => {
        console.warn("Service Worker konnte nicht registriert werden:", error);
    });
}

window.addEventListener("load", () => {
    registerServiceWorker();
    main();
});
