const dashboardData = window.NY_DASHBOARD_DATA || { teams: [] };

const state = {
  league: "All",
  selectedTeamId: dashboardData.teams[0]?.id || null
};

const statusOrder = {
  live: 0,
  upcoming: 1,
  final: 2,
  idle: 3
};

const elements = {
  clock: document.getElementById("live-clock"),
  filters: document.getElementById("league-filters"),
  summary: document.getElementById("summary-line"),
  teamList: document.getElementById("team-list"),
  focusPanel: document.getElementById("focus-panel"),
  cityPulse: document.getElementById("city-pulse"),
  scheduleList: document.getElementById("schedule-list"),
  standingsGrid: document.getElementById("standings-grid"),
  storyTape: document.getElementById("story-tape"),
  detailPanel: document.getElementById("detail-panel")
};

function getLeagues() {
  const leagues = new Set(dashboardData.teams.map((team) => team.league));
  return ["All", ...Array.from(leagues)];
}

function getVisibleTeams() {
  if (state.league === "All") {
    return [...dashboardData.teams];
  }

  return dashboardData.teams.filter((team) => team.league === state.league);
}

function getSelectedTeam(visibleTeams) {
  const selectedTeam = visibleTeams.find((team) => team.id === state.selectedTeamId);

  if (selectedTeam) {
    return selectedTeam;
  }

  const fallbackTeam = visibleTeams[0] || dashboardData.teams[0] || null;
  state.selectedTeamId = fallbackTeam?.id || null;
  return fallbackTeam;
}

function setTheme(team) {
  if (!team) {
    return;
  }

  document.documentElement.style.setProperty("--team-accent", team.accent);
  document.documentElement.style.setProperty("--team-primary", team.primary);
  document.documentElement.style.setProperty("--team-accent-soft", hexToRgba(team.accent, 0.18));
  document.documentElement.style.setProperty("--team-primary-soft", hexToRgba(team.primary, 0.38));
}

function updateClock() {
  const formatter = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "America/New_York"
  });

  elements.clock.textContent = `${formatter.format(new Date())} ET`;
}

function renderFilters() {
  elements.filters.innerHTML = getLeagues()
    .map((league) => {
      const activeClass = league === state.league ? "active" : "";
      return `
        <button class="filter-chip ${activeClass}" type="button" data-league="${league}" aria-pressed="${league === state.league}">
          ${league}
        </button>
      `;
    })
    .join("");

  elements.filters.querySelectorAll("[data-league]").forEach((button) => {
    button.addEventListener("click", () => {
      state.league = button.dataset.league;
      render();
    });
  });
}

function renderTeamList(visibleTeams, selectedTeam) {
  elements.teamList.innerHTML = visibleTeams
    .map((team) => {
      const isActive = team.id === selectedTeam?.id;
      return `
        <button class="team-row ${isActive ? "active" : ""}" type="button" data-team-id="${team.id}" aria-pressed="${isActive}">
          <span class="team-row-top">
            <span class="team-mark">${team.shortName}</span>
            <span class="team-status ${team.statusType}">${labelForStatus(team.statusType)}</span>
          </span>
          <strong>${team.name}</strong>
          <span class="team-meta">${team.league} | ${team.record}</span>
          <span class="team-meta subtle">${team.matchup}</span>
        </button>
      `;
    })
    .join("");

  elements.teamList.querySelectorAll("[data-team-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedTeamId = button.dataset.teamId;
      render();
    });
  });
}

function renderFocusPanel(team) {
  if (!team) {
    elements.focusPanel.innerHTML = "";
    return;
  }

  elements.focusPanel.innerHTML = `
    <div class="focus-copy">
      <p class="section-kicker">${team.league} | ${team.zone}</p>
      <h2>${team.name}</h2>
      <p class="focus-story">${team.story}</p>

      <div class="focus-metrics">
        <div>
          <span class="metric-label">Record</span>
          <strong>${team.record}</strong>
        </div>
        <div>
          <span class="metric-label">${team.metricLabel}</span>
          <strong>${team.metricValue}</strong>
        </div>
        <div>
          <span class="metric-label">Standing</span>
          <strong>${team.standing}</strong>
        </div>
      </div>

      <div class="focus-footer">
        <span class="signal-pill ${team.statusType}">${labelForStatus(team.statusType)}</span>
        <span>${team.statusText}</span>
        <span>${team.matchup}</span>
        <span>${team.broadcast}</span>
      </div>
    </div>

    <div class="focus-visual">
      <div class="signal-ring" style="--intensity-angle: ${team.intensity * 3.6}deg">
        <strong>${team.intensity}</strong>
        <span>Intensity</span>
      </div>
      <div class="momentum-strip">
        ${team.momentum
          .map(
            (value, index) => `
              <span
                class="momentum-bar"
                style="height: ${Math.max(value, 18)}%; animation-delay: ${index * 80}ms"
                aria-hidden="true"
              ></span>
            `
          )
          .join("")}
      </div>
      <p class="visual-caption">${team.form}</p>
      <p class="visual-headline">${team.headline}</p>
    </div>
  `;
}

