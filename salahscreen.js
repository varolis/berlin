"use strict";

/* ------------------------------------------------------------------ */
/* Konfiguration                                                       */
/* ------------------------------------------------------------------ */

const PRAYER_NAMES = [
    { key: "Imsak", name: "Fajr", icon: "rise" },
    { key: "Gunes", name: "Sunrise", icon: "sun" },
    { key: "Ogle", name: "Dhuhr", icon: "sun" },
    { key: "Ikindi", name: "Asr", icon: "rise" },
    { key: "Aksam", name: "Maghrib", icon: "rise" },
    { key: "Yatsi", name: "Isha", icon: "moon" }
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

/* Ländernamen der Stadtliste → Ländercode, damit der Browser sie übersetzen kann */
const COUNTRY_CODES = {
    "ABD": "US", "AFGANISTAN": "AF", "ALMANYA": "DE", "ANDORRA": "AD", "ANGOLA": "AO",
    "ANGUILLA": "AI", "ANTIGUA VE BARBUDA": "AG", "ARJANTIN": "AR", "ARNAVUTLUK": "AL",
    "ARUBA": "AW", "AVUSTRALYA": "AU", "AVUSTURYA": "AT", "AZERBAYCAN": "AZ",
    "BAHAMALAR": "BS", "BAHREYN": "BH", "BANGLADES": "BD", "BARBADOS": "BB", "BELARUS": "BY",
    "BELCIKA": "BE", "BELIZE": "BZ", "BENIN": "BJ", "BERMUDA": "BM",
    "BIRLESIK ARAP EMIRLIGI": "AE", "BOLIVYA": "BO", "BOSNA HERSEK": "BA", "BOTSVANA": "BW",
    "BREZILYA": "BR", "BRUNEI": "BN", "BULGARISTAN": "BG", "BURKINA FASO": "BF",
    "MYANMAR": "MM", "BURUNDI": "BI", "BUTAN": "BT", "CAD": "TD", "CEK CUMHURIYETI": "CZ",
    "CEZAYIR": "DZ", "CIBUTI": "DJ", "CIN": "CN", "DANIMARKA": "DK",
    "DEMOKRATIK KONGO CUMHURIYETI": "CD", "DOGU TIMOR": "TL", "DOMINIK": "DM",
    "DOMINIK CUMHURIYETI": "DO", "EKVATOR": "EC", "EKVATOR GINESI": "GQ", "EL SALVADOR": "SV",
    "ENDONEZYA": "ID", "ERITRE": "ER", "ERMENISTAN": "AM", "ESTONYA": "EE", "ETYOPYA": "ET",
    "FAS": "MA", "FIJI": "FJ", "FILDISI SAHILI": "CI", "FILIPINLER": "PH", "FILISTIN": "PS",
    "FINLANDIYA": "FI", "FRANSA": "FR", "GABON": "GA", "GAMBIYA": "GM", "GANA": "GH",
    "GINE": "GN", "GRANADA": "GD", "GRONLAND": "GL", "GUADELOPE": "GP", "GUAM ADASI": "GU",
    "GUATEMALA": "GT", "GUNEY AFRIKA": "ZA", "GUNEY KORE": "KR", "GURCISTAN": "GE",
    "GUYANA": "GY", "HAITI": "HT", "HINDISTAN": "IN", "HIRVATISTAN": "HR", "HOLLANDA": "NL",
    "HONDURAS": "HN", "HONG KONG": "HK", "INGILTERE": "GB", "IRAK": "IQ", "IRAN": "IR",
    "IRLANDA": "IE", "ISPANYA": "ES", "ISRAIL": "IL", "ISVEC": "SE", "ISVICRE": "CH",
    "ITALYA": "IT", "IZLANDA": "IS", "JAMAIKA": "JM", "JAPONYA": "JP", "KAMBOCYA": "KH",
    "KAMERUN": "CM", "KANADA": "CA", "KARADAG": "ME", "KATAR": "QA", "KAZAKISTAN": "KZ",
    "KENYA": "KE", "KIRGIZISTAN": "KG", "KOLOMBIYA": "CO", "KOMORLAR": "KM", "KOSOVA": "XK",
    "KOSTARIKA": "CR", "KUBA": "CU", "KUVEYT": "KW", "KUZEY KORE": "KP", "LAOS": "LA",
    "LESOTO": "LS", "LETONYA": "LV", "LIBERYA": "LR", "LIBYA": "LY", "LIECHTENSTEIN": "LI",
    "LITVANYA": "LT", "LUBNAN": "LB", "LUKSEMBURG": "LU", "MACARISTAN": "HU",
    "MADAGASKAR": "MG", "MAKAO": "MO", "MAKEDONYA": "MK", "MALAVI": "MW", "MALDIVLER": "MV",
    "MALEZYA": "MY", "MALI": "ML", "MALTA": "MT", "MARTINIK": "MQ", "MAURITIUS ADASI": "MU",
    "MAYOTTE": "YT", "MEKSIKA": "MX", "MIKRONEZYA": "FM", "MISIR": "EG", "MOGOLISTAN": "MN",
    "MOLDAVYA": "MD", "MONAKO": "MC", "U.K.": "GB", "MORITANYA": "MR", "MOZAMBIK": "MZ",
    "NAMBIYA": "NA", "NEPAL": "NP", "NIJER": "NE", "NIJERYA": "NG", "NIKARAGUA": "NI",
    "NIUE": "NU", "NORVEC": "NO", "ORTA AFRIKA CUMHURIYETI": "CF", "OZBEKISTAN": "UZ",
    "PAKISTAN": "PK", "PALAU": "PW", "PANAMA": "PA", "PAPUA YENI GINE": "PG", "PARAGUAY": "PY",
    "PERU": "PE", "PITCAIRN ADASI": "PN", "POLONYA": "PL", "PORTEKIZ": "PT",
    "PORTO RIKO": "PR", "REUNION": "RE", "ROMANYA": "RO", "RUANDA": "RW", "RUSYA": "RU",
    "S. ARABISTAN": "SA", "SAMOA": "WS", "SENEGAL": "SN", "SEYSEL ADALARI": "SC", "SILI": "CL",
    "SINGAPUR": "SG", "SIRBISTAN": "RS", "SLOVAKYA": "SK", "SLOVENYA": "SI", "SOMALI": "SO",
    "SRI LANKA": "LK", "SUDAN": "SD", "SURINAM": "SR", "SURIYE": "SY", "SVALBARD": "SJ",
    "SVAZILAND": "SZ", "TACIKISTAN": "TJ", "TANZANYA": "TZ", "TAYLAND": "TH", "TAYVAN": "TW",
    "TOGO": "TG", "TONGA": "TO", "TRINIDAT VE TOBAGO": "TT", "TUNUS": "TN",
    "TURKMENISTAN": "TM", "TÜRKİYE": "TR", "UGANDA": "UG", "UKRAYNA": "UA", "UMMAN": "OM",
    "URDUN": "JO", "URUGUAY": "UY", "VANUATU": "VU", "VATIKAN": "VA", "VENEZUELA": "VE",
    "VIETNAM": "VN", "YEMEN": "YE", "YENI KALEDONYA": "NC", "YENI ZELLANDA": "NZ",
    "YESIL BURUN": "CV", "YUNANISTAN": "GR", "ZAMBIYA": "ZM", "ZIMBABVE": "ZW"
};

/* ------------------------------------------------------------------ */
/* Zustand                                                             */
/* ------------------------------------------------------------------ */

let cityList = [];
let prayerData = [];
let todayData = null;
let tomorrowData = null;
let alertTimeout = null;
let currentStatus = null;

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

function getYesterdayString() {
    const date = new Date();
    date.setDate(date.getDate() - 1);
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

/* Ländername in der gewählten Sprache, sonst wie in der Stadtliste (türkisch) */
function countryName(country) {
    const code = COUNTRY_CODES[country];
    const locale = language ? language.code : "en";

    if (code && locale !== "tr") {
        try {
            if (Intl.DisplayNames.supportedLocalesOf(locale).length) {
                return new Intl.DisplayNames(locale, { type: "region" }).of(code);
            }
        } catch { /* Browser kennt die Sprache nicht */ }
    }

    return formatPlace(country, country);
}

function prayerName(prayer) {
    return t(prayer.name);
}

/* Güneş (Sonnenaufgang) ist kein Gebet, daher ohne "prayer" */
function prayerTitle(prayer) {
    return t(prayer.key === "Gunes" ? prayer.name : prayer.name + " prayer");
}

/* text: englischer Text (Schlüssel der Sprachdatei), icon: Symbol davor */
function showStatus(text, vars = {}, icon = "") {
    currentStatus = { text, vars, icon };
    statusElement.textContent = icon + t(text, vars);
    statusElement.classList.remove("hidden");
}

function hideStatus() {
    currentStatus = null;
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

        // Gestern behalten: Aktionen nach Yatsı können nach Mitternacht fällig sein
        const yesterday = cached && cached.data.find(
            item => item.MiladiTarihKisa === getYesterdayString()
        );

        if (yesterday && !prayerData.some(item => item.MiladiTarihKisa === yesterday.MiladiTarihKisa)) {
            prayerData.unshift(yesterday);
        }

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

/* Zu lange Übersetzungen verkleinern: alle Elemente gleich stark, bis jedes passt */
function fitText(elements, share) {
    elements.forEach(element => element.style.removeProperty("font-size"));

    const ratio = Math.min(1, ...elements.map(element => {
        const parent = element.parentElement;
        const style = getComputedStyle(parent);
        const space = parent.clientWidth -
            parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);

        return element.offsetWidth ? space * share / element.offsetWidth : 1;
    }));

    if (ratio === 1) return;

    elements.forEach(element => {
        element.style.fontSize = parseFloat(getComputedStyle(element).fontSize) * ratio + "px";
    });
}

function fitTexts() {
    fitText([...prayerTimesElement.querySelectorAll(".prayerName")], 0.92);
    fitText([nextPrayerNameElement], 1);
    fitText([countdownElement.parentElement], 1);
    fitText([...document.querySelectorAll(".dateRow")], 1);
    fitText([alertNameElement], 0.95);
}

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

    fitTexts();
}

function updateDates() {
    if (!todayData) {
        gregorianDateElement.textContent = "--";
        hijriDateElement.textContent = "--";
        return;
    }

    const [day, month, year] = todayData.MiladiTarihKisa.split(".").map(Number);

    gregorianDateElement.textContent = t("{weekday}, {day} {month} {year}", {
        weekday: t(WEEKDAYS[new Date(year, month - 1, day).getDay()]),
        day,
        month: t(MONTHS[month - 1]),
        year
    });

    // "14.7.1448"; auf Türkisch gilt die Schreibweise der Diyanet
    const hijri = (todayData.HicriTarihKisa || "").split(".").map(Number);
    const hijriMonth = HIJRI_MONTHS[hijri[1] - 1];

    hijriDateElement.textContent = (
        hijriMonth && !(language && language.code === "tr")
            ? t("{day} {month} {year}", { day: hijri[0], month: t(hijriMonth), year: hijri[2] })
            : todayData.HicriTarihUzun
    ) + " هـ";

    fitTexts();
}

function resetCountdown() {
    nextLabelElement.textContent = t("Next Prayer");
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
    fitTexts();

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
        name: prayerName(prayer),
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
        }
    });

    /* Töne und Smartswitch-Aufrufe vor, zu oder nach den Zeiten */
    runDueActions(now);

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

    nextLabelElement.textContent = t(next.key === "Gunes" ? "Next Time" : "Next Prayer");

    if (nextPrayerNameElement.textContent !== next.title) {
        nextPrayerNameElement.textContent = next.title;
        fitTexts();
    }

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
        showStatus("No prayer times found for today.");
    }
}

