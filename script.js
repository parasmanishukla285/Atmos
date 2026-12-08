/* =========================================================
   ATMOS | SCRIPT.JS
   Weather • City carousel • 12 biomes • Forecast • AQI
========================================================= */

"use strict";

/* -------------------- CONFIG -------------------- */

const CONFIG = {
  maxCities: 5,
  searchDelay: 300,
  searchLimit: 4,
  weatherURL: "https://api.open-meteo.com/v1/forecast",
  geoURL: "https://geocoding-api.open-meteo.com/v1/search",
  airURL: "https://air-quality-api.open-meteo.com/v1/air-quality",
};

const $ = (id) => document.getElementById(id);
const STORAGE = {
  cities: "atmos_saved_cities_v3",
  unit: "atmos_unit_v3",
  timeFormat: "atmos_time_format_v1",
  mode: "atmos_theme_mode_v1",
};

let savedCities = loadCities();
let activeCity = null;
let weatherData = null;
let airData = null;
let selectedUnit = localStorage.getItem(STORAGE.unit) || "c";
let selectedMode = localStorage.getItem(STORAGE.mode) || (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
let selectedTimeFormat = localStorage.getItem(STORAGE.timeFormat) || "12";
let searchRequestId = 0;
let activeBiome = "plains";
let searchTimer = null;
let searchResults = [];
let forecastDays = 7;
let graphMetric = "temperature";
let graphPeriod = "24";
let lastWeatherFetch = 0;
let isLoading = false;
let factTimer = null;
let cityRequestId = 0;
const weatherCache = new Map();
const airCache = new Map();
const DATA_CACHE_MS = 5 * 60 * 1000;
let cityFactItems = [];
let cityFactIndex = 0;

const BIOMES = {
  plains: {
    label: "PLAINS",
    title: "Open horizons",
    description: "Wide skies and softly rolling grasslands.",
    fact: "An open landscape shaped by broad horizons.",
    light: ["#C5E4EA", "#E5F0EE", "#8FC3CE", "#398FA0", "#276A7B", "#D98B68"],
    dark: ["#142B35", "#C8DFDE", "#326D7C", "#2D8793", "#1B5363", "#B87558"],
  },
  desert: {
    label: "DESERT",
    title: "Sculpted by the sun",
    description: "Warm dunes, rugged rock and quiet horizons.",
    fact: "Desert landscapes are shaped by wind and sparse rainfall.",
    light: ["#F4D6A0", "#E8B96E", "#E39A5D", "#C66B3D", "#A9583D", "#61734F"],
    dark: ["#2B2018", "#E2B779", "#74452D", "#B66A3D", "#633B30", "#849064"],
  },
  snowland: {
    label: "SNOWLAND",
    title: "A quieter world",
    description: "Snow-covered slopes and cool mountain air.",
    fact: "Snow cover can change how much sunlight the ground reflects.",
    light: ["#D8EAF2", "#FFF6D9", "#A8C9DE", "#6F9FC4", "#527FAE", "#C58F91"],
    dark: ["#172532", "#E6DCC3", "#496D88", "#6E9AB8", "#344D67", "#B98187"],
  },
  forest: {
    label: "FOREST",
    title: "Under the canopy",
    description: "Layered woodland, deep greens and quiet paths.",
    fact: "A forest canopy creates cooler, shaded conditions below.",
    light: ["#B7D5AC", "#E4C98E", "#73966A", "#315E49", "#244B3C", "#D7A65B"],
    dark: ["#142A20", "#D5B878", "#365D43", "#214C39", "#143729", "#B9894E"],
  },
  mountain: {
    label: "MOUNTAIN",
    title: "Above the ordinary",
    description: "Rocky peaks rising beyond the lower slopes.",
    fact: "Temperature generally falls as elevation increases.",
    light: ["#D9DEDF", "#D9D3C8", "#B6BEC0", "#89939A", "#626D78", "#C58F70"],
    dark: ["#20272D", "#B6A998", "#68757C", "#414D56", "#252D35", "#B47D60"],
  },
  coastal: {
    label: "COASTAL",
    title: "Where land meets sea",
    description: "Open water, curved shorelines and sea air.",
    fact: "Coastal areas often experience moderating effects from the sea.",
    light: ["#A9DFD7", "#F1D4A5", "#65C5C4", "#279BA5", "#386F83", "#EF927B"],
    dark: ["#142D34", "#D5B78C", "#347D82", "#216D78", "#194D61", "#D78270"],
  },
  urban: {
    label: "URBAN",
    title: "The city in motion",
    description: "Architectural silhouettes beneath an open sky.",
    fact: "Buildings and paved surfaces can store heat during the day.",
    light: ["#E1E4E7", "#CFD4D9", "#A8B0B8", "#77828D", "#505C67", "#C18B70"],
    dark: ["#20262D", "#C6CCD1", "#68737D", "#46515C", "#303A44", "#B98268"],
  },
  countryside: {
    label: "COUNTRYSIDE",
    title: "Fields of calm",
    description: "Golden crops, farm buildings and open fields.",
    fact: "Field colours and crop patterns change with the growing season.",
    light: ["#E8E1B1", "#E1D89B", "#BEC16B", "#9A9F42", "#62866C", "#C8794C"],
    dark: ["#292B1B", "#D6C47D", "#818B45", "#646D32", "#3E684E", "#B66F49"],
  },
  highland: {
    label: "HIGHLAND",
    title: "The higher ground",
    description: "Rugged slopes, elevated meadows and distant ridges.",
    fact: "Highland weather can shift quickly with elevation and exposure.",
    light: ["#D9D1E1", "#D8C5A0", "#B1A3C8", "#8978A9", "#718C83", "#C98F83"],
    dark: ["#282334", "#CBB58E", "#76668E", "#584C76", "#3F655E", "#B67E76"],
  },
  autumn: {
    label: "AUTUMN",
    title: "A season of colour",
    description: "Rust-coloured foliage and golden leaves.",
    fact: "Many deciduous trees change leaf colour as daylight decreases.",
    light: ["#E8B8AD", "#E9C9B5", "#D47769", "#B64D4A", "#843B40", "#D28B58"],
    dark: ["#2B1B1D", "#D8B5A0", "#B65B55", "#873C40", "#5C2D35", "#C47B54"],
  },
  tropical: {
    label: "TROPICAL",
    title: "Beneath the palms",
    description: "Dense foliage, broad leaves and warm surroundings.",
    fact: "Tropical regions receive strong sunlight through much of the year.",
    light: ["#A7D18A", "#E7C96D", "#4FA76C", "#267A54", "#175B43", "#D87572"],
    dark: ["#142B20", "#D9BC68", "#357B4F", "#205E42", "#153E31", "#C36F6D"],
  },
  riverside: {
    label: "RIVERSIDE",
    title: "Along the water",
    description: "A winding river framed by reeds and trees.",
    fact: "Water can influence the temperature of nearby surroundings.",
    light: ["#B6D9D4", "#D5B88A", "#70B5C2", "#397F9A", "#536A86", "#D68C73"],
    dark: ["#172A30", "#C4A77B", "#397B87", "#285E75", "#253C58", "#B97865"],
  },
};


/* -------------------- STORAGE -------------------- */

function loadCities() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE.cities) || "[]");
    const valid = Array.isArray(parsed) ? parsed : [];
    const unique = [];
    valid.forEach((city) => {
      if (city && Number.isFinite(city.latitude) && Number.isFinite(city.longitude)) {
        if (!unique.some((c) => sameCity(c, city))) unique.push(city);
      }
    });
    return unique.slice(0, CONFIG.maxCities);
  } catch {
    return [];
  }
}

function saveCities() {
  localStorage.setItem(STORAGE.cities, JSON.stringify(savedCities));
  renderCitySwitcher();
}

function sameCity(a, b) {
  if (!a || !b) return false;
  return Math.abs(Number(a.latitude) - Number(b.latitude)) < 0.01 &&
    Math.abs(Number(a.longitude) - Number(b.longitude)) < 0.01;
}

function cityLabel(city) {
  return city.name || "Unknown place";
}

