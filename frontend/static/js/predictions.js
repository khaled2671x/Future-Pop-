const content = document.getElementById("content");
const select = document.getElementById("govSelect");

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

let chartInstance = null;

async function init() {
  showLoading(content, "Loading governorate list…");
  try {
    const govs = await Api.governorates();
    govs
      .slice()
      .sort((a, b) => a.name.trim().localeCompare(b.name.trim()))
      .forEach((g) => {
        select.appendChild(el("option", { value: g.slug }, g.name.trim()));
      });

    const initialSlug = slugFromQuery() || govs[0].slug;
    select.value = initialSlug;
    await loadPrediction(initialSlug);
  } catch (e) {
    showError(content, e.message);
  }
}

select.addEventListener("change", () => loadPrediction(select.value));

async function loadPrediction(slug) {
  showLoading(content, "Running the prediction model…");
  try {
    const p = await Api.predictions(slug);
    render(p);
  } catch (e) {
    showError(content, e.message);
  }
}

function render(p) {
  content.innerHTML = "";

  const years = Object.keys(p.population_history);
  const pops = Object.values(p.population_history);
  const predYears = p.predictions.years.map(String);
  const predPops = p.predictions.predicted_population;

  const growthEntries = Object.entries(p.growth_rate_history);
  const currentGrowth = growthEntries[growthEntries.length - 1][1];
  const predGrowth = p.predictions.predicted_growth_rate;

  content.appendChild(
    el("div", { class: "grid stats" }, [
      statCard("Current population", fmtNum(pops[pops.length - 1])),
      statCard("Current growth rate", fmtPct(currentGrowth)),
      statCard("Predicted 2032 growth rate", fmtPct(predGrowth[predGrowth.length - 1])),
      statCard("Predicted 2032 population", fmtNum(predPops[predPops.length - 1])),
    ])
  );

  content.appendChild(
    el("div", { class: "classification-row" }, [
      el("div", { class: "classification-item" }, ["Growth classification:", stateBadge(p.classification.growth_rate_state)]),
    ])
  );

  content.appendChild(
    el("div", { class: "card" }, [
      el("h3", {}, [
        `${p.name.trim()} — historical vs. predicted population`,
        el("span", { class: "tag" }, "2018–2032"),
      ]),
      el("div", { class: "chart-wrap tall" }, el("canvas", { id: "predChart" })),
    ])
  );

  content.appendChild(el("div", { class: "section-title" }, "Prediction detail"));
  const table = el("table", { class: "data-table" });
  table.appendChild(
    el(
      "thead",
      {},
      el("tr", {}, [el("th", {}, "Year"), el("th", {}, "Predicted growth rate"), el("th", {}, "Predicted population")])
    )
  );
  table.appendChild(
    el(
      "tbody",
      {},
      p.predictions.years.map((year, i) =>
        el("tr", {}, [
          el("td", { class: "name-cell", "data-label": "Year" }, String(year)),
          el("td", { class: "num", "data-label": "Predicted growth rate" }, fmtPct(predGrowth[i])),
          el("td", { class: "num", "data-label": "Predicted population" }, fmtNum(predPops[i])),
        ])
      )
    )
  );
  content.appendChild(el("div", { class: "card" }, table));

  if (!CHARTS_AVAILABLE) {
    document.getElementById("predChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
    return;
  }

  if (chartInstance) chartInstance.destroy();
  chartInstance = new Chart(document.getElementById("predChart"), {
    type: "line",
    data: {
      labels: [...years, ...predYears],
      datasets: [
        {
          label: "Historical population",
          data: [...pops, ...Array(predYears.length).fill(null)],
          borderColor: CHART_COLORS.blue,
          backgroundColor: "rgba(59,107,240,0.10)",
          fill: true,
          tension: 0.3,
          pointRadius: 4,
        },
        {
          label: "Predicted population",
          data: [...Array(years.length - 1).fill(null), pops[pops.length - 1], ...predPops],
          borderColor: CHART_COLORS.teal,
          backgroundColor: "rgba(22,163,148,0.10)",
          borderDash: [6, 4],
          fill: true,
          tension: 0.3,
          pointRadius: 4,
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

function statCard(label, value) {
  return el("div", { class: "stat-card" }, [
    el("div", { class: "label" }, label),
    el("div", { class: "value" }, value),
  ]);
}

init();