/* ------------------------------------------------------------------ */
/* Stadtauswahl                                                        */
/* ------------------------------------------------------------------ */

/* Kurzinfo in der zugeklappten Kopfzeile jedes Bereichs */
function updateSectionSummaries() {
    const count = PRAYER_NAMES.reduce((sum, prayer) => sum + activeActions(prayer.key).length, 0);
    const city = findCity(getStoredCityId());

    $("actionInfo").textContent = count ? t("{count} active", { count }) : t("off");
    $("cityInfo").textContent = city ? city.city : t("not selected");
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
    renderActions();
    updateLanguages();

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
        empty.textContent = t("No results");
        resultsElement.appendChild(empty);
        return;
    }

    matches.forEach(city => {
        const item = document.createElement("button");
        item.type = "button";
        item.className = "cityItem";
        item.textContent = city.city + " / " + city.state + " / " + (
            language && language.code === "tr" ? city.country : countryName(city.country)
        );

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
    setupLanguages();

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
/* Sprachauswahl (Laden und Suchen der Sprachen: sprache.js)           */
/* ------------------------------------------------------------------ */

/* nach einem Sprachwechsel alles neu beschriften, was nicht im HTML steht */
function refreshTexts() {
    renderPrayerCards();
    updateDates();
    updateNextPrayer();
    updateSectionSummaries();
    renderActions();
    updateFullscreenButton();
    renderSearchResults(searchElement.value);
    renderLanguages(readFoundLanguages());

    if (cityList.length > 0) updateCityName();
    if (currentStatus) showStatus(currentStatus.text, currentStatus.vars, currentStatus.icon);
}

/* Auswahlliste füllen; note: Hinweis darunter (englischer Text) */
function renderLanguages(languages, note = "") {
    const select = $("languageSelect");
    const active = language ? language.code : "en";
    const items = languages.some(item => item.code === active)
        ? languages
        : [{ code: active, native: language ? language.name : "English", english: "" }, ...languages];

    select.replaceChildren(...items.map(item => {
        const option = document.createElement("option");
        option.value = item.code;
        option.disabled = !!item.broken;
        option.textContent = item.native + (
            item.broken
                ? " – " + t("{file} contains an error", { file: item.code + ".json" })
                : item.english && item.english !== item.native ? " (" + item.english + ")" : ""
        );
        return option;
    }));

    select.value = active;

    $("languageNote").textContent = note ? t(note) : "";
    $("languageNote").classList.toggle("hidden", !note);
}

let searchingLanguages = false;

/* beim Öffnen der Einstellungen: bekannte Sprachen sofort zeigen, dann den Ordner prüfen */
async function updateLanguages() {
    const known = readFoundLanguages();
    renderLanguages(known, known.length ? "" : "Searching for languages …");

    if (searchingLanguages) return;
    searchingLanguages = true;

    try {
        const { languages, complete } = await findLanguages();
        const note = complete ? "" : "The server did not respond. Some languages may be missing.";

        // eine gerade aufgeklappte Liste nur anfassen, wenn sich etwas geändert hat
        if (note || !known.length || JSON.stringify(languages) !== JSON.stringify(known)) {
            renderLanguages(languages, note);
        }
    } catch (error) {
        console.warn("Sprachliste nicht geladen:", error);
        renderLanguages(readFoundLanguages(), "The language list could not be loaded.");
    }

    searchingLanguages = false;
}

function setupLanguages() {
    renderLanguages(readFoundLanguages());

    $("languageSelect").addEventListener("change", async event => {
        try {
            await setLanguage(event.target.value);
        } catch (error) {
            console.warn(error);
            renderLanguages(readFoundLanguages());
            showTemporaryStatus("The language file could not be loaded.");
        }
    });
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

function updateCityName() {
    const city = findCity(getStoredCityId());

    cityNameElement.textContent = city
        ? formatPlace(city.city, city.country) + ", " + countryName(city.country)
        : t("No city selected");
}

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
        updateCityName();
        showStatus("Please choose a city.");
        openModal();
        return;
    }

    const city = findCity(cityId);

    if (!city) {
        // gespeicherte Stadt existiert nicht mehr in der Liste
        clearCityId();
        updateCityName();
        showStatus("The saved city was not found. Please choose again.");
        openModal();
        return;
    }

    updateCityName();
    updateSectionSummaries();
    showStatus("Loading prayer times …");

    try {
        await loadPrayerData(cityId);
    } catch (error) {
        console.error(error);
        showStatus("The prayer times could not be loaded. Please check the internet connection.");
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
/* Aktionen je Gebetszeit (Töne und Smartswitch-Aufrufe)               */
/* ------------------------------------------------------------------ */

/*
 * Jede Gebetszeit hat eine Liste von Aktionen:
 *   { id, type: "sound" | "switch", on, offset, file, url }
 * offset: Minuten zur Gebetszeit (negativ = vorher, 0 = zur Zeit)
 * file:   Name der eigenen Audiodatei, leer = ezan.mp3. Die Datei selbst
 *         liegt in IndexedDB unter "audio_" + id.
 */
const ACTIONS_KEY = "prayerActions";
const FIRED_KEY = "firedActions";
const MAX_OFFSET = 120;                      // Minuten vor bzw. nach der Zeit
const DEFAULT_AUDIO = "ezan.mp3";
const SOUND_MAX_DELAY = 20 * 1000;           // mehr als 20 s zu spät: kein Ton mehr
const MAX_AUDIO_SIZE = 25 * 1024 * 1024;     // 25 MB pro eigener Datei

let actionSettings = loadActionSettings();
const actionEdits = new Map();               // id → Zeitpunkt der letzten Änderung
let firedActions = loadFiredActions();

function cleanAction(action) {
    const offset = Math.round(Number(action.offset)) || 0;

    return {
        id: String(action.id),
        type: action.type === "switch" ? "switch" : "sound",
        on: !!action.on,
        offset: Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, offset)),
        file: typeof action.file === "string" ? action.file : "",
        url: typeof action.url === "string" ? action.url : ""
    };
}

function readStoredObject(key) {
    try {
        const value = JSON.parse(localStorage.getItem(key));
        return isTextObject(value) ? value : null;
    } catch {
        return null;
    }
}

function loadActionSettings() {
    const stored = readStoredObject(ACTIONS_KEY);
    const items = {};

    if (stored && isTextObject(stored.items)) {
        PRAYER_NAMES.forEach(({ key }) => {
            const list = Array.isArray(stored.items[key]) ? stored.items[key] : [];
            items[key] = list.filter(isTextObject).map(cleanAction);
        });

        return { volume: typeof stored.volume === "number" ? stored.volume : 1, items };
    }

    return migrateOldSettings();
}

/*
 * Erster Start mit dieser Fassung: Einstellungen der früheren Bereiche
 * "Ezan-Ton" und "Smartswitch" übernehmen. Die Kennung des Tons ist der Name
 * der Gebetszeit, damit die gespeicherte Audiodatei ("audio_Imsak") weiter passt.
 */
function migrateOldSettings() {
    const audio = readStoredObject("audioSettings") || {};
    const switches = readStoredObject("switchSettings") || {};
    const items = {};

    PRAYER_NAMES.forEach(({ key }) => {
        items[key] = [];

        if (key !== "Gunes") {
            items[key].push(cleanAction({
                id: key,
                type: "sound",
                on: audio.enabled && audio.enabled[key],
                file: audio.names && audio.names[key]
            }));
        }

        if (switches.urls && switches.urls[key]) {
            items[key].push(cleanAction({
                id: key + "_switch",
                type: "switch",
                on: switches.enabled && switches.enabled[key],
                url: switches.urls[key]
            }));
        }
    });

    return { volume: typeof audio.volume === "number" ? audio.volume : 1, items };
}

function saveActionSettings() {
    try {
        localStorage.setItem(ACTIONS_KEY, JSON.stringify(actionSettings));
    } catch (error) {
        console.warn("Vakit ayarları kaydedilemedi:", error);
    }
}

function createAction(type) {
    return cleanAction({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
        type,
        on: true
    });
}

/* Schalter ohne gültige Adresse zählen nicht als aktiv */
function isActionActive(action) {
    return action.on && (action.type === "sound" || !!parseSwitchUrl(action.url));
}

function activeActions(key, type) {
    return actionSettings.items[key].filter(action =>
        isActionActive(action) && (!type || action.type === type)
    );
}

/* --- Auslösen ------------------------------------------------------- */

function loadFiredActions() {
    try {
        const list = JSON.parse(sessionStorage.getItem(FIRED_KEY));
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function markFired(id) {
    firedActions = [...firedActions, id].slice(-300);

    try {
        sessionStorage.setItem(FIRED_KEY, JSON.stringify(firedActions));
    } catch { /* ignorieren */ }
}

/*
 * Prüft jede Sekunde, ob eine Aktion fällig ist. Auch gestern und morgen
 * zählen: "Yatsı + 60 Minuten" kann erst nach Mitternacht fällig sein.
 */
function runDueActions(now) {
    const due = [];

    [-1, 0, 1].forEach(day => {
        const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + day);
        const dateString = formatDate(date);

        // fehlt der Nachbartag, sind die heutigen Zeiten nah genug
        const data = prayerData.find(item => item.MiladiTarihKisa === dateString) || todayData;

        PRAYER_NAMES.forEach(prayer => {
            const begin = prayerDate(data[prayer.key], day).getTime();

            activeActions(prayer.key).forEach(action => {
                const fireAt = begin + action.offset * 60000;
                const elapsed = now - fireAt;

                if (elapsed < 0 || elapsed >= ALERT_WINDOW) return;

                // beim Verstellen darf eine schon vergangene Uhrzeit nichts auslösen
                if (fireAt < (actionEdits.get(action.id) || 0)) return;

                const id = [dateString, action.id, action.offset].join("_");
                if (firedActions.includes(id)) return;

                markFired(id);
                due.push({ action, prayer, elapsed });
            });
        });
    });

    due.forEach(({ action, prayer, elapsed }) => {
        if (action.type === "switch") {
            triggerSwitch(action.url, prayer);
        } else if (elapsed < SOUND_MAX_DELAY) {
            queueSound(action);
        }
    });
}

/* --- Töne ----------------------------------------------------------- */

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";
const AUDIO_HINT = "The adhan sound is on. Please tap the screen once so that it can play.";

const adhanAudio = new Audio();
adhanAudio.preload = "auto";

let currentBlobUrl = null;
let audioUnlocked = false;
let soundQueue = [];            // warten, bis der laufende Ton zu Ende ist
let soundStarting = false;
let soundRequest = 0;           // nur der letzte Start gilt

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
    }).finally(() => db.close());
}