function showToast(message) {
  const toast = $("toastMessage");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* -------------------- THEME PALETTES -------------------- */

function applyPalette(biomeKey) {
  // Plains is the real default palette. There is no separate generic theme.
  activeBiome = BIOMES[biomeKey] ? biomeKey : "plains";
  const palette = BIOMES[activeBiome][selectedMode];
  const root = document.documentElement;

  root.style.setProperty("--base", palette[0]);
  root.style.setProperty("--palette-surface", palette[1]);
  root.style.setProperty("--palette-secondary", palette[2]);
  root.style.setProperty("--palette-primary", palette[3]);
  root.style.setProperty("--palette-deep", palette[4]);
  root.style.setProperty("--palette-highlight", palette[5]);
  root.style.setProperty("--primary", palette[3]);
  root.style.setProperty("--deep", palette[4]);
  root.style.setProperty("--highlight", palette[5]);

  if (selectedMode === "light") {
    root.style.setProperty("--bg", mixHex(palette[0], "#ffffff", 0.7));
    root.style.setProperty("--surface", mixHex(palette[0], "#ffffff", 0.84));
    root.style.setProperty("--surface-2", mixHex(palette[0], palette[1], 0.55));
    root.style.setProperty("--text", "#263b36");
    root.style.setProperty("--muted", "#71847c");
  } else {
    root.style.setProperty("--bg", mixHex(palette[0], "#000000", 0.18));
    root.style.setProperty("--surface", mixHex(palette[0], "#ffffff", 0.08));
    root.style.setProperty("--surface-2", mixHex(palette[0], palette[2], 0.3));
    root.style.setProperty("--text", "#e8eee9");
    root.style.setProperty("--muted", "#a0b1a8");
  }

  document.body.dataset.mode = selectedMode;
  $("biomeTag").textContent = BIOMES[activeBiome].label;
  $("landscapeTitle").textContent = BIOMES[activeBiome].title;
  $("landscapeDescription").textContent = BIOMES[activeBiome].description;
  document.documentElement.style.colorScheme = selectedMode;
  const graph = $("metricGraph");
  if (graph) graph.dataset.graphTheme = selectedMode === "dark" ? "light" : "dark";
  updateThemeToggle();
}

function updateThemeToggle() {
  const button = $("themeToggle");
  if (!button) return;
  const nextMode = selectedMode === "dark" ? "light" : "dark";
  button.setAttribute("aria-label", `Switch to ${nextMode} mode`);
  button.title = `Switch to ${nextMode} mode`;
  button.setAttribute("aria-pressed", String(selectedMode === "dark"));
  button.innerHTML = selectedMode === "dark"
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z"/></svg>';
}

function setThemeMode(mode) {
  selectedMode = mode === "dark" ? "dark" : "light";
  localStorage.setItem(STORAGE.mode, selectedMode);
  applyPalette(activeBiome || "plains");
  if (weatherData) renderLandscape();
  if ($("metricModal")?.classList.contains("show")) renderMetricGraph();
}

function syncSystemTheme(event) {
  // Follow OS changes only until the user makes an explicit choice.
  if (localStorage.getItem(STORAGE.mode)) return;
  selectedMode = event.matches ? "dark" : "light";
  applyPalette(activeBiome || "plains");
  if (weatherData) renderLandscape();
  if ($("metricModal")?.classList.contains("show")) renderMetricGraph();
}

function mixHex(a, b, amount) {
  const parse = (hex) => hex.match(/[a-f0-9]{2}/gi).map((v) => parseInt(v, 16));
  const x = parse(a),
    y = parse(b);
  return (
    "#" +
    x
      .map((v, i) =>
        Math.round(v * (1 - amount) + y[i] * amount)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

function detectBiome(city) {
  const clean = (value) => String(value || "").toLowerCase().normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  const name = clean(city.name);
  const region = clean(city.admin1);
  const country = clean(city.country);
  const lat = Number(city.latitude);
  const lon = Number(city.longitude);
  const inIndia = country === "india" || country.includes("india");
  const is = (...names) => names.some((item) => name === clean(item));

  // Classify the physical landscape first. A city being populous does not make
  // its surrounding geography an Urban biome.
  if (is("Leh", "Gulmarg", "Spiti", "Tromso", "Yellowknife", "Nunavut", "Sapporo", "Fairbanks", "Anchorage")) return "snowland";
  if (is("Shimla", "Manali", "Srinagar", "Nainital", "Mussoorie", "Gangtok", "Dharamshala", "Reykjavik", "Interlaken", "Innsbruck", "Kathmandu", "Thimphu")) return "mountain";
  if (is("Jaisalmer", "Jodhpur", "Bikaner", "Barmer", "Muscat", "Al Ain", "Riyadh", "Dubai")) return "desert";
  if (is("Jaipur")) return "desert"; // semi-arid edge of the Thar region
  if (is("Mumbai", "Bombay", "Chennai", "Madras", "Goa", "Panaji", "Mangalore", "Mangaluru", "Gokarna", "Varkala", "Alappuzha", "Alleppey", "Puducherry", "Pondicherry", "Kochi", "Visakhapatnam", "Vizag", "Puri", "Miami", "Lisbon", "Perth", "Adelaide", "Cape Town", "Sydney", "Melbourne", "Auckland", "Hong Kong", "Tokyo")) return "coastal";
  if (is("Varanasi", "Banaras", "Prayagraj", "Allahabad", "Rishikesh", "Haridwar", "Patna", "Kolkata", "Calcutta", "Guwahati", "Amsterdam", "Venice", "Budapest")) return "riverside";
  if (is("Sundarbans", "Amazonas", "Manaus", "Congo", "Borneo", "Coorg", "Kodagu", "Munnar", "Munnar Town", "Shillong", "Aizawl", "Kohima", "Itanagar", "Cherrapunji", "Mawlynnong")) return "forest";
  if (is("Dehradun", "Mysuru", "Mysore", "Bengaluru", "Bangalore", "Hyderabad", "Pune", "Nashik", "Nagpur", "Bhopal", "Indore", "Jabalpur", "Ranchi", "Jammu", "La Paz", "Queenstown", "Edinburgh")) return "highland";
  if (is("Kyoto", "Boston", "Montreal", "Quebec City")) return "autumn";
  if (is("Singapore", "Kuala Lumpur", "Jakarta", "Colombo", "Kochi", "Darwin", "Manaus")) return "tropical";
  if (is("Biei", "Biei Town", "Furano")) return "countryside";
  if (name.includes("village") || name.includes("farm") || name.includes("countryside")) return "countryside";

  if (inIndia) {
    // The Indo-Gangetic plain is the sensible default for most northern cities.
    if (lat >= 23.5 && lat <= 30.5 && lon >= 73 && lon <= 89) return "plains";
    // Deccan plateau and central elevated interiors.
    if (lat >= 11 && lat <= 23.5 && lon >= 73 && lon <= 86) return "highland";
    // Northeastern hill/forest belt, excluding the low-lying Brahmaputra plain.
    if (lat >= 22 && lat <= 29 && lon >= 89 && lon <= 97) return lat < 25 ? "tropical" : "forest";
    // Remaining Indian locations default to the geographically broad plains type,
    // not Urban merely because the geocoder returned a city.
    return "plains";
  }

  // A small, deliberate Urban set: only dense global city cores. Natural
  // coastal, river, mountain and desert matches above always take precedence.
  if (is("Tokyo", "New York", "Chicago", "London", "Paris", "Seoul", "Berlin", "Toronto")) return "urban";

  // Broad physical-climate clues for locations without a curated city match.
  if (Math.abs(lat) > 60) return "snowland";
  if (Math.abs(lat) < 23 && (lon >= 90 || lon <= -60)) return "tropical";
  if (Math.abs(lat) < 35 && lon >= 35 && lon <= 75) return "desert";
  if (Number.isFinite(Number(city.elevation)) && Number(city.elevation) >= 1800) return "mountain";
  if (Number.isFinite(Number(city.elevation)) && Number(city.elevation) >= 700) return "highland";
  return "plains";
}

/* -------------------- WEATHER SYMBOLS -------------------- */

function weatherInfo(code, isDay = 1) {
  if (code === 0)
    return { label: isDay ? "Clear sky" : "Clear night", type: "clear" };
  if ([1, 2].includes(code)) return { label: "Partly cloudy", type: "partly" };
  if (code === 3) return { label: "Overcast", type: "cloud" };
  if ([45, 48].includes(code)) return { label: "Haze / fog", type: "haze" };
  if ([51, 53, 55, 56, 57].includes(code))
    return { label: "Drizzle", type: "rain" };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return { label: "Rain", type: "rain" };
  if ([71, 73, 75, 77, 85, 86].includes(code))
    return { label: "Snow", type: "snow" };
  if ([95, 96, 99].includes(code))
    return { label: "Thunderstorm", type: "storm" };
  return { label: "Variable conditions", type: "cloud" };
}

function weatherSVG(type, day = true) {
  const sun = `<circle cx="12" cy="12" r="5"/><path d="M12 1.8v2.3M12 19.9v2.3M1.8 12h2.3M19.9 12h2.3M4.8 4.8l1.6 1.6m11.2 11.2 1.6 1.6m0-14.4-1.6 1.6M6.4 17.6l-1.6 1.6"/>`;
  const cloud = `<path d="M6 18h11a4 4 0 0 0 .3-8A6 6 0 0 0 6 9a4.5 4.5 0 0 0 0 9Z"/>`;
  let drawing = cloud;

  if (type === "clear")
    drawing = day
      ? sun
      : `<path d="M19.5 15.2A8 8 0 0 1 8.8 4.5 8.2 8.2 0 1 0 19.5 15.2Z"/>`;
  if (type === "partly")
    drawing = `<path d="${sun}"/><path d="M7 19h11a4 4 0 0 0 .3-8A5.8 5.8 0 0 0 7 10a4.5 4.5 0 0 0 0 9Z"/>`;
  if (type === "fog") drawing = `<path d="M5 10h13M3 14h17M6 18h12"/>`;
  if (type === "rain")
    drawing = `${cloud}<path d="m8 20-1 2m6-2-1 2m6-2-1 2"/>`;
  if (type === "snow")
    drawing = `${cloud}<path d="M8 20v3m-2-1.5h4m-2-2 2 2m-2 0 2-2m6-.5v3m-2-1.5h4"/>`;
  if (type === "storm")
    drawing = `${cloud}<path d="m13 17-4 5h4l-1 3 5-6h-4l1-2"/>`;

  return `<svg viewBox="0 0 24 27" aria-hidden="true">${drawing}</svg>`;
}

/* -------------------- LANDSCAPE SVG BUILDER -------------------- */

function landscapeSVG(biome, type, isDay) {
  const p = BIOMES[biome][selectedMode];
  const [sky, surface, secondary, primary, deep, accent] = p;
  const night = !isDay;
  const skyTop = night ? mixHex(sky, "#17202c", 0.35) : sky;
  const sunMoon = night
    ? `<path d="M760 65a29 29 0 1 0 35 35 31 31 0 0 1-35-35Z" fill="#F2E5C5" opacity=".9"/>`
    : `<circle cx="770" cy="75" r="30" fill="#F8D99A" opacity=".9"/>`;

  const cloud = `<g fill="#fff" opacity=".42"><path d="M110 115c-2-17 18-27 34-18 8-24 44-25 53-1 22-2 31 27 9 34H129c-11 0-19-6-19-15Z"/><path d="M590 150c-2-15 14-23 28-16 8-19 37-20 44 0 18-1 26 22 7 28h-63c-10 0-16-5-16-12Z"/></g>`;

  const nightLights = night ? `<g class="night-lights" fill="#FFE3A0" filter="url(#lightGlow)">
    ${biome === "urban" ? Array.from({length:28},(_,i)=>`<rect x="${52+(i%7)*122}" y="${174+Math.floor(i/7)*40}" width="7" height="11" rx="1" opacity=".${i%3+6}"/>`).join("") : ""}
    ${biome === "countryside" ? `<rect x="180" y="250" width="28" height="55" fill="#FFE3A0" opacity=".28"/><rect x="188" y="260" width="9" height="13" rx="1"/><circle cx="560" cy="210" r="5"/>` : ""}
    ${biome === "forest" ? Array.from({length:12},(_,i)=>`<circle cx="${110+(i*61)%690}" cy="${265+(i*23)%115}" r="3" opacity=".${i%3+5}"/>`).join("") : ""}
    ${biome === "riverside" ? `<circle cx="100" cy="250" r="4"/><circle cx="270" cy="250" r="4"/><circle cx="690" cy="300" r="4"/>` : ""}
    ${!["urban","countryside","forest","riverside"].includes(biome) ? Array.from({length:9},(_,i)=>`<circle cx="${100+i*86}" cy="${315+(i%3)*25}" r="2.8" opacity=".65"/>`).join("") : ""}
  </g>` : "";
  const common = `
    <defs><filter id="lightGlow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
    <rect width="900" height="440" fill="${skyTop}"/>
    ${sunMoon}${cloud}
    <path d="M0 260 Q180 195 330 255 T650 235 T900 260V440H0Z" fill="${secondary}" opacity=".55"/>
  `;

  const scenes = {
    plains: `
      <path d="M0 285 Q170 220 330 285 T620 270 T900 290V440H0Z" fill="${secondary}"/>
      <path d="M0 330 Q190 270 360 330 T690 310 T900 340V440H0Z" fill="${primary}"/>
      <path d="M0 370 Q180 315 370 375 T730 350 T900 370V440H0Z" fill="${deep}"/>
      <g fill="${surface}" opacity=".8"><path d="M120 355q-12-35-4-48 16 25 10 48m14 8q-2-28 12-39 5 26-7 42"/><path d="M690 350q-8-32 5-48 12 25 2 47m15 4q4-25 20-32 0 22-15 36"/></g>
      <path d="M0 402Q180 365 330 400T650 390T900 405" fill="none" stroke="${accent}" stroke-width="3" opacity=".6"/>
    `,
    desert: `
      <path d="M0 290Q160 170 350 295T690 260T900 285V440H0Z" fill="${secondary}"/>
      <path d="M0 330Q180 240 390 335T720 310T900 330V440H0Z" fill="${primary}"/>
      <path d="M0 375Q200 300 400 370T760 360T900 380V440H0Z" fill="${surface}"/>
      <path d="M550 280l48-125 33 50 27-68 58 143Z" fill="${deep}" opacity=".75"/>
      <g stroke="${deep}" stroke-width="8" stroke-linecap="round" fill="none"><path d="M165 355v-80m0 25-32-22m32 22 28-35m-28 35 2 48m2-50 31 5"/></g>
      <g fill="${accent}"><path d="M132 276q-5-22-19-24 0 22 19 30m18-8q7-24 25-25-2 23-25 31"/></g>
    `,
    snowland: `
      <path d="M0 290 150 115 270 250 420 85 600 260 735 120 900 290V440H0Z" fill="${deep}"/>
      <path d="m92 185 58-70 45 57-27-9-17 16-17-9Z M350 170l70-85 76 108-45-23-27 20-29-21Z M680 190l55-70 63 93-36-16-25 18-22-19Z" fill="#F7F7F0"/>
      <path d="M0 300Q180 265 360 320T700 295T900 315V440H0Z" fill="${secondary}"/>
      <path d="M0 360Q200 325 430 365T900 350V440H0Z" fill="${surface}"/>
      <g fill="${deep}"><path d="M120 360l-35-70h22l-31-50h21l-24-40 43 0 43 0-24 40h21l-31 50h22Z"/><path d="M760 360l-35-70h22l-31-50h21l-24-40h43l-24 40h21l-31 50h22Z"/></g>
    `,
    forest: `
      <path d="M0 265Q180 205 340 275T660 250T900 270V440H0Z" fill="${secondary}"/>
      <path d="M0 340Q200 275 430 340T900 320V440H0Z" fill="${primary}"/>
      <g fill="${deep}"><path d="M70 345V170h18v175Z"/><path d="m79 80-55 110h35l-48 77h136l-48-77h35Z"/><path d="M230 350V150h20v200Z"/><path d="m240 55-70 130h42l-54 83h164l-54-83h42Z"/><path d="M760 350V165h19v185Z"/><path d="m769 70-62 118h38l-47 79h142l-47-79h38Z"/><path d="M850 355V200h15v155Z"/><path d="m858 120-50 100h30l-39 65h118l-39-65h30Z"/></g>
      <g fill="${accent}"><ellipse cx="340" cy="380" rx="38" ry="12"/><circle cx="350" cy="367" r="5"/><circle cx="365" cy="372" r="4"/></g>
      <path d="M0 405Q180 365 360 402T700 390T900 405" fill="none" stroke="${surface}" stroke-width="10"/>
    `,
    mountain: `
      <path d="M0 330 145 135 250 260 430 70 600 280 735 120 900 330V440H0Z" fill="${deep}"/>
      <path d="m93 205 52-70 47 78-35-17-15 16-17-14Z M355 155l75-85 72 90-43-23-26 22-26-18Z M681 185l54-65 55 83-35-19-21 15-18-15Z" fill="${surface}"/>
      <path d="M0 330Q170 260 360 335T690 310T900 330V440H0Z" fill="${secondary}"/>
      <path d="M0 385Q190 335 380 385T720 365T900 390V440H0Z" fill="${primary}"/>
      <path d="M0 425Q180 390 360 420T720 405T900 425" stroke="${accent}" stroke-width="4" fill="none"/>
    `,
    coastal: `
      <path d="M0 265Q150 230 300 275T590 260T900 245V440H0Z" fill="${secondary}"/>
      <path d="M0 305Q160 265 300 315T600 300T900 285V440H0Z" fill="${primary}"/>
      <path d="M0 340Q180 300 350 350T700 330T900 340V440H0Z" fill="${deep}"/>
      <path d="M0 380Q180 350 370 385T720 370T900 380" fill="none" stroke="${surface}" stroke-width="5" opacity=".8"/>
      <path d="M0 410Q170 380 360 410T720 400T900 410" fill="none" stroke="${accent}" stroke-width="3" opacity=".8"/>
      <path d="M130 310q-10-55 8-100m-8 50-28-30m28 12 26-34" fill="none" stroke="${deep}" stroke-width="7" stroke-linecap="round"/>
      <path d="M118 210q-25-32-39-16 9 26 39 16m20-5q25-32 38-15-8 25-38 15" fill="${primary}"/>
    `,
    urban: `
      <path d="M0 300H900V440H0Z" fill="${deep}"/>
      <g fill="${secondary}">
        <path d="M35 195h95v170H35z"/><path d="M145 140h110v225H145z"/><path d="M270 215h85v150h-85z"/><path d="M375 105h120v260H375z"/><path d="M515 175h95v190h-95z"/><path d="M635 125h110v240H635z"/><path d="M765 205h95v160h-95z"/>
      </g>
      <g fill="${surface}" opacity=".9">
        ${Array.from({ length: 35 }, (_, i) => `<rect x="${48 + (i % 7) * 122}" y="${165 + Math.floor(i / 7) * 40}" width="7" height="11" rx="1"/>`).join("")}
      </g>
      <path d="M0 365H900V440H0Z" fill="${primary}"/>
      <path d="M0 408H900" stroke="${accent}" stroke-width="3" stroke-dasharray="30 20"/>
    `,
    countryside: `
      <path d="M0 270Q180 215 350 270T690 250T900 270V440H0Z" fill="${secondary}"/>
      <path d="M0 315Q170 270 350 320T700 300T900 315V440H0Z" fill="${surface}"/>
      <path d="M0 365Q190 320 390 365T720 350T900 370V440H0Z" fill="${primary}"/>
      <path d="M120 305v-75l75-50 75 50v75Z" fill="${accent}"/>
      <path d="M108 230l87-65 87 65Z" fill="${deep}"/>
      <rect x="180" y="250" width="28" height="55" fill="${surface}"/>
      <rect x="225" y="250" width="24" height="24" fill="${deep}"/>
      <path d="M560 315v-105m0 0-35-35m35 35 35-35m-35 35v48" stroke="${deep}" stroke-width="5" fill="none" stroke-linecap="round"/>
      <circle cx="560" cy="210" r="8" fill="${accent}"/>
      <g stroke="${deep}" stroke-width="2" opacity=".6"><path d="M0 390l18-25m20 25 18-25m20 25 18-25m20 25 18-25m20 25 18-25m20 25 18-25m20 25 18-25"/></g>
    `,
    highland: `
      <path d="M0 270Q100 175 250 240T520 205T900 245V440H0Z" fill="${secondary}"/>
      <path d="M0 315Q170 235 340 300T690 260T900 300V440H0Z" fill="${deep}"/>
      <path d="M0 360Q160 300 330 360T670 330T900 360V440H0Z" fill="${primary}"/>
      <path d="M0 405Q170 360 360 405T720 380T900 405" stroke="${surface}" stroke-width="7" fill="none"/>
      <g fill="${accent}"><path d="M180 340q-10-42 12-57 22 17 12 57Z"/><path d="M700 330q-8-37 12-52 20 15 10 52Z"/></g>
    `,
    autumn: `
      <path d="M0 290Q170 235 350 290T700 270T900 290V440H0Z" fill="${secondary}"/>
      <path d="M0 350Q180 290 380 350T720 330T900 350V440H0Z" fill="${deep}"/>
      <g><path d="M160 350V190m-48 35q-10-55 48-75 55 15 48 70-10 35-48 38-35-4-48-33Z" fill="${accent}"/><path d="M735 355V185m-55 40q-8-58 55-80 60 18 54 75-15 40-54 42-40-5-55-37Z" fill="${surface}"/></g>
      <path d="M0 390Q170 350 350 395T700 375T900 395V440H0Z" fill="${primary}"/>
      <g fill="${accent}" class="falling-leaf"><path d="M300 370q15-18 28 0-13 20-28 0Z"/><path d="M420 400q15-18 28 0-13 20-28 0Z"/><path d="M610 380q15-18 28 0-13 20-28 0Z"/></g>
      <path d="M450 365v-35m-24 5q24-22 48 0" stroke="${surface}" stroke-width="6" fill="none"/>
    `,
    tropical: `
      <path d="M0 280Q180 210 350 275T680 250T900 270V440H0Z" fill="${secondary}"/>
      <path d="M0 340Q160 280 350 340T700 315T900 340V440H0Z" fill="${deep}"/>
      <g stroke="${deep}" stroke-width="8" fill="none" stroke-linecap="round"><path d="M150 365Q145 220 170 140"/><path d="M750 365Q735 220 760 125"/></g>
      <g fill="${primary}"><path d="M170 145q-95-55-120-5 64 12 120 5Zm0 0q-70-100-95-65 32 52 95 65Zm0 0q10-105 52-92 8 58-52 92Zm0 0q105-70 116-30-55 40-116 30Z"/><path d="M760 130q-95-55-120-5 64 12 120 5Zm0 0q-70-100-95-65 32 52 95 65Zm0 0q10-105 52-92 8 58-52 92Zm0 0q105-70 116-30-55 40-116 30Z"/></g>
      <path d="M0 390Q190 350 380 390T720 375T900 395V440H0Z" fill="${surface}"/>
      <g fill="${accent}"><ellipse cx="350" cy="355" rx="18" ry="8"/><ellipse cx="390" cy="380" rx="23" ry="9"/><ellipse cx="550" cy="360" rx="20" ry="8"/></g>
    `,
    riverside: `
      <path d="M0 270Q180 205 350 265T690 250T900 270V440H0Z" fill="${secondary}"/>
      <path d="M0 330Q160 280 300 330T580 315T900 330V440H0Z" fill="${deep}"/>
      <path d="M360 245Q430 280 390 330Q350 380 430 440H690Q580 375 620 325Q660 280 590 240Z" fill="${primary}"/>
      <path d="M390 270Q450 300 415 335Q385 370 455 440M560 260Q620 300 580 340Q550 375 620 430" fill="none" stroke="${surface}" stroke-width="5" opacity=".75" class="water-shimmer"/>
      <g fill="${accent}"><path d="M125 355q-8-45 5-70 13 26 5 70m14 0q-2-35 13-53 7 34-6 53"/><path d="M760 350q-8-45 5-70 13 26 5 70m14 0q-2-35 13-53 7 34-6 53"/></g>
      <path d="M40 245q100-50 190 0" fill="none" stroke="${surface}" stroke-width="10"/>
      <path d="M40 245v40m190-40v40" stroke="${deep}" stroke-width="6"/>
    `,
  };

  let weatherOverlay = "";
  if (type === "rain" || type === "storm") {
    weatherOverlay = `<g class="rain" stroke="#D9EDF0" stroke-width="2" opacity=".75">
      ${Array.from({ length: 110 }, (_, i) => {
        const x = (i * 83) % 900,
          y = (i * 47) % 440,
          len = [12, 17, 22, 27][i % 4];
        return `<line x1="${x}" y1="${y}" x2="${x - 7}" y2="${y + len}" style="animation-delay:${(i % 10) * -0.12}s"/>`;
      }).join("")}
    </g>`;
  } else if (type === "snow") {
    weatherOverlay = `<g class="snow" fill="#fff" opacity=".8">
      ${Array.from({ length: 48 }, (_, i) => `<circle cx="${(i * 71) % 900}" cy="${(i * 43) % 440}" r="${(i % 3) + 1}" style="animation-delay:${(i % 9) * -0.6}s"/>`).join("")}
    </g>`;
  } else if (type === "fog" || type === "haze") {
    weatherOverlay = `<g class="haze-layer" fill="none" stroke="#fff" stroke-width="24" opacity=".28"><path d="M0 225H900M0 275H900M0 325H900"/></g>`;
  } else if (type === "windy") {
    weatherOverlay = `<g class="wind-streaks" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".42"><path d="M-30 180Q190 145 360 180T930 165M-20 220Q160 195 320 220T920 205M-40 260Q180 230 370 260T940 245"/></g>`;
  }

  return `
    <svg viewBox="0 0 900 440" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${BIOMES[biome].label} landscape">
      ${common}
      ${scenes[biome] || scenes.plains}
      ${nightLights}
      ${weatherOverlay}
      <rect x="0" y="0" width="900" height="440" fill="none" stroke="${deep}" stroke-opacity=".08" stroke-width="2"/>
    </svg>
  `;
}

/* -------------------- API REQUESTS -------------------- */

async function fetchJSON(url, options = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    options.timeout || 12000,
  );
  try {
    const response = await fetch(url, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || data.error) {
      throw new Error(data.reason || `Request failed (${response.status})`);
    }
    return data;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeAirData(data, timezone = "auto") {
  if (!data) return null;
  const existingCurrent = data.current || {};

  // Some grid/time combinations omit one or more current values. Use the nearest hourly
  // model timestep rather than silently displaying zero.
  const hourly = data.hourly;
  if (!hourly?.time?.length) return data;

  let targetParts;
  try {
    const apiCurrent = String(existingCurrent.time || "").match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (apiCurrent) {
      targetParts = { year:+apiCurrent[1], month:+apiCurrent[2], day:+apiCurrent[3], hour:+apiCurrent[4], minute:+apiCurrent[5] };
    } else {
      targetParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: timezone === "auto" ? undefined : timezone,
        year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      }).formatToParts(new Date()).reduce((acc, p) => {
        if (p.type !== "literal") acc[p.type] = Number(p.value);
        return acc;
      }, {});
    }
  } catch {
    targetParts = {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      day: new Date().getDate(),
      hour: new Date().getHours(),
      minute: new Date().getMinutes(),
    };
  }

  const target = Date.UTC(
    targetParts.year,
    targetParts.month - 1,
    targetParts.day,
    targetParts.hour,
    targetParts.minute,
  );
  let nearestIndex = 0;
  let nearestDistance = Infinity;
  hourly.time.forEach((stamp, index) => {
    const match = String(stamp).match(
      /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/,
    );
    if (!match) return;
    const [, y, m, d, h, min] = match;
    const candidate = Date.UTC(+y, +m - 1, +d, +h, +min);
    const distance = Math.abs(candidate - target);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });

  const current = { ...existingCurrent };
  ["us_aqi", "pm2_5", "pm10", "ozone"].forEach((key) => {
    if (
      current[key] !== null &&
      current[key] !== undefined &&
      Number.isFinite(Number(current[key]))
    )
      return;
    const value = hourly[key]?.[nearestIndex];
    if (value !== null && value !== undefined && Number.isFinite(Number(value)))
      current[key] = Number(value);
  });
  return { ...data, current, _fallbackTime: hourly.time[nearestIndex] };
}

async function fetchWeather(city) {
  const params = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone || "auto",
    forecast_days: "14",
    current: [
      "temperature_2m",
      "relative_humidity_2m",
      "apparent_temperature",
      "is_day",
      "precipitation",
      "weather_code",
      "wind_speed_10m",
      "surface_pressure",
    ].join(","),
    hourly: [
      "temperature_2m",
      "precipitation_probability",
      "precipitation",
      "wind_speed_10m",
      "relative_humidity_2m",
      "surface_pressure",
      "cloud_cover",
      "visibility",
      "uv_index",
      "weather_code",
      "is_day",
    ].join(","),
    daily: [
      "weather_code",
      "temperature_2m_max",
      "temperature_2m_min",
      "sunrise",
      "sunset",
      "precipitation_sum",
      "uv_index_max",
      "wind_speed_10m_max",
    ].join(","),
  });
  return fetchJSON(`${CONFIG.weatherURL}?${params}`, { timeout: 14000 });
}

async function fetchAirQuality(city) {
  const airParams = new URLSearchParams({
    latitude: city.latitude,
    longitude: city.longitude,
    timezone: city.timezone || "auto",
    forecast_days: "1",
    current: "us_aqi,pm2_5,pm10,ozone",
    hourly: "us_aqi,pm2_5,pm10,ozone",
  });
  try {
    const result = await fetchJSON(`${CONFIG.airURL}?${airParams}`, {
      timeout: 9000,
    });
    return normalizeAirData(result, city.timezone || "auto");
  } catch (error) {
    console.warn("Atmos AQI request failed:", error);
    return null;
  }
}

function cityCacheKey(city) {
  return `${Number(city.latitude).toFixed(3)},${Number(city.longitude).toFixed(3)}`;
}
async function loadCity(city, options = {}) {
  const requestId = ++cityRequestId;
  isLoading = true;
  showLoading(true, `Getting the forecast for ${cityLabel(city)}...`);

  activeCity = { ...city };
  $("cityName").textContent = cityLabel(city);
  $("cityRegion").textContent = [city.admin1, city.country]
    .filter(Boolean)
    .join(", ");
  $("locationBadge").textContent = city.isCurrent
    ? "CURRENT LOCATION"
    : city.isSaved
      ? "YOUR PLACE"
      : "CITY PREVIEW";

  const key = cityCacheKey(city);
  const cachedWeather = weatherCache.get(key);
  const cachedAir = airCache.get(key);
  const now = Date.now();

  try {
    weatherData =
      cachedWeather && now - cachedWeather.time < DATA_CACHE_MS
        ? cachedWeather.data
        : await fetchWeather(city);

    if (requestId !== cityRequestId) return;

    if (!cachedWeather || now - cachedWeather.time >= DATA_CACHE_MS) {
      weatherCache.set(key, { data: weatherData, time: Date.now() });
    }

    airData =
      cachedAir && now - cachedAir.time < DATA_CACHE_MS ? cachedAir.data : null;

    activeCity.timezone = weatherData.timezone || city.timezone || "auto";
    const biome = detectBiome(activeCity);
    applyPalette(biome);

    renderWeather();
    renderAir();
    renderForecast();
    renderSun();
    renderInsights();
    renderCitySwitcher();
    updateClock();
    lastWeatherFetch = Date.now();

    // AQI never blocks the main forecast. Cached data appears immediately,
    // then the air panel refreshes independently in the background.
    if (!cachedAir || now - cachedAir.time >= DATA_CACHE_MS) {
      fetchAirQuality(city).then((air) => {
        if (requestId !== cityRequestId) return;
        airData = air;
        if (air) airCache.set(key, { data: air, time: Date.now() });
        renderAir();
        renderInsights();
      });
    }
  } catch (error) {
    if (requestId !== cityRequestId) return;
    console.error(error);
    showToast("Weather data could not be loaded. Check your connection.");
    $("weatherCondition").textContent = "Weather unavailable";
    $("updatedTime").textContent = "Unable to update";
  } finally {
    if (requestId === cityRequestId) {
      isLoading = false;
      showLoading(false);
    }
  }
}
function showLoading(show, message = "") {
  $("loadingMessage").textContent = message || "Getting your local forecast...";
  $("appLoading").classList.toggle("hidden", !show);
}

/* -------------------- RENDER WEATHER -------------------- */

function convertTemp(value) {
  if (value == null || !Number.isFinite(Number(value))) return "--";
  return selectedUnit === "f"
    ? Math.round((value * 9) / 5 + 32)
    : Math.round(value);
}
function tempText(value) {
  return `${convertTemp(value)}°`;
}
function unitText() {
  return selectedUnit === "f" ? "°F" : "°C";
}
function kmh(value) {
  return Math.round(value ?? 0);
}
function parseLocalStamp(value) {
  const m = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/);
  if (!m) return null;
  return { year:+m[1], month:+m[2], day:+m[3], hour:+(m[4] || 0), minute:+(m[5] || 0) };
}
function formatClockParts(hour, minute, format = selectedTimeFormat) {
  if (format === "24") return `${String(hour).padStart(2,"0")}:${String(minute).padStart(2,"0")}`;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${String(hour % 12 || 12).padStart(2,"0")}:${String(minute).padStart(2,"0")} ${suffix}`;
}
function timeOnly(value) {
  const parts = parseLocalStamp(value);
  return parts ? formatClockParts(parts.hour, parts.minute) : "--:--";
}
function dateOnly(value, options = {}) {
  const parts = parseLocalStamp(value);
  if (!parts) return "--";
  const date = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, 12));
  return new Intl.DateTimeFormat([], { ...options, timeZone: "UTC" }).format(date);
}

function buildCityFacts() {
  const city = (activeCity.name || "").toLowerCase();
  const facts = {
    lucknow: [
      "Lucknow sits on the fertile Indo-Gangetic Plain.",
      "The Gomti River flows through the heart of Lucknow.",
      "Lucknow is known for its historic Awadhi architecture.",
    ],
    jaipur: [
      "Jaipur is part of Rajasthan's semi-arid region.",
      "The Aravalli hills shape the landscape around Jaipur.",
      "Jaipur is known as the Pink City.",
    ],
    mumbai: [
      "Mumbai stretches along India's Arabian Sea coastline.",
      "Mumbai's climate is strongly shaped by the Arabian Sea.",
      "The city occupies a peninsula on India's west coast.",
    ],
    delhi: [
      "Delhi lies in the northern part of the Indo-Gangetic Plain.",
      "The Yamuna River runs through the National Capital Territory.",
      "Delhi experiences very hot summers and cool winters.",
    ],
    shimla: [
      "Shimla is set along the forested slopes of the Himalayas.",
      "Shimla's elevation gives it a cooler climate than the plains.",
      "The surrounding hills are part of the western Himalaya.",
    ],
  };
  const curated = facts[city] || [];
  const biomeFact = BIOMES[activeBiome]?.fact;
  return [...new Set([...curated, ...(biomeFact ? [biomeFact] : [])])].slice(0, 4);
}

function showNextCityFact() {
  const el = $("cityFact");
  if (!el || !cityFactItems.length) return;
  if (cityFactItems.length === 1) {
    el.textContent = cityFactItems[0];
    return;
  }
  let next = cityFactIndex;
  while (next === cityFactIndex)
    next = Math.floor(Math.random() * cityFactItems.length);
  cityFactIndex = next;
  el.classList.add("fact-changing");
  setTimeout(() => {
    el.textContent = cityFactItems[cityFactIndex];
    el.classList.remove("fact-changing");
  }, 220);
}

function resetCityFacts() {
  cityFactItems = buildCityFacts();
  cityFactIndex = 0;
  $("cityFact").textContent =
    cityFactItems[0] || "A little detail about your local surroundings.";
  $("cityFact").classList.remove("fact-changing");
}

function renderWeather() {
  const c = weatherData.current;
  const today = weatherData.daily;
  const code = c.weather_code;
  const info = weatherInfo(code, c.is_day);

  $("currentTemp").textContent = convertTemp(c.temperature_2m);
  $("currentUnit").textContent = unitText();
  $("weatherCondition").textContent = info.label;
  $("feelsLike").textContent = tempText(c.apparent_temperature);
  $("highTemp").textContent = tempText(today.temperature_2m_max[0]);
  $("lowTemp").textContent = tempText(today.temperature_2m_min[0]);

  $("metricTemperatureValue").textContent = tempText(c.temperature_2m);
  $("metricTemperatureNote").textContent =
    `Feels like ${tempText(c.apparent_temperature)}`;
  $("metricHumidityValue").textContent =
    `${Math.round(c.relative_humidity_2m)}%`;
  $("metricHumidityNote").textContent = humidityText(c.relative_humidity_2m);
  $("humidityProgress").style.width =
    `${Math.max(0, Math.min(100, c.relative_humidity_2m))}%`;

  $("metricWindValue").innerHTML =
    `${kmh(c.wind_speed_10m)} <small>km/h</small>`;
  $("metricWindNote").textContent = windText(c.wind_speed_10m);
  $("metricRainValue").innerHTML =
    `${Number(today.precipitation_sum[0] || 0).toFixed(1)} <small>mm</small>`;
  $("metricRainNote").textContent = "Expected today";
  $("metricUVValue").textContent = Number(today.uv_index_max[0] || 0).toFixed(
    1,
  );
  $("metricUVNote").textContent = uvText(today.uv_index_max[0]);
  $("metricPressureValue").innerHTML =
    `${Math.round(c.surface_pressure)} <small>hPa</small>`;
  $("metricPressureNote").textContent = "Surface pressure";

  $("updatedTime").textContent = `Updated ${timeOnly(c.time)}`;
  $("forecastUnitLabel").textContent = unitText();

  resetCityFacts();

  renderLandscape();
  renderMiniTemperatureChart();
}

function humidityText(v) {
  if (v < 30) return "Relatively dry air";
  if (v < 60) return "Comfortable humidity";
  if (v < 80) return "Humid conditions";
  return "Very humid conditions";
}
function windText(v) {
  if (v < 10) return "Light breeze";
  if (v < 25) return "Gentle to moderate wind";
  if (v < 40) return "Fresh breeze";
  return "Strong wind";
}
function uvText(v) {
  if (v < 3) return "Low exposure";
  if (v < 6) return "Moderate exposure";
  if (v < 8) return "High exposure";
  if (v < 11) return "Very high exposure";
  return "Extreme exposure";
}

function renderLandscape() {
  if (!weatherData) return;
  const current = weatherData.current;
  const info = weatherInfo(current.weather_code, current.is_day);
  const windy = Number(current.wind_speed_10m || 0) >= 35;
  const effect = windy && ["clear", "partly", "cloud"].includes(info.type) ? "windy" : info.type;
  $("landscapeScene").innerHTML = landscapeSVG(
    activeBiome,
    effect,
    current.is_day === 1,
  );
  $("landscapeWeatherIcon").innerHTML = weatherSVG(
    info.type,
    current.is_day === 1,
  );
  $("dayNightTag").textContent = current.is_day ? "DAYTIME" : "NIGHTTIME";
  if ($("sceneLoading")) $("sceneLoading").style.display = "none";
}

/* -------------------- AIR QUALITY -------------------- */

function renderAir() {
  const current = airData?.current || {};
  const gauge = $("aqiGauge");
  const numeric = (value) =>
    value !== null &&
    value !== undefined &&
    value !== "" &&
    Number.isFinite(Number(value));
  const showValue = (id, value) => {
    $(id).textContent = numeric(value) ? Number(value).toFixed(1) : "--";
  };

  const hasAQI = numeric(current.us_aqi);
  const aqi = hasAQI ? Math.round(Number(current.us_aqi)) : null;

  let label = "AQI unavailable";
  let advice =
    "The air-quality model has no current AQI reading for this location.";
  let color = "var(--surface-2)";
  let level = "unavailable";

  if (hasAQI) {
    if (aqi <= 50) {
      label = "Good";
      advice = "Air quality is generally satisfactory.";
      color = "#55a878";
      level = "good";
    } else if (aqi <= 100) {
      label = "Moderate";
      advice =
        "Unusually sensitive people may want to limit prolonged outdoor exertion.";
      color = "#d4ad4c";
      level = "moderate";
    } else if (aqi <= 150) {
      label = "Unhealthy for sensitive groups";
      advice =
        "Sensitive groups should reduce prolonged or heavy outdoor exertion.";
      color = "#d88950";
      level = "sensitive";
    } else if (aqi <= 200) {
      label = "Unhealthy";
      advice = "Consider reducing prolonged outdoor activity.";
      color = "#c86a65";
      level = "unhealthy";
    } else if (aqi <= 300) {
      label = "Very unhealthy";
      advice = "Reduce outdoor exposure where possible.";
      color = "#9b6c9e";
      level = "very-unhealthy";
    } else {
      label = "Hazardous";
      advice = "Avoid outdoor exertion and follow local health guidance.";
      color = "#80576b";
      level = "hazardous";
    }
  }

  $("aqiValue").textContent = hasAQI ? String(aqi) : "--";
  $("aqiStatus").textContent = label;
  $("aqiAdvice").textContent = advice;
  gauge.style.background = hasAQI
    ? `conic-gradient(${color} ${(Math.min(Math.max(aqi, 0), 500) / 500) * 360}deg, var(--surface-2) 0deg)`
    : "conic-gradient(var(--surface-2) 360deg, transparent 0deg)";
  gauge.dataset.level = level;

  showValue("pm25Value", current.pm2_5);
  showValue("pm10Value", current.pm10);
  showValue("ozoneValue", current.ozone);
}

/* -------------------- SUNRISE / SUNSET -------------------- */

function renderSun() {
  const d = weatherData.daily;
  const sunrise = parseLocalStamp(d.sunrise[0]);
  const sunset = parseLocalStamp(d.sunset[0]);
  if (!sunrise || !sunset) return;
  $("sunriseTime").textContent = timeOnly(d.sunrise[0]);
  $("sunsetTime").textContent = timeOnly(d.sunset[0]);
  const startMinutes = sunrise.hour * 60 + sunrise.minute;
  const endMinutes = sunset.hour * 60 + sunset.minute;
  const duration = Math.max(0, endMinutes - startMinutes);
  $("daylightDuration").textContent = `${Math.floor(duration / 60)}h ${duration % 60}m`;
  const nowParts = parseLocalStamp(weatherData.current.time) || (() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: weatherData.timezone, year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23" }).formatToParts(new Date());
    const o = Object.fromEntries(parts.filter(x=>x.type!=="literal").map(x=>[x.type,Number(x.value)]));
    return { hour:o.hour, minute:o.minute };
  })();
  const nowMinutes = nowParts.hour * 60 + nowParts.minute;
  const progress = Math.max(0, Math.min(1, (nowMinutes - startMinutes) / Math.max(1, duration)));
  const x = 22 + 316 * progress;
  const y = 100 - Math.sin(progress * Math.PI) * 91;
  $("sunArcDot").setAttribute("cx", x);
  $("sunArcDot").setAttribute("cy", y);
  $("sunArcProgress").style.strokeDashoffset = String(500 - progress * 500);
  $("sunriseNote").textContent = "First light";
  $("sunsetNote").textContent = "Daylight ends";
}

/* -------------------- FORECAST -------------------- */

function renderForecast() {
  const h = weatherData.hourly;
  const currentStamp = String(weatherData.current.time || "");
  let startIndex = h.time.findIndex((t) => String(t) >= currentStamp);
  if (startIndex < 0) startIndex = 0;

  const hourlyHTML = [];
  for (let i = startIndex; i < Math.min(startIndex + 24, h.time.length); i++) {
    const info = weatherInfo(h.weather_code?.[i] ?? weatherData.daily.weather_code[0], h.is_day?.[i] ?? 1);
    const hourParts = parseLocalStamp(h.time[i]);
    const label = i === startIndex ? "Now" : formatClockParts(hourParts?.hour || 0, hourParts?.minute || 0);
    hourlyHTML.push(`
      <article class="hour-card ${i === startIndex ? "current" : ""}">
        <span>${label}</span>
        <div class="forecast-icon">${weatherSVG(info.type, Boolean(h.is_day?.[i] ?? 1))}</div>
        <strong>${tempText(h.temperature_2m[i])}</strong>
        <small>${Math.round(h.precipitation_probability[i] || 0)}% rain</small>
      </article>
    `);
  }
  $("hourlyForecast").innerHTML = hourlyHTML.join("");

  const d = weatherData.daily;
  const dailyHTML = [];
  for (let i = 0; i < forecastDays; i++) {
    const date = d.time[i];
    const info = weatherInfo(d.weather_code[i], 1);
    const label = i === 0 ? "Today" : dateOnly(date, { weekday: "short" });
    dailyHTML.push(`
      <article class="day-card ${i === 0 ? "today" : ""}">
        <span>${label}</span>
        <div class="forecast-icon">${weatherSVG(info.type, true)}</div>
        <div class="day-temps"><strong>${tempText(d.temperature_2m_max[i])}</strong><span>${tempText(d.temperature_2m_min[i])}</span></div>
        <small>${Number(d.precipitation_sum[i] || 0).toFixed(1)} mm rain</small>
      </article>
    `);
  }
  $("dailyForecast").innerHTML = dailyHTML.join("");
  $("forecastSubtitle").textContent =
    `A ${forecastDays}-day look at what's ahead.`;
}

