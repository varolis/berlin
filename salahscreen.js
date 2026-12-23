"use strict";

/* ------------------------------------------------------------------ */
/* Konfiguration                                                       */
/* ------------------------------------------------------------------ */

const PRAYER_NAMES = [
    { key: "Imsak", name: "Sabah", icon: "rise" },
    { key: "Gunes", name: "Güneş", icon: "sun" },
    { key: "Ogle", name: "Öğle", icon: "sun" },
    { key: "Ikindi", name: "İkindi", icon: "rise" },
    { key: "Aksam", name: "Akşam", icon: "rise" },
    { key: "Yatsi", name: "Yatsı", icon: "moon" }
];

/* Symbole der Kacheln (SVG-Pfade) */
const PRAYER_ICONS = {
    rise: '<path d="M7 17a5 5 0 0 1 10 0M12 5v3.500M4.200 8.700l2.200 2.200M19.800 8.700l-2.200 2.200M1.500 17H4M20 17h2.500M3 21h18"/>',
    sun: '<circle cx="12" cy="12" r="4.500"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100"/>',
    moon: '<path fill="currentColor" stroke="none" d="M10 2.500A10 10 0 1 0 21.500 15 8.500 8.500 0 0 1 10 2.500zM16 4l.7 1.800 1.800.7-1.800.7L16 9l-.7-1.800-1.800-.7 1.800-.7zM20.500 9l.5 1.300 1.300.5-1.300.5-.5 1.300-.5-1.300-1.300-.5 1.300-.5z"/>'
};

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
const clockTimeElement = $("clockTime");
const clockSecondsElement = $("clockSeconds");
const gregorianDateElement = $("gregorianDate");
const hijriDateElement = $("hijriDate");
const prayerTimesElement = $("prayerTimes");
const nextPrayerNameElement = $("nextPrayerName");
const nextLabelElement = $("nextLabelText");
const countdownElement = $("countdown");
const progressElement = $("progressBar");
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

/* "BERLIN" → "Berlin". Nur türkische Orte unterscheiden in der Liste I und İ. */
function formatPlace(text, country) {
    const lower = country === "TÜRKİYE"
        ? text.toLocaleLowerCase("tr-TR")
        : text.replace(/İ/g, "I").toLowerCase();

    return lower.replace(/(^|[^\p{L}\p{M}'’])(\p{L})/gu, (match, before, letter) =>
        before + (country === "TÜRKİYE" ? letter.toLocaleUpperCase("tr-TR") : letter.toUpperCase())
    );
}

/* Güneş (Sonnenaufgang) ist kein Gebet, daher ohne "Namazı" */
function prayerTitle(prayer) {
    return prayer.key === "Gunes" ? prayer.name : prayer.name + " Namazı";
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
        console.warn("Şehir kaydedilemedi:", error);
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
        console.warn("Önbellek okunamadı:", error);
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
        console.warn("Önbelleğe yazılamadı:", error);
    }
}

/* ------------------------------------------------------------------ */
/* Daten laden                                                         */
/* ------------------------------------------------------------------ */

async function loadCities() {
    const response = await fetch("diyanet_stadtliste.json");

    if (!response.ok) {
        throw new Error("Şehir listesi yüklenemedi: " + response.status);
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
        throw new Error("API hatası: " + response.status);
    }

    const data = await response.json();

    if (!Array.isArray(data) || data.length === 0) {
        throw new Error("API namaz vakti döndürmedi");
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
            console.warn("Veri alınamadı, önbellek kullanılıyor:", error);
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

        const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        icon.setAttribute("viewBox", "0 0 24 24");
        icon.setAttribute("aria-hidden", "true");
        icon.setAttribute("class", "prayerIcon " + prayer.icon);
        icon.innerHTML = PRAYER_ICONS[prayer.icon];

        const name = document.createElement("div");
        name.className = "prayerName";
        name.textContent = prayerTitle(prayer);

        const time = document.createElement("div");
        time.className = "prayerTime";
        time.textContent = todayData[prayer.key];

        card.append(icon, name, time);
        prayerTimesElement.appendChild(card);
    });
}

function updateDates() {
    // "23 Aralık 2026 Çarşamba" → "23 Aralık 2026, Çarşamba"
    gregorianDateElement.textContent = todayData
        ? todayData.MiladiTarihUzun.replace(/(\d{4}) (?=\p{L})/u, "$1, ")
        : "--";
    hijriDateElement.textContent = todayData ? todayData.HicriTarihUzun + " هـ" : "--";
}