const audioDbGet = key => audioDbRun("readonly", store => store.get(key));
const audioDbSet = (key, value) => audioDbRun("readwrite", store => store.put(value, key));
const audioDbDelete = key => audioDbRun("readwrite", store => store.delete(key));

function showTemporaryStatus(text, vars, icon) {
    showStatus(text, vars, icon);

    const shown = currentStatus;

    setTimeout(() => {
        if (currentStatus && currentStatus.text === shown.text) hideStatus();
    }, 8000);
}

function anyAudioEnabled() {
    return PRAYER_NAMES.some(prayer => activeActions(prayer.key, "sound").length > 0);
}

/* Hinweis, solange der Browser den Ton noch nicht freigegeben hat */
function updateAudioHint() {
    const needsHint = anyAudioEnabled() && !audioUnlocked;

    if (needsHint && statusElement.classList.contains("hidden")) {
        showStatus(AUDIO_HINT, {}, "🔔 ");
    } else if (!needsHint && currentStatus && currentStatus.text === AUDIO_HINT) {
        hideStatus();
    }
}

/* Browser erlauben Ton erst nach einer Berührung: beim ersten Tippen freischalten */
function unlockAudio() {
    if (audioUnlocked || soundStarting || !adhanAudio.paused) return;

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

function isSoundPlaying() {
    return soundStarting || (!adhanAudio.paused && adhanAudio.src !== SILENT_WAV);
}

function syncStopButton() {
    const playing = !adhanAudio.paused && adhanAudio.src !== SILENT_WAV;
    $("stopAudioButton").classList.toggle("hidden", !playing);
}

/* Hält den laufenden Ton an und verwirft auch die wartenden */
function stopSound() {
    soundQueue = [];
    soundRequest++;
    soundStarting = false;
    adhanAudio.pause();

    try {
        adhanAudio.currentTime = 0;
    } catch { /* ohne Quelle nicht möglich */ }

    syncStopButton();
}

function queueSound(action) {
    soundQueue.push(action);

    if (!isSoundPlaying()) playNextSound();
}

function playNextSound() {
    const action = soundQueue.shift();

    if (action) playSound(action);
}

async function playSound(action) {
    const request = ++soundRequest;
    let source = DEFAULT_AUDIO;
    let blob = null;

    soundStarting = true;

    if (action.file) {
        try {
            blob = await audioDbGet("audio_" + action.id);
        } catch (error) {
            console.warn("Kendi ses dosyası okunamadı:", error);
        }

        // inzwischen gestoppt oder ein anderer Ton gestartet
        if (request !== soundRequest) return;
    }

    releaseBlobUrl();

    if (blob) {
        currentBlobUrl = URL.createObjectURL(blob);
        source = currentBlobUrl;
    }

    adhanAudio.src = source;
    adhanAudio.muted = false;
    adhanAudio.volume = actionSettings.volume;

    try {
        await adhanAudio.play();
        if (request === soundRequest) soundStarting = false;
        audioUnlocked = true;
        updateAudioHint();
    } catch (error) {
        if (request !== soundRequest) return;

        soundStarting = false;
        console.warn("Ses başlatılamadı:", error);

        if (error.name === "NotAllowedError") {
            soundQueue = [];
            showTemporaryStatus("The browser is blocking the sound. Please tap the screen once.");
            return;
        }

        if (error.name === "NotSupportedError") {
            showTemporaryStatus("The audio file was not found or cannot be played. Choose a file in the settings.");
        }

        playNextSound();
    }
}

function setupAudio() {
    const volumeInput = $("audioVolume");

    volumeInput.value = actionSettings.volume;

    volumeInput.addEventListener("input", () => {
        actionSettings.volume = parseFloat(volumeInput.value);
        adhanAudio.volume = actionSettings.volume;
        saveActionSettings();
    });

    $("stopAudioButton").addEventListener("click", stopSound);

    ["play", "pause", "ended", "emptied"].forEach(name => {
        adhanAudio.addEventListener(name, syncStopButton);
    });

    // "error": Abbruch mitten im Abspielen, der nächste Ton soll trotzdem kommen
    ["ended", "error"].forEach(name => {
        adhanAudio.addEventListener(name, () => {
            if (soundStarting || adhanAudio.src === SILENT_WAV) return;

            releaseBlobUrl();
            playNextSound();
        });
    });

    // erste Berührung schaltet den Ton im Browser frei
    document.addEventListener("pointerdown", unlockAudio);

    updateAudioHint();
}

/* --- Smartswitch (Adressaufruf) -------------------------------------- */

const SWITCH_TIMEOUT = 10 * 1000;       // Abbruch nach 10 s
const SWITCH_RETRY_DELAY = 3 * 1000;    // ein zweiter Versuch nach 3 s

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
    const risky = PRAYER_NAMES.some(prayer =>
        activeActions(prayer.key, "switch").some(action => isMixedContent(parseSwitchUrl(action.url)))
    );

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

async function triggerSwitch(address, prayer) {
    const ok = await sendSwitchWithRetry(address.trim());

    showTemporaryStatus(
        ok ? "{prayer}: Smart switch request sent." : "{prayer}: Smart switch request failed.",
        { prayer: prayerName(prayer) },
        ok ? "⚡ " : "⚠ "
    );
}

/* --- Einstellungen: Liste der Aktionen je Gebetszeit ------------------ */

const actionGroups = {};        // Gebetszeit → { time, info, rows }
let pickTarget = null;          // Ton, für den gerade eine Datei gewählt wird

function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
}