function renderCityPulse(visibleTeams) {
  const liveCount = visibleTeams.filter((team) => team.statusType === "live").length;
  const upcomingCount = visibleTeams.filter((team) => team.statusType === "upcoming").length;
  const hottestTeam = [...visibleTeams].sort((left, right) => right.intensity - left.intensity)[0];
  const avgIntensity =
    visibleTeams.reduce((total, team) => total + team.intensity, 0) / Math.max(visibleTeams.length, 1);

  elements.cityPulse.innerHTML = `
    <div class="section-heading compact">
      <p class="section-kicker">City pulse</p>
      <h2>Board snapshot</h2>
    </div>

    <div class="pulse-stack">
      <div class="pulse-row">
        <span>Clubs in view</span>
        <strong>${visibleTeams.length}</strong>
      </div>
      <div class="pulse-row">
        <span>Live windows</span>
        <strong>${liveCount}</strong>
      </div>
      <div class="pulse-row">
        <span>On deck</span>
        <strong>${upcomingCount}</strong>
      </div>
      <div class="pulse-row">
        <span>Average intensity</span>
        <strong>${Math.round(avgIntensity)}</strong>
      </div>
    </div>

    <div class="pulse-highlight">
      <span class="pulse-highlight-label">Hottest signal</span>
      <strong>${hottestTeam?.name || "None"}</strong>
      <p>${hottestTeam?.headline || "No teams available."}</p>
    </div>
  `;
}

function renderSchedule(visibleTeams, selectedTeam) {
  const sortedTeams = [...visibleTeams].sort((left, right) => {
    const orderDelta = statusOrder[left.statusType] - statusOrder[right.statusType];
    return orderDelta !== 0 ? orderDelta : right.intensity - left.intensity;
  });

  elements.scheduleList.innerHTML = sortedTeams
    .map((team) => {
      const activeClass = team.id === selectedTeam?.id ? "active" : "";
      return `
        <button class="schedule-item ${activeClass}" type="button" data-team-id="${team.id}" aria-pressed="${team.id === selectedTeam?.id}">
          <span class="schedule-status ${team.statusType}">${labelForStatus(team.statusType)}</span>
          <div class="schedule-copy">
            <strong>${team.name} ${team.matchup}</strong>
            <span>${team.statusText} | ${team.venue}</span>
          </div>
          <span class="schedule-metric">${team.metricValue}</span>
        </button>
      `;
    })
    .join("");

  elements.scheduleList.querySelectorAll("[data-team-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedTeamId = button.dataset.teamId;
      render();
    });
  });
}

function renderStandings(visibleTeams, selectedTeam) {
  const groupedTeams = visibleTeams.reduce((groups, team) => {
    if (!groups[team.league]) {
      groups[team.league] = [];
    }

    groups[team.league].push(team);
    return groups;
  }, {});

  elements.standingsGrid.innerHTML = Object.entries(groupedTeams)
    .map(([league, teams]) => {
      const rows = teams
        .sort((left, right) => right.intensity - left.intensity)
        .map((team) => {
          const activeClass = team.id === selectedTeam?.id ? "active" : "";
          return `
            <button class="standing-row ${activeClass}" type="button" data-team-id="${team.id}" aria-pressed="${team.id === selectedTeam?.id}">
              <span class="standing-team">
                <strong>${team.name}</strong>
                <span>${team.standing}</span>
              </span>
              <span class="standing-record">${team.record}</span>
            </button>
          `;
        })
        .join("");

      return `
        <section class="standings-group">
          <h3>${league}</h3>
          ${rows}
        </section>
      `;
    })
    .join("");

  elements.standingsGrid.querySelectorAll("[data-team-id]").forEach((button) => {
    button.addEventListener("click", () => {
      state.selectedTeamId = button.dataset.teamId;
      render();
    });
  });
}