function resetCountdown() {
    nextPrayerNameElement.textContent = "-";
    countdownElement.textContent = "00:00:00";
    progressElement.style.width = "0";
}

function updateClock() {
    const now = new Date();

    clockTimeElement.textContent = pad(now.getHours()) + ":" + pad(now.getMinutes());
    clockSecondsElement.textContent = ":" + pad(now.getSeconds());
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
        title: prayerTitle(prayer),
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

            // Ton nur starten, wenn der Beginn nicht schon zu lange zurückliegt
            if (elapsed < ADHAN_MAX_DELAY) {
                playAdhanIfEnabled(prayer.key);
            }

            // Smartswitch-Adresse im Hintergrund aufrufen
            triggerSwitchIfEnabled(prayer.key, prayer.name);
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
            title: prayers[0].title,
            date: imsakTomorrow
        };
    }

    const diff = Math.max(0, next.date - now);

    const hours = pad(Math.floor(diff / 3600000));
    const minutes = pad(Math.floor((diff % 3600000) / 60000));
    const seconds = pad(Math.floor((diff % 60000) / 1000));

    nextLabelElement.textContent = next.key === "Gunes" ? "Bir Sonraki Vakit" : "Bir Sonraki Namaz";
    nextPrayerNameElement.textContent = next.title;
    countdownElement.textContent = `${hours}:${minutes}:${seconds}`;

    /* Balken: verstrichener Anteil seit der vorigen Zeit.
       Vor der ersten Zeit des Tages zählt Yatsı vom Vortag. */
    const previous = prayers.filter(prayer => prayer.date <= now).pop();
    const start = previous ? previous.date : prayerDate(todayData.Yatsi, -1);
    const elapsedShare = (now - start) / (next.date - start);

    progressElement.style.width = Math.min(100, Math.max(0, elapsedShare * 100)).toFixed(1) + "%";

    /* Hervorgehobene Kachel: die aktuelle, also zuletzt eingetretene Zeit.
       Vor der ersten Zeit des Tages läuft noch Yatsı vom Vortag. */
    const currentKey = previous ? previous.key : "Yatsi";

    prayerTimesElement.querySelectorAll(".prayerCard").forEach(card => {
        card.classList.toggle("active", card.dataset.key === currentKey);
    });
}

function refreshDay() {
    findDays();
    renderPrayerCards();
    updateDates();
    updateNextPrayer();

    if (!todayData && prayerData.length > 0) {
        showStatus("Bugün için namaz vakti bulunamadı.");
    }
}

/* ------------------------------------------------------------------ */
/* Stadtauswahl                                                        */
/* ------------------------------------------------------------------ */

/* Kurzinfo in der zugeklappten Kopfzeile jedes Bereichs */
function updateSectionSummaries() {
    const audioCount = AUDIO_PRAYERS.filter(prayer => audioSettings.enabled[prayer.key]).length;

    const switchCount = PRAYER_NAMES.filter(prayer =>
        switchSettings.enabled[prayer.key] &&
        parseSwitchUrl(switchSettings.urls[prayer.key] || "")
    ).length;

    const city = findCity(getStoredCityId());

    $("audioInfo").textContent = audioCount ? audioCount + " vakit açık" : "kapalı";
    $("switchInfo").textContent = switchCount ? switchCount + " vakit aktif" : "kapalı";
    $("cityInfo").textContent = city ? city.city : "seçilmedi";
}

function getSettingsSections() {
    return Array.from(document.querySelectorAll("#settingsModal details.settingsSection"));
}

// Akkordeon: nur ein Bereich darf gleichzeitig aufgeklappt sein
function setupAccordion() {
    getSettingsSections().forEach(section => {
        section.addEventListener("toggle", () => {
            if (!section.open) return;
            getSettingsSections().forEach(other => {
                if (other !== section) other.open = false;
            });
        });
    });
}