function makeActionButton(text, label, onClick) {
    const button = makeElement("button", "", text);
    button.type = "button";
    button.dataset.tLabel = label;
    if (onClick) button.addEventListener("click", onClick);
    return button;
}

/* Klick = 1 Minute, gedrückt halten = schnell weiterzählen */
function makeStepButton(text, label, step) {
    const button = makeActionButton(text, label);
    let timer = null;
    let repeated = false;

    const stop = () => {
        clearTimeout(timer);
        timer = null;
    };

    const repeat = () => {
        repeated = true;
        step();
        timer = setTimeout(repeat, 90);
    };

    button.addEventListener("pointerdown", event => {
        if (event.button !== 0) return;
        stop();
        repeated = false;
        timer = setTimeout(repeat, 500);
    });

    ["pointerup", "pointerleave", "pointercancel", "blur"].forEach(name => {
        button.addEventListener(name, stop);
    });

    button.addEventListener("contextmenu", event => event.preventDefault());

    button.addEventListener("click", () => {
        if (!repeated) step();
        repeated = false;
    });

    return button;
}

function offsetText(offset) {
    if (offset === 0) return t("At the time");

    return t(offset < 0 ? "{count} min before" : "{count} min after", { count: Math.abs(offset) });
}

function offsetClock(key, offset) {
    if (!todayData) return "";

    const date = new Date(prayerDate(todayData[key]).getTime() + offset * 60000);

    return pad(date.getHours()) + ":" + pad(date.getMinutes());
}