/* -------------------- INSIGHTS -------------------- */

function renderInsights() {
  const c = weatherData.current;
  const d = weatherData.daily;
  const temp = Number(c.temperature_2m);
  const feels = Number(c.apparent_temperature);
  const rain = Number(d.precipitation_sum[0] || 0);
  const rainChance = Math.max(...(weatherData.hourly.precipitation_probability || [0]).slice(0, 12));
  const uv = Number(d.uv_index_max[0] || 0);
  const tomorrow = Number(d.temperature_2m_max[1] || temp);
  const comfort = feels >= 35 ? "Feels hot" : feels <= 10 ? "Feels cool" : "Fairly comfortable";
  const comfortNote = `Feels like ${tempText(feels)} with ${Math.round(c.relative_humidity_2m)}% humidity.`;
  const rainTitle = rain >= 5 || rainChance >= 60 ? "Keep rain protection handy" : "Low rain signal";
  const rainNote = `${rain.toFixed(1)} mm expected today; peak near-term chance ${Math.round(rainChance)}%.`;
  const uvTitle = uv >= 8 ? "Very high UV" : uv >= 6 ? "High UV" : uv >= 3 ? "Moderate UV" : "Low UV";
  const uvNote = uv >= 6 ? "Prefer shade and sun protection around midday." : "UV exposure is relatively low for today.";
  const trend = tomorrow > temp + 2 ? "Warmer tomorrow" : tomorrow < temp - 2 ? "Cooler tomorrow" : "Similar temperatures tomorrow";
  const trendNote = `Today's temperature is ${tempText(temp)}; tomorrow's forecast high is ${tempText(tomorrow)}.`;
  const items = [
    ["COMFORT", comfort, comfortNote],
    ["RAIN OUTLOOK", rainTitle, rainNote],
    ["UV ALERT", uvTitle, uvNote],
    ["WEATHER TREND", trend, trendNote],
  ];
  $("insightsGrid").innerHTML = items.map(item => `
    <article class="insight-card">
      <span class="insight-mark"></span><p>${item[0]}</p><h3>${item[1]}</h3><span>${item[2]}</span>
    </article>`).join("");
}