function openModal() {
    modalElement.classList.remove("hidden");
    updateSectionSummaries();

    // beim Öffnen zunächst alle Bereiche zuklappen
    getSettingsSections().forEach(section => {
        section.open = false;
    });

    // ohne gültige Stadt: Städte-Bereich gleich aufklappen
    if (!findCity(getStoredCityId())) {
        $("citySettings").open = true;
        searchElement.focus();
    }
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
        empty.textContent = "Sonuç yok";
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

    setupAccordion();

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
/* Stadt für das Wetter (indexweather.html)                            */
/* ------------------------------------------------------------------ */

/*
 * Die Stadtliste enthält keine Koordinaten. Sie werden deshalb so bestimmt:
 * 1. Aus Sonnenauf- und -untergang der geladenen Gebetszeiten ergibt sich
 *    die ungefähre Lage (Fehler meist um 10 km).
 * 2. stadt_koordinaten.json (Daten: GeoNames, CC BY 4.0) enthält je Stadt-ID
 *    alle gleichnamigen Orte. Der nächstgelegene davon wird übernommen.
 *    Gibt es keinen in der Nähe, gilt die berechnete Lage.
 */

const WEATHER_CITY_KEY = "weatherCity";     // wird von wetter-widget.html gelesen
const PLACE_MAX_DISTANCE = 50;              // km
const RAD = Math.PI / 180;

let placeList = null;

/* Deklination (rad) und Zeitgleichung (Minuten) für einen Zeitpunkt */
function sunPosition(time) {
    const days = time / 86400000 - 10957.5;  // Tage seit 1.1.2000, 12 Uhr UTC
    const anomaly = (357.529 + 0.98560028 * days) * RAD;
    const meanLongitude = 280.459 + 0.98564736 * days;
    const longitude = (
        meanLongitude + 1.915 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly)
    ) * RAD;
    const tilt = 23.439 * RAD;
    const ascension = Math.atan2(
        Math.cos(tilt) * Math.sin(longitude),
        Math.cos(longitude)
    ) / RAD;

    return {
        declination: Math.asin(Math.sin(tilt) * Math.sin(longitude)),
        equation: 4 * normalizeDegrees(meanLongitude - ascension)
    };
}

/* Winkel in den Bereich -180 bis 180 Grad bringen */
function normalizeDegrees(value) {
    return ((value + 180) % 360 + 360) % 360 - 180;
}

function parseMinutes(text) {
    const match = /^(\d{1,2}):(\d{2})$/.exec(text || "");
    return match ? Number(match[1]) * 60 + Number(match[2]) : NaN;
}

/* Lage aus den Sonnenzeiten; null, wenn es keine gibt (z. B. Polarnacht) */
function estimatePosition(data) {
    const longitudes = [];
    const days = [];

    data.forEach(item => {
        const date = /^(\d{4})-(\d{2})-(\d{2})T.*([+-])(\d{2}):(\d{2})$/
            .exec(item.MiladiTarihUzunIso8601 || "");
        const sunrise = parseMinutes(item.GunesDogus);
        let sunset = parseMinutes(item.GunesBatis);

        if (!date || isNaN(sunrise) || isNaN(sunset) || sunrise === sunset) return;
        if (sunset < sunrise) sunset += 24 * 60;

        const offset = (date[4] === "-" ? -1 : 1) * (Number(date[5]) * 60 + Number(date[6]));
        const noon = (sunrise + sunset) / 2 - offset;   // Minuten UTC
        const sun = sunPosition(
            Date.UTC(Number(date[1]), Number(date[2]) - 1, Number(date[3])) + noon * 60000
        );

        longitudes.push(normalizeDegrees((720 - noon - sun.equation) / 4));
        days.push({ declination: sun.declination, halfDay: (sunset - sunrise) / 8 * RAD });
    });

    if (days.length < 5) return null;

    // Breitengrad suchen, der am besten zu allen Tageslängen passt
    const error = latitude => days.reduce((sum, day) => {
        const cosine = (Math.sin(-0.833 * RAD) - Math.sin(latitude * RAD) * Math.sin(day.declination)) /
            (Math.cos(latitude * RAD) * Math.cos(day.declination));
        const halfDay = Math.acos(Math.min(1, Math.max(-1, cosine)));

        return sum + (halfDay - day.halfDay) ** 2;
    }, 0);

    let lat = 0;

    for (let test = -72; test <= 72; test += 0.5) {
        if (error(test) < error(lat)) lat = test;
    }

    for (let step = 0.25; step > 0.005; step /= 2) {
        if (error(lat - step) < error(lat)) lat -= step;
        else if (error(lat + step) < error(lat)) lat += step;
    }

    longitudes.sort((a, b) => a - b);

    return { lat, lon: longitudes[Math.floor(longitudes.length / 2)] };
}