function updateActionInfo(key) {
    const group = actionGroups[key];
    const sounds = activeActions(key, "sound").length;
    const switches = activeActions(key, "switch").length;

    group.time.textContent = todayData ? todayData[key] : "";
    group.info.textContent = [
        sounds ? "🔊 " + sounds : "",
        switches ? "⚡ " + switches : ""
    ].filter(Boolean).join("   ") || t("off");
}

/* nach jeder Änderung: speichern und alle Anzeigen nachziehen */
function actionChanged(key, action) {
    actionEdits.set(action.id, Date.now());
    saveActionSettings();
    updateActionInfo(key);
    updateSwitchWarning();
    updateAudioHint();
    updateSectionSummaries();
}

function soundFields(key, action) {
    const name = makeElement("span", "actionFile", action.file || DEFAULT_AUDIO);
    name.title = name.textContent;

    const pick = makeActionButton("📁", "Choose your own audio file", () => {
        pickTarget = { key, action };
        $("audioFile").value = "";
        $("audioFile").click();
    });

    const fields = [name, pick];

    if (action.file) {
        fields.push(makeActionButton("↺", "Use the default file", async () => {
            action.file = "";
            actionChanged(key, action);
            renderActionGroup(key);

            try {
                await audioDbDelete("audio_" + action.id);
            } catch (error) {
                console.warn(error);
            }
        }));
    }

    fields.push(makeActionButton("▶", "Test the sound", () => {
        stopSound();
        playSound(action);
    }));

    return fields;
}

