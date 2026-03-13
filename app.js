// ======================
// CONFIG
// ======================

const API_BASE = "https://streamed.pk/api";

const sportSelect = document.getElementById("sportSelect");
const matchesContainer = document.getElementById("matchesContainer");
const statusText = document.getElementById("statusText");
const streamsList = document.getElementById("streamsList");
const streamIframe = document.getElementById("streamIframe");
const searchInput = document.getElementById("searchInput");


const eggSound = document.getElementById("eggSound");
const uiClickSound = document.getElementById("uiClickSound");
const easterEgg = document.getElementById("easterEgg");
const themeToggleBtn = document.getElementById("themeToggle");
const liveToggle = document.getElementById("liveToggle");

const THEME_KEY = "fem-footy-theme";

let allMatches = [];
let currentMatches = [];
let currentStreams = [];
let selectedMatch = null;
let selectedStreamId = null;


// ======================
// SONIDOS
// ======================

function playUiClick() {
  if (!uiClickSound) return;
  const clone = uiClickSound.cloneNode(true);
  clone.volume = 0.4;
  clone.play().catch(() => {});
}

function playEggSound() {
  if (!eggSound) return;
  const clone = eggSound.cloneNode(true);
  clone.volume = 0.7;
  clone.play().catch(() => {});
}

// ======================
// EASTER EGG + CONFETI
// ======================

let eggClicks = 0;
let lastConfettiTime = 0;

function triggerConfettiFromElement(el) {
  const now = Date.now();
  if (now - lastConfettiTime < 800) return;

  lastConfettiTime = now;

  const rect = el.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;

  const confetti = document.createElement("div");
  confetti.className = "confetti-burst";
  confetti.style.setProperty("--confetti-x", `${centerX}px`);
  confetti.style.setProperty("--confetti-y", `${centerY}px`);
  document.body.appendChild(confetti);

  setTimeout(() => {
    confetti.remove();
  }, 1200);
}

if (easterEgg) {
  easterEgg.addEventListener("click", () => {
    eggClicks++;
    playEggSound();
    if (eggClicks % 5 === 0) {
      triggerConfettiFromElement(easterEgg);
    }
  });
}

// ======================
// TEMA CLARO/OSCURO
// ======================

function applyTheme(theme) {
  if (theme === "light") {
    document.body.classList.add("light-theme");
    if (themeToggleBtn) themeToggleBtn.textContent = "DARK";
  } else {
    document.body.classList.remove("light-theme");
    if (themeToggleBtn) themeToggleBtn.textContent = "LIGHT";
  }
}

const savedTheme = localStorage.getItem(THEME_KEY);
applyTheme(savedTheme || "dark");

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const isLight = document.body.classList.contains("light-theme");
    const nextTheme = isLight ? "dark" : "light";
    applyTheme(nextTheme);
    localStorage.setItem(THEME_KEY, nextTheme);
    playUiClick();
  });
}

// ======================
// CARGA DE DEPORTES (Sports API)
// ======================

async function fetchSports() {
  try {
    if (!sportSelect) return;

    const res = await fetch(`${API_BASE}/sports`);
    if (!res.ok) throw new Error("Error al cargar deportes");
    const sports = await res.json(); // [{id,name}, ...][web:211]

    sportSelect.innerHTML = "";
    const allOpt = document.createElement("option");
    allOpt.value = "";
    allOpt.textContent = "Todos los deportes";
    sportSelect.appendChild(allOpt);

    sports.forEach((sport) => {
      const opt = document.createElement("option");
      opt.value = sport.id;   // football, basketball, etc.[web:211]
      opt.textContent = sport.name;
      sportSelect.appendChild(opt);
    });
  } catch (err) {
    console.error(err);
  }
}

// ======================
// CARGA DE PARTIDOS
// ======================