function renderStoryTape(visibleTeams) {
  const topStories = [...visibleTeams]
    .sort((left, right) => right.intensity - left.intensity)
    .slice(0, 4);

  elements.storyTape.innerHTML = topStories
    .map(
      (team) => `
        <article class="story-item">
          <span class="story-league">${team.league}</span>
          <div>
            <h3>${team.name}</h3>
            <p>${team.headline}</p>
          </div>
        </article>
      `
    )
    .join("");
}

function renderDetailPanel(team, visibleTeams) {
  if (!team) {
    elements.detailPanel.innerHTML = "";
    return;
  }

  const sameLeagueTeams = visibleTeams.filter((item) => item.league === team.league);
  const leagueAverageIntensity =
    sameLeagueTeams.reduce((total, item) => total + item.intensity, 0) / Math.max(sameLeagueTeams.length, 1);
  const intensityDelta = Math.round(team.intensity - leagueAverageIntensity);
  const deltaCopy =
    intensityDelta >= 0
      ? `${Math.abs(intensityDelta)} points above the current league view average`
      : `${Math.abs(intensityDelta)} points below the current league view average`;

  elements.detailPanel.innerHTML = `
    <section class="detail-section detail-hero">
      <p class="section-kicker">Selected team</p>
      <h2>${team.name}</h2>
      <p>${team.lastResult}</p>
    </section>

    <section class="detail-section">
      <div class="detail-label-row">
        <span>Venue</span>
        <strong>${team.venue}</strong>
      </div>
      <div class="detail-label-row">
        <span>Broadcast</span>
        <strong>${team.broadcast}</strong>
      </div>
      <div class="detail-label-row">
        <span>Freshness</span>
        <strong>${team.freshness}</strong>
      </div>
    </section>

    <section class="detail-section">
      <p class="detail-subtitle">Intensity meter</p>
      <div class="meter-track" aria-hidden="true">
        <span class="meter-fill" style="width: ${team.intensity}%"></span>
      </div>
      <p class="meter-copy">${deltaCopy}.</p>
    </section>

    <section class="detail-section">
      <p class="detail-subtitle">Watch list</p>
      <ul class="detail-list">
        ${team.watch.map((item) => `<li>${item}</li>`).join("")}
      </ul>
    </section>

    <section class="detail-section">
      <p class="detail-subtitle">Next sequence</p>
      <ul class="detail-list">
        ${team.checkpoints.map((item) => `<li>${item}</li>`).join("")}
      </ul>
    </section>
  `;
}

function renderSummary(visibleTeams) {
  const liveCount = visibleTeams.filter((team) => team.statusType === "live").length;
  const strongestTeam = [...visibleTeams].sort((left, right) => right.intensity - left.intensity)[0];

  elements.summary.textContent = `${visibleTeams.length} clubs in frame | ${liveCount} live windows | strongest signal: ${
    strongestTeam?.name || "none"
  }`;
}

function render() {
  const visibleTeams = getVisibleTeams();
  const selectedTeam = getSelectedTeam(visibleTeams);

  setTheme(selectedTeam);
  renderFilters();
  renderTeamList(visibleTeams, selectedTeam);
  renderFocusPanel(selectedTeam);
  renderCityPulse(visibleTeams);
  renderSchedule(visibleTeams, selectedTeam);
  renderStandings(visibleTeams, selectedTeam);
  renderStoryTape(visibleTeams);
  renderDetailPanel(selectedTeam, visibleTeams);
  renderSummary(visibleTeams);
}

function labelForStatus(statusType) {
  switch (statusType) {
    case "live":
      return "Live";
    case "upcoming":
      return "Next";
    case "final":
      return "Final";
    default:
      return "Idle";
  }
}

function hexToRgba(hex, alpha) {
  const normalized = hex.replace("#", "");
  const chunkSize = normalized.length === 3 ? 1 : 2;
  const values = normalized.match(new RegExp(`.{1,${chunkSize}}`, "g")) || [];
  const [red, green, blue] = values.map((value) => {
    const expanded = chunkSize === 1 ? `${value}${value}` : value;
    return Number.parseInt(expanded, 16);
  });

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

updateClock();
render();
window.setInterval(updateClock, 1000);
window.requestAnimationFrame(() => {
  document.body.classList.add("ready");
});