function switchFields(key, action, checkbox) {
    const input = makeElement("input", "switchUrl");
    input.type = "url";
    input.placeholder = "https://...";
    input.value = action.url;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.inputMode = "url";
    input.dataset.tLabel = "Smart switch address";

    const check = () => {
        const valid = !!parseSwitchUrl(input.value);

        input.classList.toggle("invalid", !valid && !!input.value.trim());
        return valid;
    };

    const showInvalid = () => {
        input.classList.add("invalid");
        showTemporaryStatus("Enter a valid address (it must start with http:// or https://).");
    };

    // schon beim Tippen speichern, damit beim Schließen nichts verloren geht
    input.addEventListener("input", () => {
        input.classList.remove("invalid");
        action.url = input.value.trim();
        actionChanged(key, action);
    });

    input.addEventListener("change", () => {
        if (!check() && input.value.trim()) showInvalid();
    });

    checkbox.addEventListener("change", () => {
        if (checkbox.checked && !input.value.trim()) input.focus();
    });

    check();

    const test = makeActionButton("▶", "Test the address", async () => {
        if (!check()) {
            showInvalid();
            return;
        }

        const ok = await sendSwitchRequest(input.value.trim());
        const prayer = PRAYER_NAMES.find(item => item.key === key);

        showTemporaryStatus(
            ok ? "{prayer}: Test request sent." : "{prayer}: Smart switch request failed.",
            { prayer: prayerName(prayer) },
            ok ? "⚡ " : "⚠ "
        );
    });

    return [input, test];
}