/* -------------------- CITY CAROUSEL -------------------- */

function renderCitySwitcher() {
  const track = $("citySwitcherTrack");
  track.innerHTML = "";

  savedCities.forEach((city, index) => {
    const button = document.createElement("button");
    button.className = "city-chip";
    button.classList.toggle("active", sameCity(city, activeCity));
    button.innerHTML = `<span class="chip-dot"></span>${escapeHTML(city.name)}`;
    button.addEventListener("click", () =>
      loadCity({ ...city, isSaved: true }),
    );
    track.appendChild(button);
  });

  if (activeCity && !savedCities.some((c) => sameCity(c, activeCity))) {
    const preview = document.createElement("button");
    preview.className = "city-chip active";
    preview.innerHTML = `<span class="chip-dot"></span>${escapeHTML(activeCity.name)}`;
    preview.addEventListener("click", () => loadCity(activeCity));
    track.appendChild(preview);
  }

  $("cityCount").textContent = `${savedCities.length} / ${CONFIG.maxCities}`;
  const active = track.querySelector(".city-chip.active");
  if (active)
    active.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });

  const activeSaved = activeCity && savedCities.some((c) => sameCity(c, activeCity));
  const isCurrent = Boolean(activeCity?.isCurrent || (savedCities[0]?.isCurrent && sameCity(savedCities[0], activeCity)));
  $("addCityBtn").style.display = activeCity && !activeSaved ? "inline-flex" : "none";
  $("removeCityBtn").style.display = activeSaved && !isCurrent ? "inline-flex" : "none";
  $("addCityBtn").textContent = "＋ Add place";
  $("removeCityBtn").textContent = "✓ Added";
}

