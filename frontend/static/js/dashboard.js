const CHART_COLORS = {
  blue: "#3b6bf0",
  teal: "#16a394",
  amber: "#d68a2d",
  red: "#e0574f",
  violet: "#7c6ce0",
  grid: "rgba(16,24,40,0.06)",
  text: "#667085",
};

const CHARTS_AVAILABLE = typeof Chart !== "undefined";
if (CHARTS_AVAILABLE) {
  Chart.defaults.font.family = "'Manrope', sans-serif";
  Chart.defaults.color = CHART_COLORS.text;
}

async function initDashboard() {
  const statsEl = document.getElementById("stats");
  showLoading(statsEl);

  try {
    const stats = await Api.dashboard();
    renderStatCards(statsEl, stats);
    if (CHARTS_AVAILABLE) {
      renderPopChart(stats);
      renderTypeChart(stats);
      renderRiskChart(stats);
    } else {
      document.getElementById("popChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
      document.getElementById("typeChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
      document.getElementById("riskChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
    }
    renderRiskLegend();
    renderServiceTotals(stats);
  } catch (e) {
    showError(statsEl, e.message);
  }
}

function renderStatCards(container, s) {
  container.innerHTML = "";
  const cards = [
    {
      label: "Governorates",
      value: s.governorate_count,
      sub: "Urban · Rural · Mixed · Border",
    },
    {
      label: "Total population (2026)",
      value: fmtNum(s.total_population_2026),
      sub: "Sum across all governorates",
    },
    {
      label: "Highest population",
      value: fmtNum(s.highest_population.value),
      sub: `<span class="name">${s.highest_population.name}</span>`,
    },
    {
      label: "Highest density",
      value: fmtDensity(s.highest_density.value),
      sub: `<span class="name">${s.highest_density.name}</span>`,
    },
    {
      label: "Highest growth rate",
      value: fmtPct(s.highest_growth_rate.value),
      sub: `<span class="name">${s.highest_growth_rate.name}</span>`,
    },
  ];

  cards.forEach((c) => {
    const card = el("div", { class: "stat-card" }, [
      el("div", { class: "label" }, c.label),
      el("div", { class: "value" }, String(c.value)),
      el("div", { class: "sub", html: c.sub }),
    ]);
    container.appendChild(card);
  });
}

function renderPopChart(s) {
  const years = Object.keys(s.population_over_time);
  const values = Object.values(s.population_over_time);

  new Chart(document.getElementById("popChart"), {
    type: "line",
    data: {
      labels: years,
      datasets: [
        {
          label: "Population",
          data: values,
          borderColor: CHART_COLORS.blue,
          backgroundColor: "rgba(59,107,240,0.10)",
          fill: true,
          tension: 0.3,
          pointRadius: 3,
          pointBackgroundColor: CHART_COLORS.blue,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: {
          grid: { color: CHART_COLORS.grid },
          ticks: { callback: (v) => fmtNum(v) },
        },
        x: { grid: { display: false } },
      },
    },
  });
}

function renderTypeChart(s) {
  const entries = Object.entries(s.governorates_by_type);
  new Chart(document.getElementById("typeChart"), {
    type: "doughnut",
    data: {
      labels: entries.map(([k]) => k),
      datasets: [
        {
          data: entries.map(([, v]) => v),
          backgroundColor: [
            CHART_COLORS.blue,
            CHART_COLORS.teal,
            CHART_COLORS.amber,
            CHART_COLORS.violet,
          ],
          borderColor: "#ffffff",
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10, padding: 14 } } },
    },
  });
}

function renderRiskChart(s) {
  const order = ["Stable", "Growing", "Crowded", "Critical"];
  const riskColors = {
    Stable: CHART_COLORS.teal,
    Growing: CHART_COLORS.blue,
    Crowded: CHART_COLORS.amber,
    Critical: CHART_COLORS.red,
  };
  const byRisk = s.governorates_by_risk || {};
  const labels = order.filter((k) => byRisk[k] !== undefined);
  const values = labels.map((k) => byRisk[k]);

  new Chart(document.getElementById("riskChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          data: values,
          backgroundColor: labels.map((k) => riskColors[k]),
          borderRadius: 4,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { color: CHART_COLORS.grid }, ticks: { stepSize: 1 } },
        y: { grid: { display: false } },
      },
    },
  });
}

function renderRiskLegend() {
  const container = document.getElementById("riskLegend");
  container.innerHTML = "";
  const items = [
    { state: "Stable", desc: "Density and growth rate are both below their risk thresholds." },
    { state: "Growing", desc: "Growth rate has crossed the threshold, but density is still manageable." },
    { state: "Crowded", desc: "Density has crossed the threshold, but growth has slowed." },
    { state: "Critical", desc: "Both density and growth rate are past their risk thresholds." },
  ];
  items.forEach((item) => {
    container.appendChild(
      el("div", { class: "risk-legend-item" }, [
        stateBadge(item.state),
        el("div", { class: "desc" }, item.desc),
      ])
    );
  });
}

function renderServiceTotals(s) {
  const container = document.getElementById("servicesTotals");
  container.innerHTML = "";
  const totals = s.total_predicted_services_2026;
  const colors = {
    schools: CHART_COLORS.blue,
    hospitals: CHART_COLORS.red,
    police_stations: CHART_COLORS.violet,
    ambulances: CHART_COLORS.teal,
    fire_stations: CHART_COLORS.amber,
  };
  const labels = {
    schools: "Schools",
    hospitals: "Hospitals",
    police_stations: "Police stations",
    ambulances: "Ambulances",
    fire_stations: "Fire stations",
  };

  Object.entries(totals).forEach(([key, value]) => {
    container.appendChild(
      el("div", { class: "service-row" }, [
        el("div", { class: "label" }, [
          el("span", { class: "dot", style: `background:${colors[key]}` }),
          labels[key] || key,
        ]),
        el("div", { class: "value" }, fmtNum(value)),
      ])
    );
  });
}

initDashboard();