function makeActionRow(key, action) {
    const row = makeElement("div", "actionRow");
    row.dataset.id = action.id;

    const checkbox = makeElement("input", "actionCheck");
    checkbox.type = "checkbox";
    checkbox.checked = action.on;
    checkbox.dataset.tLabel = "Active";

    const syncState = () => row.classList.toggle("inactive", !action.on);
    syncState();

    checkbox.addEventListener("change", () => {
        action.on = checkbox.checked;
        syncState();
        actionChanged(key, action);
    });

    const icon = makeElement("span", "actionIcon", action.type === "sound" ? "🔊" : "⚡");
    icon.setAttribute("aria-hidden", "true");

    const main = makeElement("div", "actionMain");
    const fields = action.type === "sound" ? soundFields : switchFields;
    main.append(checkbox, icon, ...fields(key, action, checkbox));

    const label = makeElement("span");
    const clock = makeElement("small");
    const value = makeElement("div", "actionOffset");
    value.setAttribute("aria-live", "polite");
    value.append(label, clock);

    const showOffset = () => {
        label.textContent = offsetText(action.offset);
        clock.textContent = offsetClock(key, action.offset);
    };
    showOffset();

    const step = minutes => () => {
        const next = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, action.offset + minutes));
        if (next === action.offset) return;

        action.offset = next;
        showOffset();
        actionChanged(key, action);
    };

    const remove = makeActionButton("✕", "Remove", async () => {
        actionSettings.items[key] = actionSettings.items[key].filter(item => item !== action);
        actionChanged(key, action);
        renderActionGroup(key);

        if (action.file) {
            try {
                await audioDbDelete("audio_" + action.id);
            } catch (error) {
                console.warn(error);
            }
        }
    });
    remove.classList.add("actionRemove");

    const timing = makeElement("div", "actionTiming");
    timing.append(
        makeStepButton("−", "One minute earlier", step(-1)),
        value,
        makeStepButton("+", "One minute later", step(1)),
        remove
    );

    row.append(main, timing);
    return row;
}