function switchCity(direction) {
  if (!savedCities.length) return;
  let index = savedCities.findIndex((c) => sameCity(c, activeCity));
  if (index < 0) index = 0;
  index = (index + direction + savedCities.length) % savedCities.length;
  loadCity({ ...savedCities[index], isSaved: true });
}

function addActiveCity() {
  if (!activeCity) return;
  if (savedCities.some((c) => sameCity(c, activeCity))) {
    showToast("This place is already saved.");
    return;
  }
  if (savedCities.length >= CONFIG.maxCities) {
    showToast("You can save up to 5 places.");
    return;
  }
  savedCities.push({ ...activeCity, isSaved: true });
  saveCities();
  renderCitySwitcher();
  showToast(`${activeCity.name} added to your places.`);
}

function removeActiveCity() {
  if (!activeCity || activeCity.isCurrent || (savedCities[0]?.isCurrent && sameCity(savedCities[0], activeCity))) {
    showToast("Your current location stays pinned.");
    return;
  }
  const index = savedCities.findIndex((c) => sameCity(c, activeCity));
  if (index < 0) return;
  savedCities.splice(index, 1);
  saveCities();
  showToast(`${activeCity.name} removed.`);
  loadCity({ ...savedCities[Math.max(0, index - 1)], isSaved: true });
}