async function fetchMatches() {
  try {
    matchesContainer.innerHTML = "";
    statusText.textContent = "Cargando partidos...";

    const sportId = sportSelect ? sportSelect.value : "";
    const onlyLive = liveToggle ? liveToggle.checked : true;

    let url;

    if (sportId) {
      // Si hay deporte seleccionado
      if (onlyLive) {
        // La API no tiene /matches/{sport}/live, así que:
        // 1) Pedimos todos los partidos de ese deporte
        url = `${API_BASE}/matches/${sportId}`;
      } else {
        // Mismos, todos del deporte
        url = `${API_BASE}/matches/${sportId}`;
      }
    } else {
      // Sin deporte seleccionado: usamos endpoints globales
      url = onlyLive
        ? `${API_BASE}/matches/live`
        : `${API_BASE}/matches/all`;
    }

    const res = await fetch(url);
    if (!res.ok) throw new Error("Error al cargar partidos");
    const data = await res.json(); // APIMatch[][web:203]

    // Si queremos solo live y hemos pedido /matches/{sport},
    // filtramos en el frontend por fecha >= ahora (muy aproximado).
    let matches = data;
    if (sportId && onlyLive) {
      const now = Date.now();
      matches = data.filter((m) => m.date <= now + 2 * 60 * 60 * 1000);
    }

    allMatches = matches;
    currentMatches = allMatches;
    renderMatches();

    if (currentMatches.length === 0) {
      statusText.textContent = "No hay partidos para los filtros seleccionados.";
    } else {
      statusText.textContent = `Se encontraron ${currentMatches.length} partidos.`;
    }
  } catch (err) {
    console.error(err);
    statusText.textContent = "Error cargando partidos.";
  }
}



// ======================
// RENDER DE PARTIDOS
// ======================

function renderMatches() {
  matchesContainer.innerHTML = "";

  if (!currentMatches || currentMatches.length === 0) {
    const div = document.createElement("div");
    div.className = "no-matches";
    div.textContent = "No hay partidos disponibles.";
    matchesContainer.appendChild(div);
    return;
  }

  currentMatches.forEach((match) => {
    const card = document.createElement("article");
    card.className = "match-card";

    const date = new Date(match.date);
    const dateText = date.toLocaleString();

    const homeName =
      match.teams && match.teams.home ? match.teams.home.name : "Equipo A";
    const awayName =
      match.teams && match.teams.away ? match.teams.away.name : "Equipo B";

    const homeBadge =
      match.teams && match.teams.home && match.teams.home.badge
        ? `https://streamed.pk/api/images/badge/${match.teams.home.badge}.webp`
        : "";
    const awayBadge =
      match.teams && match.teams.away && match.teams.away.badge
        ? `https://streamed.pk/api/images/badge/${match.teams.away.badge}.webp`
        : "";

    const hasPoster = !!match.poster;
    const posterUrl = hasPoster ? `https://streamed.pk${match.poster}.webp` : "";

    const isLive = true;

    card.innerHTML = `
      <div class="poster-wrapper">
        ${
          hasPoster
            ? `<img class="poster-banner" src="${posterUrl}" alt="${match.title}" loading="lazy" />`
            : `<div class="poster-placeholder">[ NO IMAGE ]</div>`
        }
      </div>
      ${
        isLive
          ? `<div class="live-badge">
               <span class="live-badge-dot"></span>
               <span class="live-badge-text">LIVE</span>
             </div>`
          : ""
      }
      <div class="match-header">
        <span class="league-pill">${match.category || "Match"}</span>
        <span class="country">${dateText}</span>
      </div>
      <div class="match-body">
        <div class="badges">
          ${
            homeBadge
              ? `<img src="${homeBadge}" alt="${homeName}" loading="lazy" />`
              : ""
          }
          ${
            awayBadge
              ? `<img src="${awayBadge}" alt="${awayName}" loading="lazy" />`
              : ""
          }
        </div>
        <div class="teams">
          <span>${homeName}</span>
          <span class="vs">vs</span>
          <span>${awayName}</span>
        </div>
      </div>
      <div class="competition-tag">
        ${match.title}
      </div>
    `;

    card.addEventListener("click", () => {
      playUiClick();
      selectMatch(match);

      const playerSection = document.querySelector(".player-section");
      if (playerSection) {
        playerSection.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }
    });

    matchesContainer.appendChild(card);
  });
}




// ======================
// PARTIDO + STREAMS
// ======================

