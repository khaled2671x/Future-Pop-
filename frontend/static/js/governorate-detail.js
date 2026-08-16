const content = document.getElementById("content");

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

async function init() {
  const slug = slugFromPath();
  if (!slug) {
    showError(content, "No governorate specified.");
    return;
  }

  showLoading(content, "Loading governorate detail…");
  try {
    const g = await Api.governorate(slug);
    render(g);
  } catch (e) {
    showError(content, e.message);
  }
}

function render(g) {
  content.innerHTML = "";

  content.appendChild(
    el("div", { class: "page-head" }, [
      el("div", {}, [
        el("div", { class: "eyebrow" }, `${g.type.trim()} governorate`),
        el("h1", {}, g.name.trim()),
        el("p", { class: "desc" }, `Capital: ${g.capital.trim()} · Area: ${fmtNum(g.area)} km²`),
      ]),
    ])
  );

  content.appendChild(
    el("div", { class: "classification-row" }, [
      el("div", { class: "classification-item" }, ["Density:", stateBadge(g.classification.density_state)]),
      el("div", { class: "classification-item" }, ["Growth:", stateBadge(g.classification.growth_rate_state)]),
      el("div", { class: "classification-item" }, ["Risk:", stateBadge(g.classification.risk_state)]),
    ])
  );

  const years = Object.keys(g.population_history);
  const pops = Object.values(g.population_history);
  const latestPop = pops[pops.length - 1];
  const latestDensity = Object.values(g.population_density_history).slice(-1)[0];
  const growthRates = Object.values(g.growth_rate_history);
  const latestGrowth = growthRates[growthRates.length - 1];

  const stats = el("div", { class: "grid stats" }, [
    statCard("Population (2026)", fmtNum(latestPop)),
    statCard("Density", fmtDensity(latestDensity)),
    statCard("Latest growth rate", fmtPct(latestGrowth)),
    statCard("Avg. growth-rate drop", fmtPct(g.avg_growth_rate_drop, 3)),
  ]);
  content.appendChild(stats);

  const chartsGrid = el("div", { class: "grid two" }, [
    el("div", { class: "card" }, [
      el("h3", {}, ["Population history + prediction", el("span", { class: "tag" }, "2018–2032")]),
      el("div", { class: "chart-wrap" }, el("canvas", { id: "popChart" })),
    ]),
    el("div", { class: "card" }, [
      el("h3", {}, ["Growth rate over time", el("span", { class: "tag" }, "Interval rate")]),
      el("div", { class: "chart-wrap" }, el("canvas", { id: "growthChart" })),
    ]),
  ]);
  content.appendChild(chartsGrid);

  content.appendChild(el("div", { class: "section-title" }, "Required services (based on 2026 population)"));
  const servicesCard = el("div", { class: "card" });
  const serviceColors = {
    schools: CHART_COLORS.blue,
    hospitals: CHART_COLORS.red,
    police_stations: CHART_COLORS.violet,
    ambulances: CHART_COLORS.teal,
    fire_stations: CHART_COLORS.amber,
  };
  const serviceLabels = {
    schools: "Schools",
    hospitals: "Hospitals",
    police_stations: "Police stations",
    ambulances: "Ambulances",
    fire_stations: "Fire stations",
  };
  Object.entries(g.services).forEach(([key, value]) => {
    servicesCard.appendChild(
      el("div", { class: "service-row" }, [
        el("div", { class: "label" }, [
          el("span", { class: "dot", style: `background:${serviceColors[key]}` }),
          serviceLabels[key] || key,
        ]),
        el("div", { class: "value" }, fmtNum(value)),
      ])
    );
  });
  content.appendChild(servicesCard);

  content.appendChild(el("div", { class: "section-title" }, "Predicted population (2028–2032)"));
  const predTable = buildPredictionTable(g);
  content.appendChild(el("div", { class: "card" }, predTable));

  content.appendChild(el("div", { class: "section-title" }, "Required services by predicted year (2028–2032)"));
  const futureServicesTable = buildFutureServicesTable(g);
  content.appendChild(el("div", { class: "card" }, futureServicesTable));

  if (CHARTS_AVAILABLE) {
    drawPopChart(g, years, pops);
    drawGrowthChart(g);
  } else {
    document.getElementById("popChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
    document.getElementById("growthChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
  }
}

function statCard(label, value) {
  return el("div", { class: "stat-card" }, [
    el("div", { class: "label" }, label),
    el("div", { class: "value" }, value),
  ]);
}

function buildPredictionTable(g) {
  const table = el("table", { class: "data-table" });
  table.appendChild(
    el("thead", {}, el("tr", {}, [
      el("th", {}, "Year"),
      el("th", {}, "Predicted growth rate"),
      el("th", {}, "Predicted population"),
    ]))
  );
  const rows = g.predictions.years.map((year, i) =>
    el("tr", {}, [
      el("td", { class: "name-cell", "data-label": "Year" }, String(year)),
      el("td", { class: "num", "data-label": "Predicted growth rate" }, fmtPct(g.predictions.predicted_growth_rate[i])),
      el("td", { class: "num", "data-label": "Predicted population" }, fmtNum(g.predictions.predicted_population[i])),
    ])
  );
  table.appendChild(el("tbody", {}, rows));
  return table;
}

function buildFutureServicesTable(g) {
  const fs = g.future_services;
  const table = el("table", { class: "data-table" });
  table.appendChild(
    el("thead", {}, el("tr", {}, [
      el("th", {}, "Year"),
      el("th", { class: "num" }, "Schools"),
      el("th", { class: "num" }, "Hospitals"),
      el("th", { class: "num" }, "Police"),
      el("th", { class: "num" }, "Ambulances"),
      el("th", { class: "num" }, "Fire stations"),
    ]))
  );
  const rows = fs.years.map((year, i) =>
    el("tr", {}, [
      el("td", { class: "name-cell", "data-label": "Year" }, String(year)),
      el("td", { class: "num", "data-label": "Schools" }, fmtNum(fs.schools[i])),
      el("td", { class: "num", "data-label": "Hospitals" }, fmtNum(fs.hospitals[i])),
      el("td", { class: "num", "data-label": "Police" }, fmtNum(fs.police_stations[i])),
      el("td", { class: "num", "data-label": "Ambulances" }, fmtNum(fs.ambulances[i])),
      el("td", { class: "num", "data-label": "Fire stations" }, fmtNum(fs.fire_stations[i])),
    ])
  );
  table.appendChild(el("tbody", {}, rows));
  return table;
}

function drawPopChart(g, years, pops) {
  const predYears = g.predictions.years.map(String);
  const predPops = g.predictions.predicted_population;

  new Chart(document.getElementById("popChart"), {
    type: "line",
    data: {
      labels: [...years, ...predYears],
      datasets: [
        {
          label: "Historical",
          data: [...pops, ...Array(predYears.length).fill(null)],
          borderColor: CHART_COLORS.blue,
          backgroundColor: "rgba(59,107,240,0.10)",
          fill: true,
          tension: 0.3,
          pointRadius: 3,
        },
        {
          label: "Predicted",
          data: [...Array(years.length - 1).fill(null), pops[pops.length - 1], ...predPops],
          borderColor: CHART_COLORS.teal,
          backgroundColor: "rgba(22,163,148,0.10)",
          borderDash: [6, 4],
          fill: true,
          tension: 0.3,
          pointRadius: 3,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: "bottom", labels: { boxWidth: 10 } } },
      scales: {
        y: { grid: { color: CHART_COLORS.grid }, ticks: { callback: (v) => fmtNum(v) } },
        x: { grid: { display: false } },
      },
    },
  });
}

function drawGrowthChart(g) {
  const labels = Object.keys(g.growth_rate_history);
  const values = Object.values(g.growth_rate_history);

  new Chart(document.getElementById("growthChart"), {
    type: "bar",
    data: {
      labels,
      datasets: [
        {
          label: "Growth rate",
          data: values,
          backgroundColor: CHART_COLORS.blue,
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        y: { grid: { color: CHART_COLORS.grid }, ticks: { callback: (v) => fmtPct(v, 1) } },
        x: { grid: { display: false } },
      },
    },
  });
}

init();