/* -------------------- CITY SEARCH -------------------- */

function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}

async function searchCities(query) {
  const requestId = ++searchRequestId;
  if (query.trim().length < 2) { hideSuggestions(); return; }
  try {
    const params = new URLSearchParams({ name: query, count: String(CONFIG.searchLimit), language: "en", format: "json" });
    const data = await fetchJSON(`${CONFIG.geoURL}?${params}`);
    if (requestId !== searchRequestId) return;
    searchResults = (data.results || []).slice(0, CONFIG.searchLimit);
    renderSuggestions(searchResults);
    return searchResults;
  } catch (error) {
    if (requestId !== searchRequestId) return;
    console.error(error);
    searchResults = [];
    renderSuggestions(searchResults);
    return [];
  }
}

function renderSuggestions(results) {
  const box = $("searchSuggestions");
  if (!results.length) {
    box.innerHTML = `<div class="suggestion-item"><span>No matching places found.</span></div>`;
    box.classList.add("show");
    return;
  }

  box.innerHTML = results
    .slice(0, CONFIG.searchLimit)
    .map(
      (city, index) => `
    <button type="button" class="suggestion-item" data-index="${index}">
      <span class="suggestion-pin">
        <svg viewBox="0 0 24 24"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></svg>
      </span>
      <span><strong>${escapeHTML(city.name)}</strong><small>${escapeHTML([city.admin1, city.country].filter(Boolean).join(", "))}</small></span>
    </button>
  `,
    )
    .join("");

  box.querySelectorAll("[data-index]").forEach((button) => {
    button.addEventListener("click", () => {
      const result = searchResults[Number(button.dataset.index)];
      selectSearchResult(result);
    });
  });
  box.classList.add("show");
}