async function selectMatch(match) {
  selectedMatch = match;
  selectedStreamId = null;
  statusText.textContent = `Seleccionado: ${match.title}`;

  streamsList.innerHTML = `
    <div class="event-item">
      <span class="event-detail">Cargando streams...</span>
      <span class="event-detail">···</span>
    </div>
  `;

  try {
    if (!match.sources || match.sources.length === 0) {
      streamsList.innerHTML = `
        <div class="event-item">
          <span class="event-detail">No hay fuentes disponibles para este partido.</span>
          <span class="event-detail">—</span>
        </div>
      `;
      streamIframe.src = "";
      return;
    }

    const src = match.sources[0]; // {source, id}[web:203][web:204]
    const url = `${API_BASE}/stream/${src.source}/${src.id}`;

    const res = await fetch(url);
    if (!res.ok) throw new Error("Error al cargar streams");
    const streams = await res.json(); // array de Stream[web:204]

    currentStreams = streams;
    if (currentStreams.length > 0) {
      selectedStreamId = currentStreams[0].id;
      loadStream(currentStreams[0]);
    }
    renderStreams();
  } catch (err) {
    console.error(err);
    streamsList.innerHTML = `
      <div class="event-item">
        <span class="event-detail">Error cargando streams.</span>
        <span class="event-detail">X</span>
      </div>
    `;
    streamIframe.src = "";
  }
}

function renderStreams() {
  streamsList.innerHTML = "";

  if (!currentStreams || currentStreams.length === 0) {
    streamsList.innerHTML = `
      <div class="event-item">
        <span class="event-detail">No hay streams disponibles.</span>
        <span class="event-detail">—</span>
      </div>
    `;
    return;
  }

  currentStreams.forEach((stream) => {
    const item = document.createElement("div");
    item.className = "event-item stream-item";

    if (stream.id === selectedStreamId) {
      item.classList.add("stream-item-active");
    }

    item.innerHTML = `
      <span class="event-detail">
        [#${stream.streamNo}] lang=${stream.language || "N/A"} hd=${
      stream.hd ? "true" : "false"
    } source=${stream.source}
      </span>
      <span class="event-detail">▶</span>
    `;

    item.addEventListener("click", () => {
      playUiClick();
      selectedStreamId = stream.id;
      loadStream(stream);
      renderStreams();
    });

    streamsList.appendChild(item);
  });
}

function loadStream(stream) {
  if (!stream || !stream.embedUrl) return;
  streamIframe.src = stream.embedUrl;
}

// ======================
// EVENTOS GENERALES
// ======================

document.querySelectorAll("button").forEach((btn) => {
  btn.addEventListener("click", () => {
    playUiClick();
  });
});

if (sportSelect) {
  sportSelect.addEventListener("change", () => {
    playUiClick();
    fetchMatches();
  });
}

if (liveToggle) {
  liveToggle.addEventListener("change", () => {
    playUiClick();
    fetchMatches();
  });
}

function applyFilters() {
  const sportVal = sportSelect ? sportSelect.value : "";
  const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : "";

  currentMatches = allMatches.filter((match) => {
    // filtro por deporte
    if (sportVal && match.category !== sportVal) return false;

    // filtro por nombre/título
    if (searchTerm) {
      const title = (match.title || "").toLowerCase();
      const home = match.teams && match.teams.home ? match.teams.home.name.toLowerCase() : "";
      const away = match.teams && match.teams.away ? match.teams.away.name.toLowerCase() : "";

      if (
        !title.includes(searchTerm) &&
        !home.includes(searchTerm) &&
        !away.includes(searchTerm)
      ) {
        return false;
      }
    }

    return true;
  });

  renderMatches();

  if (currentMatches.length === 0) {
    statusText.textContent = "No hay partidos para los filtros seleccionados.";
  } else {
    statusText.textContent = `Se encontraron ${currentMatches.length} partidos.`;
  }
}



// ======================
// INIT
// ======================

if (searchInput) {
  searchInput.addEventListener("input", () => {
    applyFilters();
  });
}


fetchSports().then(() => {
  fetchMatches();
});