/* Sortiert nur beim Aufbau, damit beim Verstellen keine Zeile wegspringt */
function renderActionGroup(key) {
    const list = actionSettings.items[key];
    const { rows } = actionGroups[key];

    list.sort((a, b) => a.offset - b.offset);
    rows.replaceChildren(...list.map(action => makeActionRow(key, action)));
    applyTexts(rows);
    updateActionInfo(key);
}

function renderActions() {
    Object.keys(actionGroups).forEach(renderActionGroup);
}

function setupActions() {
    const container = $("actionGroups");

    PRAYER_NAMES.forEach(prayer => {
        const key = prayer.key;

        const name = makeElement("span");
        name.dataset.t = prayer.name;

        const time = makeElement("span", "actionTime");
        const info = makeElement("span", "summaryInfo");
        const summary = makeElement("summary");
        summary.append(name, time, info);

        const rows = makeElement("div");
        const buttons = makeElement("div", "actionAdd");

        [["sound", "Add sound"], ["switch", "Add switch"]].forEach(([type, text]) => {
            const button = makeElement("button");
            const label = makeElement("span");
            button.type = "button";
            label.dataset.t = text;
            button.append("+ ", label);

            button.addEventListener("click", () => {
                const action = createAction(type);
                actionSettings.items[key].push(action);
                actionChanged(key, action);
                renderActionGroup(key);

                if (type === "switch") {
                    rows.querySelector(`[data-id="${action.id}"] .switchUrl`).focus();
                }
            });

            buttons.append(button);
        });

        const group = makeElement("details", "actionGroup");
        group.name = "actionGroup";     // nur eine Gebetszeit ist aufgeklappt
        group.append(summary, rows, buttons);
        container.append(group);

        actionGroups[key] = { time, info, rows };
    });

    $("audioFile").addEventListener("change", async () => {
        const file = $("audioFile").files[0];
        const target = pickTarget;

        if (!file || !target) return;

        if (file.size > MAX_AUDIO_SIZE) {
            showTemporaryStatus("The file is too large (25 MB at most).");
            return;
        }

        try {
            await audioDbSet("audio_" + target.action.id, file);
        } catch (error) {
            console.error(error);
            showTemporaryStatus("The file could not be saved.");
            return;
        }

        target.action.file = file.name;
        target.action.on = true;
        actionChanged(target.key, target.action);
        renderActionGroup(target.key);
    });

    // übernommene Einstellungen gleich im neuen Aufbau festhalten
    saveActionSettings();
    renderActions();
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

// eingebettet: Zustand, den die Elternseite meldet
let parentFullscreen = false;

function updateFullscreenButton() {
    $("fullscreenInfo").textContent = t(parentFullscreen || getFullscreenElement() ? "on" : "off");
}

function setupFullscreen() {
    const button = $("fullscreenButton");

    // nach dem Umschalten soll die Anzeige frei sein
    button.addEventListener("click", closeModal);

    // Eingebettet (indexweather.html mit iFrames): die Elternseite löst das Vollbild
    // aus, damit auch die Wetter-Leiste sichtbar bleibt
    if (window.parent !== window) {
        window.addEventListener("message", event => {
            if (event.source !== window.parent) return;

            const data = event.data;
            if (!data || data.type !== "fullscreenState") return;

            button.classList.toggle("hidden", !data.supported);
            parentFullscreen = !!data.active;
            updateFullscreenButton();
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
    await initLanguage(refreshTexts);

    setupSearch();
    setupModal();
    window.addEventListener("resize", fitTexts);
    setupFullscreen();
    setupVisibility();
    setupNetworkIcon();
    setupAudio();
    setupActions();
    applyTexts();       // auch die eben erzeugten Zeilen
    updateClock();
    requestWakeLock();

    try {
        await loadCities();
    } catch (error) {
        console.error(error);
        showStatus(
            "The city list could not be loaded. For local use, open the page through a web server."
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