function selectSearchResult(result) {
  const city = {
    name: result.name,
    admin1: result.admin1 || "",
    country: result.country || "",
    latitude: result.latitude,
    longitude: result.longitude,
    timezone: result.timezone || "auto",
    elevation: result.elevation,
    isSaved: false,
  };
  $("cityInput").value = "";
  hideSuggestions();
  loadCity(city);
}

function hideSuggestions() {
  $("searchSuggestions").classList.remove("show");
}

function handleSearchSubmit(event) {
  event.preventDefault();
  const query = $("cityInput").value.trim();
  if (!query) return;
  searchCities(query).then(results => {
    if (results?.length) selectSearchResult(results[0]);
    else showToast("No matching city found.");
  });
}

/* -------------------- LOCATION -------------------- */

function useGeolocation(isStartup = false) {
  if (!navigator.geolocation) {
    showToast(isStartup ? "Location is required, but this browser does not support it." : "Location is not supported by this browser.");
    if (isStartup) { $("cityName").textContent = "Location unavailable"; $("cityRegion").textContent = "Use a browser with location support"; $("weatherCondition").textContent = "No fallback location is used"; showLoading(false); }
    return;
  }
  showToast("Finding your current location...");
  navigator.geolocation.getCurrentPosition(
    async (position) => {
      const { latitude, longitude } = position.coords;
      const city = {
        name: "Your location",
        admin1: "",
        country: "",
        latitude,
        longitude,
        timezone: "auto",
        isCurrent: true,
        isSaved: false,
      };

      try {
        const params = new URLSearchParams({
          latitude: String(latitude),
          longitude: String(longitude),
          count: "1",
          language: "en",
          format: "json",
        });
        const data = await fetchJSON(
          `https://geocoding-api.open-meteo.com/v1/reverse?${params}`,
        );
        const place = data.results?.[0];
        if (place) {
          city.name = place.name;
          city.admin1 = place.admin1 || "";
          city.country = place.country || "";
          city.timezone = place.timezone || "auto";
          city.elevation = place.elevation;
        }
      } catch {
        /* Coordinates still work without reverse geocoding. */
      }

      savedCities = [city, ...savedCities.filter(c => !sameCity(c, city) && !c.isCurrent)].slice(0, CONFIG.maxCities);
      saveCities();
      loadCity(city);
    },
    (error) => {
      const messages = {
        1: "Location permission was denied.",
        2: "Your location could not be determined.",
        3: "Location request timed out.",
      };
      showToast(isStartup ? "Location access is required. Enable it and reload Atmos." : (messages[error.code] || "Unable to get your location."));
      if (isStartup) {
        $("cityName").textContent = "Location unavailable";
        $("cityRegion").textContent = "Allow location access to load Atmos";
        $("weatherCondition").textContent = "Waiting for your location";
        showLoading(false);
      }
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 },
  );
}

/* -------------------- TEMPERATURE UNIT -------------------- */

function setUnit(unit) {
  selectedUnit = unit;
  localStorage.setItem(STORAGE.unit, unit);
  $("celsiusBtn").classList.toggle("active", unit === "c");
  $("fahrenheitBtn").classList.toggle("active", unit === "f");
  $("forecastUnitLabel").textContent = unitText();

  if (weatherData) {
    renderWeather();
    renderForecast();
  }
  if ($("metricModal").classList.contains("show")) renderMetricGraph();
}

/* -------------------- MINI CHART -------------------- */