function distanceKm(a, b) {
    return 111.2 * Math.hypot(
        a.lat - b.lat,
        normalizeDegrees(a.lon - b.lon) * Math.cos(a.lat * RAD)
    );
}

async function loadPlaces(cityId) {
    if (!placeList) {
        try {
            const response = await fetch("stadt_koordinaten.json");
            if (!response.ok) throw new Error(String(response.status));
            placeList = await response.json();
        } catch (error) {
            console.warn("Koordinatenliste nicht geladen:", error);
        }
    }

    const values = (placeList && placeList[cityId]) || [];
    const places = [];

    for (let i = 0; i < values.length; i += 2) {
        places.push({ lat: values[i], lon: values[i + 1] });
    }

    return places;
}

async function findPosition(cityId, data) {
    if (data.length === 0) return null;

    const places = await loadPlaces(cityId);
    const estimate = estimatePosition(data);

    if (!estimate) {
        // Polargebiet ohne Sonnenauf-/untergang: nur bei eindeutigem Ort
        const polar = places.filter(place => Math.abs(place.lat) > 60);
        return polar.length === 1 ? polar[0] : null;
    }

    places.sort((a, b) => distanceKm(estimate, a) - distanceKm(estimate, b));

    return places.length && distanceKm(estimate, places[0]) <= PLACE_MAX_DISTANCE
        ? places[0]
        : estimate;
}

function readWeatherCity() {
    try {
        return JSON.parse(localStorage.getItem(WEATHER_CITY_KEY));
    } catch {
        return null;
    }
}

