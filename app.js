const PRAYER_NAMES = [
    { key: "Imsak", name: "İmsak" },
    { key: "Gunes", name: "Güneş" },
    { key: "Ogle", name: "Öğle" },
    { key: "Ikindi", name: "İkindi" },
    { key: "Aksam", name: "Akşam" },
    { key: "Yatsi", name: "Yatsı" }
];

let cityList = [];
let prayerData = [];
let todayData = null;

const cityNameElement = document.getElementById("cityName");
const prayerTimesElement = document.getElementById("prayerTimes");
const modalElement = document.getElementById("settingsModal");
const searchElement = document.getElementById("citySearch");
const resultsElement = document.getElementById("searchResults");

function getTodayString() {
    const now = new Date();

    return String(now.getDate()).padStart(2, "0") +
        "." +
        String(now.getMonth() + 1).padStart(2, "0") +
        "." +
        now.getFullYear();
}

function getStoredCityId() {
    return localStorage.getItem("selectedCityId");
}

function saveCityId(cityId) {
    localStorage.setItem(
        "selectedCityId",
        String(cityId)
    );
}

async function loadCities() {

    const response =
        await fetch("diyanet_stadtliste.json");

    cityList =
        await response.json();
}

function findCity(cityId) {

    return cityList.find(
        city =>
            String(city.id) === String(cityId)
    );
}

async function loadPrayerData(cityId) {

    const cacheKey =
        "prayer_" + cityId;

    const cacheDateKey =
        "prayerDate_" + cityId;

    const cached =
        localStorage.getItem(cacheKey);

    const cachedDate =
        localStorage.getItem(cacheDateKey);

    const today =
        new Date().toDateString();

    if (
        cached &&
        cachedDate === today
    ) {
        prayerData =
            JSON.parse(cached);

        return;
    }

    const url =
        "https://ezanvakti.emushaf.net/vakitler/"
        + cityId;

    const response =
        await fetch(url);

    if (!response.ok) {
        throw new Error(
            "API Fehler: " +
            response.status
        );
    }

    prayerData =
        await response.json();

    localStorage.setItem(
        cacheKey,
        JSON.stringify(prayerData)
    );

    localStorage.setItem(
        cacheDateKey,
        today
    );
}

function findTodayData() {

    const today =
        getTodayString();

    todayData =
        prayerData.find(
            item =>
                item.MiladiTarihKisa === today
        );
}

function renderPrayerCards() {

    prayerTimesElement.innerHTML = "";

    if (!todayData)
        return;

    PRAYER_NAMES.forEach(prayer => {

        const card =
            document.createElement("div");

        card.className =
            "prayerCard";

        card.dataset.key =
            prayer.key;

        card.innerHTML =
            `
            <div class="prayerName">
                ${prayer.name}
            </div>

            <div class="prayerTime">
                ${todayData[prayer.key]}
            </div>
            `;

        prayerTimesElement
            .appendChild(card);
    });
}

function updateClock() {

    const now =
        new Date();

    document.getElementById("clock")
        .textContent =
        now.toLocaleTimeString("de-DE");

    setTimeout(
        updateClock,
        1000
    );
}

function updateDates() {

    if (!todayData)
        return;

    document.getElementById("gregorianDate")
        .textContent =
        todayData.MiladiTarihUzun;

    document.getElementById("hijriDate")
        .textContent =
        todayData.HicriTarihUzun;
}

function prayerDate(timeString) {

    const [h, m] =
        timeString
            .split(":")
            .map(Number);

    const now =
        new Date();

    return new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        h,
        m,
        0,
        0
    );
}

function updateNextPrayer() {

    if (!todayData)
        return;

    const now =
        new Date();

    const prayers =
        PRAYER_NAMES.map(prayer => ({
            key: prayer.key,
            name: prayer.name,
            date: prayerDate(
                todayData[prayer.key]
            )
        }));

    let nextPrayer =
        prayers.find(
            prayer =>
                prayer.date > now
        );

    if (!nextPrayer) {

        nextPrayer =
            prayers[0];

        nextPrayer.date.setDate(
            nextPrayer.date.getDate() + 1
        );
    }

    const diff =
        nextPrayer.date - now;

    const hours =
        String(
            Math.floor(
                diff / 3600000
            )
        ).padStart(2, "0");

    const minutes =
        String(
            Math.floor(
                (diff % 3600000) / 60000
            )
        ).padStart(2, "0");

    const seconds =
        String(
            Math.floor(
                (diff % 60000) / 1000
            )
        ).padStart(2, "0");

    document.getElementById(
        "nextPrayerName"
    ).textContent =
        nextPrayer.name;

    document.getElementById(
        "countdown"
    ).textContent =
        `${hours}:${minutes}:${seconds}`;

    document
        .querySelectorAll(".prayerCard")
        .forEach(
            card =>
                card.classList.remove(
                    "active"
                )
        );

    let activeIndex = -1;

    prayers.forEach((prayer, index) => {

        if (prayer.date <= now) {
            activeIndex = index;
        }
    });

    if (activeIndex < 0) {
        activeIndex =
            prayers.length - 1;
    }

    const cards =
        document.querySelectorAll(
            ".prayerCard"
        );

    if (cards[activeIndex]) {
        cards[activeIndex]
            .classList.add("active");
    }
}

function renderSearchResults(text) {

    resultsElement.innerHTML = "";

    if (text.length < 2) {
        return;
    }

    const query =
        text.toUpperCase();

    const matches =
        cityList
            .filter(
                city =>
                    city.city.includes(query)
            )
            .slice(0, 50);

    matches.forEach(city => {

        const div =
            document.createElement("div");

        div.className =
            "cityItem";

        div.textContent =
            city.city +
            " / " +
            city.state +
            " / " +
            city.country;

        div.onclick =
            async () => {

                saveCityId(city.id);

                modalElement
                    .classList
                    .add("hidden");

                await initializeApp();
            };

        resultsElement
            .appendChild(div);
    });
}

function setupSearch() {

    searchElement
        .addEventListener(
            "input",
            event => {

                renderSearchResults(
                    event.target.value
                );
            }
        );
}

function setupModal() {

    document
        .getElementById(
            "settingsButton"
        )
        .addEventListener(
            "click",
            () =>
                modalElement
                    .classList
                    .remove("hidden")
        );

    document
        .getElementById(
            "closeModal"
        )
        .addEventListener(
            "click",
            () =>
                modalElement
                    .classList
                    .add("hidden")
        );
}

async function initializeApp() {

    const cityId =
        getStoredCityId();

    if (!cityId) {

        modalElement
            .classList
            .remove("hidden");

        return;
    }

    const city =
        findCity(cityId);

    if (city) {

        cityNameElement.textContent =
            city.city +
            " / " +
            city.country;
    }

    await loadPrayerData(cityId);

    findTodayData();

    renderPrayerCards();

    updateDates();

    updateNextPrayer();
}

function startPrayerTimer() {

    updateNextPrayer();

    setInterval(
        updateNextPrayer,
        1000
    );
}

async function main() {

    await loadCities();

    setupSearch();

    setupModal();

    updateClock();

    await initializeApp();

    startPrayerTimer();
}

window.addEventListener(
    "load",
    main
);