function renderMiniTemperatureChart() {
  const values = weatherData.hourly.temperature_2m.slice(0, 12);
  const min = Math.min(...values),
    max = Math.max(...values);
  const points = values
    .map((v, i) => {
      const x = (i / (values.length - 1)) * 100;
      const y = 25 - ((v - min) / (max - min || 1)) * 20;
      return `${x},${y}`;
    })
    .join(" ");
  $("temperatureMiniChart").innerHTML =
    `<svg viewBox="0 0 100 30" preserveAspectRatio="none"><polyline points="${points}" fill="none" stroke="var(--primary)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}

/* -------------------- METRIC GRAPH MODAL -------------------- */

const METRICS = {
  temperature: {
    title: "Temperature",
    description: "Temperature changes through the forecast.",
    unit: () => unitText(),
    current: () => tempText(weatherData.current.temperature_2m),
    hourly: () => weatherData.hourly.temperature_2m,
    daily: () => weatherData.daily.temperature_2m_max.slice(0, 7),
    note: "Temperature is shown in your selected unit.",
  },
  humidity: {
    title: "Humidity",
    description: "Relative humidity through the day.",
    unit: () => "%",
    current: () => `${Math.round(weatherData.current.relative_humidity_2m)}%`,
    hourly: () => weatherData.hourly.relative_humidity_2m,
    daily: () =>
      Array.from(
        { length: 7 },
        (_, i) => weatherData.hourly.relative_humidity_2m[i * 24] || 0,
      ),
    note: "Relative humidity is expressed as a percentage.",
  },
  wind: {
    title: "Wind speed",
    description: "Wind speed through the forecast.",
    unit: () => " km/h",
    current: () => `${Math.round(weatherData.current.wind_speed_10m)} km/h`,
    hourly: () => weatherData.hourly.wind_speed_10m,
    daily: () => weatherData.daily.wind_speed_10m_max.slice(0, 7),
    note: "Wind speeds are measured in kilometres per hour.",
  },
  rain: {
    title: "Rainfall",
    description: "Precipitation through the forecast.",
    unit: () => " mm",
    current: () =>
      `${Number(weatherData.current.precipitation || 0).toFixed(1)} mm`,
    hourly: () => weatherData.hourly.precipitation,
    daily: () => weatherData.daily.precipitation_sum.slice(0, 7),
    note: "Precipitation values are measured in millimetres.",
  },
  uv: {
    title: "UV index",
    description: "Daily maximum ultraviolet index.",
    unit: () => "",
    current: () => Number(weatherData.daily.uv_index_max[0] || 0).toFixed(1),
    hourly: () => weatherData.hourly.uv_index.slice(0, 24),
    daily: () => weatherData.daily.uv_index_max.slice(0, 7),
    note: "Higher UV values indicate a greater need for sun protection.",
  },
  pressure: {
    title: "Pressure",
    description: "Surface pressure changes through the day.",
    unit: () => " hPa",
    current: () => `${Math.round(weatherData.current.surface_pressure)} hPa`,
    hourly: () => weatherData.hourly.surface_pressure,
    daily: () =>
      Array.from(
        { length: 7 },
        (_, i) => weatherData.hourly.surface_pressure[i * 24] || 0,
      ),
    note: "Pressure readings are measured in hectopascals.",
  },
};

function openMetric(metric) {
  if (!weatherData || !METRICS[metric]) return;
  graphMetric = metric;
  graphPeriod = "24";
  $("metricModal").classList.add("show");
  $("metricModal").setAttribute("aria-hidden", "false");
  $("modalTitle").textContent = METRICS[metric].title;
  $("modalDescription").textContent = METRICS[metric].description;
  $("modalCurrentLabel").textContent = "Current reading";
  $("modalCurrentValue").textContent = METRICS[metric].current();
  $("modalCurrentNote").textContent = METRICS[metric].note;
  $("graphPeriodTabs")
    .querySelectorAll("button")
    .forEach((b) =>
      b.classList.toggle("active", b.dataset.period === graphPeriod),
    );
  renderMetricGraph();
}

function closeMetric() {
  $("metricModal").classList.remove("show");
  $("metricModal").setAttribute("aria-hidden", "true");
}

function renderMetricGraph() {
  if (!weatherData) return;
  const metric = METRICS[graphMetric];
  const currentStamp = String(weatherData.current.time || "");
  let graphStart = weatherData.hourly.time.findIndex(t => String(t) >= currentStamp);
  if (graphStart < 0) graphStart = 0;
  const values = graphPeriod === "24"
    ? metric.hourly().slice(graphStart, graphStart + 24)
    : metric.daily().slice(0, 7);
  const clean = values.map((v) => Number(v) || 0);
  const min = Math.min(...clean),
    max = Math.max(...clean);
  const spread = max - min || 1;
  const width = 600,
    height = 210,
    pad = 12;

  const points = clean.map((v, i) => ({
    x: pad + (i / Math.max(1, clean.length - 1)) * (width - pad * 2),
    y: height - pad - ((v - min) / spread) * (height - pad * 2),
  }));

  const line = points
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const lastPoint = points[points.length - 1];
  const area = `${line} L${lastPoint.x},${height} L${points[0].x},${height} Z`;

  $("graphLine").setAttribute("d", line);
  $("graphArea").setAttribute("d", area);
  $("graphPoints").innerHTML = points
    .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="3.5"/>`)
    .join("");

  $("graphGrid").innerHTML = [0, 1, 2, 3, 4]
    .map((i) => {
      const y = pad + (i * (height - pad * 2)) / 4;
      return `<line x1="0" y1="${y}" x2="600" y2="${y}"/>`;
    })
    .join("");

  const labels = [max, max - spread / 2, min].map((v) => {
    if (graphMetric === "temperature") return `${convertTemp(v)}°`;
    return `${Math.round(v)}${metric.unit()}`;
  });
  $("graphYLabels").innerHTML = labels.map((v) => `<span>${v}</span>`).join("");

  const xLabels =
    graphPeriod === "24"
      ? ["Now", "6h", "12h", "18h", "24h"]
      : ["Today", "2d", "3d", "4d", "5d", "6d", "7d"];
  $("graphXLabels").innerHTML = xLabels
    .map((v) => `<span>${v}</span>`)
    .join("");
  $("graphSummary").textContent =
    `${metric.title}: ${formatMetricValue(min)} to ${formatMetricValue(max)} across this period. ${metric.note}`;
}

function formatMetricValue(v) {
  if (graphMetric === "temperature") return tempText(v);
  return `${Number(v).toFixed(graphMetric === "rain" || graphMetric === "uv" ? 1 : 0)}${METRICS[graphMetric].unit()}`;
}

/* -------------------- CLOCK -------------------- */

function updateClock() {
  const now = new Date();
  const timezone = weatherData?.timezone;
  try {
    const dateOptions = { weekday:"long", month:"long", day:"numeric", timeZone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone };
    $("todayDate").textContent = new Intl.DateTimeFormat([], dateOptions).format(now).toUpperCase();
    const timeOptions = { hour:"2-digit", minute:"2-digit", hour12:selectedTimeFormat === "12", timeZone: timezone || Intl.DateTimeFormat().resolvedOptions().timeZone };
    $("localClock").textContent = new Intl.DateTimeFormat([], timeOptions).format(now);
  } catch {
    $("todayDate").textContent = now.toLocaleDateString([], { weekday:"long", month:"long", day:"numeric" }).toUpperCase();
    $("localClock").textContent = now.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit", hour12:selectedTimeFormat === "12" });
  }
  document.querySelectorAll("[data-time-format]").forEach(button => button.classList.toggle("active", button.dataset.timeFormat === selectedTimeFormat));
}

function setTimeFormat(format) {
  selectedTimeFormat = format === "24" ? "24" : "12";
  localStorage.setItem(STORAGE.timeFormat, selectedTimeFormat);
  updateClock();
  if (weatherData) { renderSun(); renderForecast(); }
}

/* -------------------- EVENTS -------------------- */

function bindEvents() {
  $("cityForm").addEventListener("submit", handleSearchSubmit);

  $("cityInput").addEventListener("input", (event) => {
    clearTimeout(searchTimer);
    const query = event.target.value.trim();
    if (query.length < 2) return hideSuggestions();
    searchTimer = setTimeout(() => searchCities(query), CONFIG.searchDelay);
  });

  document.addEventListener("click", (event) => {
    if (!$("searchWrap").contains(event.target)) hideSuggestions();
  });

  $("locateBtn").addEventListener("click", () => useGeolocation(false));
  $("retryWeatherBtn")?.addEventListener("click", () => activeCity ? loadCity(activeCity) : useGeolocation(true));
  document.querySelectorAll("[data-time-format]").forEach(button => button.addEventListener("click", () => setTimeFormat(button.dataset.timeFormat)));
  $("themeToggle").addEventListener("click", () => setThemeMode(selectedMode === "dark" ? "light" : "dark"));

  $("celsiusBtn").addEventListener("click", () => setUnit("c"));
  $("fahrenheitBtn").addEventListener("click", () => setUnit("f"));

  $("addCityBtn").addEventListener("click", addActiveCity);
  $("removeCityBtn").addEventListener("click", removeActiveCity);

  $("prevCityBtn").addEventListener("click", () => switchCity(-1));
  $("nextCityBtn").addEventListener("click", () => switchCity(1));

  $("forecastTabs")
    .querySelectorAll("button")
    .forEach((button) => {
      button.addEventListener("click", () => {
        forecastDays = Number(button.dataset.forecast);
        $("forecastTabs")
          .querySelectorAll("button")
          .forEach((b) => b.classList.toggle("active", b === button));
        if (weatherData) renderForecast();
      });
    });

  document.querySelectorAll(".metric-card").forEach((card) => {
    card.addEventListener("click", () => openMetric(card.dataset.metric));
  });

  $("closeMetricModal").addEventListener("click", closeMetric);
  $("metricModal").addEventListener("click", (event) => {
    if (event.target === $("metricModal")) closeMetric();
  });

  $("graphPeriodTabs")
    .querySelectorAll("button")
    .forEach((button) => {
      button.addEventListener("click", () => {
        graphPeriod = button.dataset.period;
        $("graphPeriodTabs")
          .querySelectorAll("button")
          .forEach((b) => b.classList.toggle("active", b === button));
        renderMetricGraph();
      });
    });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeMetric();
      hideSuggestions();
        }
  });

  // Touch swipe switches the entire weather card, not just its scenery.
  let touchStartX = 0,
    touchStartY = 0;
  $("weatherCard").addEventListener(
    "touchstart",
    (event) => {
      touchStartX = event.changedTouches[0].screenX;
      touchStartY = event.changedTouches[0].screenY;
    },
    { passive: true },
  );

  $("weatherCard").addEventListener(
    "touchend",
    (event) => {
      const dx = event.changedTouches[0].screenX - touchStartX;
      const dy = event.changedTouches[0].screenY - touchStartY;
      if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) {
        switchCity(dx < 0 ? 1 : -1);
      }
    },
    { passive: true },
  );

  // Desktop trackpad and mouse wheel horizontal navigation.
  $("weatherCard").addEventListener(
    "wheel",
    (event) => {
      if (Math.abs(event.deltaX) > 35) switchCity(event.deltaX > 0 ? 1 : -1);
    },
    { passive: true },
  );
}

/* -------------------- START APP -------------------- */

function init() {
  $("celsiusBtn").classList.toggle("active", selectedUnit === "c");
  $("fahrenheitBtn").classList.toggle("active", selectedUnit === "f");

  bindEvents();
  applyPalette("plains");
  renderCitySwitcher();
  updateClock();
  const themeQuery = window.matchMedia("(prefers-color-scheme: dark)");
  if (!localStorage.getItem(STORAGE.mode)) {
    if (themeQuery.addEventListener) themeQuery.addEventListener("change", syncSystemTheme);
    else themeQuery.addListener(syncSystemTheme);
  }
  setInterval(updateClock, 30000);
  clearInterval(factTimer);
  factTimer = setInterval(showNextCityFact, 6000);

  useGeolocation(true);
}

init();