/* Stadt fürs Wetter speichern und, falls eingebettet, sofort melden */
async function updateWeatherCity(city) {
    const id = String(city.id);
    const known = readWeatherCity();
    let position = known && known.id === id && known.lat !== null ? known : null;

    if (!position) position = await findPosition(id, prayerData);

    // inzwischen wurde eine andere Stadt gewählt
    if (getStoredCityId() !== id) return;

    const weatherCity = {
        id,
        city: formatPlace(city.city, city.country),
        lat: position ? Number(position.lat.toFixed(2)) : null,
        lon: position ? Number(position.lon.toFixed(2)) : null
    };

    try {
        localStorage.setItem(WEATHER_CITY_KEY, JSON.stringify(weatherCity));
    } catch (error) {
        console.warn("Hava durumu şehri kaydedilemedi:", error);
    }

    if (window.parent !== window) {
        window.parent.postMessage({ type: "setCity", ...weatherCity }, "*");
    }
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
        cityNameElement.textContent = "Şehir seçilmedi";
        showStatus("Lütfen bir şehir seçin.");
        openModal();
        return;
    }

    const city = findCity(cityId);

    if (!city) {
        // gespeicherte Stadt existiert nicht mehr in der Liste
        clearCityId();
        cityNameElement.textContent = "Şehir seçilmedi";
        showStatus("Kayıtlı şehir bulunamadı. Lütfen yeniden seçin.");
        openModal();
        return;
    }

    cityNameElement.textContent =
        formatPlace(city.city, city.country) + ", " + formatPlace(city.country, city.country);
    updateSectionSummaries();
    showStatus("Namaz vakitleri yükleniyor …");

    try {
        await loadPrayerData(cityId);
    } catch (error) {
        console.error(error);
        showStatus("Namaz vakitleri yüklenemedi. Lütfen internet bağlantısını kontrol edin.");
        updateWeatherCity(city);
        return;
    }

    hideStatus();
    refreshDay();
    updateAudioHint();
    updateWeatherCity(city);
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
        updateWeatherCity(findCity(cityId));
    } catch (error) {
        console.error("Güncelleme başarısız:", error);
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

/* ------------------------------------------------------------------ */
/* Ezan-Ton                                                            */
/* ------------------------------------------------------------------ */

const AUDIO_PRAYERS = PRAYER_NAMES.filter(prayer => prayer.key !== "Gunes");
const DEFAULT_AUDIO = "ezan.mp3";
const ADHAN_MAX_DELAY = 20 * 1000;           // später als 20 s nach Beginn: kein Ton mehr
const MAX_AUDIO_SIZE = 25 * 1024 * 1024;     // 25 MB pro eigener Datei
const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const AUDIO_HINT = "🔔 Ezan sesi açık. Çalabilmesi için lütfen ekrana bir kez dokunun.";

const adhanAudio = new Audio();
adhanAudio.preload = "auto";

let audioSettings = loadAudioSettings();
let currentBlobUrl = null;
let audioUnlocked = false;

function loadAudioSettings() {
    try {
        const raw = localStorage.getItem("audioSettings");

        if (raw) {
            const parsed = JSON.parse(raw);

            return {
                volume: typeof parsed.volume === "number" ? parsed.volume : 1,
                enabled: parsed.enabled || {},
                names: parsed.names || {}
            };
        }
    } catch { /* Standardwerte */ }

    return { volume: 1, enabled: {}, names: {} };
}

function saveAudioSettings() {
    try {
        localStorage.setItem("audioSettings", JSON.stringify(audioSettings));
    } catch (error) {
        console.warn("Ses ayarları kaydedilemedi:", error);
    }
}

/* Eigene Audiodateien liegen in IndexedDB (zu groß für localStorage) */
function openAudioDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open("praytime", 1);

        request.onupgradeneeded = () => request.result.createObjectStore("files");
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function audioDbRun(mode, action) {
    const db = await openAudioDb();

    return new Promise((resolve, reject) => {
        const tx = db.transaction("files", mode);
        const request = action(tx.objectStore("files"));

        tx.oncomplete = () => resolve(request.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

const audioDbGet = key => audioDbRun("readonly", store => store.get(key));
const audioDbSet = (key, value) => audioDbRun("readwrite", store => store.put(value, key));
const audioDbDelete = key => audioDbRun("readwrite", store => store.delete(key));

function showTemporaryStatus(message) {
    showStatus(message);

    setTimeout(() => {
        if (statusElement.textContent === message) hideStatus();
    }, 8000);
}

function anyAudioEnabled() {
    return AUDIO_PRAYERS.some(prayer => audioSettings.enabled[prayer.key]);
}

/* Hinweis, solange der Browser den Ton noch nicht freigegeben hat */
function updateAudioHint() {
    const needsHint = anyAudioEnabled() && !audioUnlocked;

    if (needsHint && statusElement.classList.contains("hidden")) {
        showStatus(AUDIO_HINT);
    } else if (!needsHint && statusElement.textContent === AUDIO_HINT) {
        hideStatus();
    }
}

/* Browser erlauben Ton erst nach einer Berührung: beim ersten Tippen freischalten */
function unlockAudio() {
    if (audioUnlocked || !adhanAudio.paused) return;

    adhanAudio.src = SILENT_WAV;
    adhanAudio.muted = true;

    adhanAudio.play()
        .then(() => {
            if (adhanAudio.src === SILENT_WAV) {
                adhanAudio.pause();
                adhanAudio.muted = false;
            }

            audioUnlocked = true;
            updateAudioHint();
        })
        .catch(() => {
            adhanAudio.muted = false;
        });
}

function releaseBlobUrl() {
    if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = null;
    }
}

function syncStopButton() {
    const playing = !adhanAudio.paused && adhanAudio.src !== SILENT_WAV;
    $("stopAudioButton").classList.toggle("hidden", !playing);
}

function stopAdhan() {
    adhanAudio.pause();

    try {
        adhanAudio.currentTime = 0;
    } catch { /* ohne Quelle nicht möglich */ }

    syncStopButton();
}

async function playAdhan(key) {
    stopAdhan();
    releaseBlobUrl();

    let source = DEFAULT_AUDIO;

    try {
        const blob = await audioDbGet("audio_" + key);

        if (blob) {
            currentBlobUrl = URL.createObjectURL(blob);
            source = currentBlobUrl;
        }
    } catch (error) {
        console.warn("Kendi ses dosyası okunamadı:", error);
    }

    adhanAudio.src = source;
    adhanAudio.muted = false;
    adhanAudio.volume = audioSettings.volume;

    try {
        await adhanAudio.play();
        audioUnlocked = true;
        updateAudioHint();
    } catch (error) {
        console.warn("Ses başlatılamadı:", error);

        if (error.name === "NotAllowedError") {
            showTemporaryStatus("Tarayıcı sesi engelliyor. Lütfen ekrana bir kez dokunun.");
        } else if (error.name === "NotSupportedError") {
            showTemporaryStatus("Ses dosyası bulunamadı veya çalınamıyor. Ayarlardan bir dosya seçin.");
        }
    }
}

function playAdhanIfEnabled(key) {
    if (key === "Gunes" || !audioSettings.enabled[key]) return;

    playAdhan(key);
}

function setupAudio() {
    const container = $("audioRows");
    const fileInput = $("audioFile");
    const volumeInput = $("audioVolume");
    const rowUpdaters = {};
    let pickKey = null;

    const makeButton = (text, label) => {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = text;
        button.setAttribute("aria-label", label);
        button.title = label;
        return button;
    };

    AUDIO_PRAYERS.forEach(prayer => {
        const row = document.createElement("div");
        row.className = "audioRow";

        const label = document.createElement("label");
        label.className = "audioCheck";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = !!audioSettings.enabled[prayer.key];

        checkbox.addEventListener("change", () => {
            audioSettings.enabled[prayer.key] = checkbox.checked;
            saveAudioSettings();
            updateAudioHint();
            updateSectionSummaries();
        });

        label.append(checkbox, document.createTextNode(prayer.name));

        const fileName = document.createElement("span");
        fileName.className = "audioFileName";

        const pick = makeButton("📁", "Kendi ses dosyanı seç");
        const reset = makeButton("✕", "Varsayılan dosyayı kullan");
        const test = makeButton("▶", "Sesi dene");

        rowUpdaters[prayer.key] = () => {
            const name = audioSettings.names[prayer.key];

            fileName.textContent = name || "Varsayılan";
            reset.classList.toggle("hidden", !name);
        };

        rowUpdaters[prayer.key]();

        pick.addEventListener("click", () => {
            pickKey = prayer.key;
            fileInput.value = "";
            fileInput.click();
        });

        reset.addEventListener("click", async () => {
            try {
                await audioDbDelete("audio_" + prayer.key);
            } catch (error) {
                console.warn(error);
            }

            delete audioSettings.names[prayer.key];
            saveAudioSettings();
            rowUpdaters[prayer.key]();
        });

        test.addEventListener("click", () => playAdhan(prayer.key));

        row.append(label, fileName, pick, reset, test);
        container.appendChild(row);
    });

    fileInput.addEventListener("change", async () => {
        const file = fileInput.files[0];

        if (!file || !pickKey) return;

        if (file.size > MAX_AUDIO_SIZE) {
            showTemporaryStatus("Dosya çok büyük (en fazla 25 MB).");
            return;
        }

        try {
            await audioDbSet("audio_" + pickKey, file);
            audioSettings.names[pickKey] = file.name;
            saveAudioSettings();
            rowUpdaters[pickKey]();
        } catch (error) {
            console.error(error);
            showTemporaryStatus("Dosya kaydedilemedi.");
        }
    });

    volumeInput.value = audioSettings.volume;

    volumeInput.addEventListener("input", () => {
        audioSettings.volume = parseFloat(volumeInput.value);
        adhanAudio.volume = audioSettings.volume;
        saveAudioSettings();
    });

    $("stopAudioButton").addEventListener("click", stopAdhan);

    ["play", "pause", "ended", "emptied"].forEach(name => {
        adhanAudio.addEventListener(name, syncStopButton);
    });

    adhanAudio.addEventListener("ended", releaseBlobUrl);

    // erste Berührung schaltet den Ton im Browser frei
    document.addEventListener("pointerdown", unlockAudio);

    updateAudioHint();
}

/* ------------------------------------------------------------------ */
/* Smartswitch (Adresaufruf zur Gebetszeit)                            */
/* ------------------------------------------------------------------ */

const SWITCH_TIMEOUT = 10 * 1000;       // Abbruch nach 10 s
const SWITCH_RETRY_DELAY = 3 * 1000;    // ein zweiter Versuch nach 3 s

let switchSettings = loadSwitchSettings();

function loadSwitchSettings() {
    try {
        const raw = localStorage.getItem("switchSettings");

        if (raw) {
            const parsed = JSON.parse(raw);

            return {
                enabled: parsed.enabled || {},
                urls: parsed.urls || {}
            };
        }
    } catch { /* Standardwerte */ }

    return { enabled: {}, urls: {} };
}

function saveSwitchSettings() {
    try {
        localStorage.setItem("switchSettings", JSON.stringify(switchSettings));
    } catch (error) {
        console.warn("Smartswitch ayarları kaydedilemedi:", error);
    }
}

function parseSwitchUrl(value) {
    try {
        const url = new URL(String(value).trim());

        return (url.protocol === "http:" || url.protocol === "https:") ? url : null;
    } catch {
        return null;
    }
}

/* https-Seiten dürfen keine http-Adressen aufrufen (außer localhost) */
function isMixedContent(url, pageProtocol = location.protocol) {
    if (pageProtocol !== "https:" || url.protocol !== "http:") return false;

    return !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

function updateSwitchWarning() {
    const risky = PRAYER_NAMES.some(prayer => {
        if (!switchSettings.enabled[prayer.key]) return false;

        const url = parseSwitchUrl(switchSettings.urls[prayer.key] || "");

        return url && isMixedContent(url);
    });

    $("switchWarning").classList.toggle("hidden", !risky);
}

/*
 * Der Aufruf läuft im Hintergrund (fetch, keine Navigation).
 * "no-cors": Die Anfrage wird gesendet, auch wenn der Server keine
 * CORS-Header liefert. Die Antwort selbst ist dann nicht lesbar.
 */
async function sendSwitchRequest(address) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), SWITCH_TIMEOUT);

    try {
        await fetch(address, {
            method: "GET",
            mode: "no-cors",
            cache: "no-store",
            credentials: "omit",
            referrerPolicy: "no-referrer",
            signal: controller.signal
        });

        return true;
    } catch (error) {
        console.warn("Smartswitch isteği gönderilemedi:", error.name);
        return false;
    } finally {
        clearTimeout(timer);
    }
}

async function sendSwitchWithRetry(address) {
    if (await sendSwitchRequest(address)) return true;

    await new Promise(resolve => setTimeout(resolve, SWITCH_RETRY_DELAY));

    return sendSwitchRequest(address);
}

async function triggerSwitchIfEnabled(key, name) {
    if (!switchSettings.enabled[key]) return;

    const address = switchSettings.urls[key];

    if (!address || !parseSwitchUrl(address)) return;

    const ok = await sendSwitchWithRetry(address);

    showTemporaryStatus(
        ok
            ? "⚡ " + name + ": Smartswitch isteği gönderildi."
            : "⚠ " + name + ": Smartswitch isteği gönderilemedi."
    );
}

function setupSwitch() {
    const container = $("switchRows");

    PRAYER_NAMES.forEach(prayer => {
        const key = prayer.key;

        const row = document.createElement("div");
        row.className = "switchRow";

        const label = document.createElement("label");
        label.className = "audioCheck";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = !!switchSettings.enabled[key];

        label.append(checkbox, document.createTextNode(prayer.name));

        const input = document.createElement("input");
        input.type = "url";
        input.className = "switchUrl";
        input.placeholder = "https://...";
        input.value = switchSettings.urls[key] || "";
        input.autocomplete = "off";
        input.spellcheck = false;
        input.inputMode = "url";
        input.setAttribute("aria-label", prayer.name + " Smartswitch adresi");

        const test = document.createElement("button");
        test.type = "button";
        test.textContent = "▶";
        test.title = "Adresi dene";
        test.setAttribute("aria-label", "Adresi dene");

        const invalidMessage = () => {
            input.classList.add("invalid");
            showTemporaryStatus("Geçerli bir adres girin (http:// veya https:// ile başlamalı).");
        };

        const commit = () => {
            const value = input.value.trim();

            if (!value) {
                delete switchSettings.urls[key];
                input.classList.remove("invalid");
            } else if (!parseSwitchUrl(value)) {
                invalidMessage();
                return;
            } else {
                input.classList.remove("invalid");
                switchSettings.urls[key] = value;

                // erste gültige Adresse schaltet die Zeile automatisch ein
                if (switchSettings.enabled[key] === undefined) {
                    switchSettings.enabled[key] = true;
                    checkbox.checked = true;
                }
            }

            saveSwitchSettings();
            updateSwitchWarning();
            updateSectionSummaries();
        };

        input.addEventListener("change", commit);

        checkbox.addEventListener("change", () => {
            switchSettings.enabled[key] = checkbox.checked;
            saveSwitchSettings();
            updateSwitchWarning();
            updateSectionSummaries();

            if (checkbox.checked && !input.value.trim()) input.focus();
        });

        test.addEventListener("click", async () => {
            const value = input.value.trim();

            if (!parseSwitchUrl(value)) {
                invalidMessage();
                return;
            }

            const ok = await sendSwitchRequest(value);

            showTemporaryStatus(
                ok
                    ? "⚡ " + prayer.name + ": Deneme isteği gönderildi."
                    : "⚠ " + prayer.name + ": İstek gönderilemedi."
            );
        });

        row.append(label, input, test);
        container.appendChild(row);
    });

    updateSwitchWarning();
    updateSectionSummaries();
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
        console.warn("Ekran kilidi engellenemedi:", error);
    }
}

/* WLAN-Symbol: durchgestrichen, solange das Gerät offline ist */
function setupNetworkIcon() {
    const update = () => $("networkIcon").classList.toggle("offline", !navigator.onLine);

    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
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

/* ------------------------------------------------------------------ */
/* Vollbild                                                            */
/* ------------------------------------------------------------------ */

function getFullscreenElement() {
    return document.fullscreenElement || document.webkitFullscreenElement || null;
}

function isFullscreenSupported() {
    const root = document.documentElement;
    return !!(
        (document.fullscreenEnabled && root.requestFullscreen) ||
        (document.webkitFullscreenEnabled && root.webkitRequestFullscreen)
    );
}

// läuft die Seite schon als installierte App im Vollbild, ist der Button überflüssig
function isInstalledApp() {
    // Im per Button ausgelösten Vollbild meldet der Browser selbst
    // "display-mode: fullscreen" - das zählt nicht als installierte App
    return (
        (!getFullscreenElement() && window.matchMedia("(display-mode: fullscreen)").matches) ||
        window.matchMedia("(display-mode: standalone)").matches ||
        window.navigator.standalone === true
    );
}

async function toggleFullscreen() {
    try {
        if (getFullscreenElement()) {
            if (document.exitFullscreen) await document.exitFullscreen();
            else document.webkitExitFullscreen();
        } else {
            const root = document.documentElement;
            if (root.requestFullscreen) await root.requestFullscreen();
            else root.webkitRequestFullscreen();
        }
    } catch (error) {
        console.warn("Tam ekran açılamadı:", error);
    }
}

function updateFullscreenButton() {
    $("fullscreenInfo").textContent = getFullscreenElement() ? "açık" : "kapalı";
}

function setupFullscreen() {
    const button = $("fullscreenButton");

    // Eingebettet (indexweather.html mit iFrames): die Elternseite löst das Vollbild
    // aus, damit auch die Wetter-Leiste sichtbar bleibt
    if (window.parent !== window) {
        window.addEventListener("message", event => {
            if (event.source !== window.parent) return;

            const data = event.data;
            if (!data || data.type !== "fullscreenState") return;

            button.classList.toggle("hidden", !data.supported);
            $("fullscreenInfo").textContent = data.active ? "açık" : "kapalı";
        });

        button.addEventListener("click", () => {
            window.parent.postMessage({ type: "toggleFullscreen" }, "*");
        });

        window.parent.postMessage({ type: "fullscreenReady" }, "*");
        return;
    }

    // Button nur zeigen, wenn der Browser Vollbild kann (z. B. nicht iPhone-Safari)
    if (!isFullscreenSupported() || isInstalledApp()) return;

    button.classList.remove("hidden");
    button.addEventListener("click", toggleFullscreen);

    document.addEventListener("fullscreenchange", updateFullscreenButton);
    document.addEventListener("webkitfullscreenchange", updateFullscreenButton);
    updateFullscreenButton();
}

async function main() {
    setupSearch();
    setupModal();
    setupFullscreen();
    setupVisibility();
    setupNetworkIcon();
    setupAudio();
    setupSwitch();
    updateClock();
    requestWakeLock();

    try {
        await loadCities();
    } catch (error) {
        console.error(error);
        showStatus(
            "Şehir listesi yüklenemedi. " +
            "Yerel kullanımda sayfayı bir web sunucusu üzerinden açın."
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
        console.warn("Service Worker kaydedilemedi:", error);
    });
}

window.addEventListener("load", () => {
    registerServiceWorker();
    main();
});
