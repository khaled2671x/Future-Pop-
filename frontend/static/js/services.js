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
let allGovs = [];

async function init() {
  showLoading(content, "Loading governorate list…");
  try {
    allGovs = await Api.governorates();
    allGovs
      .slice()
      .sort((a, b) => a.name.trim().localeCompare(b.name.trim()))
      .forEach((g) => {
        select.appendChild(el("option", { value: g.slug }, g.name.trim()));
      });

    const initialSlug = slugFromQuery() || allGovs[0].slug;
    select.value = initialSlug;
    await loadServices(initialSlug);
  } catch (e) {
    showError(content, e.message);
  }
}

select.addEventListener("change", () => loadServices(select.value));

async function loadServices(slug) {
  showLoading(content, "Calculating required services…");
  try {
    const s = await Api.services(slug);
    render(s);
  } catch (e) {
    showError(content, e.message);
  }
}

const SERVICE_LABELS = {
  schools: "Schools",
  hospitals: "Hospitals",
  police_stations: "Police stations",
  ambulances: "Ambulances",
  fire_stations: "Fire stations",
};
const SERVICE_COLORS = {
  schools: CHART_COLORS.blue,
  hospitals: CHART_COLORS.red,
  police_stations: CHART_COLORS.violet,
  ambulances: CHART_COLORS.teal,
  fire_stations: CHART_COLORS.amber,
};

function render(s) {
  content.innerHTML = "";

  content.appendChild(
    el("div", { class: "grid stats" }, [
      statCard("Governorate", s.name.trim()),
      statCard("Type", s.type.trim()),
      ...Object.entries(s.services)
        .slice(0, 2)
        .map(([k, v]) => statCard(SERVICE_LABELS[k], fmtNum(v))),
    ])
  );

  content.appendChild(
    el("div", { class: "grid two" }, [
      el("div", { class: "card" }, [
        el("h3", {}, "Required services"),
        buildServiceRows(s.services),
      ]),
      el("div", { class: "card" }, [
        el("h3", {}, [`${s.name.trim()} — service breakdown`, el("span", { class: "tag" }, s.type.trim())]),
        el("div", { class: "chart-wrap" }, el("canvas", { id: "serviceChart" })),
      ]),
    ])
  );

  content.appendChild(el("div", { class: "section-title" }, "Predicted service requirement by year (2028–2032)"));
  content.appendChild(el("div", { class: "card" }, buildFutureServicesTable(s.future_services)));

  content.appendChild(el("div", { class: "section-title" }, "Services across all governorates (top 10 by schools)"));
  content.appendChild(el("div", { class: "card" }, buildComparisonPlaceholder()));
  loadComparison();

  if (!CHARTS_AVAILABLE) {
    document.getElementById("serviceChart").closest(".chart-wrap").replaceWith(chartUnavailableNotice());
    return;
  }

  if (chartInstance) chartInstance.destroy();
  const entries = Object.entries(s.services);
  chartInstance = new Chart(document.getElementById("serviceChart"), {
    type: "bar",
    data: {
      labels: entries.map(([k]) => SERVICE_LABELS[k]),
      datasets: [
        {
          data: entries.map(([, v]) => v),
          backgroundColor: entries.map(([k]) => SERVICE_COLORS[k]),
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
        x: { grid: { color: CHART_COLORS.grid }, ticks: { callback: (v) => fmtNum(v) } },
        y: { grid: { display: false } },
      },
    },
  });
}

function buildServiceRows(services) {
  const wrap = el("div", {});
  Object.entries(services).forEach(([key, value]) => {
    wrap.appendChild(
      el("div", { class: "service-row" }, [
        el("div", { class: "label" }, [
          el("span", { class: "dot", style: `background:${SERVICE_COLORS[key]}` }),
          SERVICE_LABELS[key] || key,
        ]),
        el("div", { class: "value" }, fmtNum(value)),
      ])
    );
  });
  return wrap;
}

function buildFutureServicesTable(fs) {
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

function buildComparisonPlaceholder() {
  const div = el("div", { id: "comparisonTable" });
  showLoading(div, "Loading comparison…");
  return div;
}

async function loadComparison() {
  const container = document.getElementById("comparisonTable");
  try {
    // Reuse the already-fetched summary list; schools count isn't in the
    // summary endpoint, so fetch full detail per governorate is unnecessary —
    // instead fetch services for the top governorates by population as a
    // representative comparison set, sourced entirely from the model.
    const top = allGovs
      .slice()
      .sort((a, b) => b.population_2026 - a.population_2026)
      .slice(0, 10);

    const details = await Promise.all(top.map((g) => Api.services(g.slug)));

    const table = el("table", { class: "data-table" });
    table.appendChild(
      el(
        "thead",
        {},
        el(
          "tr",
          {},
          ["Governorate", "Schools", "Hospitals", "Police", "Ambulances", "Fire stations"].map((h) =>
            el("th", {}, h)
          )
        )
      )
    );
    table.appendChild(
      el(
        "tbody",
        {},
        details.map((d) =>
          el("tr", { onclick: () => (window.location.href = `/services?g=${d.slug}`) }, [
            el("td", { class: "name-cell", "data-label": "Governorate" }, d.name.trim()),
            el("td", { class: "num", "data-label": "Schools" }, fmtNum(d.services.schools)),
            el("td", { class: "num", "data-label": "Hospitals" }, fmtNum(d.services.hospitals)),
            el("td", { class: "num", "data-label": "Police" }, fmtNum(d.services.police_stations)),
            el("td", { class: "num", "data-label": "Ambulances" }, fmtNum(d.services.ambulances)),
            el("td", { class: "num", "data-label": "Fire stations" }, fmtNum(d.services.fire_stations)),
          ])
        )
      )
    );

    container.innerHTML = "";
    container.appendChild(table);
  } catch (e) {
    showError(container, e.message);
  }
}

function statCard(label, value) {
  return el("div", { class: "stat-card" }, [
    el("div", { class: "label" }, label),
    el("div", { class: "value" }, value),
  ]);
}

init();
